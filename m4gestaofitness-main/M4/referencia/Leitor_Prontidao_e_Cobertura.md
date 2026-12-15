---
tipo: referencia
area: legal
---

# Prontidão do leitor — o que existe, o que falta, e como medir

**25/08/2026.** Escrito depois de o Gustavo dizer que virão outras dezenas de
contratos diferentes. Complemento de `Leitor_de_Contratos_Documento_Vivo.md`.

---

## 1. O estado honesto, hoje

**O leitor não existe.** Não há uma linha de código dele.

O que existe são três coisas, e nenhuma é o leitor:

| O que existe | O que é de fato |
|---|---|
| `Leitor_de_Contratos_Documento_Vivo.md` | o **desenho** — arquitetura, esquema de 41 campos, regras, alertas |
| O protótipo publicado | um **HTML clicável**. As citações são `<span>` escritos à mão; a tabela de escalonamento é HTML digitado; nada é extraído |
| `Contratos_Auditoria_do_Corpus_Real_2026-08-25.md` | **eu lendo imagem e digitando**. 8 documentos, 104 páginas, uma sessão inteira |

**O terceiro item é o mais fácil de confundir com o produto.** Aquilo não foi o
leitor rodando: foi leitura manual, feita uma vez, sem OCR, sem esquema, sem
confiança, sem persistência. Se chegarem 40 contratos amanhã, nada acontece
sozinho.

### O que precisa ser construído

| Peça | Existe? |
|---|---|
| Pipeline de OCR (deskew, contraste, isolar carimbo de cartório e manifesto) | não |
| Extração guiada por esquema (structured output, 41 campos tipados) | não |
| Ancoragem de citação em código (página + bbox + trecho) | não |
| Confiança por campo, calibrada | não |
| Tela de conferência de verdade (a do protótipo é maquete) | não |
| Armazenamento: `contratos`, `contratos_extracao`, vínculo com `extras` | não |
| Cadeia de aditivos (event log) e regra de supersessão | não |
| Comparação contra o cadastro existente (D10) | não |
| Validações legais (D12) | não |
| Motor de alertas de prazo | não |
| Conjunto de aferição | **sim, em parte** — ver §3 |

---

## 2. O que 10 contratos provam, e o que não provam

### Provam

A **variedade já encontrada valida a arquitetura**. Cinco redatores diferentes,
cinco formatos, e nenhum template em comum:

- contrato institucional com **Quadro Resumo** formal (ACADEMIA)
- contrato de escritório, cláusulas em ordinal por extenso (Estacionamento RDP)
- minuta simples com bloco de cabeçalho (X4)
- contrato datilografado antigo, com correção **riscada à mão** (Taipas 2020)
- aditivo em papel timbrado de imobiliária, assinado por **AludeSign** (MF63)

Isso é evidência real de que **template não funciona** e de que **núcleo + perfis**
é o formato certo. Não é opinião: são cinco layouts incompatíveis no mesmo acervo.

### Não provam

Os 10 são uma amostra **estreita em cinco direções**. As dezenas que vêm vão
quebrar cada uma:

| Direção | Os 10 têm | O que virá |
|---|---|---|
| **Papel do grupo** | grupo sempre **locatário** | contratos em que o grupo é **locador** (sublocação de espaço, quiosque, estúdio) — inverte quem deve o quê |
| **Tipo de imóvel** | prédio de rua, galpão, terreno | **shopping center**: aluguel mínimo × percentual sobre faturamento, CTO, fundo de promoção, 13º aluguel em dezembro, cláusula de raio. **Zero exemplos hoje** |
| **Tipo de locador** | PF, espólio, Ltda pequena | **fundo imobiliário / grande proprietário**: quadro-resumo de 3 páginas, dois CNPJs na mesma parte (fundo + administrador), anexos separados, DocuSign |
| **Geografia** | 100% São Paulo capital | outro município = outro formato de inscrição municipal, outro cartório, outra convenção de matrícula |
| **Qualidade do arquivo** | digitalização de mesa, legível | **foto de celular** torta, página faltando, PDF de 12 MB com uma página em branco no meio, `.docx` de minuta não assinada |

E faltam tipos de instrumento inteiros: **built-to-suit**, **distrato**,
**cessão de ponto**, **contrato com dois imóveis no mesmo instrumento**,
**anexos separados** (laudo de vistoria, planta, memorial descritivo).

> **Regra de leitura desta tabela:** cada linha da coluna direita é um caso que o
> leitor vai errar em silêncio se ninguém tiver escrito o campo antes. Shopping é
> o mais grave — um contrato de shopping tem um **aluguel que não é um número**,
> e um leitor que devolve "aluguel: R$ 20.000" está errado por construção.

---

## 3. O ativo escondido desta sessão

**Os 8 contratos foram lidos à mão e as respostas estão escritas.** Isso não é
subproduto — é o **conjunto de aferição** (*gold set*), e é a peça mais cara de
montar num extrator de contratos.

Referência de mercado: o **CUAD** — 510 contratos anotados — custou anotadores
com 70 a 100 horas de treinamento, 5 a 10 minutos por página, cada página
revisada 4 vezes. Valor estimado do dataset: **mais de US$ 2 milhões**.

O grupo já tem o começo do seu:

