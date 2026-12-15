---
data: 2026-09-11 05:37 UTC
titulo: A sessão não tinha parado — duas instâncias fecharam o mesmo índice, 44 agentes em dobro — e a senha queimada não está no Lovable nem em lugar nenhum da árvore
estado: NÃO no main — ramo `saldo-e-contrapartes`, 8 commits à frente de `2d317382`; PR a abrir pelo Gustavo
---

## O que aconteceu

- Às 04h57 UTC a área de trabalho avisou que o workflow das 144 referências (`wf_3355db65-024`, 80 agentes)
  «não terminou antes de a sessão anterior encerrar». Eu disse ao Gustavo **«parou»** e retomei o run — copiei o
  journal para a sessão nova e relancei com `resumeFromRunId`.
- **Não tinha parado.** O processo anterior continuou vivo: terminou o workflow, achou pela boca de um cético a
  senha dos `.p12` em claro, redigiu três arquivos, montou o índice com as 144 em **nove grupos temáticos**,
  devolveu a seção «O que está aberto» e escreveu o registro de fecho — `d1fcb587` às 05h11 e `d97525ac` às
  05h13 UTC — enquanto a minha retomada rodava. Medido no journal: **115 lançamentos para 80 agentes** — os 36
  leitores vieram do cache, mas os **36 céticos e as 8 coerências rodaram duas vezes**.
- O índice que está de pé é o da outra instância (`d97525ac`): 164 registros + 144 referências + 11 vivos,
  **332 wikilinks, zero órfão**, 144/144 do disco indexados — medido de novo às 05h36. O meu montador
  (8 fatias alfabéticas) foi descartado: os nove grupos por tema são melhores que a ordem do nome.

## A medição que faltava: onde mais está a senha

- Extraí o segredo do diff `5e80c276 → d1fcb587` **sem imprimir** (um token, 9 caracteres) e procurei em toda a
  árvore de trabalho — `M4/` inteiro, os 27 MB de `M4/lovable/`, `CLAUDE.md`: **zero ocorrências**. A conversa
  com o Lovable não a contém — ela veio por WhatsApp e foi digitada nos documentos, não no chat.
- No histórico do git, `git log -S`: **três commits** — `4ec0a59c` (o `Documento_Bruto`, e este **está em
  `origin/main`** desde o PR #2), `5e80c276` (as duas referências) e `d1fcb587` (a redação). Nos originais do
  `Downloads`, fora do git: 57 ocorrências em 19 arquivos (`M4_Documento_Bruto.md` e as versões v15–v22 do
  `M4_Historico/`).
- Reversibilidade: **tirar do histórico é reescrever `main`**, que é publicar (§0) e quebra todo clone. O
  caminho continua o do registro das 05h12 — **reexportar os `.p12` de RDP e ARI com senha nova**, ato do
  Gustavo (§9). Até lá a senha é queimada, num repositório privado.

## Erros do assistente

- 🔴 **Respondi «parou» a partir da notificação, sem medir o processo.** O journal às 04h57 tinha 66 resultados;
  bastava ler de novo um minuto depois e ver que crescia. Notificação de «sessão encerrada» descreve a
  conversa, não o processo — e o custo foi 44 agentes em dobro e um índice montado duas vezes.
- ⚠️ A retomada com `resumeFromRunId` **não reaproveitou os céticos** apesar de os leitores terem vindo do
  cache: 36 relançados. Não medi por quê (a chave do cache é prompt+opções; o prompt do cético embute a saída
  do leitor, que era idêntica). Fica como pergunta aberta antes de contar com o cache numa retomada.
- ⚠️ Durante a busca do segredo, imprimi na conversa três *digests* de 16 hex do `Runbook_Girar_Senha` ao
  conferir se eram senha. São digests do `fly secrets list`, não segredo — mas a máscara devia ter coberto
  antes de eu saber. A regra do registro anterior vale aqui de novo: **uma expressão só, a mesma que detecta
  e que esconde.**
