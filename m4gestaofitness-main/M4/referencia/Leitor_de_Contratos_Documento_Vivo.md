---
tipo: referencia
area: legal
---

# Leitor de Contratos — Documento Vivo

> **Como este documento funciona.** É o documento vivo do leitor de contratos do
> M4. Cada decisão que o Gustavo e eu tomarmos entra no **Registro de decisões**
> (§0) com data, e o corpo do documento é reescrito para refletir a decisão.
> Nada aqui é definitivo até estar no §0 marcado como **DECIDIDO**.
> Aberto em **25/08/2026**.

**Protótipo clicável:** https://claude.ai/code/artifact/9e3444b5-18d8-4e8b-992e-582bfb30b592
— desde a v2 roda sobre o **contrato real da ACADEMIA e seu aditivo**.
Republicado no mesmo endereço a cada revisão.

**Auditoria dos contratos reais:** `M4/Contratos_Auditoria_do_Corpus_Real_2026-08-25.md`
— 8 dos 10 documentos da pasta `Downloads/Contratos` lidos página a página.
É de lá que vêm as decisões D9 a D12.

---

## 0. Registro de decisões

| # | Data | Decisão | Status |
|---|---|---|---|
| D1 | 25/08 | O `Importar Contrato` **fica dentro do Finance**, com selo e cor do Legal. Não troca de módulo no meio da tarefa. | **DECIDIDO** (Gustavo) |
| D2 | 25/08 | **Um núcleo, muitos perfis.** Não é um leitor genérico só, nem um leitor por tipo. Ver §2. | **PROPOSTO** — aguarda Gustavo |
| D3 | 25/08 | Extrair a ficha **completa** (Finance + Legal) já na primeira importação; exibir só a fatia do Finance enquanto o Legal não existe. | **PROPOSTO** |
| D4 | 25/08 | Nenhum campo é gravado sem **citação** (documento + cláusula + trecho literal). Ver §4. | **PROPOSTO** |
| **D9** | 25/08 | **OCR / leitura por imagem é o caminho principal, não a exceção.** Os 10 documentos reais têm **zero caractere extraível**. | **FATO MEDIDO** — muda o desenho |
| **D10** | 25/08 | **Importar pode corrigir um cadastro existente, não só criar um novo.** Detectar imóvel já cadastrado e mostrar as divergências antes de gravar. | **PROPOSTO** |
| **D11** | 25/08 | `pagador ≠ locador` é campo de primeira classe. Em 4 dos 5 contratos quem recebe é administradora, advogado ou terceiro. | **PROPOSTO** |
| **D12** | 25/08 | O leitor valida **contra a lei**, não só contra o contrato: salário mínimo, reajuste sub-anual, fundo de reserva, testemunhas, caução sem averbação. | **PROPOSTO** |
| **D13** | 25/08 | **Barra de prontidão**: acurácia ≥90% nos 8 campos do Finance, taxa de correção ≤15%, conferência abaixo de 10 minutos. "Pronto" nunca quer dizer "lê sozinho". | **PROPOSTO** — detalhe em `Leitor_Prontidao_e_Cobertura.md` |
| **D14** | 25/08 | **Cadastro lançado à mão ganha `Conciliar com contrato · M4 Legal`** no menu (⋮) da própria linha. Importar deixa de ser só porta de entrada e passa a ser também porta de correção. | **DECIDIDO** (Gustavo) |
| **D15** | 25/08 | **Vocabulário.** No Finance, "Conciliação" já é a bancária. A do contrato chama-se sempre **"Conciliar com contrato"**, é ação na linha do cadastro e **nunca vira aba nova**. | **PROPOSTO** |
| **D16** | 25/08 | **O DRE muda por sugestão, nunca sozinho.** Cada competência corrigida é uma linha aprovável, com valor antigo, valor novo e a cláusula que mandou mudar. Mês fechado não se reescreve por conta própria. | **PROPOSTO** |
| **D17** | 25/08 | **Reajuste e Vencimento passam a ter campo no Finance.** Deixam de ser "só do Legal": o cadastro de locação vai de 8 para 10 campos. Guardados em `extras.meta`, sem migração. Pedido escrito em `Pedido_Campos_Reajuste_e_Vencimento_2026-08-25.md`. | **DECIDIDO** (Gustavo) |
| **D18** | 25/08 | **A leitura mora no worker da Fly**, não no projeto do Lovable. Mesmo argumento do worker do banco: o que guarda segredo não mora dentro da coisa que um agente reescreve sozinho. OCR e chamada ao modelo rodam lá. | **DECIDIDO** (Gustavo) |
| **D19** | 25/08 | **Modelo da extração: Claude Opus 5.** Corpus pequeno e acurácia é o produto inteiro; ~US$ 0,40 por contrato na conta abaixo. Medir o custo real na primeira leitura antes de virar rotina. | **RECOMENDADO** |
| **D20** | 25/08 | **A citação ancora no texto do OCR, não no PDF** — e a ficha sai por **strict tool use**, não por `output_config.format`. Ver §4.1. | **FATO MEDIDO** — muda o pipeline |
| **D21** | 25/08 | **Quem importa e quem abre o documento: admin.** Por enquanto. Responde o D8. | **DECIDIDO** (Gustavo) |
| D5 | — | Reajuste: o app avisa no aniversário ou aplica sozinho? — **encaminhado por D17**: o app **avisa**, quem aplica é a pessoa. | **EM ABERTO** |
| D6 | — | Prazo em meses (o formulário só aceita anos). | **EM ABERTO** |
| D7 | — | Primeiro mês proporcional (pro rata) — vira faixa de escalonamento? | **EM ABERTO** |
| D8 | — | Quem pode importar contrato; controle de acesso ao documento. | **EM ABERTO** |

---

## 1. O que é o leitor

Ao clicar **Novo Locação** em `Cadastros`, hoje abre o formulário em branco.
Passa a abrir uma bifurcação:

