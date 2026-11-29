import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import {
    CASAS_UNIDADE, CATEGORIAS_ITEM, CategoriaItem, Item, ItemCadastroInput, ItemInput, LOCALIZACOES_ITEM,
    LocalizacaoItem, ResultadoExclusao, UNIDADES_ITEM, UnidadeItem
} from '../interface/item';
import { AppError } from '../utils/app-error';
import { codigoErroPg, PG_ERRO, restricaoErroPg } from '../utils/db-errors';
import { validarDecimal, validarTexto } from '../utils/validacao';

/** Conexão do pg-promise: o banco ou uma transação já aberta (ex.: quando outra operação precisar criar ou alterar itens na mesma transação). */
type Conexao = IBaseProtocol<unknown>;

// NUMERIC chega do pg como string: converte para número na própria consulta
const CAMPOS = `
    i.item_id            AS id,
    i.item_nome          AS nome,
    i.item_categoria     AS categoria,
    i.item_unidade       AS unidade,
    i.item_unidade_outra AS unidade_outra,
    i.item_localizacao   AS localizacao,
    s.saldo::float8      AS saldo,
    i.item_ativo         AS ativo,
    i.item_criado_em     AS criado_em,
    i.item_atualizado_em AS atualizado_em`;

// RF29: o saldo vem sempre das movimentações
const FROM_ITEM = 'FROM item_item i JOIN vw_item_saldo s ON s.item_id = i.item_id';

const NOME_MAX = 150;                 // VARCHAR(150)
const UNIDADE_OUTRA_MAX = 20;         // VARCHAR(20)
const QUANTIDADE_MAX = 999999999.999; // NUMERIC(12,3): 9 dígitos inteiros e 3 casas
const MOTIVO_SALDO_INICIAL = 'Saldo inicial';
const MSG_DUPLICADA = 'Já existe um item com este nome';
const MSG_NAO_ENCONTRADO = 'Item não encontrado';

/**
 * Nomes e abreviações das unidades da lista, para recusar "Outra" com uma delas digitada
 * (ex.: "kg" ou "pacotes"): manteria a bagunça que a lista evita e escaparia da regra de inteiros.
 */
const UNIDADE_POR_NOME: Record<string, Exclude<UnidadeItem, 'outro'>> = {
    unidade: 'unidade', unidades: 'unidade', un: 'unidade', und: 'unidade',
    pacote: 'pacote', pacotes: 'pacote', pct: 'pacote',
    saco: 'saco', sacos: 'saco', sc: 'saco',
    caixa: 'caixa', caixas: 'caixa', cx: 'caixa',
    kg: 'kg', kgs: 'kg', quilo: 'kg', quilos: 'kg', quilograma: 'kg', quilogramas: 'kg',
    g: 'g', grama: 'g', gramas: 'g',
    l: 'l', litro: 'l', litros: 'l',
    ml: 'ml', mililitro: 'ml', mililitros: 'ml',
};

/** Nome da unidade como aparece no seletor do formulário (UNIDADE_ITEM_LABEL do frontend). */
const UNIDADE_LABEL: Record<Exclude<UnidadeItem, 'outro'>, string> = {
    unidade: 'Unidade (un.)', pacote: 'Pacote (pct.)', saco: 'Saco (sc.)', caixa: 'Caixa (cx.)',
    kg: 'Quilograma (kg)', g: 'Grama (g)', l: 'Litro (L)', ml: 'Mililitro (mL)',
};

/** Unidade para mensagens e logs: o código da lista ('kg', 'pacote') ou o texto livre de 'outro'. */
export function nomeUnidade(item: { unidade: UnidadeItem; unidade_outra: string | null }): string {
    return item.unidade === 'outro' ? item.unidade_outra ?? 'outro' : item.unidade;
}

