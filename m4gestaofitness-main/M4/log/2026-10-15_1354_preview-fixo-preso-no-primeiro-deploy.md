---
data: 2026-10-15 13:54 UTC
titulo: O domínio preview.m4gestaofitness.com.br ficou preso no primeiro deploy do dia — builds Ready e domínio ligado ao ramo preview, mas não trocou; commit próprio não basta
estado: medido pelo Gustavo no painel e na tela; causa na Vercel NÃO identificada; saída: «Assign Domain» manual
resumo: 4 envios ao ramo preview em 15/10 (f4b1b6d, e343baa, b2d72e8, 1c70745), todos Ready em 40–54 s; o domínio fixo serviu só o primeiro, mesmo com ?sw=off; o deploy 1c70745 pela URL própria mostra a versão certa
area: infra
tipo: registro
---

- **Sintoma** — o Gustavo via sempre a versão de `f4b1b6d` (Santana com garagem, 69 vagas) em `preview.m4gestaofitness.com.br/projetos/santana`, inclusive com `?sw=off` (o desliga do service worker), depois de três envios novos ao ramo `preview`, cada um com commit vazio só dele (a regra do CLAUDE.md §5, de 14/10).
- **Medido pelo Gustavo no painel (prints de 15/10, 10:49–10:52):**
  - Deployments: os quatro do `preview` (`f4b1b6d`, `e343baa`, `b2d72e8`, `1c70745`) e os do `projetos-santana` estão todos **Ready**, em 40–54 s;
  - Settings → Domains: `preview.m4gestaofitness.com.br` = **Valid Configuration**, ligado ao Git Branch **preview**;
  - a URL própria do deploy (`m4-repo-8ay51edec-…vercel.app/projetos/santana`) mostra a **versão nova** (13 vagas na Moreira, sem garagem).
- **Descartado por mim, lendo o build** — os assets saem com hash no nome; `.vercel/output/config.json` só põe cache longo em `/assets/` e manda o resto para o `__server` (HTML sem cache); o `sw.js` é network-first para navegação. O cache do navegador e do service worker não explica.
- ⚠️ **Causa não identificada** — o domínio por ramo não acompanhou os deploys depois do primeiro. O conector da Vercel desta sessão lista **zero projetos** no time, e a CLI não está no Mac: não há como ler o alias daqui.
- **Saída** — Deployments → o deploy mais novo do `preview` → «…» → **Assign Domain** → `preview.m4gestaofitness.com.br`. Enquanto o domínio não volta, entregar a URL do deploy, com o caminho `/projetos/…` no fim.
- ⚠️ **Erro meu** — gastei três rodadas mandando recarregar, reenviar e desligar o service worker antes de pedir o print de Domains e a URL própria do deploy, que eram a medição que separava «build» de «alias».
- **Lição** — quando o preview fixo não mudar, pedir **primeiro** a URL do deploy mais novo com o caminho. Se ela estiver certa, o problema é o alias, e o passo é o «Assign Domain». Não mandar mais pushes, que só engordam a lista.
