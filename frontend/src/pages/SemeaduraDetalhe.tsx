import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Spinner, Table } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxArchive, faRightLeft, faSliders, faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import HistoricoRegistro from '../components/HistoricoRegistro';
import ConfirmModal from '../components/ConfirmModal';
import CondicoesSemeadura from '../components/CondicoesSemeadura';
import { AjusteModal, EncerrarModal, MudarEstufaModal } from '../components/SemeaduraModais';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { semeaduraService } from '../services/semeaduraService';
import { EventoSemeadura, MOTIVO_AJUSTE_LABEL, Semeadura, STATUS_SEMEADURA_LABEL } from '../types';
import { formatarData, formatarInteiro } from '../utils/formatadores';

type Acao = 'ajuste' | 'mudanca' | 'encerrar' | null;

/** Descrição de um evento do histórico (RF18 a RF20). */
function descreverEvento(e: EventoSemeadura): React.ReactNode {
    switch (e.tipo) {
        case 'cadastro':
            return <>Semeadura cadastrada na estufa <strong>{e.estufa}</strong></>;
        case 'ajuste':
            return (
                <>
                    <strong>{e.quantidade > 0 ? '+' : ''}{formatarInteiro(e.quantidade)}</strong> {e.especie}
                    {' · '}{MOTIVO_AJUSTE_LABEL[e.motivo]}
                    {e.observacao && <div className="text-muted small texto-longo">{e.observacao}</div>}
                </>
            );
        case 'mudanca_estufa':
            return <>Movida de <strong>{e.origem}</strong> para <strong>{e.destino}</strong></>;
        case 'encerramento':
            return <>Encerrada: <span className="texto-longo">{e.motivo}</span></>;
    }
}

const TIPO_EVENTO_LABEL: Record<EventoSemeadura['tipo'], string> = {
    cadastro: 'Cadastro',
    ajuste: 'Ajuste',
    mudanca_estufa: 'Mudança de estufa',
    encerramento: 'Encerramento',
};

