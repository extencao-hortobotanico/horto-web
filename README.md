# horto-web

Sistema web para gestão digital de Hortos Botânicos, desenvolvido como projeto de extensão da UFFS (Ciência da Computação, campus Chapecó) em parceria com o Horto Botânico de Chapecó - SC.

Os requisitos funcionais do sistema web, extraídos do documento do projeto de extensão, estão organizados nas [issues do repositório](https://github.com/extencao-hortobotanico/horto-web/issues).

O bot de WhatsApp previsto no documento não será desenvolvido: as consultas dele passaram para o sistema web. O que muda no documento (requisitos alterados, removidos e os novos RF47 a RF72) está em [docs/revisao-requisitos.md](docs/revisao-requisitos.md).

## Stack

| Camada    | Tecnologias |
|-----------|-------------|
| Backend   | Node.js 26 LTS, Express 5, TypeScript 7, pg-promise 12, Passport JWT, bcryptjs, tsx (dev) |
| Frontend  | React 19, Vite 8, TypeScript 7, React Bootstrap 2 (Bootstrap 5), React Router 7, axios, Font Awesome 7 |
| Banco     | PostgreSQL 17 |
| Infra     | Docker / Docker Compose, Nginx 1.30 (frontend em produção) |

## Estrutura

```
horto-web/
├── docker-compose.yml        # ambiente completo (build de produção)
├── docker-compose.dev.yml    # ambiente de desenvolvimento com hot reload
├── .env.example              # variáveis do compose (opcional)
├── backend/
│   ├── Dockerfile            # alvos: dev | prod
│   └── src/
│       ├── config/           # Passport (estratégia JWT)
│       ├── controller/       # recebe a requisição HTTP e monta a resposta
│       ├── db/               # conexão (database.ts) e executor de migrations (migrate.ts)
│       ├── interface/        # tipos/interfaces TypeScript
│       ├── middleware/       # autenticação e autorização por perfil
│       ├── migration/        # scripts SQL versionados (V1_..., V2_...)
│       ├── routes/           # rotas da API
│       ├── service/          # regras de negócio e acesso ao banco
│       ├── utils/            # AppError, helpers HTTP
│       └── index.ts          # ponto de entrada
└── frontend/
    ├── Dockerfile            # alvos: dev | prod (Nginx)
    ├── nginx.conf            # SPA + proxy /api → backend
    └── src/
        ├── components/       # Layout, AppHeader, rotas protegidas, ConfirmModal, SenhaForm
        ├── contexts/         # AuthContext (sessão), ToastContext (mensagens de resultado)
        ├── pages/            # telas
        ├── services/         # chamadas à API (axios)
        ├── styles/           # CSS global e por área
        ├── types/            # tipos compartilhados
        └── utils/            # formatadores
```

## Como rodar

Pré-requisito: [Docker](https://docs.docker.com/get-docker/) com o plugin `docker compose`.

### Desenvolvimento (recomendado)

```bash
docker compose -f docker-compose.dev.yml up --build
```

- Frontend: http://localhost:3001 (Vite, recarrega ao salvar)
- API: http://localhost:3002 (tsx watch, reinicia ao salvar)
- Banco: `localhost:5433` (usuário `postgres`, senha `postgres`, banco `horto`)

O código de `backend/` e `frontend/` é montado dentro dos containers. Se alterar algum `package.json`, suba novamente com `--build -V` para reinstalar as dependências.

### Produção / demonstração

```bash
docker compose up -d --build
```

Mesmas portas: o frontend é servido pelo Nginx em http://localhost:3001 e repassa `/api` para o backend.

### Acesso inicial

A primeira migration cria um administrador:

- **Usuário:** `admin`
- **Senha:** `admin123`

Troque a senha após o primeiro acesso (menu do usuário → *Meu perfil*).

### Comandos úteis

```bash
docker compose -f docker-compose.dev.yml logs -f backend                    # logs da API
docker compose -f docker-compose.dev.yml exec db psql -U postgres -d horto  # console do banco
docker compose -f docker-compose.dev.yml down                               # para os containers
docker compose -f docker-compose.dev.yml down -v                            # para e APAGA o banco
```

### Variáveis de ambiente

Todas têm valor padrão para desenvolvimento. Para alterar, copie `.env.example` para `.env` na raiz. Em produção, defina obrigatoriamente um `JWT_SECRET` forte e troque a senha do banco.

### Sem Docker (opcional)

É possível rodar backend e frontend direto na máquina (Node 26.13.0 + Yarn 1 — no Node 26 o Yarn não vem incluso: `npm install -g yarn@1.22.22`), mantendo só o banco no Docker:

```bash
docker compose -f docker-compose.dev.yml up -d db
cd backend  && cp .env.example .env && yarn install && yarn migrate && yarn dev
cd frontend && cp .env.example .env && yarn install && yarn dev
```

## Banco de dados e migrations

As migrations ficam em `backend/src/migration/` e são aplicadas automaticamente quando o backend sobe (tabela de controle: `schema_migrations`).

- Nome do arquivo: `V<numero>_<descricao>.sql` (ex.: `V3_especies.sql`). A ordem segue o número.
- Cada arquivo roda uma única vez, dentro de uma transação.
- **Nunca edite uma migration já aplicada** — crie uma nova.
- Convenção de nomes (herdada do ZipTick): tabelas `<prefixo>_<nome>` e colunas com o mesmo prefixo, ex.: `usua_usuario.usua_nome`. Nos `SELECT`s, use `AS` para devolver nomes simples à API (`usua_nome AS nome`).

## API

Todas as respostas seguem o formato:

```json
{ "success": true, "data": { }, "message": "Texto para exibir ao usuário" }
```

Rotas protegidas exigem o header `Authorization: Bearer <token>`, obtido no login.

### Autenticação

| Método | Rota               | Acesso      | Descrição |
|--------|--------------------|-------------|-----------|
| POST   | `/api/auth/login`  | público     | `{ login, senha }` → `{ usuario, token }` |
| GET    | `/api/auth/me`     | autenticado | dados do usuário logado |
| PUT    | `/api/auth/senha`  | autenticado | `{ senhaAtual, novaSenha }` troca a própria senha |

### Usuários (somente administrador)

| Método | Rota                       | Descrição |
|--------|----------------------------|-----------|
| GET    | `/api/usuarios?ativo=true` | lista (filtro `ativo` opcional) |
| GET    | `/api/usuarios/:id`        | detalhe |
| POST   | `/api/usuarios`            | `{ nome, login, senha, tipo, whatsapp }` |
| PUT    | `/api/usuarios/:id`        | `{ nome, login, tipo, whatsapp }` |
| PUT    | `/api/usuarios/:id/senha`  | `{ novaSenha }` redefine a senha |
| PATCH  | `/api/usuarios/:id/ativo`  | `{ ativo: boolean }` ativa/desativa |

### Estufas

| Método | Rota                | Acesso        | Descrição |
|--------|---------------------|---------------|-----------|
| GET    | `/api/estufas`      | autenticado   | RF04: lista as estufas, com a área, `total_plantas` (RF03) e `semeaduras_ativas` |
| GET    | `/api/estufas/:id`  | autenticado   | detalhe, com os mesmos totais |
| GET    | `/api/estufas/:id/conteudo` | autenticado | RF05: `{ semeaduras, especies }`: semeaduras ativas (com a condição atual) e o total de cada espécie |
| POST   | `/api/estufas`      | administrador | `{ identificacao, comprimento, largura }` (metros, > 0) |
| PUT    | `/api/estufas/:id`  | administrador | `{ identificacao, comprimento, largura }` |
| DELETE | `/api/estufas/:id`  | administrador | exclui; bloqueada (409) se houver semeaduras ativas |

A área (m²) é calculada pelo banco (`comprimento × largura`). O total de plantas soma as quantidades atuais das semeaduras **ativas** (as encerradas não entram). Uma estufa sem nenhum registro vinculado é excluída de fato; se tiver histórico (ex.: semeaduras encerradas), é apenas desativada e deixa de aparecer nas listagens (RF07).

### Espécies

| Método | Rota                 | Acesso        | Descrição |
|--------|----------------------|---------------|-----------|
| GET    | `/api/especies`      | autenticado   | RF12: espécies ativas (com o período de cultivo); filtros `?busca=` (nome popular ou científico) e `estacao=primavera\|verao\|outono\|inverno\|agora` |
| GET    | `/api/especies/:id`  | autenticado   | detalhe, com os procedimentos de cultivo |
| GET    | `/api/especies/:id/estufas` | autenticado | RF13: estufas com plantas da espécie nas semeaduras ativas (`total`, `semeaduras`) |
| POST   | `/api/especies`      | administrador | `{ nome_popular, nome_cientifico?, familia?, observacoes?, estacoes?, procedimentos? }` |
| PUT    | `/api/especies/:id`  | administrador | mesmos campos; estações e procedimentos são substituídos pelas listas enviadas |
| DELETE | `/api/especies/:id`  | administrador | exclui; se houver semeaduras registradas, apenas desativa (`data.resultado`: `excluida` \| `desativada`) |
| GET    | `/api/especies/:id/fotos-recentes` | autenticado | RF54: fotos de condição mais recentes das semeaduras ativas com a espécie (`?limite=`, padrão 12, máximo 48) |
| GET    | `/api/especies/:id/fotos` | autenticado | RF22: fotos de referência (`tipo`: `boa` \| `ruim`, `url`, `url_miniatura`) |
| POST   | `/api/especies/:id/fotos` | administrador | RF22/RF43: `multipart/form-data` com `tipo` e o arquivo em `foto` (até 10 por tipo) |
| DELETE | `/api/especies/:id/fotos/:fotoId` | administrador | exclui a foto e o arquivo |

- `estacoes`: lista com `primavera`, `verao`, `outono`, `inverno` (RF09). As 4 estações significam "ano inteiro"; lista vazia, período não informado.
- `procedimentos`: lista ordenada de `{ tipo, descricao }`, com `tipo` entre `semeadura`, `plantio`, `rega`, `adubacao`, `poda`, `outro` (RF11).
- Espécies desativadas (RF15) somem das listagens e das listas de escolha, mas continuam referenciadas no histórico das semeaduras.
- **RF10:** a página da espécie avisa quando hoje está fora do período de cultivo, e a lista mostra um ícone. `estacao=agora` filtra as espécies cultiváveis na estação de hoje. Espécies sem período informado não geram aviso e não entram no filtro por estação.
- Estações do ano (hemisfério sul): use `estacaoDaData(data)` e `dentroDoPeriodo(especie, data)` de `src/utils/estacao.ts` nos alertas de período de cultivo (RF10, RF17). Ambas aceitam o texto `YYYY-MM-DD` ou um `Date` (veja **Datas** em *Padrões obrigatórios*).

### Semeaduras

| Método | Rota                   | Acesso        | Descrição |
|--------|------------------------|---------------|-----------|
| GET    | `/api/semeaduras`      | autenticado   | lista as semeaduras, com a condição atual (RF25) e a `ultima_foto` de condição (RF64, RF66); filtros `?status=ativa\|encerrada\|todas` (padrão `ativa`), `estufa_id`, `especie_id`, `condicao=boa\|ruim\|sem_registro`, `sem_acompanhamento=<dias>` (RF60) |
| GET    | `/api/semeaduras/:id`  | autenticado   | detalhe, com as espécies e as quantidades semeada e atual |
| GET    | `/api/semeaduras/:id/historico` | autenticado | cadastro, ajustes, mudanças de estufa e encerramento, em ordem cronológica |
| POST   | `/api/semeaduras`      | administrador | `{ data, estufa_id, especies: [{ especie_id, quantidade }] }`; a resposta traz `avisos` (RF17) |
| POST   | `/api/semeaduras/:id/ajustes` | administrador | RF18: `{ semeadura_especie_id, sentido: aumento\|reducao, quantidade, motivo, observacao?, data }` |
| POST   | `/api/semeaduras/:id/mudar-estufa` | administrador | RF19: `{ estufa_destino_id, data }`; move a semeadura inteira |
| POST   | `/api/semeaduras/:id/encerrar` | administrador | RF20: `{ data, motivo }`; só quando não restam plantas |
| GET    | `/api/semeaduras/:id/condicoes` | autenticado | RF24: histórico de condição em ordem cronológica, com `foto_url` e `foto_url_miniatura` |
| POST   | `/api/semeaduras/:id/condicoes` | administrador | RF21/RF23: `multipart/form-data` com `classificacao` (`boa`\|`ruim`), `data`, `observacao?` e a foto opcional em `foto` |
| DELETE | `/api/semeaduras/:id/condicoes/:condicaoId` | administrador | exclui um registro feito por engano (e a foto) |
| DELETE | `/api/semeaduras/:id`  | administrador | exclui um cadastro feito por engano; com histórico, responde 409 (encerre a semeadura) |

- `data`: `YYYY-MM-DD`, não pode ser futura. Quantidades: inteiros de 1 a 1.000.000; cada espécie aparece uma vez.
- **RF17:** para cada espécie fora do período de cultivo na data, `avisos` traz uma mensagem. O cadastro nunca é bloqueado. O formulário mostra o mesmo aviso antes de salvar, com a cópia da regra em `frontend/src/utils/estacao.ts`.
- A estufa e as espécies precisam estar ativas. Elas ficam travadas (`FOR KEY SHARE`) durante o cadastro: uma exclusão concorrente espera, e a semeadura não fica ligada a um registro desativado. Use o mesmo cuidado ao ligar registros novos a estufas ou espécies.
- **RF18:** `motivo` entre `perda`, `entrega_prefeitura` (as duas só reduzem), `correcao_contagem` e `outro` (exige `observacao`). A quantidade atual nunca fica negativa.
- **RF19:** o responsável é o usuário logado. A data não pode ser anterior à última mudança de estufa. **RF20:** a data não pode ser anterior ao último registro. Semeaduras encerradas não aceitam novos ajustes nem mudanças (409).
- Ajustes, mudanças e encerramento travam a semeadura (`FOR UPDATE`), para que dois registros simultâneos não passem juntos pelas checagens de saldo e de encerramento.
- **Condição (RF21 a RF25):** ligada à semeadura, então acompanha as mudanças de estufa (RF19). A condição atual é a de data mais recente (view `vw_semeadura_condicao_atual`). Semeaduras encerradas não recebem nem perdem registros (409).
- Exclusão de estufa (RF07): recusada com semeaduras ativas; com semeaduras encerradas, a estufa é desativada. Espécie (RF15): com qualquer semeadura, é desativada.

### Painel

| Método | Rota          | Acesso      | Descrição |
|--------|---------------|-------------|-----------|
| GET    | `/api/painel` | autenticado | página inicial: `semeaduras_ruins` (RF59), `sem_acompanhamento` (RF60, com `dias`), `cultivaveis` na `estacao_atual` (RF61), `estufas` com `semeaduras_ruins` (RF62) e `itens_zerados` (RF63) |

- As listas vêm em blocos `{ total, itens }` (no máximo 8 itens; 24 nas cultiváveis), e o total alimenta o "Ver todos", que abre a lista filtrada.
- RF60: semeaduras ativas sem registro de condição há `DIAS_SEM_ACOMPANHAMENTO` (15) dias ou mais, contando do último registro ou, sem nenhum, da data da semeadura; as mais antigas vêm primeiro. A constante fica em `service/painel.service.ts`.

### Busca

| Método | Rota              | Acesso      | Descrição |
|--------|-------------------|-------------|-----------|
| GET    | `/api/busca?q=`   | autenticado | RF67: estufas, espécies (nome popular e científico) e itens que contêm o termo (até 5 de cada), sem diferenciar acentos e maiúsculas (RF68); sem nenhum resultado, `sugestoes` com até 3 nomes parecidos (RF69) |

- O termo precisa de pelo menos 2 letras. As sugestões usam `pg_trgm` (`similarity` e `word_similarity` ≥ 0,35), então "alfase" sugere "Alface" e acha a palavra dentro de nomes compostos ("Semente de alface").

### Histórico de ações

| Método | Rota              | Acesso        | Descrição |
|--------|-------------------|---------------|-----------|
| GET    | `/api/historico`  | administrador | RF70 a RF72: ações registradas (`log_acao`), da mais recente à mais antiga, 50 por página; filtros `usuario_id`, `entidade` (`estufa`, `especie`, `semeadura`, `item`, `usuario`), `entidade_id` (com `entidade`), `de`/`ate` (`YYYY-MM-DD`), `incluir_login=true` e `pagina` |

- Os logins ficam de fora por padrão (são muitos e não alteram dados). O período considera os dias no fuso do banco (`America/Sao_Paulo`).
- Somente leitura: a aplicação nunca altera nem exclui o histórico. Ao criar uma ação nova com `LogService.registrar`, acrescente o nome legível dela em `frontend/src/utils/historico.ts` (`ACAO_LABEL`).

### Inventário

| Método | Rota              | Acesso        | Descrição |
|--------|-------------------|---------------|-----------|
| GET    | `/api/itens`      | autenticado   | RF30: itens ativos com o saldo atual; filtros `?busca=` (nome), `categoria`, `localizacao`, `saldo=zerado` (RF63) |
| GET    | `/api/itens/:id`  | autenticado   | detalhe do item, com o saldo atual |
| GET    | `/api/itens/:id/movimentacoes` | autenticado | RF31: histórico, do mais recente ao mais antigo, com o saldo depois de cada movimentação |
| POST   | `/api/itens/:id/movimentacoes` | administrador | RF28: `{ tipo, quantidade?, sentido?, local_destino?, data, motivo }` |
| POST   | `/api/itens`      | administrador | `{ nome, categoria, unidade, unidade_outra?, localizacao, quantidade_inicial }` |
| PUT    | `/api/itens/:id`  | administrador | `{ nome, categoria, unidade, unidade_outra? }` (saldo e localização mudam só por movimentações) |
| DELETE | `/api/itens/:id`  | administrador | exclui; se houver movimentações além do saldo inicial, apenas desativa (`data.resultado`: `excluida` \| `desativada`) |

- `categoria`: `semente`, `adubo`, `ferramenta`, `equipamento` ou `outro` (RF26). `localizacao`: `deposito`, `galpao` ou `area_livre` (RF27), sem relação com as estufas.
- `unidade`: `unidade`, `pacote`, `saco`, `caixa` (quantidades inteiras), `kg`, `g`, `l`, `ml` ou `outro` (até 3 casas). Com `outro`, `unidade_outra` traz o texto digitado (até 20 caracteres); nas demais, é `null`. Valide quantidades com `validarQuantidade(valor, campo, unidade)` de `item.service.ts`, que aplica essa regra; a tabela de casas (`CASAS_UNIDADE`) existe igual no backend (`interface/item.ts`) e no frontend (`types/index.ts`). Trocar para uma unidade inteira é recusado se o saldo atual for fracionado.
- `quantidade_inicial`: maior ou igual a zero, com as casas permitidas pela unidade. Não é guardada no item: vira a primeira movimentação (`entrada` com `moin_inicial = true`, motivo "Saldo inicial"). Zero não gera movimentação.
- **Movimentações (RF28):** `entrada` e `saida` com `quantidade` (casas da unidade); `ajuste` com `quantidade` e `sentido: aumento|reducao`; `transferencia` com `local_destino`, que **move o item inteiro**: grava a origem (local atual), o destino e o saldo como quantidade movida, e atualiza `item_localizacao`. A `data` não pode ser futura nem anterior ao cadastro do item; o `motivo` é obrigatório; o responsável é o usuário logado.
- **Saldo nunca negativo:** a movimentação trava o item (`FOR UPDATE`), confere o saldo final e, depois de gravar, o saldo acumulado em cada data. Uma saída com data retroativa que deixaria o saldo negativo no meio do histórico é recusada.
- O saldo (RF29) vem sempre da view `vw_item_saldo`, que soma as movimentações de `moin_movimentacao_inventario`. Entradas somam, saídas subtraem, ajustes somam com sinal e transferências não alteram o saldo.
- Os métodos de `ItemService` (`criar`, `atualizar`, `excluir`) aceitam uma transação já aberta, para operações que precisem criar ou alterar itens junto com outros dados.

`GET /health` verifica se a API está no ar.

### Perfis de acesso

| Tipo | Perfil         | Permissões |
|------|----------------|------------|
| 1    | Administrador  | cadastra e edita tudo, gerencia usuários, aprova solicitações (RF33) |
| 2    | Usuário comum  | apenas visualiza; as alterações são feitas por um administrador (RF34) |

Usuários não são excluídos, apenas desativados, preservando o histórico (RF36). Um usuário desativado perde o acesso imediatamente, mesmo com token válido.

## Como adicionar um novo módulo

Exemplo: espécies. Use o módulo de **estufas** como implementação de referência: ele segue todos os padrões abaixo.

**Backend**
1. `src/migration/V3_especies.sql` com a tabela (número combinado com o grupo).
2. `src/interface/especie.ts` com os tipos.
3. `src/service/especie.service.ts` com as consultas e validações. Erros de negócio: `throw new AppError('mensagem', status)`.
4. `src/controller/especie.controller.ts` → `try { ... } catch (error) { responderErro(res, error, 'Erro ao ...') }`. Registre alterações com `LogService.registrar(...)` (histórico de ações, RF44).
5. `src/routes/especie.router.ts`: leitura com `authenticate` + `authorizeAll`; escrita com `authenticate` + `authorizeAdmin`.
6. Registre o router em `src/index.ts` (`app.use('/api/especies', especieRouter)`).

**Frontend**
1. Tipos em `src/types/` e chamadas em `src/services/especieService.ts` (use a instância `api`).
2. Páginas em `src/pages/` e rotas em `src/App.tsx` (formulários de cadastro dentro de `<AdminRoute>`).
3. Botões e colunas de alteração dentro de `<AdminOnly>`.
4. Link no menu: array `NAV_ITEMS` em `src/components/AppHeader.tsx`, e `to` no card do módulo em `src/pages/Inicio.tsx`.
5. Após cada operação, `useToast().sucesso(...)` / `.erro(...)` (RF46). Exclusões passam por `<ConfirmModal>` (RF45).

### Padrões obrigatórios

Problemas que já apareceram em revisões de código. Siga desde o início para não repetir as mesmas correções.

**Números (medidas, quantidades, valores)**
- **Backend:** valide com `validarDecimal(valor, 'Campo', { max, casas, permitirZero })` de `src/utils/validacao.ts`. Não use `Number(valor)` direto: ele aceita `"0x10"`, `"1e2"` e `[5]`. Defina `max` de forma que o valor caiba na coluna `NUMERIC`.
- **Inteiros** (quantidade de plantas): `validarInteiro(valor, 'Campo', { max, permitirZero })`. **Ids escolhidos em formulários** (estufa, espécie): `validarIdInformado(valor, 'Selecione a estufa')`. Os dois recusam `"1e2"`, `"0x10"` e decimais.
- **Frontend:** use `<CampoDecimal>` (`src/components/CampoDecimal.tsx`), nunca `<Form.Control type="number">`: em alguns navegadores ele aceita letras e não tem vírgula decimal. Guarde o texto no estado e converta com `textoParaDecimal()` ao enviar; ao editar, preencha com `decimalParaTexto()`.
- **Valores calculados** (área, totais): não multiplique ou some decimais em ponto flutuante para exibir (`0.5 * 2.01` dá `1.00499…`). Use `multiplicarDecimal()` (mesma função no back e no front), que arredonda igual ao `NUMERIC` do banco. Somas: em centésimos (`Math.round(v * 100)`).
- **Colunas calculadas** (`GENERATED`): o arredondamento pode zerar o resultado mesmo com entradas positivas (`0,05 × 0,05 = 0,00`). Coloque `CHECK` no resultado também e valide no service com a mesma conta.

**Textos**
- Use `validarTexto(valor, 'Campo', max)`: tira espaços extras e respeita o `VARCHAR`. Mensagens no formato "Preencha o campo X" / "O campo X deve…", que não dependem do gênero da palavra.
- Campos opcionais: `validarTextoOpcional(valor, 'Campo', max)` devolve `null` quando vazio (no banco, `NULL`, nunca texto vazio). Textos de várias linhas (observações, instruções): `validarTextoLongo(valor, 'Campo', { max, obrigatorio })`, que preserva as quebras de linha; exiba-os com a classe `texto-longo`.
- Nome/identificação únicos: índice único com `LOWER(...)` (e `WHERE <prefixo>_ativo` se o registro puder ser desativado). Faça a checagem antecipada no service para a mensagem clara e traduza o erro `PG_ERRO.UNIQUE_VIOLATION` (de `src/utils/db-errors.ts`) para 409, pois duas requisições simultâneas passam pela checagem.
- Listagens por nome: `ORDER BY <coluna> COLLATE ordem_natural` ("Estufa 2" antes de "Estufa 10"). A collation é criada na V2.
- Buscas por nome: `sem_acento(<coluna>) LIKE '%' || sem_acento($1) || '%'`, com o termo passado por `termoBusca()` (de `service/busca.service.ts`, que trata `%` e `_` como texto). Assim "feijao" encontra "Feijão" (RF68). Crie o índice de trigramas da coluna como na V10. Não use `ILIKE` direto.

**Datas**
- Datas sem horário (`YYYY-MM-DD`, vindas do corpo da requisição ou de `<input type="date">`) não devem passar por `new Date(texto)`: ele lê o texto como meia-noite UTC, que no fuso do servidor (`America/Sao_Paulo`) ainda é o dia anterior. Valide com `validarData(valor, 'Campo', { permitirFutura, minima })` de `src/utils/data.ts`, que devolve o texto pronto para gravar, e use `hoje()` para a data atual. Nas consultas, selecione as colunas `DATE` como texto (`<coluna>::text AS data`): assim a API sempre responde `YYYY-MM-DD`, e o frontend formata com `formatarData()`. Os helpers de `src/utils/estacao.ts` aceitam o texto direto.
- Para o **dia de um timestamp** (ex.: `criado_em`), use `diaLocal(timestamp)` de `frontend/src/utils/data.ts`. Não use `.slice(0, 10)`: ele dá o dia em UTC, que depois das 21h de Brasília já é o dia seguinte.

**Imagens (uploads)**
- Use o middleware `uploadImagem('campo', obrigatorio)` de `src/middleware/upload.middleware.ts`, **depois** de `authenticate`/`authorizeAdmin`. Ele aceita JPG, PNG e WEBP de até 5 MB (RF43), confere a assinatura do arquivo (o tipo enviado pelo navegador pode ser falso) e, com o `sharp`, grava a foto em WEBP (até 1600 px) e a miniatura `<uuid>_mini.webp` (até 400 px), com a orientação corrigida e **sem os metadados do aparelho** (EXIF, inclusive GPS — RF50). Em `req.file.filename` fica o nome da foto gravada. As imagens ficam em `/uploads/<arquivo>`: proxy no Vite e no Nginx (`location ^~ /uploads/`, com `client_max_body_size`) e volume `uploads` no `docker-compose.yml`.
- Grave no banco só o nome do arquivo (com `CHECK` do formato UUID) e devolva a URL `'/uploads/' || <coluna>` e a da miniatura (nas listas e prévias, use sempre a miniatura). Fotos de antes da issue 27 (jpg/png) não têm miniatura: a API devolve a própria foto.
- Se a operação falhar depois do upload, apague o arquivo com `removerUpload(req.file?.filename)` no `catch` do controller. Ao excluir o registro, apague o arquivo **depois** do commit.
- Para **exibir** fotos, use miniaturas que abrem o `<VisualizadorFotos>` (tela cheia, legenda, navegação, zoom e, com `especiesComparacao`, o botão "Comparar" com as referências — RF51, RF52); para várias fotos com data e condição, a `<GaleriaFotos>`. Não abra a foto numa aba nova.
- No frontend, use o `<SeletorFoto>` (`src/components/SeletorFoto.tsx`): ele oferece galeria e, no celular, câmera (RF48), e entrega a foto já reduzida no navegador por `prepararImagem()` (`src/utils/imagem.ts`), porque fotos de celular passam de 5 MB (RF47). Envie com `FormData`.

**Exclusão de registros com histórico**
- Verificação + exclusão rodam numa única transação (`db.tx`), com a linha travada (`SELECT ... FOR UPDATE`). Sem isso, um registro vinculado criado entre a verificação e o `DELETE` escapa da regra.
- Se o registro ainda é referenciado (histórico), não apague: desative (`<prefixo>_ativo = false`). Detecte com `PG_ERRO.FOREIGN_KEY_VIOLATION` dentro de uma sub-transação (`t.tx(...)`, que vira `SAVEPOINT`), para a transação principal continuar utilizável.
- Registros desativados somem das listagens e retornam 404 no detalhe e na edição.
- **Do outro lado:** ao gravar um registro que aponta para outro que pode ser excluído ou desativado (ex.: semeadura → estufa e espécies), confira que ele está ativo e trave a linha com `SELECT ... WHERE <prefixo>_ativo FOR KEY SHARE`, na mesma transação. A exclusão (que usa `FOR UPDATE`) espera, e o registro novo não fica ligado a algo desativado entre a checagem e o `INSERT`.

**Telas**
- Formulário de edição: se o carregamento falhar (404, registro excluído), mostre só o erro e um link de volta, nunca o formulário vazio.
- Valores calculados pelo banco aparecem como prévia no formulário, com a mesma conta do banco.
- **Celular primeiro** (o sistema é usado em campo, pelo celular): confira toda tela em 360 px de largura.
  - Listas e tabelas com 4 colunas ou mais: `className="tabela-cartoes"` na `<Table>`, `data-label="Rótulo"` em cada `<td>`, `cartao-titulo` na primeira célula e `cartao-acoes` na dos botões. No celular, cada linha vira um cartão, sem rolagem horizontal.
  - Janelas com formulário: `<Modal centered fullscreen="sm-down">` (tela cheia no celular).
  - Links novos do menu entram em `NAV_ITEMS` (`AppHeader`): no celular eles aparecem no menu recolhido (☰).

**Dependências entre issues**
- Regra que depende de um módulo ainda inexistente: implemente a estrutura completa (transação, mensagens, chamada) e deixe só a consulta como `TODO(#issue)`, com um exemplo do que deve ser feito.

### Requisitos gerais (Definition of Done)

Todo módulo deve atender aos requisitos gerais do Quadro 8 antes do merge. O checklist está no [template de PR](.github/pull_request_template.md).

| Requisito | Como atender |
|-----------|--------------|
| **RF42** — Validar dados obrigatórios | Validar no service com `validarTexto` / `validarDecimal` ou `throw new AppError('mensagem clara', 400)` e reforçar no banco com `NOT NULL` e `CHECK` (medidas e quantidades nunca negativas, inclusive em colunas calculadas). No front, `required` nos campos e `<CampoDecimal>` para números. |
| **RF44** — Histórico de ações | `LogService.registrar({ idUsuario, acao, entidade, entidadeId, descricao, ip })` em toda operação que altera dados. |
| **RF45** — Exclusão com confirmação | `<ConfirmModal>` antes de toda exclusão, desativação ou encerramento. |
| **RF46** — Mensagens de resultado | `useToast().sucesso(...)` / `useToast().erro(mensagemErro(err, '...'))` após cada operação. |

RF43 (validação de imagens) vale para todo upload; a infraestrutura é criada na issue de fotos de referência.

## Fluxo de contribuição

A branch `main` é protegida: ninguém além do administrador do repositório faz push direto nela.

1. Escolha uma issue e atribua-a a você.
2. Crie uma branch a partir da `main` atualizada, com o número da issue no nome:
   ```bash
   git checkout main && git pull
   git checkout -b feat/1-cadastro-estufas
   ```
3. Faça commits pequenos e descritivos (ex.: `feat: cadastro de estufas`, `fix: ...`, `docs: ...`).
4. Envie a branch e abra um pull request para a `main`. Preencha o template, incluindo `Closes #<número da issue>` e o checklist de requisitos gerais.
5. O PR precisa da aprovação do code owner (@davi-marangoni) para o merge. Novos commits depois da aprovação exigem uma nova aprovação, e todas as conversas da revisão precisam estar resolvidas.