/** 12.5 → "12,5" (mensagens e logs). */
export function formatarQuantidade(valor: number): string {
    return valor.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

/**
 * Valida uma quantidade de inventário: decimal positivo (ou zero, com `permitirZero`) que cabe
 * no NUMERIC(12,3) e respeita as casas da unidade (unidade, pacote, saco e caixa só aceitam inteiros).
 * Use também nas movimentações (#10).
 */
export function validarQuantidade(
    valor: unknown, campo: string, unidade: UnidadeItem, permitirZero = false
): number {
    const quantidade = validarDecimal(valor, campo, { max: QUANTIDADE_MAX, casas: 3, permitirZero });
    if (CASAS_UNIDADE[unidade] === 0 && !Number.isInteger(quantidade)) {
        throw new AppError(`O campo ${campo} deve ser um número inteiro para a unidade de medida "${unidade}"`);
    }
    return quantidade;
}

export class ItemService {

    /** Lista os itens ativos com o saldo atual (os desativados são tratados como excluídos). */
    public async listar(): Promise<Item[]> {
        return db.any(
            `SELECT ${CAMPOS}
             ${FROM_ITEM}
             WHERE i.item_ativo
             ORDER BY i.item_nome COLLATE ordem_natural`
        );
    }

    public async buscarPorId(id: number, t: Conexao = db): Promise<Item | null> {
        return t.oneOrNone(`SELECT ${CAMPOS} ${FROM_ITEM} WHERE i.item_id = $1 AND i.item_ativo`, [id]);
    }

    /**
     * RF26/RF27: cadastra o item e grava a quantidade inicial como a primeira movimentação
     * (entrada "Saldo inicial"), na mesma transação. Quantidade inicial zero não gera movimentação.
     *
     * Aceita uma transação já aberta (`t`); nesse caso roda num SAVEPOINT dela.
     */
    public async criar(dados: Partial<ItemCadastroInput>, idResponsavel: number, t: Conexao = db): Promise<Item> {
        const validado = this.validar(dados);
        const quantidade = validarQuantidade(dados.quantidade_inicial, 'Quantidade inicial', validado.unidade, true);

        try {
            return await t.tx(async tx => {
                await this.garantirUnicidade(tx, validado.nome);

                const { id } = await tx.one(
                    `INSERT INTO item_item (item_nome, item_categoria, item_unidade, item_unidade_outra, item_localizacao)
                     VALUES ($1, $2, $3, $4, $5)
                     RETURNING item_id AS id`,
                    [validado.nome, validado.categoria, validado.unidade, validado.unidade_outra, validado.localizacao]
                );

                if (quantidade > 0) {
                    await tx.none(
                        `INSERT INTO moin_movimentacao_inventario
                            (moin_item_id, moin_tipo, moin_quantidade, moin_motivo, moin_usua_id, moin_inicial)
                         VALUES ($1, 'entrada', $2, $3, $4, TRUE)`,
                        [id, quantidade, MOTIVO_SALDO_INICIAL, idResponsavel]
                    );
                }

                return (await this.buscarPorId(id, tx))!;
            });
        } catch (error) {
            throw this.traduzirErroUnicidade(error);
        }
    }

    /** Altera os dados do item. O saldo não é editável: muda apenas por movimentações (#10). */
    public async atualizar(id: number, dados: Partial<ItemInput>, t: Conexao = db): Promise<Item> {
        const validado = this.validar(dados);

        try {
            return await t.tx(async tx => {
                // Checa a existência antes da unicidade para responder 404 (e não 409) a um item inexistente
                const travado = await tx.oneOrNone(
                    'SELECT 1 FROM item_item WHERE item_id = $1 AND item_ativo FOR UPDATE',
                    [id]
                );
                if (!travado) throw new AppError(MSG_NAO_ENCONTRADO, 404);
                await this.garantirUnicidade(tx, validado.nome, id);

                // Unidade contável (pacote, unidade...) não comporta saldo fracionado (ex.: 12,345 kg)
                const atual = (await this.buscarPorId(id, tx))!;
                if (CASAS_UNIDADE[validado.unidade] === 0 && !Number.isInteger(atual.saldo)) {
                    throw new AppError(
                        `O saldo atual (${formatarQuantidade(atual.saldo)} ${nomeUnidade(atual)}) não é inteiro e não ` +
                        `pode ser medido em "${validado.unidade}". Escolha outra unidade de medida.`
                    );
                }

                await tx.none(
                    `UPDATE item_item
                     SET item_nome = $2, item_categoria = $3, item_unidade = $4, item_unidade_outra = $5,
                         item_localizacao = $6, item_atualizado_em = NOW()
                     WHERE item_id = $1`,
                    [id, validado.nome, validado.categoria, validado.unidade, validado.unidade_outra, validado.localizacao]
                );
                return (await this.buscarPorId(id, tx))!;
            });
        } catch (error) {
            throw this.traduzirErroUnicidade(error);
        }
    }

    /**
     * Exclui o item se ele não tiver movimentações além do saldo inicial (apaga as duas coisas).
     * Com outras movimentações (histórico), o item é apenas desativado.
     *
     * A linha do item fica travada (FOR UPDATE) durante a transação: uma movimentação nova
     * referenciando o item por chave estrangeira espera o fim da exclusão e não escapa da contagem.
     */
    public async excluir(id: number, t: Conexao = db): Promise<{ item: Item; resultado: ResultadoExclusao }> {
        return t.tx(async tx => {
            const travado = await tx.oneOrNone(
                'SELECT 1 FROM item_item WHERE item_id = $1 AND item_ativo FOR UPDATE',
                [id]
            );
            if (!travado) throw new AppError(MSG_NAO_ENCONTRADO, 404);
            const item = (await this.buscarPorId(id, tx))!;

            const movimentacoes: number = await tx.one(
                `SELECT COUNT(*)::int AS n FROM moin_movimentacao_inventario
                 WHERE moin_item_id = $1 AND NOT moin_inicial`,
                [id],
                r => r.n
            );

            if (movimentacoes === 0) {
                try {
                    // Sub-transação (SAVEPOINT): se o DELETE falhar, a transação principal continua utilizável
                    await tx.tx(async sp => {
                        await sp.none('DELETE FROM moin_movimentacao_inventario WHERE moin_item_id = $1', [id]);
                        await sp.none('DELETE FROM item_item WHERE item_id = $1', [id]);
                    });
                    return { item, resultado: 'excluida' as const };
                } catch (error) {
                    // Outro registro ainda referencia o item (ex.: módulo futuro): preserva o histórico
                    if (codigoErroPg(error) !== PG_ERRO.FOREIGN_KEY_VIOLATION) throw error;
                }
            }

            await tx.none(
                'UPDATE item_item SET item_ativo = FALSE, item_atualizado_em = NOW() WHERE item_id = $1',
                [id]
            );
            return { item, resultado: 'desativada' as const };
        });
    }

    private validar(dados: Partial<ItemInput>): ItemInput {
        const nome = validarTexto(dados.nome, 'Nome', NOME_MAX);

        if (!CATEGORIAS_ITEM.includes(dados.categoria as CategoriaItem)) {
            throw new AppError('Selecione a categoria do item');
        }
        if (!UNIDADES_ITEM.includes(dados.unidade as UnidadeItem)) {
            throw new AppError('Selecione a unidade de medida do item');
        }
        const unidade = dados.unidade as UnidadeItem;
        // "Outro": a unidade é digitada livremente; nas demais, o texto livre é descartado
        const unidadeOutra = unidade === 'outro'
            ? validarTexto(dados.unidade_outra, 'Outra unidade de medida', UNIDADE_OUTRA_MAX)
            : null;
        const daLista = unidadeOutra && UNIDADE_POR_NOME[unidadeOutra.toLowerCase().replace(/\.$/, '')];
        if (daLista) {
            throw new AppError(
                `A unidade "${unidadeOutra}" já existe na lista: selecione "${UNIDADE_LABEL[daLista]}" em vez de "Outra"`
            );
        }
        if (!LOCALIZACOES_ITEM.includes(dados.localizacao as LocalizacaoItem)) {
            throw new AppError('Selecione a localização do item');
        }

        return {
            nome,
            categoria: dados.categoria as CategoriaItem,
            unidade,
            unidade_outra: unidadeOutra,
            localizacao: dados.localizacao as LocalizacaoItem,
        };
    }

    /** Checagem antecipada para uma mensagem clara; o índice único do banco é a garantia final. */
    private async garantirUnicidade(t: Conexao, nome: string, ignorarId?: number): Promise<void> {
        const existe = await t.oneOrNone(
            `SELECT 1 FROM item_item
             WHERE LOWER(item_nome) = LOWER($1) AND item_ativo AND item_id <> $2`,
            [nome, ignorarId ?? 0]
        );
        if (existe) throw new AppError(MSG_DUPLICADA, 409);
    }

    /** Cadastro simultâneo com o mesmo nome: o índice único do banco barra o segundo. */
    private traduzirErroUnicidade(error: unknown): unknown {
        if (codigoErroPg(error) === PG_ERRO.UNIQUE_VIOLATION && restricaoErroPg(error) === 'item_nome_uk') {
            return new AppError(MSG_DUPLICADA, 409);
        }
        return error;
    }
}
