import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRightArrowLeft, faPen } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import HistoricoRegistro from '../components/HistoricoRegistro';
import MovimentacaoModal from '../components/MovimentacaoModal';
import { mensagemErro } from '../services/api';
import { itemService } from '../services/itemService';
import { CATEGORIA_ITEM_LABEL, Item, LOCALIZACAO_ITEM_LABEL, Movimentacao, TIPO_MOVIMENTACAO_LABEL } from '../types';
import { diaLocal } from '../utils/data';
import { formatarData, formatarQuantidade, formatarUnidade } from '../utils/formatadores';

/** "+2,5" / "−1" / "—" (transferência não altera o saldo). */
function formatarEfeito(m: Movimentacao): string {
    if (m.efeito === 0) return '—';
    return `${m.efeito > 0 ? '+' : '−'}${formatarQuantidade(Math.abs(m.efeito))}`;
}

/** Item do inventário: saldo, localização e histórico de movimentações (RF29, RF31). Visível a todos. */
const ItemDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [item, setItem] = useState<Item | null>(null);
    const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [movimentando, setMovimentando] = useState(false);

    const carregarHistorico = useCallback(async () => {
        const response = await itemService.historico(Number(id));
        setMovimentacoes(response.data.data ?? []);
    }, [id]);

    useEffect(() => {
        setCarregando(true);
        setError('');
        Promise.all([itemService.buscar(Number(id)), carregarHistorico()])
            .then(([res]) => setItem(res.data.data!))
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar item')))
            .finally(() => setCarregando(false));
    }, [id, carregarHistorico]);

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (error || !item) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Item</h1></div>
                <Alert variant="danger">{error || 'Item não encontrado'}</Alert>
                <Link to="/inventario" className="btn btn-outline-secondary">Voltar para o inventário</Link>
            </div>
        );
    }

    const unidade = formatarUnidade(item);
    // Movimentações não podem ser anteriores ao cadastro do item (a mais antiga é o saldo inicial)
    const dataMinima = diaLocal(item.criado_em);

    return (
        <div className="detalhe-page">
            <div className="page-header">
                <div>
                    <h1>{item.nome}</h1>
                    <p className="page-subtitle">
                        {CATEGORIA_ITEM_LABEL[item.categoria]} · {LOCALIZACAO_ITEM_LABEL[item.localizacao]}
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link to="/inventario" className="btn btn-outline-secondary">Voltar</Link>
                    <HistoricoRegistro entidade="item" entidadeId={item.id} />
                    <AdminOnly>
                        <Button variant="primary" onClick={() => setMovimentando(true)}>
                            <FontAwesomeIcon icon={faArrowRightArrowLeft} className="me-2" />
                            Registrar movimentação
                        </Button>
                        <Link to={`/inventario/${item.id}/editar`} className="btn btn-outline-secondary">
                            <FontAwesomeIcon icon={faPen} className="me-2" />
                            Editar
                        </Link>
                    </AdminOnly>
                </div>
            </div>

            <div className="area-preview mb-3">
                <span className="area-preview-label">Saldo atual</span>
                <span className="area-preview-valor">{formatarQuantidade(item.saldo)} {unidade}</span>
            </div>

            <Card>
                <Card.Body>
                    <h2 className="mb-3">Histórico de movimentações</h2>
                    {movimentacoes.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma movimentação registrada.</p>
                    ) : (
                        <div className="table-responsive">
                            <Table size="sm" className="mb-0 tabela-cartoes">
                                <thead>
                                    <tr>
                                        <th>Data</th>
                                        <th>Tipo</th>
                                        <th className="text-end">Quantidade</th>
                                        <th className="text-end">Saldo</th>
                                        <th>Motivo</th>
                                        <th>Responsável</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {movimentacoes.map(m => (
                                        <tr key={m.id}>
                                            <td className="text-nowrap cartao-titulo">{formatarData(m.data)}</td>
                                            <td className="text-nowrap" data-label="Tipo">
                                                {TIPO_MOVIMENTACAO_LABEL[m.tipo]}
                                                {m.inicial && <Badge bg="light" text="dark" className="ms-1">inicial</Badge>}
                                                {m.tipo === 'transferencia' && m.local_origem && m.local_destino && (
                                                    <div className="small text-muted">
                                                        {LOCALIZACAO_ITEM_LABEL[m.local_origem]} → {LOCALIZACAO_ITEM_LABEL[m.local_destino]}
                                                    </div>
                                                )}
                                            </td>
                                            <td data-label="Quantidade" className={`text-end text-nowrap ${m.efeito < 0 ? 'text-danger' : m.efeito > 0 ? 'text-success' : ''}`}>
                                                {formatarEfeito(m)}
                                            </td>
                                            <td className="text-end text-nowrap" data-label="Saldo">{formatarQuantidade(m.saldo_apos)}</td>
                                            <td className="texto-longo" data-label="Motivo">{m.motivo}</td>
                                            <td data-label="Responsável">{m.responsavel ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}
                </Card.Body>
            </Card>

            <MovimentacaoModal
                show={movimentando}
                item={item}
                dataMinima={dataMinima}
                onFechar={() => setMovimentando(false)}
                onConcluido={atualizado => {
                    setItem(atualizado);
                    carregarHistorico().catch(() => undefined);
                }}
            />
        </div>
    );
};

export default ItemDetalhe;
