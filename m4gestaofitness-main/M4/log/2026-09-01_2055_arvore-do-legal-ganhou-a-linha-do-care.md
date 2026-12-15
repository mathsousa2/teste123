---
data: 2026-09-01T20:55:00Z
titulo: A árvore do M4 Legal ganhou a linha do M4 Care, o nível 3 deixou de ser tabela e o dinheiro entrou — e o layout que eu tinha dado por fechado não estava
estado: NO AR, e685af52
---

#### ⚠️ Erro meu, e é o que abre este registro

Às 20h eu escrevi que **«o layout do M4 Legal está fechado»**. O Gustavo respondeu:
*«não vamos falar de contrato agora, precisamos fechar o layout primeiro»*. Ele estava certo.

Eu tinha conferido o **cabeçalho** contra o mockup e concluído sobre **a tela inteira**. Quando fui
comparar mockup × produção item por item, faltavam seis coisas. ⭐ **É a mesma falha da S328:
declarar um inventário fechado tendo conferido uma parte dele.** Terceira ocorrência nesta semana.

---

#### ⭐ O que estava faltando, e por que a tela «não parecia o Care»

O pedido de 31/08 era manter a **identidade estrutural** do `CareUnitSelector`. A árvore tinha sido
construída com linhas de texto puro:

| | `CareUnitSelector` | árvore do Legal, antes |
|---|---|---|
| quadrado com ícone | **46×46, `rounded-xl`, ícone 26 px** | não existia |
| legenda | **12 px, embaixo do nome** | **na mesma linha, encostada à direita** |
| seta | 18 px | 16 px |
| espaçamento | `px-5 py-4`, `gap-4` | `px-4 py-3`, `gap-3` |

⭐ **O que estragava era a legenda encostada à direita.** Numa janela de 1519 px o olho atravessava
mais de mil pixels entre «Rio das Pedras» e «RDP · 2 contratos». Com a legenda embaixo do nome, a
sobra vai para depois do conteúdo e a largura deixa de incomodar.

#### A decisão sobre a largura, e o argumento que a fechou
O Gustavo escolheu **coluna cheia**, contra os 640 px do Care. O argumento: **o Care é um app de
celular**, com cabeçalho próprio e rotas achatadas; **o Legal mora no mesmo `AppShell` do Finance**,
cujas telas são de largura cheia. Uma coluna estreita faria do Legal o módulo estranho.

> ⭐ **O que se copia do Care é a LINHA, não a largura da coluna.**

#### O nível 3: o mockup de comparação, e a forma escolhida
Antes de decidir, foi feito um **mockup de comparação** com três formas e dados reais do banco.
Ele mediu um custo que nenhuma leitura de código teria mostrado: **na coluna de 640 px o nome do
arquivo é cortado** (`Aditivo - R…`), porque os cinco comandos ocupam a direita. O Gustavo escolheu
**B — lista que abre — com selo de posição e coluna cheia**.

⭐ **A forma B não perde nada:** o `<DocumentosDaCadeia />` já fazia exatamente isso dentro da
tabela. Ele **mudou de casca, não de função** — nenhuma linha dele foi tocada.

⏳ **Duas colunas saíram de propósito**, e está registrado como decisão: **«Cadastro»**
(`extraLabel`) e **«Enviado»** (`createdAt`). As duas continuam na ficha.

---

#### 🔴 Um «não sei» disfarçado de «não há», encontrado no caminho

A policy `extras_read` exige papel do **M4 Finance** (`admin`, `manager`, `viewer` ou
`socio_investidor`) mais `can_access_unit`. E o `listContratos` lia `extras` **sem conferir o erro**:

```ts
const { data: extras } = await context.supabase.from("extras").select("id, label")…
```

**Um usuário só do M4 Legal não lê `extras` nenhum** — e a coluna «Cadastro» mostrava **«—»**, como
se não houvesse cadastro, quando a verdade era «não consegui saber».

⚠️ **O Leandro escapa por acidente:** ele também é `socio_investidor` no Finance, com `ari, rdp, tai`
em `user_units`. **O primeiro advogado que entrar sem papel do Finance cai nisso.** Corrigido: o erro
é capturado, `valorMensal` e `extraLabel` viram `null`, e a tela diz «valor não sei».

---

#### ⭐ O agente me corrigiu, e ele estava certo

O prompt mandava: soma desconhecida → legenda **sem valor nenhum**. O agente escreveu
**«valor não sei»**.

> **Omitir aproxima de «não há»; «não sei» diz a verdade.** É a mesma regra da `EtiquetaPendencia`.
> Mantido como ele fez, e escrito no L61b para não ser desfeito.

---

#### O que foi ao ar

**L61** (`b3d8f38e`, dois arquivos) — a linha do Care nos três níveis, o nível 3 virando lista que
abre, o valor mensal vindo de `extras.monthly_value`, e as datas dos documentos
(`legal_documentos.data_documento`, que o leitor extraiu **com citação**: *«São Paulo, 01 de novembro
de 2024»*, página 17).

