import React, { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPen, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import HistoricoRegistro from '../components/HistoricoRegistro';
import FotosReferencia from '../components/FotosReferencia';
import GaleriaFotos from '../components/GaleriaFotos';
import SemeaduraResumo from '../components/SemeaduraResumo';
import VisualizadorFotos, { FotoVisual } from '../components/VisualizadorFotos';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { semeaduraService } from '../services/semeaduraService';
import {
    EspecieDetalhe as Especie, EstufaComEspecie, FotoCondicaoEspecie, Procedimento, Semeadura, TIPO_PROCEDIMENTO_LABEL
} from '../types';
import { hoje } from '../utils/data';
import { dentroDoPeriodo, estacaoDaData, nomeEstacao } from '../utils/estacao';
import { formatarData, formatarInteiro, formatarPeriodo } from '../utils/formatadores';

/** Procedimento com mais de uma linha ou texto longo aparece resumido (RF65). */
const RESUMO_MAX = 140;
const ehLongo = (p: Procedimento) => p.descricao.length > RESUMO_MAX || p.descricao.includes('\n');

/**
 * RF13: ficha da espécie — dados, período de cultivo com aviso fora de época (RF10), estufas e semeaduras
 * ativas onde há plantas com a última foto (RF64), fotos recentes (RF54), referências (RF22) e
 * procedimentos resumidos (RF65). Visível a todos.
 */
const EspecieDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [especie, setEspecie] = useState<Especie | null>(null);
    const [estufas, setEstufas] = useState<EstufaComEspecie[]>([]);
    const [semeaduras, setSemeaduras] = useState<Semeadura[]>([]);
    const [fotosRecentes, setFotosRecentes] = useState<FotoCondicaoEspecie[]>([]);
    const [abertaRecente, setAbertaRecente] = useState<number | null>(null);     // RF51: índice no visualizador
    const [abertaSemeadura, setAbertaSemeadura] = useState<number | null>(null);
    const [expandidos, setExpandidos] = useState<Set<number>>(new Set());          // RF65
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);

    useEffect(() => {
        setCarregando(true);
        setError('');
        setExpandidos(new Set());
        Promise.all([
            especieService.buscar(Number(id)),
            especieService.estufas(Number(id)),
            semeaduraService.listar({ status: 'ativa', especie_id: Number(id) }),
        ])
            .then(([resEspecie, resEstufas, resSemeaduras]) => {
                setEspecie(resEspecie.data.data!);
                setEstufas(resEstufas.data.data ?? []);
                setSemeaduras(resSemeaduras.data.data ?? []);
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
    const comparacao = [{ id: especie.id, nome: especie.nome_popular }];

    // RF64: última foto de cada semeadura ativa, para o visualizador
    const comFoto = semeaduras.filter(s => s.ultima_foto);
    const fotosSemeaduras: FotoVisual[] = comFoto.map(s => ({
        chave: s.id,
        url: s.ultima_foto!.url,
        titulo: formatarData(s.ultima_foto!.data),
        classificacao: s.ultima_foto!.classificacao,
        detalhes: [`Estufa ${s.estufa.identificacao} · semeadura de ${formatarData(s.data)}`],
    }));

    const longos = especie.procedimentos.filter(ehLongo);
    const todosExpandidos = longos.length > 0 && longos.every(p => expandidos.has(p.id));
    const alternar = (pid: number) => setExpandidos(atual => {
        const novo = new Set(atual);
        if (novo.has(pid)) novo.delete(pid); else novo.add(pid);
        return novo;
    });

    return (
        <div className="form-page">
            <div className="page-header">
                <div>
                    <h1>{especie.nome_popular}</h1>
                    {especie.nome_cientifico && (
                        <p className="page-subtitle nome-cientifico">{especie.nome_cientifico}</p>
                    )}
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link to="/especies" className="btn btn-outline-secondary">Voltar</Link>
                    <HistoricoRegistro entidade="especie" entidadeId={especie.id} />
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

            {/* RF13/RF64: estufas com plantas e, em cada uma, as semeaduras ativas com a última foto */}
            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Onde há plantas</h2>
                    {estufas.length === 0 ? (
                        <p className="text-muted mb-0">Nenhuma planta desta espécie nas semeaduras ativas.</p>
                    ) : (
                        estufas.map(e => (
                            <div key={e.estufa_id} className="estufa-grupo">
                                <div className="estufa-grupo-titulo">
                                    <Link to={`/estufas/${e.estufa_id}`} className="fw-medium">{e.identificacao}</Link>
                                    <span>
                                        <strong>{formatarInteiro(e.total)}</strong>
                                        <span className="text-muted small"> planta(s)</span>
                                    </span>
                                </div>
                                {semeaduras.filter(s => s.estufa.id === e.estufa_id).map(s => (
                                    <SemeaduraResumo
                                        key={s.id}
                                        semeadura={s}
                                        especieId={especie.id}
                                        onAbrirFoto={() => setAbertaSemeadura(comFoto.findIndex(c => c.id === s.id))}
                                    />
                                ))}
                            </div>
                        ))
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
                            onAbrir={setAbertaRecente}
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

            {/* RF65: procedimentos resumidos, com o texto completo ao tocar em "Ver tudo" */}
            <Card>
                <Card.Body>
                    <div className="d-flex justify-content-between align-items-center mb-3 gap-2">
                        <h2 className="mb-0">Procedimentos de cultivo</h2>
                        {longos.length > 1 && (
                            <Button size="sm" variant="link" className="p-0"
                                    onClick={() => setExpandidos(todosExpandidos ? new Set() : new Set(longos.map(p => p.id)))}>
                                {todosExpandidos ? 'Resumir todos' : 'Expandir todos'}
                            </Button>
                        )}
                    </div>
                    {especie.procedimentos.length === 0 ? (
                        <p className="text-muted mb-0">Nenhum procedimento registrado.</p>
                    ) : (
                        <ol className="procedimentos-lista">
                            {especie.procedimentos.map(p => {
                                const resumido = ehLongo(p) && !expandidos.has(p.id);
                                return (
                                    <li key={p.id}>
                                        <Badge bg="light" text="dark" className="mb-1">
                                            {TIPO_PROCEDIMENTO_LABEL[p.tipo]}
                                        </Badge>
                                        <div className={`texto-longo${resumido ? ' procedimento-resumido' : ''}`}>{p.descricao}</div>
                                        {ehLongo(p) && (
                                            <Button size="sm" variant="link" className="p-0" onClick={() => alternar(p.id)}
                                                    aria-expanded={!resumido}>
                                                {resumido ? 'Ver tudo' : 'Mostrar menos'}
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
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
                indice={abertaRecente}
                onFechar={() => setAbertaRecente(null)}
                especiesComparacao={comparacao}
            />
            <VisualizadorFotos
                fotos={fotosSemeaduras}
                indice={abertaSemeadura}
                onFechar={() => setAbertaSemeadura(null)}
                especiesComparacao={comparacao}
            />
        </div>
    );
};

export default EspecieDetalhe;
