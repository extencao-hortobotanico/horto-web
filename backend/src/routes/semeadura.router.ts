import { Router, Request, Response } from 'express';
import { SemeaduraController } from '../controller/semeadura.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = Router();
const semeaduraController = new SemeaduraController();
const authMiddleware = new AuthMiddleware();

// Leitura: qualquer usuário autenticado (RF34)
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await semeaduraController.listar(req, res);
});

router.get('/:id', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await semeaduraController.buscar(req, res);
});

// Cadastro e exclusão: apenas administrador (RF33)
router.post('/', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.criar(req, res);
});

router.delete('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.excluir(req, res);
});

export default router;
