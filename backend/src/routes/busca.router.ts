import { Router, Request, Response } from 'express';
import { BuscaController } from '../controller/busca.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = Router();
const buscaController = new BuscaController();
const authMiddleware = new AuthMiddleware();

// Busca global (RF67): qualquer usuário autenticado (RF34)
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await buscaController.buscar(req, res);
});

export default router;
