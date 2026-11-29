/** RF43: o servidor aceita JPG, PNG ou WEBP de até 5 MB (middleware/upload.middleware.ts). */
export const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
export const TAMANHO_MAXIMO_MB = 5;

/** Lado maior da foto enviada: o servidor grava até 1600 px, então mais que isso só gasta dados. */
const LADO_ENVIO = 2048;
const QUALIDADE_ENVIO = 0.85;

/** Mensagem de erro para um arquivo que a API recusaria, ou null se ele pode ser enviado. */
export function validarImagem(arquivo: File): string | null {
    if (!TIPOS_IMAGEM.includes(arquivo.type)) return 'Formato de imagem não aceito. Envie uma foto JPG, PNG ou WEBP';
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) return `A imagem deve ter no máximo ${TAMANHO_MAXIMO_MB} MB`;
    return null;
}

/**
 * RF47: prepara uma foto escolhida (ou tirada pela câmera) para o envio. Fotos de celular têm de 4 a 12 MB
 * e podem vir em HEIC (iPhone): aqui elas são reduzidas no próprio navegador para um JPEG de até 2048 px,
 * com a orientação já aplicada. Se o navegador não conseguir ler a imagem, envia o arquivo original
 * quando ele já está dentro das regras. Lança Error com mensagem para o usuário.
 */
export async function prepararImagem(arquivo: File): Promise<File> {
    let bitmap: ImageBitmap;
    try {
        // imageOrientation 'from-image' aplica a rotação do EXIF (foto tirada com o celular deitado)
        bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    } catch {
        const problema = validarImagem(arquivo);
        if (problema) throw new Error('Não foi possível ler esta imagem. Envie uma foto JPG, PNG ou WEBP');
        return arquivo;
    }

    try {
        const escala = Math.min(1, LADO_ENVIO / Math.max(bitmap.width, bitmap.height));
        // Já pequena e num formato aceito: envia como está
        if (escala === 1 && TIPOS_IMAGEM.includes(arquivo.type) && arquivo.size <= 1024 * 1024) return arquivo;

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * escala);
        canvas.height = Math.round(bitmap.height * escala);
        const contexto = canvas.getContext('2d');
        if (!contexto) throw new Error('Não foi possível preparar a imagem neste navegador');
        contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', QUALIDADE_ENVIO));
        if (!blob) throw new Error('Não foi possível preparar a imagem neste navegador');
        const nome = arquivo.name.replace(/\.[^.]*$/, '') + '.jpg';
        const preparado = new File([blob], nome, { type: 'image/jpeg' });

        const problema = validarImagem(preparado);
        if (problema) throw new Error(problema);
        return preparado;
    } finally {
        bitmap.close();
    }
}

/** Celular ou tablet (tela de toque): oferece "Tirar foto" com a câmera (RF48). */
export function temTelaDeToque(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}
