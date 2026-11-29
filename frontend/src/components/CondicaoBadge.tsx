import React from 'react';
import { Badge } from 'react-bootstrap';
import { CLASSIFICACAO_LABEL, ClassificacaoCondicao } from '../types';
import { formatarData } from '../utils/formatadores';

interface Props {
    condicao: { classificacao: ClassificacaoCondicao; data: string } | null;
    /** Mostra a data da observação ao lado (ex.: na listagem). */
    comData?: boolean;
}

/** RF25: condição mais recente de uma semeadura — Boa, Ruim ou Sem registro. */
const CondicaoBadge: React.FC<Props> = ({ condicao, comData }) => {
    if (!condicao) return <Badge bg="light" text="secondary">Sem registro</Badge>;
    return (
        <span className="text-nowrap">
            <Badge bg={condicao.classificacao === 'boa' ? 'success' : 'danger'}>
                {CLASSIFICACAO_LABEL[condicao.classificacao]}
            </Badge>
            {comData && <span className="text-muted small ms-1">{formatarData(condicao.data)}</span>}
        </span>
    );
};

export default CondicaoBadge;
