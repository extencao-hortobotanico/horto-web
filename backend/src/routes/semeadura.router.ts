import { Router, Request, Response } from 'express';
import { SemeaduraController } from '../controller/semeadura.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';
import { uploadImagem } from '../middleware/upload.middleware';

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

router.get('/:id/historico', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await semeaduraController.historico(req, res);
});

router.get('/:id/condicoes', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await semeaduraController.condicoes(req, res);
});

// Cadastro, ajustes, mudança de estufa, encerramento e exclusão: apenas administrador (RF33)
router.post('/', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.criar(req, res);
});

router.post('/:id/ajustes', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.ajustar(req, res);
});

router.post('/:id/mudar-estufa', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.mudarEstufa(req, res);
});

router.post('/:id/encerrar', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.encerrar(req, res);
});

// RF21/RF23: foto opcional; autenticação e permissão antes de receber o arquivo
router.post('/:id/condicoes', authMiddleware.authenticate, authMiddleware.authorizeAdmin, uploadImagem('foto', false), async (req: Request, res: Response) => {
    await semeaduraController.registrarCondicao(req, res);
});

router.delete('/:id/condicoes/:condicaoId', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.excluirCondicao(req, res);
});

router.delete('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await semeaduraController.excluir(req, res);
});

export default router;
