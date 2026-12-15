---
tipo: referencia
area: legal
---

# Handoff — o leitor automático do M4 Legal

**Escrito em 07/09/2026 · 10:20 UTC**, com medição direta no banco vivo (`umwcyhvhtukgknhrvvee`)
e nos arquivos do clone. Escopo: **só o leitor** — do upload à conciliação. Nada de área M4,
banco em São Paulo, Care ou conciliação bancária.

---

## 0. Antes de escrever uma linha

Leia, **inteiros e do repositório** (não de cópia, não aos pedaços):

1. `CLAUDE.md` — as regras. As que mais pesam aqui: **§1** (medir na fonte; as três perguntas),
   **§3** («não sei» ≠ «não há», e o inverso), **§4.1/§4.2** (permissão e RLS), **§6.1** (o leitor:
   contiguidade é do DOCUMENTO, não do flag), **§6.2** (releitura refaz a extração), **§7**
   (impressões digitais), **§9** (o que não se faz).
2. `.claude/skills/design-m4/SKILL.md` — ⚠️ **mudou três vezes em 06/09** (`097b5b28`, `ef7bee0f`,
   `0e5c43ef`, `afcaf4cc`). Se você leu antes disso, releia.
3. Os arquivos que este handoff manda tocar, **inteiros**, antes de propor qualquer mudança.

> 🔴 **A regra que mais custou neste projeto:** `grep` acha candidato; **só a leitura do arquivo
> afirma defeito**. Já inventei dois defeitos aqui grepando uma linha — nos dois casos a guarda
> estava na linha imediatamente acima.

---

## 1. O estado do leitor, medido

**Banco vivo, 07/09 09:19 UTC:**

```
cadeia                      docs  pág  campos  conf   faixas    cadastro  extração
RDP · locação ACADEMIA         2   23      8     1    4 · 0 conf   sim       ok
RDP · locação ESTACIONAMENTO   1    8      8     6    3 · 3 conf   sim       ok
RDP · IPTU                     1    1     11     0        —        sim       ok
ARI · IPTU                     1    1     11     0        —        NÃO       ok
```

- **38 de 38 campos encontrados** — `nao_encontrado = 0` nas quatro cadeias.
- **Zero campos sem citação.** A trava do `legal_worker_campo` nunca falhou em produção.
- **Zero cadeias em `erro`**; `faixas_aviso` vazio nas quatro.
- **7 de 38 campos e 3 de 7 faixas conferidos → 35 pendentes.**
- ⚠️ **38/38 é «encontrado», não «verificado como certo».** A única verificação real é a
  conferência humana.

**Invariantes do §7, revalidados no mesmo momento:** policies `legal_*` **23** ·
`c3cfb4422bf0c14078214d8d9ab68964` · funções `legal_worker_*` **15** ·
`75aeec1318acd98ceb997be9f4a19ead` · gabarito texto `a16087b5542d5aa2e1f61f0ae13c7262` ·
`legal_worker_*` alcançáveis por `anon` = **0** · tabelas `legal_*` **12/12** com RLS.
⚠️ **Migrations = 33** — o §7 do `CLAUDE.md` ainda diz 31. **Corrija ao encostar no §7.**

**Repositório:** `main` em `ff24839e` (produção publicada 07/09 03:51).
⚠️ A branch `claude/m4-legal` está em `bee8eb58`, **~14 commits atrás**, parada esperando uma
decisão de tela do Gustavo (o seletor de papel do painel de continuação). Se for trabalhar nela,
**rebase primeiro** — e o `CLAUDE.md` dela carrega dois números que já são falsos: a suíte
(diz 884) e as migrations (diz 31).

---

## 2. 🔴 Duas coisas que o acervo diz e que a medição desmente

**Não confie nestas duas pendências como estão escritas.** Foram medidas em 07/09 e mudaram.

### 2.1 «Não há retentativa; não há botão na tela» — **parcialmente falso**

O que o acervo diz (log de 04/09): *«quem cai em `extracao_status='erro'` nunca mais é pego, e não
há botão na tela»*, e *«a tela mostra "na fila" para um contrato em erro»*.

**Medido agora, e as duas metades caíram:**

- ✅ **A tela já não mente.** O commit `01bdd183` (06/09) fez `marcaLegal` e `blocoEstadoCadeia`
  tratarem `extracaoStatus === "erro"` — o título passa a ser **«Lido, sem os campos»**
  (`src/lib/legal/upload.ts:597`, guarda em `:467`).