| Contrato | Campos com resposta conhecida |
|---|---|
| ACADEMIA RDP + aditivo | prazo, valor, carência, escalonamento de 5 faixas, reajuste, vencimento, garantia, matrícula, IPTU |
| Estacionamento RDP | prazo de 120 meses, 3 faixas, reajuste do 25º mês, fiança, transcrição |
| Taipas + renovação + averbação | 4 patamares de valor, sobreposição de vigência, averbação AV.8/9/10, área 600 × 342 |
| X4 | extenso divergente, carência + desconto, testemunhas ausentes |
| MF63 aditivo | desmembramento aluguel/IPTU com as quatro contas |

**Regra a adotar desde já:** todo contrato novo que chegar é lido **uma vez à
mão** e vira caso de aferição, antes de o leitor tentar. É o que permite
responder "quanto ele acerta" com número, e não com impressão.

---

## 4. O que "pronto" deve significar · PROPOSTA (D13)

> **"Pronto para ler" nunca deve significar "pronto para ler sozinho".**
> Dinheiro e data são confirmados por uma pessoa, sempre, com qualquer nível de
> confiança. Isso não é limitação temporária do leitor — é o desenho.

O que muda com o tempo não é *se* alguém confere, é **quanto tempo leva**.

### A barra, em três números

| Métrica | Como se mede | Alvo inicial |
|---|---|---|
| **Acurácia por campo** | contra o conjunto de aferição, campo a campo | ≥ 90% nos 8 campos do Finance |
| **Taxa de correção** | % de campos que o humano mudou | ≤ 15% |
| **Tempo de conferência** | do "ler" ao "lançar", contrato de 20 páginas | **< 10 minutos** |

O terceiro é o que decide se a ferramenta vive. Hoje o mesmo trabalho leva
**horas**. Um leitor com 85% de acerto e conferência de 8 minutos é útil; um com
97% e conferência de 40 minutos não é.

### Por que não prometer mais que isso

O estudo mais próximo do caso (arXiv 2510.19334) mede extração de contratos com
LLM em duas configurações:

| | F1 |
|---|---|
| 8 campos de metadado genérico | **0,80** |
| **40+ campos de locação** | **0,43** |

E um pipeline multi-estágio sobre **documentos financeiros digitalizados** — que
é exatamente a natureza deste acervo — leva a acurácia por campo de **9,13% para
80,87%**. Ou seja: com pipeline bom, ~80% por campo é o estado da arte para este
tipo de documento. **Fornecedor que promete 95-98% está medindo poucos campos
fáceis.**

Por isso a barra é o **par** (acurácia, tempo de conferência), nunca acurácia
sozinha. E por isso a citação obrigatória não é enfeite: é ela que faz a
conferência caber em 10 minutos.

---

## 5. Ordem de construção para aguentar dezenas

| # | O que | Por que primeiro |
|---|---|---|
| 1 | **Ingestão + OCR + arquivo** | sem isso não há nada. E resolve o problema imediato: os contratos ficam guardados e buscáveis mesmo antes de qualquer extração |
| 2 | **Extração dos 8 campos do Finance, com citação** | fatia estreita, alvo de acurácia alcançável, valor imediato |
| 3 | **Tela de conferência** | é o que faz o tempo cair. Sem ela, o resto não serve |
| 4 | **Comparação com o cadastro existente (D10)** | é o que transforma "importar" em "auditar" — e já tem 2 casos reais esperando |
| 5 | **Cadeia de aditivos** | sem isso o valor vigente está errado em metade do acervo |
| 6 | **Motor de alertas** | a primeira janela de renovatória abre em **dez/2027**. Há tempo, mas é o que justifica o contrato morar no Legal |
| 7 | **Ficha jurídica completa (33 campos)** | quando o Legal existir |
| 8 | **Validações legais (D12)** | vale muito e é barato depois de 2 e 7 |
| 9 | **Perfil shopping** | só quando aparecer o primeiro contrato de shopping — e aí o aluguel deixa de ser um número |

**Os passos 1 a 3 são o mínimo que já paga.** Guardar, ler os oito campos e
conferir rápido resolve o problema de hoje. O resto é acumulação.

---

## 6. O que fazer com as dezenas que vêm

1. **Não esperar o leitor para juntar os contratos.** Quanto antes estiverem
   numa pasta só, mais cedo o passo 1 tem o que ingerir.
2. **Junto do contrato, guardar os anexos** — laudo de vistoria, planta, apólice,
   comprovante de averbação, procuração. Metade das pendências da auditoria é
   documento que existe e não estava na pasta.
3. **Avisar quando aparecer o primeiro de um tipo novo** — shopping, BTS,
   contrato em que o grupo é locador, contrato fora de SP. Cada um desses é um
   perfil ou uma extensão de perfil, não mais um arquivo.
4. **Ler à mão o primeiro de cada tipo novo** e mandar para o conjunto de
   aferição (§3).

---

## 7. Resposta curta

**O desenho está pronto para dezenas. O leitor não está construído.**

O que a variedade dos 10 já mostrou é que a arquitetura escolhida — núcleo comum
mais perfil por tipo — é a que aguenta. O que ela não mostrou é shopping, BTS,
locador institucional e o grupo na ponta de locador, e cada um desses vai exigir
campo novo.

E mesmo construído, o leitor entrega **proposta com citação**, não lançamento
automático. Quem lança é uma pessoa. A meta é que essa pessoa gaste dez minutos,
não três horas.

