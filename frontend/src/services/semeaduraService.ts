import api from './api';
import {
    AjusteInput, ApiResponse, ClassificacaoCondicao, Condicao, EventoSemeadura, Semeadura, SemeaduraInput, StatusSemeadura
} from '../types';

export interface FiltroSemeaduras {
    status?: StatusSemeadura | 'todas';
    estufa_id?: number;
    especie_id?: number;
    /** RF25: condição mais recente ('sem_registro' = nenhuma registrada). */
    condicao?: ClassificacaoCondicao | 'sem_registro';
    /** RF60: sem registro de condição há N dias ou mais. */
    sem_acompanhamento?: number;
}

export const semeaduraService = {
    listar: (filtro: FiltroSemeaduras = {}) =>
        api.get<ApiResponse<Semeadura[]>>('/api/semeaduras', { params: filtro }),

    buscar: (id: number) =>
        api.get<ApiResponse<Semeadura>>(`/api/semeaduras/${id}`),

    /** RF17: `avisos` lista as espécies fora do período de cultivo (o cadastro não é bloqueado). */
    criar: (dados: SemeaduraInput) =>
        api.post<ApiResponse<Semeadura> & { avisos: string[] }>('/api/semeaduras', dados),

    historico: (id: number) =>
        api.get<ApiResponse<EventoSemeadura[]>>(`/api/semeaduras/${id}/historico`),

    /** RF18 */
    ajustar: (id: number, dados: AjusteInput) =>
        api.post<ApiResponse<Semeadura>>(`/api/semeaduras/${id}/ajustes`, dados),

    /** RF19: move a semeadura inteira */
    mudarEstufa: (id: number, dados: { estufa_destino_id: number; data: string }) =>
        api.post<ApiResponse<Semeadura>>(`/api/semeaduras/${id}/mudar-estufa`, dados),

    /** RF20: só quando não restam plantas */
    encerrar: (id: number, dados: { data: string; motivo: string }) =>
        api.post<ApiResponse<Semeadura>>(`/api/semeaduras/${id}/encerrar`, dados),

    /** RF24: em ordem cronológica */
    condicoes: (id: number) =>
        api.get<ApiResponse<Condicao[]>>(`/api/semeaduras/${id}/condicoes`),

    /** RF21/RF23: multipart; a foto é opcional. */
    registrarCondicao: (id: number, dados: { classificacao: ClassificacaoCondicao; data: string; observacao: string }, foto: File | null) => {
        const form = new FormData();
        form.append('classificacao', dados.classificacao);
        form.append('data', dados.data);
        if (dados.observacao.trim()) form.append('observacao', dados.observacao);
        if (foto) form.append('foto', foto);
        return api.post<ApiResponse<Condicao>>(`/api/semeaduras/${id}/condicoes`, form);
    },

    excluirCondicao: (id: number, condicaoId: number) =>
        api.delete<ApiResponse<void>>(`/api/semeaduras/${id}/condicoes/${condicaoId}`),

    excluir: (id: number) =>
        api.delete<ApiResponse<void>>(`/api/semeaduras/${id}`),
};
