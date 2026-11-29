import React, { useEffect, useState } from 'react';
import { Alert, Badge, Card, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import FotosReferencia from '../components/FotosReferencia';
import GaleriaFotos from '../components/GaleriaFotos';
import VisualizadorFotos from '../components/VisualizadorFotos';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { EspecieDetalhe as Especie, EstufaComEspecie, FotoCondicaoEspecie, TIPO_PROCEDIMENTO_LABEL } from '../types';
import { hoje } from '../utils/data';
import { dentroDoPeriodo, estacaoDaData, nomeEstacao } from '../utils/estacao';
import { formatarData, formatarInteiro, formatarPeriodo } from '../utils/formatadores';

/**
 * RF13: ficha da espécie — dados, período de cultivo com aviso fora de época (RF10), estufas onde há
 * plantas, fotos de referência (RF22) e procedimentos (RF11). Visível a todos.
 */
const EspecieDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [especie, setEspecie] = useState<Especie | null>(null);
    const [estufas, setEstufas] = useState<EstufaComEspecie[]>([]);
    const [fotosRecentes, setFotosRecentes] = useState<FotoCondicaoEspecie[]>([]);
    const [aberta, setAberta] = useState<number | null>(null); // RF51: índice no visualizador
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);

    useEffect(() => {
        setCarregando(true);
        setError('');
        Promise.all([especieService.buscar(Number(id)), especieService.estufas(Number(id))])
            .then(([resEspecie, resEstufas]) => {
                setEspecie(resEspecie.data.data!);
                setEstufas(resEstufas.data.data ?? []);
            })
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar espécie')))
            .finally(() => setCarregando(false));
        // RF54: as fotos são complemento; uma falha aqui não impede de ver a ficha
        especieService.fotosRecentes(Number(id))
            .then(res => setFotosRecentes(res.data.data ?? []))
            .catch(() => setFotosRecentes([]));
    }, [id]);

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (error || !especie) {
        return (
            <div className="form-page">
                <div className="page-header">
                    <h1>Espécie</h1>
                </div>
                <Alert variant="danger">{error || 'Espécie não encontrada'}</Alert>
                <Link to="/especies" className="btn btn-outline-secondary">Voltar para espécies</Link>
            </div>
        );
    }

    // RF10: hoje fora do período informado (espécie sem período não gera aviso)
    const estacaoHoje = estacaoDaData(hoje());
    const foraDoPeriodo = !dentroDoPeriodo(especie, hoje());

    return (
        <div className="form-page">
            <div className="page-header">
                <div>
                    <h1>{especie.nome_popular}</h1>
                    {especie.nome_cientifico && (
                        <p className="page-subtitle nome-cientifico">{especie.nome_cientifico}</p>
                    )}
                </div>
                <div className="d-flex gap-2">
                    <Link to="/especies" className="btn btn-outline-secondary">Voltar</Link>
                    <AdminOnly>
                        <Link to={`/especies/${especie.id}/editar`} className="btn btn-primary">
                            <FontAwesomeIcon icon={faPen} className="me-2" />
                            Editar
                        </Link>
                    </AdminOnly>
                </div>
            </div>

            {foraDoPeriodo && (
                <Alert variant="warning">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="me-2" />
                    Hoje é {nomeEstacao(estacaoHoje)}, fora do período de cultivo desta espécie
                    ({formatarPeriodo(especie.estacoes).toLowerCase()}). O cultivo pode não ser adequado no momento.
                </Alert>
            )}

            <Card className="mb-3">
                <Card.Body>
                    <dl className="dados-lista">
                        <dt>Família</dt>
                        <dd>{especie.familia ?? '—'}</dd>
                        <dt>Período de cultivo</dt>
                        <dd>{formatarPeriodo(especie.estacoes)}</dd>
                        <dt>Observações</dt>
                        <dd className="texto-longo">{especie.observacoes ?? '—'}</dd>
                    </dl>
                </Card.Body>
            </Card>

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Onde há plantas</h2>
                    {estufas.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma planta desta espécie nas semeaduras ativas.</p>
                    ) : (
                        <ul className="list-unstyled mb-0">
                            {estufas.map(e => (
                                <li key={e.estufa_id} className="d-flex justify-content-between py-1 border-bottom">
                                    <Link to={`/estufas/${e.estufa_id}`}>{e.identificacao}</Link>
                                    <span>
                                        <strong>{formatarInteiro(e.total)}</strong>
                                        <span className="text-muted small"> planta(s) em {e.semeaduras} semeadura(s)</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card.Body>
            </Card>

            {/* RF54: como a espécie está nas semeaduras ativas */}
            {fotosRecentes.length > 0 && (
                <Card className="mb-3">
                    <Card.Body>
                        <h2 className="mb-1">Fotos recentes nas semeaduras</h2>
                        <p className="text-muted small mb-3">Registros de condição mais recentes das semeaduras ativas com esta espécie.</p>
                        <GaleriaFotos
                            itens={fotosRecentes.map(f => ({
                                chave: f.condicao_id,
                                miniatura: f.url_miniatura,
                                classificacao: f.classificacao,
                                linhas: [formatarData(f.data), f.estufa],
                            }))}
                            onAbrir={setAberta}
                        />
                    </Card.Body>
                </Card>
            )}

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-1">Fotos de referência</h2>
                    <p className="text-muted small mb-3">Para comparar com as plantas ao registrar a condição.</p>
                    <FotosReferencia especieId={especie.id} />
                </Card.Body>
            </Card>

            <Card>
                <Card.Body>
                    <h2 className="mb-3">Procedimentos de cultivo</h2>
                    {especie.procedimentos.length === 0 ? (
                        <p className="text-muted mb-0">Nenhum procedimento registrado.</p>
                    ) : (
                        <ol className="procedimentos-lista">
                            {especie.procedimentos.map(p => (
                                <li key={p.id}>
                                    <Badge bg="light" text="dark" className="mb-1">
                                        {TIPO_PROCEDIMENTO_LABEL[p.tipo]}
                                    </Badge>
                                    <div className="texto-longo">{p.descricao}</div>
                                </li>
                            ))}
                        </ol>
                    )}
                </Card.Body>
            </Card>
            <VisualizadorFotos
                fotos={fotosRecentes.map(f => ({
                    chave: f.condicao_id,
                    url: f.url,
                    titulo: formatarData(f.data),
                    classificacao: f.classificacao,
                    detalhes: [`Estufa ${f.estufa}`, f.observacao, f.responsavel && `Registrado por ${f.responsavel}`],
                }))}
                indice={aberta}
                onFechar={() => setAberta(null)}
                especiesComparacao={[{ id: especie.id, nome: especie.nome_popular }]}
            />
        </div>
    );
};

export default EspecieDetalhe;
