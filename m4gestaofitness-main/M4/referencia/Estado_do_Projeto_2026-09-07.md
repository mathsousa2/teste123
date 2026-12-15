---
tipo: referencia
area: infra
---

# M4 Gestão Fitness — o estado do projeto, medido

**Fechado em 07/09/2026 · 09:19 UTC.** Versão navegável:
`https://claude.ai/code/artifact/8ca00c0a-4dfe-4789-baa0-cb2ef48352cf`

> Este é o **mapa do estado**, e estado envelhece — ele já envelheceu oito horas enquanto estava
> sendo escrito. Não substitui o `CLAUDE.md` (as regras, com o porquê) nem `M4/log/` (a história).
> Onde o registro e a medição divergem, aqui está a **medição**, e a divergência fica marcada.

---

## 1. Onde o projeto está agora

| eixo | medido | impressão | contra o §7 |
|---|---|---|---|
| policies `legal_*` | 23 | `c3cfb4422bf0c14078214d8d9ab68964` | ✅ bate |
| funções `legal_worker_*` | 15 | `75aeec1318acd98ceb997be9f4a19ead` | ✅ bate |
| gabarito · texto | 19 | `a16087b5542d5aa2e1f61f0ae13c7262` | ✅ bate |
| worker alcançável por `anon`/`authenticated` | **0** | — | ✅ bate |
| tabelas `legal_*` com RLS | 12 / 12 | — | ✅ bate |
| **migrations aplicadas** | **33** | — | ⚠️ **moveu — o §7 diz 31** |

**Produção:** `is_published: true`, `ff24839e`, publicada **07/09 03:51 UTC**, 1,7 min depois do
commit. **`main`:** `ff24839e` — andou **14 commits** entre 06/09 15:33 e 07/09 03:48.
**`claude/m4-legal`:** `bee8eb58` → `4ed82c3c`, base `097b5b28`, ~14 commits atrás, sem push.
**Suíte:** 883 medido por mim em 06/09 · **968 relatado** pelos commits de hoje, a remedir.
**Worker (Fly):** `m4-worker-leitor` e `m4-worker-banco`, região `gru`. **São Paulo:** cópia
provada em 20 eixos, envelhecendo desde 06/09 — o corte não aconteceu.

### ⚠️ Duas medições contradizem o registro

1. **Migrations 31 → 33.** A **0031** é `legal_conceder_papel`, escrita e aplicada às 01:57 de
   07/09. O §7 avisa contra deixar o número velho: *«impressão digital carregada por cima de uma
   mudança intencional é armadilha para quem passa depois.»*
2. **As «13 reconferências» são 35.** Medido: **7 de 38** campos e **3 de 7** faixas conferidos.
   As 13 da locação continuam; as duas cadeias de IPTU acrescentaram **22 campos** ao denominador.

---

## 2. O que combinamos

### As regras do Gustavo — o que não se faz aqui

| regra | o motivo |
|---|---|
| **Não lidar com credencial** — não criar conta, não digitar nem gerar senha, não ler segredo para a conversa, não preencher cartão, não fazer login | «Chave que passa pelo chat fica no histórico do chat» |
| **Não mandar e-mail de teste** — nem real, nem inventado | Reputação do domínio que serve os três módulos |
| **Não apertar «Confirmar» numa conferência** | «O `conferido_por` registra quem atestou; atestar é ato de pessoa.» ⭐ Virou trava estrutural: é ela que torna conferir pré-requisito de conciliar |
| **Não apagar dado do banco** | — |
| **Não clicar em «Tentar corrigir»** nos achados do Lovable | — |
| **Publicar em produção só quando ele pedir, no momento** | — |
| **Prompt entregue contém só o prompt**, numerado | — |

### O processo — §0 do `CLAUDE.md`, 06/09

> **«O Claude Code escreve. A Lovable publica.»**

Código, telas, testes e migrations no clone via GitHub. Publicar é da Lovable, quando o Gustavo
pedir. Aplicar migration é da Lovable **enquanto o banco for o Lovable Cloud** — e ele ainda é.

