# Revisão dos requisitos

O que muda no documento do projeto de extensão (*Gestão Digital para Hortos Botânicos*) com a decisão de **não desenvolver o bot de WhatsApp**. As consultas e os registros que seriam feitos pelo bot passaram para o sistema web, que agora funciona também no celular.

Este arquivo segue a ordem das seções do documento. Marcações:

- 🟢 **Novo**: acrescentar ao documento.
- 🟡 **Alterar redação**: trocar o texto existente.
- 🔴 **Remover**: retirar do documento.

| Resumo | Quantidade |
|--------|-----------|
| Requisitos novos (RF47 a RF72) | 26 |
| Requisitos com redação alterada (RF33, RF34, RF35) | 3 |
| Requisitos do sistema web removidos (RF37 a RF41) | 5 |
| Requisitos do bot removidos (RFB01 a RFB33) | 33 |
| Requisitos não funcionais removidos (RNF03 a RNF10) | 8 |

As issues de cada requisito novo estão no GitHub: #27 a #33.

---

## 1. Decisões que motivam a revisão

- **Sem bot de WhatsApp.** O grupo decidiu não desenvolver o bot (issue #11, fechada). Toda a solução passa a ser o sistema web.
- **Usuário comum só visualiza.** Sem o bot, não há solicitações de alteração: o usuário comum consulta tudo pelo sistema web, e todas as alterações são feitas pelo administrador.
- **Consultas rápidas no sistema web.** O que o bot responderia (estufa, espécie, condição ruim, estoque, busca aproximada) passou para o painel inicial, as fichas e a busca do sistema web.
- **Uso no celular.** O sistema web foi adaptado ao celular, inclusive para tirar e enviar fotos de condição em campo.

---

## 2. Seção 4: introdução

🟡 **Alterar redação** do último período do texto da seção 4.

> **Antes:** "...a solução abrange um sistema web gerencial e um bot de WhatsApp voltado a consultas e solicitações rápidas pelos trabalhadores."
>
> **Sugestão:** "...a solução abrange um sistema web gerencial, adaptado também ao uso pelo celular, voltado à consulta rápida das informações pelos trabalhadores e à administração dos registros pela supervisão."

---

## 3. Seção 4.1: requisitos do sistema web

### Quadro 6, Usuários e perfis de acesso

🟡 **Alterar redação** de RF33, RF34 e RF35.

| ID | Requisito | Nova descrição |
|----|-----------|----------------|
| RF33 | Perfil administrador | O administrador deve poder cadastrar, editar e desativar usuários, cadastrar e editar estufas, espécies, semeaduras e itens de inventário, registrar as movimentações e a condição das plantas, e consultar o histórico de ações. |
| RF34 | Perfil usuário comum | O usuário comum deve poder visualizar todas as informações pelo sistema web, pelo computador ou pelo celular, sem alterar dados. As alterações são feitas pelo administrador. |
| RF35 | Cadastro de usuário | O administrador deve informar, ao cadastrar um usuário, nome, usuário de acesso e perfil. O número de WhatsApp é opcional e serve apenas como contato. |

No RF33 sai "aprovar ou rejeitar solicitações pendentes"; no RF34 sai "Alterações só podem ser solicitadas pelo bot, e passam por aprovação"; no RF35 o WhatsApp deixa de ser obrigatório.

### Quadro 7, Solicitações pendentes

🔴 **Remover** o quadro inteiro (**RF37 a RF41**). As solicitações existiam só para receber as alterações pedidas pelo bot.

Sugestão: manter a numeração dos demais requisitos e registrar numa nota que RF37 a RF41 foram retirados, para não renumerar o documento.

### Ajustes de redação recomendados

🟡 Decisões tomadas durante o desenvolvimento. Não mudam o escopo, mas deixam os requisitos coerentes com o que foi implementado.

| ID | O que acrescentar à descrição |
|----|-------------------------------|
| RF09 / RF10 | As estações consideradas são as do hemisfério sul: primavera de 22/09 a 20/12, verão de 21/12 a 19/03, outono de 20/03 a 20/06 e inverno de 21/06 a 21/09. |
| RF18 | Os motivos de ajuste são perda, entrega à prefeitura, correção de contagem e outro (com observação). Perda e entrega só reduzem a quantidade, que nunca fica negativa. |
| RF19 | O responsável pela mudança de estufa é o usuário que a registrou. |
| RF26 | A unidade de medida é escolhida numa lista (unidade, pacote, saco, caixa, kg, g, L, mL) ou informada livremente como "outra". Unidades contáveis só aceitam quantidades inteiras. |
| RF27 / RF28 | A transferência move o item inteiro para outro local. A localização do item só muda por transferência, para ficar registrada no histórico. |
| RF43 | Formatos aceitos: JPG, PNG e WEBP, com até 5 MB (fotos maiores, como as de celular, são reduzidas automaticamente antes do envio; ver RF47). |

---

## 4. Seção 4.1: quadros novos

🟢 **Novo.** Os quadros abaixo entram no fim da seção 4.1, depois do Quadro 8 (Requisitos gerais). A numeração dos quadros deve ser refeita conforme a posição final no documento (os quadros do bot saem).

### Quadro – Requisitos funcionais: Fotos pelo celular

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF47 | Fotos do celular | O sistema deve aceitar fotos tiradas pela câmera do celular, reduzindo-as automaticamente antes do envio, sem que o usuário precise editar a imagem. |
| RF48 | Tirar foto pelo sistema | No celular, o envio de foto deve oferecer a opção de abrir a câmera diretamente, além de escolher da galeria. |
| RF49 | Miniaturas | O sistema deve gerar uma versão reduzida de cada foto para as listas e prévias, e uma versão para visualização em tela cheia. |
| RF50 | Privacidade das fotos | As fotos devem ser gravadas sem os metadados do aparelho, em especial a localização (GPS), e com a orientação corrigida. |

*Fonte: Elaborado pelos autores (2026).*

### Quadro – Requisitos funcionais: Visualização de fotos

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF51 | Visualizador de fotos | Ao tocar numa foto, o sistema deve abri-la em tela cheia dentro da página, com legenda (data, classificação, observação, responsável), navegação entre as fotos do conjunto e zoom. |
| RF52 | Comparar com as referências | Ao abrir a foto de um registro de condição, o sistema deve permitir vê-la lado a lado com as fotos de referência "boa" e "ruim" da espécie. Quando a semeadura tiver mais de uma espécie, o usuário escolhe a espécie. |
| RF53 | Evolução da semeadura | A semeadura deve ter uma galeria com todas as fotos de condição em ordem cronológica, para acompanhar a evolução das plantas. |
| RF54 | Fotos recentes da espécie | A ficha da espécie deve exibir, além das referências, as fotos de condição mais recentes das semeaduras ativas daquela espécie. |

*Fonte: Elaborado pelos autores (2026).*

### Quadro – Requisitos funcionais: Uso no celular

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF55 | Menu no celular | Em telas pequenas, o menu principal deve ficar recolhido num botão e abrir como painel, com todas as opções acessíveis com um toque. |
| RF56 | Listas no celular | Em telas pequenas, as listas (estufas, espécies, semeaduras, inventário) devem ser exibidas em cartões legíveis, sem rolagem horizontal. |
| RF57 | Toque confortável | Botões e links de ação devem ter área de toque adequada para uso com o dedo, e as janelas de cadastro devem caber na tela do celular. |
| RF58 | Atalho na tela inicial | O sistema deve poder ser adicionado à tela inicial do celular e abrir como um aplicativo, sem funcionamento offline. |

*Fonte: Elaborado pelos autores (2026).*

### Quadro – Requisitos funcionais: Painel inicial

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF59 | Semeaduras que precisam de atenção | A página inicial deve listar as semeaduras ativas cuja condição mais recente é ruim, com estufa, data, espécies e a miniatura da última foto. |
| RF60 | Acompanhamento pendente | A página inicial deve listar as semeaduras ativas sem registro de condição há mais de 15 dias (ou sem nenhum registro desde a semeadura). |
| RF61 | Cultiváveis agora | A página inicial deve informar a estação atual e as espécies cultiváveis nela. |
| RF62 | Resumo das estufas | A página inicial deve mostrar, para cada estufa, o total de plantas, as semeaduras ativas e quantas estão em condição ruim, com acesso aos detalhes. |
| RF63 | Inventário zerado | A página inicial deve listar os itens de inventário com saldo zero. |

*Fonte: Elaborado pelos autores (2026). O prazo de 15 dias do RF60 deve ser confirmado com a supervisora do horto.*

### Quadro – Requisitos funcionais: Fichas da espécie e da estufa

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF64 | Semeaduras da espécie | A ficha da espécie deve listar as semeaduras ativas que contêm a espécie, com data, estufa, quantidade atual da espécie, condição atual e a miniatura da última foto. |
| RF65 | Procedimentos em destaque | A ficha da espécie deve mostrar um resumo dos procedimentos, com a opção de expandir o texto completo, para leitura rápida no celular. |
| RF66 | Última foto nas semeaduras da estufa | Na página da estufa, cada semeadura deve exibir a miniatura da foto de condição mais recente. |

*Fonte: Elaborado pelos autores (2026).*

### Quadro – Requisitos funcionais: Busca

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF67 | Busca global | O cabeçalho deve ter um campo de busca que encontre estufas, espécies (nome popular e científico) e itens de inventário, com os resultados agrupados por tipo e acesso direto ao detalhe. |
| RF68 | Busca sem acentos | Todas as buscas do sistema devem ignorar acentos e maiúsculas ("feijao" encontra "Feijão"). |
| RF69 | Sugestões aproximadas | Quando a busca não encontrar nada, o sistema deve sugerir até três nomes parecidos ("alfase" → "Alface"). |

*Fonte: Elaborado pelos autores (2026).*

### Quadro – Requisitos funcionais: Histórico de ações

| ID | Requisito | Descrição |
|----|-----------|-----------|
| RF70 | Consultar histórico de ações | O administrador deve poder consultar o histórico de ações, com data e hora, usuário, ação e descrição, do mais recente ao mais antigo, com paginação. |
| RF71 | Filtrar histórico | O histórico deve permitir filtrar por usuário, por módulo (estufa, espécie, semeadura, item, usuário) e por período. |
| RF72 | Histórico do registro | As páginas de detalhe (estufa, espécie, semeadura, item) devem oferecer, ao administrador, o histórico de ações daquele registro. |

*Fonte: Elaborado pelos autores (2026).*

---

## 5. Seção 4.2: requisitos do bot de WhatsApp

🔴 **Remover** a seção inteira (Quadros 9 a 14, **RFB01 a RFB33**). As consultas e os registros que seriam feitos pelo bot foram absorvidos pelo sistema web, conforme a correspondência abaixo, que pode entrar no texto como justificativa da mudança.

| Bot (removido) | Onde ficou no sistema web |
|----------------|---------------------------|
| RFB05 a RFB07 | Uso no celular, com menu e listas adaptados (RF55 a RF58), e busca (RF67). |
| RFB09 | Página da estufa (RF04, RF05, RF66) e resumo das estufas no painel (RF62). |
| RFB10 | Ficha da espécie com as semeaduras ativas e a condição de cada uma (RF13, RF64, RF65). |
| RFB11 | Alerta de período (RF10) e "cultiváveis agora" no painel (RF61). |
| RFB12 | Semeaduras em condição ruim no painel (RF59) e filtro na listagem (RF25). |
| RFB13 | Inventário com saldo e localização (RF30) e itens zerados no painel (RF63). |
| RFB14 | Sugestões de nomes parecidos (RF69). |
| RFB15 a RFB19 | Registros feitos pelo administrador no sistema web (RF16, RF18, RF19, RF21, RF28). |
| RFB20 | Fotos enviadas pelo celular (RF47, RF48). |
| RFB21 a RFB33 | Deixam de existir: eram regras do fluxo de conversa e das solicitações do bot. As validações equivalentes (quantidades, saldo, referências ativas) já estão no sistema web (RF42). |

---

## 6. Seção 4.3: requisitos não funcionais

| ID | Situação | Nova redação ou motivo |
|----|----------|------------------------|
| RNF01 | 🟡 Alterar redação | "O sistema registra as ações dos usuários com data, hora, usuário e descrição, consultáveis pelo administrador (RF70)." |
| RNF02 | 🟡 Alterar redação | "O número de WhatsApp é opcional e usado apenas como contato. As fotos são gravadas sem a localização do aparelho (RF50)." |
| RNF03 a RNF10 | 🔴 Remover | Tratavam da disponibilidade, do número dedicado, da sessão, das versões e da hospedagem do bot. |

---

## 7. Seções 5 e 8

### Seção 5, Atividades e metodologia

- 🟡 **Item 4:** "Construção incremental do sistema web..." (sai "e do bot de WhatsApp").
- 🟡 **Item 5:** "...por meio do sistema web, voltado à visualização geral, à administração dos registros e à consulta rápida em campo pelo celular." (sai a descrição do bot).

### Seção 8, Recursos e cuidados necessários

- 🔴 Remover o recurso "Número de WhatsApp exclusivo do projeto e máquina conectada para execução da sessão do bot".
- 🟡 **Item LGPD:** "Uso do número de WhatsApp apenas como contato opcional dos usuários; fotos registradas no sistema gravadas sem metadados de localização (RF50); acesso restrito a usuários autenticados."
- 🟡 **Item de aprovação institucional:** retirar as referências a RNF06 e RNF07 (operação do bot como prova de conceito) e, se o grupo quiser, manter apenas a ciência da supervisora sobre o uso do sistema web.

---

## 8. Pontos a confirmar com a supervisora

- Prazo para uma semeadura ser considerada "sem acompanhamento" (RF60): 15 dias foi a sugestão adotada (constante `DIAS_SEM_ACOMPANHAMENTO` em `backend/src/service/painel.service.ts`).
- Se a lista de unidades de medida (RF26) cobre o que o horto usa (`UNIDADES_ITEM` em `backend/src/interface/item.ts` e `frontend/src/types/index.ts`).
