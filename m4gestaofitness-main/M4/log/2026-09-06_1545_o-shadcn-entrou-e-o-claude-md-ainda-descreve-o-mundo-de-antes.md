---
data: 2026-09-06T15:45:00Z
titulo: O shadcn MCP entrou — e o `CLAUDE.md` ainda descreve o mundo de antes do Plano A
estado: ETAPA 3 INICIADA · 1 de 4 ferramentas · Etapa 1 provada necessária pelo próprio uso
---

- ✅ **shadcn MCP ligado e testado.** Devolveu **471 itens** do registro. Commit `30150028`,
  arquivo `.mcp.json`, 9 linhas, **um arquivo só** — o cerco do pedido funcionou.

#### ⭐ O que a instalação ensinou sem que ninguém perguntasse

- ⭐ **A sessão do Claude Code leu o `CLAUDE.md` sozinha e aplicou as regras do projeto na
  resposta** — citou o §2 (componente novo não traz `if (modulo)` junto) e o §6 (a armadilha do
  `DialogContent`: `max-w-[720px] max-h-[85vh] overflow-y-auto p-0
  [&>button.absolute]:hidden`). **O arquivo de regras está fazendo o serviço dele.**
- 🔴 **E, pela mesma razão, ela se recusou a instalar componente: «a instalação em si é ato do
  Lovable, não daqui».** Isso é a regra ANTIGA. O Gustavo decidiu o contrário em 05/09 — *«o Claude
  Code escreve, a Lovable publica»*.
- ⭐ **O agente acabou de recusar o trabalho para o qual a ferramenta foi instalada, obedecendo ao
  documento.** É a prova mais concreta possível de que a **Etapa 1 do Plano A (a regra de
  convivência) não é formalidade** — enquanto o `CLAUDE.md` disser o contrário, o Plano A não
  acontece, por mais ferramenta que se instale.
- ⏳ **Próximo passo do plano C: escrever no `CLAUDE.md` quem faz o quê agora.** Texto a ser
  proposto ao Gustavo antes de entrar — é regra do projeto, não é minha para mudar sozinho.

#### Defeitos e detalhes medidos

- ⚠️ **Bug conhecido do `shadcn mcp init`** (issue #9181, aberto): o `.mcp.json` que ele gera **não
  tem `"type": "stdio"`**, e sem esse campo o Claude Code não reconhece o servidor. **Escrevi o
  arquivo à mão já correto** em vez de rodar o comando e corrigir depois.
- ⚠️ **Bug do servidor shadcn:** `Add command: [object Promise]` nos 471 itens — defeito de
  serialização, não item quebrado. O comando real é `bunx shadcn@latest add @shadcn/<nome>`.
- O comando oficial mudou de `pnpm dlx` (como estava no plano) para **`npx shadcn@latest mcp init
  --client claude`**. Node v24.19.0 e npx 11.17.0 confirmados no Mac.
- Terreno conferido antes: `components.json` existe (estilo `new-york`, css em `src/styles.css`),
  **46 componentes** já instalados, e nem `.mcp.json` nem `.claude/` são ignorados pelo git.

#### 🔴 Decisão de segurança: as ferramentas de navegador ficam desligadas no terminal

- Ao subir, o Claude Code perguntou se podia usar o Chrome do Gustavo. **Resposta: não.**
- **O motivo, medido:** aquele Chrome está logado no painel do Supabase (**administrador do banco de
  produção**), na Lovable (**pode publicar**), no GitHub e no WhatsApp. E a própria tela avisa que a
  sessão está em modo Auto, *«um classificador de IA aprova ações rotineiras de navegador»*.
- ⭐ **Não se perde nada:** o acesso ao Chrome existe **nesta conversa**, com o Gustavo
  acompanhando cada passo — foi assim que a Lovable foi inspecionada hoje. E a ferramenta que o
  Plano A pede para o ciclo «mudou → viu → corrigiu» é outra: o **Chrome DevTools MCP**, que abre um
  Chrome controlado e separado. Liga com `/chrome` se um dia fizer falta.
- ⚠️ **Na aprovação do MCP, escolhida a opção «Use this MCP server», não «...and all future MCP
  servers in this project».** Este repositório recebe commits do agente da Lovable, que empurra para
  o GitHub sozinho — aprovação em branco no `.mcp.json` seria autorizar o que quer que apareça lá.

#### Atrito de operação, registrado porque vai repetir

- ⚠️ **Comandos de shell colados dentro do Claude Code não rodam** — o Gustavo colou duas vezes e a
  sessão respondeu que não havia pergunta. **Aba nova do Terminal (`Cmd+T`) resolve**, e deixa a
  sessão do Claude Code intacta na aba de trás.
- ⚠️ **Colagem longa está sendo capturada junto com a rolagem da tela** naquele terminal — a própria
  sessão diagnosticou. **Comando curto e de uma linha** contorna.
- ⚠️ Há uma atualização do Claude Code baixada esperando restart (`Update installed · Restart to
  update`).

#### Estado no fim do dia

| | |
|---|---|
| M4 em produção | **no ar, no Lovable Cloud, intocado** — nada publicado o dia inteiro |
| `.env` e `config.toml` | **revertidos e verificados pela API** |
| repositório | em dia com o `origin`, `30150028` |
| skill `design-m4` | commitada (`1b514110`) |
| shadcn MCP | ligado e testado |
| São Paulo | restaurado e provado em 20 eixos, envelhecendo a partir de hoje |

