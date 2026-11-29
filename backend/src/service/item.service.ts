import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import {
    CASAS_UNIDADE, CATEGORIAS_ITEM, CategoriaItem, FiltroItens, Item, ItemCadastroInput, ItemEdicaoInput,
    LOCALIZACOES_ITEM, LocalizacaoItem, Movimentacao, MovimentacaoInput, ResultadoExclusao, TIPOS_MOVIMENTACAO,
    TipoMovimentacao, UNIDADES_ITEM, UnidadeItem
} from '../interface/item';
import { termoBusca } from './busca.service';
import { AppError } from '../utils/app-error';
import { formatarData, validarData } from '../utils/data';
import { codigoErroPg, PG_ERRO, restricaoErroPg } from '../utils/db-errors';
import { validarDecimal, validarTexto, validarTextoLongo } from '../utils/validacao';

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
const MOTIVO_MAX = 1000;              // CHECK de moin_motivo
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

    /**
     * RF30: itens ativos com o saldo atual, com busca por nome e filtros de categoria e localização.
     * Os desativados são tratados como excluídos.
     */
    public async listar(filtro: FiltroItens = {}): Promise<Item[]> {
        // RF68: sem diferenciar acentos nem maiúsculas; % e _ digitados são buscados literalmente
        const busca = filtro.busca ? termoBusca(filtro.busca) : null;
        return db.any(
            `SELECT ${CAMPOS}
             ${FROM_ITEM}
             WHERE i.item_ativo
               AND ($1::text IS NULL OR sem_acento(i.item_nome) LIKE '%' || sem_acento($1) || '%')
               AND ($2::text IS NULL OR i.item_categoria = $2)
               AND ($3::text IS NULL OR i.item_localizacao = $3)
               AND ($4::boolean IS NULL OR s.saldo = 0)   -- RF63: só os itens com saldo zerado
             ORDER BY i.item_nome COLLATE ordem_natural`,
            [busca, filtro.categoria ?? null, filtro.localizacao ?? null, filtro.saldoZerado ? true : null]
        );
    }

    /** Valida os filtros da listagem (query string). */
    public validarFiltro(query: Record<string, unknown>): FiltroItens {
        const filtro: FiltroItens = {};
        const busca = typeof query.busca === 'string' ? query.busca.trim().slice(0, NOME_MAX) : '';
        if (busca) filtro.busca = busca;
        if (query.categoria) {
            if (!CATEGORIAS_ITEM.includes(query.categoria as CategoriaItem)) throw new AppError('Filtro de categoria inválido');
            filtro.categoria = query.categoria as CategoriaItem;
        }
        if (query.localizacao) filtro.localizacao = this.validarLocalizacao(query.localizacao, 'Filtro de localização inválido');
        if (query.saldo !== undefined) {
            if (query.saldo !== 'zerado') throw new AppError('Filtro de saldo inválido (use zerado)');
            filtro.saldoZerado = true;
        }
        return filtro;
    }

    /**
     * RF28: registra uma entrada, saída, ajuste ou transferência, com data, quantidade, responsável e motivo.
     * - Saídas e ajustes negativos não podem deixar o saldo negativo.
     * - A transferência move o item inteiro: grava origem (o local atual), destino e o saldo como
     *   quantidade movida, atualiza a localização do item e não altera o saldo.
     *
     * A linha do item fica travada (FOR UPDATE) entre a leitura do saldo e o INSERT: duas saídas
     * simultâneas não passam juntas pela checagem. A exclusão do item usa a mesma trava.
     */
    public async registrarMovimentacao(
        itemId: number, dados: Partial<MovimentacaoInput>, idResponsavel: number, t: Conexao = db
    ): Promise<{ item: Item; movimentacao: { tipo: TipoMovimentacao; quantidade: number; saldoAnterior: number } }> {
        if (!TIPOS_MOVIMENTACAO.includes(dados.tipo as TipoMovimentacao)) {
            throw new AppError('Selecione o tipo de movimentação');
        }
        const tipo = dados.tipo as TipoMovimentacao;
        const motivo = validarTextoLongo(dados.motivo, 'Motivo', { max: MOTIVO_MAX });

        return t.tx(async tx => {
            const travado = await tx.oneOrNone(
                `SELECT item_criado_em::date::text AS criado_em FROM item_item
                 WHERE item_id = $1 AND item_ativo FOR UPDATE`,
                [itemId]
            );
            if (!travado) throw new AppError(MSG_NAO_ENCONTRADO, 404);
            const item = (await this.buscarPorId(itemId, tx))!;

            const data = validarData(dados.data, 'Data da movimentação', {
                minima: travado.criado_em, descricaoMinima: 'ao cadastro do item'
            });

            let quantidade: number;     // como gravada na movimentação
            let efeito = 0;             // efeito no saldo
            let origem: LocalizacaoItem | null = null;
            let destino: LocalizacaoItem | null = null;

            if (tipo === 'transferencia') {
                destino = this.validarLocalizacao(dados.local_destino, 'Selecione o local de destino');
                if (destino === item.localizacao) throw new AppError('O item já está neste local');
                origem = item.localizacao;
                quantidade = item.saldo;
            } else {
                const valor = validarQuantidade(dados.quantidade, 'Quantidade', item.unidade);
                if (tipo === 'ajuste' && dados.sentido !== 'aumento' && dados.sentido !== 'reducao') {
                    throw new AppError('Informe se o ajuste aumenta ou reduz o saldo');
                }
                const reduz = tipo === 'saida' || (tipo === 'ajuste' && dados.sentido === 'reducao');
                efeito = reduz ? -valor : valor;
                quantidade = tipo === 'ajuste' ? efeito : valor;
            }

            // Contas em milésimos (3 casas do NUMERIC), sem erro de ponto flutuante
            const saldoNovo = (Math.round(item.saldo * 1000) + Math.round(efeito * 1000)) / 1000;
            if (saldoNovo < 0) {
                throw new AppError(
                    `Saldo insuficiente: o saldo atual é ${formatarQuantidade(item.saldo)} ${nomeUnidade(item)}`
                );
            }
            if (saldoNovo > QUANTIDADE_MAX) {
                throw new AppError(`O saldo do item não pode passar de ${formatarQuantidade(QUANTIDADE_MAX)}`);
            }

            await tx.none(
                `INSERT INTO moin_movimentacao_inventario
                    (moin_item_id, moin_tipo, moin_quantidade, moin_local_origem, moin_local_destino,
                     moin_data, moin_motivo, moin_usua_id)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [itemId, tipo, quantidade, origem, destino, data, motivo, idResponsavel]
            );

            // Com data retroativa, o saldo final pode estar certo e ainda assim ficar negativo no meio do
            // histórico (ex.: saída lançada antes de uma entrada). Confere o saldo acumulado em cada data.
            const negativo = await tx.oneOrNone(
                `SELECT data FROM (
                     SELECT m.moin_data::text AS data, SUM(CASE m.moin_tipo
                                WHEN 'entrada' THEN m.moin_quantidade
                                WHEN 'saida'   THEN -m.moin_quantidade
                                WHEN 'ajuste'  THEN m.moin_quantidade
                                ELSE 0 END) OVER (ORDER BY m.moin_data, m.moin_id) AS saldo
                     FROM moin_movimentacao_inventario m WHERE m.moin_item_id = $1
                 ) h WHERE saldo < 0 ORDER BY data LIMIT 1`,
                [itemId]
            );
            if (negativo) {
                throw new AppError(
                    `Com esta data, o saldo ficaria negativo em ${formatarData(negativo.data)}. ` +
                    'Confira a data ou registre antes a entrada correspondente.'
                );
            }

            await tx.none(
                `UPDATE item_item SET item_localizacao = COALESCE($2, item_localizacao), item_atualizado_em = NOW()
                 WHERE item_id = $1`,
                [itemId, destino]
            );

            return {
                item: (await this.buscarPorId(itemId, tx))!,
                movimentacao: { tipo, quantidade, saldoAnterior: item.saldo },
            };
        });
    }

    /**
     * RF31: histórico completo de movimentações do item, da mais recente para a mais antiga,
     * com o saldo depois de cada uma. Também atende itens desativados (histórico preservado).
     */
    public async historico(itemId: number): Promise<Movimentacao[] | null> {
        const existe = await db.oneOrNone('SELECT 1 FROM item_item WHERE item_id = $1', [itemId]);
        if (!existe) return null;

        return db.any(
            `SELECT h.* FROM (
                 SELECT m.moin_id AS id, m.moin_tipo AS tipo, m.moin_quantidade::float8 AS quantidade,
                        e.efeito::float8 AS efeito,
                        SUM(e.efeito) OVER (ORDER BY m.moin_data, m.moin_id)::float8 AS saldo_apos,
                        m.moin_local_origem AS local_origem, m.moin_local_destino AS local_destino,
                        m.moin_data::text AS data, m.moin_motivo AS motivo, m.moin_inicial AS inicial,
                        u.usua_nome AS responsavel, m.moin_criado_em AS criado_em
                 FROM moin_movimentacao_inventario m
                 CROSS JOIN LATERAL (SELECT CASE m.moin_tipo
                                         WHEN 'entrada' THEN m.moin_quantidade
                                         WHEN 'saida'   THEN -m.moin_quantidade
                                         WHEN 'ajuste'  THEN m.moin_quantidade
                                         ELSE 0 END AS efeito) e
                 LEFT JOIN usua_usuario u ON u.usua_id = m.moin_usua_id
                 WHERE m.moin_item_id = $1
             ) h
             ORDER BY h.data DESC, h.id DESC`,
            [itemId]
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
        const validado = { ...this.validar(dados), localizacao: this.validarLocalizacao(dados.localizacao) };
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

    /**
     * Altera nome, categoria e unidade. O saldo muda só por movimentações, e a localização só por
     * transferência (RF28), para toda troca de local ficar no histórico.
     */
    public async atualizar(id: number, dados: Partial<ItemEdicaoInput>, t: Conexao = db): Promise<Item> {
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
                         item_atualizado_em = NOW()
                     WHERE item_id = $1`,
                    [id, validado.nome, validado.categoria, validado.unidade, validado.unidade_outra]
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

    private validar(dados: Partial<ItemEdicaoInput>): ItemEdicaoInput {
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
        return { nome, categoria: dados.categoria as CategoriaItem, unidade, unidade_outra: unidadeOutra };
    }

    private validarLocalizacao(valor: unknown, mensagem = 'Selecione a localização do item'): LocalizacaoItem {
        if (!LOCALIZACOES_ITEM.includes(valor as LocalizacaoItem)) throw new AppError(mensagem);
        return valor as LocalizacaoItem;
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
