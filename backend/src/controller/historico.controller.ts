import { Request, Response } from 'express';
import { HistoricoService } from '../service/historico.service';
import { responderErro } from '../utils/http';

export class HistoricoController {
    private historicoService = new HistoricoService();

    /** RF70 a RF72: ?usuario_id=&entidade=&entidade_id=&de=&ate=&incluir_login=true&pagina= */
    public async listar(req: Request, res: Response): Promise<void> {
        try {
            const filtro = this.historicoService.validarFiltro(req.query);
            const pagina = await this.historicoService.listar(filtro);
            res.status(200).json({ success: true, data: pagina, message: 'Histórico encontrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar o histórico de ações');
        }
    }
}
