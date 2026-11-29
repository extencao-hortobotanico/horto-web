import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Col, Row, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCircleXmark, faTrash } from '@fortawesome/free-solid-svg-icons';
import ConfirmModal from './ConfirmModal';
import SeletorFoto from './SeletorFoto';
import VisualizadorFotos, { FotoVisual } from './VisualizadorFotos';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { FotoReferencia, TIPO_FOTO_LABEL, TipoFoto } from '../types';

interface Props {
    especieId: number;
    /** false esconde envio e exclusão (ex.: comparação no registro de condição). Padrão: só o administrador edita. */
    editavel?: boolean;
    /** Mensagem quando a espécie não tem fotos. */
    vazio?: string;
}

/**
 * RF22: fotos de referência "boa" e "ruim" de uma espécie, lado a lado para comparação visual.
 * O administrador envia (pela galeria ou, no celular, pela câmera: RF47, RF48) e exclui as fotos.
 */
const FotosReferencia: React.FC<Props> = ({ especieId, editavel, vazio = 'Nenhuma foto de referência.' }) => {
    const { isAdmin } = useAuth();
    const toast = useToast();
    const podeEditar = (editavel ?? true) && isAdmin;
    const [fotos, setFotos] = useState<FotoReferencia[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [error, setError] = useState('');
    const [enviando, setEnviando] = useState<TipoFoto | null>(null);
    const [alvoExclusao, setAlvoExclusao] = useState<FotoReferencia | null>(null);
    const [excluindo, setExcluindo] = useState(false);
    const [aberta, setAberta] = useState<number | null>(null); // RF51: índice no visualizador

    const carregar = useCallback(async () => {
        try {
            const response = await especieService.fotos(especieId);
            setFotos(response.data.data ?? []);
            setError('');
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao carregar fotos'));
        } finally {
            setCarregando(false);
        }
    }, [especieId]);

    useEffect(() => {
        setCarregando(true);
        carregar();
    }, [carregar]);

    /** Envia a foto já preparada pelo SeletorFoto (reduzida no navegador). */
    const enviar = async (tipo: TipoFoto, arquivo: File) => {
        setEnviando(tipo);
        try {
            const response = await especieService.adicionarFoto(especieId, tipo, arquivo);
            toast.sucesso(response.data.message);
            await carregar();
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao enviar foto'));
        } finally {
            setEnviando(null);
        }
    };

    const excluir = async () => {
        if (!alvoExclusao) return;
        setExcluindo(true);
        try {
            const response = await especieService.excluirFoto(especieId, alvoExclusao.id);
            toast.sucesso(response.data.message);
            await carregar();
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir foto'));
        } finally {
            setExcluindo(false);
            setAlvoExclusao(null);
        }
    };

    // Visualizador: primeiro as boas, depois as ruins (mesma ordem da tela)
    const ordenadas = [...fotos.filter(f => f.tipo === 'boa'), ...fotos.filter(f => f.tipo === 'ruim')];
    const visuais: FotoVisual[] = ordenadas.map(f => ({
        chave: f.id, url: f.url, titulo: TIPO_FOTO_LABEL[f.tipo], detalhes: [f.nome_original],
    }));

    if (carregando) return <div className="text-center py-3"><Spinner animation="border" size="sm" /></div>;
    if (error) return <Alert variant="danger" className="mb-0">{error}</Alert>;
    if (!podeEditar && fotos.length === 0) return <p className="text-muted mb-0">{vazio}</p>;

    return (
        <>
            <Row className="g-3">
                {(['boa', 'ruim'] as TipoFoto[]).map(tipo => {
                    const lista = fotos.filter(f => f.tipo === tipo);
                    return (
                        <Col key={tipo} md={6}>
                            <div className={`fotos-titulo fotos-titulo-${tipo}`}>
                                <FontAwesomeIcon icon={tipo === 'boa' ? faCircleCheck : faCircleXmark} className="me-2" />
                                {TIPO_FOTO_LABEL[tipo]}
                            </div>
                            <div className="fotos-grade">
                                {lista.map(f => (
                                    <div key={f.id} className="foto-miniatura">
                                        <button type="button" className="foto-botao" title={f.nome_original ?? 'Abrir foto'}
                                                onClick={() => setAberta(ordenadas.findIndex(o => o.id === f.id))}>
                                            <img src={f.url_miniatura} alt={`${TIPO_FOTO_LABEL[tipo]}${f.nome_original ? `: ${f.nome_original}` : ''}`} loading="lazy" />
                                        </button>
                                        {podeEditar && (
                                            <Button size="sm" variant="light" className="foto-excluir" title="Excluir foto"
                                                    aria-label="Excluir foto" onClick={() => setAlvoExclusao(f)}>
                                                <FontAwesomeIcon icon={faTrash} />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                                {lista.length === 0 && <p className="text-muted small mb-0">Nenhuma foto.</p>}
                            </div>
                            {podeEditar && (
                                <div className="mt-2">
                                    {enviando === tipo ? (
                                        <span className="small text-muted"><Spinner animation="border" size="sm" className="me-2" />Enviando...</span>
                                    ) : (
                                        <SeletorFoto rotulo="Adicionar foto" size="sm" disabled={enviando !== null}
                                                     onSelecionar={arquivo => enviar(tipo, arquivo)} onErro={toast.erro} />
                                    )}
                                </div>
                            )}
                        </Col>
                    );
                })}
            </Row>

            <VisualizadorFotos fotos={visuais} indice={aberta} onFechar={() => setAberta(null)} />

            <ConfirmModal
                show={!!alvoExclusao}
                titulo="Excluir foto"
                mensagem={<>Excluir esta foto de {alvoExclusao && TIPO_FOTO_LABEL[alvoExclusao.tipo].toLowerCase()}?</>}
                textoConfirmar="Excluir"
                variante="danger"
                carregando={excluindo}
                onConfirmar={excluir}
                onCancelar={() => setAlvoExclusao(null)}
            />
        </>
    );
};

export default FotosReferencia;
