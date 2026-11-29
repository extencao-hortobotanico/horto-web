import { Router, Request, Response } from 'express';
import { HistoricoController } from '../controller/historico.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = Router();
const historicoController = new HistoricoController();
const authMiddleware = new AuthMiddleware();

// Histórico de ações (RF70): apenas administrador, pois mostra as ações de todos os usuários
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await historicoController.listar(req, res);
});

export default router;