- ⭐ **Quando a regra tem um «enquanto», a premissa é parte da regra.** Eu li a condição e conclui o
  oposto; o Gustavo corrigiu: *«O §0 NÃO tem linha vencida — você inverteu.»*
- 🔴 **Uma sessão por worktree.** Duas conversas no mesmo clone já varreram edições não commitadas
  de uma para dentro do commit da outra.

**Plano C**, nas palavras dele: *«o plano C é o mais seguro para darmos esse primeiro passo e caso
eu fique satisfeito nós podemos resolver o restante depois.»* Fazer o Plano A (construção fora da
Lovable) e **adiar** o banco. 🔴 **E o que tornou A e B alternativas, não etapas:** «o corte de sete
valores não existe» — o `.env` e o `config.toml` são gerados pela Lovable, o prefixo `SUPABASE_` é
reservado, e a cada publish ela **revincula o backend**.

### A arquitetura — a convenção que governa tudo

> **Se muda por módulo, é campo no `registry.ts` — nunca `if (modulo)`.
> Se muda por categoria, é campo na ficha da categoria — nunca `if (perfil)`.**

| camada | responde | onde mora |
|---|---|---|
| ficha da categoria | como a categoria se **comporta** | `PERFIL_FICHA`, em código |
| gabarito | **quais campos**, rótulo e ordem | `legal_gabaritos`, em dado |
| conciliação | com **o que** cada campo bate | `CAMPOS_COMPARADOS` / `SEM_CONTRAPARTE` |

- **Ninguém conhece campo por nome.** Duas fontes para o mesmo dado é uma virando cópia — medido:
  `CAMPO_LABEL` tinha 8 rótulos e **3 já não batiam**.
- **Todo campo do gabarito precisa de contraparte declarada** — senão a tela afirma «o Finance não
  guarda esse dado», que pode ser falso. Aconteceu com os 11 do IPTU, e um escondia divergência de
  dinheiro.
- **«Não sei» ≠ «não há», e «não tem» ≠ «não sei».** Consulta que falha vira `null`. Meia contagem
  é contagem errada. Denominador vem do que se esperava, não do que se conseguiu.

### O desenho da conciliação Finance ↔ Legal

| quem | pode |
|---|---|
| **admin** | concilia direto, sozinho — os dois lados |
| **diretor do Finance** | vê cadastro sem contrato → **pede** → o diretor do Legal escolhe qual contrato é |
| **diretor do Legal** | vê contrato sem cadastro → **pede** → o diretor do Finance escolhe qual cadastro é |

- ⭐ **A mecânica já existe no M4 Care:** `care_maintenance_rule_proposals` — quem não é admin
  *propõe*, o admin *decide*. As colunas de lá são o molde.
- 🔴 **O desenho de dois lados existe para não tocar em policy.** A `extras_read` exige papel do
  Finance: quem só tem papel no Legal veria a lista **vazia, sem erro**. Hoje funciona por
  coincidência.
- 🔴 **A esteira é segregação de funções:** gerente sobe → gerente geral confere → diretor lança.
  `admin` e `diretor` quebram a segregação **de propósito** — sem quem faça as três coisas, um
  processo travado não tem quem destrave.
- **A regra que decide o que vai e o que fica:** *o Legal guarda o que o papel diz; o Finance
  guarda o que vira dinheiro.* Dos 11 campos do IPTU, 8 não têm casa no Finance — e não devem ter.

### Design — a regra das três opções

Ao mudar **o que a tela diz** (palavra, hierarquia, ou o que a pessoa faz depois de ler): até
**três opções** com ganhos e perdas, e uma recomendação **com motivo que não seja gosto**.

- Mais de uma tela: **três opções, não três por tela** — senão o app fala em duas vozes.
- **Não vale** para token, plural, `p-0`. Mecânica se faz e pronto.
- 🔴 **Falha de leitura não pode chamar mais atenção que divergência de valor.**
- **Nada de âmbar dentro do Legal** — `#f0a830` é o acento do Care.

### O registro

