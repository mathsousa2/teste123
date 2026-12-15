---
data: 2026-09-11T03:21:00Z
titulo: O acervo inteiro entra no cofre — 88 registros, 340 seções de história, redação por dado pessoal, e o índice que conhece os 101
estado: commitado até `6a9434a3`, ramificação `saldo-e-contrapartes`; medido em 11/09 03h20 UTC — 8 commits à frente do `main` (`6290ec61`), PR #2 por abrir
---

#### O que abriu a segunda metade

- **O Gustavo perguntou se «isso tudo é o máximo que conseguimos exportar para o Obsidian»** — e a
  resposta medida era **não**. A varredura da tarde tinha listado
  `~/Downloads/M4_Documentos_2026-09-05_v16/` e dado o veredito «apontar, não mover». ⚠️ **Eu aceitei
  o veredito sem medir**: dentro havia **88 registros** de 01–05/09, a `CONVENCAO_documentos.md`
  que o §8 cita e não existia no clone, e **1,7 MB de história** que o `CONSOLIDACAO_INDICE` diz
  não ter origem em `log/` e não se regenerar. Era o acervo que o cofre existia para guardar.
- **Reversibilidade:** tudo `git revert`-ável; nada saiu do disco de origem, foi movido.

#### O que entrou, em ordem

- **`e7e85282` — os 88 + a convenção + o índice de consolidação + 3 inventários do corte.** Varridos
  antes: zero CPF, 12 CNPJs (todos pessoa jurídica), zero segredo. Zero em comum com os 13 que
  já estavam. 13 → **101 registros**.
- **`2c5c2435` — o sétimo valor.** A `pendencias_abertas.md` que acabava de entrar listava «a troca
  dos SETE valores» do `.env` como pendência desde 05/09. Eu tinha feito **seis** em 10/09; o
  sétimo, `supabase/config.toml`, ainda apontava para o Lovable. Só o vi lendo o que importei.
- **`4ec0a59c` — a história de antes de 01/09:** `Documento_Bruto.md` (S1–S329), Cap3 e Cap4 —
  340 seções, 1,76 MB. **Cap6 fica fora:** é derivado dos 88 que já estão aqui.
- **`2fa09582` — `registros.base`**, vista mecânica do Obsidian sobre o frontmatter: por dia, antes
  e depois do corte, sem manutenção. Complementa o `INDICE.md`, que é a vista curada.
- **`dc936737` — duas skills do kepano** (`obsidian-bases`, `obsidian-markdown`), em
  `.claude/skills/` ao lado do `design-m4`. Das seis do repositório, as outras quatro ficaram de
  fora com o motivo no commit — a `obsidian-cli` entrega `eval` de JavaScript dentro do Obsidian.
- **`6a9434a3` — o índice conhece os 101.** 49 agentes, 5,4 M tokens, 33 minutos: 22 leitores de
  4 registros, 22 céticos contra a fonte, 5 de coerência por dia. **119 wikilinks, 111 distintos =
  111 arquivos**, zero órfão, zero sem linha. ⭐ Alguns leitores **remediram contra São Paulo** e o
  gancho já diz o que mudou desde 01/09.

#### 🔴 Dado pessoal — e a brecha da minha própria varredura

- **A porteira dos capítulos pegou o que não podia ir para o GitHub:** dois CPFs de pessoa física,
  um deles **com nome completo em caixa alta, agência e conta bancária**; o nome do locador do
  IPTU; e-mails de terceiros. Redigidos antes do commit, com máscara **testada em casos
  sintéticos antes de imprimir**. Medido no cofre inteiro depois: CPF 0, conta 0, e-mail de
  terceiro 0, segredo 0. Ficam 37 CNPJs (pessoa jurídica) e o chip do WhatsApp Business.
