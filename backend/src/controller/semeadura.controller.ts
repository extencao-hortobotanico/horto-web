import { Request, Response } from 'express';
import { FiltroSemeaduras, Semeadura, STATUS_SEMEADURA, StatusSemeadura } from '../interface/semeadura';
import { LogService } from '../service/log.service';
import { SemeaduraService } from '../service/semeadura.service';
import { AppError } from '../utils/app-error';
import { formatarData } from '../utils/data';
import { clientIp, parseId, responderErro } from '../utils/http';

/** "Alface (100), Couve (50)" — descrição do log. */
function descreverEspecies(semeadura: Semeadura): string {
    return semeadura.especies.map(e => `${e.nome_popular} (${e.quantidade_atual})`).join(', ');
}

/** Filtros da listagem: ?status=ativa|encerrada|todas&estufa_id=&especie_id= */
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
    return filtro;
}

export class SemeaduraController {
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
