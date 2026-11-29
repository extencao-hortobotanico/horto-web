import api from './api';
import { ApiResponse, Painel } from '../types';

export const painelService = {
    /** RF59 a RF63: o que precisa de atenção, o que dá para plantar agora e o resumo das estufas e do inventário. */
    obter: () => api.get<ApiResponse<Painel>>('/api/painel'),
};
