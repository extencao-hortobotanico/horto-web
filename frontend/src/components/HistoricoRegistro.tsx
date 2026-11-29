import React, { useEffect, useState } from 'react';
import { Alert, Button, Modal, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClockRotateLeft } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from './AdminOnly';
import { mensagemErro } from '../services/api';
import { historicoService } from '../services/historicoService';
import { EntidadeLog, PaginaHistorico } from '../types';
import { formatarDataHora, nomeAcao } from '../utils/historico';

interface Props {
    entidade: EntidadeLog;
    entidadeId: number;
}

/**
 * RF72: botão "Histórico" (só administrador) que mostra as ações registradas para este registro,
 * com link para o histórico completo já filtrado.
 */
const HistoricoRegistro: React.FC<Props> = ({ entidade, entidadeId }) => {
    const [aberto, setAberto] = useState(false);
    const [dados, setDados] = useState<PaginaHistorico | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!aberto) return;
        setDados(null);
        setError('');
        historicoService.listar({ entidade, entidade_id: entidadeId })
            .then(res => setDados(res.data.data!))
            .catch(err => setError(mensagemErro(err, 'Erro ao buscar o histórico')));
    }, [aberto, entidade, entidadeId]);

    return (
        <AdminOnly>
            <Button variant="outline-secondary" onClick={() => setAberto(true)}>
                <FontAwesomeIcon icon={faClockRotateLeft} className="me-2" />
                Histórico
            </Button>

            <Modal show={aberto} onHide={() => setAberto(false)} centered scrollable fullscreen="sm-down">
                <Modal.Header closeButton><Modal.Title>Histórico de ações</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    {!dados && !error && <div className="text-center py-3"><Spinner animation="border" size="sm" /></div>}
                    {dados && dados.itens.length === 0 && <p className="text-muted mb-0">Nenhuma ação registrada.</p>}
                    {dados && dados.itens.length > 0 && (
                        <ol className="historico-registro">
                            {dados.itens.map(r => (
                                <li key={r.id}>
                                    <div className="small text-muted">
                                        {formatarDataHora(r.data_hora)} · {r.usuario?.nome ?? '—'}
                                    </div>
                                    <div className="fw-medium">{nomeAcao(r.acao)}</div>
                                    {r.descricao && <div className="small texto-longo">{r.descricao}</div>}
                                </li>
                            ))}
                        </ol>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    {dados && dados.total > dados.itens.length && (
                        <span className="small text-muted me-auto">Mostrando as {dados.itens.length} mais recentes de {dados.total}.</span>
                    )}
                    <Link to={`/historico?entidade=${entidade}&entidade_id=${entidadeId}`} className="btn btn-outline-secondary">
                        Abrir no histórico completo
                    </Link>
                    <Button onClick={() => setAberto(false)}>Fechar</Button>
                </Modal.Footer>
            </Modal>
        </AdminOnly>
    );
};

export default HistoricoRegistro;
