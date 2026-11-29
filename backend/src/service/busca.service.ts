import db from '../db/database';
import { AppError } from '../utils/app-error';

export type TipoResultado = 'estufa' | 'especie' | 'item';

export interface ResultadoBusca {
    tipo: TipoResultado;
    id: number;
    nome: string;
    detalhe: string | null; // nome científico (espécie), categoria (item)
}

export interface Busca {
    termo: string;
    estufas: ResultadoBusca[];
    especies: ResultadoBusca[];
    itens: ResultadoBusca[];
    /** RF69: até 3 nomes parecidos, só quando nada foi encontrado. */
    sugestoes: ResultadoBusca[];
}

const TERMO_MIN = 2;
const TERMO_MAX = 100;
const POR_TIPO = 5;
const SUGESTOES = 3;
/** Similaridade mínima (0 a 1) para sugerir um nome: "alfase" → "Alface" dá 0,4. */
const SIMILARIDADE_MIN = 0.35;

/**
 * Termo para `sem_acento(coluna) LIKE '%' || sem_acento($1) || '%'`: % e _ digitados são buscados
 * literalmente. Use nas buscas por nome de todos os módulos (RF68).
 */
export function termoBusca(texto: string): string {
    return texto.replace(/[\\%_]/g, '\\$&');
}

/** RF67 a RF69: busca global, sem diferenciar acentos e maiúsculas, com sugestões de nomes parecidos. */
export class BuscaService {

    public validarTermo(valor: unknown): string {
        const termo = typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : '';
        if (termo.length < TERMO_MIN) throw new AppError(`Digite pelo menos ${TERMO_MIN} letras para buscar`);
        return termo.slice(0, TERMO_MAX);
    }

    public async buscar(termo: string): Promise<Busca> {
        const padrao = termoBusca(termo);
        const [estufas, especies, itens] = await Promise.all([
            db.any(
                `SELECT 'estufa' AS tipo, estu_id AS id, estu_identificacao AS nome, NULL AS detalhe
                 FROM estu_estufa
                 WHERE estu_ativo AND sem_acento(estu_identificacao) LIKE '%' || sem_acento($1) || '%'
                 ORDER BY estu_identificacao COLLATE ordem_natural LIMIT $2`,
                [padrao, POR_TIPO]
            ),
            db.any(
                `SELECT 'especie' AS tipo, espe_id AS id, espe_nome_popular AS nome, espe_nome_cientifico AS detalhe
                 FROM espe_especie
                 WHERE espe_ativo AND (sem_acento(espe_nome_popular) LIKE '%' || sem_acento($1) || '%'
                                    OR sem_acento(espe_nome_cientifico) LIKE '%' || sem_acento($1) || '%')
                 ORDER BY espe_nome_popular COLLATE ordem_natural LIMIT $2`,
                [padrao, POR_TIPO]
            ),
            db.any(
                `SELECT 'item' AS tipo, item_id AS id, item_nome AS nome, item_categoria AS detalhe
                 FROM item_item
                 WHERE item_ativo AND sem_acento(item_nome) LIKE '%' || sem_acento($1) || '%'
                 ORDER BY item_nome COLLATE ordem_natural LIMIT $2`,
                [padrao, POR_TIPO]
            ),
        ]);

        const encontrou = estufas.length + especies.length + itens.length > 0;
        return { termo, estufas, especies, itens, sugestoes: encontrou ? [] : await this.sugerir(termo) };
    }

    /**
     * RF69: nomes mais parecidos com o termo (erros de digitação: "alfase" → "Alface").
     * word_similarity acha o termo dentro de nomes compostos ("Semente de alface").
     */
    public async sugerir(termo: string): Promise<ResultadoBusca[]> {
        return db.any(
            `SELECT tipo, id, nome, detalhe FROM (
                 SELECT 'estufa' AS tipo, estu_id AS id, estu_identificacao AS nome, NULL AS detalhe,
                        GREATEST(similarity(sem_acento(estu_identificacao), sem_acento($1)),
                                 word_similarity(sem_acento($1), sem_acento(estu_identificacao))) AS nota
                 FROM estu_estufa WHERE estu_ativo
                 UNION ALL
                 SELECT 'especie', espe_id, espe_nome_popular, espe_nome_cientifico,
                        GREATEST(similarity(sem_acento(espe_nome_popular), sem_acento($1)),
                                 word_similarity(sem_acento($1), sem_acento(espe_nome_popular)),
                                 COALESCE(word_similarity(sem_acento($1), sem_acento(espe_nome_cientifico)), 0))
                 FROM espe_especie WHERE espe_ativo
                 UNION ALL
                 SELECT 'item', item_id, item_nome, item_categoria,
                        GREATEST(similarity(sem_acento(item_nome), sem_acento($1)),
                                 word_similarity(sem_acento($1), sem_acento(item_nome)))
                 FROM item_item WHERE item_ativo
             ) candidatos
             WHERE nota >= $2
             ORDER BY nota DESC, nome
             LIMIT $3`,
            [termo, SIMILARIDADE_MIN, SUGESTOES]
        );
    }
}
