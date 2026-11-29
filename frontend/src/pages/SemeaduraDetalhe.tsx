import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Spinner, Table } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrash } from '@fortawesome/free-solid-svg-icons';
import AdminOnly from '../components/AdminOnly';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { semeaduraService } from '../services/semeaduraService';
import { Semeadura, STATUS_SEMEADURA_LABEL } from '../types';
import { formatarData, formatarInteiro } from '../utils/formatadores';

/** Detalhe da semeadura: espécies, quantidades e situação. Visível a todos. */
const SemeaduraDetalhe: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const toast = useToast();
    const [semeadura, setSemeadura] = useState<Semeadura | null>(null);
    const [error, setError] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [confirmarExclusao, setConfirmarExclusao] = useState(false);
    const [excluindo, setExcluindo] = useState(false);

    const carregar = useCallback(async () => {
        setError('');
        try {
            const response = await semeaduraService.buscar(Number(id));
            setSemeadura(response.data.data!);
        } catch (err) {
            setError(mensagemErro(err, 'Erro ao carregar semeadura'));
        } finally {
            setCarregando(false);
        }
    }, [id]);

    useEffect(() => {
        setCarregando(true);
        carregar();
    }, [carregar]);

    const excluir = async () => {
        setExcluindo(true);
        try {
            const response = await semeaduraService.excluir(Number(id));
            toast.sucesso(response.data.message);
            navigate('/semeaduras');
        } catch (err) {
            toast.erro(mensagemErro(err, 'Erro ao excluir semeadura'));
            setConfirmarExclusao(false);
        } finally {
            setExcluindo(false);
        }
    };

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (error || !semeadura) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Semeadura</h1></div>
                <Alert variant="danger">{error || 'Semeadura não encontrada'}</Alert>
                <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar para semeaduras</Link>
            </div>
        );
    }

    const ativa = semeadura.status === 'ativa';

    return (
        <div className="detalhe-page">
            <div className="page-header">
                <div>
                    <h1>Semeadura de {formatarData(semeadura.data)}</h1>
                    <p className="page-subtitle">
                        Estufa {semeadura.estufa.identificacao}{' · '}
                        <Badge bg={ativa ? 'success' : 'secondary'}>{STATUS_SEMEADURA_LABEL[semeadura.status]}</Badge>
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar</Link>
                    <AdminOnly>
                        <Button variant="outline-danger" onClick={() => setConfirmarExclusao(true)}>
                            <FontAwesomeIcon icon={faTrash} className="me-2" />
                            Excluir
                        </Button>
                    </AdminOnly>
                </div>
            </div>

            {!ativa && (
                <Alert variant="secondary">
                    Encerrada em {formatarData(semeadura.encerrada_em)}.
                    {semeadura.motivo_encerramento && <> Motivo: <span className="texto-longo">{semeadura.motivo_encerramento}</span></>}
                </Alert>
            )}

            <Card className="mb-3">
                <Card.Body>
                    <h2 className="mb-3">Espécies</h2>
                    <div className="table-responsive">
                        <Table className="mb-0">
                            <thead>
                                <tr>
                                    <th>Espécie</th>
                                    <th className="text-end">Semeadas</th>
                                    <th className="text-end">Atuais</th>
                                </tr>
                            </thead>
                            <tbody>
                                {semeadura.especies.map(e => (
                                    <tr key={e.id}>
                                        <td>
                                            <Link to={`/especies/${e.especie_id}`}>{e.nome_popular}</Link>
                                            {e.nome_cientifico && <div className="nome-cientifico small">{e.nome_cientifico}</div>}
                                        </td>
                                        <td className="text-end">{formatarInteiro(e.quantidade_inicial)}</td>
                                        <td className="text-end fw-medium">{formatarInteiro(e.quantidade_atual)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            {semeadura.especies.length > 1 && (
                                <tfoot>
                                    <tr className="table-total">
                                        <td>Total</td>
                                        <td className="text-end">
                                            {formatarInteiro(semeadura.especies.reduce((s, e) => s + e.quantidade_inicial, 0))}
                                        </td>
                                        <td className="text-end">{formatarInteiro(semeadura.total_atual)}</td>
                                    </tr>
                                </tfoot>
                            )}
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <ConfirmModal
                show={confirmarExclusao}
                titulo="Excluir semeadura"
                mensagem={
                    <>
                        Excluir a semeadura de <strong>{formatarData(semeadura.data)}</strong> da estufa{' '}
                        <strong>{semeadura.estufa.identificacao}</strong>? Use só para registros feitos por engano:
                        semeaduras com histórico não podem ser excluídas.
                    </>
                }
                textoConfirmar="Excluir"
                variante="danger"
                carregando={excluindo}
                onConfirmar={excluir}
                onCancelar={() => setConfirmarExclusao(false)}
            />
        </div>
    );
};

export default SemeaduraDetalhe;
