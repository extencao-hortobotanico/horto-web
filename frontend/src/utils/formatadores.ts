import { ESTACAO_LABEL, ESTACOES, Estacao, UNIDADE_ITEM_SIGLA, UnidadeItem } from '../types';

/** 5549999990000 → +55 (49) 99999-0000 */
export function formatarWhatsapp(numero: string | null | undefined): string {
    if (!numero) return '—';
    const m = numero.match(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/);
    if (!m) return numero;
    return `+${m[1]} (${m[2]}) ${m[3]}-${m[4]}`;
}

/** 1234.5 → 1.234,50 (padrão pt-BR, 2 casas decimais) */
export function formatarNumero(valor: number | null | undefined, casas = 2): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** RF09: ['primavera', 'verao'] → "Primavera, verão"; as 4 estações → "Ano inteiro". */
export function formatarPeriodo(estacoes: Estacao[]): string {
    if (estacoes.length === 0) return '—';
    if (ESTACOES.every(e => estacoes.includes(e))) return 'Ano inteiro';
    const nomes = ESTACOES.filter(e => estacoes.includes(e)).map(e => ESTACAO_LABEL[e].toLowerCase());
    const texto = nomes.join(', ');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Quantidade de inventário com até 3 casas, sem zeros à direita: 12.5 → "12,5"; 3 → "3". */
export function formatarQuantidade(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
    return valor.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

/** Unidade de um item ao lado da quantidade: 'kg' → "kg", 'pacote' → "pct.", 'outro' → o texto digitado. */
export function formatarUnidade(item: { unidade: UnidadeItem; unidade_outra: string | null }): string {
    return item.unidade === 'outro' ? item.unidade_outra ?? '' : UNIDADE_ITEM_SIGLA[item.unidade];
}

/** Data de uma coluna DATE ("2026-03-20") → "20/03/2026", sem passar por Date (fuso). */
export function formatarData(data: string | null | undefined): string {
    if (!data) return '—';
    const [ano, mes, dia] = data.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
}

/** Inteiro com separador de milhar: 1500 → "1.500". */
export function formatarInteiro(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
    return valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}