/** Detalhe da semeadura: espécies, quantidades, histórico e ações (RF18 a RF20). Visível a todos. */
const SemeaduraDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const toast = useToast();
    const [semeadura, setSemeadura] = useState<Semeadura | null>(null);
    const [historico, setHistorico] = useState<EventoSemeadura[]>([]);
    const [acao, setAcao] = useState<Acao>(null);
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [confirmarExclusao, setConfirmarExclusao] = useState(false);
    const [excluindo, setExcluindo] = useState(false);

    const carregar = useCallback(async () => {
        setError('');
        try {
            const [resSemeadura, resHistorico] = await Promise.all([
                semeaduraService.buscar(Number(id)),
                semeaduraService.historico(Number(id)),
            ]);
            setSemeadura(resSemeadura.data.data!);
            setHistorico(resHistorico.data.data ?? []);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao carregar semeadura'));
        } finally {
            setCarregando(false);
        }
    }, [id]);

    useEffect(() => {
        setCarregando(true);
        carregar();
    }, [carregar]);

    const excluir = async () => {
        setExcluindo(true);
        try {
            const response = await semeaduraService.excluir(Number(id));
            toast.sucesso(response.data.message);
            navigate('/semeaduras');
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir semeadura'));
            setConfirmarExclusao(false);
        } finally {
            setExcluindo(false);
        }
    };

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (error || !semeadura) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Semeadura</h1></div>
                <Alert variant="danger">{error || 'Semeadura não encontrada'}</Alert>
                <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar para semeaduras</Link>
            </div>
        );
    }

    const ativa = semeadura.status === 'ativa';
    // Ajustes, mudanças de estufa e registros de condição contam como histórico (a API recusa a exclusão)
    const semHistorico = historico.every(e => e.tipo === 'cadastro') && semeadura.condicao_atual === null;
    const atualizar = (s: Semeadura) => {
        setSemeadura(s);
        semeaduraService.historico(s.id).then(res => setHistorico(res.data.data ?? [])).catch(() => undefined);
    };

    return (
        <div className="detalhe-page">
            <div className="page-header">
                <div>
                    <h1>Semeadura de {formatarData(semeadura.data)}</h1>
                    <p className="page-subtitle">
                        Estufa {semeadura.estufa.identificacao}{' · '}
                        <Badge bg={ativa ? 'success' : 'secondary'}>{STATUS_SEMEADURA_LABEL[semeadura.status]}</Badge>
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar</Link>
                    <HistoricoRegistro entidade="semeadura" entidadeId={semeadura.id} />
                    <AdminOnly>
                        {ativa && (
                            <>
                                <Button variant="primary" onClick={() => setAcao('ajuste')}>
                                    <FontAwesomeIcon icon={faSliders} className="me-2" />
                                    Ajustar quantidade
                                </Button>
                                <Button variant="outline-primary" onClick={() => setAcao('mudanca')}>
                                    <FontAwesomeIcon icon={faRightLeft} className="me-2" />
                                    Mudar de estufa
                                </Button>
                                <Button variant="outline-secondary" onClick={() => setAcao('encerrar')}>
                                    <FontAwesomeIcon icon={faBoxArchive} className="me-2" />
                                    Encerrar
                                </Button>
                            </>
                        )}
                        {/* Exclusão só para cadastros feitos por engano, ainda sem histórico */}
                        {semHistorico && (
                            <Button variant="outline-danger" onClick={() => setConfirmarExclusao(true)}>
                                <FontAwesomeIcon icon={faTrash} className="me-2" />
                                Excluir
                            </Button>
                        )}
                    </AdminOnly>
                </div>
            </div>

            {!ativa && (
                <Alert variant="secondary">
                    Encerrada em {formatarData(semeadura.encerrada_em)}.
                    {semeadura.motivo_encerramento && <> Motivo: <span className="texto-longo">{semeadura.motivo_encerramento}</span></>}
                </Alert>
            )}

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Espécies</h2>
                    <div className="table-responsive">
                        <Table className="mb-0">
                            <thead>
                                <tr>
                                    <th>Espécie</th>
                                    <th className="text-end">Semeadas</th>
                                    <th className="text-end">Atuais</th>
                                </tr>
                            </thead>
                            <tbody>
                                {semeadura.especies.map(e => (
                                    <tr key={e.id}>
                                        <td>
                                            <Link to={`/especies/${e.especie_id}`}>{e.nome_popular}</Link>
                                            {e.nome_cientifico && <div className="nome-cientifico small">{e.nome_cientifico}</div>}
                                        </td>
                                        <td className="text-end">{formatarInteiro(e.quantidade_inicial)}</td>
                                        <td className="text-end fw-medium">{formatarInteiro(e.quantidade_atual)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            {semeadura.especies.length > 1 && (
                                <tfoot>
                                    <tr className="table-total">
                                        <td>Total</td>
                                        <td className="text-end">
                                            {formatarInteiro(semeadura.especies.reduce((s, e) => s + e.quantidade_inicial, 0))}
                                        </td>
                                        <td className="text-end">{formatarInteiro(semeadura.total_atual)}</td>
                                    </tr>
                                </tfoot>
                            )}
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <CondicoesSemeadura semeadura={semeadura} onAlterado={carregar} />

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Histórico</h2>
                    <div className="table-responsive">
                        <Table className="mb-0 tabela-cartoes" size="sm">
                            <thead>
                                <tr>
                                    <th>Data</th>
                                    <th>Registro</th>
                                    <th>Detalhes</th>
                                    <th>Responsável</th>
                                </tr>
                            </thead>
                            <tbody>
                                {historico.map((e, i) => (
                                    <tr key={i}>
                                        <td className="text-nowrap cartao-titulo">{formatarData(e.data)}</td>
                                        <td className="text-nowrap" data-label="Registro">{TIPO_EVENTO_LABEL[e.tipo]}</td>
                                        <td data-label="Detalhes">{descreverEvento(e)}</td>
                                        <td data-label="Responsável">{e.responsavel ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <AjusteModal show={acao === 'ajuste'} semeadura={semeadura} onFechar={() => setAcao(null)} onConcluido={atualizar} />
            <MudarEstufaModal show={acao === 'mudanca'} semeadura={semeadura} onFechar={() => setAcao(null)} onConcluido={atualizar} />
            <EncerrarModal show={acao === 'encerrar'} semeadura={semeadura} onFechar={() => setAcao(null)} onConcluido={atualizar} />

            <ConfirmModal
                show={confirmarExclusao}
                titulo="Excluir semeadura"
                mensagem={
                    <>
                        Excluir a semeadura de <strong>{formatarData(semeadura.data)}</strong> da estufa{' '}
                        <strong>{semeadura.estufa.identificacao}</strong>? Use só para registros feitos por engano:
                        semeaduras com histórico não podem ser excluídas.
                    </>
                }
                textoConfirmar="Excluir"
                variante="danger"
                carregando={excluindo}
                onConfirmar={excluir}
                onCancelar={() => setConfirmarExclusao(false)}
            />
        </div>
    );
};

export default SemeaduraDetalhe;