Um arquivo novo por sessão em `M4/log/AAAA-MM-DD_HHMM_assunto.md`, UTC, frontmatter
`data / titulo / estado`, corpo em bullets. 🔴 **Nunca escrever em arquivo que você não criou
nesta sessão** — correção é arquivo novo. ⚠️ **Erro do assistente é obrigatório.**

### Decisões de não fazer

| o que | o argumento |
|---|---|
| **O Legal não tem paleta semântica própria** | Semântica é chrome; identidade é acento |
| **Não copiar a coluna de 640 px do Care** | ⭐ O que se copia do Care é a *linha*, não a largura |
| **Figma, não agora** | Reavaliar ao abrir módulo sem código |
| **Não corrigir salário mínimo automaticamente** | Piso de categoria, convenção, proporcionalidade. Quem corrige é gente |
| **Financiamento não se corrige por conciliação** | Reescrever cronograma corrompe a projeção |
| **Backup e Integrações interditadas** (06/09) | 🔴 *Interditar é decisão, não pendência* — e a diferença está no texto |
| **Nenhum «roteador» que conceda «no M4»** (07/09) | Seria porta nova. Foi escrito e desfeito: *«peça que não dá para verificar não entra»* |

### Correções do Gustavo que viraram regra

- **«Um e-mail é enviado», não «um e-mail sai»** (07/09). ⭐ Antes de trocar uma, grepou-se quantas
  tinham a mesma forma: **cinco**. É o §1 em ato.
- **Sai o «Sr./Sra.» da tela** — ⚠️ *da tela, não do dado*: inventar um valor seria afirmar algo que
  a pessoa não disse.
- **O layout da área M4** (06/09): `/conta` em C · mestre-detalhe; `/configuracoes` em B · painel.
- **«O título vai enganar quem ler depois.»** · **«A suíte não está em 876. Está em 883, e o número
  é medido, não relatado.»**

---

## 3. O que já está feito

### M4 Legal — o leitor de contratos

OCR (`pdftoppm` 200 dpi + `tesseract -l por`, ~18 s/página) · extração por Claude Opus 5 (~US$ 0,40
por contrato, *strict tool use*, toda linha com citação) · **a trava da citação** (trecho contíguo,
normalizado, mín. 12 caracteres, conferida no banco) · árvore em 3 níveis por search params ·
painel de importação com SHA no navegador · conciliação contra o Finance em 7 consultas para a rede
inteira · gabarito em dado · convites e crachás · identidade própria (balança `#468ADD`, splash de
1,7 s, chão `#0f1218` vindo da ficha). **Devoluções: 0 linhas — o ciclo nunca rodou.**

⭐ **A prova, medida:** o IPTU da Aricanduva — documento nunca visto — saiu **11 de 11 campos em 56
segundos**, e acertou o *TOTAL A PAGAR R$ 69.746,00* entre quatro valores parecidos. Errar ali
custaria **R$ 17.654,51**.

⭐ **A lição que levou de 6/11 a 11/11:** a regra pedia «uma frase inteira em volta do valor» — e
formulário não tem frases. Passou a mandar **copiar o bloco como ele está** e dizer na `observacao`
qual posição foi usada.

### A área M4 — construída na madrugada de 07/09

| peça | suíte |
|---|---|
| **Matriz de acessos** (`pessoas.ts`) — junta as três tabelas de papel numa leitura só | 883→903 |
| **A regra de concessão** (`conceder.ts`) — cinco situações, e **a ordem das perguntas é a regra** | 903→921 |
| **Aviso de acesso por e-mail** — contrastes medidos um a um. ⚠️ Nenhum e-mail enviado (§9) | 921→942 |
| **Migration 0031** `legal_conceder_papel` — a direção passa a conceder direto | 947→948 |
| **`/configuracoes`** — matriz pessoa × módulo, ficha por pessoa, três estados | 948→951 |
| **`/conta`** — sai o «Sr./Sra.» e sai a conta Google (**medido: não existe login por Google**) | 956→961 |
| **Os botões passam a agir** — dois passos, e 🔴 o aviso é **separado** da concessão | 968 |

