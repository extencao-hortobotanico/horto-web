export interface Estufa {
    id: number;
    identificacao: string;
    comprimento: number; // metros
    largura: number;     // metros
    area: number;        // m², calculada pelo banco (comprimento × largura)
    total_plantas: number;     // RF03: soma das quantidades atuais das semeaduras ativas
    semeaduras_ativas: number;
    semeaduras_ruins: number;   // RF62: ativas com a condição mais recente ruim
    ativo: boolean;
    criado_em: Date;
    atualizado_em: Date | null;
}

// Dados editáveis de uma estufa (a área é sempre calculada)
export interface EstufaInput {
    identificacao: string;
    comprimento: number;
    largura: number;
}

/** Resultado da exclusão: física, ou apenas desativação quando a estufa tem histórico (RF07). */
export type ResultadoExclusao = 'excluida' | 'desativada';

/** RF05: total de cada espécie nas semeaduras ativas da estufa. */
export interface TotalEspecieEstufa {
    especie_id: number;
    nome_popular: string;
    nome_cientifico: string | null;
    total: number;
}
