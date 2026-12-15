---
data: 2026-09-05 00:52 UTC
titulo: As quatro telas conferidas em produção — e a leitura única que quase virou alarme
estado: CONFERIDO EM PRODUÇÃO, nada implementado
---

- **O Gustavo publicou** e pediu: «confira as telas». Conferido no Chrome dele, em
  `m4gestaofitness.com.br`, com o service worker desregistrado e os `caches` limpos antes (§6 do
  `CLAUDE.md`). **Nenhum dado foi alterado** — medido no banco antes e depois de cada clique.

## L89 — a legenda da Aricanduva

- **Nível 1, medido:** `Aricanduva · 11 POR CONFERIR · **ARI · 1 IPTU**` — **sem** «R$ 0,00/mês».
  ⭐ É exatamente o `nada_a_somar`: `textoDaSoma` devolve `null` e o pedaço some da legenda em vez
  de imprimir zero.
- Faixa de resumo: **DOCUMENTOS 4 em 2 de 3 unidades · ARQUIVOS 5 · PARA CONFERIR 35 de 45**.
  Rio das Pedras segue `RDP · 2 contratos · 1 IPTU · R$ 61.857,57/mês`; Taipas, `TAI · nada guardado`.
- **Nível 3 da Aricanduva:** `IPTU · 11 POR CONFERIR · lido · Notificação 01/01/2025 · 1 página ·
  **sem cadastro ligado**` — a terceira situação escrita por extenso, não «valor não sei».

## L88 — a pergunta antes de reler, medida nos DOIS ramos

- **ESTACIONAMENTO (9 conferidos).** A pergunta saiu palavra por palavra:

  > «Esta cadeia tem **9 itens conferidos**. Reenviar refaz a leitura E a ficha: item cujo valor
  > voltar diferente PERDE a conferência, e quem atestou terá de atestar de novo. Item que voltar
  > igual mantém. Continuar?»

  ⭐ **O 9 bate com o banco:** 8 campos (6 conferidos) + 3 faixas (3 conferidas) = 9 conferidos, 2
  pendentes, 11 conferíveis — e a tela imprime «2 POR CONFERIR» e «13 de 23» no grupo.
  **Cancelar não fez NADA:** zero chamada de rede depois da recusa, e no banco `ocr_status` seguiu
  `ok`, `status` `conferido`, `url_expira_em` intacto.
- **IPTU da Aricanduva (zero conferido).** **Nenhuma pergunta** — o clique foi direto para a rede,
  que estava trancada pela medição. No banco, nada mudou: `ocr_status=ok`, `paginas=1`,
  `status=lido`, 11 campos, 0 conferidos.

### Como foi medido sem disparar diálogo nativo nem tocar em dado

- ⚠️ **`execute_javascript` da ponte roda em MUNDO ISOLADO**: sobrescrever `window.confirm` ali não
  alcança a página. A primeira tentativa devolveu «nenhuma pergunta» e me fez suspeitar do botão —
  era o mundo errado.
- ⭐ **O que funciona:** injetar um `<script>` no DOM (mundo PRINCIPAL) que troca `window.confirm`
  por um captador que devolve `false`, **e** `window.fetch` por uma armadilha que rejeita. O texto
  volta por um `<div>` no DOM.
- ⭐ **E o controle que valida a armadilha:** antes de clicar no que importa, clicar em algo que
  chama uma server fn (abrir a cadeia chama `listDocumentos`) e conferir que o contador subiu.
  Subiu — **então a armadilha pega server fn do TanStack**, e o clique no «Reenviar» não podia
  chegar ao servidor. O toast que apareceu foi a MINHA mensagem, «bloqueado pela medicao».
- ⚠️ **`execute_javascript` volta ANTES de a promise resolver.** Toda medição assíncrona precisa de
  uma segunda leitura; sem ela se lê o estado de antes.

## L87 — a porta na cadeia avulsa

- `/legal/contratos/4538519e…` → **«Adicionar documento»**. O painel medido no DOM:
  **`selects=0`, `inputs=[file]`, `labels=[]`** — **nenhum Título, nenhuma Posição, nenhum Tipo.**
  Cabeçalho «Adicionar documento — IPTU», corpo «Aricanduva · IPTU», área «Solte aqui **outro**
  documento desta cadeia».
- **O diálogo, medido:** `max-height: 651.1px` (85vh) · `overflow-y: auto` · `padding: 0px` · o X
  do Radix com `display: none` · botões visíveis = **um X, Cancelar, Enviar para leitura**.
  ⭐ Um X e um cabeçalho só, como a regra do §6 exige.
- ⚠️ **O seletor de papel (Notificação / Boleto / Comprovante / Anexo) NÃO foi medido**: ele só
  aparece depois de escolher arquivo, e anexar arquivo criaria dado. **Não vi — e não afirmo.**
