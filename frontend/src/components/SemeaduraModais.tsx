import React, { useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Modal, Row } from 'react-bootstrap';
import CampoDecimal from './CampoDecimal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { estufaService } from '../services/estufaService';
import { semeaduraService } from '../services/semeaduraService';
import { Estufa, MOTIVO_AJUSTE_LABEL, MOTIVOS_AJUSTE, MOTIVOS_SO_REDUCAO, MotivoAjuste, Semeadura } from '../types';
import { hoje } from '../utils/data';
import { textoParaDecimal } from '../utils/decimal';
import { formatarData, formatarInteiro } from '../utils/formatadores';

const QUANTIDADE_MAX = 1000000; // mesmo limite da API
const TEXTO_MAX = 1000;

interface ModalProps {
    show: boolean;
    semeadura: Semeadura;
    onFechar: () => void;
    /** Recebe a semeadura atualizada pela API. */
    onConcluido: (semeadura: Semeadura) => void;
}

/** Estado de envio comum às três janelas: erro exibido e botão desabilitado durante a requisição. */
function useEnvio(onFechar: () => void) {
    const toast = useToast();
    const [error, setError] = useState('');
    const [salvando, setSalvando] = useState(false);

    const enviar = async (acao: () => Promise<{ data: { message: string; data?: Semeadura } }>,
                          onConcluido: (s: Semeadura) => void, padrao: string) => {
        setError('');
        setSalvando(true);
        try {
            const response = await acao();
            toast.sucesso(response.data.message);
            onConcluido(response.data.data!);
            onFechar();
        } catch (err) {
            const mensagem = mensagemErro(err, padrao);
            setError(mensagem);
            toast.erro(mensagem);
        } finally {
            setSalvando(false);
        }
    };
    return { error, setError, salvando, enviar };
}

