import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import { ClassificacaoCondicao, CLASSIFICACOES_CONDICAO, Condicao, CondicaoInput } from '../interface/semeadura';
import { removerUpload } from '../middleware/upload.middleware';
import { AppError } from '../utils/app-error';
import { validarData } from '../utils/data';
import { validarTextoLongo } from '../utils/validacao';

type Conexao = IBaseProtocol<unknown>;

const CAMPOS = `
    c.cond_id                                   AS id,
    c.cond_classificacao                        AS classificacao,
    c.cond_data::text                           AS data,
    c.cond_observacao                           AS observacao,
    CASE WHEN c.cond_foto IS NULL THEN NULL ELSE '/uploads/' || c.cond_foto END AS foto_url,
    -- RF49: miniatura; fotos de antes da issue 27 (jpg/png) não têm e usam a própria foto
    CASE WHEN c.cond_foto IS NULL THEN NULL
         WHEN c.cond_foto LIKE '%.webp' THEN '/uploads/' || replace(c.cond_foto, '.webp', '_mini.webp')
         ELSE '/uploads/' || c.cond_foto END AS foto_url_miniatura,
    u.usua_nome                                 AS responsavel,
    c.cond_criado_em                            AS criado_em`;

const OBSERVACAO_MAX = 1000; // CHECK de cond_observacao

export class CondicaoService {

    /** RF24: histórico de condição da semeadura em ordem cronológica (data da observação, depois registro). */
    public async historico(semeaduraId: number, t: Conexao = db): Promise<Condicao[] | null> {
        const existe = await t.oneOrNone('SELECT 1 FROM seme_semeadura WHERE seme_id = $1', [semeaduraId]);
        if (!existe) return null;
        return t.any(
            `SELECT ${CAMPOS}
             FROM cond_condicao c
             LEFT JOIN usua_usuario u ON u.usua_id = c.cond_usua_id
             WHERE c.cond_seme_id = $1
             ORDER BY c.cond_data, c.cond_id`,
            [semeaduraId]
        );
    }

    /**
     * RF21/RF23: registra a condição (boa ou ruim) observada numa data, com observação e foto opcionais.
     * A foto já foi gravada pelo middleware de upload; se o registro falhar, quem chamou apaga o arquivo.
     *
     * Só semeaduras ativas recebem registros. A semeadura fica travada (FOR KEY SHARE): o encerramento
     * e a exclusão (FOR UPDATE) esperam o fim do registro.
     */
    public async registrar(
        semeaduraId: number, dados: Partial<CondicaoInput>, foto: string | null, idUsuario: number, t: Conexao = db
    ): Promise<Condicao> {
        if (!CLASSIFICACOES_CONDICAO.includes(dados.classificacao as ClassificacaoCondicao)) {
            throw new AppError('Informe se a condição das plantas está boa ou ruim');
        }
        const observacao = validarTextoLongo(dados.observacao, 'Observação', { max: OBSERVACAO_MAX, obrigatorio: false });

        return t.tx(async tx => {
            const semeadura = await tx.oneOrNone(
                'SELECT seme_status AS status, seme_data::text AS data FROM seme_semeadura WHERE seme_id = $1 FOR KEY SHARE',
                [semeaduraId]
            );
            if (!semeadura) throw new AppError('Semeadura não encontrada', 404);
            if (semeadura.status !== 'ativa') {
                throw new AppError('A semeadura está encerrada e não recebe novos registros de condição', 409);
            }
            const data = validarData(dados.data, 'Data da observação', {
                minima: semeadura.data, descricaoMinima: 'à data da semeadura'
            });

            const { id } = await tx.one(
                `INSERT INTO cond_condicao (cond_seme_id, cond_classificacao, cond_data, cond_observacao, cond_foto, cond_usua_id)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING cond_id AS id`,
                [semeaduraId, dados.classificacao, data, observacao, foto, idUsuario]
            );
            return tx.one(
                `SELECT ${CAMPOS} FROM cond_condicao c LEFT JOIN usua_usuario u ON u.usua_id = c.cond_usua_id
                 WHERE c.cond_id = $1`,
                [id]
            );
        });
    }

    /** Exclui um registro feito por engano (e a foto, depois do commit). */
    public async excluir(semeaduraId: number, condicaoId: number): Promise<{ classificacao: ClassificacaoCondicao; data: string }> {
        const removida = await db.tx(async t => {
            const semeadura = await t.oneOrNone(
                'SELECT seme_status AS status FROM seme_semeadura WHERE seme_id = $1 FOR KEY SHARE', [semeaduraId]
            );
            if (!semeadura) throw new AppError('Semeadura não encontrada', 404);
            if (semeadura.status !== 'ativa') {
                throw new AppError('A semeadura está encerrada: o histórico de condição não pode mais ser alterado', 409);
            }
            const registro = await t.oneOrNone(
                `DELETE FROM cond_condicao WHERE cond_id = $2 AND cond_seme_id = $1
                 RETURNING cond_foto AS foto, cond_classificacao AS classificacao, cond_data::text AS data`,
                [semeaduraId, condicaoId]
            );
            if (!registro) throw new AppError('Registro de condição não encontrado', 404);
            return registro;
        });
        removerUpload(removida.foto);
        return { classificacao: removida.classificacao, data: removida.data };
    }
}
