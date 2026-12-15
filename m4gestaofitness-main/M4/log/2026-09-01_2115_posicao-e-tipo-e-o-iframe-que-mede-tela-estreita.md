---
data: 2026-09-01T21:15:00Z
titulo: Posição e tipo entraram no banco com o índice que morde, a legenda parou de sumir no celular, e eu finalmente achei como medir uma tela estreita
estado: NO AR, 6f98bfd2
---

Fecha o layout do M4 Legal contra o mockup aprovado. Dois prompts: **L61c** (`7f8d7993`, uma classe)
e **L62** (`6f98bfd2`, sete arquivos).

---

#### ⭐ O método que faltava a noite inteira: iframe tem viewport próprio

Desde o L60 eu vinha escrevendo *«o `resize_window` não muda o viewport de renderização»* e medindo
tela estreita por inferência — estreitando o `body` por script.

⚠️ **Isso não testa media query nenhuma.** O `sm:` do Tailwind pergunta a largura do **viewport**, e
o viewport continuava em 1519 px. Tanto que a primeira medição do L61c **já com a correção no ar**
voltou `cortada: true`: o `sm:truncate` estava ativo porque a janela era larga.

> ⭐ **Um `<iframe>` de 390 px tem viewport próprio de 390 px, e as media queries valem dentro
> dele.** É medição direta, não inferência. Vale para tudo daqui pra frente.

⚠️ **E isto reabilita uma dúvida antiga honestamente:** o que eu media antes não era errado como
número (a legenda tem mesmo ~212 px de espaço), mas **não servia para testar a correção**, porque a
correção é justamente uma media query. A conclusão que motivou o L61c estava certa; a prova só
chegou agora.

---

#### L61c — uma classe

```
mt-1 block whitespace-normal font-mono text-[12px] tabular-nums text-muted-foreground sm:truncate
```

⭐ **O valor mora no FIM da legenda, então era a primeira coisa a sumir** — e o dinheiro tinha sido
o objeto dos dois prompts anteriores. Abaixo de 640 px a legenda quebra; de 640 px para cima nada
muda.

⚠️ **A ordem da legenda não mudou.** Pôr o valor na frente também resolveria, e quebraria a leitura
cronológica da cadeia (contrato → aditivo) que o mockup aprovou. **Quem cede é o `truncate`.**

Como os três níveis compartilham o `CorpoLinha`, **uma classe consertou os três**.

#### Medido em produção, em viewport de 386 px de verdade
```
Contrato 13/02/2026 · 8 páginas · R$ 12.000,00/mês          → whiteSpace normal · cortada: false
Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas ·
R$ 38.000,00/mês                                            → whiteSpace normal · cortada: false
sem rolagem lateral
```

---

#### L62 — posição e tipo

⭐ **A armadilha é conceitual e vem da frase do Gustavo em 31/08:**

> *«a locação primária sempre será para a academia **caso o imóvel não seja próprio**»*

**Posição ≠ tipo.** Onde o prédio da academia é próprio e só o estacionamento é alugado, o primário
**é** o estacionamento. São duas colunas, nunca uma.

```sql
posicao   text  -- primario | secundario | extra
tipo      text  -- academia | estacionamento | outro
descricao text  -- obrigatória quando tipo = 'outro'
```

Todas **nulas permitidas**: uma cadeia pode existir antes de alguém classificá-la.

**O índice único é parcial, e cada pedaço tem razão:**
```sql
create unique index legal_contratos_posicao_uq
  on public.legal_contratos (unit_id, perfil, posicao)
  where posicao in ('primario','secundario') and status <> 'arquivado';
```
- ⭐ **`extra` fica de fora de propósito.** Ele disse «um campo extra», no singular, mas
  «outro (descreva)» é a categoria que multiplica — depósito, sala, antena, um segundo
  estacionamento. **Um é caso particular de N.**
- **`status <> 'arquivado'`** é o que permite arquivar um primário e cadastrar outro.

**O preenchimento das duas cadeias não foi chute.** Medido: existe `extras` com `kind='locacao'`,
`label='ACADEMIA'`, `monthly_value=38000` — **o prédio da academia da Rio das Pedras é alugado**,
logo o primário é a academia. Se fosse próprio, seria o estacionamento.

