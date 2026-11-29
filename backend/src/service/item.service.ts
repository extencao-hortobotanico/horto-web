import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import {
    CATEGORIAS_ITEM, CategoriaItem, Item, ItemCadastroInput, ItemInput, LOCALIZACOES_ITEM,
    LocalizacaoItem, ResultadoExclusao
} from '../interface/item';
import { AppError } from '../utils/app-error';
import { codigoErroPg, PG_ERRO, restricaoErroPg } from '../utils/db-errors';
import { validarDecimal, validarTexto } from '../utils/validacao';

/** Conexão do pg-promise: o banco ou uma transação já aberta (ex.: aprovação de solicitações, #11). */
type Conexao = IBaseProtocol<unknown>;

// NUMERIC chega do pg como string: converte para número na própria consulta
const CAMPOS = `
    i.item_id            AS id,
    i.item_nome          AS nome,
    i.item_categoria     AS categoria,
    i.item_unidade       AS unidade,
    i.item_localizacao   AS localizacao,
    s.saldo::float8      AS saldo,
    i.item_ativo         AS ativo,
    i.item_criado_em     AS criado_em,
    i.item_atualizado_em AS atualizado_em`;

// RF29: o saldo vem sempre das movimentações
const FROM_ITEM = 'FROM item_item i JOIN vw_item_saldo s ON s.item_id = i.item_id';

const NOME_MAX = 150;              // VARCHAR(150)
const UNIDADE_MAX = 20;            // VARCHAR(20)
const QUANTIDADE_MAX = 999999999.999; // NUMERIC(12,3): 9 dígitos inteiros e 3 casas
const QUANTIDADE_CASAS = 3;
const MOTIVO_SALDO_INICIAL = 'Saldo inicial';
const MSG_DUPLICADA = 'Já existe um item com este nome';
const MSG_NAO_ENCONTRADO = 'Item não encontrado';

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
        const quantidade = validarDecimal(dados.quantidade_inicial, 'Quantidade inicial', {
            max: QUANTIDADE_MAX, casas: QUANTIDADE_CASAS, permitirZero: true
        });

        try {
            return await t.tx(async tx => {
                await this.garantirUnicidade(tx, validado.nome);

                const { id } = await tx.one(
                    `INSERT INTO item_item (item_nome, item_categoria, item_unidade, item_localizacao)
                     VALUES ($1, $2, $3, $4)
                     RETURNING item_id AS id`,
                    [validado.nome, validado.categoria, validado.unidade, validado.localizacao]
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
                const existe = await tx.oneOrNone(
                    'SELECT 1 FROM item_item WHERE item_id = $1 AND item_ativo FOR UPDATE',
                    [id]
                );
                if (!existe) throw new AppError(MSG_NAO_ENCONTRADO, 404);
                await this.garantirUnicidade(tx, validado.nome, id);

                await tx.none(
                    `UPDATE item_item
                     SET item_nome = $2, item_categoria = $3, item_unidade = $4, item_localizacao = $5,
                         item_atualizado_em = NOW()
                     WHERE item_id = $1`,
                    [id, validado.nome, validado.categoria, validado.unidade, validado.localizacao]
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
                    // Outro registro (ex.: solicitação do bot, #11) ainda referencia o item: preserva o histórico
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
        const unidade = validarTexto(dados.unidade, 'Unidade de medida', UNIDADE_MAX);
        if (!LOCALIZACOES_ITEM.includes(dados.localizacao as LocalizacaoItem)) {
            throw new AppError('Selecione a localização do item');
        }

        return {
            nome,
            categoria: dados.categoria as CategoriaItem,
            unidade,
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
