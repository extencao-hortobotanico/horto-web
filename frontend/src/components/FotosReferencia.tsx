import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Col, Row, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCircleXmark, faTrash, faUpload } from '@fortawesome/free-solid-svg-icons';
import ConfirmModal from './ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { FotoReferencia, TIPO_FOTO_LABEL, TipoFoto } from '../types';
import { ACCEPT_IMAGEM, TAMANHO_MAXIMO_MB, validarImagem } from '../utils/imagem';

interface Props {
    especieId: number;
    /** false esconde envio e exclusão (ex.: comparação no registro de condição). Padrão: só o administrador edita. */
    editavel?: boolean;
    /** Mensagem quando a espécie não tem fotos. */
    vazio?: string;
}

/**
 * RF22: fotos de referência "boa" e "ruim" de uma espécie, lado a lado para comparação visual.
 * O administrador envia (RF43: JPG, PNG ou WEBP de até 5 MB) e exclui as fotos.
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
    const entrada = useRef<HTMLInputElement>(null);
    const tipoEnvio = useRef<TipoFoto>('boa');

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

    const escolher = (tipo: TipoFoto) => {
        tipoEnvio.current = tipo;
        entrada.current?.click();
    };

    const enviar = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const arquivo = e.target.files?.[0];
        e.target.value = ''; // permite escolher o mesmo arquivo de novo
        if (!arquivo) return;

        const problema = validarImagem(arquivo);
        if (problema) {
            toast.erro(problema);
            return;
        }
        const tipo = tipoEnvio.current;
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

    if (carregando) return <div className="text-center py-3"><Spinner animation="border" size="sm" /></div>;
    if (error) return <Alert variant="danger" className="mb-0">{error}</Alert>;
    if (!podeEditar && fotos.length === 0) return <p className="text-muted mb-0">{vazio}</p>;

    return (
        <>
            {podeEditar && (
                <input ref={entrada} type="file" accept={ACCEPT_IMAGEM} className="d-none" onChange={enviar} />
            )}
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
                                        <a href={f.url} target="_blank" rel="noreferrer" title={f.nome_original ?? 'Abrir foto'}>
                                            <img src={f.url} alt={`${TIPO_FOTO_LABEL[tipo]}${f.nome_original ? `: ${f.nome_original}` : ''}`} loading="lazy" />
                                        </a>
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
                                <Button size="sm" variant="outline-secondary" className="mt-2" disabled={enviando !== null}
                                        onClick={() => escolher(tipo)}>
                                    {enviando === tipo
                                        ? <><Spinner animation="border" size="sm" className="me-2" />Enviando...</>
                                        : <><FontAwesomeIcon icon={faUpload} className="me-2" />Adicionar foto</>}
                                </Button>
                            )}
                        </Col>
                    );
                })}
            </Row>
            {podeEditar && (
                <p className="text-muted small mt-2 mb-0">JPG, PNG ou WEBP, até {TAMANHO_MAXIMO_MB} MB.</p>
            )}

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
