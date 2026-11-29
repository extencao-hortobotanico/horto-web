import React, { useEffect, useRef, useState } from 'react';
import { Spinner } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass, faXmark } from '@fortawesome/free-solid-svg-icons';
import { buscaService } from '../services/buscaService';
import { Busca, CATEGORIA_ITEM_LABEL, CategoriaItem, ResultadoBusca, TipoResultado } from '../types';

const TERMO_MIN = 2;
const ESPERA_MS = 300;

const ROTA: Record<TipoResultado, string> = { estufa: '/estufas', especie: '/especies', item: '/inventario' };
const GRUPOS: { chave: 'estufas' | 'especies' | 'itens'; titulo: string }[] = [
    { chave: 'especies', titulo: 'Espécies' },
    { chave: 'estufas', titulo: 'Estufas' },
    { chave: 'itens', titulo: 'Inventário' },
];

const destino = (r: ResultadoBusca) => `${ROTA[r.tipo]}/${r.id}`;
const detalhe = (r: ResultadoBusca) =>
    r.tipo === 'item' && r.detalhe ? CATEGORIA_ITEM_LABEL[r.detalhe as CategoriaItem] : r.detalhe;

/**
 * RF67 a RF69: busca no cabeçalho por estufas, espécies e itens, sem diferenciar acentos, com sugestões
 * quando nada é encontrado. No computador é um campo; no celular, uma lupa que abre a barra de busca.
 * Teclado: ↑ ↓ escolhem, Enter abre, Esc fecha.
 */
const BuscaGlobal: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [termo, setTermo] = useState('');
    const [resultado, setResultado] = useState<Busca | null>(null);
    const [carregando, setCarregando] = useState(false);
    const [aberta, setAberta] = useState(false);          // lista de resultados visível
    const [barraCelular, setBarraCelular] = useState(false);
    const [destaque, setDestaque] = useState(-1);
    const caixa = useRef<HTMLDivElement>(null);
    const campo = useRef<HTMLInputElement>(null);

    // Espera a pessoa parar de digitar antes de consultar a API
    useEffect(() => {
        const texto = termo.trim();
        if (texto.length < TERMO_MIN) {
            setResultado(null);
            setCarregando(false);
            return;
        }
        setCarregando(true);
        let cancelada = false;
        const timer = setTimeout(() => {
            buscaService.buscar(texto)
                .then(res => { if (!cancelada) { setResultado(res.data.data!); setDestaque(-1); } })
                .catch(() => { if (!cancelada) setResultado(null); })
                .finally(() => { if (!cancelada) setCarregando(false); });
        }, ESPERA_MS);
        return () => { cancelada = true; clearTimeout(timer); };
    }, [termo]);

    // Fecha ao clicar fora e ao trocar de página
    useEffect(() => {
        const fora = (e: MouseEvent) => {
            if (caixa.current && !caixa.current.contains(e.target as Node)) setAberta(false);
        };
        document.addEventListener('mousedown', fora);
        return () => document.removeEventListener('mousedown', fora);
    }, []);

    useEffect(() => {
        setAberta(false);
        setBarraCelular(false);
        setTermo('');
    }, [location.pathname]);

    useEffect(() => {
        if (barraCelular) campo.current?.focus();
    }, [barraCelular]);

    const resultados: ResultadoBusca[] = resultado
        ? [...resultado.especies, ...resultado.estufas, ...resultado.itens, ...resultado.sugestoes]
        : [];

    const abrir = (r: ResultadoBusca) => navigate(destino(r));

    const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            setAberta(false);
            setBarraCelular(false);
            campo.current?.blur();
        } else if (e.key === 'ArrowDown' && resultados.length) {
            e.preventDefault();
            setAberta(true);
            setDestaque(i => (i + 1) % resultados.length);
        } else if (e.key === 'ArrowUp' && resultados.length) {
            e.preventDefault();
            setDestaque(i => (i <= 0 ? resultados.length - 1 : i - 1));
        } else if (e.key === 'Enter' && resultados.length) {
            e.preventDefault();
            abrir(resultados[Math.max(destaque, 0)]);
        }
    };

    const item = (r: ResultadoBusca) => {
        const indice = resultados.indexOf(r);
        return (
            <Link key={`${r.tipo}-${r.id}`} to={destino(r)} role="option" aria-selected={indice === destaque}
                  className={`busca-resultado${indice === destaque ? ' ativo' : ''}`}
                  onMouseEnter={() => setDestaque(indice)}>
                <span className="busca-resultado-nome">{r.nome}</span>
                {detalhe(r) && <span className={`busca-resultado-detalhe${r.tipo === 'especie' ? ' nome-cientifico' : ''}`}>{detalhe(r)}</span>}
            </Link>
        );
    };

    const texto = termo.trim();
    const mostrarLista = aberta && texto.length >= TERMO_MIN;
    const nadaEncontrado = resultado && resultados.length === resultado.sugestoes.length;

    return (
        <>
            <button type="button" className="busca-lupa" aria-label="Buscar" onClick={() => { setBarraCelular(b => !b); setAberta(true); }}>
                <FontAwesomeIcon icon={barraCelular ? faXmark : faMagnifyingGlass} />
            </button>

            <div ref={caixa} className={`busca-global${barraCelular ? ' aberta-celular' : ''}`}>
                <div className="busca-campo">
                    <FontAwesomeIcon icon={faMagnifyingGlass} className="busca-campo-icone" />
                    <input
                        ref={campo}
                        type="search"
                        placeholder="Buscar espécie, estufa ou item..."
                        aria-label="Buscar no sistema"
                        role="combobox"
                        aria-expanded={mostrarLista}
                        value={termo}
                        onChange={e => { setTermo(e.target.value); setAberta(true); }}
                        onFocus={() => setAberta(true)}
                        onKeyDown={tecla}
                    />
                    {carregando && <Spinner animation="border" size="sm" className="busca-campo-carregando" />}
                </div>

                {mostrarLista && resultado && (
                    <div className="busca-lista" role="listbox">
                        {GRUPOS.filter(g => resultado[g.chave].length > 0).map(g => (
                            <div key={g.chave} className="busca-grupo">
                                <div className="busca-grupo-titulo">{g.titulo}</div>
                                {resultado[g.chave].map(item)}
                            </div>
                        ))}
                        {nadaEncontrado && (
                            <div className="busca-grupo">
                                <div className="busca-vazio">Nada encontrado para "{texto}".</div>
                                {resultado.sugestoes.length > 0 && (
                                    <>
                                        <div className="busca-grupo-titulo">Você quis dizer</div>
                                        {resultado.sugestoes.map(item)}
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </>
    );
};

export default BuscaGlobal;
