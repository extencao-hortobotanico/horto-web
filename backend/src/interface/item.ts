/** Categorias de item de inventário (RF26). */
export const CATEGORIAS_ITEM = ['semente', 'adubo', 'ferramenta', 'equipamento', 'outro'] as const;
export type CategoriaItem = typeof CATEGORIAS_ITEM[number];

/** Localização geral do item (RF27); não tem relação com as estufas. */
export const LOCALIZACOES_ITEM = ['deposito', 'galpao', 'area_livre'] as const;
export type LocalizacaoItem = typeof LOCALIZACOES_ITEM[number];

/** Unidades de medida (RF26). 'outro' usa o texto livre de `unidade_outra`. */
export const UNIDADES_ITEM = ['unidade', 'pacote', 'saco', 'caixa', 'kg', 'g', 'l', 'ml', 'outro'] as const;
export type UnidadeItem = typeof UNIDADES_ITEM[number];

/**
 * Casas decimais aceitas nas quantidades de cada unidade: contáveis só aceitam inteiros
 * (não existe 2,5 enxadas); as demais, até 3 casas, como a coluna NUMERIC(12,3).
 * O frontend tem a mesma tabela em src/types/index.ts; mantenha as duas iguais.
 */
export const CASAS_UNIDADE: Record<UnidadeItem, number> = {
    unidade: 0, pacote: 0, saco: 0, caixa: 0,
    kg: 3, g: 3, l: 3, ml: 3, outro: 3,
};

export interface Item {
    id: number;
    nome: string;
    categoria: CategoriaItem;
    unidade: UnidadeItem;
    /** Texto livre quando unidade = 'outro'; null nas demais. */
    unidade_outra: string | null;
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
    unidade: UnidadeItem;
    unidade_outra: string | null;
    localizacao: LocalizacaoItem;
}

/** Cadastro: dados do item + quantidade inicial, gravada como a primeira movimentação (RF26). */
export interface ItemCadastroInput extends ItemInput {
    quantidade_inicial: number;
}

/** Resultado da exclusão: física, ou apenas desativação quando o item tem movimentações (histórico). */
export type ResultadoExclusao = 'excluida' | 'desativada';