⭐ **E o `diretor` × `manager` foi respondido por outro caminho.** Ninguém acrescentou valor ao
`app_role`. A guarda da 0031 é `legal_direcao()` — *«a MESMA que `convidarParaLegal` já exigia:
nenhuma porta nova, o mesmo porteiro»*. As **55 policies** ficaram intocadas.

### M4 Finance

Conciliação bancária (19 funções `banco_*`, 27 casos testados; **a conciliação não escreve no
DRE**) · DRE (`linha = manual + cadastros + fixa condicional`; fidelidade conferida: Receita
R$ 470.366,17 · Despesa R$ 492.409,62 · Resultado −R$ 22.043,45) · cadastros com escalonamento e
`regime_pagamento` (a primeira correção real tirou **R$ 38.000** do DRE) · EVO (37.301 depósitos,
3.182 vendas) · **auditoria Wellhub** (EVO 13.216 × Wellhub 13.136 check-ins, **29 de 31 dias
batendo exatamente**; repasses **R$ 756.416,50 em três meses**) · Orion.

### M4 Care

O mais maduro. **42 tabelas com RLS em 100%**, 180 máquinas. Preventiva vira checklist item a item;
offline com `outbox` + Web Locks; auditoria de 25/07 com 5 críticos e 12 altos corrigidos. ⭐ **É de
lá que veio o `bun run test`** — os 99 primeiros testes do projeto.

### Método e infraestrutura

Worktree próprio, bun 1.4.2, suíte em 5 s (⭐ **883 foi a primeira medição minha**) · a cópia em
São Paulo conferida em **20 eixos** (⭐ `drop schema public cascade` resolveu o que exigia 92
`revoke`) · o worker em dois apps na Fly, ~US$ 2/mês cada, sem porta aberta ⚠️ e sem git (21
arquivos `.bak-antes-…`) · **`worker_banco` não tem permissão em tabela nenhuma. Zero.**

---

## 4. O que está pendente

### Gustavo — decisões e atos de pessoa

| pendência | desde | o que destrava |
|---|---|---|
| **A/B/C do seletor de papel** — recomendação B | 06/09 | O push da branch; o primeiro giro do caminho novo |
| **Dar acesso ao Leandro pela `/configuracoes`** | 01/09 | ⭐ **Ninguém nunca entrou no M4 Legal por conta que não a do dono.** Todo o controle de acesso foi conferido por leitura, nunca por uso |
| **As 35 conferências** — 13 da locação + 22 do IPTU | 31/08 | 🔴 Conferir é pré-requisito de conciliar, *por construção* |
| **As 4 decisões vivas do §8** | 04/09 | O formato final da conciliação |
| **Se o Finance ganha um `diretor`** | 04/09 | O lado do Finance da conciliação de dois lados |
| **O gabarito da franquia** | 01/09 | ⭐ O caminho curto é **subir um contrato e medir**, não responder as 5 perguntas |
| **Data 22/02/2026 e NL 01** no cadastro do ACADEMIA | 05/09 | Fecha a comparação do IPTU |
| **12 solicitações de acesso na fila do Care** | 02/09 | Paradas há mais tempo que tudo |
| **Apagar o projeto de ensaio** `nygydokpmwsiznoelbac` | 05/09 | US$ 10/mês, e guarda **12 hashes de senha** |
| **O teto de gasto do Lovable Cloud, desligado** | 05/09 | ⚠️ Religar derruba o limite de arquivo para 50 MB |
| **A escolha entre A e B para o banco** | 06/09 | Adiada pelo Plano C, mas ⚠️ **São Paulo envelhece** |

### Construção — defeitos e dívidas medidos