```
Cadastros › Locações
├─ + Novo locação
│   ├─ Lançar manualmente          → o formulário de hoje, sem mudança
│   └─ Importar contrato  [Legal]  → upload → OCR → leitura → CONFERÊNCIA → lançar
│
└─ ⋮ no menu de um cadastro que JÁ EXISTE                          ← D14
    └─ Conciliar com contrato [Legal] → mesmo motor de leitura, outro destino:
                                        CORRIGIR o cadastro, campo a campo

nos dois caminhos o documento fica arquivado no M4 Legal
```

Três condições do Gustavo, que mandam no desenho inteiro:

1. **Layout de contrato é variável demais para template.** O leitor tem que
   entender o contrato, não casar posições.
2. **Ninguém lança sem confirmar.** A leitura é *proposta*; o humano confere
   campo a campo e só então grava.
3. **O leitor é ferramenta do Legal.** O Finance apenas consome uma fatia. O
   contrato não é insumo descartável: ele fica na plataforma.

E uma quarta, que veio dos documentos reais (**D10**): quando o imóvel já tem
cadastro, importar **compara e corrige**. Criar um segundo cadastro seria pior
que não importar — dois cadastros na mesma linha **somam** (`combineEntries`), e
o Aluguel da RDP viraria R$ 86.000.

---

## 2. Arquitetura — um núcleo, muitos perfis · PROPOSTA (D2)

A pergunta do Gustavo: leitor genérico do Legal usando só a parte de locação
agora, ou um leitor por tipo de contrato?

**Nenhum dos dois puros. Três camadas.**

```
┌─ NÚCLEO (Legal) ────────────────────────────────────────────┐
│ ingestão · OCR · isolamento do manifesto de assinatura      │
│ identificação do tipo · recuperação de trecho · extração    │
│ ancorada com citação · confiança por campo · tela de        │
│ conferência · event log de aditivos · arquivo · busca ·     │
│ motor de alertas · trilha de auditoria                       │
├─ FICHA COMUM a todo contrato ───────────────────────────────┤
│ partes · qualificação · datas · prazo · renovação ·          │
│ rescisão · foro · assinaturas · anexos                       │
├─ PERFIL POR TIPO ───────────────────────────────────────────┤
│ LOCAÇÃO ▸ agora   │ FINANCIAMENTO │ ADQUIRENTE │ FRANQUIA…  │
│ campos próprios · validações próprias · alertas próprios ·   │
│ módulo consumidor                                            │
└──────────────────────────────────────────────────────────────┘
```

### Por que não um leitor genérico só

O número mais importante da pesquisa (arXiv 2510.19334, extração de metadados
com LLM):

| Configuração | F1 |
|---|---|
| CUAD — 8 campos de metadado genérico | **0,80** |
| Dataset interno de **locação — 40+ campos** | **0,43** |

A dificuldade **não é linear** no número de campos: ela explode. Um esquema
genérico obriga todo campo a ser opcional e nada a ser validado. Precisão vem de
esquema **estreito e tipado por tipo de contrato**.

Reforço: o **CUAD** — o padrão acadêmico de fato, 510 contratos, 41 categorias
de cláusula — **não cobre locação**. Não tem "aluguel base", "reajuste", "área
locada", "garantia locatícia". Serve de esqueleto de metadados, não de ficha.

### Por que não um leitor por tipo

O núcleo é ~80% do trabalho e é **agnóstico ao tipo**: OCR, isolar o manifesto
de assinatura, recuperar o trecho certo, exigir citação, calibrar confiança,
montar a tela de conferência, versionar aditivos, guardar, buscar, alertar.
Duplicar isso por tipo é duplicar o caro para variar o barato.

### O que decide: os alertas são por tipo

O valor do leitor não é preencher formulário — é **o que ele passa a vigiar**.
E o que se vigia é específico do tipo. Em locação:

- **Renovatória** (art. 51, §5º): janela de `fim − 12 meses` a `fim − 6 meses`,
  **decadencial**. Perdeu, perdeu o ponto comercial.
- **Prorrogação tácita** (art. 56, p. único): 30 dias após o fim sem oposição e o
  contrato vira indeterminado.
- **Reajuste**: aniversário da data-base.
- **Fim de carência.**
- **Vencimento da apólice de seguro-fiança.**

Um leitor genérico não sabe que essas datas existem. Um leitor por tipo sabe,
mas reescreve o motor. **Perfil** sabe e não reescreve.

### Como entra um tipo novo — a pergunta do Gustavo (25/08)

> *"Quando quisermos expandir o OCR para outros tipos de leitura de outros tipos
> de contrato, como faremos?"*

**O OCR não expande — ele já é agnóstico.** `ocr.py` transforma imagem em texto e
não sabe o que é aluguel; leria uma cédula de crédito bancário ou um contrato de
maquininha sem uma linha de mudança. O que expande fica **acima** do OCR.

**O que se repete a cada tipo novo — cinco coisas, nessa ordem:**

| # | Peça | O que é | Custo |
|---|---|---|---|
| 1 | **Gabarito** | ler 3 a 5 contratos reais **à mão** e escrever as respostas antes de o leitor tentar | o mais caro, e o único inevitável |
| 2 | **Lista de campos** | o que o tipo tem que os outros não têm | 1 dia |
| 3 | **Validações determinísticas** | a conta que tem que fechar | 1 a 2 dias |
| 4 | **Alertas** | o que o tipo obriga a vigiar | 1 dia |
| 5 | **Quem consome** | qual módulo recebe a fatia | — |

**O que NUNCA se refaz:** OCR, isolamento de carimbo e manifesto de assinatura,
detecção de rasura, recuperação de trecho, citação obrigatória, confiança por
campo, tela de conferência, cadeia de aditivos, arquivo, busca, trilha de
auditoria e a conciliação com o cadastro existente. É o núcleo — e é o motivo de
**D2**.

Concretamente, no item 3, que é onde cada tipo se prova:

- **Locação** — a soma das faixas tem que fechar com o total do contrato.
- **Financiamento** — dados valor, taxa, prazo e sistema (SAC ou Price),
  **recalcular a parcela** e comparar com a que está escrita. Não bateu, ou a
  leitura errou ou o contrato erra.
- **Adquirente** — recalcular o líquido a partir de bruto × MDR × prazo de
  repasse e comparar com o extrato da adquirente.

**Onde o OCR realmente muda** — e são duas direções, nenhuma delas ligada ao tipo
de contrato:

1. **Tabela.** `--psm 6` lê parágrafo, não grade. No instante em que o número que
   importa mora numa **tabela** — bandeira × faixa de parcelamento na adquirente,
   quadro de amortização no financiamento — é preciso detecção de tabela antes da
   extração. **É a única adição real de engenharia de OCR prevista.**
2. **Qualidade da imagem.** Foto de celular torta, sombra, carimbo por cima do
   texto: deskew, binarização, remoção de fundo. Vale para todo tipo, e é o que a
   próxima leva de contratos vai cobrar primeiro.

Regra prática que decorre disso: **um tipo novo começa pelo gabarito, não pelo
código.** Sem 3 contratos lidos à mão, não há como dizer se o perfil funciona — e
o leitor erra em silêncio, que é o único erro caro aqui.

### O que construir agora

**Núcleo + perfil de locação.** Regra de disciplina, que é o que garante que o
núcleo nasça núcleo e não vire um leitor de aluguel disfarçado:

> **Tudo que não é específico de aluguel vai para o núcleo ou para a ficha
> comum. Se você está prestes a escrever "aluguel" no código do núcleo, o código
> está no lugar errado.**

Ordem sugerida dos perfis seguintes, pela pendência que destravam:

| Perfil | Destrava |
|---|---|
| **Financiamento** | `Financiamentos_RDP_Snapshot_2026-08-10.md` termina em *"aguardando os contratos"* — 9 contratos sem banco, sem taxa, sem saldo devedor; A3 (divergência de centavos) só o contrato resolve |
| **Adquirente / maquininha** | item 8 da ordem de construção, parado esperando a tabela do contrato GetNet |
| **Franquia** | royalties e FPP da franqueadora, que já aparecem no extrato |

---

## 3. Onde o leitor vive · DECIDIDO (D1)

**Fica no Finance, com selo do Legal.** O fluxo abre dentro de `Cadastros`, sem
trocar de módulo. Cabeçalho azul (`#60a5fa`, cor do Legal) e selo *"via M4
Legal"* identificam de quem é a ferramenta. Ao confirmar: cria ou corrige o
cadastro no Finance **e** arquiva o contrato no Legal, com link para ver lá.

Racional: quem está lançando aluguel não quer trocar de módulo. Mas precisa
saber que o documento não morre ali — ele passa a morar no Legal.

Implementação, seguindo `CONVENCAO_modulos.md`: componente compartilhado + ficha
do módulo no `registry.ts`. **Nunca `if (finance)` dentro do componente.**

---

## 4. As três regras invioláveis · PROPOSTA (D4)

### Regra 1 — todo campo carrega a citação

```json
{
  "valor_mensal": {
    "valor": 38000.00,
    "confianca": 0.94,
    "documento": "Contrato Locacao - RDP.pdf",
    "pagina": 2,
    "ancora": "Quadro Resumo, item 5",
    "trecho": "VALOR DO ALUGUEL MENSAL: R$ 38.000,00 (trinta e oito mil reais)"
  }
}
```

Com OCR (D9) a citação ganha um papel a mais: além de acelerar a conferência,
ela é **a prova de que o OCR leu o que está no papel**. Sem trecho, não há como
distinguir erro de leitura de erro de contrato.

Não é enfeite. É o que faz a conferência ser rápida: você não relê 23 páginas,
olha o trecho ao lado do campo. Medido: a Citations API da Anthropic dá **+15%
de recall**; num cliente, alucinação de fonte caiu **de 10% para 0%**.

### 4.1 O que a documentação da API mudou nestas regras (D20)

Duas premissas escritas aqui estavam erradas, e foram corrigidas depois de ler a
documentação da Citations API — antes de escrever código, não depois.

**A citação não sai do PDF.** A API ancora citação em página quando o PDF tem
camada de texto. Os nossos não têm: os dez são imagem pura (**D9**). A
documentação é explícita — digitalização sem texto extraível **não é citável**, e
citação de imagem ainda não existe.

*Correção, e ela melhora o desenho:* o documento enviado ao modelo é o **texto do
OCR**, como *custom content*, **um bloco por página**. A citação volta com o
índice do bloco, que é o número da página. A Regra 1 passa a ser garantida **pela
API**, não pela boa vontade do modelo — e `cited_text` não conta como token de
saída.

**Citação e `output_config.format` não convivem** — a API devolve 400. O
pipeline em §7.3 dizia "structured output + citação obrigatória"; isso não roda.

*Correção:* a ficha sai por **strict tool use** — uma ferramenta
`registrar_campo` com `input_schema` e `strict: true`. A incompatibilidade
declarada é só com `output_config.format`; strict tool use é feature separada.
A confirmar na primeira chamada real; plano B são duas passadas, extrair com
citação e estruturar depois.

### Regra 2 — sem citação, não grava

Campo não encontrado volta **vazio, marcado "não encontrado no contrato"**.
Nunca deduzido. Número sem trecho de origem não entra em confirmação em lote:
exige digitação manual, e a tela diz por quê. Permitir "não sei" explicitamente
é a técnica isolada que mais reduz invenção.

### Regra 3 — o leitor lê, o código calcula

Princípio *visible-only*: **extrair apenas o que está impresso; nunca pedir ao
modelo que calcule**. Data de fim, faixas do escalonamento em mês/ano absoluto,
multa proporcional, total do contrato — tudo isso é computado depois, em código
determinístico, a partir dos campos extraídos. Reduz drift do modelo e torna a
conta auditável.

