import React from 'react';
import { ClassificacaoCondicao } from '../types';

export interface ItemGaleria {
    chave: string | number;
    miniatura: string;
    classificacao?: ClassificacaoCondicao;
    linhas: (string | null | undefined)[]; // legenda curta embaixo da miniatura
}

interface Props {
    itens: ItemGaleria[];
    /** Abre o visualizador na foto do índice informado. */
    onAbrir: (indice: number) => void;
}

/** RF53/RF54: grade de miniaturas com data e condição; cada uma abre o visualizador. */
const GaleriaFotos: React.FC<Props> = ({ itens, onAbrir }) => (
    <div className="galeria-grade">
        {itens.map((item, i) => (
            <button key={item.chave} type="button" onClick={() => onAbrir(i)}
                    className={`galeria-item${item.classificacao ? ` galeria-${item.classificacao}` : ''}`}
                    aria-label={`Abrir foto: ${item.linhas.filter(Boolean).join(', ')}`}>
                <img src={item.miniatura} alt="" loading="lazy" />
                <div className="galeria-item-legenda">
                    {item.linhas.filter(Boolean).map((linha, j) => (
                        <div key={j} className={j === 0 ? 'fw-medium' : 'text-muted'}>{linha}</div>
                    ))}
                </div>
            </button>
        ))}
    </div>
);

export default GaleriaFotos;
