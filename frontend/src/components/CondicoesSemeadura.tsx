import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faNotesMedical, faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from './AdminOnly';
import CondicaoBadge from './CondicaoBadge';
import CondicaoModal from './CondicaoModal';
import ConfirmModal from './ConfirmModal';
import FotosReferencia from './FotosReferencia';
import GaleriaFotos from './GaleriaFotos';
import VisualizadorFotos, { FotoVisual } from './VisualizadorFotos';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { semeaduraService } from '../services/semeaduraService';
import { CLASSIFICACAO_LABEL, Condicao, Semeadura } from '../types';
import { formatarData } from '../utils/formatadores';

interface Props {
    semeadura: Semeadura;
    /** Avisa a página quando a condição atual muda (para recarregar a semeadura). */
    onAlterado: () => void;
}

/**
 * Condição das plantas da semeadura: condição atual (RF25), histórico em ordem cronológica com fotos
 * (RF24, RF23), evolução em fotos (RF53) e as fotos de referência de cada espécie (RF22). As fotos abrem
 * no visualizador (RF51), que compara com as referências (RF52).
 */
const CondicoesSemeadura: React.FC<Props> = ({ semeadura, onAlterado }) => {
    const toast = useToast();
    const [condicoes, setCondicoes] = useState<Condicao[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [error, setError] = useState('');
    const [registrando, setRegistrando] = useState(false);
    const [alvoExclusao, setAlvoExclusao] = useState<Condicao | null>(null);
    const [excluindo, setExcluindo] = useState(false);
    const [aberta, setAberta] = useState<number | null>(null); // RF51: índice no visualizador
    const ativa = semeadura.status === 'ativa';

    // Fotos do histórico, em ordem cronológica (RF53)
    const comFoto = condicoes.filter(c => c.foto_url);
    const visuais: FotoVisual[] = comFoto.map(c => ({
        chave: c.id,
        url: c.foto_url!,
        titulo: formatarData(c.data),
        classificacao: c.classificacao,
        detalhes: [c.observacao, c.responsavel && `Registrado por ${c.responsavel}`],
    }));
    const especiesComparacao = semeadura.especies.map(e => ({ id: e.especie_id, nome: e.nome_popular }));
    const abrir = (condicaoId: number) => setAberta(comFoto.findIndex(c => c.id === condicaoId));

    const carregar = useCallback(async () => {
        try {
            const response = await semeaduraService.condicoes(semeadura.id);
            setCondicoes(response.data.data ?? []);
            setError('');
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao carregar histórico de condição'));
        } finally {
            setCarregando(false);
        }
    }, [semeadura.id]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const atualizar = () => {
        carregar();
        onAlterado();
    };

    const excluir = async () => {
        if (!alvoExclusao) return;
        setExcluindo(true);
        try {
            const response = await semeaduraService.excluirCondicao(semeadura.id, alvoExclusao.id);
            toast.sucesso(response.data.message);
            atualizar();
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir registro de condição'));
        } finally {
            setExcluindo(false);
            setAlvoExclusao(null);
        }
    };

    return (
        <>
            <Card className="mb-3">
                <Card.Body>
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                        <div>
                            <h2 className="mb-1">Condição das plantas</h2>
                            <div className="small">Atual: <CondicaoBadge condicao={semeadura.condicao_atual} comData /></div>
                        </div>
                        {ativa && (
                            <AdminOnly>
                                <Button variant="outline-primary" size="sm" onClick={() => setRegistrando(true)}>
                                    <FontAwesomeIcon icon={faNotesMedical} className="me-2" />
                                    Registrar condição
                                </Button>
                            </AdminOnly>
                        )}
                    </div>

                    {carregando ? (
                        <div className="text-center py-3"><Spinner animation="border" size="sm" /></div>
                    ) : error ? (
                        <Alert variant="danger" className="mb-0">{error}</Alert>
                    ) : condicoes.length === 0 ? (
                        <p className="text-muted mb-0">Nenhum registro de condição.</p>
                    ) : (
                        <ol className="condicoes-lista">
                            {condicoes.map(c => (
                                <li key={c.id} className={`condicao-item condicao-${c.classificacao}`}>
                                    <div className="d-flex justify-content-between gap-2">
                                        <div>
                                            <strong>{formatarData(c.data)}</strong>{' · '}
                                            <span className={c.classificacao === 'boa' ? 'text-success' : 'text-danger'}>
                                                {CLASSIFICACAO_LABEL[c.classificacao]}
                                            </span>
                                            {c.responsavel && <span className="text-muted small"> · {c.responsavel}</span>}
                                        </div>
                                        {ativa && (
                                            <AdminOnly>
                                                <Button size="sm" variant="link" className="text-danger p-0" title="Excluir registro"
                                                        aria-label={`Excluir registro de ${formatarData(c.data)}`}
                                                        onClick={() => setAlvoExclusao(c)}>
                                                    <FontAwesomeIcon icon={faTrash} />
                                                </Button>
                                            </AdminOnly>
                                        )}
                                    </div>
                                    {c.observacao && <div className="texto-longo small mt-1">{c.observacao}</div>}
                                    {c.foto_url && (
                                        <button type="button" className="foto-botao d-inline-block w-auto mt-2" onClick={() => abrir(c.id)}>
                                            <img src={c.foto_url_miniatura ?? c.foto_url} alt={`Foto de ${formatarData(c.data)}`} className="condicao-foto" loading="lazy" />
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ol>
                    )}
                </Card.Body>
            </Card>

            {/* RF53: evolução da semeadura em fotos, em ordem cronológica */}
            {comFoto.length > 0 && (
                <Card className="mb-3">
                    <Card.Body>
                        <h2 className="mb-1">Acompanhamento em fotos</h2>
                        <p className="text-muted small mb-3">
                            {comFoto.length} foto(s), da mais antiga para a mais recente. Toque numa foto para ampliar e comparar.
                        </p>
                        <GaleriaFotos
                            itens={comFoto.map(c => ({
                                chave: c.id,
                                miniatura: c.foto_url_miniatura ?? c.foto_url!,
                                classificacao: c.classificacao,
                                linhas: [formatarData(c.data), CLASSIFICACAO_LABEL[c.classificacao]],
                            }))}
                            onAbrir={setAberta}
                        />
                    </Card.Body>
                </Card>
            )}

            {/* RF22/RF24: referências das espécies, para comparar com as fotos do histórico */}
            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-1">Fotos de referência</h2>
                    <p className="text-muted small mb-3">Como as plantas ficam em boa e em má condição.</p>
                    {semeadura.especies.map(e => (
                        <div key={e.id} className="mb-3">
                            <div className="fw-medium mb-2">{e.nome_popular}</div>
                            <FotosReferencia especieId={e.especie_id} editavel={false}
                                             vazio="Esta espécie ainda não tem fotos de referência." />
                        </div>
                    ))}
                </Card.Body>
            </Card>

            <VisualizadorFotos fotos={visuais} indice={aberta} onFechar={() => setAberta(null)}
                               especiesComparacao={especiesComparacao} />

            <CondicaoModal show={registrando} semeadura={semeadura} onFechar={() => setRegistrando(false)} onConcluido={atualizar} />

            <ConfirmModal
                show={!!alvoExclusao}
                titulo="Excluir registro de condição"
                mensagem={<>Excluir o registro de <strong>{alvoExclusao && formatarData(alvoExclusao.data)}</strong>? Use só para registros feitos por engano.</>}
                textoConfirmar="Excluir"
                variante="danger"
                carregando={excluindo}
                onConfirmar={excluir}
                onCancelar={() => setAlvoExclusao(null)}
            />
        </>
    );
};

export default CondicoesSemeadura;
