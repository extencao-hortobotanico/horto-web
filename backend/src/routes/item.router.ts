import { Router, Request, Response } from 'express';
import { ItemController } from '../controller/item.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = Router();
const itemController = new ItemController();
const authMiddleware = new AuthMiddleware();

// Leitura: qualquer usuário autenticado (RF34)
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await itemController.listar(req, res);
});

router.get('/:id', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await itemController.buscar(req, res);
});

router.get('/:id/movimentacoes', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await itemController.historico(req, res);
});

// Cadastro, edição, movimentações e exclusão: apenas administrador (RF33)
router.post('/:id/movimentacoes', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await itemController.movimentar(req, res);
});

router.post('/', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await itemController.criar(req, res);
});

router.put('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await itemController.atualizar(req, res);
});

router.delete('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await itemController.excluir(req, res);
});

export default router;
