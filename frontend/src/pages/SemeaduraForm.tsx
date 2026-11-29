import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faTrash, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import CampoDecimal from '../components/CampoDecimal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { especieService } from '../services/especieService';
import { estufaService } from '../services/estufaService';
import { semeaduraService } from '../services/semeaduraService';
import { Especie, Estufa } from '../types';
import { hoje } from '../utils/data';
import { textoParaDecimal } from '../utils/decimal';
import { dentroDoPeriodo, estacaoDaData, nomeEstacao } from '../utils/estacao';
import { formatarData, formatarPeriodo } from '../utils/formatadores';

const QUANTIDADE_MAX = 1000000; // mesmo limite da API

interface LinhaEspecie {
    chave: number; // key do React
    especie_id: string;
    quantidade: string;
}

/** Cadastro de semeadura (RF16) com aviso de período de cultivo (RF17). */
const SemeaduraForm: React.FC = () => {
    const navigate = useNavigate();
    const toast = useToast();
    const proximaChave = useRef(1);
    const [data, setData] = useState(hoje());
    // Aberto a partir de uma estufa (?estufa_id=): já vem selecionada
    const [params] = useSearchParams();
    const [estufaId, setEstufaId] = useState(params.get('estufa_id') ?? '');
    const [linhas, setLinhas] = useState<LinhaEspecie[]>([{ chave: 0, especie_id: '', quantidade: '' }]);
    const [estufas, setEstufas] = useState<Estufa[]>([]);
    const [especies, setEspecies] = useState<Especie[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState('');
    const [error, setError] = useState('');
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        Promise.all([estufaService.listar(), especieService.listar()])
            .then(([resEstufas, resEspecies]) => {
                const lista = resEstufas.data.data ?? [];
                setEstufas(lista);
                // Ignora um ?estufa_id= de estufa excluída ou inexistente
                setEstufaId(atual => (lista.some(e => String(e.id) === atual) ? atual : ''));
                setEspecies(resEspecies.data.data ?? []);
            })
            .catch(err => setErroCarregamento(mensagemErro(err, 'Erro ao carregar estufas e espécies')))
            .finally(() => setCarregando(false));
    }, []);

    const alterarLinha = (chave: number, dados: Partial<LinhaEspecie>) =>
        setLinhas(lista => lista.map(l => (l.chave === chave ? { ...l, ...dados } : l)));
    const adicionarLinha = () =>
        setLinhas(lista => [...lista, { chave: proximaChave.current++, especie_id: '', quantidade: '' }]);
    const removerLinha = (chave: number) => setLinhas(lista => lista.filter(l => l.chave !== chave));

    // RF17: aviso (sem bloquear) para cada espécie fora do período de cultivo na data escolhida
    const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(data);
    const foraDoPeriodo = dataValida
        ? linhas
            .map(l => especies.find(e => String(e.id) === l.especie_id))
            .filter((e, i, lista): e is Especie => !!e && lista.indexOf(e) === i && !dentroDoPeriodo(e, data))
        : [];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!estufaId) {
            setError('Selecione a estufa');
            return;
        }
        if (linhas.length === 0) {
            setError('Informe pelo menos uma espécie');
            return;
        }
        for (const [i, l] of linhas.entries()) {
            const quantidade = textoParaDecimal(l.quantidade);
            if (!l.especie_id) {
                setError(`Selecione a espécie da linha ${i + 1}`);
                return;
            }
            if (!(quantidade > 0) || quantidade > QUANTIDADE_MAX) {
                setError(`Informe a quantidade da linha ${i + 1} (de 1 a ${QUANTIDADE_MAX.toLocaleString('pt-BR')})`);
                return;
            }
        }
        const ids = linhas.map(l => l.especie_id);
        if (new Set(ids).size !== ids.length) {
            setError('Uma espécie foi informada mais de uma vez: some as quantidades numa única linha');
            return;
        }

        setSalvando(true);
        try {
            const response = await semeaduraService.criar({
                data,
                estufa_id: Number(estufaId),
                especies: linhas.map(l => ({ especie_id: Number(l.especie_id), quantidade: textoParaDecimal(l.quantidade) })),
            });
            toast.sucesso(response.data.message);
            for (const aviso of response.data.avisos ?? []) toast.mostrar(aviso, 'warning');
            navigate(`/semeaduras/${response.data.data!.id}`);
        } catch (err) {
            const mensagem = mensagemErro(err, 'Erro ao salvar semeadura');
            setError(mensagem);
            toast.erro(mensagem);
        } finally {
            setSalvando(false);
        }
    };

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    if (erroCarregamento) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Nova semeadura</h1></div>
                <Alert variant="danger">{erroCarregamento}</Alert>
                <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar para semeaduras</Link>
            </div>
        );
    }

    // Sem estufa ou espécie cadastrada não há como semear: orienta em vez de exibir um formulário inútil
    if (estufas.length === 0 || especies.length === 0) {
        return (
            <div className="form-page">
                <div className="page-header"><h1>Nova semeadura</h1></div>
                <Alert variant="info">
                    Para cadastrar uma semeadura, é preciso ter pelo menos uma{' '}
                    {estufas.length === 0 ? <Link to="/estufas/nova">estufa</Link> : 'estufa'} e uma{' '}
                    {especies.length === 0 ? <Link to="/especies/nova">espécie</Link> : 'espécie'} cadastradas.
                </Alert>
                <Link to="/semeaduras" className="btn btn-outline-secondary">Voltar para semeaduras</Link>
            </div>
        );
    }

    return (
        <div className="form-page">
            <div className="page-header">
                <h1>Nova semeadura</h1>
            </div>

            {error && <Alert variant="danger">{error}</Alert>}

            <Form onSubmit={handleSubmit}>
                <Card className="mb-3">
                    <Card.Body>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="data">
                                    <Form.Label>Data da semeadura *</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={data}
                                        max={hoje()}
                                        onChange={e => setData(e.target.value)}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="estufa">
                                    <Form.Label>Estufa *</Form.Label>
                                    <Form.Select value={estufaId} onChange={e => setEstufaId(e.target.value)} required>
                                        <option value="">Selecione...</option>
                                        {estufas.map(es => (
                                            <option key={es.id} value={es.id}>{es.identificacao}</option>
                                        ))}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                        </Row>
                    </Card.Body>
                </Card>

                <Card className="mb-3">
                    <Card.Body>
                        <h2 className="mb-1">Espécies</h2>
                        <Form.Text muted className="d-block mb-3">
                            Uma semeadura pode ter uma ou mais espécies, cada uma com a quantidade semeada.
                        </Form.Text>

                        {linhas.map((l, i) => (
                            <Row key={l.chave} className="g-2 mb-2 align-items-center">
                                <Col xs={12} md={7}>
                                    <Form.Select
                                        aria-label={`Espécie da linha ${i + 1}`}
                                        value={l.especie_id}
                                        onChange={e => alterarLinha(l.chave, { especie_id: e.target.value })}
                                        required
                                    >
                                        <option value="">Selecione a espécie...</option>
                                        {especies.map(es => (
                                            <option key={es.id} value={es.id}>
                                                {es.nome_popular}{es.estacoes.length > 0 && ` — ${formatarPeriodo(es.estacoes)}`}
                                            </option>
                                        ))}
                                    </Form.Select>
                                </Col>
                                <Col xs={8} md={4}>
                                    <CampoDecimal
                                        value={l.quantidade}
                                        onChange={valor => alterarLinha(l.chave, { quantidade: valor })}
                                        casas={0}
                                        digitosInteiros={7}
                                        placeholder="Quantidade"
                                        required
                                    />
                                </Col>
                                <Col xs={4} md={1} className="text-end">
                                    <Button
                                        size="sm"
                                        variant="outline-danger"
                                        title="Remover"
                                        aria-label={`Remover espécie da linha ${i + 1}`}
                                        disabled={linhas.length === 1}
                                        onClick={() => removerLinha(l.chave)}
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </Button>
                                </Col>
                            </Row>
                        ))}

                        <Button variant="outline-secondary" size="sm" className="mt-1" onClick={adicionarLinha}>
                            <FontAwesomeIcon icon={faPlus} className="me-2" />
                            Adicionar espécie
                        </Button>
                    </Card.Body>
                </Card>

                {foraDoPeriodo.length > 0 && (
                    <Alert variant="warning">
                        <FontAwesomeIcon icon={faTriangleExclamation} className="me-2" />
                        {formatarData(data)} é {nomeEstacao(estacaoDaData(data))}, fora do período de cultivo de:
                        <ul className="mb-1 mt-1">
                            {foraDoPeriodo.map(e => (
                                <li key={e.id}>{e.nome_popular} ({formatarPeriodo(e.estacoes).toLowerCase()})</li>
                            ))}
                        </ul>
                        O cadastro pode ser feito mesmo assim.
                    </Alert>
                )}

                <div className="d-flex gap-2">
                    <Button variant="primary" type="submit" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar'}
                    </Button>
                    <Button variant="outline-secondary" onClick={() => navigate('/semeaduras')}>
                        Cancelar
                    </Button>
                </div>
            </Form>
        </div>
    );
};

export default SemeaduraForm;
