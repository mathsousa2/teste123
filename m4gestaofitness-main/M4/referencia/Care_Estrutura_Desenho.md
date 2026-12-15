---
tipo: referencia
area: care
---

# M4 Care › ESTRUTURA — desenho da 2ª frente

> Versão 2 — 29/07/2026. Documento de desenho; nada construído ainda.
> Decisões desta rodada (Gustavo): ambientes **cadastrados** por unidade · primeiro caso = **estofado e etiqueta juntos** · organização por **categorias com responsável** · **GERAL** consolida só a Estrutura · **Limpeza fora** da fase 1 · "Máquinas" na lista dele = **acessórios**, não mecânica.

---

## 1. O problema que a Estrutura resolve

O Care tem hoje uma frente de verdade: **Equipamentos** — a mecânica da máquina, com preventiva, ocorrência, peça e técnico.

Mas nem tudo que aparece numa máquina é mecânica, e nem tudo que quebra é máquina. Estofado rasgado é serviço de estofador. Etiqueta descolando é serviço de gráfica. Painel de esteira é assistência do fabricante. E vazamento no vestiário não tem máquina nenhuma.

Hoje o sistema até percebe parte disso — o sintoma `estofado` marca "encaminhada à gestão" e **tira os botões do técnico** — mas não existe fila do outro lado. O chamado morre num limbo: o técnico não pode resolver e ninguém foi acionado.

A Estrutura é a frente que recebe tudo isso.

---

## 2. A decisão central: uma ocorrência só, com área

Pergunta em aberto desde a S32 — mesma linha de `care_occurrences` marcada com área, ou objeto separado?

**Decisão: a mesma linha, com área e categoria.**

O motivo é o pedido original do Gustavo — *"ao reportar, sincroniza com o Report da Estrutura"*. Com uma linha só, **não existe sincronização a fazer**: é o mesmo registro visto por duas telas. Duas tabelas criariam o problema de manter as duas iguais, e é aí que sistema apodrece.

O que se ganha de graça, reaproveitando a ocorrência que já existe:

- O **histórico da máquina continua inteiro** — conserto mecânico e troca de estofado na mesma linha do tempo, que é como a pessoa pensa.
- Vale para a Estrutura sem uma linha nova: **foto**, **fila offline**, **notificação**, **lixeira**, **auditoria**, **Refazer**, **ciclo de status** (aberta → avaliação → orçamento → aprovação → execução → concluída), **custo** e **pedido de peça**.
- O **status da máquina** continua calculado num lugar só. Sem duas fontes de verdade brigando sobre se a máquina está parada.

Mudanças no banco:

| Mudança | Para quê |
|---|---|
| `care_occurrences.area` — `equipamentos` \| `estrutura` | separa as frentes |
| `care_occurrences.category_id` — FK para `care_categories` | separa as filas dentro da Estrutura |
| `machine_id` passa a aceitar nulo | demanda predial não tem máquina |
| `place_id` — FK para `care_places` | demanda predial tem lugar |
| trava: exatamente **um** entre `machine_id` e `place_id` | nunca uma ocorrência órfã ou ambígua |

---

## 3. Categorias, não frentes

Sete frentes seriam sete telas iniciais, sete filas, sete concessões de papel — e um gerente que cuida de três trocaria de contexto o dia inteiro. **Categoria é filtro dentro de uma fila só.**

O que denuncia que é categoria é o próprio **GERAL** pedido pelo Gustavo: consolidado é fácil quando tudo mora junto e difícil quando mora em sete lugares.

**GERAL não é categoria — é a visão sem filtro.** Nenhuma demanda nasce classificada como "geral". Alcance decidido: **consolida a Estrutura**, não as máquinas (a mecânica tem ciclo próprio e continua na frente Equipamentos).

### Categorias de fábrica

| Categoria | Cobre | Quem costuma resolver |
|---|---|---|
| **Infraestrutura** | piso, parede, forro, telhado, vidro, marcenaria, pintura | pedreiro, pintor, marceneiro |
| **Elétrica** | tomada, iluminação, quadro, disjuntor | eletricista |
| **Hidráulica** | vazamento, entupimento, louça, metais, caixa d'água | encanador |
| **Segurança, TI e Eletrônicos** | câmera, alarme, controle de acesso, catraca, rede, som, TV | prestador de TI/segurança |
| **Acessórios de máquina** | estofado, etiqueta, botões e painel, outros | estofador, gráfica, assistência do fabricante |

**Limpeza ficou de fora** por decisão do Gustavo — e o motivo técnico confirma: limpeza é majoritariamente **rotina** (checklist, ronda, reposição), que se parece com preventiva e não com chamado. Construída como fila, receberia três chamados por mês e pareceria inútil.

**Categoria é cadastro, não código.** As cinco acima entram como padrão de fábrica, mas ficam numa tabela editável. Quando a rede crescer e você quiser desmembrar "Segurança, TI e Eletrônicos" em duas — e uma hora vai querer — é tela, não build.

### O critério de fronteira com Equipamentos

