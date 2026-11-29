import api from './api';
import { ApiResponse, Especie, EspecieDetalhe, EspecieInput, FotoReferencia, TipoFoto } from '../types';

export const especieService = {
    listar: () =>
        api.get<ApiResponse<Especie[]>>('/api/especies'),

    buscar: (id: number) =>
        api.get<ApiResponse<EspecieDetalhe>>(`/api/especies/${id}`),

    criar: (dados: EspecieInput) =>
        api.post<ApiResponse<EspecieDetalhe>>('/api/especies', dados),

    atualizar: (id: number, dados: EspecieInput) =>
        api.put<ApiResponse<EspecieDetalhe>>(`/api/especies/${id}`, dados),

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
