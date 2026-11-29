import { Request, Response } from 'express';
import { removerUpload } from '../middleware/upload.middleware';
import { EspecieService } from '../service/especie.service';
import { FotoReferenciaService } from '../service/foto-referencia.service';
import { LogService } from '../service/log.service';
import { clientIp, parseId, responderErro } from '../utils/http';

export class EspecieController {
    private fotoService = new FotoReferenciaService();
    private especieService: EspecieService;
    private logService: LogService;

    constructor() {
        this.especieService = new EspecieService();
        this.logService = new LogService();
    }

    /** RF12: ?busca=&estacao=primavera|verao|outono|inverno|agora */
    public async listar(req: Request, res: Response): Promise<void> {
        try {
            const especies = await this.especieService.listar(this.especieService.validarFiltro(req.query));
            res.status(200).json({ success: true, data: especies, message: 'Espécies encontradas com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar espécies');
        }
    }

    public async buscar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const especie = await this.especieService.buscarPorId(id);

            if (!especie) {
                res.status(404).json({ success: false, message: 'Espécie não encontrada' });
                return;
            }

            res.status(200).json({ success: true, data: especie, message: 'Espécie encontrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar espécie');
        }
    }

    public async criar(req: Request, res: Response): Promise<void> {
        try {
            const { nome_popular, nome_cientifico, familia, observacoes, estacoes, procedimentos } = req.body;
            const especie = await this.especieService.criar({
                nome_popular, nome_cientifico, familia, observacoes, estacoes, procedimentos
            });

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'CRIAR_ESPECIE',
                entidade: 'especie',
                entidadeId: especie.id,
                descricao: `Espécie "${especie.nome_popular}" criada`,
                ip: clientIp(req)
            });

            res.status(201).json({ success: true, data: especie, message: 'Espécie cadastrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao cadastrar espécie');
        }
    }

    public async atualizar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { nome_popular, nome_cientifico, familia, observacoes, estacoes, procedimentos } = req.body;
            const especie = await this.especieService.atualizar(id, {
                nome_popular, nome_cientifico, familia, observacoes, estacoes, procedimentos
            });

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'EDITAR_ESPECIE',
                entidade: 'especie',
                entidadeId: id,
                descricao: `Espécie "${especie.nome_popular}" atualizada`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, data: especie, message: 'Espécie atualizada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao atualizar espécie');
        }
    }

    /** RF54: ?limite= (padrão 12, máximo 48) */
    public async fotosRecentes(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const limite = req.query.limite ? Math.min(parseId(req.query.limite, 'limite'), 48) : 12;
            const fotos = await this.especieService.fotosRecentes(id, limite);
            if (!fotos) {
                res.status(404).json({ success: false, message: 'Espécie não encontrada' });
                return;
            }
            res.status(200).json({ success: true, data: fotos, message: 'Fotos encontradas com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar as fotos recentes da espécie');
        }
    }

    /** RF13 */
    public async estufas(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const estufas = await this.especieService.estufas(id);
            if (!estufas) {
                res.status(404).json({ success: false, message: 'Espécie não encontrada' });
                return;
            }
            res.status(200).json({ success: true, data: estufas, message: 'Estufas encontradas com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar as estufas da espécie');
        }
    }

    /** RF22 */
    public async listarFotos(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const fotos = await this.fotoService.listar(id);
            res.status(200).json({ success: true, data: fotos, message: 'Fotos encontradas com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar fotos');
        }
    }

    /** RF22/RF43: a imagem já chega validada pelo middleware de upload (formato, tamanho e assinatura). */
    public async adicionarFoto(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const foto = await this.fotoService.adicionar(id, req.body.tipo, req.file!, req.idUsuario!);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'ADICIONAR_FOTO_ESPECIE',
                entidade: 'especie',
                entidadeId: id,
                descricao: `Foto de referência ${foto.tipo} adicionada à espécie "${foto.especie}" (${foto.nome_original ?? foto.url})`,
                ip: clientIp(req)
            });

            const { especie: _especie, ...dados } = foto;
            res.status(201).json({ success: true, data: dados, message: 'Foto adicionada com sucesso' });
        } catch (error) {
            removerUpload(req.file?.filename); // a foto não foi registrada: o arquivo não fica órfão
            responderErro(res, error, 'Erro ao adicionar foto');
        }
    }

    public async excluirFoto(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const fotoId = parseId(req.params.fotoId, 'fotoId');
            const { tipo, especie } = await this.fotoService.excluir(id, fotoId);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'EXCLUIR_FOTO_ESPECIE',
                entidade: 'especie',
                entidadeId: id,
                descricao: `Foto de referência ${tipo} excluída da espécie "${especie}"`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, message: 'Foto excluída com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao excluir foto');
        }
    }

    public async excluir(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { especie, resultado } = await this.especieService.excluir(id);
            const excluida = resultado === 'excluida';

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: excluida ? 'EXCLUIR_ESPECIE' : 'DESATIVAR_ESPECIE',
                entidade: 'especie',
                entidadeId: id,
                descricao: excluida
                    ? `Espécie "${especie.nome_popular}" excluída`
                    : `Espécie "${especie.nome_popular}" desativada (possui semeaduras registradas; histórico preservado)`,
                ip: clientIp(req)
            });

            res.status(200).json({
                success: true,
                data: { resultado },
                message: excluida
                    ? 'Espécie excluída com sucesso'
                    : 'A espécie possui semeaduras registradas e foi desativada para preservar o histórico'
            });
        } catch (error) {
            responderErro(res, error, 'Erro ao excluir espécie');
        }
    }
}