#### 🔴 Eu mesmo testei se o índice morde, e sem poder gravar nada
Um bloco montado para que **os dois caminhos levantem exceção**: se o `update` passasse, eu
levantava erro; se batesse no índice, eu levantava outro. **Assim nenhum dos casos podia ser
gravado.** Voltou `unique_violation`, e as duas linhas foram relidas depois: intactas.

#### Conferido no banco depois de publicar
```
ACADEMIA        · rdp · locacao · primario   · academia        · descricao null
ESTACIONAMENTO  · rdp · locacao · secundario · estacionamento  · descricao null
21 policies em legal*   ·   13 legal_worker_*
legal_contratos_extra_vivo_uq e legal_contratos_perfil_ck continuam de pé
```
Na tela, os selos **PRIMÁRIO** e **SECUNDÁRIO** em `rgb(70, 138, 221)` — o `LEGAL_AZUL` —, **antes**
da pendência, sem nenhum âmbar.

⚠️ **Migration `0015`.** A outra conversa tinha criado a `0014_evo_plano_dump` 65 minutos antes; o
prompt mandou conferir o `_journal.json` na hora e dizer qual número usou. **Sem colisão.**

#### ⭐ Duas decisões de desenho que ficaram escritas
- **O `tipo` NÃO aparece na linha.** Hoje o título do contrato **já é o tipo** («ACADEMIA»,
  «ESTACIONAMENTO»), porque nasce da descrição do cadastro. O `tipo` existe no banco para o dia do
  «outro (descreva)» e para a conciliação saber o que compara. Mostrar os dois seria dizer a mesma
  coisa duas vezes.
- **Nenhuma tela cria posição ainda.** Cadeia nova nasce com `posicao` nula e **sem selo** — o que é
  honesto. A escolha na hora de enviar é o L63.

---

#### O layout do M4 Legal está fechado
Item por item contra o mockup aprovado, só sobram **duas diferenças, as duas por decisão do
Gustavo**: a **largura cheia** (contra os 640 px do `CareUnitSelector` — o Care é app de celular, o
Legal mora no mesmo `AppShell` do Finance) e a **faixa de resumo no nível 3**, que o mockup não tem.

#### ⏳ Fica aberto
- ⭐ **L63 — a porta de entrada**, e é onde a franquia finalmente cabe: escolher posição, tipo e
  descrição ao enviar, e o caminho para contrato **sem cadastro do Finance**. Hoje o
  `ImportarContratoPanel` grava `perfil: "locacao"` **cravado** e só abre a partir de um cadastro do
  `extras` — e franquia não tem linha em `extras` (o royalty mora em `monthly_entries`; só o FPP, de
  R$ 2.000, está lá como `kind='fixa'`). ⚠️ O `legal_contratos.extra_id` **já é nulo permitido**, e a
  posição «Extra» já prevê exatamente esse caso.
- ⚠️ **O gabarito da franquia continua sendo proposta**, com 5 perguntas em aberto. O caminho mais
  curto está escrito nele mesmo: **subir um contrato de franquia da Gaviões** e medir em vez de
  propor.
- As **13 reconferências** (ACADEMIA 11, ESTACIONAMENTO 2, de 23) — ato de pessoa.
- **8 financiamentos, 8 ativos, 0 com `pdf_url`** — R$ 159.213,54/mês de dívida sem papel em lugar
  nenhum.
- ⚠️ **O leitor ainda é o gabarito de locação**, 8 campos, e ele mora no worker da Fly, **fora do
  Lovable**. Um contrato de franquia lido hoje voltaria com 8 «não encontrado».
- ⚠️ **O `comparacao.ts` compara número com número**; royalty é fórmula, e conciliá-lo faria o Legal
  passar a ler receita do Finance — dependência nova, a decidir de olho aberto.
- Dívidas conhecidas: a coluna morta `legal_invites.unit_id`; o nome do
  `0010_legal_perfil_e_limpeza.sql`; a faixa desenhando `0 · 0 · 0` nos níveis 2 e 3 durante o
  carregamento; `/finance/convite` sem token desenhando tela de aceite; o `scopeWording: "unidade"`
  do Care.
- ⚠️ **Aba aberta continua mostrando versão velha até recarregar** (service worker, `public/sw.js`).
