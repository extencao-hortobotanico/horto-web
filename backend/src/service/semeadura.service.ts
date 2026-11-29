import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import { Estacao } from '../interface/especie';
import {
    AjusteInput, EncerramentoInput, EventoSemeadura, FiltroSemeaduras, MOTIVOS_AJUSTE, MOTIVOS_SO_REDUCAO,
    MotivoAjuste, MudancaEstufaInput, Semeadura, SemeaduraEspecieInput, SemeaduraInput
} from '../interface/semeadura';
import { AppError } from '../utils/app-error';
import { formatarData, hoje, validarData } from '../utils/data';
import { codigoErroPg, PG_ERRO } from '../utils/db-errors';
import { descreverPeriodo, dentroDoPeriodo, ESTACAO_NOME, estacaoDaData } from '../utils/estacao';
import { validarIdInformado, validarInteiro, validarTextoLongo } from '../utils/validacao';

/** Conexão do pg-promise: o banco ou uma transação já aberta. */
type Conexao = IBaseProtocol<unknown>;

// Colunas DATE como texto (YYYY-MM-DD), para não depender de fuso; SUM vira int
const CAMPOS = `
    s.seme_id                  AS id,
    s.seme_data::text          AS data,
    JSON_BUILD_OBJECT('id', e.estu_id, 'identificacao', e.estu_identificacao) AS estufa,
    s.seme_status              AS status,
    s.seme_encerrada_em::text  AS encerrada_em,
    s.seme_motivo_encerramento AS motivo_encerramento,
    COALESCE((
        SELECT JSON_AGG(JSON_BUILD_OBJECT(
                   'id', se.sees_id,
                   'especie_id', sp.espe_id,
                   'nome_popular', sp.espe_nome_popular,
                   'nome_cientifico', sp.espe_nome_cientifico,
                   'quantidade_inicial', se.sees_quantidade_inicial,
                   'quantidade_atual', se.sees_quantidade_atual
               ) ORDER BY sp.espe_nome_popular COLLATE ordem_natural, se.sees_id)
        FROM sees_semeadura_especie se
        JOIN espe_especie sp ON sp.espe_id = se.sees_espe_id
        WHERE se.sees_seme_id = s.seme_id
    ), '[]'::json)             AS especies,
    COALESCE((
        SELECT SUM(se.sees_quantidade_atual) FROM sees_semeadura_especie se WHERE se.sees_seme_id = s.seme_id
    ), 0)::int                 AS total_atual,
    (SELECT JSON_BUILD_OBJECT('classificacao', c.classificacao, 'data', c.data::text)
     FROM vw_semeadura_condicao_atual c WHERE c.seme_id = s.seme_id) AS condicao_atual,
    -- RF64/RF66: foto de condição mais recente (fotos de antes da issue 27 não têm miniatura: usam a própria foto)
    (SELECT JSON_BUILD_OBJECT(
                'url', '/uploads/' || f.cond_foto,
                'url_miniatura', '/uploads/' || CASE WHEN f.cond_foto LIKE '%.webp'
                                                     THEN replace(f.cond_foto, '.webp', '_mini.webp')
                                                     ELSE f.cond_foto END,
                'data', f.cond_data::text,
                'classificacao', f.cond_classificacao)
     FROM cond_condicao f
     WHERE f.cond_seme_id = s.seme_id AND f.cond_foto IS NOT NULL
     ORDER BY f.cond_data DESC, f.cond_id DESC
     LIMIT 1)                  AS ultima_foto,
    s.seme_criado_em           AS criado_em,
    s.seme_atualizado_em       AS atualizado_em`;

const FROM_SEMEADURA = 'FROM seme_semeadura s JOIN estu_estufa e ON e.estu_id = s.seme_estu_id';

const QUANTIDADE_MAX = 1000000;   // plantas por espécie numa semeadura (INTEGER)
const ESPECIES_MAX = 50;
const TEXTO_MAX = 1000;          // CHECK de observações e motivos

export class SemeaduraService {

