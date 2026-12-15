---
data: 2026-10-08 15:02 UTC
titulo: Espelho do Obsidian sem rodar à mão — recomendado o plugin Obsidian Git só para puxar; o launchd esbarra na proteção de ~/Downloads; pendente, o Gustavo configura depois
estado: PENDENTE — com o Gustavo («depois faço isso»)
resumo: o espelho rodado pelo Gustavo foi a cb2f9c80 (#61 de outra sessão, só Projetos); a pergunta «vou ter que rodar à mão?» respondida — Obsidian Git com pull no início e a cada 10 min, commit e push DESLIGADOS (push no main é publicar); o launchd precisaria de Acesso total ao disco para o bash, não recomendado
area: cofre
tipo: registro
---

- O Gustavo rodou `bash ~/Downloads/m4-repo/scripts/espelho_do_obsidian.sh`: `main 0ceec6e2 → main cb2f9c80`, e 1 arquivo solto, o `.claude/launch.json` de sempre.
- `cb2f9c80` é o **#61 `projetos-jabaquara-faixa`, de outra sessão**: `src/components/projetos/jabaquara/cena.ts` e 1 arquivo do cofre. Nada do Théo. O `main` medido às 14:59 (`b29e408c`, 126 / 1.903) não incluía esse commit.
- **A pergunta**: «vou ter que ficar rodando manualmente o obsidian?»
  - **launchd** (o agendador do macOS, a cada 15 min): esbarra na proteção de pasta do macOS. O clone está em `~/Downloads`, e um processo de fundo não lê essa pasta sem «Acesso total ao disco» dado ao `bash`. **Não recomendado**: é abrir demais para pouco.
  - **Recomendado: o plugin Obsidian Git, só puxando.** Roda dentro do Obsidian, que já tem acesso à pasta. Configuração:
    - Pull on startup: ligado;
    - Auto pull interval: 10;
    - Auto commit-and-sync interval: 0;
    - Auto push interval: 0;
    - Push on commit-and-sync: desligado.
  - 🔴 O plugin nunca pode fazer push: push no `main` é publicar (§0).
  - O que o plugin não faz e o script faz: guardar o solto idêntico que impediria o pull e trocar o clone para o `main`. Se o Obsidian acusar erro de pull, roda-se o script uma vez à mão.
  - Não testado daqui: esta sessão não roda git no clone principal.
- **Pendente com o Gustavo**: «depois faço isso».
- **Reversibilidade**: porta. Desliga-se o plugin, e o script continua valendo.
