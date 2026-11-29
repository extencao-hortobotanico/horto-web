import React from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCamera } from '@fortawesome/free-solid-svg-icons';
import CondicaoBadge from './CondicaoBadge';
import { Semeadura } from '../types';
import { formatarData, formatarInteiro } from '../utils/formatadores';

interface Props {
    semeadura: Semeadura;
    /** Destaca a quantidade desta espécie (na ficha da espécie); sem ela, mostra o total e as espécies. */
    especieId?: number;
    /** Linha extra embaixo (ex.: "Sem registro há 23 dias"). */
    extra?: React.ReactNode;
    /** Abre a última foto no visualizador. */
    onAbrirFoto: () => void;
}

/** RF64/RF66: semeadura em uma linha — última foto, data, quantidade e condição atual. */
const SemeaduraResumo: React.FC<Props> = ({ semeadura: s, especieId, extra, onAbrirFoto }) => {
    const linha = especieId ? s.especies.find(e => e.especie_id === especieId) : undefined;
    return (
        <div className="semeadura-resumo">
            {s.ultima_foto ? (
                <button type="button" className="semeadura-resumo-foto foto-botao" onClick={onAbrirFoto}
                        aria-label={`Ver a última foto (${formatarData(s.ultima_foto.data)})`}>
                    <img src={s.ultima_foto.url_miniatura} alt="" loading="lazy" />
                </button>
            ) : (
                <div className="semeadura-resumo-foto sem-foto" title="Sem foto de condição">
                    <FontAwesomeIcon icon={faCamera} />
                </div>
            )}
            <div className="semeadura-resumo-info">
                <Link to={`/semeaduras/${s.id}`} className="fw-medium">Semeadura de {formatarData(s.data)}</Link>
                <div className="small text-muted">
                    {linha
                        ? <>{formatarInteiro(linha.quantidade_atual)} planta(s) desta espécie</>
                        : s.especies.map(e => `${e.nome_popular} (${formatarInteiro(e.quantidade_atual)})`).join(', ')}
                </div>
                <div className="small"><CondicaoBadge condicao={s.condicao_atual} comData /></div>
                {extra && <div className="small text-muted">{extra}</div>}
            </div>
        </div>
    );
};

export default SemeaduraResumo;
