import { Request, Response } from 'express';
import { Item } from '../interface/item';
import { formatarQuantidade, ItemService, nomeUnidade } from '../service/item.service';
import { LogService } from '../service/log.service';
import { clientIp, parseId, responderErro } from '../utils/http';

/** "12,5 kg" (descrição do log). */
function quantidade(item: Item): string {
    return `${formatarQuantidade(item.saldo)} ${nomeUnidade(item)}`;
}

export class ItemController {
    private itemService: ItemService;
    private logService: LogService;

    constructor() {
        this.itemService = new ItemService();
        this.logService = new LogService();
    }

    /** RF30: ?busca=&categoria=&localizacao= */
    public async listar(req: Request, res: Response): Promise<void> {
        try {
            const itens = await this.itemService.listar(this.itemService.validarFiltro(req.query));
            res.status(200).json({ success: true, data: itens, message: 'Itens encontrados com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar itens');
        }
    }

    public async buscar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const item = await this.itemService.buscarPorId(id);

            if (!item) {
                res.status(404).json({ success: false, message: 'Item não encontrado' });
                return;
            }

            res.status(200).json({ success: true, data: item, message: 'Item encontrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar item');
        }
    }

    public async criar(req: Request, res: Response): Promise<void> {
        try {
            const { nome, categoria, unidade, unidade_outra, localizacao, quantidade_inicial } = req.body;
            const item = await this.itemService.criar(
                { nome, categoria, unidade, unidade_outra, localizacao, quantidade_inicial },
                req.idUsuario!
            );

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'CRIAR_ITEM',
                entidade: 'item',
                entidadeId: item.id,
                descricao: `Item "${item.nome}" criado (${item.categoria}, ${item.localizacao}; saldo inicial ${quantidade(item)})`,
                ip: clientIp(req)
            });

            res.status(201).json({ success: true, data: item, message: 'Item cadastrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao cadastrar item');
        }
    }

    public async atualizar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { nome, categoria, unidade, unidade_outra } = req.body;
            const item = await this.itemService.atualizar(id, { nome, categoria, unidade, unidade_outra });

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'EDITAR_ITEM',
                entidade: 'item',
                entidadeId: id,
                descricao: `Item "${item.nome}" atualizado (${item.categoria}, unidade ${nomeUnidade(item)})`,
                ip: clientIp(req)
            });

            res.status(200).json({ success: true, data: item, message: 'Item atualizado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao atualizar item');
        }
    }

    /** RF31 */
    public async historico(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const movimentacoes = await this.itemService.historico(id);
            if (!movimentacoes) {
                res.status(404).json({ success: false, message: 'Item não encontrado' });
                return;
            }
            res.status(200).json({ success: true, data: movimentacoes, message: 'Histórico encontrado com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao buscar histórico do item');
        }
    }

    /** RF28 */
    public async movimentar(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { tipo, sentido, quantidade: qtd, local_destino, data, motivo } = req.body;
            const { item, movimentacao } = await this.itemService.registrarMovimentacao(
                id, { tipo, sentido, quantidade: qtd, local_destino, data, motivo }, req.idUsuario!
            );
            const unidade = nomeUnidade(item);
            const descricao = movimentacao.tipo === 'transferencia'
                ? `transferido para ${item.localizacao} (${quantidade(item)})`
                : `${movimentacao.tipo} de ${formatarQuantidade(movimentacao.quantidade)} ${unidade} ` +
                  `(saldo ${formatarQuantidade(movimentacao.saldoAnterior)} → ${quantidade(item)})`;

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: 'MOVIMENTAR_ITEM',
                entidade: 'item',
                entidadeId: id,
                descricao: `Item "${item.nome}": ${descricao}; motivo: ${String(motivo).trim()}`,
                ip: clientIp(req)
            });

            res.status(201).json({ success: true, data: item, message: 'Movimentação registrada com sucesso' });
        } catch (error) {
            responderErro(res, error, 'Erro ao registrar movimentação');
        }
    }

    public async excluir(req: Request, res: Response): Promise<void> {
        try {
            const id = parseId(req.params.id);
            const { item, resultado } = await this.itemService.excluir(id);
            const excluido = resultado === 'excluida';

            await this.logService.registrar({
                idUsuario: req.idUsuario!,
                acao: excluido ? 'EXCLUIR_ITEM' : 'DESATIVAR_ITEM',
                entidade: 'item',
                entidadeId: id,
                descricao: excluido
                    ? `Item "${item.nome}" excluído`
                    : `Item "${item.nome}" desativado (possui movimentações; histórico preservado, saldo ${quantidade(item)})`,
                ip: clientIp(req)
            });

            res.status(200).json({
                success: true,
                data: { resultado },
                message: excluido
                    ? 'Item excluído com sucesso'
                    : 'O item possui movimentações registradas e foi desativado para preservar o histórico'
            });
        } catch (error) {
            responderErro(res, error, 'Erro ao excluir item');
        }
    }
}
