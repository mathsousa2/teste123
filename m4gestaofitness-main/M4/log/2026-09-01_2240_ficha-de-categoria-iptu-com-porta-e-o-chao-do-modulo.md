---
data: 2026-09-01T22:40:00Z
titulo: A ficha de categoria, o IPTU entrando no M4 Legal com porta própria, e o chão que parou de ser vermelho — mais o gabarito do IPTU lido de quatro documentos
estado: NO AR, 17e6e204 e o L65
---

Três prompts no ar (**L63**, **L64**, **L65**) e dois documentos de referência novos. O fio que
liga tudo é o mesmo de sempre: **se muda por categoria, é campo na ficha — nunca `if (perfil)`.**

---

## L63 — a ficha de categoria

⭐ **A categoria deixou de ser perguntada e passou a ser derivada.** O `ImportarContratoPanel`
gravava `perfil: "locacao"` **cravado**. Agora recebe o `extras.kind` do cadastro e resolve pela
ficha:

```ts
export const PERFIL_FICHA: Record<PerfilContrato, FichaCategoria> = {
  locacao:  { label: "Locação",  usaPosicao: true,  usaTipo: true,  kindDoFinance: "locacao" },
  franquia: { label: "Franquia", usaPosicao: false, usaTipo: false, kindDoFinance: null },
};
```

⭐ **Não perguntar o que o dado já sabe.** Um cadastro de aluguel *é* Locação. E o corolário é o que
importa: 🔴 **se o `kind` não tiver categoria, o painel RECUSA o envio** — nunca cai em `"locacao"`
como padrão, que era exatamente como um IPTU iria parar na pasta de aluguel.

`PERFIL_LABEL` morreu — duas fontes para o mesmo rótulo é como as categorias começam a divergir.
E o painel passou a perguntar **Posição** e **Tipo do imóvel** (e **Descrição** quando o tipo é
«outro»), **só quando a cadeia está nascendo**: aditivo entra em cadeia que já foi classificada.
⚠️ **Sem padrão «Primário»** — adivinhar a posição é o que este módulo não faz.

---

## L64 — o IPTU, categoria e porta juntas

⭐ **De propósito juntas.** Categoria que aparece na árvore e ninguém consegue preencher é o defeito
que a «Franquia» já tem, e não valia criar um segundo.

- Migration **0016**: `perfil in ('locacao','franquia','iptu')` — sem colisão com a outra conversa,
  que rodou o «Prompt 60» dela às 21:56 no mesmo projeto.
- `iptu: { label: "IPTU", usaPosicao: false, usaTipo: true, kindDoFinance: "iptu" }` —
  ⭐ **posição não se aplica** (não existe «IPTU primário»); **tipo se aplica**, porque o IPTU é *de*
  um imóvel.
- O `IptusCard`, que **não tinha nada do Legal**, ganhou o `isAdmin`, a consulta de estado e o
  diálogo. ⭐ A `queryKey` é a **mesma** do `ExtrasPanel` de propósito: `listEstadoPorExtra` devolve
  a unidade inteira sem filtrar por `kind`, então as duas telas dividem uma resposta.

### ⭐ E o valor deixou de ser sempre «mensal»
O painel escrevia a palavra cravada. **Num carnê à vista isso é mentira.** Agora quem chama compõe:
o Finance manda `«R$ 38.000,00 mensal»`, o IPTU manda `«10× R$ 11.857,57»`.

### Medido em produção depois de publicar
```
/legal/contratos?unidade=rdp  →  Locação · Franquia · IPTU
/finance/cadastros → IPTUs    →  a marca do M4 Legal nos dois imóveis,
                                 «Sem contrato no M4 Legal»
painel do IPTU da ACADEMIA    →  «Rio das Pedras · Exercício 2026 · 10× R$ 11.857,57 · IPTU»
                                 com Tipo do imóvel e SEM Posição
```
⚠️ **Nenhum arquivo foi enviado** — abri, olhei e cancelei.

⏳ **Dívida conhecida:** a área de soltar ainda diz «Arraste o **contrato** aqui» e o seletor de
papel oferece «Contrato / Aditivo / Anexo», mesmo no IPTU.

---

## L65 — o chão parou de ser emprestado

O Gustavo viu antes de mim: *«o fundo está parecido com o Finance, preto e meio avermelhado»*.
Medido, e era literal:

