import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { mensagemErro } from '../services/api';
import { FiltroHistorico, historicoService } from '../services/historicoService';
import { usuarioService } from '../services/usuarioService';
import { ENTIDADE_LOG_LABEL, EntidadeLog, PaginaHistorico, Usuario } from '../types';
import { hoje } from '../utils/data';
import { formatarDataHora, nomeAcao, rotaRegistro } from '../utils/historico';

const ENTIDADES = Object.keys(ENTIDADE_LOG_LABEL) as EntidadeLog[];

/**
 * RF70/RF71: histórico de ações de todos os usuários (somente administrador), do mais recente ao
 * mais antigo, com filtros por usuário, módulo e período. Somente leitura.
 */
const Historico: React.FC = () => {
    // Filtros na URL: o "voltar" do navegador e os links das páginas de detalhe mantêm a seleção
    const [params, setParams] = useSearchParams();
    const usuarioId = params.get('usuario_id') ?? '';
    const entidade = (params.get('entidade') ?? '') as EntidadeLog | '';
    const entidadeId = params.get('entidade_id') ?? '';
    const de = params.get('de') ?? '';
    const ate = params.get('ate') ?? '';
    const incluirLogin = params.get('incluir_login') === 'true';
    const pagina = Math.max(1, parseInt(params.get('pagina') ?? '1', 10) || 1);

    const [dados, setDados] = useState<PaginaHistorico | null>(null);
    const [usuarios, setUsuarios] = useState<Usuario[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /** Troca um filtro e volta para a primeira página. */
    const alterar = (nome: string, valor: string) =>
        setParams(atual => {
            const novo = new URLSearchParams(atual);
            if (valor) novo.set(nome, valor); else novo.delete(nome);
            if (nome !== 'pagina') novo.delete('pagina');
            if (nome === 'entidade') novo.delete('entidade_id'); // o registro pertence ao módulo
            return novo;
        });

    useEffect(() => {
        usuarioService.listar()
            .then(res => setUsuarios(res.data.data ?? []))
            .catch(() => setUsuarios([])); // o filtro por usuário é opcional
    }, []);

    const carregar = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const filtro: FiltroHistorico = { pagina };
            if (usuarioId) filtro.usuario_id = Number(usuarioId);
            if (entidade) filtro.entidade = entidade;
            if (entidade && entidadeId) filtro.entidade_id = Number(entidadeId);
            if (de) filtro.de = de;
            if (ate) filtro.ate = ate;
            if (incluirLogin) filtro.incluir_login = true;
            const response = await historicoService.listar(filtro);
            setDados(response.data.data!);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao buscar o histórico de ações'));
        } finally {
            setLoading(false);
        }
    }, [usuarioId, entidade, entidadeId, de, ate, incluirLogin, pagina]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const paginas = dados ? Math.max(1, Math.ceil(dados.total / dados.por_pagina)) : 1;
    const filtrando = !!(usuarioId || entidade || de || ate || incluirLogin);

    return (
        <>
            <div className="page-header">
                <div>
                    <h1>Histórico de ações</h1>
                    <p className="page-subtitle">Quem fez cada alteração no sistema, e quando.</p>
                </div>
                {filtrando && (
                    <Button variant="outline-secondary" onClick={() => setParams({})}>Limpar filtros</Button>
                )}
            </div>

            <Row className="g-2 mb-3">
                <Col xs={12} md={3}>
                    <Form.Select aria-label="Filtrar por usuário" value={usuarioId} onChange={e => alterar('usuario_id', e.target.value)}>
                        <option value="">Todos os usuários</option>
                        {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}{u.ativo ? '' : ' (desativado)'}</option>)}
                    </Form.Select>
                </Col>
                <Col xs={12} md={3}>
                    <Form.Select aria-label="Filtrar por módulo" value={entidade} onChange={e => alterar('entidade', e.target.value)}>
                        <option value="">Todos os módulos</option>
                        {ENTIDADES.map(e => <option key={e} value={e}>{ENTIDADE_LOG_LABEL[e]}</option>)}
                    </Form.Select>
                </Col>
                <Col xs={6} md={2}>
                    <Form.Control type="date" aria-label="De" title="De" value={de} max={ate || hoje()}
                                  onChange={e => alterar('de', e.target.value)} />
                </Col>
                <Col xs={6} md={2}>
                    <Form.Control type="date" aria-label="Até" title="Até" value={ate} min={de || undefined} max={hoje()}
                                  onChange={e => alterar('ate', e.target.value)} />
                </Col>
                <Col xs={12} md={2} className="d-flex align-items-center">
                    <Form.Check id="incluir_login" label="Incluir logins" checked={incluirLogin}
                                onChange={e => alterar('incluir_login', e.target.checked ? 'true' : '')} />
                </Col>
            </Row>

            {entidade && entidadeId && (
                <Alert variant="info" className="py-2">
                    Mostrando só o registro #{entidadeId} de {ENTIDADE_LOG_LABEL[entidade].toLowerCase()}.{' '}
                    <Button variant="link" className="p-0 align-baseline" onClick={() => alterar('entidade_id', '')}>
                        Ver todo o módulo
                    </Button>
                </Alert>
            )}

            {error && <Alert variant="danger">{error}</Alert>}

            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" /></div>
            ) : dados && (
                <>
                    <div className="table-card">
                        <Table hover responsive className="mb-0 tabela-cartoes">
                            <thead>
                                <tr>
                                    <th>Data e hora</th>
                                    <th>Usuário</th>
                                    <th>Ação</th>
                                    <th>Descrição</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dados.itens.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="text-center text-muted py-4">
                                            Nenhuma ação encontrada{filtrando ? ' com estes filtros' : ''}.
                                        </td>
                                    </tr>
                                )}
                                {dados.itens.map(r => {
                                    const rota = rotaRegistro(r);
                                    return (
                                        <tr key={r.id}>
                                            <td className="text-nowrap cartao-titulo">{formatarDataHora(r.data_hora)}</td>
                                            <td data-label="Usuário">{r.usuario?.nome ?? '—'}</td>
                                            <td data-label="Ação" className="text-nowrap">
                                                {rota ? <Link to={rota}>{nomeAcao(r.acao)}</Link> : nomeAcao(r.acao)}
                                            </td>
                                            <td data-label="Descrição" className="texto-longo">{r.descricao ?? '—'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                    </div>

                    {dados.total > 0 && (
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
                            <span className="text-muted small">
                                {dados.total.toLocaleString('pt-BR')} ação(ões) · página {pagina} de {paginas}
                            </span>
                            <div className="d-flex gap-2">
                                <Button variant="outline-secondary" disabled={pagina <= 1}
                                        onClick={() => alterar('pagina', String(pagina - 1))}>
                                    Anterior
                                </Button>
                                <Button variant="outline-secondary" disabled={pagina >= paginas}
                                        onClick={() => alterar('pagina', String(pagina + 1))}>
                                    Próxima
                                </Button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </>
    );
};

export default Historico;
