---
data: 2026-11-24 21:15 UTC
titulo: Brandbook M4 — entra só o /hub e o assessor (Matheus IV, tela nova com engrenagem); o interno dos módulos fica para depois
estado: NÃO no main — ramo brandbook-hub, 9 commits à frente de origin/main; no preview
resumo: Gustavo recuou o «tudo»: por dentro dos módulos nada muda (nomes, Orion, cores). Ramo brandbook-hub = hub do preview + botão de tema + Matheus IV + tela nova do assessor. brandbook-v1 fica guardado.
area: infra
tipo: registro
---

- **Decisão do Gustavo (24/11)** — «deixa o interno dos modulos de fora por enquanto e vamos alterar o hub apenas do jeito que está no preview, e o assessor também». Reversível: o ramo `brandbook-v1` (fatias 2, 3 e 4a: Orion→Mensa, nomes em todo o sistema, cores do M4 Contas) continua no origin, intacto.
- **Ramo `brandbook-hub`** (de origin/main): fatia 1 do hub + Constelação inteira + prefixo `m4ant-` + botão sol/lua no trilho + Théo→Matheus IV + tela nova do assessor.
  - `registry.ts`: `name`, `short`, títulos, e-mail e `color` voltaram aos de hoje; o nome novo mora só em `submarca.nome`, lido só pelo `/hub`.
  - Assessor: o prompt e o teste voltaram a citar o **Orion** (o M4 Finance não mudou).
- **Tela do assessor** (pedido: «poderia ser mais bonita e ter um ícone de configuração») — capa marinha com o retrato do Brandbook (p. 52), três selos de estado e engrenagem; sem ela, «O que ele faz» e Atividade; com ela, os três blocos de configuração de sempre. Nenhuma função saiu.
- **Agente do M4 Zelo parado** — o trabalho dele (âmbar→azul por dentro do Care) deixou de valer com a decisão. Worktree `agent-ad10cb3d718e7d566` ficou no disco, sem commit conferido; não usar.
- ⚠️ Pendente: modelos da Meta com «Théo» no texto (`m4_lembrete_compromisso`, `m4_resumo_agenda`, `m4_recado`, `m4_notas_reuniao`) — conferir e reenviar; `CLAUDE.md` ainda diz Théo; publicar só com «pode publicar».