---

## 5. O que a pesquisa e o corpus real mudaram no desenho

*Base: cinco frentes de pesquisa em 25/08/2026 — Lei 8.245/91 no não
residencial; cláusulas econômicas e índices; garantias e encargos; anatomia
física do documento; CLM e extração com IA. **Mais 8 contratos reais do grupo**,
lidos no mesmo dia (auditoria em documento próprio).*

### 5.0 O que o corpus real confirmou, e o que ele derrubou

**Confirmou, literalmente:**

| Previsto pela pesquisa | Encontrado no corpus |
|---|---|
| Quadro-Resumo com o corpo remetendo a ele | Contrato da ACADEMIA tem QUADRO RESUMO; o aditivo altera "o **item 6.1 do Quadro Resumo**" |
| Divergência algarismo × extenso | X4: *"R$ 5.000,00 **(seis mil reais)**"* |
| Aditivo é event log, não snapshot | ACADEMIA: valor vigente só existe cruzando contrato + aditivo |
| Datas nunca colapsam | MF63: o aditivo **não tem data no corpo** — só no log da AludeSign |
| Carência não cobre encargos | ACADEMIA cl. 3ª d): IPTU *"não sujeito à carência"* |
| Trava para índice negativo importa | ACADEMIA reajusta em novembro; **IGP-M 12m em nov/2025 = −0,11%**, e não há trava |
| Averbação é o que protege | Taipas averbou (AV.8/9/10, 17/08/2021) |

**Derrubou:**

- **"PDF nativo com texto extraível" não existe neste acervo.** 10 de 10 sem
  camada de texto. → **D9**
- **DocuSign/Clicksign não são o padrão aqui.** O único assinado
  eletronicamente usa **AludeSign**; os outros são papel com firma reconhecida.
  O parser de manifesto precisa cobrir mais provedores, e o carimbo de cartório
  vira ruído de OCR (selo holográfico, QR Code, carimbo sobre o texto).

**Acrescentou (não estava previsto):**