- **⚠️ E a brecha:** minha varredura dos 88 e dos inventários procurou CPF, CNPJ, segredo e nome em
  contexto sensível — **não procurou e-mail**. **14 e-mails de dois terceiros entraram no git em
  `e7e85282`**, em 5 registros de 02–03/09 e em `pendencias_abertas.md`. Redigidos em `4ec0a59c`,
  na árvore. A história carrega; é o mesmo limite de `da008da9`.
- **⚠️ Três falhas de máscara no dia, cada uma por um buraco diferente:** `\b` que o `sed` do macOS
  não tem; sobrenome em minúscula; **nome em CAIXA ALTA** — este imprimiu nome, CPF e conta de uma
  pessoa nesta conversa. A máscara atual cobre os três. ⭐ **A ferramenta de conferir é a que
  expõe** — vale para `sed`, para página de diff no GitHub, e para máscara com buraco.

#### ⭐ Duas pendências fechadas só por ler o que entrou

- **`nygydokpmwsiznoelbac` é o ENSAIO** — o projeto de teste da restauração, criado em 21/08.
  Está nomeado no `inventario_destinos_supabase.md`. Ninguém sabia o que era em 10/09.
- **O `.env` era pendência escrita desde 05/09** («a troca dos SETE valores»), e o sétimo
  ficou até 11/09.

#### ⚠️ O buraco é maior e mais importante do que eu tinha dito

- O instantâneo v16 termina às **01h10 de 05/09**. O corte do banco foi às **22h30** desse dia.
  `pendencias_abertas.md` diz ter varrido **113** registros até 05/09; entraram **88**. Medido: **pelo
  menos 19** registros de 05/09 citados por outros documentos **não estão no cofre** — e o próprio
  dia do corte, mais 06–08/09, só existem no Projeto do claude.ai. **Os dias mais importantes do
  projeto são os que faltam.**

#### O que ficou de fora, de propósito

- **`M4_Historico/`** (46 md, 30 MB): versões v1–v22 dos mesmos dois documentos, 31/08–01/09.
  Zero registro escondido. É o versionamento à mão de antes do git; a v22 virou o `Documento_Bruto`
  que entrou. **`M4_Lovable_Historico/`** (34 MB): dumps de banco — tamanho, e dado pessoal em
  tabela. **`Cap6`**: derivado. **`CLAUDE.md`**: raiz, o harness lê de lá. **Memória automática**:
  chave pelo caminho, não move.

#### ⚠️ Erros meus nesta metade

- **⚠️ Aceitei «fica onde está» sem medir** — o veredito de um agente sobre a pasta que continha o
  acervo inteiro. §1: relatório não é medição, nem o de outro agente.
- **⚠️ Varredura sem o padrão de e-mail**, e 14 foram para o GitHub.
- **⚠️ Máscara sem caixa alta**, e um nome com CPF e conta foi impresso aqui.
- **⚠️ f-string com barra invertida — quatro vezes no dia.** Duas delas abortaram a verificação
  **antes de ela rodar**, e uma vez o `mv` seguiu sem a porteira ter passado (só não custou porque
  a porteira é o commit, não o `mv`). ⭐ Régua que não roda não é régua.
- **⚠️ O montador duplicou a data** em cinco cabeçalhos — o agente já prefixava «04/09 —» e eu
  prefixei de novo. Pego na amostra de três linhas, antes do commit.
- **⚠️ Um `re.I` num regex de caixa alta** produziu 17 falsos positivos «nome + CPF».

#### Ainda aberto

- **⏳ PR #2** — 8 commits à frente do `main`: acervo, história, Base, skills, índice, `config.toml`.
  Sem `gh` nesta máquina; é pela mão do Gustavo, como o #1.
- **⚠️ Os registros de 05/09 à tarde a 08/09**, no Projeto do claude.ai — só o Gustavo alcança.
- **⏳ Os três `.env` de worktree** ainda no Lovable — de outras sessões.
- **⚠️ O ramo `preview`**, 7 commits à frente com as migrations `0041`/`0042` já no banco.
- **⏳ O seletor de cofres do Obsidian** ainda lista `m4-repo` (raiz) e `Downloads/M4` (virgem).
