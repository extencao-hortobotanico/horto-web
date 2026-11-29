import React, { useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Modal, Row } from 'react-bootstrap';
import CampoDecimal from './CampoDecimal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { itemService } from '../services/itemService';
import {
    CASAS_UNIDADE, Item, LOCALIZACAO_ITEM_LABEL, LOCALIZACOES_ITEM, LocalizacaoItem, TIPO_MOVIMENTACAO_LABEL,
    TIPOS_MOVIMENTACAO, TipoMovimentacao
} from '../types';
import { hoje } from '../utils/data';
import { textoParaDecimal } from '../utils/decimal';
import { formatarQuantidade, formatarUnidade } from '../utils/formatadores';

const MOTIVO_MAX = 1000; // mesmo limite da API

interface Props {
    show: boolean;
    item: Item;
    /** Data de cadastro do item (YYYY-MM-DD): movimentações não podem ser anteriores. */
    dataMinima: string;
    onFechar: () => void;
    onConcluido: (item: Item) => void;
}

/** RF28: entrada, saída, ajuste ou transferência (que move o item inteiro). */
const MovimentacaoModal: React.FC<Props> = ({ show, item, dataMinima, onFechar, onConcluido }) => {
    const toast = useToast();
    const [tipo, setTipo] = useState<TipoMovimentacao>('entrada');
    const [sentido, setSentido] = useState<'aumento' | 'reducao'>('reducao');
    const [quantidade, setQuantidade] = useState('');
    const [destino, setDestino] = useState<LocalizacaoItem | ''>('');
    const [data, setData] = useState(hoje());
    const [motivo, setMotivo] = useState('');
    const [error, setError] = useState('');
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (!show) return;
        setTipo('entrada');
        setSentido('reducao');
        setQuantidade('');
        setDestino('');
        setData(hoje());
        setMotivo('');
        setError('');
    }, [show]);

    const unidade = formatarUnidade(item);
    const transferencia = tipo === 'transferencia';
    const valor = textoParaDecimal(quantidade);
    const reduz = tipo === 'saida' || (tipo === 'ajuste' && sentido === 'reducao');
    // Prévia em milésimos, como a API (3 casas do NUMERIC)
    const saldoNovo = !transferencia && valor > 0
        ? (Math.round(item.saldo * 1000) + Math.round((reduz ? -valor : valor) * 1000)) / 1000
        : null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (transferencia && !destino) return setError('Selecione o local de destino');
        if (!transferencia && !(valor > 0)) return setError('Informe a quantidade');
        if (saldoNovo !== null && saldoNovo < 0) {
            return setError(`Saldo insuficiente: o saldo atual é ${formatarQuantidade(item.saldo)} ${unidade}`);
        }
        if (!motivo.trim()) return setError('Informe o motivo');

        setSalvando(true);
        try {
            const response = await itemService.movimentar(item.id, {
                tipo, data, motivo,
                ...(transferencia ? { local_destino: destino as LocalizacaoItem } : { quantidade: valor }),
                ...(tipo === 'ajuste' ? { sentido } : {}),
            });
            toast.sucesso(response.data.message);
            onConcluido(response.data.data!);
            onFechar();
        } catch (err) {
            const mensagem = mensagemErro(err, 'Erro ao registrar movimentação');
            setError(mensagem);
            toast.erro(mensagem);
        } finally {
            setSalvando(false);
        }
    };

    return (
        <Modal show={show} onHide={onFechar} centered fullscreen="sm-down">
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton><Modal.Title>Registrar movimentação</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <Form.Group className="mb-3" controlId="mov_tipo">
                        <Form.Label>Tipo *</Form.Label>
                        <Form.Select value={tipo} onChange={e => setTipo(e.target.value as TipoMovimentacao)}>
                            {TIPOS_MOVIMENTACAO.map(t => <option key={t} value={t}>{TIPO_MOVIMENTACAO_LABEL[t]}</option>)}
                        </Form.Select>
                    </Form.Group>

                    {transferencia ? (
                        <>
                            <p className="text-muted small">
                                A transferência move o item inteiro ({formatarQuantidade(item.saldo)} {unidade}) de{' '}
                                <strong>{LOCALIZACAO_ITEM_LABEL[item.localizacao]}</strong> para o destino. O saldo não muda.
                            </p>
                            <Form.Group className="mb-3" controlId="mov_destino">
                                <Form.Label>Local de destino *</Form.Label>
                                <Form.Select value={destino} onChange={e => setDestino(e.target.value as LocalizacaoItem | '')} required>
                                    <option value="">Selecione...</option>
                                    {LOCALIZACOES_ITEM.filter(l => l !== item.localizacao).map(l => (
                                        <option key={l} value={l}>{LOCALIZACAO_ITEM_LABEL[l]}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </>
                    ) : (
                        <Row>
                            {tipo === 'ajuste' && (
                                <Col sm={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Ajuste *</Form.Label>
                                        <div>
                                            <Form.Check inline type="radio" id="mov_reducao" name="mov_sentido" label="Reduzir"
                                                        checked={sentido === 'reducao'} onChange={() => setSentido('reducao')} />
                                            <Form.Check inline type="radio" id="mov_aumento" name="mov_sentido" label="Aumentar"
                                                        checked={sentido === 'aumento'} onChange={() => setSentido('aumento')} />
                                        </div>
                                    </Form.Group>
                                </Col>
                            )}
                            <Col sm={6}>
                                <Form.Group className="mb-3" controlId="mov_quantidade">
                                    <Form.Label>Quantidade ({unidade}) *</Form.Label>
                                    <CampoDecimal value={quantidade} onChange={setQuantidade} casas={CASAS_UNIDADE[item.unidade]}
                                                  digitosInteiros={9} required />
                                </Form.Group>
                            </Col>
                        </Row>
                    )}

                    {saldoNovo !== null && (
                        <div className={`area-preview mb-3${saldoNovo < 0 ? ' text-danger' : ''}`}>
                            <span className="area-preview-label">Saldo</span>
                            <span className="area-preview-valor">
                                {formatarQuantidade(item.saldo)} → {formatarQuantidade(saldoNovo)} {unidade}
                            </span>
                        </div>
                    )}

                    <Form.Group className="mb-3" controlId="mov_data">
                        <Form.Label>Data *</Form.Label>
                        <Form.Control type="date" value={data} min={dataMinima} max={hoje()}
                                      onChange={e => setData(e.target.value)} required />
                    </Form.Group>
                    <Form.Group controlId="mov_motivo">
                        <Form.Label>Motivo *</Form.Label>
                        <Form.Control as="textarea" rows={2} value={motivo} maxLength={MOTIVO_MAX}
                                      onChange={e => setMotivo(e.target.value)}
                                      placeholder={transferencia ? 'ex.: Reorganização do depósito' : 'ex.: Compra, uso na estufa 2, perda...'}
                                      required />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Registrar'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default MovimentacaoModal;