    /**
     * Lista as semeaduras, por padrão só as ativas (as encerradas ficam no histórico, RF20).
     * Filtros opcionais por estufa atual e por espécie.
     */
    public async listar(filtro: FiltroSemeaduras = {}, t: Conexao = db): Promise<Semeadura[]> {
        const status = filtro.status ?? 'ativa';
        return t.any(
            `SELECT ${CAMPOS}
             ${FROM_SEMEADURA}
             WHERE ($1 = 'todas' OR s.seme_status = $1)
               AND ($2::int IS NULL OR s.seme_estu_id = $2)
               AND ($3::int IS NULL OR EXISTS (
                       SELECT 1 FROM sees_semeadura_especie se WHERE se.sees_seme_id = s.seme_id AND se.sees_espe_id = $3))
               -- RF25: condição mais recente (ou nenhum registro)
               AND ($4::text IS NULL OR COALESCE(
                       (SELECT c.classificacao FROM vw_semeadura_condicao_atual c WHERE c.seme_id = s.seme_id),
                       'sem_registro') = $4)
               -- RF60: sem acompanhamento há N dias ou mais (último registro de condição ou, sem nenhum, a data da semeadura)
               AND ($5::int IS NULL OR COALESCE(
                       (SELECT MAX(c.cond_data) FROM cond_condicao c WHERE c.cond_seme_id = s.seme_id),
                       s.seme_data) <= $6::date - $5::int)
             ORDER BY s.seme_data DESC, s.seme_id DESC`,
            [status, filtro.estufaId ?? null, filtro.especieId ?? null, filtro.condicao ?? null,
             filtro.semAcompanhamentoDias ?? null, hoje()]
        );
    }

    public async buscarPorId(id: number, t: Conexao = db): Promise<Semeadura | null> {
        return t.oneOrNone(`SELECT ${CAMPOS} ${FROM_SEMEADURA} WHERE s.seme_id = $1`, [id]);
    }

    /**
     * RF16: cadastra a semeadura com as espécies e quantidades, numa transação.
     * RF17: devolve `avisos` para cada espécie fora do período de cultivo na data; nunca bloqueia.
     *
     * A estufa e as espécies ficam travadas (FOR KEY SHARE) até o fim: uma exclusão concorrente
     * (que trava com FOR UPDATE) espera, e a semeadura não fica ligada a um registro desativado.
     * Aceita uma transação já aberta (`t`); nesse caso roda num SAVEPOINT dela.
     */
    public async criar(
        dados: Partial<SemeaduraInput>, idUsuario: number, t: Conexao = db
    ): Promise<{ semeadura: Semeadura; avisos: string[] }> {
        const validado = this.validar(dados);

        return t.tx(async tx => {
            const estufa = await tx.oneOrNone(
                'SELECT 1 FROM estu_estufa WHERE estu_id = $1 AND estu_ativo FOR KEY SHARE',
                [validado.estufa_id]
            );
            if (!estufa) throw new AppError('A estufa selecionada não existe ou foi excluída');

            const ids = validado.especies.map(e => e.especie_id);
            const especies: { id: number; nome_popular: string; estacoes: Estacao[] }[] = await tx.any(
                `SELECT espe_id AS id, espe_nome_popular AS nome_popular,
                        ARRAY(SELECT eses_estacao FROM eses_especie_estacao WHERE eses_espe_id = espe_id) AS estacoes
                 FROM espe_especie
                 WHERE espe_id IN ($1:csv) AND espe_ativo
                 ORDER BY espe_id
                 FOR KEY SHARE`,
                [ids]
            );
            if (especies.length !== ids.length) {
                throw new AppError('Alguma das espécies selecionadas não existe ou foi excluída');
            }

            const { id } = await tx.one(
                `INSERT INTO seme_semeadura (seme_data, seme_estu_id, seme_usua_id)
                 VALUES ($1, $2, $3)
                 RETURNING seme_id AS id`,
                [validado.data, validado.estufa_id, idUsuario]
            );
            for (const e of validado.especies) {
                await tx.none(
                    `INSERT INTO sees_semeadura_especie (sees_seme_id, sees_espe_id, sees_quantidade_inicial, sees_quantidade_atual)
                     VALUES ($1, $2, $3, $3)`,
                    [id, e.especie_id, e.quantidade]
                );
            }

            return { semeadura: (await this.buscarPorId(id, tx))!, avisos: this.avisosDePeriodo(validado.data, especies) };
        });
    }