| pendência | detalhe |
|---|---|
| 🔴 **`--primary` não serve como texto** | `#b51f14` sobre `--card` = **2,76:1**. **195 `text-primary` + 129 `border-primary`** em produção. Como fundo passa (6,04) — é por isso que durou |
| 🔴 **Retentativa de extração não existe** | `erro` é terminal por desenho: `extrair_pegar` só pega `pendente`, e o resgate só socorre `rodando`. **Não há botão na tela** |
| 🔴 **O convite do Care manda `action_link` cru** | Morre no primeiro GET e tem cara de phishing. Construído em 03/09, **não publicado**, com dois defeitos conhecidos |
| 🔴 **O backup leva 6 tabelas de 81** | Nenhuma `care_*` nem `legal_*`. *«Um backup que parece completo e não é vale menos que nenhum.»* Interditado por decisão, mas o arquivo existe |
| ⚠️ **Dois cadastros de unidade** | `care_units` (uuid) × `units` (código), independentes, ninguém reconcilia |
| ⚠️ **`care_mark_invite_sent` sem guarda** | A única das 64 `security definer` que escreve sem checagem própria |
| ⚠️ **Duas negativas `permission denied for table legal_contratos`** | Ou alguém consultou direto com o papel, ou há caminho no código que fura as funções |
| ⚠️ **O texto das consultas é gravado no banco** | Inclusive o que lê `encrypted_password`. Entra em todo backup futuro |
| ⚠️ **`routeTree.gen.ts` importa 3 rotas descartáveis** | Não estão no git — duas de outra sessão |
| — | O mesmo defeito de `extracao_status` em 2 telas · `c.campo === "aluguel_mensal"` (8 ocorrências, latente) · ~40 ternários de plural · 3 mudanças de banco fora de migration · o `CLAUDE.md` devendo o total da suíte, as migrations (33), o `mv` das travas e o host do `bun.lock` |

---

## 5. A fila herdada estava errada

| estava como aberta | na verdade |
|---|---|
| «as 7 decisões do §8» | **São 4.** A 5 e a 6 fecharam em 04/09; a 3 foi *esvaziada* — a pergunta estava mal feita |
| «as 4 perguntas à Lovable» | **Viraram 6 e foram enviadas** em 05/09 02:08. Falta a *resposta* |
| «o Leandro segue travado» | **Fechada.** O guarda de `/legal/contratos` não existe mais |
| «a porta de entrada da franquia» | **Fechada** pelo L81. ⚠️ Não confundir com o *gabarito* |
| «`legal_minhas_unidades()` não existe» | **Existe** |
| «falta o `fly deploy` do worker» | **Já tinha sido feito** |
| «as 13 reconferências» | **Continuam abertas, mas são 35** |

⭐ *«Pendência anotada sem medir é pendência que descreve um defeito diferente do real.»* Sete de
dezessete estavam vencidas. **A fila precisa ser medida, não herdada.**

### Divergências achadas neste levantamento

- ⚠️ **`legal_pode_conferir` autoriza `advogado`**, mas a tabela de papéis do Gustavo diz «ainda
  não», e *«o advogado sugere correção, que vira solicitação ao admin»*. Como não há advogado
  cadastrado, ninguém notaria.
- ⚠️ **O registro diz que `diretor` passa por papel (`unit_id` nulo). Não passa** — só `admin`. O
  `diretor` passa por `unit_id`, igual ao `gerente`; por isso o Leandro tem três linhas.

---

## 6. O caminho crítico

1. **Decidir A/B/C do seletor** — *Gustavo*. É a única coisa que trava a branch. Um minuto.
2. **Rebase em `ff24839e` + remedir a suíte** — o `CLAUDE.md` da branch diz 884 e o §7 diz 31.
   Empurrar assim grava dois números falsos.
3. **`git push` e a Lovable publica** — fecha o primeiro giro do caminho novo.
4. **Dar acesso ao Leandro pela tela nova** — *Gustavo*. O único jeito de **exercer** o controle de
   acesso em vez de lê-lo.
5. **Conferir as 35** — *Gustavo*. Sem isso não há o que conciliar.
6. **Decidir se o Finance ganha um `diretor`** — o lado do Legal já está resolvido.
7. **Fechar as 4 decisões vivas do §8.**
8. **A tela de solicitar conciliação, dos dois lados** — o molde é o do Care.

> 🔴 **O nó, em uma frase:** tudo que falta no leitor de contratos passa por **atos do Gustavo** —
> dar acesso a alguém que não seja ele, e apertar Confirmar 35 vezes. A construção está mais
> adiantada que as decisões, e não é falta de trabalho: é que **atestar e conceder são atos de
> pessoa**, e o projeto decidiu de propósito que continuassem sendo.

