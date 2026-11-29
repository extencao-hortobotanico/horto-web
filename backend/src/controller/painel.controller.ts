import { Request, Response } from 'express';
import { PainelService } from '../service/painel.service';
import { responderErro } from '../utils/http';

export class PainelController {
    private painelService = new PainelService();

    /** RF59 a RF63 */
    public async obter(_req: Request, res: Response): Promise<void> {
        try {
            const painel = await this.painelService.obter();
            res.status(200).json({ success: true, data: painel, message: 'Painel carregado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao carregar o painel');
        }
    }
}