    /**
     * Exclui uma semeadura cadastrada por engano. Com histórico (ajustes, mudanças de estufa ou
     * registros de condição) a exclusão é recusada: nesse caso, a semeadura deve ser encerrada.
     */
    public async excluir(id: number, t: Conexao = db): Promise<Semeadura> {
        return t.tx(async tx => {
            const travada = await tx.oneOrNone('SELECT 1 FROM seme_semeadura WHERE seme_id = $1 FOR UPDATE', [id]);
            if (!travada) throw new AppError('Semeadura não encontrada', 404);
            const semeadura = (await this.buscarPorId(id, tx))!;

            try {
                // SAVEPOINT; as espécies da semeadura são apagadas junto (ON DELETE CASCADE)
                await tx.tx(sp => sp.none('DELETE FROM seme_semeadura WHERE seme_id = $1', [id]));
            } catch (error) {
                if (codigoErroPg(error) !== PG_ERRO.FOREIGN_KEY_VIOLATION) throw error;
                throw new AppError(
                    'A semeadura já possui histórico (ajustes, mudanças de estufa ou registros de condição) e não ' +
                    'pode ser excluída. Para retirá-la das listagens, encerre-a.',
                    409
                );
            }
            return semeadura;
        });
    }

    /**
     * RF18: aumenta ou reduz a quantidade de uma espécie da semeadura, registrando o motivo.
     * A quantidade atual nunca fica negativa. A semeadura fica travada (FOR UPDATE) para que
     * ajustes simultâneos e o encerramento (RF20) não passem juntos pelas checagens.
     */
    public async ajustarQuantidade(
        id: number, dados: Partial<AjusteInput>, idUsuario: number, t: Conexao = db
    ): Promise<{ semeadura: Semeadura; especie: string; anterior: number; atual: number; delta: number }> {
        const validado = this.validarAjuste(dados);

        return t.tx(async tx => {
            const semeadura = await this.travarAtiva(tx, id);
            const linha = semeadura.especies.find(e => e.id === validado.semeadura_especie_id);
            if (!linha) throw new AppError('A espécie informada não faz parte desta semeadura');

            const data = validarData(validado.data, 'Data do ajuste', {
                minima: semeadura.data, descricaoMinima: 'à data da semeadura'
            });
            const delta = validado.sentido === 'reducao' ? -validado.quantidade : validado.quantidade;
            const atual = linha.quantidade_atual + delta;
            if (atual < 0) {
                throw new AppError(
                    `A redução (${validado.quantidade}) é maior que a quantidade atual de ` +
                    `${linha.nome_popular} (${linha.quantidade_atual})`
                );
            }
            if (atual > QUANTIDADE_MAX) {
                throw new AppError(`A quantidade de ${linha.nome_popular} não pode passar de ${QUANTIDADE_MAX.toLocaleString('pt-BR')}`);
            }

            await tx.none(
                `INSERT INTO ajqu_ajuste_quantidade
                    (ajqu_sees_id, ajqu_quantidade, ajqu_motivo, ajqu_observacao, ajqu_data, ajqu_usua_id)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [linha.id, delta, validado.motivo, validado.observacao, data, idUsuario]
            );
            await tx.none('UPDATE sees_semeadura_especie SET sees_quantidade_atual = $2 WHERE sees_id = $1', [linha.id, atual]);
            await tx.none('UPDATE seme_semeadura SET seme_atualizado_em = NOW() WHERE seme_id = $1', [id]);

            return {
                semeadura: (await this.buscarPorId(id, tx))!,
                especie: linha.nome_popular, anterior: linha.quantidade_atual, atual, delta,
            };
        });
    }

    /**
     * RF19: move a semeadura inteira para outra estufa, registrando origem, destino, data e responsável
     * (o usuário logado). A data não pode ser anterior à última mudança, para o histórico de estufas
     * ficar em ordem. A estufa de destino precisa estar ativa e fica travada (FOR KEY SHARE).
     */
    public async mudarEstufa(
        id: number, dados: Partial<MudancaEstufaInput>, idUsuario: number, t: Conexao = db
    ): Promise<{ semeadura: Semeadura; origem: string }> {
        const destinoId = validarIdInformado(dados.estufa_destino_id, 'Selecione a estufa de destino');

        return t.tx(async tx => {
            const semeadura = await this.travarAtiva(tx, id);
            if (semeadura.estufa.id === destinoId) throw new AppError('A semeadura já está nesta estufa');

            const destino = await tx.oneOrNone(
                'SELECT 1 FROM estu_estufa WHERE estu_id = $1 AND estu_ativo FOR KEY SHARE',
                [destinoId]
            );
            if (!destino) throw new AppError('A estufa de destino não existe ou foi excluída');

            const ultima: string | null = await tx.one(
                'SELECT MAX(mves_data)::text AS d FROM mves_movimentacao_estufa WHERE mves_seme_id = $1', [id], r => r.d
            );
            const data = ultima
                ? validarData(dados.data, 'Data da mudança', { minima: ultima, descricaoMinima: 'à última mudança de estufa' })
                : validarData(dados.data, 'Data da mudança', { minima: semeadura.data, descricaoMinima: 'à data da semeadura' });

            await tx.none(
                `INSERT INTO mves_movimentacao_estufa (mves_seme_id, mves_estu_origem_id, mves_estu_destino_id, mves_data, mves_usua_id)
                 VALUES ($1, $2, $3, $4, $5)`,
                [id, semeadura.estufa.id, destinoId, data, idUsuario]
            );
            await tx.none(
                'UPDATE seme_semeadura SET seme_estu_id = $2, seme_atualizado_em = NOW() WHERE seme_id = $1',
                [id, destinoId]
            );
            return { semeadura: (await this.buscarPorId(id, tx))!, origem: semeadura.estufa.identificacao };
        });
    }

    /**
     * RF20: encerra a semeadura quando não restam plantas (soma das quantidades atuais = 0).
     * Encerrada, ela sai das listagens ativas e continua no histórico.
     */
    public async encerrar(id: number, dados: Partial<EncerramentoInput>, idUsuario: number, t: Conexao = db): Promise<Semeadura> {
        const motivo = validarTextoLongo(dados.motivo, 'Motivo do encerramento', { max: TEXTO_MAX });

        return t.tx(async tx => {
            const semeadura = await this.travarAtiva(tx, id);
            if (semeadura.total_atual > 0) {
                throw new AppError(
                    `Ainda restam ${semeadura.total_atual.toLocaleString('pt-BR')} planta(s) nesta semeadura. ` +
                    'Registre os ajustes (perda, entrega...) até zerar as quantidades antes de encerrar.',
                    409
                );
            }

            // Depois de todos os eventos já registrados
            const ultimo: string = await tx.one(
                `SELECT GREATEST(
                     $2::date,
                     (SELECT MAX(a.ajqu_data) FROM ajqu_ajuste_quantidade a
                      JOIN sees_semeadura_especie se ON se.sees_id = a.ajqu_sees_id WHERE se.sees_seme_id = $1),
                     (SELECT MAX(mves_data) FROM mves_movimentacao_estufa WHERE mves_seme_id = $1)
                 )::text AS d`,
                [id, semeadura.data],
                r => r.d
            );
            const data = validarData(dados.data, 'Data do encerramento', {
                minima: ultimo, descricaoMinima: 'ao último registro da semeadura'
            });

            await tx.none(
                `UPDATE seme_semeadura
                 SET seme_status = 'encerrada', seme_encerrada_em = $2, seme_motivo_encerramento = $3,
                     seme_encerrada_usua_id = $4, seme_atualizado_em = NOW()
                 WHERE seme_id = $1`,
                [id, data, motivo, idUsuario]
            );
            return (await this.buscarPorId(id, tx))!;
        });
    }

    /** Histórico da semeadura em ordem cronológica: cadastro, ajustes, mudanças de estufa e encerramento. */
    public async historico(id: number, t: Conexao = db): Promise<EventoSemeadura[] | null> {
        const base = await t.oneOrNone(
            `SELECT s.seme_data::text AS data, s.seme_criado_em AS criado_em, u.usua_nome AS responsavel,
                    s.seme_status AS status, s.seme_encerrada_em::text AS encerrada_em,
                    s.seme_motivo_encerramento AS motivo_encerramento, s.seme_atualizado_em AS atualizado_em,
                    ue.usua_nome AS encerrada_por,
                    COALESCE(
                        (SELECT e.estu_identificacao FROM mves_movimentacao_estufa m
                         JOIN estu_estufa e ON e.estu_id = m.mves_estu_origem_id
                         WHERE m.mves_seme_id = s.seme_id ORDER BY m.mves_data, m.mves_id LIMIT 1),
                        (SELECT e.estu_identificacao FROM estu_estufa e WHERE e.estu_id = s.seme_estu_id)
                    ) AS estufa_inicial
             FROM seme_semeadura s
             LEFT JOIN usua_usuario u  ON u.usua_id  = s.seme_usua_id
             LEFT JOIN usua_usuario ue ON ue.usua_id = s.seme_encerrada_usua_id
             WHERE s.seme_id = $1`,
            [id]
        );
        if (!base) return null;

        const ajustes: EventoSemeadura[] = await t.any(
            `SELECT 'ajuste' AS tipo, a.ajqu_data::text AS data, a.ajqu_criado_em AS criado_em, u.usua_nome AS responsavel,
                    sp.espe_nome_popular AS especie, a.ajqu_quantidade AS quantidade,
                    a.ajqu_motivo AS motivo, a.ajqu_observacao AS observacao
             FROM ajqu_ajuste_quantidade a
             JOIN sees_semeadura_especie se ON se.sees_id = a.ajqu_sees_id
             JOIN espe_especie sp ON sp.espe_id = se.sees_espe_id
             LEFT JOIN usua_usuario u ON u.usua_id = a.ajqu_usua_id
             WHERE se.sees_seme_id = $1`,
            [id]
        );
        const mudancas: EventoSemeadura[] = await t.any(
            `SELECT 'mudanca_estufa' AS tipo, m.mves_data::text AS data, m.mves_criado_em AS criado_em,
                    u.usua_nome AS responsavel, o.estu_identificacao AS origem, d.estu_identificacao AS destino
             FROM mves_movimentacao_estufa m
             JOIN estu_estufa o ON o.estu_id = m.mves_estu_origem_id
             JOIN estu_estufa d ON d.estu_id = m.mves_estu_destino_id
             LEFT JOIN usua_usuario u ON u.usua_id = m.mves_usua_id
             WHERE m.mves_seme_id = $1`,
            [id]
        );

        const eventos: EventoSemeadura[] = [
            { tipo: 'cadastro', data: base.data, criado_em: base.criado_em, responsavel: base.responsavel, estufa: base.estufa_inicial },
            ...ajustes,
            ...mudancas,
        ];
        if (base.status === 'encerrada') {
            eventos.push({
                tipo: 'encerramento', data: base.encerrada_em, criado_em: base.atualizado_em,
                responsavel: base.encerrada_por, motivo: base.motivo_encerramento,
            });
        }

        // Por data; no mesmo dia, pela ordem de registro (o cadastro sempre primeiro, o encerramento por último)
        const peso = (e: EventoSemeadura) => (e.tipo === 'cadastro' ? 0 : e.tipo === 'encerramento' ? 2 : 1);
        return eventos.sort((a, b) =>
            a.data.localeCompare(b.data)
            || peso(a) - peso(b)
            || new Date(a.criado_em ?? 0).getTime() - new Date(b.criado_em ?? 0).getTime()
        );
    }

    /** Trava a semeadura (FOR UPDATE) e exige que esteja ativa: encerradas não recebem novos registros. */
    private async travarAtiva(tx: Conexao, id: number): Promise<Semeadura> {
        const linha = await tx.oneOrNone('SELECT seme_status FROM seme_semeadura WHERE seme_id = $1 FOR UPDATE', [id]);
        if (!linha) throw new AppError('Semeadura não encontrada', 404);
        if (linha.seme_status !== 'ativa') throw new AppError('A semeadura está encerrada e não pode ser alterada', 409);
        return (await this.buscarPorId(id, tx))!;
    }

    private validarAjuste(dados: Partial<AjusteInput>): AjusteInput {
        const semeaduraEspecieId = validarIdInformado(dados.semeadura_especie_id, 'Selecione a espécie');
        if (dados.sentido !== 'aumento' && dados.sentido !== 'reducao') {
            throw new AppError('Informe se o ajuste aumenta ou reduz a quantidade');
        }
        const quantidade = validarInteiro(dados.quantidade, 'Quantidade do ajuste', { max: QUANTIDADE_MAX });
        if (!MOTIVOS_AJUSTE.includes(dados.motivo as MotivoAjuste)) throw new AppError('Selecione o motivo do ajuste');
        const motivo = dados.motivo as MotivoAjuste;
        if (MOTIVOS_SO_REDUCAO.includes(motivo) && dados.sentido !== 'reducao') {
            throw new AppError('Perda e entrega à prefeitura só reduzem a quantidade');
        }
        const observacao = validarTextoLongo(dados.observacao, 'Observação', {
            max: TEXTO_MAX, obrigatorio: motivo === 'outro'
        });

        return {
            semeadura_especie_id: semeaduraEspecieId, sentido: dados.sentido, quantidade, motivo, observacao,
            data: dados.data as string, // validada na transação, contra a data da semeadura
        };
    }

    /** RF17: uma mensagem para cada espécie cuja época de cultivo não inclui a estação da data. */
    private avisosDePeriodo(data: string, especies: { nome_popular: string; estacoes: Estacao[] }[]): string[] {
        const estacao = ESTACAO_NOME[estacaoDaData(data)];
        return especies
            .filter(e => !dentroDoPeriodo(e, data))
            .map(e =>
                `${e.nome_popular}: ${formatarData(data)} é ${estacao}, fora do período de cultivo ` +
                `(${descreverPeriodo(e.estacoes)}).`
            );
    }

    private validar(dados: Partial<SemeaduraInput>): SemeaduraInput {
        const data = validarData(dados.data, 'Data da semeadura');
        const estufaId = validarIdInformado(dados.estufa_id, 'Selecione a estufa');

        const lista: unknown = dados.especies;
        if (!Array.isArray(lista) || lista.length === 0) throw new AppError('Informe pelo menos uma espécie');
        if (lista.length > ESPECIES_MAX) throw new AppError(`Informe no máximo ${ESPECIES_MAX} espécies`);

        const especies: SemeaduraEspecieInput[] = lista.map((item: unknown, i) => {
            const n = i + 1;
            if (typeof item !== 'object' || item === null) throw new AppError(`Espécie ${n} inválida`);
            const { especie_id, quantidade } = item as Record<string, unknown>;
            return {
                especie_id: validarIdInformado(especie_id, `Selecione a espécie da linha ${n}`),
                quantidade: validarInteiro(quantidade, `Quantidade da espécie ${n}`, { max: QUANTIDADE_MAX }),
            };
        });

        const ids = especies.map(e => e.especie_id);
        if (new Set(ids).size !== ids.length) {
            throw new AppError('Uma espécie foi informada mais de uma vez: some as quantidades numa única linha');
        }

        return { data, estufa_id: estufaId, especies };
    }
}
