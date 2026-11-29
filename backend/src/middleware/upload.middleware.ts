import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../utils/app-error';
import { responderErro } from '../utils/http';

/**
 * Upload de imagens (RF43), usado pelas fotos de referência das espécies (RF22) e pela foto
 * do registro de condição (RF23).
 *
 * Os arquivos ficam em `uploads/` (volume no Docker) com nome gerado (UUID), servidos em `/uploads/<nome>`.
 */

/** Pasta dos uploads: /app/uploads tanto em dev (src/middleware) quanto no build (dist/middleware). */
export const PASTA_UPLOADS = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(PASTA_UPLOADS, { recursive: true });

export const TAMANHO_MAXIMO_MB = 5;

/** Formatos aceitos e a extensão gravada para cada um. */
const FORMATOS: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

const MSG_FORMATO = 'Formato de imagem não aceito. Envie uma foto JPG, PNG ou WEBP';

const upload = multer({
    storage: multer.diskStorage({
        destination: PASTA_UPLOADS,
        filename: (_req, file, cb) => cb(null, `${randomUUID()}${FORMATOS[file.mimetype] ?? ''}`),
    }),
    limits: { fileSize: TAMANHO_MAXIMO_MB * 1024 * 1024, files: 1, fields: 10 },
    fileFilter: (_req, file, cb) => {
        if (FORMATOS[file.mimetype]) cb(null, true);
        else cb(new AppError(MSG_FORMATO));
    },
});

/**
 * O tipo informado pelo navegador (mimetype) pode ser falso: confere a assinatura do arquivo.
 * JPEG começa com FF D8 FF; PNG com 89 50 4E 47; WEBP com "RIFF" e "WEBP" nos bytes 8 a 11.
 */
function assinaturaValida(caminho: string, mimetype: string): boolean {
    const fd = fs.openSync(caminho, 'r');
    try {
        const b = Buffer.alloc(12);
        const lidos = fs.readSync(fd, b, 0, 12, 0);
        if (lidos < 12) return false;
        switch (mimetype) {
            case 'image/jpeg': return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
            case 'image/png': return b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
            case 'image/webp': return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
            default: return false;
        }
    } finally {
        fs.closeSync(fd);
    }
}

/** Apaga um arquivo de `uploads/` (ignora se já não existir). Só aceita nomes simples, nunca caminhos. */
export function removerUpload(nome: string | null | undefined): void {
    if (!nome || nome !== path.basename(nome)) return;
    fs.rm(path.join(PASTA_UPLOADS, nome), { force: true }, erro => {
        if (erro) console.error(`[upload] Erro ao remover ${nome}:`, erro);
    });
}

/**
 * Middleware para um campo de imagem (`campo`). Com `obrigatorio`, a requisição sem arquivo é recusada.
 * Erros (formato, tamanho, assinatura) viram 400 com mensagem clara, e o arquivo recebido é apagado.
 * No controller, chame `removerUpload(req.file?.filename)` se a operação falhar depois daqui.
 */
export function uploadImagem(campo: string, obrigatorio = true) {
    const receber = upload.single(campo);

    return (req: Request, res: Response, next: NextFunction): void => {
        receber(req, res, erro => {
            try {
                if (erro instanceof multer.MulterError) {
                    if (erro.code === 'LIMIT_FILE_SIZE') {
                        throw new AppError(`A imagem deve ter no máximo ${TAMANHO_MAXIMO_MB} MB`);
                    }
                    if (erro.code === 'LIMIT_UNEXPECTED_FILE' || erro.code === 'LIMIT_FILE_COUNT') {
                        throw new AppError(`Envie uma única imagem no campo "${campo}"`);
                    }
                    throw new AppError('Não foi possível receber a imagem');
                }
                if (erro) throw erro;

                if (!req.file) {
                    if (obrigatorio) throw new AppError('Selecione uma imagem');
                } else if (!assinaturaValida(req.file.path, req.file.mimetype)) {
                    removerUpload(req.file.filename);
                    throw new AppError(MSG_FORMATO);
                }
                req.body ??= {};
                next();
            } catch (e) {
                removerUpload(req.file?.filename);
                responderErro(res, e, 'Erro ao receber a imagem');
            }
        });
    };
}