```css
body { background-image: radial-gradient(1200px 600px at 85% -10%,
                          rgba(224, 41, 27, 0.07) 0%, transparent 60%); }
```

🔴 **`rgba(224,41,27)` é o vermelho do M4 Finance, e estava no `body`** — em todas as rotas de todos
os módulos. O M4 Legal usava a luz de ambiente do vizinho. **§6.2.1: cor emprestada confunde**, e
aqui era a tela inteira.

⭐ **E a correção não precisou de cor nova: já estava na ficha.** Cada módulo declara o próprio chão
em `brand.pageBg`, escolhido quando a identidade foi definida — `#0f1218` (Legal), `#0f0d0d`
(Finance), `#14120f` (Care). O `FaviconSwitcher`, que apesar do nome já aplica manifest, ícone e
`theme-color` por módulo, ganhou mais um item.

⚠️ **O hub não é módulo e não veste a cor de nenhum:** fica no `#0c0d10`.

### Medido em produção
```
/legal/contratos     → rgb(15, 18, 24)   img: none
/finance/lancamentos → rgb(15, 13, 13)   img: none
/care                → rgb(20, 18, 15)   img: none
/hub                 → rgb(12, 13, 16)   img: none
```
E a troca **sem recarregar** funciona: do Legal para o hub por clique o chão mudou, e voltou pelo
histórico. ⚠️ **As telas do `/care` e do `/hub` eu não vi renderizar** — só medi o chão delas.

#### ⚠️ O mockup que eu fiz estava certo de conta e errado de necessidade
Derivei `#0F1114` aplicando a receita do Care (`#14120f` = `hsl(36°,14%,7%)`, trocando a matiz pela
do `#468ADD`). A conta fecha — mas **o `#0f1218` já existia no `registry.ts`**. ⭐ **Inventei uma
constante para um valor que a ficha já tinha.** Corrigido antes de virar prompt.

---

## ⭐ O gabarito do IPTU — quatro documentos reais, não proposta

O Gustavo mandou quatro Notificações de Lançamento. **Os quatro são o mesmo formulário**, então um
gabarito serve para todos. Está inteiro em `M4/Gabarito_IPTU_2026-09-01.md`; o que mudou de rumo:

- ⭐ **O papel principal não é «carnê» — é a Notificação de Lançamento.** A distinção é oficial: o
  **boleto** sai com acesso livre (`SQL + exercício + prestação`); a **2ª via da Notificação** exige
  **senha web + SQL + ano + CPF/CNPJ do solicitante**. **Isso desmancha o problema da ACADEMIA:** o
  carnê nunca chega lá (a locadora paga e rebilla), **mas a Notificação se tira em 2ª via** — a
  cadeia não nasce «sem principal».
- ⭐ **A retificação é o aditivo do IPTU, e existe:** o documento da Aricanduva é **NL 02** e traz
  *«RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25»*.
- ⭐ **Primeira conciliação de IPTU já fecha:** R$ 118.575,70 no papel = `meta.totalValue` da
  ACADEMIA. ⚠️ **O vencimento não:** papel diz **22/02**, cadastro diz **dia 20**.
- ⚠️ **O «TOTAL A PAGAR» não é o imposto.** Na Aricanduva, 77.605,40 − 7.859,32 de crédito de NF
  eletrônica = 69.746,00. Um leitor ingênuo acusaria R$ 7.859,32 de divergência inexistente.
- 🔴 **Contribuinte ≠ Solicitante.** Em três dos quatro são pessoas diferentes — o solicitante é
  quem tirou a 2ª via. Confundir gravaria o devedor errado em 3 de 4.
- ⚠️ **«INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL» é valor legítimo**, não falha de leitura.
- ⭐ **A data do IPTU não é o fecho.** A Notificação não tem assinatura; a emissão é da 2ª via (a de
  Taipas saiu no mesmo dia). **O que data é o exercício, fato gerador 01/01.**
- ⭐ **O `cadastro_imovel` é o SQL** — 11 dígitos, `999.999.9999-9` (setor·quadra·lote·dígito), e os
  quatro casam. **É identificador único e oficial do imóvel** — melhor elo entre IPTU e locação que
  o `tipo`.
- 🔴 Da Fazenda: *«Estes benefícios não se aplicam a garagens ou estacionamentos comerciais»* —
  **o estacionamento nunca será isento.** E **3% de desconto à vista**, que fará o valor pago
  divergir do TOTAL A PAGAR sem erro nenhum.
