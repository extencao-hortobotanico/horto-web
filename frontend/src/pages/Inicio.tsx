import React, { useEffect, useState } from 'react';
import { Alert, Badge, Card, Col, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    IconDefinition, faBoxesStacked, faCalendarXmark, faLeaf, faSeedling, faTriangleExclamation, faWarehouse
} from '@fortawesome/free-solid-svg-icons';
import SemeaduraResumo from '../components/SemeaduraResumo';
import VisualizadorFotos, { FotoVisual } from '../components/VisualizadorFotos';
import { useAuth } from '../contexts/AuthContext';
import { mensagemErro } from '../services/api';
import { painelService } from '../services/painelService';
import { CATEGORIA_ITEM_LABEL, LOCALIZACAO_ITEM_LABEL, Painel, Semeadura } from '../types';
import { diasDesde, hoje } from '../utils/data';
import { nomeEstacao } from '../utils/estacao';
import { formatarData, formatarInteiro, formatarUnidade } from '../utils/formatadores';

interface Modulo {
    titulo: string;
    icone: IconDefinition;
    to: string;
}

const MODULOS: Modulo[] = [
    { titulo: 'Estufas', icone: faWarehouse, to: '/estufas' },
    { titulo: 'Espécies', icone: faLeaf, to: '/especies' },
    { titulo: 'Semeaduras', icone: faSeedling, to: '/semeaduras' },
    { titulo: 'Inventário', icone: faBoxesStacked, to: '/inventario' },
];

/** Cabeçalho de um bloco do painel, com o link "Ver todos (n)" quando a lista foi cortada. */
const TituloBloco: React.FC<{ icone: IconDefinition; titulo: string; total: number; exibidos: number; link: string; cor?: string }> =
    ({ icone, titulo, total, exibidos, link, cor }) => (
        <div className="painel-bloco-titulo">
            <h2 className="mb-0">
                <FontAwesomeIcon icon={icone} className={`me-2 ${cor ?? 'text-success'}`} />
                {titulo}
                {total > 0 && <Badge bg="light" text="dark" className="ms-2">{total}</Badge>}
            </h2>
            {total > exibidos && <Link to={link} className="small text-nowrap">Ver todos ({total})</Link>}
        </div>
    );

/**
 * Página inicial com as consultas rápidas (substitui as respostas diretas do bot): semeaduras que precisam
 * de atenção (RF59) e sem acompanhamento (RF60), espécies cultiváveis agora (RF61), resumo das estufas
 * (RF62) e itens zerados (RF63). Visível a todos.
 */
