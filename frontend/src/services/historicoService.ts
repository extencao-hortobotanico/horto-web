import api from './api';
import { ApiResponse, EntidadeLog, PaginaHistorico } from '../types';

export interface FiltroHistorico {
    usuario_id?: number;
    entidade?: EntidadeLog;
    entidade_id?: number;
    de?: string;  // YYYY-MM-DD
    ate?: string; // YYYY-MM-DD
    incluir_login?: boolean;
    pagina?: number;
}

export const historicoService = {
    /** RF70 a RF72: só administrador; do mais recente ao mais antigo, 50 por página. */
    listar: (filtro: FiltroHistorico = {}) =>
        api.get<ApiResponse<PaginaHistorico>>('/api/historico', { params: filtro }),
};
