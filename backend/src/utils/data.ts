import { AppError } from './app-error';

/**
 * Datas sem horário (colunas DATE) trafegam como texto `YYYY-MM-DD`, nunca como `Date`:
 * `new Date('2026-03-20')` é meia-noite UTC, que no fuso do servidor (America/Sao_Paulo)
 * ainda é o dia anterior. Nas consultas, selecione as colunas DATE como `<coluna>::text`.
 */

const DATA_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Data de hoje no fuso do servidor, como `YYYY-MM-DD`. */
export function hoje(): string {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mes}-${dia}`;
}

/** "2026-03-20" → "20/03/2026" (mensagens e logs). */
export function formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
}

export interface OpcoesData {
    /** false (padrão) recusa datas depois de hoje: registros de fatos que já aconteceram. */
    permitirFutura?: boolean;
    /** Data mínima aceita (inclusive), ex.: a data da semeadura. */
    minima?: string;
    /** Como a data mínima aparece na mensagem, com a preposição: "à data da semeadura", "ao último registro". */
    descricaoMinima?: string;
}

/**
 * Valida uma data `YYYY-MM-DD` vinda da requisição (ex.: `<input type="date">`) e a devolve
 * como texto, pronta para gravar numa coluna DATE. Rejeita datas inexistentes (2026-02-30).
 */
export function validarData(valor: unknown, campo: string, opcoes: OpcoesData = {}): string {
    const { permitirFutura = false, minima, descricaoMinima } = opcoes;

    if (valor === undefined || valor === null || valor === '') throw new AppError(`Preencha o campo ${campo}`);
    const match = typeof valor === 'string' ? DATA_REGEX.exec(valor) : null;
    if (!match) throw new AppError(`O campo ${campo} deve ser uma data válida`);

    const [ano, mes, dia] = match.slice(1).map(n => parseInt(n, 10));
    const utc = new Date(Date.UTC(ano, mes - 1, dia));
    if (ano < 1900 || utc.getUTCMonth() !== mes - 1 || utc.getUTCDate() !== dia) {
        throw new AppError(`O campo ${campo} deve ser uma data válida`);
    }

    const data = valor as string; // comparação de texto funciona no formato YYYY-MM-DD
    if (!permitirFutura && data > hoje()) {
        throw new AppError(`O campo ${campo} não pode ser uma data futura`);
    }
    if (minima && data < minima) {
        throw new AppError(
            descricaoMinima
                ? `O campo ${campo} não pode ser anterior ${descricaoMinima} (${formatarData(minima)})`
                : `O campo ${campo} não pode ser anterior a ${formatarData(minima)}`
        );
    }
    return data;
}
