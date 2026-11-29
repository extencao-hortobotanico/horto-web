import React, { useEffect, useState } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { semeaduraService } from '../services/semeaduraService';
import { ClassificacaoCondicao, Semeadura } from '../types';
import { hoje } from '../utils/data';
import { ACCEPT_IMAGEM, TAMANHO_MAXIMO_MB, validarImagem } from '../utils/imagem';

const OBSERVACAO_MAX = 1000; // mesmo limite da API

interface Props {
    show: boolean;
    semeadura: Semeadura;
    onFechar: () => void;
    onConcluido: () => void;
}

/** RF21/RF23: registra a condição das plantas (boa ou ruim), com data, observação e foto opcionais. */
const CondicaoModal: React.FC<Props> = ({ show, semeadura, onFechar, onConcluido }) => {
    const toast = useToast();
    const [classificacao, setClassificacao] = useState<ClassificacaoCondicao | ''>('');
    const [data, setData] = useState(hoje());
    const [observacao, setObservacao] = useState('');
    const [foto, setFoto] = useState<File | null>(null);
    const [previa, setPrevia] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (!show) return;
        setClassificacao('');
        setData(hoje());
        setObservacao('');
        setFoto(null);
        setError('');
    }, [show]);

    // Prévia local da foto escolhida; a URL temporária é liberada ao trocar ou fechar
    useEffect(() => {
        if (!foto) {
            setPrevia(null);
            return;
        }
        const url = URL.createObjectURL(foto);
        setPrevia(url);
        return () => URL.revokeObjectURL(url);
    }, [foto]);

    const escolherFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
        const arquivo = e.target.files?.[0] ?? null;
        if (arquivo) {
            const problema = validarImagem(arquivo);
            if (problema) {
                setError(problema);
                e.target.value = '';
                setFoto(null);
                return;
            }
        }
        setError('');
        setFoto(arquivo);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!classificacao) {
            setError('Informe se a condição está boa ou ruim');
            return;
        }
        setSalvando(true);
        try {
            const response = await semeaduraService.registrarCondicao(semeadura.id, { classificacao, data, observacao }, foto);
            toast.sucesso(response.data.message);
            onConcluido();
            onFechar();
        } catch (err) {
            const mensagem = mensagemErro(err, 'Erro ao registrar condição');
            setError(mensagem);
            toast.erro(mensagem);
        } finally {
            setSalvando(false);
        }
    };

    return (
        <Modal show={show} onHide={onFechar} centered>
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton><Modal.Title>Registrar condição</Modal.Title></Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <Form.Group className="mb-3">
                        <Form.Label>Condição das plantas *</Form.Label>
                        <div>
                            <Form.Check inline type="radio" id="cond_boa" name="classificacao" label="Boa"
                                        checked={classificacao === 'boa'} onChange={() => setClassificacao('boa')} />
                            <Form.Check inline type="radio" id="cond_ruim" name="classificacao" label="Ruim"
                                        checked={classificacao === 'ruim'} onChange={() => setClassificacao('ruim')} />
                        </div>
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="cond_data">
                        <Form.Label>Data da observação *</Form.Label>
                        <Form.Control type="date" value={data} min={semeadura.data} max={hoje()}
                                      onChange={e => setData(e.target.value)} required />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="cond_observacao">
                        <Form.Label>Observação</Form.Label>
                        <Form.Control as="textarea" rows={2} value={observacao} maxLength={OBSERVACAO_MAX}
                                      onChange={e => setObservacao(e.target.value)}
                                      placeholder="ex.: folhas amareladas, presença de pulgões" />
                    </Form.Group>
                    <Form.Group controlId="cond_foto">
                        <Form.Label>Foto</Form.Label>
                        <Form.Control type="file" accept={ACCEPT_IMAGEM} onChange={escolherFoto} />
                        <Form.Text muted>Opcional. JPG, PNG ou WEBP, até {TAMANHO_MAXIMO_MB} MB.</Form.Text>
                        {previa && <img src={previa} alt="Prévia da foto" className="condicao-previa mt-2" />}
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? 'Enviando...' : 'Registrar'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default CondicaoModal;
