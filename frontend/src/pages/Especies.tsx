import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faPlus, faTrash, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import { useLinhaClicavel } from '../hooks/useLinhaClicavel';
import ConfirmModal from '../components/ConfirmModal';
import SugestoesBusca from '../components/SugestoesBusca';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { especieService, FiltroEspecies } from '../services/especieService';
import { ESTACAO_LABEL, ESTACOES, Especie } from '../types';
import { hoje } from '../utils/data';
import { dentroDoPeriodo, estacaoDaData, nomeEstacao } from '../utils/estacao';
import { formatarPeriodo } from '../utils/formatadores';

/**
 * RF12: espécies (todos os usuários), com busca por nome e filtro por período de cultivo;
 * edição e exclusão para o administrador (RF14, RF15).
 */
const Especies: React.FC = () => {
    const linha = useLinhaClicavel(); // a linha (ou o cartão) inteira abre o detalhe
    const { isAdmin } = useAuth();
    const toast = useToast();
    // Filtros na URL: o "voltar" do navegador mantém a seleção
    const [params, setParams] = useSearchParams();
    const estacao = (params.get('estacao') ?? '') as FiltroEspecies['estacao'] | '';
    const buscaUrl = params.get('busca') ?? '';
    const [busca, setBusca] = useState(buscaUrl);
    const estacaoHoje = estacaoDaData(hoje());
    const [especies, setEspecies] = useState<Especie[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [alvoExclusao, setAlvoExclusao] = useState<Especie | null>(null);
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

    const filtrando = !!(buscaUrl || estacao);

    const carregar = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const filtro: FiltroEspecies = {};
            if (buscaUrl) filtro.busca = buscaUrl;
            if (estacao) filtro.estacao = estacao;
            const response = await especieService.listar(filtro);
            setEspecies(response.data.data ?? []);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao buscar espécies'));
        } finally {
            setLoading(false);
        }
    }, [buscaUrl, estacao]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const confirmarExclusao = async () => {
        if (!alvoExclusao) return;
        setExcluindo(true);
        try {
            // RF15: com semeaduras registradas a API apenas desativa; a mensagem informa o que ocorreu
            const response = await especieService.excluir(alvoExclusao.id);
            toast.sucesso(response.data.message);
            setAlvoExclusao(null);
            carregar();
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir espécie'));
            setAlvoExclusao(null);
        } finally {
            setExcluindo(false);
        }
    };

    const colunas = isAdmin ? 4 : 3; // a coluna de ações só existe para o administrador

    return (
        <>
            <div className="page-header">
                <div>
                    <h1>Espécies</h1>
                    <p className="page-subtitle">Espécies cultivadas no horto, com período de cultivo e procedimentos.</p>
                </div>
                <AdminOnly>
                    <Link to="/especies/nova" className="btn btn-primary">
                        <FontAwesomeIcon icon={faPlus} className="me-2" />
                        Nova espécie
                    </Link>
                </AdminOnly>
            </div>

            <Row className="g-2 mb-3">
                <Col xs={12} md={6}>
                    <Form.Control
                        type="search"
                        placeholder="Buscar por nome popular ou científico..."
                        aria-label="Buscar espécie por nome"
                        value={busca}
                        onChange={e => setBusca(e.target.value)}
                    />
                </Col>
                <Col xs={12} md={4}>
                    <Form.Select aria-label="Filtrar por período de cultivo" value={estacao}
                                 onChange={e => alterarFiltro('estacao', e.target.value)}>
                        <option value="">Qualquer período</option>
                        <option value="agora">Cultiváveis agora ({nomeEstacao(estacaoHoje)})</option>
                        {ESTACOES.map(s => <option key={s} value={s}>{ESTACAO_LABEL[s]}</option>)}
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
                                <th>Espécie</th>
                                <th>Família</th>
                                <th>Período de cultivo</th>
                                <AdminOnly><th className="text-end">Ações</th></AdminOnly>
                            </tr>
                        </thead>
                        <tbody>
                            {especies.length === 0 && (
                                <tr>
                                    <td colSpan={colunas} className="text-center text-muted py-4">
                                        {filtrando ? 'Nenhuma espécie encontrada com estes filtros.' : 'Nenhuma espécie cadastrada.'}
                                        {buscaUrl && <SugestoesBusca termo={buscaUrl} tipo="especie" onEscolher={setBusca} />}
                                    </td>
                                </tr>
                            )}
                            {especies.map(e => (
                                <tr key={e.id} {...linha(`/especies/${e.id}`)}>
                                    <td className="cartao-titulo">
                                        <Link to={`/especies/${e.id}`} className="fw-medium">{e.nome_popular}</Link>
                                        {e.nome_cientifico && (
                                            <div className="nome-cientifico small">{e.nome_cientifico}</div>
                                        )}
                                    </td>
                                    <td data-label="Família">{e.familia ?? '—'}</td>
                                    <td data-label="Período">
                                        {formatarPeriodo(e.estacoes)}
                                        {/* RF10: aviso discreto quando hoje está fora do período */}
                                        {!dentroDoPeriodo(e, hoje()) && (
                                            <FontAwesomeIcon icon={faTriangleExclamation} className="text-warning ms-2"
                                                             title={`Fora do período de cultivo agora (${nomeEstacao(estacaoHoje)})`} />
                                        )}
                                    </td>
                                    <AdminOnly>
                                        <td className="text-end text-nowrap cartao-acoes">
                                            <Link
                                                to={`/especies/${e.id}/editar`}
                                                className="btn btn-sm btn-outline-secondary me-2"
                                                title="Editar"
                                                aria-label={`Editar ${e.nome_popular}`}
                                            >
                                                <FontAwesomeIcon icon={faPen} />
                                            </Link>
                                            <Button
                                                size="sm"
                                                variant="outline-danger"
                                                title="Excluir"
                                                aria-label={`Excluir ${e.nome_popular}`}
                                                onClick={() => setAlvoExclusao(e)}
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
                titulo="Excluir espécie"
                mensagem={
                    <>
                        Excluir a espécie <strong>{alvoExclusao?.nome_popular}</strong>? Se ela tiver semeaduras
                        registradas, será apenas desativada: deixa de aparecer nas listas, mas o histórico é preservado.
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

export default Especies;
