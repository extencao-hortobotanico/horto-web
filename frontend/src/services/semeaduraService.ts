import api from './api';
import { ApiResponse, Semeadura, SemeaduraInput, StatusSemeadura } from '../types';

export interface FiltroSemeaduras {
    status?: StatusSemeadura | 'todas';
    estufa_id?: number;
    especie_id?: number;
}

export const semeaduraService = {
    listar: (filtro: FiltroSemeaduras = {}) =>
        api.get<ApiResponse<Semeadura[]>>('/api/semeaduras', { params: filtro }),

    buscar: (id: number) =>
        api.get<ApiResponse<Semeadura>>(`/api/semeaduras/${id}`),

    /** RF17: `avisos` lista as espécies fora do período de cultivo (o cadastro não é bloqueado). */
    criar: (dados: SemeaduraInput) =>
        api.post<ApiResponse<Semeadura> & { avisos: string[] }>('/api/semeaduras', dados),

    excluir: (id: number) =>
        api.delete<ApiResponse<void>>(`/api/semeaduras/${id}`),
};
