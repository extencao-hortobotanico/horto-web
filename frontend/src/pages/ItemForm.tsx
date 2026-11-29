import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CampoDecimal from '../components/CampoDecimal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { itemService } from '../services/itemService';
import {
    CATEGORIA_ITEM_LABEL, CATEGORIAS_ITEM, CategoriaItem, Item, LOCALIZACAO_ITEM_LABEL, LOCALIZACOES_ITEM, LocalizacaoItem
} from '../types';
import { textoParaDecimal } from '../utils/decimal';
import { formatarQuantidade } from '../utils/formatadores';

const QUANTIDADE_MAX = 999999999.999; // mesmo limite da API (NUMERIC(12,3))
const QUANTIDADE_CASAS = 3;

// Sugestões para o campo de unidade (texto livre)
const UNIDADES_SUGERIDAS = ['unidade', 'kg', 'g', 'L', 'mL', 'pacote', 'saco', 'caixa'];

interface FormState {
    nome: string;
    categoria: CategoriaItem | '';
    unidade: string;
    localizacao: LocalizacaoItem | '';
    quantidade_inicial: string;
}

const FORM_INICIAL: FormState = {
    nome: '',
    categoria: '',
    unidade: '',
    localizacao: '',
    quantidade_inicial: '',
};

/** Cadastro (RF26, RF27) e edição de itens de inventário. */
const ItemForm: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const editando = !!id;
    const navigate = useNavigate();
    const toast = useToast();
    const [form, setForm] = useState<FormState>(FORM_INICIAL);
    const [original, setOriginal] = useState<Item | null>(null); // item carregado, na edição
    const [error, setError] = useState('');
    const [erroCarregamento, setErroCarregamento] = useState('');
    const [carregando, setCarregando] = useState(editando);
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (!editando) return;
        itemService.buscar(Number(id))
            .then(res => {
                const item = res.data.data!;
                setForm({
                    nome: item.nome,
                    categoria: item.categoria,
                    unidade: item.unidade,
                    localizacao: item.localizacao,
                    quantidade_inicial: '',
                });
                setOriginal(item);
            })
            .catch(err => setErroCarregamento(mensagemErro(err, 'Erro ao carregar item')))
            .finally(() => setCarregando(false));
    }, [editando, id]);

    // Trocar a unidade não converte o saldo (10 kg → 10 g): avisa antes de salvar
    const novaUnidade = form.unidade.trim().replace(/\s+/g, ' ');
    const unidadeAlterada = !!original && original.saldo > 0 && novaUnidade !== '' && novaUnidade !== original.unidade;

    const set = <K extends keyof FormState>(campo: K) =>
        (valor: FormState[K]) => setForm(prev => ({ ...prev, [campo]: valor }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!form.categoria) {
            setError('Selecione a categoria do item');
            return;
        }
        if (!form.localizacao) {
            setError('Selecione a localização do item');
            return;
        }
        const quantidade = textoParaDecimal(form.quantidade_inicial);
        if (!editando) {
            if (!(quantidade >= 0)) {
                setError('Preencha a quantidade inicial (pode ser zero)');
                return;
            }
            if (quantidade > QUANTIDADE_MAX) {
                setError(`A quantidade inicial deve ser de no máximo ${QUANTIDADE_MAX.toLocaleString('pt-BR')}`);
                return;
            }
        }

        const dados = {
            nome: form.nome,
            categoria: form.categoria,
            unidade: form.unidade,
            localizacao: form.localizacao,
        };

        setSalvando(true);
        try {
            const response = editando
                ? await itemService.atualizar(Number(id), dados)
                : await itemService.criar({ ...dados, quantidade_inicial: quantidade });
            toast.sucesso(response.data.message);
            navigate('/inventario');
        } catch (err) {
            const mensagem = mensagemErro(err, 'Erro ao salvar item');
            setError(mensagem);
            toast.erro(mensagem);
        } finally {
            setSalvando(false);
        }
    };

    if (carregando) {
        return <div className="text-center py-5"><Spinner animation="border" /></div>;
    }

    // Item inexistente ou excluído: não exibe um formulário que só resultaria em outro erro
    if (erroCarregamento) {
        return (
            <div className="form-page">
                <div className="page-header">
                    <h1>Editar item</h1>
                </div>
                <Alert variant="danger">{erroCarregamento}</Alert>
                <Link to="/inventario" className="btn btn-outline-secondary">Voltar para o inventário</Link>
            </div>
        );
    }

    return (
        <div className="form-page">
            <div className="page-header">
                <h1>{editando ? 'Editar item' : 'Novo item'}</h1>
            </div>

            {error && <Alert variant="danger">{error}</Alert>}

            <Card>
                <Card.Body>
                    <Form onSubmit={handleSubmit}>
                        <Form.Group className="mb-3" controlId="nome">
                            <Form.Label>Nome *</Form.Label>
                            <Form.Control
                                value={form.nome}
                                onChange={e => set('nome')(e.target.value)}
                                placeholder="ex.: Semente de alface crespa"
                                maxLength={150}
                                required
                            />
                        </Form.Group>

                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="categoria">
                                    <Form.Label>Categoria *</Form.Label>
                                    <Form.Select
                                        value={form.categoria}
                                        onChange={e => set('categoria')(e.target.value as CategoriaItem)}
                                        required
                                    >
                                        <option value="">Selecione...</option>
                                        {CATEGORIAS_ITEM.map(c => (
                                            <option key={c} value={c}>{CATEGORIA_ITEM_LABEL[c]}</option>
                                        ))}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="localizacao">
                                    <Form.Label>Localização *</Form.Label>
                                    <Form.Select
                                        value={form.localizacao}
                                        onChange={e => set('localizacao')(e.target.value as LocalizacaoItem)}
                                        required
                                    >
                                        <option value="">Selecione...</option>
                                        {LOCALIZACOES_ITEM.map(l => (
                                            <option key={l} value={l}>{LOCALIZACAO_ITEM_LABEL[l]}</option>
                                        ))}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                        </Row>

                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="unidade">
                                    <Form.Label>Unidade de medida *</Form.Label>
                                    <Form.Control
                                        value={form.unidade}
                                        onChange={e => set('unidade')(e.target.value)}
                                        list="unidades-sugeridas"
                                        placeholder="ex.: kg, pacote, unidade"
                                        maxLength={20}
                                        autoComplete="off"
                                        required
                                    />
                                    <datalist id="unidades-sugeridas">
                                        {UNIDADES_SUGERIDAS.map(u => <option key={u} value={u} />)}
                                    </datalist>
                                    {unidadeAlterada && original && (
                                        <Form.Text className="d-block text-warning-emphasis">
                                            A troca de unidade não converte o saldo:
                                            {' '}{formatarQuantidade(original.saldo)} {original.unidade} passará a
                                            ser {formatarQuantidade(original.saldo)} {novaUnidade}.
                                        </Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                {editando ? (
                                    <div className="area-preview mb-3">
                                        <span className="area-preview-label">Saldo atual</span>
                                        <span className="area-preview-valor">
                                            {formatarQuantidade(original?.saldo)} {original?.unidade}
                                        </span>
                                    </div>
                                ) : (
                                    <Form.Group className="mb-3" controlId="quantidade_inicial">
                                        <Form.Label>Quantidade inicial *</Form.Label>
                                        <CampoDecimal
                                            value={form.quantidade_inicial}
                                            onChange={set('quantidade_inicial')}
                                            casas={QUANTIDADE_CASAS}
                                            digitosInteiros={9}
                                            placeholder="ex.: 10 ou 2,5"
                                            required
                                        />
                                    </Form.Group>
                                )}
                            </Col>
                        </Row>

                        <Form.Text muted className="d-block mb-3">
                            {editando
                                ? 'O saldo não é editado aqui: ele muda apenas pelas movimentações do inventário.'
                                : 'A quantidade inicial é registrada como a primeira entrada do item (saldo inicial).'}
                        </Form.Text>

                        <div className="d-flex gap-2">
                            <Button variant="primary" type="submit" disabled={salvando}>
                                {salvando ? 'Salvando...' : 'Salvar'}
                            </Button>
                            <Button variant="outline-secondary" onClick={() => navigate('/inventario')}>
                                Cancelar
                            </Button>
                        </div>
                    </Form>
                </Card.Body>
            </Card>
        </div>
    );
};

export default ItemForm;