const Inicio: React.FC = () => {
    const { usuario } = useAuth();
    const primeiroNome = usuario?.nome.split(' ')[0];
    const [painel, setPainel] = useState<Painel | null>(null);
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [fotos, setFotos] = useState<{ lista: FotoVisual[]; indice: number } | null>(null);

    useEffect(() => {
        painelService.obter()
            .then(res => setPainel(res.data.data!))
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar o painel')))
            .finally(() => setCarregando(false));
    }, []);

    /** Abre no visualizador a última foto das semeaduras do bloco, começando pela escolhida. */
    const abrirFoto = (semeaduras: Semeadura[], escolhida: Semeadura) => {
        const comFoto = semeaduras.filter(s => s.ultima_foto);
        setFotos({
            indice: comFoto.findIndex(s => s.id === escolhida.id),
            lista: comFoto.map(s => ({
                chave: s.id,
                url: s.ultima_foto!.url,
                titulo: formatarData(s.ultima_foto!.data),
                classificacao: s.ultima_foto!.classificacao,
                detalhes: [`${s.estufa.identificacao} · semeadura de ${formatarData(s.data)}`],
                especies: s.especies.map(e => ({ id: e.especie_id, nome: e.nome_popular })),
            })),
        });
    };

    const listaSemeaduras = (semeaduras: Semeadura[], extra?: (s: Semeadura) => React.ReactNode) =>
        semeaduras.map(s => (
            <div key={s.id} className="painel-semeadura">
                <SemeaduraResumo semeadura={s} extra={extra?.(s)} onAbrirFoto={() => abrirFoto(semeaduras, s)} />
                <div className="small text-muted ps-1">{s.estufa.identificacao}</div>
            </div>
        ));

    return (
        <>
            <div className="page-header">
                <div>
                    <h1>Olá{primeiroNome ? `, ${primeiroNome}` : ''}!</h1>
                    <p className="page-subtitle">
                        Hoje é {formatarData(hoje())}
                        {painel && <>, {nomeEstacao(painel.estacao_atual)}</>}.
                    </p>
                </div>
            </div>

            {carregando && <div className="text-center py-5"><Spinner animation="border" /></div>}
            {error && <Alert variant="danger">{error}</Alert>}

            {painel && (
                <Row className="g-3 mb-3">
                    <Col lg={7}>
                        {/* RF59 */}
                        <Card className="mb-3 painel-bloco">
                            <Card.Body>
                                <TituloBloco icone={faTriangleExclamation} cor="text-danger" titulo="Precisam de atenção"
                                             total={painel.semeaduras_ruins.total} exibidos={painel.semeaduras_ruins.itens.length}
                                             link="/semeaduras?condicao=ruim" />
                                <p className="text-muted small">Semeaduras cuja condição mais recente é ruim.</p>
                                {painel.semeaduras_ruins.total === 0
                                    ? <p className="mb-0">Nenhuma semeadura em condição ruim.</p>
                                    : listaSemeaduras(painel.semeaduras_ruins.itens)}
                            </Card.Body>
                        </Card>

                        {/* RF60 */}
                        <Card className="painel-bloco">
                            <Card.Body>
                                <TituloBloco icone={faCalendarXmark} cor="text-warning" titulo="Sem acompanhamento"
                                             total={painel.sem_acompanhamento.total} exibidos={painel.sem_acompanhamento.itens.length}
                                             link={`/semeaduras?sem_acompanhamento=${painel.sem_acompanhamento.dias}`} />
                                <p className="text-muted small">
                                    Semeaduras sem registro de condição há {painel.sem_acompanhamento.dias} dias ou mais.
                                </p>
                                {painel.sem_acompanhamento.total === 0
                                    ? <p className="mb-0">Todas as semeaduras foram acompanhadas nos últimos {painel.sem_acompanhamento.dias} dias.</p>
                                    : listaSemeaduras(painel.sem_acompanhamento.itens, s => s.condicao_atual
                                        ? `Último registro há ${diasDesde(s.condicao_atual.data)} dias`
                                        : `Nenhum registro em ${diasDesde(s.data)} dias`)}
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col lg={5}>
                        {/* RF61 */}
                        <Card className="mb-3 painel-bloco">
                            <Card.Body>
                                <TituloBloco icone={faLeaf} titulo={`Cultiváveis na ${nomeEstacao(painel.estacao_atual)}`}
                                             total={painel.cultivaveis.total} exibidos={painel.cultivaveis.itens.length}
                                             link="/especies?estacao=agora" />
                                {painel.cultivaveis.total === 0 ? (
                                    <p className="mb-0 mt-2">Nenhuma espécie com período de cultivo nesta estação.</p>
                                ) : (
                                    <div className="painel-etiquetas mt-2">
                                        {painel.cultivaveis.itens.map(e => (
                                            <Link key={e.id} to={`/especies/${e.id}`} className="painel-etiqueta">{e.nome_popular}</Link>
                                        ))}
                                    </div>
                                )}
                            </Card.Body>
                        </Card>

                        {/* RF63 */}
                        <Card className="painel-bloco">
                            <Card.Body>
                                <TituloBloco icone={faBoxesStacked} cor="text-secondary" titulo="Inventário zerado"
                                             total={painel.itens_zerados.total} exibidos={painel.itens_zerados.itens.length}
                                             link="/inventario?saldo=zerado" />
                                {painel.itens_zerados.total === 0 ? (
                                    <p className="mb-0 mt-2">Nenhum item com saldo zero.</p>
                                ) : (
                                    <ul className="list-unstyled mb-0 mt-2">
                                        {painel.itens_zerados.itens.map(i => (
                                            <li key={i.id} className="painel-item">
                                                <Link to={`/inventario/${i.id}`} className="fw-medium">{i.nome}</Link>
                                                <span className="small text-muted">
                                                    {CATEGORIA_ITEM_LABEL[i.categoria]} · {LOCALIZACAO_ITEM_LABEL[i.localizacao]} · 0 {formatarUnidade(i)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>

                    {/* RF62 */}
                    <Col xs={12}>
                        <Card className="painel-bloco">
                            <Card.Body>
                                <TituloBloco icone={faWarehouse} titulo="Estufas" total={painel.estufas.length}
                                             exibidos={painel.estufas.length} link="/estufas" />
                                {painel.estufas.length === 0 ? (
                                    <p className="mb-0 mt-2">Nenhuma estufa cadastrada.</p>
                                ) : (
                                    <Row xs={1} sm={2} lg={4} className="g-2 mt-1">
                                        {painel.estufas.map(e => (
                                            <Col key={e.id}>
                                                <Link to={`/estufas/${e.id}`} className="painel-estufa">
                                                    <div className="fw-medium">{e.identificacao}</div>
                                                    <div className="small text-muted">
                                                        {formatarInteiro(e.total_plantas)} planta(s) · {e.semeaduras_ativas} semeadura(s)
                                                    </div>
                                                    {e.semeaduras_ruins > 0 && (
                                                        <Badge bg="danger" className="mt-1">{e.semeaduras_ruins} em condição ruim</Badge>
                                                    )}
                                                </Link>
                                            </Col>
                                        ))}
                                    </Row>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            )}

            {/* Atalhos dos módulos (também no menu) */}
            <Row xs={2} md={4} className="g-2">
                {MODULOS.map(m => (
                    <Col key={m.titulo}>
                        <Link to={m.to} className="painel-atalho">
                            <FontAwesomeIcon icon={m.icone} className="me-2" />
                            {m.titulo}
                        </Link>
                    </Col>
                ))}
            </Row>

            <VisualizadorFotos fotos={fotos?.lista ?? []} indice={fotos?.indice ?? null} onFechar={() => setFotos(null)} />
        </>
    );
};

export default Inicio;
