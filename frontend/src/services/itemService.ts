import api from './api';
import { ApiResponse, Item, ItemCadastroInput, ItemInput } from '../types';

export const itemService = {
    listar: () =>
        api.get<ApiResponse<Item[]>>('/api/itens'),

    buscar: (id: number) =>
        api.get<ApiResponse<Item>>(`/api/itens/${id}`),

    criar: (dados: ItemCadastroInput) =>
        api.post<ApiResponse<Item>>('/api/itens', dados),

    atualizar: (id: number, dados: ItemInput) =>
        api.put<ApiResponse<Item>>(`/api/itens/${id}`, dados),

    /** Exclui, ou apenas desativa quando o item tem movimentações além do saldo inicial. */
    excluir: (id: number) =>
        api.delete<ApiResponse<{ resultado: 'excluida' | 'desativada' }>>(`/api/itens/${id}`),
};
