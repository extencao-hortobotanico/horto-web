import React, { useEffect, useState } from 'react';
import { Alert, Card, Col, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import CondicaoBadge from '../components/CondicaoBadge';
import { mensagemErro } from '../services/api';
import { estufaService } from '../services/estufaService';
import { Estufa, Semeadura, TotalEspecieEstufa } from '../types';
import { formatarData, formatarInteiro, formatarNumero } from '../utils/formatadores';

/**
 * RF05: conteúdo da estufa — semeaduras ativas com data, espécies, quantidades e condição atual,
 * e o total de cada espécie. Visível a todos.
 */
const EstufaDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [estufa, setEstufa] = useState<Estufa | null>(null);
    const [semeaduras, setSemeaduras] = useState<Semeadura[]>([]);
    const [especies, setEspecies] = useState<TotalEspecieEstufa[]>([]);
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);

    useEffect(() => {
        setCarregando(true);
        setError('');
        Promise.all([estufaService.buscar(Number(id)), estufaService.conteudo(Number(id))])
            .then(([resEstufa, resConteudo]) => {
                setEstufa(resEstufa.data.data!);
                setSemeaduras(resConteudo.data.data?.semeaduras ?? []);
                setEspecies(resConteudo.data.data?.especies ?? []);
            })
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar estufa')))
            .finally(() => setCarregando(false));
    }, [id]);

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (error || !estufa) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Estufa</h1></div>
                <Alert variant="danger">{error || 'Estufa não encontrada'}</Alert>
                <Link to="/estufas" className="btn btn-outline-secondary">Voltar para estufas</Link>
            </div>
        );
    }

    return (
        <div className="detalhe-page">
            <div className="page-header">
                <div>
                    <h1>{estufa.identificacao}</h1>
                    <p className="page-subtitle">
                        {formatarNumero(estufa.comprimento)} m × {formatarNumero(estufa.largura)} m = {formatarNumero(estufa.area)} m²
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link to="/estufas" className="btn btn-outline-secondary">Voltar</Link>
                    <AdminOnly>
                        <Link to={`/semeaduras/nova?estufa_id=${estufa.id}`} className="btn btn-primary">
                            <FontAwesomeIcon icon={faPlus} className="me-2" />
                            Nova semeadura
                        </Link>
                        <Link to={`/estufas/${estufa.id}/editar`} className="btn btn-outline-secondary">
                            <FontAwesomeIcon icon={faPen} className="me-2" />
                            Editar
                        </Link>
                    </AdminOnly>
                </div>
            </div>

            <Row className="g-3 mb-3">
                <Col sm={6}>
                    <div className="area-preview">
                        <span className="area-preview-label">Total de plantas</span>
                        <span className="area-preview-valor">{formatarInteiro(estufa.total_plantas)}</span>
                    </div>
                </Col>
                <Col sm={6}>
                    <div className="area-preview">
                        <span className="area-preview-label">Semeaduras ativas</span>
                        <span className="area-preview-valor">{formatarInteiro(estufa.semeaduras_ativas)}</span>
                    </div>
                </Col>
            </Row>

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Total por espécie</h2>
                    {especies.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma planta nesta estufa.</p>
                    ) : (
                        <div className="table-responsive">
                            <Table size="sm" className="mb-0">
                                <thead>
                                    <tr>
                                        <th>Espécie</th>
                                        <th className="text-end">Plantas</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {especies.map(e => (
                                        <tr key={e.especie_id}>
                                            <td>
                                                <Link to={`/especies/${e.especie_id}`}>{e.nome_popular}</Link>
                                                {e.nome_cientifico && <span className="nome-cientifico small ms-2">{e.nome_cientifico}</span>}
                                            </td>
                                            <td className="text-end">{formatarInteiro(e.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}
                </Card.Body>
            </Card>

            <Card>
                <Card.Body>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <h2 className="mb-0">Semeaduras</h2>
                        {semeaduras.length > 0 && (
                            <Link to={`/semeaduras?estufa_id=${estufa.id}`} className="small">Ver na lista de semeaduras</Link>
                        )}
                    </div>
                    {semeaduras.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma semeadura ativa nesta estufa.</p>
                    ) : (
                        <div className="table-responsive">
                            <Table size="sm" hover className="mb-0 tabela-cartoes">
                                <thead>
                                    <tr>
                                        <th>Data</th>
                                        <th>Espécies</th>
                                        <th className="text-end">Plantas</th>
                                        <th>Condição</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {semeaduras.map(s => (
                                        <tr key={s.id}>
                                            <td className="text-nowrap cartao-titulo">
                                                <Link to={`/semeaduras/${s.id}`} className="fw-medium">{formatarData(s.data)}</Link>
                                            </td>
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
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}
                </Card.Body>
            </Card>
        </div>
    );
};

export default EstufaDetalhe;
