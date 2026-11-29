import { Router, Request, Response } from 'express';
import { EspecieController } from '../controller/especie.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';
import { uploadImagem } from '../middleware/upload.middleware';

const router = Router();
const especieController = new EspecieController();
const authMiddleware = new AuthMiddleware();

// Leitura: qualquer usuário autenticado (RF34)
router.get('/', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await especieController.listar(req, res);
});

router.get('/:id', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await especieController.buscar(req, res);
});

router.get('/:id/fotos-recentes', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await especieController.fotosRecentes(req, res);
});

router.get('/:id/estufas', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await especieController.estufas(req, res);
});

router.get('/:id/fotos', authMiddleware.authenticate, authMiddleware.authorizeAll, async (req: Request, res: Response) => {
    await especieController.listarFotos(req, res);
});

// Cadastro, edição e exclusão: apenas administrador (RF33)
// RF22/RF43: autenticação e permissão antes de receber o arquivo
router.post('/:id/fotos', authMiddleware.authenticate, authMiddleware.authorizeAdmin, uploadImagem('foto'), async (req: Request, res: Response) => {
    await especieController.adicionarFoto(req, res);
});

router.delete('/:id/fotos/:fotoId', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await especieController.excluirFoto(req, res);
});

router.post('/', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await especieController.criar(req, res);
});

router.put('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await especieController.atualizar(req, res);
});

router.delete('/:id', authMiddleware.authenticate, authMiddleware.authorizeAdmin, async (req: Request, res: Response) => {
    await especieController.excluir(req, res);
});

export default router;
