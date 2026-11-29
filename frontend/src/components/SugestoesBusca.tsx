import React, { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { buscaService } from '../services/buscaService';
import { ResultadoBusca, TipoResultado } from '../types';

interface Props {
    /** Termo buscado na lista que não trouxe resultado. */
    termo: string;
    tipo: TipoResultado;
    /** Troca a busca da lista pelo nome sugerido. */
    onEscolher: (nome: string) => void;
}

/** RF69: "Você quis dizer: Alface?" — nomes parecidos quando a busca de uma lista não encontra nada. */
const SugestoesBusca: React.FC<Props> = ({ termo, tipo, onEscolher }) => {
    const [sugestoes, setSugestoes] = useState<ResultadoBusca[]>([]);

    useEffect(() => {
        setSugestoes([]);
        if (termo.trim().length < 2) return;
        let cancelada = false;
        buscaService.buscar(termo)
            .then(res => { if (!cancelada) setSugestoes((res.data.data?.sugestoes ?? []).filter(s => s.tipo === tipo)); })
            .catch(() => undefined); // as sugestões são só uma ajuda
        return () => { cancelada = true; };
    }, [termo, tipo]);

    if (sugestoes.length === 0) return null;
    return (
        <div className="mt-2">
            Você quis dizer:{' '}
            {sugestoes.map((s, i) => (
                <React.Fragment key={s.id}>
                    {i > 0 && ', '}
                    <Button variant="link" className="p-0 align-baseline" onClick={() => onEscolher(s.nome)}>{s.nome}</Button>
                </React.Fragment>
            ))}
            ?
        </div>
    );
};

export default SugestoesBusca;
