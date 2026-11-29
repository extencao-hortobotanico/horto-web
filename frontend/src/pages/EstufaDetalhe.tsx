import React, { useEffect, useState } from 'react';
import { Alert, Card, Col, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import HistoricoRegistro from '../components/HistoricoRegistro';
import SemeaduraResumo from '../components/SemeaduraResumo';
import VisualizadorFotos from '../components/VisualizadorFotos';
import { mensagemErro } from '../services/api';
import { estufaService } from '../services/estufaService';
import { Estufa, Semeadura, TotalEspecieEstufa } from '../types';
import { formatarData, formatarInteiro, formatarNumero } from '../utils/formatadores';

/**
 * RF05: conteúdo da estufa — semeaduras ativas com data, espécies, quantidades e condição atual,
 * e o total de cada espécie, com a última foto de cada semeadura (RF66). Visível a todos.
 */
const EstufaDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [estufa, setEstufa] = useState<Estufa | null>(null);
    const [semeaduras, setSemeaduras] = useState<Semeadura[]>([]);
    const [especies, setEspecies] = useState<TotalEspecieEstufa[]>([]);
    const [aberta, setAberta] = useState<number | null>(null); // RF51: índice no visualizador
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

    // RF66: semeaduras com foto, para abrir no visualizador
    const comFoto = semeaduras.filter(s => s.ultima_foto);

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
                    <HistoricoRegistro entidade="estufa" entidadeId={estufa.id} />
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
                    {/* RF05/RF66: data, espécies com quantidades, condição atual e a última foto */}
                    {semeaduras.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma semeadura ativa nesta estufa.</p>
                    ) : (
                        semeaduras.map(s => (
                            <SemeaduraResumo
                                key={s.id}
                                semeadura={s}
                                onAbrirFoto={() => setAberta(comFoto.findIndex(c => c.id === s.id))}
                            />
                        ))
                    )}
                </Card.Body>
            </Card>

            {/* Cada foto compara com as espécies da própria semeadura */}
            <VisualizadorFotos
                fotos={comFoto.map(s => ({
                    chave: s.id,
                    url: s.ultima_foto!.url,
                    titulo: formatarData(s.ultima_foto!.data),
                    classificacao: s.ultima_foto!.classificacao,
                    detalhes: [`Semeadura de ${formatarData(s.data)}: ${s.especies.map(e => e.nome_popular).join(', ')}`],
                    especies: s.especies.map(e => ({ id: e.especie_id, nome: e.nome_popular })),
                }))}
                indice={aberta}
                onFechar={() => setAberta(null)}
            />
        </div>
    );
};

export default EstufaDetalhe;