**L61b** (`e685af52`, um arquivo) — quatro coisas que o L61 não fez:
- os rótulos **«Unidades»** e **«Categorias de contrato»** (o agente criou o componente e usou só no
  nível 3, com «Contratos», que eu não pedi e que **duplicava** a caixa CONTRATOS da faixa logo
  acima — saiu);
- o fecho **«— as unidades do seu acesso»**;
- ⭐ **a linha morta não parecia morta:** Aricanduva, Taipas e Franquia saíam com o ícone no **azul
  cheio**, porque o `text-muted-foreground` não alcança uma cor inline. Agora a linha inteira tem
  `opacity-45`.

#### Medido em produção
```
/legal/contratos              →  UNIDADES · Aricanduva ▒ · Rio das Pedras 13 POR CONFERIR
                                 RDP · 2 contratos · R$ 50.000,00/mês · Taipas ▒
                                 subtítulo: «… Taipas — as unidades do seu acesso»
?unidade=rdp                  →  CATEGORIAS DE CONTRATO · Locação (2 contratos · R$ 50.000,00/mês)
                                 · Franquia ▒
?unidade=rdp&categoria=locacao →  sem rótulo; ESTACIONAMENTO «Contrato 13/02/2026 · 8 páginas ·
                                 R$ 12.000,00/mês» e ACADEMIA «Contrato 01/11/2024 · Aditivo
                                 05/05/2025 · 23 páginas · R$ 38.000,00/mês»
```
E os dois cliques fazem coisas diferentes: a linha abre o documento com Ver/Baixar/Reenviar/
Devolver/Remover; o nome leva a `/legal/contratos/72e1ec95-…`, o id da ACADEMIA no banco.

---

#### 🔴 O defeito que a medição achou depois de publicar: a legenda some no celular

Com o corpo estreitado a **390 px**, a legenda tem **212 px** de espaço:

| linha | precisa | cabe | mostra |
|---|---|---|---|
| ESTACIONAMENTO | **390 px** | 212 | ~54 % |
| ACADEMIA | **562 px** | 212 | ~38 % |
| Rio das Pedras (nível 1) | — | 212 | cortada |

⭐ **O valor está no FIM da legenda, então é a primeira coisa a sumir.** No celular do Diretor o
dinheiro — que foi o objeto dos dois últimos prompts — **nunca aparece**. Nada quebra
(`rolaLateral: false` nas duas linhas), mas o `truncate` corta no meio do número.

⚠️ **A medição é aproximada:** o `resize_window` não muda o viewport de renderização, então isto foi
feito estreitando o `body` por script. Direção certa, número aproximado.

#### ⚠️ Lição de método, terceira vez no mesmo dia
- **Uma aba aberta desde antes das publicações mostrava a tela velha** — «Contratos», faixa de 4
  caixas, tabela com coluna UNIDADE. É o service worker (`public/sw.js`). **Quem deixou o M4 Legal
  aberto continua vendo a versão anterior até recarregar.**
- **O preview levou mais de um minuto para reconstruir.** Às 20:44:29, 66 s depois do commit, a tela
  ainda era a antiga. Antes de dizer «não entrou», conferi: `serviceWorkers: []`, `caches: []` na
  origem do preview — **não era cache, era a build.** Recarreguei às 20:45 e estava tudo lá.

> ⭐ **Olhar cedo demais quase virou relatório errado três vezes hoje.** A regra que sobra: antes de
> dizer «não entrou», provar de onde vem o que está na tela.

---

#### ⏳ Fica aberto
- 🔴 **A legenda cortada no celular** — decisão pendente entre quebrar em duas linhas abaixo de `sm`
  ou pôr o valor no início da legenda.
- ⭐ **O selo azul de posição é a ÚLTIMA diferença entre a produção e o mockup aprovado.** Ele exige
  o L62: `posicao`, `tipo` e `descricao` em `legal_contratos`, o check de «outro», e o índice único
  (um primário e um secundário vivos por unidade e categoria; extras à vontade) — tudo já escrito no
  plano de 31/08. ⚠️ **Posição ≠ tipo:** o primário pode ser o estacionamento quando o prédio da
  academia é próprio.
- ⭐ **E o L62 traz a porta da franquia junto:** a posição «Extra» já prevê contrato **sem cadastro
  do Finance**, e `legal_contratos.extra_id` já é nulo permitido. Hoje **nenhum caminho cria
  `perfil = 'franquia'`** — o `ImportarContratoPanel` grava `perfil: "locacao"` cravado e só abre a
  partir de um cadastro do `extras`, onde franquia não tem linha.
- ⚠️ Duas diferenças em relação ao mockup que **ficam por decisão**: a largura cheia, e a faixa de
  resumo no nível 3 (o mockup não a tem).
- As **13 reconferências** (ACADEMIA 11, ESTACIONAMENTO 2, de 23) — é ato de pessoa.
- **8 financiamentos, 8 ativos, 0 com `pdf_url`**: o papel de R$ 159.213,54/mês de dívida não está em
  lugar nenhum. ⚠️ **Correção de um número meu:** eu disse «R$ 209.076,35/mês»; o medido são
  **R$ 171.256,00** em 9 linhas de `extras` com `kind='financiamento'`, uma delas quitada (ROTHA).