Não é "estético × mecânico". É **quem resolve**:

> Se o técnico de equipamentos resolve com uma peça, é **Equipamentos**.
> Se precisa de terceiro — estofador, gráfica, assistência —, é **Acessórios**.

Aplicando aos sintomas que já existem no Report:

| Sintoma | Vai para |
|---|---|
| Estofado rasgado/solto | Estrutura › Acessórios |
| Etiqueta danificada ou ausente *(novo)* | Estrutura › Acessórios |
| Botões/painel sem resposta *(novo)* | Estrutura › Acessórios |
| Pegada solta/ressecada, carenagem | **Equipamentos** — o técnico troca com peça |
| Barulho, peça solta, movimento seco, cabo, pino, bateria… | **Equipamentos** |

---

## 4. O responsável — quem é acionado na abertura

Cada categoria tem responsável **por unidade**. É o que faz a demanda encontrar dono sem depender de alguém lembrar de avisar.

**Dois tipos de responsável**, porque boa parte deles não é usuário do app:

- **Interno** — gente da equipe, com conta. Recebe o chamado dentro do app e no WhatsApp, e trabalha o ciclo normalmente.
- **Externo** — prestador terceirizado (eletricista, estofador, gráfica). **Não tem conta.** Recebe por WhatsApp ou e-mail com a foto, a descrição e um link público de leitura. Quem move o chamado no sistema é a gestão da unidade.

O cadastro de prestador externo é **o mesmo cadastro de fornecedor** da biblioteca de materiais (seção 6). Quem fornece o material do vestiário costuma ser quem conserta o vestiário.

**Escada de acionamento**, porque unidade pequena não tem uma pessoa por categoria:

> responsável da categoria **naquela unidade** → responsável da categoria **na rede** → **gestão da unidade**

Nunca fica sem dono.

**Prazo padrão por categoria.** Vazamento e etiqueta descolando não têm a mesma urgência. Cada categoria carrega um prazo de referência; a fila se ordena sozinha e o GERAL passa a mostrar o que está estourando, em vez de uma lista por data.

---

## 5. Ambientes — a âncora do predial

Escolha do Gustavo: **cadastro por unidade**, no espírito das máquinas.

`care_places`: unidade, nome, tipo, ordem. Tipos de fábrica: **recepção · vestiário · sala de treino · área externa · administrativo · circulação · área técnica**.

O ganho é o mesmo do código da máquina: **histórico por lugar**. "Quantas vezes o vestiário masculino deu problema esse ano" vira pergunta respondível em vez de chute — com texto livre nunca existiria.

Cada academia cadastra os seus, porque unidade tem lugar que outra não tem. QR na parede do ambiente é possível depois, reaproveitando o mesmo gerador de etiqueta — **não é da fase 1**.

---

## 6. Biblioteca de materiais e conjuntos

Ideia do Gustavo, e ela tem três camadas com custos bem diferentes. O valor está nas duas primeiras.

### 6.1 Biblioteca de materiais — cadastro puro, valor alto

Quando quebra algo hoje, alguém tira foto, manda no grupo, pergunta que peça é, liga para dois fornecedores e descobre que a cor saiu de linha. Com a biblioteca a resposta é imediata.

O cadastro precisa nascer **pensado para compra**, não para descrição. Nome e foto não bastam:

- referência do fabricante · dimensão · cor/acabamento
- **unidade de venda** (a peça? a caixa com 2,2 m²?)
- fornecedor com contato · último preço e data
- **data de instalação e prazo de garantia**

O último campo é o que responde *"isso é gasto meu ou é chamado de garantia?"* — pergunta que vale dinheiro de verdade em piso, ar-condicionado e louça.

### 6.2 Material ↔ ambiente — o que vira operação

"A parede sul do vestiário masculino tem esse revestimento; o piso da sala de musculação é esse." É o que transforma *"quebrou uma telha"* em *"compre três peças da referência X no fornecedor Y"*.

### 6.3 Conjuntos — catálogo de rede

A parte mais estratégica da ideia. Se *"vestiário masculino padrão M4"* é um conjunto — revestimento, louça, metais, divisórias, com quantidades —, a Aricanduva e a Taipas **herdam o padrão** em vez de recomeçarem do zero. Isso é catálogo de rede, não cadastro de academia.

### 6.4 Como navegar nisso — e por que não 3D agora

O 3D interativo é sedutor e tem um problema que só aparece no segundo ano: **modelo desatualiza**. Reformou o vestiário, o modelo continua mostrando o antigo — e um 3D errado é pior que nenhum, porque as pessoas confiam nele. Modelar uma academia é serviço de arquitetura, e refazer a cada mudança também.

Ordem de custo, do mais barato ao mais caro:

1. **Lista por ambiente** — sai de graça com o cadastro.
2. **Planta 2D com pontos clicáveis** — o Care **já tem planta**: o mapa das máquinas roda sobre plantas por unidade e por piso, a estrutura existe e o gerente já sabe usar. Estender é barato e nasce familiar.
3. **Foto do ambiente com pontos marcados** — o ponto ótimo. O gerente fotografa com o celular e marca a parede, o piso, a louça. Cada ponto abre o material e o botão de solicitar manutenção. Qualquer pessoa atualiza em trinta segundos, e o técnico reconhece o lugar na hora — o que um 3D estilizado nem sempre entrega.
4. **3D** — fica para quando o cadastro já existir. Vira uma terceira forma de olhar o mesmo dado, não um projeto próprio.

### 6.5 O maior risco: cadastro que ninguém preenche

Se abrirmos uma tela pedindo para mapear a academia toda, ela fica vazia — e aí o sistema tem uma tela morta e perde credibilidade.

**Antídoto: cadastrar puxado pelo problema.** Ninguém mapeia de antemão. Na primeira vez que quebrar algo no vestiário, a demanda pergunta *"qual material é esse?"* e a pessoa cadastra ali, com o problema na frente, porque naquele momento ela **precisa** da informação. Em seis meses a biblioteca se monta sozinha, feita só do que realmente dá manutenção — que é justamente o que interessa. O que nunca quebra nunca precisou estar cadastrado.

---

## 7. Papéis e permissão

Nenhum papel novo. A `care_user_roles` **já tem a coluna `area`**, criada com padrão `equipamentos` justamente para este momento.

A mesma pessoa pode ser `tecnico` em equipamentos e nada em estrutura, ou `gerente_unidade` nas duas. O leque é o mesmo — gerente geral, gerente de unidade, líder, técnico, professor, estagiário — concedido por área.

Consequência prática: **quem tem acesso hoje continua vendo só Equipamentos**. Ninguém ganha a Estrutura por acidente; é concessão explícita, na mesma tela de usuários e convites.

---

## 8. As telas

A frente já é alcançável pelo menu do avatar ("Frente · Estrutura"), hoje caindo num "em breve" de 81 linhas.

**Início** — aberto, em execução, concluído no mês, e o que está fora do prazo. Mesma linguagem do Início de Equipamentos, para não parecer outro produto.

**Demandas (GERAL)** — a fila sem filtro, com chips de categoria para filtrar. Cada linha mostra a âncora: código e nome da máquina, ou o ambiente. Ordena por prazo estourando.

**Ambientes** — o cadastro (fase 2).

**Materiais** — biblioteca e conjuntos (fase 3).

**Histórico** — mesmo padrão de três abas construído em Equipamentos, adaptado.

**Detalhe que fecha o ciclo da etiqueta:** na demanda de etiqueta, o botão de resolver oferece **gerar a etiqueta daquela máquina** direto — o mesmo gerador que produz as 175, chamado para uma. O conserto é reimprimir e colar; não faz sentido a pessoa sair da tela, ir ao painel e filtrar. O sistema já sabe qual é.

---

## 9. Fases

**Fase 1 — o que nasce na máquina.** Área e categoria na ocorrência, roteamento por sintoma, categorias de fábrica com responsável e prazo, fila da Estrutura com GERAL, tela inicial, estofado e etiqueta funcionando ponta a ponta, e o técnico de equipamentos deixando de ficar no beco (passa a ver "Encaminhada à Estrutura" com o estado real).

**Fase 2 — predial.** Ambientes cadastrados, ocorrência sem máquina, infraestrutura, elétrica, hidráulica, segurança/TI. O `place_id` entra no banco já na fase 1, mesmo sem uso, para não precisar de migração depois.

**Fase 3 — materiais.** Biblioteca, vínculo com ambiente, conjuntos, foto com pontos. Cadastro puxado pelo problema desde o primeiro dia.

**Fase 4 — rotinas com prazo legal.** Extintores/AVCB, caixa d'água, dedetização — e a rotina de limpeza.

Essa última ficou de fora **de propósito**: não é ocorrência. Ninguém "reporta" que o extintor venceu. É calendário obrigatório, com vencimento, comprovante anexado e consequência jurídica se atrasar. Isso se parece muito mais com a **preventiva** — que já existe e funciona — do que com a ocorrência. Enfiar essas rotinas na fila de demandas deformaria as duas coisas. Quando chegar a vez, o caminho provável é estender o motor de preventiva.

---

## 10. O que decidir antes de construir

- **Nome dos chips novos** no Report: sugestão *"Etiqueta danificada ou ausente"* e *"Botões/painel sem resposta"*.
- **Estofado com interdição**: padrão continua ressalva (não para a máquina), com a interdição disponível para quem julgar risco. Confirmar.
- **Quem entra na Estrutura na RDP** — é o mesmo gerente, ou vai existir um responsável de manutenção predial?
- **Responsáveis externos** — quem são hoje, por categoria? (eletricista, encanador, estofador, gráfica, TI). Isso já dá para levantar antes do build.
- **Prazos padrão** por categoria — sugestão inicial: hidráulica 24 h, elétrica 24 h, segurança/TI 48 h, infraestrutura 7 dias, acessórios 7 dias.

