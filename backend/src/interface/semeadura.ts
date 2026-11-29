export const STATUS_SEMEADURA = ['ativa', 'encerrada'] as const;
export type StatusSemeadura = typeof STATUS_SEMEADURA[number];

/** Espécie de uma semeadura, com as quantidades semeada e atual. */
export interface SemeaduraEspecie {
    id: number;                 // sees_id
    especie_id: number;
    nome_popular: string;
    nome_cientifico: string | null;
    quantidade_inicial: number;
    quantidade_atual: number;
}

export interface Semeadura {
    id: number;
    data: string;               // YYYY-MM-DD (data do plantio)
    estufa: { id: number; identificacao: string };
    status: StatusSemeadura;
    encerrada_em: string | null; // YYYY-MM-DD
    motivo_encerramento: string | null;
    especies: SemeaduraEspecie[];
    total_atual: number;        // soma das quantidades atuais
    criado_em: Date;
    atualizado_em: Date | null;
}

export interface SemeaduraEspecieInput {
    especie_id: number;
    quantidade: number;
}

/** RF16: data, estufa e, para cada espécie, a quantidade semeada. */
export interface SemeaduraInput {
    data: string;
    estufa_id: number;
    especies: SemeaduraEspecieInput[];
}

export interface FiltroSemeaduras {
    status?: StatusSemeadura | 'todas';
    estufaId?: number;
    especieId?: number;
}
