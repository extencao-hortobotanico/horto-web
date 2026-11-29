import { Request, Response } from 'express';
import {
    ClassificacaoCondicao, CLASSIFICACOES_CONDICAO, FiltroSemeaduras, Semeadura, STATUS_SEMEADURA, StatusSemeadura
} from '../interface/semeadura';
import { removerUpload } from '../middleware/upload.middleware';
import { CondicaoService } from '../service/condicao.service';
import { LogService } from '../service/log.service';
import { SemeaduraService } from '../service/semeadura.service';
import { AppError } from '../utils/app-error';
import { formatarData } from '../utils/data';
import { clientIp, parseId, responderErro } from '../utils/http';

/** "Alface (100), Couve (50)" — descrição do log. */
function descreverEspecies(semeadura: Semeadura): string {
    return semeadura.especies.map(e => `${e.nome_popular} (${e.quantidade_atual})`).join(', ');
}

/** Filtros da listagem: ?status=ativa|encerrada|todas&estufa_id=&especie_id=&condicao=boa|ruim|sem_registro */
function lerFiltro(query: Request['query']): FiltroSemeaduras {
    const filtro: FiltroSemeaduras = {};
    if (query.status !== undefined) {
        const status = String(query.status);
        if (status !== 'todas' && !STATUS_SEMEADURA.includes(status as StatusSemeadura)) {
            throw new AppError('Filtro de status inválido (use ativa, encerrada ou todas)');
        }
        filtro.status = status as FiltroSemeaduras['status'];
    }
    if (query.estufa_id) filtro.estufaId = parseId(query.estufa_id, 'estufa_id');
    if (query.especie_id) filtro.especieId = parseId(query.especie_id, 'especie_id');
    // RF60: ?sem_acompanhamento=15 (dias sem registro de condição)
    if (query.sem_acompanhamento) filtro.semAcompanhamentoDias = Math.min(parseId(query.sem_acompanhamento, 'sem_acompanhamento'), 3650);
    if (query.condicao !== undefined) {
        const condicao = String(query.condicao);
        if (condicao !== 'sem_registro' && !CLASSIFICACOES_CONDICAO.includes(condicao as ClassificacaoCondicao)) {
            throw new AppError('Filtro de condição inválido (use boa, ruim ou sem_registro)');
        }
        filtro.condicao = condicao as FiltroSemeaduras['condicao'];
    }
    return filtro;
}

export class SemeaduraController {
    private condicaoService = new CondicaoService();
    private semeaduraService: SemeaduraService;
    private logService: LogService;

    constructor() {
        this.semeaduraService = new SemeaduraService();
        this.logService = new LogService();
    }

    public async listar(req: Request, res: Response): Promise<void> {
        try {
            const semeaduras = await this.semeaduraService.listar(lerFiltro(req.query));
            res.status(200).json({ success: true, data: semeaduras, message: 'Semeaduras encontradas com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar semeaduras');
        }
    }

    public async buscar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const semeadura = await this.semeaduraService.buscarPorId(id);

            if (!semeadura) {
                res.status(404).json({ success: false, message: 'Semeadura não encontrada' });
                return;
            }

            res.status(200).json({ success: true, data: semeadura, message: 'Semeadura encontrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar semeadura');
        }
    }

    /** RF16/RF17: os avisos de período não bloqueiam o cadastro; vão junto na resposta. */
    public async criar(req: Request, res: Response): Promise<void> {
        try {
            const { data, estufa_id, especies } = req.body;
            const { semeadura, avisos } = await this.semeaduraService.criar({ data, estufa_id, especies }, req.idUsuario!);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'CRIAR_SEMEADURA',
                entidade: 'semeadura',
                entidadeId: semeadura.id,
                descricao: `Semeadura de ${formatarData(semeadura.data)} cadastrada na estufa ` +
                    `"${semeadura.estufa.identificacao}": ${descreverEspecies(semeadura)}` +
                    (avisos.length ? ` (${avisos.length} espécie(s) fora do período de cultivo)` : ''),
                ip: clientIp(req)
            });

