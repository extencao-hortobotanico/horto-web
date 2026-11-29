export enum TipoUsuario {
    ADMINISTRADOR = 1,
    COMUM = 2
}

export const TIPO_USUARIO_LABEL: Record<TipoUsuario, string> = {
    [TipoUsuario.ADMINISTRADOR]: 'Administrador',
    [TipoUsuario.COMUM]: 'Usuário comum'
};

export interface Usuario {
    id: number;
    nome: string;
    login: string;
    tipo: TipoUsuario;
    whatsapp: string | null;
    ativo: boolean;
    criado_em: string;
    atualizado_em: string | null;
}

export interface UsuarioInput {
    nome: string;
    login: string;
    tipo: TipoUsuario;
    whatsapp: string | null; // opcional: contato do usuário
}

export interface LoginResponse {
    usuario: Usuario;
    token: string;
}

// Formato padrão de resposta da API
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    message: string;
}

export interface Estufa {
    id: number;
    identificacao: string;
    comprimento: number; // metros
    largura: number;     // metros
    area: number;        // m², calculada pela API
    total_plantas: number;     // RF03: soma das semeaduras ativas
    semeaduras_ativas: number;
    semeaduras_ruins: number;  // RF62: ativas com a condição mais recente ruim
    ativo: boolean;
    criado_em: string;
    atualizado_em: string | null;
}

export interface EstufaInput {
    identificacao: string;
    comprimento: number;
    largura: number;
}

// Espécies (RF08, RF09, RF11)
export type Estacao = 'primavera' | 'verao' | 'outono' | 'inverno';

/** Estações na ordem do ano (hemisfério sul). */
export const ESTACOES: Estacao[] = ['primavera', 'verao', 'outono', 'inverno'];

export const ESTACAO_LABEL: Record<Estacao, string> = {
    primavera: 'Primavera',
    verao: 'Verão',
    outono: 'Outono',
    inverno: 'Inverno',
};

export type TipoProcedimento = 'semeadura' | 'plantio' | 'rega' | 'adubacao' | 'poda' | 'outro';

export const TIPOS_PROCEDIMENTO: TipoProcedimento[] = ['semeadura', 'plantio', 'rega', 'adubacao', 'poda', 'outro'];

export const TIPO_PROCEDIMENTO_LABEL: Record<TipoProcedimento, string> = {
    semeadura: 'Semeadura',
    plantio: 'Plantio',
    rega: 'Rega',
    adubacao: 'Adubação',
    poda: 'Poda',
    outro: 'Outros cuidados',
};

export interface Procedimento {
    id: number;
    tipo: TipoProcedimento;
    descricao: string;
}

export interface Especie {
    id: number;
    nome_popular: string;
    nome_cientifico: string | null;
    familia: string | null;
    observacoes: string | null;
    estacoes: Estacao[]; // as 4 = ano inteiro; vazio = não informado
    ativo: boolean;
    criado_em: string;
    atualizado_em: string | null;
}

export interface EspecieDetalhe extends Especie {
    procedimentos: Procedimento[];
}

export interface EspecieInput {
    nome_popular: string;
    nome_cientifico: string | null;
    familia: string | null;
    observacoes: string | null;
    estacoes: Estacao[];
    procedimentos: { tipo: TipoProcedimento; descricao: string }[];
}

// Inventário (RF26, RF27)
export type CategoriaItem = 'semente' | 'adubo' | 'ferramenta' | 'equipamento' | 'outro';

export const CATEGORIAS_ITEM: CategoriaItem[] = ['semente', 'adubo', 'ferramenta', 'equipamento', 'outro'];

export const CATEGORIA_ITEM_LABEL: Record<CategoriaItem, string> = {
    semente: 'Semente',
    adubo: 'Adubo',
    ferramenta: 'Ferramenta',
    equipamento: 'Equipamento',
    outro: 'Outro',
};

/** Localização geral do item (RF27); não tem relação com as estufas. */
export type LocalizacaoItem = 'deposito' | 'galpao' | 'area_livre';

export const LOCALIZACOES_ITEM: LocalizacaoItem[] = ['deposito', 'galpao', 'area_livre'];

export const LOCALIZACAO_ITEM_LABEL: Record<LocalizacaoItem, string> = {
    deposito: 'Depósito',
    galpao: 'Galpão',
    area_livre: 'Área livre',
};

/** Unidades de medida (RF26). 'outro' usa o texto livre de `unidade_outra`. */
export type UnidadeItem = 'unidade' | 'pacote' | 'saco' | 'caixa' | 'kg' | 'g' | 'l' | 'ml' | 'outro';

export const UNIDADES_ITEM: UnidadeItem[] = ['unidade', 'pacote', 'saco', 'caixa', 'kg', 'g', 'l', 'ml', 'outro'];