/** RF18: aumentar ou reduzir a quantidade de uma espécie, com motivo. */
export const AjusteModal: React.FC<ModalProps> = ({ show, semeadura, onFechar, onConcluido }) => {
    const [linhaId, setLinhaId] = useState('');
    const [sentido, setSentido] = useState<'aumento' | 'reducao'>('reducao');
    const [quantidade, setQuantidade] = useState('');
    const [motivo, setMotivo] = useState<MotivoAjuste | ''>('');
    const [observacao, setObservacao] = useState('');
    const [data, setData] = useState(hoje());
    const { error, setError, salvando, enviar } = useEnvio(onFechar);

    useEffect(() => {
        if (!show) return;
        setLinhaId(semeadura.especies.length === 1 ? String(semeadura.especies[0].id) : '');
        setSentido('reducao');
        setQuantidade('');
        setMotivo('');
        setObservacao('');
        setData(hoje());
        setError('');
    }, [show, semeadura, setError]);

    const linha = semeadura.especies.find(e => String(e.id) === linhaId);
    const soReducao = !!motivo && MOTIVOS_SO_REDUCAO.includes(motivo);
    const valor = textoParaDecimal(quantidade);
    const novaQuantidade = linha && valor > 0 ? linha.quantidade_atual + (sentido === 'reducao' ? -valor : valor) : null;

    const alterarMotivo = (m: MotivoAjuste | '') => {
        setMotivo(m);
        if (m && MOTIVOS_SO_REDUCAO.includes(m)) setSentido('reducao');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!linha) return setError('Selecione a espécie');
        if (!(valor > 0) || valor > QUANTIDADE_MAX) return setError('Informe a quantidade do ajuste');
        if (!motivo) return setError('Selecione o motivo do ajuste');
        if (motivo === 'outro' && !observacao.trim()) return setError('Descreva o motivo na observação');
        if (novaQuantidade !== null && novaQuantidade < 0) {
            return setError(`A redução é maior que a quantidade atual (${formatarInteiro(linha.quantidade_atual)})`);
        }
        enviar(() => semeaduraService.ajustar(semeadura.id, {
            semeadura_especie_id: linha.id, sentido, quantidade: valor, motivo,
            observacao: observacao.trim() || null, data,
        }), onConcluido, 'Erro ao ajustar quantidade');
    };

    return (
        <Modal show={show} onHide={onFechar} centered fullscreen="sm-down">
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton><Modal.Title>Ajustar quantidade</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <Form.Group className="mb-3" controlId="ajuste_especie">
                        <Form.Label>Espécie *</Form.Label>
                        <Form.Select value={linhaId} onChange={e => setLinhaId(e.target.value)} required>
                            <option value="">Selecione...</option>
                            {semeadura.especies.map(e => (
                                <option key={e.id} value={e.id}>
                                    {e.nome_popular} (atual: {formatarInteiro(e.quantidade_atual)})
                                </option>
                            ))}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="ajuste_motivo">
                        <Form.Label>Motivo *</Form.Label>
                        <Form.Select value={motivo} onChange={e => alterarMotivo(e.target.value as MotivoAjuste | '')} required>
                            <option value="">Selecione...</option>
                            {MOTIVOS_AJUSTE.map(m => <option key={m} value={m}>{MOTIVO_AJUSTE_LABEL[m]}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Row>
                        <Col sm={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>Tipo *</Form.Label>
                                <div>
                                    <Form.Check
                                        inline type="radio" id="sentido_reducao" name="sentido" label="Reduzir"
                                        checked={sentido === 'reducao'} onChange={() => setSentido('reducao')}
                                    />
                                    <Form.Check
                                        inline type="radio" id="sentido_aumento" name="sentido" label="Aumentar"
                                        checked={sentido === 'aumento'} onChange={() => setSentido('aumento')}
                                        disabled={soReducao}
                                    />
                                </div>
                            </Form.Group>
                        </Col>
                        <Col sm={6}>
                            <Form.Group className="mb-3" controlId="ajuste_quantidade">
                                <Form.Label>Quantidade *</Form.Label>
                                <CampoDecimal value={quantidade} onChange={setQuantidade} casas={0} digitosInteiros={7} required />
                            </Form.Group>
                        </Col>
                    </Row>
                    {linha && novaQuantidade !== null && (
                        <div className={`area-preview mb-3${novaQuantidade < 0 ? ' text-danger' : ''}`}>
                            <span className="area-preview-label">{linha.nome_popular}</span>
                            <span className="area-preview-valor">
                                {formatarInteiro(linha.quantidade_atual)} → {formatarInteiro(novaQuantidade)}
                            </span>
                        </div>
                    )}
                    <Form.Group className="mb-3" controlId="ajuste_data">
                        <Form.Label>Data *</Form.Label>
                        <Form.Control type="date" value={data} min={semeadura.data} max={hoje()}
                                      onChange={e => setData(e.target.value)} required />
                    </Form.Group>
                    <Form.Group controlId="ajuste_observacao">
                        <Form.Label>Observação{motivo === 'outro' && ' *'}</Form.Label>
                        <Form.Control as="textarea" rows={2} value={observacao} maxLength={TEXTO_MAX}
                                      onChange={e => setObservacao(e.target.value)} required={motivo === 'outro'} />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Registrar ajuste'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

/** RF19: mover a semeadura inteira para outra estufa. */
export const MudarEstufaModal: React.FC<ModalProps> = ({ show, semeadura, onFechar, onConcluido }) => {
    const [estufas, setEstufas] = useState<Estufa[]>([]);
    const [destinoId, setDestinoId] = useState('');
    const [data, setData] = useState(hoje());
    const { error, setError, salvando, enviar } = useEnvio(onFechar);

    useEffect(() => {
        if (!show) return;
        setDestinoId('');
        setData(hoje());
        setError('');
        estufaService.listar()
            .then(res => setEstufas((res.data.data ?? []).filter(e => e.id !== semeadura.estufa.id)))
            .catch(err => setError(mensagemErro(err, 'Erro ao carregar estufas')));
    }, [show, semeadura, setError]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!destinoId) return setError('Selecione a estufa de destino');
        enviar(() => semeaduraService.mudarEstufa(semeadura.id, { estufa_destino_id: Number(destinoId), data }),
            onConcluido, 'Erro ao mudar a semeadura de estufa');
    };

    return (
        <Modal show={show} onHide={onFechar} centered fullscreen="sm-down">
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton><Modal.Title>Mudar de estufa</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <p className="text-muted small">
                        A semeadura é movida por inteiro, com as espécies, as quantidades e o histórico de condição.
                        Estufa atual: <strong>{semeadura.estufa.identificacao}</strong>.
                    </p>
                    {estufas.length === 0 && !error ? (
                        <Alert variant="info" className="mb-0">Não há outra estufa cadastrada para onde mover.</Alert>
                    ) : (
                        <>
                            <Form.Group className="mb-3" controlId="destino">
                                <Form.Label>Estufa de destino *</Form.Label>
                                <Form.Select value={destinoId} onChange={e => setDestinoId(e.target.value)} required>
                                    <option value="">Selecione...</option>
                                    {estufas.map(e => <option key={e.id} value={e.id}>{e.identificacao}</option>)}
                                </Form.Select>
                            </Form.Group>
                            <Form.Group controlId="mudanca_data">
                                <Form.Label>Data da mudança *</Form.Label>
                                <Form.Control type="date" value={data} min={semeadura.data} max={hoje()}
                                              onChange={e => setData(e.target.value)} required />
                            </Form.Group>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
                    <Button type="submit" disabled={salvando || estufas.length === 0}>
                        {salvando ? 'Salvando...' : 'Mover semeadura'}
                    </Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

/** RF20: encerrar quando não restam plantas. A própria janela é a confirmação (RF45). */
export const EncerrarModal: React.FC<ModalProps> = ({ show, semeadura, onFechar, onConcluido }) => {
    const [data, setData] = useState(hoje());
    const [motivo, setMotivo] = useState('');
    const { error, setError, salvando, enviar } = useEnvio(onFechar);
    const restam = semeadura.total_atual;

    useEffect(() => {
        if (!show) return;
        setData(hoje());
        setMotivo('');
        setError('');
    }, [show, setError]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!motivo.trim()) return setError('Informe o motivo do encerramento');
        enviar(() => semeaduraService.encerrar(semeadura.id, { data, motivo }), onConcluido, 'Erro ao encerrar semeadura');
    };

    return (
        <Modal show={show} onHide={onFechar} centered fullscreen="sm-down">
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton><Modal.Title>Encerrar semeadura</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    {restam > 0 ? (
                        <Alert variant="warning" className="mb-0">
                            Ainda restam <strong>{formatarInteiro(restam)}</strong> planta(s). Só é possível encerrar
                            quando não restarem plantas: registre antes os ajustes (perda, entrega...) até zerar as quantidades.
                        </Alert>
                    ) : (
                        <>
                            <p>
                                A semeadura de <strong>{formatarData(semeadura.data)}</strong> sai das listagens ativas e
                                continua no histórico. Depois de encerrada, ela não pode mais ser alterada.
                            </p>
                            <Form.Group className="mb-3" controlId="encerramento_data">
                                <Form.Label>Data do encerramento *</Form.Label>
                                <Form.Control type="date" value={data} min={semeadura.data} max={hoje()}
                                              onChange={e => setData(e.target.value)} required />
                            </Form.Group>
                            <Form.Group controlId="encerramento_motivo">
                                <Form.Label>Motivo *</Form.Label>
                                <Form.Control as="textarea" rows={2} value={motivo} maxLength={TEXTO_MAX}
                                              onChange={e => setMotivo(e.target.value)}
                                              placeholder="ex.: Todas as mudas foram entregues à prefeitura" required />
                            </Form.Group>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onFechar} disabled={salvando}>
                        {restam > 0 ? 'Fechar' : 'Cancelar'}
                    </Button>
                    {restam === 0 && (
                        <Button type="submit" variant="danger" disabled={salvando}>
                            {salvando ? 'Encerrando...' : 'Encerrar semeadura'}
                        </Button>
                    )}
                </Modal.Footer>
            </Form>
        </Modal>
    );
};
