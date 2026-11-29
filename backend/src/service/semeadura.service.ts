import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import { Estacao } from '../interface/especie';
import { FiltroSemeaduras, Semeadura, SemeaduraEspecieInput, SemeaduraInput } from '../interface/semeadura';
import { AppError } from '../utils/app-error';
import { formatarData, validarData } from '../utils/data';
import { codigoErroPg, PG_ERRO } from '../utils/db-errors';
import { descreverPeriodo, dentroDoPeriodo, ESTACAO_NOME, estacaoDaData } from '../utils/estacao';
import { validarIdInformado, validarInteiro } from '../utils/validacao';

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
    s.seme_criado_em           AS criado_em,
    s.seme_atualizado_em       AS atualizado_em`;

const FROM_SEMEADURA = 'FROM seme_semeadura s JOIN estu_estufa e ON e.estu_id = s.seme_estu_id';

const QUANTIDADE_MAX = 1000000;   // plantas por espécie numa semeadura (INTEGER)
const ESPECIES_MAX = 50;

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
             ORDER BY s.seme_data DESC, s.seme_id DESC`,
            [status, filtro.estufaId ?? null, filtro.especieId ?? null]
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
