import { IBaseProtocol } from 'pg-promise';
import db from '../db/database';
import { FotoReferencia, TIPOS_FOTO, TipoFoto } from '../interface/especie';
import { removerUpload } from '../middleware/upload.middleware';
import { AppError } from '../utils/app-error';

type Conexao = IBaseProtocol<unknown>;

const CAMPOS = `
    fore_id                       AS id,
    fore_tipo                     AS tipo,
    '/uploads/' || fore_arquivo   AS url,
    -- RF49: miniatura; fotos de antes da issue 27 (jpg/png) não têm e usam a própria foto
    '/uploads/' || CASE WHEN fore_arquivo LIKE '%.webp' THEN replace(fore_arquivo, '.webp', '_mini.webp')
                        ELSE fore_arquivo END AS url_miniatura,
    fore_nome_original            AS nome_original,
    fore_criado_em                AS criado_em`;

const FOTOS_POR_TIPO_MAX = 10;
const NOME_ORIGINAL_MAX = 255;

/** Arquivo recebido pelo middleware de upload (já validado: formato, tamanho e assinatura). */
export interface ArquivoRecebido {
    filename: string;
    originalname: string;
}

export class FotoReferenciaService {

    /** RF22: fotos da espécie (boas e ruins), da mais antiga para a mais recente. */
    public async listar(especieId: number, t: Conexao = db): Promise<FotoReferencia[]> {
        return t.any(
            `SELECT ${CAMPOS} FROM fore_foto_referencia WHERE fore_espe_id = $1 ORDER BY fore_tipo, fore_id`,
            [especieId]
        );
    }

    /**
     * Registra uma foto já gravada em uploads/. A espécie precisa estar ativa e fica travada
     * (FOR KEY SHARE) até o fim, como nos demais registros que apontam para uma espécie.
     * Em caso de erro, quem chamou apaga o arquivo recebido.
     */
    public async adicionar(
        especieId: number, tipo: unknown, arquivo: ArquivoRecebido, idUsuario: number
    ): Promise<FotoReferencia & { especie: string }> {
        if (!TIPOS_FOTO.includes(tipo as TipoFoto)) throw new AppError('Informe se a foto é de referência boa ou ruim');

        return db.tx(async t => {
            const especie = await t.oneOrNone(
                'SELECT espe_nome_popular AS nome FROM espe_especie WHERE espe_id = $1 AND espe_ativo FOR KEY SHARE',
                [especieId]
            );
            if (!especie) throw new AppError('Espécie não encontrada', 404);

            const quantidade: number = await t.one(
                'SELECT COUNT(*)::int AS n FROM fore_foto_referencia WHERE fore_espe_id = $1 AND fore_tipo = $2',
                [especieId, tipo], r => r.n
            );
            if (quantidade >= FOTOS_POR_TIPO_MAX) {
                throw new AppError(
                    `A espécie já tem ${FOTOS_POR_TIPO_MAX} fotos de referência ${tipo === 'boa' ? 'boas' : 'ruins'}. ` +
                    'Exclua alguma antes de enviar outra.'
                );
            }

            const foto: FotoReferencia = await t.one(
                `INSERT INTO fore_foto_referencia (fore_espe_id, fore_tipo, fore_arquivo, fore_nome_original, fore_usua_id)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING ${CAMPOS}`,
                [especieId, tipo, arquivo.filename, arquivo.originalname.slice(0, NOME_ORIGINAL_MAX) || null, idUsuario]
            );
            return { ...foto, especie: especie.nome };
        });
    }

    /** Exclui a foto e, depois de confirmada a exclusão no banco, o arquivo. */
    public async excluir(especieId: number, fotoId: number): Promise<{ tipo: TipoFoto; especie: string }> {
        const foto = await db.tx(async t => {
            const removida = await t.oneOrNone(
                `DELETE FROM fore_foto_referencia f
                 USING espe_especie e
                 WHERE f.fore_id = $2 AND f.fore_espe_id = $1 AND e.espe_id = f.fore_espe_id
                 RETURNING f.fore_arquivo AS arquivo, f.fore_tipo AS tipo, e.espe_nome_popular AS especie`,
                [especieId, fotoId]
            );
            if (!removida) throw new AppError('Foto não encontrada', 404);
            return removida;
        });
        removerUpload(foto.arquivo);
        return { tipo: foto.tipo, especie: foto.especie };
    }
}
