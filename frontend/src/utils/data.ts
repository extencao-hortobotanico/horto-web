/** Date → `YYYY-MM-DD` no fuso do navegador. */
function paraTexto(d: Date): string {
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mes}-${dia}`;
}

/** Data de hoje no fuso do navegador, como `YYYY-MM-DD` (valor de `<input type="date">`). */
export function hoje(): string {
    return paraTexto(new Date());
}

/**
 * Dia local de um timestamp da API (ex.: `criado_em`, "2026-11-30T01:30:00Z" → "2026-11-29" em São Paulo).
 * Não use `.slice(0, 10)` no timestamp: ele dá o dia em UTC, que depois das 21h já é o dia seguinte.
 */
export function diaLocal(timestamp: string): string {
    return paraTexto(new Date(timestamp));
}

/** Dias entre uma data `YYYY-MM-DD` e hoje (contas em UTC, sem efeito de fuso nem horário de verão). */
export function diasDesde(data: string): number {
    const utc = (texto: string) => {
        const [ano, mes, dia] = texto.split('-').map(n => parseInt(n, 10));
        return Date.UTC(ano, mes - 1, dia);
    };
    return Math.round((utc(hoje()) - utc(data)) / 86400000);
}
