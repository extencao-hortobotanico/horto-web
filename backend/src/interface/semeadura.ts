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
    /** RF25: registro de condição mais recente (null = sem registro). */
    condicao_atual: { classificacao: ClassificacaoCondicao; data: string } | null;
    /** RF64/RF66: foto de condição mais recente (null = nenhuma foto registrada). */
    ultima_foto: { url: string; url_miniatura: string; data: string; classificacao: ClassificacaoCondicao } | null;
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
    /** RF25: condição mais recente; 'sem_registro' = nenhuma condição registrada. */
    condicao?: ClassificacaoCondicao | 'sem_registro';
    /** RF60: sem registro de condição há N dias ou mais (sem nenhum, conta desde a data da semeadura). */
    semAcompanhamentoDias?: number;
}

/** RF18: motivos de ajuste. Perda e entrega só reduzem; correção e "outro" aumentam ou reduzem. */
export const MOTIVOS_AJUSTE = ['perda', 'entrega_prefeitura', 'correcao_contagem', 'outro'] as const;
export type MotivoAjuste = typeof MOTIVOS_AJUSTE[number];
export const MOTIVOS_SO_REDUCAO: readonly MotivoAjuste[] = ['perda', 'entrega_prefeitura'];

export interface AjusteInput {
    /** Linha da espécie na semeadura (SemeaduraEspecie.id). */
    semeadura_especie_id: number;
    sentido: 'aumento' | 'reducao';
    quantidade: number;     // sempre positiva; o sentido define o sinal
    motivo: MotivoAjuste;
    observacao: string | null;
    data: string;           // YYYY-MM-DD
}

/** RF19 */
export interface MudancaEstufaInput {
    estufa_destino_id: number;
    data: string;
}

/** RF20 */
export interface EncerramentoInput {
    data: string;
    motivo: string;
}

/** Evento do histórico da semeadura (cadastro, ajustes, mudanças de estufa e encerramento). */
export type EventoSemeadura =
    | { tipo: 'cadastro'; data: string; criado_em: Date; responsavel: string | null; estufa: string }
    | {
        tipo: 'ajuste'; data: string; criado_em: Date; responsavel: string | null;
        especie: string; quantidade: number; motivo: MotivoAjuste; observacao: string | null;
    }
    | { tipo: 'mudanca_estufa'; data: string; criado_em: Date; responsavel: string | null; origem: string; destino: string }
    | { tipo: 'encerramento'; data: string; criado_em: Date | null; responsavel: string | null; motivo: string };

/** RF21: classificação da condição das plantas. */
export const CLASSIFICACOES_CONDICAO = ['boa', 'ruim'] as const;
export type ClassificacaoCondicao = typeof CLASSIFICACOES_CONDICAO[number];

/** RF24: registro do histórico de condição da semeadura. */
export interface Condicao {
    id: number;
    classificacao: ClassificacaoCondicao;
    data: string;               // YYYY-MM-DD (data da observação)
    observacao: string | null;
    foto_url: string | null;    // RF23: /uploads/<arquivo>
    foto_url_miniatura: string | null; // RF49
    responsavel: string | null;
    criado_em: Date;
}

export interface CondicaoInput {
    classificacao: ClassificacaoCondicao;
    data: string;
    observacao: string | null;
}