- ✅ **Existe saída, e ela já funciona.** `reenviarParaLeitura`
  (`src/lib/legal/contratos.functions.ts:603`) refaz o **OCR**; ao concluir,
  `legal_worker_concluir` — o bloco da migration `0030` — devolve `extracao_status = 'pendente'`.
  E o botão está disponível: `podeReler = ocrStatus === "erro" || ocrStatus === "ok"`.

**O que sobra, e é isto que vale consertar:**

> A saída existe mas **custa um OCR inteiro quando só a extração falhou**, e o botão que a executa
> se chama **«Reenviar para leitura»** — não anuncia que é a forma de sair de um erro de extração.
> Quem olha uma cadeia «Lido, sem os campos» não tem como saber que a cura está numa linha de
> documento, dentro do acordeão.

⭐ **Reformule a pendência assim antes de trabalhar nela.** «Não há saída» levaria a construir uma
segunda porta onde já existe uma; o defeito real é **descoberta e custo**.

### 2.2 «A área do IPTU sai como 1» — **medidamente falso hoje**

O log de 03/09 previa que `tipo: numero` → `inteiro()` → `match(/\d+/)` faria `"1.234,50 m2"`
virar **1**. Ninguém tinha medido o gravado. Medido:

| campo | `valor_texto` | `valor_num` |
|---|---|---|
| `area_construida` | 1.651 | **1651** ✅ |
| `area_construida` | 2.072 | **2072** ✅ |
| `area_terreno` | 1.150 | **1150** ✅ |
| `area_terreno` | 1.607 | **1607** ✅ |

⚠️ **A pendência não morreu — mudou de natureza.** Nenhuma das quatro tem casa decimal, então o
defeito continua possível numa área como `1.234,50`. E abre uma pergunta que **só a leitura do
código responde**: ou `inteiro()` não é o que o log descreveu, ou foi corrigida e ninguém
registrou. **Passa de manifesta a latente. Leia o código antes de consertar.**

---

## 3. A ordem do trabalho, e por que é essa

🔴 **A ordem não é preferência — é a diferença entre conferência que fica e conferência que morre.**

Duas regras do projeto se combinam:

- 31/08: **«o custo de reconferir é do PROMPT, não da releitura»** — logo, *agrupar mudanças de
  prompt*.
- Migration `0030`: terminar o OCR **devolve a cadeia para a fila da extração**. Campo que volta
  diferente **perde `conferido_em`**.

E o dado diz onde isso pesa:

| cadeia | conferido | tem mudança de instrução pendente? |
|---|---|---|
| **ACADEMIA** | 1 de 8 campos · **0 de 4 faixas** | ✅ sim — a carência como faixa de R$ 0 |
| **ESTACIONAMENTO** | 6 de 8 · **3 de 3 faixas** | não |
| IPTU × 2 | 0 de 22 | não |

⭐ **A ACADEMIA é a que tem quase nada conferido E a que tem a mudança pendente.** Consertar agora
custa ~zero; consertar depois de conferir custa as conferências.

### Passo 1 — a saída do erro de extração *(construção)*

**Por que primeiro:** o passo 3 é uma **releitura**, e releitura é justamente a operação que pode
cair em `erro`. Fazer a releitura sem uma saída barata é operar sem cinto.

**O que existe hoje, medido:**

```sql
-- legal_worker_extrair_pegar(): o resgate só socorre 'rodando' há > 20 min
update legal_contratos set extracao_status='pendente', extracao_erro='retomado apos parada do worker'
 where extracao_status='rodando' and coalesce(extracao_inicio, created_at) < now() - interval '20 minutes';
-- e a seleção só pega:
 where l.extracao_status = 'pendente' and l.status <> 'arquivado' ...
```

**Nada devolve `erro` → `pendente` sem refazer o OCR.**

⚠️ **É mudança de tela** («o que a pessoa faz depois de ler»), então vale a **regra das três opções**
da `design-m4`: até três, com ganhos e perdas, e uma recomendação **com motivo que não seja gosto**.
**Apresente ao Gustavo antes de commitar.** Direções plausíveis para as opções — não são a resposta,
são o ponto de partida:

- **A** — não construir nada; documentar que «Reenviar para leitura» é a saída.
- **B** — uma ação na própria cadeia que só reenfileira a extração (nova função de banco +
  migration), sem refazer OCR.
