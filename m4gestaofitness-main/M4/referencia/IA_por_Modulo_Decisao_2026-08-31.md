---
tipo: referencia
area: metodo
---

# Uma IA por módulo — onde ela entra no M4 Legal

**31/08/2026.** Decisão de arquitetura, tomada na conversa. Nada implementado.

> **A pergunta do Gustavo:** *"No Finance já temos uma IA de consulta, quero ter uma IA
> para cada módulo futuramente com identidade própria. Essa mesma IA que eu gostaria de
> ter no Legal poderia fazer isso de leitura/conciliação/interpretação?"*
>
> **A resposta, acordada:** a **interpretação** sim — é exatamente o trabalho dela. A
> **leitura** e a **conciliação** não, e por razões diferentes.

---

## 1. Três máquinas que parecem uma

| | o que é | onde vive | modo | escreve? | é a IA do módulo? |
|---|---|---|---|---|---|
| **ler o papel** | OCR + extrair campo com citação | worker da Fly · `claude-opus-5` | assíncrono, em lote, disparado pelo upload | **sim** (`legal_campos`, `legal_faixas`) | não |
| **conciliar** | comparar contrato × cadastro | `veredito.ts`, `comparacao.ts`, `escalonamento.ts` | síncrono, determinístico | não | **não, e nunca** |
| **interpretar / conversar** | "por que este escalonamento existe?", "onde os papéis discordam?" | ainda não existe | síncrono, conversacional | não | **é ela** |

### 1.1 Por que a leitura não vira assistente

É **esteira, não conversa**: dispara sozinha no upload, roda em lote, demora minutos e
**grava no banco**.

A assimetria de erro é o argumento inteiro:

> Assistente errado → a pessoa lê uma resposta errada e pergunta de novo.
> **Leitor errado → fica um número errado no DRE, com citação de página e cara de
> legítimo.**

Por isso as travas do leitor são `check` do Postgres, não instrução de prompt — o
modelo não consegue desobedecer nem querendo:

```sql
-- legal_campos_citacao_ck
nao_encontrado OR (trecho IS NOT NULL AND documento_id IS NOT NULL AND pagina IS NOT NULL)
```

Um assistente conversacional não tem onde pendurar uma trava dessas: ele responde em
prosa, e prosa não passa por `check`.

### 1.2 Por que a conciliação nunca vira IA

É ela que permite a tela dizer **"4 de 4 conferem"** e alguém poder auditar campo por
campo. Se um modelo decidisse o que confere, ninguém conseguiria explicar por quê — e a
correção do cadastro, que escreve no Finance e move o DRE, ficaria sem lastro.

O Orion já opera sob a mesma regra, escrita em `Orion_Escopo_Completo.md`:

> *"O modelo nunca calcula. Ele escolhe a ferramenta e redige a resposta; todo número vem
> de código determinístico que lê o banco. É o que permite colocar o Orion na frente de
> um sócio."*

**A regra é a mesma nos dois módulos.** Muda o que ela protege: no Finance, o número do
sócio; no Legal, a citação que sustenta uma correção.

---

## 2. O que a IA do Legal faz

Lê **o que o leitor já gravou** — parecer, campos com citação, faixas, texto das páginas
em `legal_paginas` — e responde sobre isso.

