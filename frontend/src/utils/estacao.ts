import { ESTACAO_LABEL, Estacao } from '../types';

/**
 * Estações do ano no hemisfério sul, para os avisos de período de cultivo na tela (RF10, RF17).
 * Mesma regra do backend (src/utils/estacao.ts); mantenha as duas iguais:
 *   primavera 22/09–20/12, verão 21/12–19/03, outono 20/03–20/06, inverno 21/06–21/09.
 */

/** Estação de uma data `YYYY-MM-DD` (usa o dia e o mês do texto, sem passar por Date). */
export function estacaoDaData(data: string): Estacao {
    const [, mes, dia] = data.split('-').map(n => parseInt(n, 10));
    const mmdd = mes * 100 + dia;

    if (mmdd >= 1221 || mmdd <= 319) return 'verao';
    if (mmdd <= 620) return 'outono';
    if (mmdd <= 921) return 'inverno';
    return 'primavera';
}

/** true se a data está no período de cultivo; espécie sem período informado não gera aviso. */
export function dentroDoPeriodo(especie: { estacoes: readonly Estacao[] }, data: string): boolean {
    if (especie.estacoes.length === 0) return true;
    return especie.estacoes.includes(estacaoDaData(data));
}

/** Nome da estação em minúsculas, para frases: "outono", "verão". */
export function nomeEstacao(estacao: Estacao): string {
    return ESTACAO_LABEL[estacao].toLowerCase();
}

