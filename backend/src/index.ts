import './config/env';
import express from 'express';
import { PASTA_UPLOADS } from './middleware/upload.middleware';
import passport = require('./config/passport.config');
import authRouter from './routes/auth.router';
import usuarioRouter from './routes/usuario.router';
import estufaRouter from './routes/estufa.router';
import especieRouter from './routes/especie.router';
import itemRouter from './routes/item.router';
import semeaduraRouter from './routes/semeadura.router';
import painelRouter from './routes/painel.router';
import buscaRouter from './routes/busca.router';
import historicoRouter from './routes/historico.router';

const app = express();
const PORT = process.env.PORT || 3002;

// Atrás do Nginx: usa X-Forwarded-For para obter o IP real nos logs
app.set('trust proxy', 'loopback, uniquelocal');

// Middlewares globais
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') { res.sendStatus(200); } else { next(); }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Express 5 deixa req.body undefined quando a requisição não tem corpo
app.use((req, _res, next) => {
    req.body ??= {};
    next();
});

app.use(passport.initialize());

app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Imagens enviadas (RF22, RF23): nomes aleatórios (UUID); nosniff impede o navegador de tratá-las como outro tipo
app.use('/uploads', express.static(PASTA_UPLOADS, {
    index: false,
    maxAge: '30d',
    immutable: true,
    setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));

// Rotas da API
app.use('/api/auth',     authRouter);
app.use('/api/usuarios', usuarioRouter);
app.use('/api/estufas', estufaRouter);
app.use('/api/especies', especieRouter);
app.use('/api/itens', itemRouter);
app.use('/api/semeaduras', semeaduraRouter);
app.use('/api/painel', painelRouter);
app.use('/api/busca', buscaRouter);
app.use('/api/historico', historicoRouter);

app.get('/health', (_req, res) => {
    res.status(200).json({ success: true, message: 'API funcionando', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Endpoint não encontrado' });
});

app.use((error: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    // Erros do cliente gerados pelo Express (ex.: JSON malformado) mantêm o status 4xx
    if (error.status && error.status >= 400 && error.status < 500) {
        res.status(error.status).json({ success: false, message: 'Requisição inválida' });
        return;
    }
    console.error('Erro interno:', error);
    res.status(500).json({ success: false, message: 'Erro interno do servidor' });
});

app.listen(PORT, () => {
    console.log(`Servidor na porta ${PORT}`);
});

export default app;