/** Nome no seletor do formulário. */
export const UNIDADE_ITEM_LABEL: Record<UnidadeItem, string> = {
    unidade: 'Unidade (un.)',
    pacote: 'Pacote (pct.)',
    saco: 'Saco (sc.)',
    caixa: 'Caixa (cx.)',
    kg: 'Quilograma (kg)',
    g: 'Grama (g)',
    l: 'Litro (L)',
    ml: 'Mililitro (mL)',
    outro: 'Outra (digitar)',
};

/** Abreviação exibida ao lado das quantidades (use formatarUnidade()). */
export const UNIDADE_ITEM_SIGLA: Record<Exclude<UnidadeItem, 'outro'>, string> = {
    unidade: 'un.',
    pacote: 'pct.',
    saco: 'sc.',
    caixa: 'cx.',
    kg: 'kg',
    g: 'g',
    l: 'L',
    ml: 'mL',
};

/**
 * Casas decimais das quantidades de cada unidade: contáveis só aceitam inteiros.
 * Mesma tabela do backend (src/interface/item.ts); mantenha as duas iguais.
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
    unidade_outra: string | null; // texto livre quando unidade = 'outro'
    localizacao: LocalizacaoItem;
    saldo: number; // calculado pela API a partir das movimentações (RF29)
    ativo: boolean;
    criado_em: string;
    atualizado_em: string | null;
}

export interface ItemInput {
    nome: string;
    categoria: CategoriaItem;
    unidade: UnidadeItem;
    unidade_outra: string | null;
    localizacao: LocalizacaoItem;
}

/** Cadastro: a quantidade inicial vira a primeira movimentação do item (RF26). */
export interface ItemCadastroInput extends ItemInput {
    quantidade_inicial: number;
}

// Semeaduras (RF16, RF17)
export type StatusSemeadura = 'ativa' | 'encerrada';

export const STATUS_SEMEADURA_LABEL: Record<StatusSemeadura, string> = {
    ativa: 'Ativa',
    encerrada: 'Encerrada',
};

export interface SemeaduraEspecie {
    id: number; // id da linha (espécie dentro da semeadura)
    especie_id: number;
    nome_popular: string;
    nome_cientifico: string | null;
    quantidade_inicial: number;
    quantidade_atual: number;
}

export interface Semeadura {
    id: number;
    data: string; // YYYY-MM-DD
    estufa: { id: number; identificacao: string };
    status: StatusSemeadura;
    encerrada_em: string | null; // YYYY-MM-DD
    motivo_encerramento: string | null;
    especies: SemeaduraEspecie[];
    total_atual: number;
    condicao_atual: { classificacao: ClassificacaoCondicao; data: string } | null; // RF25
    ultima_foto: { url: string; url_miniatura: string; data: string; classificacao: ClassificacaoCondicao } | null; // RF64/RF66
    criado_em: string;
    atualizado_em: string | null;
}

export interface SemeaduraInput {
    data: string; // YYYY-MM-DD
    estufa_id: number;
    especies: { especie_id: number; quantidade: number }[];
}

// Histórico das semeaduras (RF18, RF19, RF20)
export type MotivoAjuste = 'perda' | 'entrega_prefeitura' | 'correcao_contagem' | 'outro';

export const MOTIVOS_AJUSTE: MotivoAjuste[] = ['perda', 'entrega_prefeitura', 'correcao_contagem', 'outro'];

export const MOTIVO_AJUSTE_LABEL: Record<MotivoAjuste, string> = {
    perda: 'Perda',
    entrega_prefeitura: 'Entrega à prefeitura',
    correcao_contagem: 'Correção de contagem',
    outro: 'Outro',
};

/** Perda e entrega só reduzem a quantidade (mesma regra da API). */
export const MOTIVOS_SO_REDUCAO: MotivoAjuste[] = ['perda', 'entrega_prefeitura'];

export interface AjusteInput {
    semeadura_especie_id: number;
    sentido: 'aumento' | 'reducao';
    quantidade: number;
    motivo: MotivoAjuste;
    observacao: string | null;
    data: string;
}

export type EventoSemeadura =
    | { tipo: 'cadastro'; data: string; criado_em: string; responsavel: string | null; estufa: string }
    | {
        tipo: 'ajuste'; data: string; criado_em: string; responsavel: string | null;
        especie: string; quantidade: number; motivo: MotivoAjuste; observacao: string | null;
    }
    | { tipo: 'mudanca_estufa'; data: string; criado_em: string; responsavel: string | null; origem: string; destino: string }
    | { tipo: 'encerramento'; data: string; criado_em: string | null; responsavel: string | null; motivo: string };

// Movimentações do inventário (RF28 a RF31)
export type TipoMovimentacao = 'entrada' | 'saida' | 'ajuste' | 'transferencia';

export const TIPOS_MOVIMENTACAO: TipoMovimentacao[] = ['entrada', 'saida', 'ajuste', 'transferencia'];

