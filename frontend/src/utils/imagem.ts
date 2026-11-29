/** RF43: mesmas regras da API (middleware/upload.middleware.ts) — JPG, PNG ou WEBP de até 5 MB. */
export const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
export const ACCEPT_IMAGEM = TIPOS_IMAGEM.join(',');
export const TAMANHO_MAXIMO_MB = 5;

/** Mensagem de erro para um arquivo que a API recusaria, ou null se ele pode ser enviado. */
export function validarImagem(arquivo: File): string | null {
    if (!TIPOS_IMAGEM.includes(arquivo.type)) return 'Formato de imagem não aceito. Envie uma foto JPG, PNG ou WEBP';
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) return `A imagem deve ter no máximo ${TAMANHO_MAXIMO_MB} MB`;
    return null;
}
