import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { itemService } from '../services/itemService';
import { CATEGORIA_ITEM_LABEL, Item, LOCALIZACAO_ITEM_LABEL } from '../types';
import { formatarQuantidade, formatarUnidade } from '../utils/formatadores';

/** Itens do inventário (todos os usuários) com edição e exclusão para o administrador. */
const Itens: React.FC = () => {
    const { isAdmin } = useAuth();
    const toast = useToast();
    const [itens, setItens] = useState<Item[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [alvoExclusao, setAlvoExclusao] = useState<Item | null>(null);
    const [excluindo, setExcluindo] = useState(false);

    const carregar = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await itemService.listar();
            setItens(response.data.data ?? []);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao buscar itens'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const confirmarExclusao = async () => {
        if (!alvoExclusao) return;
        setExcluindo(true);
        try {
            // Com movimentações registradas a API apenas desativa; a mensagem informa o que ocorreu
            const response = await itemService.excluir(alvoExclusao.id);
            toast.sucesso(response.data.message);
            setAlvoExclusao(null);
            carregar();
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir item'));
            setAlvoExclusao(null);
        } finally {
            setExcluindo(false);
        }
    };

    const colunas = isAdmin ? 5 : 4; // a coluna de ações só existe para o administrador

    return (
        <>
            <div className="page-header">
                <div>
                    <h1>Inventário</h1>
                    <p className="page-subtitle">Sementes, adubos, ferramentas e equipamentos do horto.</p>
                </div>
                <AdminOnly>
                    <Link to="/inventario/novo" className="btn btn-primary">
                        <FontAwesomeIcon icon={faPlus} className="me-2" />
                        Novo item
                    </Link>
                </AdminOnly>
            </div>

            {error && <Alert variant="danger">{error}</Alert>}

            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" /></div>
            ) : (
                <div className="table-card">
                    <Table hover responsive className="mb-0">
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th>Categoria</th>
                                <th>Localização</th>
                                <th className="text-end">Saldo</th>
                                <AdminOnly><th className="text-end">Ações</th></AdminOnly>
                            </tr>
                        </thead>
                        <tbody>
                            {itens.length === 0 && (
                                <tr>
                                    <td colSpan={colunas} className="text-center text-muted py-4">
                                        Nenhum item cadastrado.
                                    </td>
                                </tr>
                            )}
                            {itens.map(i => (
                                <tr key={i.id}>
                                    <td className="fw-medium">{i.nome}</td>
                                    <td>{CATEGORIA_ITEM_LABEL[i.categoria]}</td>
                                    <td>{LOCALIZACAO_ITEM_LABEL[i.localizacao]}</td>
                                    <td className="text-end text-nowrap">
                                        {formatarQuantidade(i.saldo)} <span className="text-muted">{formatarUnidade(i)}</span>
                                    </td>
                                    <AdminOnly>
                                        <td className="text-end text-nowrap">
                                            <Link
                                                to={`/inventario/${i.id}/editar`}
                                                className="btn btn-sm btn-outline-secondary me-2"
                                                title="Editar"
                                                aria-label={`Editar ${i.nome}`}
                                            >
                                                <FontAwesomeIcon icon={faPen} />
                                            </Link>
                                            <Button
                                                size="sm"
                                                variant="outline-danger"
                                                title="Excluir"
                                                aria-label={`Excluir ${i.nome}`}
                                                onClick={() => setAlvoExclusao(i)}
                                            >
                                                <FontAwesomeIcon icon={faTrash} />
                                            </Button>
                                        </td>
                                    </AdminOnly>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </div>
            )}

            <ConfirmModal
                show={!!alvoExclusao}
                titulo="Excluir item"
                mensagem={
                    <>
                        Excluir o item <strong>{alvoExclusao?.nome}</strong>? Se ele tiver movimentações
                        registradas além do saldo inicial, será apenas desativado: deixa de aparecer no inventário,
                        mas o histórico é preservado.
                    </>
                }
                textoConfirmar="Excluir"
                variante="danger"
                carregando={excluindo}
                onConfirmar={confirmarExclusao}
                onCancelar={() => setAlvoExclusao(null)}
            />
        </>
    );
};

export default Itens;
