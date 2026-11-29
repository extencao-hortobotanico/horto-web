import api from './api';
import { ApiResponse, Estufa, EstufaInput, Semeadura, TotalEspecieEstufa } from '../types';

export const estufaService = {
    listar: () =>
        api.get<ApiResponse<Estufa[]>>('/api/estufas'),

    buscar: (id: number) =>
        api.get<ApiResponse<Estufa>>(`/api/estufas/${id}`),

    /** RF05: semeaduras ativas (com a condição atual) e o total de cada espécie */
    conteudo: (id: number) =>
        api.get<ApiResponse<{ semeaduras: Semeadura[]; especies: TotalEspecieEstufa[] }>>(`/api/estufas/${id}/conteudo`),

    criar: (dados: EstufaInput) =>
        api.post<ApiResponse<Estufa>>('/api/estufas', dados),

    atualizar: (id: number, dados: EstufaInput) =>
        api.put<ApiResponse<Estufa>>(`/api/estufas/${id}`, dados),

    excluir: (id: number) =>
        api.delete<ApiResponse<void>>(`/api/estufas/${id}`),
};
