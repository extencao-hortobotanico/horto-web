import api from './api';
import {
    ApiResponse, CategoriaItem, Item, ItemCadastroInput, ItemEdicaoInput, LocalizacaoItem, Movimentacao, MovimentacaoInput
} from '../types';

/** RF30: busca por nome e filtros de categoria e localização. */
export interface FiltroItens {
    busca?: string;
    categoria?: CategoriaItem;
    localizacao?: LocalizacaoItem;
    /** RF63: só itens com saldo zero. */
    saldo?: 'zerado';
}

export const itemService = {
    listar: (filtro: FiltroItens = {}) =>
        api.get<ApiResponse<Item[]>>('/api/itens', { params: filtro }),

    buscar: (id: number) =>
        api.get<ApiResponse<Item>>(`/api/itens/${id}`),

    criar: (dados: ItemCadastroInput) =>
        api.post<ApiResponse<Item>>('/api/itens', dados),

    /** O saldo e a localização não mudam aqui: use movimentar(). */
    atualizar: (id: number, dados: ItemEdicaoInput) =>
        api.put<ApiResponse<Item>>(`/api/itens/${id}`, dados),

    /** RF31: da mais recente para a mais antiga, com o saldo depois de cada uma. */
    historico: (id: number) =>
        api.get<ApiResponse<Movimentacao[]>>(`/api/itens/${id}/movimentacoes`),

    /** RF28: entrada, saída, ajuste ou transferência (move o item inteiro). */
    movimentar: (id: number, dados: MovimentacaoInput) =>
        api.post<ApiResponse<Item>>(`/api/itens/${id}/movimentacoes`, dados),

    /** Exclui, ou apenas desativa quando o item tem movimentações além do saldo inicial. */
    excluir: (id: number) =>
        api.delete<ApiResponse<{ resultado: 'excluida' | 'desativada' }>>(`/api/itens/${id}`),
};
