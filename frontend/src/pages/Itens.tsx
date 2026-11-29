import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import { useLinhaClicavel } from '../hooks/useLinhaClicavel';
import ConfirmModal from '../components/ConfirmModal';
import SugestoesBusca from '../components/SugestoesBusca';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { FiltroItens, itemService } from '../services/itemService';
import {
    CATEGORIA_ITEM_LABEL, CATEGORIAS_ITEM, CategoriaItem, Item, LOCALIZACAO_ITEM_LABEL, LOCALIZACOES_ITEM, LocalizacaoItem
} from '../types';
import { formatarQuantidade, formatarUnidade } from '../utils/formatadores';

/** RF30: itens do inventário com saldo, busca por nome e filtros (todos os usuários). */
const Itens: React.FC = () => {
    const linha = useLinhaClicavel(); // a linha (ou o cartão) inteira abre o detalhe
    const { isAdmin } = useAuth();
    const toast = useToast();
    // Filtros na URL: o "voltar" do navegador mantém a seleção
    const [params, setParams] = useSearchParams();
    const categoria = (params.get('categoria') ?? '') as CategoriaItem | '';
    const localizacao = (params.get('localizacao') ?? '') as LocalizacaoItem | '';
    const saldo = params.get('saldo') === 'zerado' ? 'zerado' : ''; // RF63: link do painel inicial
    const buscaUrl = params.get('busca') ?? '';
    const [busca, setBusca] = useState(buscaUrl);
    const [itens, setItens] = useState<Item[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [alvoExclusao, setAlvoExclusao] = useState<Item | null>(null);
    const [excluindo, setExcluindo] = useState(false);

    const alterarFiltro = useCallback((nome: string, valor: string) =>
        setParams(atual => {
            const novo = new URLSearchParams(atual);
            if (valor) novo.set(nome, valor); else novo.delete(nome);
            return novo;
        }, { replace: true }), [setParams]);

    // Busca por nome: espera a pessoa parar de digitar antes de consultar a API
    useEffect(() => {
        const timer = setTimeout(() => alterarFiltro('busca', busca.trim()), 350);
        return () => clearTimeout(timer);
    }, [busca, alterarFiltro]);

    const filtrando = !!(buscaUrl || categoria || localizacao || saldo);

    const carregar = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const filtro: FiltroItens = {};
            if (buscaUrl) filtro.busca = buscaUrl;
            if (categoria) filtro.categoria = categoria;
            if (localizacao) filtro.localizacao = localizacao;
            if (saldo) filtro.saldo = saldo;
            const response = await itemService.listar(filtro);
            setItens(response.data.data ?? []);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao buscar itens'));
        } finally {
            setLoading(false);
        }
    }, [buscaUrl, categoria, localizacao, saldo]);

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

            <Row className="g-2 mb-3">
                <Col xs={12} md={5}>
                    <Form.Control
                        type="search"
                        placeholder="Buscar por nome..."
                        aria-label="Buscar item por nome"
                        value={busca}
                        onChange={e => setBusca(e.target.value)}
                    />
                </Col>
                <Col xs={6} md={3}>
                    <Form.Select aria-label="Filtrar por categoria" value={categoria}
                                 onChange={e => alterarFiltro('categoria', e.target.value)}>
                        <option value="">Todas as categorias</option>
                        {CATEGORIAS_ITEM.map(c => <option key={c} value={c}>{CATEGORIA_ITEM_LABEL[c]}</option>)}
                    </Form.Select>
                </Col>
                <Col xs={6} md={3}>
                    <Form.Select aria-label="Filtrar por localização" value={localizacao}
                                 onChange={e => alterarFiltro('localizacao', e.target.value)}>
                        <option value="">Todos os locais</option>
                        {LOCALIZACOES_ITEM.map(l => <option key={l} value={l}>{LOCALIZACAO_ITEM_LABEL[l]}</option>)}
                    </Form.Select>
                </Col>
            </Row>

            {error && <Alert variant="danger">{error}</Alert>}

            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" /></div>
            ) : (
                <div className="table-card">
                    <Table hover responsive className="mb-0 tabela-cartoes">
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
                                        {filtrando ? 'Nenhum item encontrado com estes filtros.' : 'Nenhum item cadastrado.'}
                                        {buscaUrl && <SugestoesBusca termo={buscaUrl} tipo="item" onEscolher={setBusca} />}
                                    </td>
                                </tr>
                            )}
                            {itens.map(i => (
                                <tr key={i.id} {...linha(`/inventario/${i.id}`)}>
                                    <td className="cartao-titulo"><Link to={`/inventario/${i.id}`} className="fw-medium">{i.nome}</Link></td>
                                    <td data-label="Categoria">{CATEGORIA_ITEM_LABEL[i.categoria]}</td>
                                    <td data-label="Localização">{LOCALIZACAO_ITEM_LABEL[i.localizacao]}</td>
                                    <td className="text-end text-nowrap" data-label="Saldo">
                                        {formatarQuantidade(i.saldo)} <span className="text-muted">{formatarUnidade(i)}</span>
                                    </td>
                                    <AdminOnly>
                                        <td className="text-end text-nowrap cartao-acoes">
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