export const TIPO_MOVIMENTACAO_LABEL: Record<TipoMovimentacao, string> = {
    entrada: 'Entrada',
    saida: 'Saída',
    ajuste: 'Ajuste',
    transferencia: 'Transferência',
};

export interface MovimentacaoInput {
    tipo: TipoMovimentacao;
    sentido?: 'aumento' | 'reducao'; // só no ajuste
    quantidade?: number;             // a transferência move o item inteiro
    local_destino?: LocalizacaoItem; // só na transferência
    data: string;
    motivo: string;
}

export interface Movimentacao {
    id: number;
    tipo: TipoMovimentacao;
    quantidade: number;
    efeito: number;      // efeito no saldo (0 na transferência)
    saldo_apos: number;
    local_origem: LocalizacaoItem | null;
    local_destino: LocalizacaoItem | null;
    data: string;
    motivo: string;
    inicial: boolean;    // saldo inicial do cadastro
    responsavel: string | null;
    criado_em: string;
}

/** Edição do item: a localização muda só por transferência. */
export type ItemEdicaoInput = Omit<ItemInput, 'localizacao'>;

// Fotos de referência (RF22)
export type TipoFoto = 'boa' | 'ruim';

export const TIPO_FOTO_LABEL: Record<TipoFoto, string> = {
    boa: 'Referência boa',
    ruim: 'Referência ruim',
};

export interface FotoReferencia {
    id: number;
    tipo: TipoFoto;
    url: string; // /uploads/<arquivo>
    url_miniatura: string; // RF49: versão reduzida (fotos antigas: a própria foto)
    nome_original: string | null;
    criado_em: string;
}

// Condição das plantas (RF21, RF23, RF24, RF25)
export type ClassificacaoCondicao = 'boa' | 'ruim';

export const CLASSIFICACAO_LABEL: Record<ClassificacaoCondicao, string> = {
    boa: 'Boa',
    ruim: 'Ruim',
};

export interface Condicao {
    id: number;
    classificacao: ClassificacaoCondicao;
    data: string; // YYYY-MM-DD
    observacao: string | null;
    foto_url: string | null;
    foto_url_miniatura: string | null; // RF49
    responsavel: string | null;
    criado_em: string;
}

/** RF05: total de cada espécie nas semeaduras ativas da estufa. */
export interface TotalEspecieEstufa {
    especie_id: number;
    nome_popular: string;
    nome_cientifico: string | null;
    total: number;
}

/** RF13: estufas com plantas da espécie (semeaduras ativas). */
export interface EstufaComEspecie {
    estufa_id: number;
    identificacao: string;
    total: number;
    semeaduras: number;
}

/** RF54: foto de condição recente de uma semeadura ativa com a espécie. */
export interface FotoCondicaoEspecie {
    condicao_id: number;
    semeadura_id: number;
    classificacao: ClassificacaoCondicao;
    data: string; // YYYY-MM-DD
    observacao: string | null;
    estufa: string;
    responsavel: string | null;
    url: string;
    url_miniatura: string;
}

// Painel inicial (RF59 a RF63)
export interface BlocoPainel<T> {
    total: number;
    itens: T[]; // os primeiros; o total leva ao "Ver todos"
}

export interface Painel {
    estacao_atual: Estacao;
    semeaduras_ruins: BlocoPainel<Semeadura>;
    sem_acompanhamento: BlocoPainel<Semeadura> & { dias: number };
    cultivaveis: BlocoPainel<Especie>;
    estufas: Estufa[];
    itens_zerados: BlocoPainel<Item>;
}

// Busca global (RF67 a RF69)
export type TipoResultado = 'estufa' | 'especie' | 'item';

export interface ResultadoBusca {
    tipo: TipoResultado;
    id: number;
    nome: string;
    detalhe: string | null; // nome científico (espécie), categoria (item)
}

export interface Busca {
    termo: string;
    estufas: ResultadoBusca[];
    especies: ResultadoBusca[];
    itens: ResultadoBusca[];
    sugestoes: ResultadoBusca[]; // RF69: só quando nada foi encontrado
}

// Histórico de ações (RF70 a RF72)
export type EntidadeLog = 'estufa' | 'especie' | 'semeadura' | 'item' | 'usuario';

export const ENTIDADE_LOG_LABEL: Record<EntidadeLog, string> = {
    estufa: 'Estufas',
    especie: 'Espécies',
    semeadura: 'Semeaduras',
    item: 'Inventário',
    usuario: 'Usuários',
};

export interface RegistroHistorico {
    id: number;
    data_hora: string; // timestamp (exibir no fuso do navegador)
    usuario: { id: number; nome: string } | null;
    acao: string;
    entidade: EntidadeLog | null;
    entidade_id: number | null;
    descricao: string | null;
    ip: string | null;
}

export interface PaginaHistorico {
    itens: RegistroHistorico[];
    total: number;
    pagina: number;
    por_pagina: number;
}
