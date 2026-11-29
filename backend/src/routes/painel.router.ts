import { Router, Request, Response } from 'express';
import { PainelController } from '../controller/painel.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = Router();
const painelController = new PainelController();
const authMiddleware = new AuthMiddleware();

// Página inicial: qualquer usuário autenticado (RF34)
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await painelController.obter(req, res);
});

export default router;
