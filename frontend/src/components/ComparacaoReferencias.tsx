import React, { useEffect, useRef, useState } from 'react';
import { Form, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCircleXmark } from '@fortawesome/free-solid-svg-icons';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { FotoReferencia, TIPO_FOTO_LABEL, TipoFoto } from '../types';

export interface EspecieComparacao {
    id: number;
    nome: string;
}

interface Props {
    especies: EspecieComparacao[];
}

/** RF52: referências "boa" e "ruim" da espécie, ao lado da foto do registro de condição. */
const ComparacaoReferencias: React.FC<Props> = ({ especies }) => {
    // Referências de cada espécie, buscadas uma vez enquanto o visualizador está aberto
    const cache = useRef(new Map<number, FotoReferencia[]>());
    const [especieId, setEspecieId] = useState(especies[0]?.id);
    const [fotos, setFotos] = useState<FotoReferencia[] | null>(null);
    const [error, setError] = useState('');
    const [selecionada, setSelecionada] = useState<Record<TipoFoto, number>>({ boa: 0, ruim: 0 });

    useEffect(() => {
        if (!especieId) return;
        setSelecionada({ boa: 0, ruim: 0 });
        const salvas = cache.current.get(especieId);
        if (salvas) {
            setFotos(salvas);
            return;
        }
        setFotos(null);
        setError('');
        especieService.fotos(especieId)
            .then(res => {
                const lista = res.data.data ?? [];
                cache.current.set(especieId, lista);
                setFotos(lista);
            })
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar as fotos de referência')));
    }, [especieId]);

    return (
        <div className="comparacao">
            {especies.length > 1 && (
                <Form.Select size="sm" className="mb-2" aria-label="Espécie para comparar"
                             value={especieId} onChange={e => setEspecieId(Number(e.target.value))}>
                    {especies.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </Form.Select>
            )}
            {especies.length === 1 && <div className="comparacao-especie">{especies[0].nome}</div>}

            {error && <p className="text-danger small">{error}</p>}
            {!fotos && !error && <div className="text-center py-3"><Spinner animation="border" size="sm" /></div>}

            {fotos && (['boa', 'ruim'] as TipoFoto[]).map(tipo => {
                const lista = fotos.filter(f => f.tipo === tipo);
                const atual = lista[Math.min(selecionada[tipo], lista.length - 1)];
                return (
                    <div key={tipo} className="comparacao-bloco">
                        <div className={`comparacao-titulo comparacao-${tipo}`}>
                            <FontAwesomeIcon icon={tipo === 'boa' ? faCircleCheck : faCircleXmark} className="me-2" />
                            {TIPO_FOTO_LABEL[tipo]}
                        </div>
                        {atual ? (
                            <>
                                <img src={atual.url} alt={TIPO_FOTO_LABEL[tipo]} className="comparacao-foto" />
                                {lista.length > 1 && (
                                    <div className="comparacao-miniaturas">
                                        {lista.map((f, i) => (
                                            <button key={f.id} type="button" aria-label={`${TIPO_FOTO_LABEL[tipo]} ${i + 1}`}
                                                    className={f.id === atual.id ? 'ativa' : ''}
                                                    onClick={() => setSelecionada(s => ({ ...s, [tipo]: i }))}>
                                                <img src={f.url_miniatura} alt="" />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="comparacao-vazio">Esta espécie não tem foto de referência {tipo}.</p>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

export default ComparacaoReferencias;
