import { Request, Response } from 'express';
import { BuscaService } from '../service/busca.service';
import { responderErro } from '../utils/http';

export class BuscaController {
    private buscaService = new BuscaService();

    /** RF67 a RF69: ?q= */
    public async buscar(req: Request, res: Response): Promise<void> {
        try {
            const termo = this.buscaService.validarTermo(req.query.q);
            const resultado = await this.buscaService.buscar(termo);
            res.status(200).json({ success: true, data: resultado, message: 'Busca concluída' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar');
        }
    }
}