- **Texto riscado à mão em contrato assinado** (Taipas 2020: *"com início no dia
  30/06/2020"* riscado). Extrator de texto leria como válido. Só imagem pega.
- **Sobreposição de vigências**: a renovação da Taipas começa **30/04/2025**,
  dois meses antes de o contrato anterior terminar (**30/06/2025**).
- **O pagador quase nunca é o locador.** → **D11**

### 5.1 O valor pode não estar no corpo do contrato

Em contrato institucional existe um **Quadro-Resumo** e o corpo é boilerplate
que só remete a ele. Um parser que varra só as cláusulas sai de mãos vazias. E o
Quadro-Resumo nem sempre está no início, pode ser formalmente um anexo, pode ter
os itens fora de ordem, e pode divergir do corpo. Extrair **os dois** e registrar
o conflito. Regra prática: **quanto mais o locador escala, mais provável o QR.**

### 5.2 Número por extenso é o detector de erro mais barato que existe

Padrão dominante: `R$ 38.000,00 (trinta e oito mil reais)`, `60 (sessenta)
meses`. **Converter o extenso de volta a número e comparar.** Custa quase nada e
pega o erro mais caro — e no acervo do grupo já pegou um.

### 5.3 Nunca colapsar datas

Assinatura ≠ última assinatura eletrônica ≠ início da locação ≠ término ≠
entrega das chaves ≠ data-base do reajuste ≠ dia de aplicação ≠ vencimento
mensal. Caso real do acervo: o aditivo do MF63 **não tem data no corpo**; a data
só existe no log de assinatura.

### 5.4 O manifesto de assinatura é ouro e é lixo ao mesmo tempo

A página final de DocuSign/Clicksign/**AludeSign** é a única fonte confiável de
data efetiva, CPF dos signatários reais, testemunhas e hash. É também a maior
fonte de ruído. **Segmentar e isolar o manifesto ANTES de qualquer extração.**

No acervo do grupo, o equivalente em papel é o **carimbo de cartório**: selo
holográfico, QR Code e assinatura do escrevente **por cima do texto**. Mesmo
tratamento — isolar antes de ler.

### 5.5 Aditivo é event log, não snapshot

**O valor vigente nunca está no contrato original.** Modelo:
`(data_efeito, campo, valor_antigo, valor_novo, instrumento)`. Regra de
supersessão: aditivo posterior prevalece.

Não funcionam como sinal: **ordinalidade**, **distância temporal** (vi aditivo
assinado dois dias depois do original) e **a forma** (cartas-acordo alteram o
fluxo sem serem aditivos). O que **funciona** é a **cláusula de ratificação** —
`ratificad`, `permanecem inalterad`, `CONTRATO ORIGINAL`, `ora aditado`.

**Do corpus:** a Taipas prova que a cadeia pode ter **sobreposição**, e a
ACADEMIA prova que **o aditivo pode contradizer o original** (fim da carência:
11/05 no contrato, 11/04 no aditivo).

### 5.6 Reajuste: guardar índice e data-base, jamais projetar

- **Lei 10.192/2001, art. 2º, §1º**: nulo o reajuste com periodicidade inferior
  a um ano. *(O contrato da X4 tem cláusula programada para reduzir a
  periodicidade "se legislação superveniente permitir".)*
- **Lei 8.245/91, art. 17**: **vedada** a vinculação a moeda estrangeira ou
  **salário mínimo**. *(A Taipas tem exatamente essa cláusula, e o gatilho —
  IGP-M negativo — ocorreu.)*
- **Art. 2º, §2º**: em revisão contratual, a nova data-base é a data da revisão.

**Deflação.** O IGP-M teve **cinco meses seguidos de acumulado 12 meses
negativo** (nov/25 a mar/26, −2,67% em fev/26). A jurisprudência (STJ, Tema 678)
aplica índice negativo preservando o valor nominal, mas quem resolve na prática é
a cláusula de trava. **O leitor precisa capturar se a trava existe** — a da
ACADEMIA **não tem**, e o aniversário dela é justamente novembro.

### 5.7 Escalonamento ≠ reajuste, e eles são cumulativos

Escalonamento é **definição de preço**, livre pelo art. 17. Riscos a sinalizar:
degrau em intervalo menor que 12 meses (fulminado pela Lei 10.192); degrau
expresso como percentual sobre índice; degrau sem dizer que não substitui o
reajuste. E a ambiguidade recorrente: **a faixa seguinte é valor absoluto ou
valor na data-base?** O leitor marca como ambíguo em vez de escolher.

### 5.8 Carência: o que continua devido, e se conta para o prazo

Não existe direito legal a carência. Faixas de mercado para **academia: 3 a 6
meses**, ou desconto de 50–70% durante a obra. **O acervo bate:** ACADEMIA teve
5 meses + 3 escalonados; Taipas teve 6 meses grátis + 12 a 50%; X4 teve 2 meses
+ 12 com desconto. **Carência apareceu em 5 de 5 contratos.**

Três pontos que decidem dinheiro: **(a)** o que continua devido — a carência é
*de aluguel*; **(b)** se conta para o prazo — conta, e isso ajuda na renovatória
e atrapalha no reajuste; **(c)** o *clawback*, quase sempre presente.

### 5.9 Encargos: o contrato diz quem paga, não quanto

O leitor produz `{componente, responsável, valor_conhecido?, fonte}` — nunca um
total. Regras supletivas a conferir contra o contrato:

| Encargo | Por lei | Transferível? |
|---|---|---|
| Água, luz, gás da unidade | **locatário** | — (art. 23, VIII) |
| IPTU | **locador** | sim, com cláusula expressa (art. 22, VIII) |
| Condomínio ordinário | locatário | art. 23, XII |
| Condomínio **extraordinário** | **locador** | **não** — cláusula é nula (art. 45) |
| Seguro incêndio | locador | sim, com cláusula expressa |
| Taxa de lixo / taxa de incêndio | **locador** | sim, com cláusula expressa |
| **Taxa de administração imobiliária** | **locador** | **NÃO — repasse é contravenção** |

**Novo, do corpus:** dois contratos embutem o **IPTU dentro do aluguel**
("R$ 5.000,00 cumulado com o IPTU"). O aditivo do MF63 desmembra: R$ 11.260,28
vira R$ 8.354,20 de aluguel + R$ 2.906,08 de IPTU. **Um valor no extrato, duas
linhas de DRE, dois regimes de reajuste.** O campo `aluguel_inclui_iptu` é
obrigatório.

**Específico de academia**: negociar **medição individualizada** de água e
energia antes de assinar — e os contratos do grupo já fazem isso (X4 cl. 6ª,
ACADEMIA cl. 3ª e), com prazo de 30 dias para transferir a titularidade).

### 5.10 Área e endereço não são um número — são vários

Capturar **todos com rótulo**, nunca um só. **Do corpus:** o contrato da Taipas
declara **600 m²**; a matrícula e o IPTU dizem **342 m²**. O estacionamento da
RDP tem cláusula própria de "Divergência de Endereço". Guardar
**contrato × registro × IPTU** lado a lado, com a divergência marcada.

**E endereço igual não é imóvel igual (25/08).** Duas academias do grupo ficam na
**Avenida Rio das Pedras**: a unidade **Rio das Pedras** no nº **341** e a
**Aricanduva** no nº **1.793**. Casar contrato com cadastro por logradouro troca
uma pela outra. O casamento é por **número + matrícula ou inscrição municipal**,
e na dúvida o leitor **pergunta**. Corolário: o contrato da Aricanduva hoje **não
tem cadastro para conciliar** — é o caso que exige a porta
`Novo locação → Importar contrato`, ainda não construída.

### 5.11 Placeholder não é valor

`___`, `(xxx)`, `[__]`, `XXXX`, `N/A`, `-` sobrevivem em contratos assinados.
Tratar sempre como "não informado". E agora também: **texto riscado à mão não é
valor** — marcar a página como alterada manualmente.

---

## 6. Os alertas — a razão de o contrato morar no Legal

| Prazo | Dispositivo | Contado de | Natureza | O que se perde |
|---|---|---|---|---|
| **12 meses antes do fim** | art. 51, §5º | fim do contrato | abre janela | — |
| **6 meses antes do fim** | art. 51, §5º | fim do contrato | **DECADENCIAL** | **o direito de renovar — o ponto comercial** |
| **30 dias após o fim** | art. 56, p.ú. | fim do contrato | prorrogação tácita | vira indeterminado; perde a proteção do art. 8º |
| 3 anos | art. 19 | último **acordo de valor** | habilitação | — (abre revisional) |
| 30 dias | art. 28 | notificação de preferência | caducidade | preferência na compra |
| 90 dias | art. 8º, §2º | registro da venda | decadencial | (a favor: locação se estabiliza) |
| 6 meses | art. 33 | registro do ato | decadencial | adjudicação do imóvel |
| aniversário | contrato | data-base | reajuste | valor envelhece em silêncio |
| fim da carência | contrato | início | financeiro | primeiro aluguel cheio |
| vencimento da apólice | contrato | emissão | garantia | locação sem garantia → despejo liminar em 15 dias |

**A janela da renovatória** (duas fontes publicadas encontradas na pesquisa
trazem a janela **invertida ou errada**; não replicar):

```
ABRE   = data_fim − 12 meses
FECHA  = data_fim −  6 meses     ← último dia
```

**Calculada para os contratos reais:**

| Contrato | Fim | Abre | **Fecha** |
|---|---|---|---|
| Estacionamento X4 | 07/12/2028 | 07/12/2027 | **07/06/2028** |
| ACADEMIA RDP | 11/11/2029 | 11/11/2028 | **11/05/2029** |
| Taipas (renovação) | 30/04/2030 | 30/04/2029 | **30/10/2029** |
| Estacionamento RDP | 15/02/2036 | 15/02/2035 | **15/08/2035** |

É **decadencial** — não se suspende nem se interrompe (CC art. 207), e
**negociação amigável não para o relógio**. Termo final em dia não útil prorroga
para o primeiro dia útil.

**Alertas de defeito formal (D12)** — disparados na importação, irreparáveis
depois. Todos com ocorrência real no acervo:

- **Contrato sem duas testemunhas** → não averbável nem registrável
  (STJ, REsp 475.033/SP). *Ocorreu em 3 documentos.*
- **Caução em imóvel sem averbação na matrícula do bem** (art. 38, §1º).
  *Ocorreu na ACADEMIA — sem prova nos arquivos.*
- **Vinculação do aluguel ao salário mínimo** (art. 17). *Ocorreu na Taipas.*
- **Reajuste com periodicidade inferior a um ano** (Lei 10.192, art. 2º, §1º).
  *Programado no contrato da X4.*
- **Despesa extraordinária transferida ao locatário** (art. 22, X + art. 45).
  *Fundo de reserva, na ACADEMIA.*
- **Fiador PF casado sem outorga do cônjuge** → fiança ineficaz (Súmula 332).
  *Não ocorreu — os dois contratos com fiança têm o casal assinando.*
- **Duas garantias empilhadas** → nulo e contravenção (art. 37, p.ú. + 43, II).
- **Assinatura eletrônica não-ICP em contrato que precisa ir a registro** →
  o cartório recusa.

---

## 7. Esquema de extração

### 7.1 Ficha comum (núcleo — todo contrato)

`tipo_documento` · `titulo_instrumento` · `numero_contrato` · `partes[]`
(papel, nome/razão social, CPF/CNPJ, NIRE, IE, CCM, endereço, representante,
cônjuge, e-mail) · `data_assinatura` · `data_inicio_vigencia` · `data_termino` ·
`prazo_meses` · `renovacao` · `rescisao` · `foro` · `testemunhas[]` · `anexos[]` ·
`assinatura` (tipo, provedor, hash, signatários; **ou cartório, selo, data**) ·
`aditivos[]` (event log) · `clausulas_texto[]` · **`paginas_alteradas_a_mao[]`**.

### 7.2 Perfil LOCAÇÃO

**Imóvel** — endereço **do contrato**, **do registro** e **do IPTU** (os três) ·
complemento · `areas[]` com rótulo e fonte · vagas · matrícula **ou transcrição**
· cartório/CRI · inscrição municipal · destinação/ramo permitido ·
`divergencias_declaradas[]`.

**Econômico** — `aluguel_base` · **`aluguel_inclui_iptu`** · `escalonamento[]`
`{de, ate, valor, instrumento, citacao}` · `carencia`
`{meses, total_ou_percentual, encargos_isentos?, conta_para_prazo?, clawback}` ·
`reajuste` `{indice, periodicidade, data_base, primeiro_reajuste_mes,
trava_negativa, cascata_substitutiva}` · `percentual_faturamento` ·
`vencimento_dia` · **`pagador` `{nome, cpf_cnpj, banco, agencia, conta, pix,
papel}`** · `mora` `{multa%, juros%, indice_correcao}`.

**Encargos** — `[{componente, responsavel, valor_conhecido?, clausula}]`.

**Garantia** — `{modalidade, valor, fiador{...}, imovel_caucionado{matricula,
averbado?}, apolice{...}, conjuge_assinou}`.

**Jurídico** — `renuncia_benfeitorias` · `clausula_vigencia_alienacao` ·
`averbado_preferencia` · **`registrado_vigencia`** (são atos diferentes) ·
`change_of_control` · `cessao_sublocacao` · `preferencia` · `is_bts` ·
`renuncia_revisao_expressa` · `make_good` · **`vedacao_denuncia_vazia`**.

**Contábil (IFRS 16 / CPC 06 R2)** — **`prazo_nao_cancelavel`** (≠ prazo total:
o estacionamento da RDP é 120 meses com saída livre a partir do 60º) ·
`opcoes[]` · `pagamento_fixo` · `pagamento_variavel_indexado` ·
`pagamento_variavel_desempenho` · `componente_nao_lease` ·
`taxa_desconto_incremental`.

> **Por que guardar o bloco contábil se o M4 não é obrigado ao CPC 06 (R2)?**
> Não é mesmo — a obrigatoriedade é de companhia aberta e sociedade de grande
> porte. Mas capturar agora custa quase nada e reconstruir depois é um projeto.
> Estudo FIPECAFI/USP com as 11 maiores varejistas da B3 mediu, na adoção,
> **EBITDA +35%**, capital de terceiros **+49%**, liquidez geral **−19%**.

### 7.2.1 Dois modelos, dois trabalhos — pergunta do Gustavo (25/08)

> *"Esse OCR tem um modelo de IA integrado, ou o OCR também conta
> obrigatoriamente com um modelo de IA?"*

Tem rede neural dentro, sim: o Tesseract 4 em diante é uma **LSTM**, e o
`por.traineddata` são pesos treinados. Mas é modelo de outra natureza.

| | **OCR — Tesseract** | **Modelo de linguagem — Opus 5** |
|---|---|---|
| o trabalho | pixel → caractere | texto → significado |
| roda onde | no container, CPU, offline | na API, por token |
| custo | **zero por página** | ~US$ 0,40 por contrato |
| chave / conta | nenhuma | sim |
| sabe o que é aluguel | **não, e nunca vai saber** | sim |
| como erra | letra trocada, linha perdida | conclusão errada **com cara de certa** |

A pergunta afiada por trás dessa é outra: **se o modelo enxerga imagem, para que
Tesseract?** Três motivos, e o primeiro sozinho decide.

1. **Sem OCR não há citação.** Imagem não é citável (**D20**). O texto do OCR é o
   que ancora o trecho — é a Regra 1 inteira.
2. **Sem OCR não há busca.** *"Quais contratos falam em arbitragem"* tem que ser
   uma consulta, não 106 páginas relidas por modelo.
3. **OCR se faz uma vez; a pergunta se faz muitas.** O mesmo texto é reusado pela
   extração, pelos validadores, pela busca e por toda reextração futura quando o
   perfil mudar.

E um motivo para mandar **também** a imagem, nas páginas que importam: o que o
OCR perde. Texto riscado à mão (Taipas), tabela em grade, carimbo de cartório por
cima do texto. O olho do modelo pega o que o `--psm 6` atropela.

**O desenho, então, é os dois.** Tesseract para a âncora e para o arquivo; a
vista do modelo sobre a mesma página para a fidelidade.

### 7.2.2 O que a leitura exige de um modelo

Não é "o mais novo". É esta lista:

- **visão** — a página é imagem
- **contexto longo** — a cadeia da ACADEMIA são 23 páginas, e há documento de
  90 MB no acervo
- **citações**
- **strict tool use** — a ficha são 41 campos tipados
- **português jurídico**
- **confiabilidade multi-agulha** — é o que de fato separa os modelos: um modelo
  cai de **89% (1 agulha) para 56% (8 agulhas)** em 1M de tokens, e uma ficha de
  locação são **41 agulhas de uma vez**

Os quatro modelos atuais atendem os cinco primeiros. O sexto é o que decide — e é
a razão do **D19**.

### 7.3 Pipeline

```
PDF/foto → OCR local, Tesseract (SEMPRE — 10 de 10 são imagem)
        → o texto vira o documento CITÁVEL; a imagem vai junto, sem citar
        → isolar manifesto de assinatura / carimbos de cartório
        → detectar Quadro-Resumo (namespace separado)
        → detectar rasura, texto riscado, campo em branco
        → identificar tipo e perfil · agrupar cadeia (contrato + aditivos)
        → recuperar trechos por campo (chunk focado, não contexto bruto)
        → extração com structured output + citação obrigatória
        → validações determinísticas   ← extenso × algarismo, datas coerentes,
        → validações LEGAIS (D12)         faixas contíguas, soma dos prazos
        → COMPARAR com o cadastro existente (D10)
        → CONFERÊNCIA HUMANA
        → grava: cadastro (Finance) + ficha (Legal) + arquivo + trilha
```

Sobre recuperar trecho em vez de jogar o PDF inteiro: em *multi-needle* a 1M
tokens, um modelo cai de 89% (1 agulha) para 56% (8 agulhas). Uma ficha de
locação é multi-needle por construção. Um pipeline com filtro de página antes do
extrator levou acurácia por campo de **9,13% para 80,87%** num corpus de
documentos financeiros digitalizados — que é exatamente a natureza deste acervo.

---

## 8. Confiança e conferência

- Confiança é **por campo**, nunca por documento.
- **Modelos são mal calibrados por padrão** — pode declarar 95% e acertar 72%.
  Medir com ECE, calibrado sobre a distribuição observada, não sobre 0,5.
- **Pedir ao modelo uma nota de 1 a 10 calibra melhor que self-consistency** —
  ECE 0,166 contra 0,229, com 5× menos custo.
- Bandas da indústria: 90–100% auto · 70–89% revisão · <70% manual.
  **No M4, dinheiro e data nunca entram na banda "auto"**, com qualquer
  confiança. Com OCR, isso vale em dobro.
- **Fila de exceção por campo, não por documento.**
- **Log de correção** — é a trilha de auditoria **e** o dataset de avaliação.
- Métrica de negócio é o **par** (acurácia, % que precisou de revisão).

---

## 9. O que o Finance recebe

Dos 41 campos, o cadastro de locação usa 8: descrição · unidade · linha de DRE ·
valor mensal · escalonado · contas separadas (energia/água) · início (mês/ano) ·
prazo em anos. Mais o vínculo `contrato_id`.

**Buracos confirmados pelos contratos reais:**

**A. Reajuste não tinha campo no cadastro — passa a ter (D17).** A ACADEMIA
reajusta por **IGP-M todo novembro**. O primeiro (nov/2025) caiu com o índice em
**−0,11%** e o contrato não tem trava. O segundo é **nov/2026**. O campo guarda
**índice + periodicidade + data-base + trava**, quatro coisas, e o app **avisa no
aniversário sem aplicar nada sozinho**.

**B. Primeiro mês proporcional.** → **D7**

**C. Duplicação.** Dois cadastros na mesma linha **somam sempre**. Por isso
**D10**: importar compara e corrige — e por isso **D14**: a correção tem porta
própria no menu da linha, sem passar por "Novo locação".

**C.1. Um mês de deslocamento cria um mês na outra ponta.** O cadastro da
ACADEMIA vai de out/2024 a set/2029; o contrato vai de nov/2024 a out/2029.
São 60 competências dos dois lados, mas não as mesmas 60: out/2024 sai e
**out/2029 entra**. Conferido: −38.000 (out/2024) −190.000 (5 meses de carência)
−26.000 −8.000 −4.000 (as três faixas do aditivo) **+38.000 (out/2029)** =
**−228.000**, que é exatamente 2.280.000 − 2.052.000. A linha do fim é a que
ninguém enxerga corrigindo à mão, e é a que fecha a conta.

**D. Carência e escalonamento não cabem no modelo atual** — e os dois cadastros
da RDP precisam deles. Ver a auditoria.

**E. Vencimento passa a ter campo (D17); pagador ainda não.** O contrato da
ACADEMIA vence **dia 12**, o aditivo diz **dia 11** e o extrato mostra **dia 15** —
três datas que só viram conflito visível depois que existe onde guardar a
primeira. É o campo que liga competência a caixa: sem ele a Conciliação Bancária
não sabe em que dia procurar o débito. O **pagador** continua sem campo, e em 4
dos 5 contratos quem recebe não é o locador. → **D11**

---

## 10. Números de referência (medidos em 25/08/2026 — reconferir na data de uso)

**Índices, acumulado 12 meses em jul/2026:** IGP-M **+2,76%** · IPCA **+4,44%** ·
INPC **+4,10%** · IGP-DI **+2,77%** · IVAR **+5,09%**. Selic **14% a.a.**

**IGP-M 12 meses por mês de aniversário** (o número que o contrato aplica):
ago/25 +3,03% · set/25 +2,82% · out/25 +0,92% · **nov/25 −0,11%** ·
dez/25 −1,05% · jan/26 −0,91% · fev/26 −2,67% · mar/26 −1,83% · abr/26 +0,61% ·
mai/26 +1,95% · jun/26 +3,16% · jul/26 +2,76%.

**A ordem se inverteu.** Em 2020+2021 o IGP-M acumulou **+45,0%** contra
**+15,0%** do IPCA. Hoje **82% a 98% dos contratos de FII de galpão são IPCA**.
No acervo do grupo: **ACADEMIA e Taipas em IGP-M**, **Estacionamento RDP, X4 e
MF63 em IPCA**.

**Custo de ocupação — academia:** saudável **8–12%** do faturamento bruto; acima
de 15% pressiona; acima de 18% inviabiliza. Smart Fit 2025: **18,4%**, CAPEX
médio **R$ 6,3 mi por unidade própria**.

---

## 11. Em aberto

- **D5** Reajuste: aviso pendente, aplicação automática, ou nada por ora?
- **D6** Prazo em meses (o formulário só aceita anos) — e o Estacionamento RDP
  tem **120 meses**, que o modelo em anos comporta mas o cadastro atual não reflete.
- **D7** Primeiro mês proporcional vira faixa de escalonamento?
- ~~**D8** Quem pode importar; controle de acesso ao documento.~~ **Respondido
  pelo D21: admin, por enquanto.** Fica anotado que "por enquanto" é literal —
  contrato tem CPF de fiador, valor de garantia e matrícula de imóvel caucionado,
  e a hora de rever isso é quando alguém que não é admin precisar ver um contrato.
- Aditivo: tela própria de "vincular a contrato existente" ou o leitor decide?
- Como tratar **sobreposição de vigências** (Taipas: maio e junho de 2025).
- Qualidade mínima de OCR aceitável; o que fazer com foto de celular.

## 12. Próximo passo

**O trabalho é construir o leitor.** As questões jurídicas e as correções de
cadastro não são tarefa à parte: o cadastro se corrige **pelo próprio leitor**
(D14), e o que é jurídico fica registrado como pendência no Legal (§6) — não como
lista de afazeres. O inventário do que foi encontrado continua em
`Contratos_Auditoria_do_Corpus_Real_2026-08-25.md`, §9.

De pé até aqui, construído fora do app para poder ser medido antes de embutido:

| Peça | Onde | Estado |
|---|---|---|
| OCR de todo o acervo | `ocr.py` | **funciona** — 104 de 106 páginas com texto, 2.008 caracteres por página |
| Validadores determinísticos | `validadores.py` | **funciona** — extenso × algarismo, 7 regras legais, janela da renovatória, total nominal |
| Protótipo do fluxo | artefato publicado | **funciona** — os dois caminhos (D14), conferência com citação, conciliação campo a campo, sugestões de DRE (D16) |
| Extração dos 41 campos | — | **falta** |
| Acurácia medida contra o gabarito da auditoria | — | **falta** — depende da anterior |

O gargalo é um só: **onde a chamada ao modelo roda e com que chave.** Tudo antes
dela e tudo depois dela já está de pé.

Falta ler: `MF63 Contrato escaneado.pdf` (19 pg) e `contrato escaneado.pdf` (13 pg).

---

## 13. Fontes da pesquisa

**Legislação** — Lei 8.245/91 · Lei 12.744/2012 (art. 54-A, BTS) ·
Lei 10.192/2001 (anualidade) · Lei 6.015/73 (registro × averbação) ·
Lei 14.063/2020 e MP 2.200-2/2001 (assinatura eletrônica) · CPC art. 784 ·
CC arts. 96, 207, 412, 413, 1.255, 1.647 · CTN arts. 32, 34, 123.

**STJ** — Súmula 335 (renúncia a benfeitorias) · Súmula 332 (fiança sem outorga)
· Súmula 614 (IPTU e locatário) · REsp 1.971.600/2023 (renovação máx. 5 anos) ·
EREsp 1.411.420 (benfeitorias na revisional) · REsp 1.361.191 (Tema 678,
deflação) · REsp 1.409.849 (13º aluguel) · REsp 1.535.727 (cláusula de raio) ·
REsp 475.033 (duas testemunhas) · REsp 2.220.656/2026 (chaves e fiador) ·
REsp 2.233.373/2026 (retenção e inadimplência) · REsp 2.229.517/2026 (valor da
causa em BTS).

**Índices** — FGV/IBRE (IGP-M, IGP-DI, IVAR) · IBGE (IPCA, INPC).

**Extração/CLM** — CUAD (NeurIPS 2021) · arXiv 2510.19334 (o F1 0,80 × 0,43) ·
arXiv 2510.23066 (pipeline multi-estágio, 9,13% → 80,87%) · arXiv 2608.14639
(risco por campo) · Chroma Research (context rot) · Anthropic Citations API ·
IFRS 16 / CPC 06 (R2) · FIPECAFI/USP.

**Corpus real** — 10 documentos da pasta `Downloads/Contratos` do Gustavo,
5 imóveis, 5 locadores. Auditoria completa em documento próprio.

⚠️ **Desinformação identificada e a bloquear**: conteúdo SEO tipo *"Nova Lei do
Inquilinato 2026"* que **não cita número de lei nenhum**. **A Lei 8.245/91 não
muda desde 2012.** O que se move é a jurisprudência.

