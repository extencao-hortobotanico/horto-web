import api from './api';
import { ApiResponse, Busca } from '../types';

export const buscaService = {
    /** RF67 a RF69: estufas, espécies e itens, sem diferenciar acentos; sugestões quando não acha nada. */
    buscar: (q: string) => api.get<ApiResponse<Busca>>('/api/busca', { params: { q } }),
};
