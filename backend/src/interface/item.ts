/** Categorias de item de inventário (RF26). */
export const CATEGORIAS_ITEM = ['semente', 'adubo', 'ferramenta', 'equipamento', 'outro'] as const;
export type CategoriaItem = typeof CATEGORIAS_ITEM[number];

/** Localização geral do item (RF27); não tem relação com as estufas. */
export const LOCALIZACOES_ITEM = ['deposito', 'galpao', 'area_livre'] as const;
export type LocalizacaoItem = typeof LOCALIZACOES_ITEM[number];

export interface Item {
    id: number;
    nome: string;
    categoria: CategoriaItem;
    unidade: string;
    localizacao: LocalizacaoItem;
    /** RF29: calculado a partir das movimentações (vw_item_saldo). */
    saldo: number;
    ativo: boolean;
    criado_em: Date;
    atualizado_em: Date | null;
}

// Dados editáveis de um item (o saldo só muda por movimentações)
export interface ItemInput {
    nome: string;
    categoria: CategoriaItem;
    unidade: string;
    localizacao: LocalizacaoItem;
}

/** Cadastro: dados do item + quantidade inicial, gravada como a primeira movimentação (RF26). */
export interface ItemCadastroInput extends ItemInput {
    quantidade_inicial: number;
}

/** Resultado da exclusão: física, ou apenas desativação quando o item tem movimentações (histórico). */
export type ResultadoExclusao = 'excluida' | 'desativada';