- ⚠️ **As 10 parcelas são o máximo do município, não um dado do papel.** O leitor **não pode**
  prometer conferir `installments_total`.

---

## ⭐ O desenho do leitor para todas as categorias

Pergunta do Gustavo: *«esse leitor será usado em todo legal certo? iptu / COF / trabalhista /
prestadores — como faremos isso?»* Medido antes de responder:

```sql
legal_worker_extrair_pegar() RETURNS TABLE(contrato_id, identificador, documentos, paginas)
legal_worker_campo(_contrato_id, _campo text, …)
```

🔴 **O leitor não recebe o `perfil`** e **o `_campo` é texto livre** — ou seja, **os 8 campos da
locação existem só dentro do prompt do worker, na Fly.** Não há gabarito no Lovable nem no Postgres.

⚠️ **Subir uma Notificação hoje** guardaria o documento e leria o texto (o OCR é genérico), mas
rodaria o gabarito de locação em cima do carnê: **8 «não encontrado»**, que viram 8 pendências —
o «13 de 23» viraria «13 de 31».

⭐ **A resposta é a mesma jogada: o gabarito vira dado** (`legal_gabaritos`, uma linha por categoria
e campo), e o leitor monta o próprio prompt a partir dele. **Um prompt só, para sempre.** Detalhado
em `M4/Leitor_Multi_Categoria_Plano_2026-09-01.md`, com as três camadas separadas — **ficha**
(como a categoria se comporta), **gabarito** (quais campos), **conciliação** (com o que batem).

⭐ **A prova de que ficha ≠ gabarito é a data do documento:** locação usa o fecho, IPTU usa o
exercício. **Não é campo, é regra de leitura.**

⚠️ **E uma correção ao Gustavo:** ele escreveu «COF (contrato de franquia)». **São dois documentos.**
Pela Lei 13.966/2019 a Circular de Oferta vai entregue **10 dias antes** da assinatura ou de qualquer
pagamento, sob pena de anulação. ⭐ **Vira a primeira conferência que o módulo faz sem o Finance:**
com as duas datas citadas, o Legal diz se o prazo foi cumprido — compara o documento com a lei.

---

## ⏳ Fica aberto

- 🔴 **O leitor NÃO foi adaptado.** Passo 1 (o `perfil` sair do `legal_worker_extrair_pegar`) é
  migration e eu escrevo; o passo 4 (o prompt na Fly) é fora do Lovable e **eu nunca vi esse
  repositório**.
- ⚠️ **Só a Rio das Pedras consegue receber IPTU no Legal.** As 59 linhas de `extras` são todas dela;
  Aricanduva e Taipas não têm cadastro nenhum. **Os documentos chegaram, o lugar de pendurá-los não
  existe.** Taipas dá para cadastrar hoje: R$ 4.689,00, exercício 2026, 1ª prestação 28/02/2026 —
  ⚠️ **falta só o número de parcelas, que o papel não traz.**
- ⏳ **O IPTU dos estacionamentos não chegou** — esqueceram de mandar. Decisão: fica para depois.
- ⏳ **O vocabulário.** «Categorias de contrato», «Importar contrato», «Arraste o contrato aqui»,
  «Contrato/Aditivo/Anexo» — tudo errado para um imposto. Recomendação registrada: a palavra da
  categoria em cada tela; no nível 1, lista por categoria («2 contratos · 1 carnê»); e a faixa vira
  **DOCUMENTOS · ARQUIVOS · PARA CONFERIR**. ⚠️ **Gustavo pediu recomendação e ainda não decidiu.**
- ⚠️ **Quando o primeiro IPTU entrar, a soma do nível 1 passa a misturar aluguel e imposto** —
  R$ 50.000,00 + R$ 13.415,57 num número só.
- As **13 reconferências**; a **franquia** esperando o contrato; **trabalhista e prestador** sem
  documento nem categoria.
- Dívidas: `legal_invites.unit_id` morta; o nome do `0010_legal_perfil_e_limpeza.sql`; a faixa
  `0 · 0 · 0` nos níveis 2 e 3 durante o carregamento; `/finance/convite` sem token; o
  `scopeWording: "unidade"` do Care; e o `conferiveis` que hoje conta o que o leitor produziu em vez
  do que o gabarito previa.