É a capacidade **(b)** do `Leitor_Que_Interpreta_Desenho_2026-08-31.md` ("o parecer de
leitura como seção da ficha"), numa forma melhor: **conversa em vez de seção estática.**

**O caso de aferição já existe.** Ela teria dito, em 31/08 de manhã:

> *"O contrato diz término da carência em 11/05/2025 e o aditivo diz 11/04/2025 — os dois
> falam da mesma carência."*

Isso valeu a sessão inteira e ninguém tinha perguntado.

### 2.1 As travas que ela herda inteiras

- **Toda afirmação carrega página e trecho.** Sem citação, não sai.
- **Falsidade é zero, sempre** — afirmação sem trecho que a sustente é falha
  eliminatória, não ruído tolerável. Prosa é onde um modelo inventa com mais facilidade.
- **Não diz qual cláusula prevalece.** Levanta a pergunta, mostra os dois trechos. Não é
  parecer jurídico (§9 do desenho do leitor).
- **Quem lança é uma pessoa.** Sem exceção.
- **Só leitura.** Nenhuma ferramenta dela escreve. Corrigir o cadastro continua sendo
  botão que uma pessoa aperta.

---

## 3. O que tem de acontecer antes: extrair o Orion

**O Orion não é compartilhável hoje.** São **29 arquivos** em `src/lib/finance/ia/`,
mais cinco componentes (`FinanceAssistant`, `OrionMark`, `OrionElicitacao`,
`OrionEtiquetas`, `OrionResultados`) e uma tela (`finance/orion-uso`).

Copiar isso para o Legal seria o **maior** caso do erro que a `CONVENCAO_modulos.md`
nomeia — *"tela copiada em vez de compartilhada, e as cópias divergindo sem ninguém
perceber"* — maior que o `CareIdentityHeader`, maior que a paleta duplicada do Care.

### 3.1 O corte

| **casca** (compartilhada, uma vez) | **ficha** (por módulo, no registry) |
|---|---|
| gateway (roteador + escritor, streaming, falhas com motivo) | nome e marca do assistente |
| memória de conversa, encadeamento de ferramentas | catálogo de ferramentas |
| sugestões contextuais, saudação, falha com saída | permissões por papel |
| defesa contra injeção de texto vindo do banco | vocabulário e alvos |
| painel de uso, limite por usuário, cache, degradação | personalidade e tom |
| testes de regressão do roteador | invariantes do módulo |

É a mesma regra que já vale para cor, ícone, manifesto e e-mail: **se muda por módulo, é
campo no registry — nunca `if (modulo)` dentro do componente.** Destino:
`src/lib/ia/` + `MODULES.legal.ia`.

**Custa uma vez e paga Legal, Human e Supply.**

### 3.2 Timing a favor

Com **só `admin`** no Legal (decisão de 31/08), a barreira de permissão do assistente
nasce trivial — uma linha. No Orion ela tem quatro papéis, recorte forçado de unidade e
a regra de `participacaoSocio`. **É o melhor momento possível para construí-la:** ela
cresce junto com os papéis, em vez de ser retrofitada em cima de um catálogo pronto.

---

## 4. Decisões ainda abertas

**~~(1) O provedor.~~ Decidido em 31/08.**

| trabalho | motor | onde |
|---|---|---|
| roteador e escritor do **Taurus** | **OpenAI** `gpt-5.6-sol` | casca compartilhada, conta `m4-orion` |
| roteador e escritor do **Orion** | **OpenAI** `gpt-5.6-sol` | idem — sem mudança |
| **leitor** (extração) e **parecer** | **Anthropic** `claude-opus-5` | worker da Fly |

**A razão, escrita para poder ser contestada depois:** continuidade. *"Melhor continuarmos
na OpenAI já que lá foi o primeiro"* — uma chave, uma conta, um teto de saldo, um jeito de
falhar, um conjunto de idiossincrasias de prompt. O Taurus nasce dentro da casca do Orion
sem custo de integração.

**O leitor não se move**, e a razão é preço, não preferência: trocá-lo obriga a reler as
duas cadeias, refazer as 8 conferências da ACADEMIA e os 3 degraus do ESTACIONAMENTO, e
revalidar a disciplina de citação contra outra implementação de ferramenta. Sem ganho de
segurança — as travas são `check` do Postgres e valem para qualquer fornecedor.

### 4.1 A lacuna que esta decisão fecha, e a que ela não fecha

**Levantado em 31/08:** não existe, em documento nenhum do projeto, uma comparação de
provedores. O que existe é medição minuciosa **dentro** da OpenAI (custo por pergunta, o
cache inútil no uso real, a saída sendo metade do custo, `gpt-5.6-luna` reprovado 101/161)
— rigor exemplar aplicado ao interior de uma escolha que ninguém examinou. E a mesma
lacuna se repetiu em 25/08, na direção oposta, quando o leitor nasceu na Anthropic sem
comparação registrada.

É o mesmo defeito da coluna `mes_ordinal` que nunca virou migration: **decisão tomada de
passagem, que não fica escrita.**

Esta seção fecha metade — a decisão agora está escrita, com a razão. **Não fecha a outra
metade:** a escolha continua sendo por continuidade, não por medição. Se um dia valer
medir, o instrumento já existe e não precisa ser construído: os **143 casos de regressão
do roteador** mais o `UsoTokens` do gateway dão acerto, tokens e latência para o tráfego
real. É uma tarde de trabalho, não um projeto.

### 4.2 O que precisa mudar na extração, por causa disto

Hoje `gateway.server.ts` traz `https://api.openai.com/v1/responses` escrito no arquivo, e
o parser de streaming entende os eventos daquela API (`response.output_text.delta`,
`response.completed`, `incomplete_details`). O comentário promete *"trocar o roteador
depois é uma linha só"* — **hoje não é**: é reescrever o parser.

Na extração para `src/lib/ia/`, o provedor vira **campo da ficha**, não endereço no
código. Isso não muda a decisão de hoje; garante que ela continue reversível.

**~~(2) O nome.~~ Decidido em 31/08: a IA do M4 Legal chama-se `TAURUS`.**

Orion e Taurus são **vizinhos no céu** — o cinturão de Órion aponta para o Touro, e as
duas são o par clássico do céu de inverno. Isso fecha uma convenção sem precisar dizê-la
duas vezes: **as IAs do M4 têm nome de constelação.** Human e Supply herdam a regra.

O que o Taurus veste vem de `marca.ts` do Legal (`#468ADD`), não do vermelho do Finance,
e a forma do selo segue o `Orion_Padrao_Visual_e_Resposta.md`: **círculo, nunca quadrado
sólido** dentro do produto — o quadrado fica só no ícone do app.

Uma diferença de conteúdo que muda a primeira faixa da resposta: no Orion, o **destaque**
é um número vindo de ferramenta determinística. No Taurus, o destaque é **uma citação** —
página e trecho. A forma dos cinco blocos serve aos dois; o que ocupa o primeiro muda.

**(3) Quantas ferramentas na primeira versão.** O Orion nasceu com 25. O Legal tem muito
menos matéria: contratos, documentos, campos, faixas, correções, o parecer. Uma primeira
lista honesta é de seis a dez.

---

## 5. Onde isto entra na fila

```
Degrau 0 (data do documento)
   └─→ comparação entre documentos da cadeia   ← capacidade (a) do leitor
          └─→ parecer de leitura (passada 1)   ← a matéria-prima
                 └─→ IA do Legal (conversa sobre o parecer)
                        ↑
                 extrair o Orion  ────────────┘
```

- **Degrau 0** e **passada 1 do leitor** não passam pelo Lovable: worker + banco.
  **Crédito do Lovable: zero.**
- **Extrair o Orion** é independente de tudo acima e pode andar em paralelo.
- A **IA do Legal** é a última: precisa de matéria sobre o que falar e de casca onde
  morar.

