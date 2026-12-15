---
data: 2026-10-08 16:26 UTC
titulo: 0071 aplicada depois do merge do #65 — sai a unicidade antiga dos contatos de fora; constraints 372, livro 45; a produção provada pelo texto novo no pacote, lido duas vezes
estado: 0071 NO BANCO; este registro e as impressões digitais NÃO no main — ramo theo-0071, saído de f2b4c137 (o #65)
resumo: o #65 (contatos de fora por pessoa) entrou no main às 16h18 UTC; a produção serve o pacote novo (texto «Contatos e reuni…» em conta-BT6rzwSu.js, 2 leituras, x-vercel-id gru1); o código no ar grava contatos por (criado_por, telefone); aplicada a 0071, constraints 373 → 372, sem assessor_* idêntico, livros alinhados em 0071
area: integracao
tipo: registro
---

- **O gatilho**: o Gustavo rodou o espelho do Obsidian, que foi de `cb2f9c80` a `f2b4c137`.
  - Medido: `f2b4c137` é o merge do #65 (`theo-contatos`), às 16h18 UTC.
  - `git diff 0487c7ff origin/main` vazio: o `main` é exatamente o ramo medido em pasta limpa (129 / 1.966).
- **A produção serve o código novo**, provado assim:
  - o texto da chave nova do painel («Contatos e reuniões com quem é de fora») está em `/assets/conta-BT6rzwSu.js`;
  - duas leituras deram 200, 33.310 bytes e 1 ocorrência;
  - o texto não existe em `bd177501` (o `main` antes do #65);
  - `x-vercel-id` `gru1::gru1::…`.
  - ⚠️ O nome do arquivo no meu build local era outro (`conta-CouqpcUs.js`, 404 na produção). Cada build embute as próprias variáveis `VITE_`, então o hash do nome não serve de prova entre builds. A prova é o texto.
- **A pergunta antes de tirar** (banco.md §4.3): o código no ar ainda depende do que a 0071 tira?
  - Medido com `git show origin/main:src/lib/assessor/deps.server.ts | grep onConflict`: os contatos de fora gravam com `criado_por,telefone`.
  - O único `onConflict: "telefone"` que sobrou é de `assessor_preferencias`, outra tabela.
- **Aplicada a 0071** (`drop constraint assessor_externos_telefone_key`):
  - fica só `assessor_externos_dono_telefone_key = UNIQUE (criado_por, telefone)`;
  - constraints 373 → **372 · a2621673…**; sem `assessor_*`, 317 · 5830b8d1… — idêntico;
  - livro do Supabase: **45**, a última `20261008162639` (0071). Bate com o `_journal` do `main`; drizzle 31.
  - `scripts/impressoes_digitais.sql` atualizado neste ramo.
- **Reversibilidade**: porta, enquanto nenhum telefone se repetir entre donos. Para voltar: `add constraint assessor_externos_telefone_key unique (telefone)`.
- **Tropeço de método**: o script antigo de busca no pacote (`prod_chunk.py`) quebrava no primeiro 404 ou queda de conexão. A versão nova pula a falha e procura o texto em todos os pacotes. Levou cerca de 5 min; a leitura direta do arquivo achado é que serve de medição.
- **Para o Gustavo**: abrir o PR de `theo-0071` (só este registro e as impressões digitais) e rodar o espelho depois.