- **C** — estender o resgate do `extrair_pegar` para pegar `erro` com um contador de tentativas.

🔴 **Se a escolha exigir função de banco:** ela nasce alcançável pelo navegador (§4.1). As duas
metades, sempre: `revoke ... from public, anon, authenticated` **e** `grant ... to service_role,
worker_banco`. E migration é **escrita aqui, aplicada pela Lovable** (§0/§4.3) — confira o número no
`_journal.json` **na hora** e diga qual usou; o último aplicado é o **0031**.

### Passo 2 — a carência como faixa de R$ 0 *(instrução do worker)*

**R$ 190.000 em jogo** na ACADEMIA. Hoje a instrução proíbe faixa sem dinheiro impresso:

```
leitor-extrai.js:509  "NUNCA registre faixa sem VALOR EM REAIS impresso no documento. `carência de 5"
leitor-extrai.js:510  "(cinco) meses` é um PRAZO, não um valor. Se o documento fala de carência e não"
leitor-extrai.js:785  `faixa ${i+1}: "${x.valor}" não é um valor em reais — faixa sem dinheiro impresso não entra`
```

A regra existe por um defeito real de 27/08: *«5 (cinco) meses»* virou **R$ 5,00**. **Não a
remova** — abra uma **exceção estreita**, autorizada pela palavra *carência* / *isenção*, que
permita **zero** e só zero.

⚠️ **A pasta do worker NÃO tem git.** Copie para `leitor-extrai.js.bak-antes-carencia-20260907`
**antes** de editar (§5). O deploy é ato do Gustavo:
`cd ~/worker-banco && fly deploy -c fly.leitor.toml`.

### Passo 3 — reler a ACADEMIA *(medição)*

Fecha três coisas de uma vez:

1. resolve os R$ 190.000;
2. ⭐ **exercita pela primeira vez em produção o bloco `igual`** — o único item de medição que
   ninguém nunca provou com conferência a perder;
3. prova a cadeia da `0030` ponta a ponta (OCR → extração automática).

⚠️ **Avise antes:** a ACADEMIA tem **1 campo conferido**. Campo que voltar diferente perde a
conferência. Um campo é o preço aceitável desta prova; o ESTACIONAMENTO, com 6 + 3, **não é**.

### Passo 4 — só então conferir

As 35. **Ato do Gustavo, sempre** — §9: *«não apertar "Confirmar" numa conferência. O
`conferido_por` registra quem atestou; atestar é ato de pessoa.»*

---

## 4. Em paralelo, e não depende de nada acima

⭐ **Subir um contrato de franquia e medir.** O gabarito da franquia tem 5 perguntas em aberto desde
01/09, e o caminho curto registrado é **medir em vez de responder**. Hoje um contrato de franquia
volta com 8 «não encontrado» — **o que já é informação**. Não toca cadeia conferida nenhuma.

⚠️ Cuidado da Regra 3 (*visible-only*), que já foi decidida para esta categoria:
`royalties_valor_mensal` **não pode existir como campo** — o contrato diz «5% do faturamento
bruto», não um valor. *«Se o campo existir, o leitor vai preenchê-lo com citação e cara de
legítimo — e vai estar inventando.»*

---

## 5. O resto da fila do leitor

**Construção**

| pendência | detalhe |
|---|---|
| 🔴 **A trava da âncora não existe no caminho de escrita** | `aplicarCorrecao` exige campo conferido mas **nunca compara** `inicio_vigencia` com o início do cadastro. Agora que faixa ordinal escreve, **degraus deslocados entram em silêncio**, e nenhum teste cobre escrita com faixa ordinal |
| `CorrecaoAplicada.alvo` tipado `"aluguel" \| "vigencia"` | Correção de escalonamento aparece sob tipo que não a admite |
| A área com casa decimal | Ver §2.2. **Ler o código antes** |
| `c.campo === "aluguel_mensal"` | 8 ocorrências. Declarado no L86 como «não conserte agora» — acoplamento, não bug |
| Degrau 0b (data do fecho como campo citado) e o parecer em duas passadas | Destravados em 31/08, nunca construídos |

**Medição**

- A barra de prontidão nunca foi medida contra conjunto de aferição: acurácia por campo ≥90%, taxa
  de correção ≤15%, conferência em <10 min.
- **O ciclo de devolução: `legal_devolucoes` tem 0 linhas — nunca rodou.**
- O «R$ 0,00/mês» da Aricanduva (`somaValoresMensais` para cadeia sem cadastro) — não confirmado
  em tela.

**Decisão do Gustavo**

As 35 conferências · o gabarito da franquia · **data 22/02/2026 e NL 01 no cadastro do ACADEMIA**
(`meta.dueDate` e `meta.nl` já existem desde o L91; nenhum dado preenchido) · onde moram
`indice_reajuste` e `dia_vencimento`, que são lidos do contrato e **não têm casa no Finance** · o
vocabulário por categoria («Arraste o contrato aqui» num imposto) · trabalhista e prestador (a
decisão registrada é **não abrir categoria antes do documento**) · o desconto de 3% à vista do
IPTU, que fará o pago divergir do TOTAL A PAGAR **sem erro nenhum**.

---

## 6. O aceite — como responder

🔴 **Número de aceite não arredonda, e aceite com número errado é pior que aceite sem número.**
Este projeto já produziu oito números de aceite errados, e a raiz não era descuido: era um comando
**incapaz de bater** (`grep -rc "  it("` contra o `vitest`).

- **Meça a base ANTES de mexer** (`bun run test`) e depois relate a **variação**: «base N, agora
  N+k, k testes novos». Nunca um absoluto de outra régua.
  ⚠️ Os commits de 07/09 **relatam** 968 — isso é relatado, não medido. **Meça.**
- `tsc --noEmit` e `bun run build`: exit code dos dois.
- Se o total não bater: **não explique a diferença — cole os nomes dos testes que falharam, como o
  vitest os imprimiu.**
- Ao mexer numa função de banco, leve o **md5 de todas menos ela** para o aceite — responde «o que
  eu não ia tocar continua intacto?», que é a pergunta que interessa.
- ⚠️ `bun install --frozen-lockfile` dá **403** pela ponte: 304 dos ~901 tarballs do `bun.lock`
  apontam para o cache privado da Lovable. Conserto que preserva os pinos: trocar **só o host** por
  `registry.npmjs.org` numa cópia, instalar, **restaurar o lockfile**. Nunca commitar o alterado.
  E `npm ci` falha — `package-lock.json` é fóssil de 26/06; o lockfile real é `bun.lock`.

---

## 7. O que NÃO fazer

- 🔴 **Não apertar «Confirmar» numa conferência.** Atestar é ato de pessoa.
- 🔴 **Não apagar dado do banco.** Nem para limpar teste. Sem policy de `delete` em
  `legal_paginas` — *«o texto da página é a prova que sustenta a citação»*.
- 🔴 **Não afrouxar a trava da citação** nem o teste «todo campo do gabarito tem contraparte
  declarada». Quando ele quebrar, é porque uma categoria nova chegou e ninguém a ensinou —
  **ensine o campo**.
- 🔴 **Não trocar o flag do `pdftotext` achando que resolve.** Medido duas vezes:
  `-layout` cola os pares lado a lado e separa os empilhados; o modo cru faz o inverso.
  **Não existe flag que ganhe** — trocá-lo consertou um campo e quebrou outro. **Quem resolve é a
  INSTRUÇÃO**, e ela não pode ser linguagem de prosa: foi trocar «uma frase inteira em volta do
  valor» por «copie o BLOCO como ele está e diga em `observacao` qual posição usou» que levou o
  IPTU de 6/11 para **11/11**.
- 🔴 **Não publicar em produção.** Só quando o Gustavo pedir, no momento.
- **Não lidar com credencial**, não mandar e-mail de teste, não clicar em «Tentar corrigir» nos
  achados do Lovable.
- ⚠️ **Não rodar git na árvore compartilhada** — use worktree próprio. Cada `git status` ali deixa
  um `index.lock` que **trava o commit da outra conversa**. E o shell não apaga: **`mv` funciona
  onde `rm` não funciona** (mova para `.git/_locks_para_apagar/`).
- ⚠️ **Não escrever em arquivo de `M4/log/` que você não criou.** Correção é arquivo novo.

---

## 8. Ao terminar

Crie **um arquivo novo** em `M4/log/AAAA-MM-DD_HHMM_assunto.md` (UTC — ⚠️ o relógio do contêiner
pode estar errado; tire do Mac ou dos carimbos da Lovable), frontmatter `data / titulo / estado`,
corpo em bullets. **Erro do assistente é obrigatório** — é a parte que impede repetir.

