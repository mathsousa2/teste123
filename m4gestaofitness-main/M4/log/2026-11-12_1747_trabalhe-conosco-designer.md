---
data: 2026-11-12 17:47 UTC
titulo: Trabalhe conosco ganha «Designer» no marketing e o prestador passa a citar marketing
estado: NO AR em 23f82601
resumo: «Designer» entra em MARKETING_PESSOA (M4, prestador e agência) e o cartão do prestador diz «manutenção, obras, marketing e serviços técnicos»; conferido no DOM de produção
area: infra
tipo: registro
---

- **Pedido do Gustavo** — print de /trabalhe-conosco com Marketing aberto: «falta acrescentar Designer». Depois, print do cartão «Prestador de serviço» sem texto; perguntei e ele escolheu «Manutenção, obras, marketing e serviços técnicos para as unidades.» e «Pode publicar».
- **O que mudou** — src/lib/m4/areas.ts: MARKETING_PESSOA = Social media, **Designer**, Videomaker, Tráfego pago (71321a54). Vale para a equipe M4, para o prestador e para a agência, porque é a mesma lista. areas.test.ts ganhou 2 asserções. Texto do prestador em src/components/landing/FaleComM4.tsx e src/routes/trabalhe-conosco.tsx (23f82601). Sem migration: m4_candidaturas.areas é text[] com o caminho achatado.
- **Conferência** — pasta limpa: tsc OK, vitest src/lib/m4 90/90 (o arquivo areas.test.ts tem mais asserções, não mais testes). Produção, pelo DOM (Playwright): equipe M4 → «Social media|Designer|Videomaker|Tráfego pago»; prestador → «Agência|Social media|Designer|Videomaker|Tráfego pago»; o texto novo aparece na home e em /trabalhe-conosco.
- **Reversibilidade** — porta: só texto e lista; candidaturas já gravadas não mudam.
- ⚠️ **Erro meu** — o registro anterior desta sessão (2026-11-12_1712_gavioes-manual-identidade-novo.md, commit 1e8db8fc) saiu sem resumo/area/tipo no frontmatter e foi commitado sem rodar a porteira (scripts/porteira_do_cofre.py --staged). Rodei a porteira neste commit; o arquivo anterior não é editado (append-only).
- ⏳ **Espelho do Obsidian** continua não rodado: o clone principal está em projetos-jabaquara-rev00, em andamento.