- **No nível 3 o botão diz «Adicionar IPTU»** — verbo sem concordância, como o §3.1 pede.

## L86 — o aviso de limites, agora derivado do gabarito

Medido nas duas categorias, e **eles são diferentes**:

| ficha | placar | aviso |
|---|---|---|
| IPTU · RDP (`9a64bd84`) | **1 de 3 divergem** | «olha Exercício, Total a pagar e Vencimento da 1ª. Não olha os outros **8** campos lidos» |
| Locação · ESTACIONAMENTO (`b7fe52fd`) | **3 de 3 conferem** | «olha Aluguel mensal, Início da vigência e Prazo em meses — **e os degraus de valor**. Não olha os outros **5** campos» |

- ⭐ **3 + 8 = 11 (gabarito do IPTU) e 3 + 5 = 8 (gabarito da locação).** O aviso e o placar
  impresso logo acima **concordam** — era exatamente isso que estava quebrado.
- **A divergência do dia 20 continua à vista:** «VENCIMENTO DA 1ª · no cadastro: **dia 20** ·
  diverge — o cadastro deveria marcar **dia 22**».
- ⚠️ **E confirma o §6:** o script do agente do Lovable dizia `{confere:2, diverge:1}` para a
  locação; **a tela diz 3 de 3 conferem.** Medir por outro caminho não é a mesma medição.

## Dois achados que ninguém pediu

- ⚠️ **Concordância no cabeçalho da ficha: «1 documentos · 1 páginas».** Aparece nas TRÊS fichas
  («Aricanduva · 1 documentos · 1 páginas», «Rio das Pedras · ACADEMIA · 1 documentos · 1 páginas»,
  «… ESTACIONAMENTO · 1 documentos · 8 páginas»). ⭐ **A árvore já acerta** (`1 página` /
  `páginas`); a ficha não. É a pergunta 1 do §1 outra vez: consertar a classe, não a linha.
- ⚠️ **Na cadeia SEM cadastro ligado o aviso de limites aparece assim mesmo**, descrevendo uma
  comparação que não está acontecendo (não há placar, e os três campos comparáveis não trazem linha
  «no cadastro:»). **Não é falso** — fala do que o cadastro do Finance guarda, não deste cadastro —
  **mas é prematuro.** Decisão do Gustavo.
- ⚠️ **Não medido, anotado:** a data do papel da Notificação da Aricanduva é `01/01/2025`, que é o
  **fato gerador**, não a emissão (`23/12/2025`, que aparece dentro do trecho do SOLICITANTE).
  Pode estar certo por desenho; **não confiro o que não medi.**

## O erro meu desta sessão

- 🔴 **Li a tela do nível 1 UMA vez, logo depois do reload, e comecei a montar teoria em cima do
  meio-caminho.** A leitura dizia «ARI · **nada guardado**» e «DOCUMENTOS **3** em **1** de 3
  unidades». Cheguei a consultar o banco (que mostrava a cadeia `ari` com 1 documento) e a ler
  `contratos.tsx` e `contratos.functions.ts` inteiros atrás de um filtro que dropava cadeia sem
  cadastro. **Não existia.** A segunda leitura, poucos segundos depois, deu «ARI · 1 IPTU» e
  «4 em 2 de 3» — a página só não tinha terminado de carregar.
- ⭐ **A regra já estava escrita e eu não a apliquei.** O §6 diz «ler `innerText` com o splash por
  cima devolve o DOM antigo». **O que falta é a generalização:** *uma leitura de DOM sozinha não é
  medição; medição é a leitura que se repete e não muda.* Vale para toda tela com dado assíncrono,
  não só para o splash.
- ⚠️ **E é a segunda vez na mesma sessão que eu quase levanto alarme pela FORMA da situação**
  («cadeia avulsa some da lista» tem cara de defeito conhecido) **antes de ver o conteúdo estável.**
  A pergunta 2 do §1 existe por causa disso.

## Pendências

- ⏳ **Concordância «1 documentos · 1 páginas»** na ficha — prompt não escrito.
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão pendente do Gustavo.
- ⏳ **O seletor de papel do painel de continuação** — só se vê com arquivo anexado; **falta ver.**
- ⏳ **`CLAUDE.md`** não tem: a regra da leitura repetida, o mundo isolado do `execute_javascript`,
  a técnica do script no mundo principal com armadilha de `fetch` + controle, nem a regra da régua
  do aceite (do log das 00:30). Entram todas na próxima edição, junto com **75 arquivos / 856
  testes**.
- ⏳ **P7** (reduzido à data e ao NL) × **P3–P6** (conciliação de dois lados) — bifurcação aberta.
