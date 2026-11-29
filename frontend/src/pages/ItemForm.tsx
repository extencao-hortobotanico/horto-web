import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CampoDecimal from '../components/CampoDecimal';
import { useToast } from '../contexts/ToastContext';
import { mensagemErro } from '../services/api';
import { itemService } from '../services/itemService';
import {
    CASAS_UNIDADE, CATEGORIA_ITEM_LABEL, CATEGORIAS_ITEM, CategoriaItem, Item, LOCALIZACAO_ITEM_LABEL,
    LOCALIZACOES_ITEM, LocalizacaoItem, UNIDADE_ITEM_LABEL, UNIDADES_ITEM, UnidadeItem
} from '../types';
import { textoParaDecimal } from '../utils/decimal';
import { formatarQuantidade, formatarUnidade } from '../utils/formatadores';

const QUANTIDADE_MAX = 999999999.999; // mesmo limite da API (NUMERIC(12,3))

interface FormState {
    nome: string;
    categoria: CategoriaItem | '';
    unidade: UnidadeItem | '';
    unidade_outra: string;
    localizacao: LocalizacaoItem | '';
    quantidade_inicial: string;
}

const FORM_INICIAL: FormState = {
    nome: '',
    categoria: '',
    unidade: '',
    unidade_outra: '',
    localizacao: '',
    quantidade_inicial: '',
};

/** Corta as casas decimais que a unidade não aceita ("2,5" → "2" ao trocar kg por pacote). */
function ajustarCasas(texto: string, casas: number): string {
    const pos = texto.search(/[.,]/);
    if (pos === -1) return texto;
    return casas === 0 ? texto.slice(0, pos) : texto.slice(0, pos + 1 + casas);
}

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
                    unidade_outra: item.unidade_outra ?? '',
                    localizacao: item.localizacao,
                    quantidade_inicial: '',
                });
                setOriginal(item);
            })
            .catch(err => setErroCarregamento(mensagemErro(err, 'Erro ao carregar item')))
            .finally(() => setCarregando(false));
    }, [editando, id]);

    const set = <K extends keyof FormState>(campo: K) =>
        (valor: FormState[K]) => setForm(prev => ({ ...prev, [campo]: valor }));

    // Unidades contáveis (unidade, pacote, saco, caixa) só aceitam quantidades inteiras
    const casas = form.unidade ? CASAS_UNIDADE[form.unidade] : 3;

    const alterarUnidade = (unidade: UnidadeItem | '') =>
        setForm(prev => ({
            ...prev,
            unidade,
            quantidade_inicial: ajustarCasas(prev.quantidade_inicial, unidade ? CASAS_UNIDADE[unidade] : 3),
        }));

    // Trocar a unidade não converte o saldo (10 kg → 10 g): avisa antes de salvar
    const novaUnidade = form.unidade
        ? formatarUnidade({ unidade: form.unidade, unidade_outra: form.unidade_outra.trim().replace(/\s+/g, ' ') })
        : '';
    const unidadeAlterada = !!original && original.saldo > 0 && novaUnidade !== ''
        && novaUnidade !== formatarUnidade(original);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!form.categoria) {
            setError('Selecione a categoria do item');
            return;
        }
        if (!form.unidade) {
            setError('Selecione a unidade de medida do item');
            return;
        }
        if (form.unidade === 'outro' && !form.unidade_outra.trim()) {
            setError('Preencha a outra unidade de medida');
            return;
        }
        if (!form.localizacao) {
            setError('Selecione a localização do item');
            return;
        }
        if (original && casas === 0 && !Number.isInteger(original.saldo)) {
            setError(
                `O saldo atual (${formatarQuantidade(original.saldo)} ${formatarUnidade(original)}) não é inteiro ` +
                `e não pode ser medido em ${UNIDADE_ITEM_LABEL[form.unidade].toLowerCase()}.`
            );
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
            unidade_outra: form.unidade === 'outro' ? form.unidade_outra : null,
        };

        setSalvando(true);
        try {
            const response = editando
                ? await itemService.atualizar(Number(id), dados)
                : await itemService.criar({ ...dados, localizacao: form.localizacao, quantidade_inicial: quantidade });
            toast.sucesso(response.data.message);
            navigate(`/inventario/${response.data.data!.id}`);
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
                                        disabled={editando}
                                        required
                                    >
                                        <option value="">Selecione...</option>
                                        {LOCALIZACOES_ITEM.map(l => (
                                            <option key={l} value={l}>{LOCALIZACAO_ITEM_LABEL[l]}</option>
                                        ))}
                                    </Form.Select>
                                    {editando && (
                                        <Form.Text muted>Para mudar o local, registre uma transferência na página do item.</Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                        </Row>

                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3" controlId="unidade">
                                    <Form.Label>Unidade de medida *</Form.Label>
                                    <Form.Select
                                        value={form.unidade}
                                        onChange={e => alterarUnidade(e.target.value as UnidadeItem | '')}
                                        required
                                    >
                                        <option value="">Selecione...</option>
                                        {UNIDADES_ITEM.map(u => (
                                            <option key={u} value={u}>{UNIDADE_ITEM_LABEL[u]}</option>
                                        ))}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            {form.unidade === 'outro' && (
                                <Col md={6}>
                                    <Form.Group className="mb-3" controlId="unidade_outra">
                                        <Form.Label>Qual unidade? *</Form.Label>
                                        <Form.Control
                                            value={form.unidade_outra}
                                            onChange={e => set('unidade_outra')(e.target.value)}
                                            placeholder="ex.: rolo, metro, bandeja"
                                            maxLength={20}
                                            required
                                        />
                                    </Form.Group>
                                </Col>
                            )}
                        </Row>
                        {unidadeAlterada && original && (
                            <Alert variant="warning" className="py-2">
                                A troca de unidade não converte o saldo: {formatarQuantidade(original.saldo)}
                                {' '}{formatarUnidade(original)} passará a ser {formatarQuantidade(original.saldo)}
                                {' '}{novaUnidade}.
                            </Alert>
                        )}

                        <Row>
                            <Col md={6}>
                                {editando ? (
                                    <div className="area-preview mb-3">
                                        <span className="area-preview-label">Saldo atual</span>
                                        <span className="area-preview-valor">
                                            {formatarQuantidade(original?.saldo)} {original && formatarUnidade(original)}
                                        </span>
                                    </div>
                                ) : (
                                    <Form.Group className="mb-3" controlId="quantidade_inicial">
                                        <Form.Label>Quantidade inicial *</Form.Label>
                                        <CampoDecimal
                                            value={form.quantidade_inicial}
                                            onChange={set('quantidade_inicial')}
                                            casas={casas}
                                            digitosInteiros={9}
                                            placeholder={casas === 0 ? 'ex.: 10' : 'ex.: 10 ou 2,5'}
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
                            <Button variant="outline-secondary" onClick={() => navigate(editando ? `/inventario/${id}` : '/inventario')}>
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
