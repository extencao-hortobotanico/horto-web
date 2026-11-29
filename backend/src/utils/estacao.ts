import { ESTACOES, Estacao } from '../interface/especie';
import { AppError } from './app-error';

/**
 * Estações do ano no hemisfério sul (datas aproximadas):
 *   primavera 22/09–20/12, verão 21/12–19/03, outono 20/03–20/06, inverno 21/06–21/09.
 *
 * Usada pelos alertas de semeadura fora do período de cultivo (RF10, RF17).
 */

const DATA_TEXTO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Data aceita pelas funções de estação:
 * - texto `YYYY-MM-DD` (corpo da requisição, `<input type="date">`): usa o dia e o mês do texto;
 * - `Date` (ex.: coluna `DATE` lida pelo pg, ou `new Date()`): usa o dia e o mês no fuso local.
 *
 * Não converta o texto com `new Date('2026-03-20')`: ele é lido como meia-noite UTC, que no fuso
 * do servidor (America/Sao_Paulo) ainda é 19/03, e a estação sai errada nos dias de virada.
 */
export type DataEstacao = Date | string;

/** Mês e dia como número MMDD (ex.: 21/12 → 1221). */
function mesDia(data: DataEstacao): number {
    if (typeof data === 'string') {
        const match = DATA_TEXTO_REGEX.exec(data);
        if (match) {
            const [ano, mes, dia] = match.slice(1).map(n => parseInt(n, 10));
            // Rejeita datas inexistentes (ex.: 2026-02-30), que o Date.UTC "rolaria" para o mês seguinte
            const utc = new Date(Date.UTC(ano, mes - 1, dia));
            if (utc.getUTCMonth() === mes - 1 && utc.getUTCDate() === dia) return mes * 100 + dia;
        }
        throw new AppError('Data inválida. Use o formato AAAA-MM-DD');
    }

    if (Number.isNaN(data.getTime())) throw new AppError('Data inválida');
    return (data.getMonth() + 1) * 100 + data.getDate();
}

/** Estação do ano da data informada (ignora o horário). */
export function estacaoDaData(data: DataEstacao): Estacao {
    const mmdd = mesDia(data);

    if (mmdd >= 1221 || mmdd <= 319) return 'verao';
    if (mmdd <= 620) return 'outono';
    if (mmdd <= 921) return 'inverno';
    return 'primavera';
}

/** true quando a espécie cultiva o ano inteiro (as 4 estações marcadas). */
export function cultivoAnoInteiro(estacoes: readonly Estacao[]): boolean {
    return ESTACOES.every(e => estacoes.includes(e));
}

/**
 * true se a data está dentro do período de cultivo da espécie.
 * Espécie sem período informado não gera alerta: considera-se dentro do período.
 */
export function dentroDoPeriodo(especie: { estacoes: readonly Estacao[] }, data: DataEstacao): boolean {
    const estacao = estacaoDaData(data); // valida a data mesmo quando não há período informado
    if (especie.estacoes.length === 0) return true;
    return especie.estacoes.includes(estacao);
}

/** Nome da estação para mensagens (ex.: avisos de período de cultivo). */
export const ESTACAO_NOME: Record<Estacao, string> = {
    primavera: 'primavera',
    verao: 'verão',
    outono: 'outono',
    inverno: 'inverno',
};

/** ['primavera', 'verao'] → "primavera e verão"; as 4 → "ano inteiro". */
export function descreverPeriodo(estacoes: readonly Estacao[]): string {
    if (cultivoAnoInteiro(estacoes)) return 'ano inteiro';
    const nomes = ESTACOES.filter(e => estacoes.includes(e)).map(e => ESTACAO_NOME[e]);
    return nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}
