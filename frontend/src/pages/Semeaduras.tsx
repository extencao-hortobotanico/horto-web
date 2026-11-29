import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import { useLinhaClicavel } from '../hooks/useLinhaClicavel';
import CondicaoBadge from '../components/CondicaoBadge';
import { mensagemErro } from '../services/api';
import { estufaService } from '../services/estufaService';
import { FiltroSemeaduras, semeaduraService } from '../services/semeaduraService';
import { Estufa, Semeadura, STATUS_SEMEADURA_LABEL, StatusSemeadura } from '../types';
import { formatarData, formatarInteiro } from '../utils/formatadores';

type FiltroStatus = StatusSemeadura | 'todas';

type FiltroCondicao = NonNullable<FiltroSemeaduras['condicao']> | '';

/** Semeaduras (todos os usuários), por padrão só as ativas, com filtros de estufa e condição (RF25). */
const Semeaduras: React.FC = () => {
    const linha = useLinhaClicavel(); // a linha (ou o cartão) inteira abre o detalhe
    // Filtros na URL: o "voltar" do navegador e os links de outras telas mantêm a seleção
    const [params, setParams] = useSearchParams();
    const status = (params.get('status') as FiltroStatus | null) ?? 'ativa';
    const estufaId = params.get('estufa_id') ?? '';
    const condicao = (params.get('condicao') ?? '') as FiltroCondicao;
    // RF60: sem registro de condição há N dias (link do painel inicial)
    const semAcompanhamento = params.get('sem_acompanhamento') ?? '';
    const diasAcompanhamento = semAcompanhamento || '15';

    const [semeaduras, setSemeaduras] = useState<Semeadura[]>([]);
    const [estufas, setEstufas] = useState<Estufa[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const alterarFiltro = (nome: string, valor: string, padrao: string) =>
        setParams(atual => {
            const novo = new URLSearchParams(atual);
            if (valor === padrao) novo.delete(nome); else novo.set(nome, valor);
            return novo;
        }, { replace: true });

    /** O seletor de condição também oferece "sem acompanhamento", que usa outro parâmetro da URL. */
    const alterarCondicao = (valor: string) =>
        setParams(atual => {
            const novo = new URLSearchParams(atual);
            novo.delete('condicao');
            novo.delete('sem_acompanhamento');
            if (valor === 'atrasada') novo.set('sem_acompanhamento', diasAcompanhamento);
            else if (valor) novo.set('condicao', valor);
            return novo;
        }, { replace: true });

    useEffect(() => {
        estufaService.listar()
            .then(res => setEstufas(res.data.data ?? []))
            .catch(() => setEstufas([])); // o filtro por estufa é opcional
    }, []);

    const carregar = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const filtro: FiltroSemeaduras = { status };
            if (estufaId) filtro.estufa_id = Number(estufaId);
            if (condicao) filtro.condicao = condicao;
            if (semAcompanhamento) filtro.sem_acompanhamento = Number(semAcompanhamento);
            const response = await semeaduraService.listar(filtro);
            setSemeaduras(response.data.data ?? []);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao buscar semeaduras'));
        } finally {
            setLoading(false);
        }
    }, [status, estufaId, condicao, semAcompanhamento]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const total = semeaduras.reduce((soma, s) => soma + s.total_atual, 0);

    return (
        <>
            <div className="page-header">
                <div>
                    <h1>Semeaduras</h1>
                    <p className="page-subtitle">Plantios feitos no horto, com as espécies e quantidades atuais.</p>
                </div>
                <AdminOnly>
                    <Link to="/semeaduras/nova" className="btn btn-primary">
                        <FontAwesomeIcon icon={faPlus} className="me-2" />
                        Nova semeadura
                    </Link>
                </AdminOnly>
            </div>

            <Row className="g-2 mb-3">
                <Col xs={12} sm={6} md={3}>
                    <Form.Select
                        aria-label="Filtrar por situação"
                        value={status}
                        onChange={e => alterarFiltro('status', e.target.value, 'ativa')}
                    >
                        <option value="ativa">Ativas</option>
                        <option value="encerrada">Encerradas</option>
                        <option value="todas">Todas</option>
                    </Form.Select>
                </Col>
                <Col xs={12} sm={6} md={3}>
                    <Form.Select
                        aria-label="Filtrar por estufa"
                        value={estufaId}
                        onChange={e => alterarFiltro('estufa_id', e.target.value, '')}
                    >
                        <option value="">Todas as estufas</option>
                        {estufas.map(e => <option key={e.id} value={e.id}>{e.identificacao}</option>)}
                    </Form.Select>
                </Col>
                <Col xs={12} sm={6} md={3}>
                    <Form.Select
                        aria-label="Filtrar por condição"
                        value={semAcompanhamento ? 'atrasada' : condicao}
                        onChange={e => alterarCondicao(e.target.value)}
                    >
                        <option value="">Qualquer condição</option>
                        <option value="ruim">Só condição ruim</option>
                        <option value="boa">Só condição boa</option>
                        <option value="atrasada">Sem acompanhamento há {diasAcompanhamento}+ dias</option>
                        <option value="sem_registro">Sem registro de condição</option>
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
                                <th>Data</th>
                                <th>Estufa</th>
                                <th>Espécies</th>
                                <th className="text-end">Plantas</th>
                                <th>Condição</th>
                                {status !== 'ativa' && <th>Situação</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {semeaduras.length === 0 && (
                                <tr>
                                    <td colSpan={status !== 'ativa' ? 6 : 5} className="text-center text-muted py-4">
                                        Nenhuma semeadura encontrada.
                                    </td>
                                </tr>
                            )}
                            {semeaduras.map(s => (
                                <tr key={s.id} {...linha(`/semeaduras/${s.id}`)}>
                                    <td className="text-nowrap cartao-titulo">
                                        <Link to={`/semeaduras/${s.id}`} className="fw-medium">{formatarData(s.data)}</Link>
                                    </td>
                                    <td data-label="Estufa">{s.estufa.identificacao}</td>
                                    <td data-label="Espécies">
                                        {s.especies.map(e => (
                                            <div key={e.id}>
                                                {e.nome_popular}{' '}
                                                <span className="text-muted small">({formatarInteiro(e.quantidade_atual)})</span>
                                            </div>
                                        ))}
                                    </td>
                                    <td className="text-end" data-label="Plantas">{formatarInteiro(s.total_atual)}</td>
                                    <td data-label="Condição"><CondicaoBadge condicao={s.condicao_atual} comData /></td>
                                    {status !== 'ativa' && (
                                        <td data-label="Situação">
                                            <Badge bg={s.status === 'ativa' ? 'success' : 'secondary'}>
                                                {STATUS_SEMEADURA_LABEL[s.status]}
                                            </Badge>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                        {semeaduras.length > 1 && (
                            <tfoot>
                                <tr className="table-total">
                                    <td colSpan={3}>Total ({semeaduras.length} semeaduras)</td>
                                    <td className="text-end" data-label="Plantas">{formatarInteiro(total)}</td>
                                    <td />
                                    {status !== 'ativa' && <td />}
                                </tr>
                            </tfoot>
                        )}
                    </Table>
                </div>
            )}
        </>
    );
};

export default Semeaduras;
