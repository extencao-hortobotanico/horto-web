import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faNotesMedical, faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from './AdminOnly';
import CondicaoBadge from './CondicaoBadge';
import CondicaoModal from './CondicaoModal';
import ConfirmModal from './ConfirmModal';
import FotosReferencia from './FotosReferencia';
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
 * (RF24, RF23) e, para comparar, as fotos de referência boa/ruim de cada espécie (RF22).
 */
const CondicoesSemeadura: React.FC<Props> = ({ semeadura, onAlterado }) => {
    const toast = useToast();
    const [condicoes, setCondicoes] = useState<Condicao[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [error, setError] = useState('');
    const [registrando, setRegistrando] = useState(false);
    const [alvoExclusao, setAlvoExclusao] = useState<Condicao | null>(null);
    const [excluindo, setExcluindo] = useState(false);
    const ativa = semeadura.status === 'ativa';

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
                                        <a href={c.foto_url} target="_blank" rel="noreferrer" className="d-inline-block mt-2">
                                            <img src={c.foto_url_miniatura ?? c.foto_url} alt={`Foto de ${formatarData(c.data)}`} className="condicao-foto" loading="lazy" />
                                        </a>
                                    )}
                                </li>
                            ))}
                        </ol>
                    )}
                </Card.Body>
            </Card>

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