            res.status(201).json({ success: true, data: semeadura, avisos, message: 'Semeadura cadastrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao cadastrar semeadura');
        }
    }

    public async historico(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const eventos = await this.semeaduraService.historico(id);
            if (!eventos) {
                res.status(404).json({ success: false, message: 'Semeadura não encontrada' });
                return;
            }
            res.status(200).json({ success: true, data: eventos, message: 'Histórico encontrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar histórico da semeadura');
        }
    }

    /** RF18 */
    public async ajustar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { semeadura_especie_id, sentido, quantidade, motivo, observacao, data } = req.body;
            const r = await this.semeaduraService.ajustarQuantidade(
                id, { semeadura_especie_id, sentido, quantidade, motivo, observacao, data }, req.idUsuario!
            );

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'AJUSTAR_QUANTIDADE_SEMEADURA',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Ajuste de ${r.delta > 0 ? '+' : ''}${r.delta} em ${r.especie} (${r.anterior} → ${r.atual}), ` +
                    `motivo: ${motivo}, data ${formatarData(String(data))}`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, data: r.semeadura, message: 'Quantidade ajustada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao ajustar quantidade');
        }
    }

    /** RF19 */
    public async mudarEstufa(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { estufa_destino_id, data } = req.body;
            const { semeadura, origem } = await this.semeaduraService.mudarEstufa(id, { estufa_destino_id, data }, req.idUsuario!);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'MOVER_SEMEADURA',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Semeadura de ${formatarData(semeadura.data)} movida da estufa "${origem}" para ` +
                    `"${semeadura.estufa.identificacao}" em ${formatarData(String(data))}`,
                ip: clientIp(req)
            });

            res.status(200).json({
                success: true, data: semeadura, message: `Semeadura movida para a estufa ${semeadura.estufa.identificacao}`
            });
        } catch (error) {
            responderErro(res, error, 'Erro ao mudar a semeadura de estufa');
        }
    }

    /** RF20 */
    public async encerrar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { data, motivo } = req.body;
            const semeadura = await this.semeaduraService.encerrar(id, { data, motivo }, req.idUsuario!);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'ENCERRAR_SEMEADURA',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Semeadura de ${formatarData(semeadura.data)} (estufa "${semeadura.estufa.identificacao}") ` +
                    `encerrada em ${formatarData(semeadura.encerrada_em!)}: ${semeadura.motivo_encerramento}`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, data: semeadura, message: 'Semeadura encerrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao encerrar semeadura');
        }
    }

    /** RF24 */
    public async condicoes(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const condicoes = await this.condicaoService.historico(id);
            if (!condicoes) {
                res.status(404).json({ success: false, message: 'Semeadura não encontrada' });
                return;
            }
            res.status(200).json({ success: true, data: condicoes, message: 'Histórico de condição encontrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar histórico de condição');
        }
    }

    /** RF21/RF23: multipart com classificacao, data, observacao e a foto opcional no campo "foto". */
    public async registrarCondicao(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { classificacao, data, observacao } = req.body;
            const condicao = await this.condicaoService.registrar(
                id, { classificacao, data, observacao }, req.file?.filename ?? null, req.idUsuario!
            );

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'REGISTRAR_CONDICAO',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Condição ${condicao.classificacao} registrada em ${formatarData(condicao.data)}` +
                    (condicao.foto_url ? ', com foto' : ''),
                ip: clientIp(req)
            });

            res.status(201).json({ success: true, data: condicao, message: 'Condição registrada com sucesso' });
        } catch (error) {
            removerUpload(req.file?.filename); // o registro não foi gravado: a foto não fica órfã
            responderErro(res, error, 'Erro ao registrar condição');
        }
    }

    public async excluirCondicao(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const condicaoId = parseId(req.params.condicaoId, 'condicaoId');
            const { classificacao, data } = await this.condicaoService.excluir(id, condicaoId);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'EXCLUIR_CONDICAO',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Registro de condição ${classificacao} de ${formatarData(data)} excluído`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, message: 'Registro de condição excluído com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao excluir registro de condição');
        }
    }

    public async excluir(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const semeadura = await this.semeaduraService.excluir(id);

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'EXCLUIR_SEMEADURA',
                entidade: 'semeadura',
                entidadeId: id,
                descricao: `Semeadura de ${formatarData(semeadura.data)} excluída da estufa ` +
                    `"${semeadura.estufa.identificacao}": ${descreverEspecies(semeadura)}`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, message: 'Semeadura excluída com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao excluir semeadura');
        }
    }
}
