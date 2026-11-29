import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Button, Modal } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChevronLeft, faChevronRight, faColumns, faMagnifyingGlassMinus, faMagnifyingGlassPlus, faXmark
} from '@fortawesome/free-solid-svg-icons';
import ComparacaoReferencias, { EspecieComparacao } from './ComparacaoReferencias';
import { CLASSIFICACAO_LABEL, ClassificacaoCondicao } from '../types';

/** Foto exibida no visualizador. */
export interface FotoVisual {
    chave: string | number;
    url: string;               // versão de tela cheia
    titulo?: string;           // ex.: "29/11/2026"
    classificacao?: ClassificacaoCondicao;
    detalhes?: (string | null | undefined)[]; // linhas da legenda (observação, estufa, responsável)
    /** Espécies desta foto para o "Comparar" (ex.: fotos de semeaduras diferentes); senão, vale especiesComparacao. */
    especies?: EspecieComparacao[];
}

interface Props {
    fotos: FotoVisual[];
    /** Índice da foto aberta; null fecha o visualizador. */
    indice: number | null;
    onFechar: () => void;
    /** RF52: espécies para comparar a foto com as referências boa/ruim. Sem espécies, sem botão "Comparar". */
    especiesComparacao?: EspecieComparacao[];
}

const DESLIZE_MINIMO = 50; // px para trocar de foto deslizando o dedo

/**
 * RF51: foto em tela cheia dentro da página, com legenda, navegação (setas, teclado e deslizar no celular)
 * e zoom (botão ou toque duplo). RF52: "Comparar" mostra as referências da espécie ao lado.
 */
const VisualizadorFotos: React.FC<Props> = ({ fotos, indice, onFechar, especiesComparacao = [] }) => {
    const [atual, setAtual] = useState(0);
    const [ampliado, setAmpliado] = useState(false);
    const [comparando, setComparando] = useState(false);
    const inicioToque = useRef<number | null>(null);
    const aberto = indice !== null && fotos.length > 0;

    useEffect(() => {
        if (indice === null) return;
        setAtual(Math.min(indice, fotos.length - 1));
        setAmpliado(false);
    }, [indice, fotos.length]);

    const ir = useCallback((passo: number) => {
        setAmpliado(false);
        setAtual(i => Math.min(Math.max(i + passo, 0), fotos.length - 1));
    }, [fotos.length]);

    // Teclado: ← → para navegar (o Esc já é tratado pelo Modal)
    useEffect(() => {
        if (!aberto) return;
        const tecla = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') ir(-1);
            if (e.key === 'ArrowRight') ir(1);
        };
        window.addEventListener('keydown', tecla);
        return () => window.removeEventListener('keydown', tecla);
    }, [aberto, ir]);

    if (!aberto) return null;
    const foto = fotos[atual];
    const especiesDaFoto = foto.especies ?? especiesComparacao;
    const podeComparar = especiesDaFoto.length > 0;

    const fimToque = (e: React.TouchEvent) => {
        if (inicioToque.current === null || ampliado) return;
        const delta = e.changedTouches[0].clientX - inicioToque.current;
        inicioToque.current = null;
        if (Math.abs(delta) >= DESLIZE_MINIMO) ir(delta < 0 ? 1 : -1);
    };

    return (
        <Modal show fullscreen onHide={onFechar} className="visualizador" aria-label="Visualizador de fotos">
            <div className="visualizador-topo">
                <span className="visualizador-contador">{atual + 1} / {fotos.length}</span>
                <div className="d-flex gap-2">
                    {podeComparar && (
                        <Button size="sm" variant={comparando ? 'light' : 'outline-light'} onClick={() => setComparando(c => !c)}>
                            <FontAwesomeIcon icon={faColumns} className="me-2" />
                            Comparar
                        </Button>
                    )}
                    <Button size="sm" variant="outline-light" onClick={() => setAmpliado(a => !a)}
                            title={ampliado ? 'Reduzir' : 'Ampliar'} aria-label={ampliado ? 'Reduzir' : 'Ampliar'}>
                        <FontAwesomeIcon icon={ampliado ? faMagnifyingGlassMinus : faMagnifyingGlassPlus} />
                    </Button>
                    <Button size="sm" variant="outline-light" onClick={onFechar} title="Fechar" aria-label="Fechar">
                        <FontAwesomeIcon icon={faXmark} />
                    </Button>
                </div>
            </div>

            <div className={`visualizador-corpo${comparando ? ' comparando' : ''}`}>
                <div
                    className={`visualizador-palco${ampliado ? ' ampliado' : ''}`}
                    onTouchStart={e => { inicioToque.current = e.touches[0].clientX; }}
                    onTouchEnd={fimToque}
                    onDoubleClick={() => setAmpliado(a => !a)}
                >
                    <img src={foto.url} alt={foto.titulo ?? `Foto ${atual + 1}`} />
                    {atual > 0 && (
                        <button type="button" className="visualizador-seta esquerda" aria-label="Foto anterior" onClick={() => ir(-1)}>
                            <FontAwesomeIcon icon={faChevronLeft} />
                        </button>
                    )}
                    {atual < fotos.length - 1 && (
                        <button type="button" className="visualizador-seta direita" aria-label="Próxima foto" onClick={() => ir(1)}>
                            <FontAwesomeIcon icon={faChevronRight} />
                        </button>
                    )}
                </div>
                {comparando && podeComparar && (
                    <div className="visualizador-comparacao">
                        <ComparacaoReferencias key={especiesDaFoto.map(e => e.id).join(',')} especies={especiesDaFoto} />
                    </div>
                )}
            </div>

            {(foto.titulo || foto.classificacao || foto.detalhes?.some(Boolean)) && (
                <div className="visualizador-legenda">
                    <div>
                        {foto.titulo && <strong>{foto.titulo}</strong>}
                        {foto.classificacao && (
                            <Badge bg={foto.classificacao === 'boa' ? 'success' : 'danger'} className="ms-2">
                                {CLASSIFICACAO_LABEL[foto.classificacao]}
                            </Badge>
                        )}
                    </div>
                    {foto.detalhes?.filter(Boolean).map((linha, i) => (
                        <div key={i} className="visualizador-detalhe">{linha}</div>
                    ))}
                </div>
            )}
        </Modal>
    );
};

export default VisualizadorFotos;
