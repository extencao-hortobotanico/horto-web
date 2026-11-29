import db from '../db/database';
import { AppError } from '../utils/app-error';
import { validarData } from '../utils/data';
import { validarIdInformado } from '../utils/validacao';

/** Módulos registrados em log_entidade (RF44). */
export const ENTIDADES_LOG = ['estufa', 'especie', 'semeadura', 'item', 'usuario'] as const;
export type EntidadeLog = typeof ENTIDADES_LOG[number];

export interface FiltroHistorico {
    usuarioId?: number;
    entidade?: EntidadeLog;
    entidadeId?: number;
    de?: string;   // YYYY-MM-DD
    ate?: string;  // YYYY-MM-DD
    incluirLogin?: boolean;
    pagina: number;
}

export interface RegistroHistorico {
    id: number;
    data_hora: Date;
    usuario: { id: number; nome: string } | null;
    acao: string;
    entidade: EntidadeLog | null;
    entidade_id: number | null;
    descricao: string | null;
    ip: string | null;
}

export interface PaginaHistorico {
    itens: RegistroHistorico[];
    total: number;
    pagina: number;
    por_pagina: number;
}

const POR_PAGINA = 50;

/**
 * RF70 a RF72: consulta do histórico de ações (log_acao), do mais recente ao mais antigo, com filtros.
 * Somente leitura: o histórico nunca é alterado nem excluído pela aplicação.
 */
export class HistoricoService {

    /** Valida os filtros da query string. */
    public validarFiltro(query: Record<string, unknown>): FiltroHistorico {
        const filtro: FiltroHistorico = { pagina: 1 };
        if (query.usuario_id) filtro.usuarioId = validarIdInformado(query.usuario_id, 'Filtro de usuário inválido');
        if (query.entidade) {
            if (!ENTIDADES_LOG.includes(query.entidade as EntidadeLog)) throw new AppError('Filtro de módulo inválido');
            filtro.entidade = query.entidade as EntidadeLog;
        }
        if (query.entidade_id) {
            if (!filtro.entidade) throw new AppError('Informe o módulo junto com o registro');
            filtro.entidadeId = validarIdInformado(query.entidade_id, 'Filtro de registro inválido');
        }
        if (query.de) filtro.de = validarData(query.de, 'Data inicial');
        if (query.ate) filtro.ate = validarData(query.ate, 'Data final');
        if (filtro.de && filtro.ate && filtro.ate < filtro.de) {
            throw new AppError('A data final não pode ser anterior à data inicial');
        }
        filtro.incluirLogin = query.incluir_login === 'true';
        if (query.pagina) filtro.pagina = validarIdInformado(query.pagina, 'Página inválida');
        return filtro;
    }

    public async listar(filtro: FiltroHistorico): Promise<PaginaHistorico> {
        const linhas = await db.any(
            `SELECT l.log_id AS id, l.log_criado_em AS data_hora,
                    CASE WHEN u.usua_id IS NULL THEN NULL
                         ELSE JSON_BUILD_OBJECT('id', u.usua_id, 'nome', u.usua_nome) END AS usuario,
                    l.log_acao AS acao, l.log_entidade AS entidade, l.log_entidade_id AS entidade_id,
                    l.log_descricao AS descricao, l.log_ip AS ip,
                    COUNT(*) OVER()::int AS total
             FROM log_acao l
             LEFT JOIN usua_usuario u ON u.usua_id = l.log_usua_id
             WHERE ($1::int IS NULL OR l.log_usua_id = $1)
               AND ($2::text IS NULL OR l.log_entidade = $2)
               AND ($3::int IS NULL OR l.log_entidade_id = $3)
               -- Período em dias do fuso do banco (America/Sao_Paulo): de 00:00 do início até antes de 00:00 do dia seguinte ao fim
               AND ($4::date IS NULL OR l.log_criado_em >= $4::date)
               AND ($5::date IS NULL OR l.log_criado_em < $5::date + 1)
               AND ($6::boolean OR l.log_acao <> 'LOGIN')
             ORDER BY l.log_criado_em DESC, l.log_id DESC
             LIMIT $7 OFFSET $8`,
            [filtro.usuarioId ?? null, filtro.entidade ?? null, filtro.entidadeId ?? null, filtro.de ?? null,
             filtro.ate ?? null, filtro.incluirLogin ?? false, POR_PAGINA, (filtro.pagina - 1) * POR_PAGINA]
        );
        const total: number = linhas[0]?.total ?? 0;
        return {
            itens: linhas.map(({ total: _total, ...registro }) => registro),
            total,
            pagina: filtro.pagina,
            por_pagina: POR_PAGINA,
        };
    }
}
