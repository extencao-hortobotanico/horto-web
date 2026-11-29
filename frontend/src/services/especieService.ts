import api from './api';
import {
    ApiResponse, Especie, EspecieDetalhe, EspecieInput, Estacao, EstufaComEspecie, FotoCondicaoEspecie, FotoReferencia, TipoFoto
} from '../types';

/** RF12: busca por nome (popular ou científico) e estação do período de cultivo ('agora' = estação de hoje). */
export interface FiltroEspecies {
    busca?: string;
    estacao?: Estacao | 'agora';
}

export const especieService = {
    listar: (filtro: FiltroEspecies = {}) =>
        api.get<ApiResponse<Especie[]>>('/api/especies', { params: filtro }),

    buscar: (id: number) =>
        api.get<ApiResponse<EspecieDetalhe>>(`/api/especies/${id}`),

    criar: (dados: EspecieInput) =>
        api.post<ApiResponse<EspecieDetalhe>>('/api/especies', dados),

    atualizar: (id: number, dados: EspecieInput) =>
        api.put<ApiResponse<EspecieDetalhe>>(`/api/especies/${id}`, dados),

    /** RF13: estufas onde há plantas da espécie */
    estufas: (id: number) =>
        api.get<ApiResponse<EstufaComEspecie[]>>(`/api/especies/${id}/estufas`),

    /** RF54: fotos de condição mais recentes das semeaduras ativas com a espécie */
    fotosRecentes: (id: number, limite = 12) =>
        api.get<ApiResponse<FotoCondicaoEspecie[]>>(`/api/especies/${id}/fotos-recentes`, { params: { limite } }),

    /** RF22 */
    fotos: (id: number) =>
        api.get<ApiResponse<FotoReferencia[]>>(`/api/especies/${id}/fotos`),

    /** RF22/RF43: multipart com o campo "foto" (a API valida formato, tamanho e conteúdo). */
    adicionarFoto: (id: number, tipo: TipoFoto, arquivo: File) => {
        const dados = new FormData();
        dados.append('tipo', tipo);
        dados.append('foto', arquivo);
        return api.post<ApiResponse<FotoReferencia>>(`/api/especies/${id}/fotos`, dados);
    },

    excluirFoto: (id: number, fotoId: number) =>
        api.delete<ApiResponse<void>>(`/api/especies/${id}/fotos/${fotoId}`),

    /** Exclui, ou apenas desativa quando há semeaduras registradas (RF15). */
    excluir: (id: number) =>
        api.delete<ApiResponse<{ resultado: 'excluida' | 'desativada' }>>(`/api/especies/${id}`),
};
