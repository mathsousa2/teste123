---
data: 2026-09-05T14:45:00Z
titulo: Os 928 prompts saíram do Lovable — e o código já estava salvo, 872 de 872
estado: EXTRAÍDO E CONFERIDO · no Mac, fora do Lovable
---

- **Pedido do Gustavo:** *«vou migrar do lovable para meu proprio supabase, ja estou em processo,
  entao faça uma reconferencia em todas as conversas que ja tive com o claude inclusive que ja
  foram compactadas para registrarmos literalmente TUDO»*.
- ⚠️ **O limite, dito na cara:** nenhuma sessão do Claude lê o transcript de outra — nem as
  compactadas. O que sobrevive de uma conversa é o que ela gravou no Projeto. **Então a
  reconferência foi feita contra as fontes externas**, que é mais forte do que reler transcript:
  o histórico do Lovable, o banco, e o repositório.

#### ⭐⭐ O achado que valia a sessão: o que estava prestes a se perder não era o código

| o quê | quantos | onde estava | risco na saída do Lovable |
|---|---|---|---|
| commits de build | **872** | Lovable **e GitHub** | ⭐ **nenhum** |
| mensagens da conversa | **1.855** | 🔴 **só no Lovable** | 🔴 **sumiriam** |
| prompts escritos pelo Gustavo | **928** | 🔴 **só no Lovable** | 🔴 **sumiriam** |

- ⭐ **Os 872 commits foram conferidos um a um contra o clone do GitHub: 872 de 872 existem lá,
  zero ausentes.** O repositório `medeirosmoreiragustavo/m4gestaofitness` tem **6.466 commits** e
  a história inteira. **O código não depende do Lovable e nunca dependeu.**
- 🔴 **As mensagens, não.** Elas moram no servidor do Lovable, e o `Remove Lovable Cloud` do
  runbook as levaria junto. **São o «porquê» de cada build — a decisão com as palavras do
  Gustavo — enquanto o commit guarda só o «o quê».**

#### O que foi salvo, e como foi conferido

- **`lovable_conversa_completa.md`** — 24.380.321 bytes, as 1.855 mensagens em ordem, texto
  integral, nada resumido.
- **`lovable_prompts_gustavo.md`** — 3.338.675 bytes, só as 928 dele.
- **`lovable_mensagens_index.tsv`** (303.018 B) e **`lovable_edits.tsv`** (131.675 B, as 872
  builds com data, `commit_sha`, status e título).
- **Onde:** `~/Downloads/M4_Documentos_2026-09-05_v16/M4_Lovable_Historico/`, e o zip de
  7.141.854 bytes ao lado.
- ⭐ **Conferência de fidelidade, não de fé:** os dois `.md` foram reconstruídos do JSON cru e
  comparados — **idênticos byte a byte**; os dois maiores prompts (26.963 e 22.901 bytes) foram
  puxados de novo por `get_message` e batem com o `list_messages`, **mesmo SHA**. Já no Mac,
  `grep -c` devolveu **1.855** e **928**. Zero truncamento.
- ⚠️ **13 mensagens vêm vazias na origem** (6 do usuário em 26–28/06, provavelmente anexos sem
  texto; 7 do assistente em 30/06 14:35–14:45). Ficaram no lugar, vazias — **não inventei
  conteúdo para elas.**

#### A linha do tempo real, medida

- **872 builds em 52 dias**, de **26/06 01:50Z** a **05/09 02:21Z**. 865 `ai_update` e
  **7 `developer_update`** (commits de fora, todos de 03–05/09).
- **20 dias sem build nenhum.** Os maiores vazios: **17–19/07**, **31/07–02/08** e **13–15/08**.
- **Pico em 11/08: 72 builds num dia**, o dobro do segundo (29/06, com 54).

#### ⚠️ O que este teste mede — e o que ele NÃO mede

- Cruzei os 872 `commit_sha` contra o corpo inteiro do registro (Bruto + Cap3 + Cap4 + Cap6 + os
  87 arquivos do `log/`, 2.666.299 bytes): **125 builds são citadas por sha, 747 não são.**
- 🔴 **E seria erro grosseiro chamar isso de «747 builds sem registro».** Citar build por sha só
  passou a ser possível em **31/08**, quando o `get_diff` do MCP foi descoberto (S294) — antes
  disso o `git diff` de dentro do sandbox voltava vazio e **o sha não estava à mão de ninguém**.
  As sessões de junho e julho foram registradas por assunto, não por commit.
- ⭐ **É a mesma armadilha da S340, do outro lado: «o endpoint responde 200» ≠ «o dado está em
  casa».** Aqui: **rastreabilidade por commit ≠ cobertura da decisão.** O número mede a primeira,
  e a curva prova isso — 0% em junho e julho, 22–57% nos dias que a reconstrução de 31/08 varreu,
  **77% em 01/09**, quando a prática já existia.
- **O que fica como fato:** de 31/08 para cá a rastreabilidade por commit é real; antes disso ela
  não existe e **não dá para fabricar** — mas agora a conversa inteira do Lovable está salva, e é
  dela que qualquer build antiga pode ser reconstruída.

#### Fica registrado

- ⭐ **Enquanto o Lovable estiver de pé, este export pode ser refeito a qualquer hora.** Depois do
  `Remove Lovable Cloud`, não.
- ⚠️ **O runbook lembra de baixar os exports do banco antes de remover o Cloud, mas não fala da
  conversa.** Agora fala este registro: **a conversa também só existe lá.**
- **11 projetos no workspace do Lovable**, dos quais só o `1c2e762b` é o M4 de verdade. Os outros
  10 são remixes e cópias de segurança de junho e julho — ⏳ **ninguém decidiu o que fazer com
  eles**, e o `M4 Care — Homologação` (`ee645768`, 24/08) tem banco próprio.

