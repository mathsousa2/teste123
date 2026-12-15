---
data: 2026-11-24 21:46 UTC
titulo: Publicado o /hub do Brandbook M4 e o assessor Matheus IV em três partes (início, Integrações, Configurações)
estado: NO AR — push do ramo brandbook-hub no main a pedido do Gustavo («publique as mudanças»)
resumo: Hub com submarcas (nome, ícone, cor, IA), Constelação, Antares em desenvolvimento, botão de tema no trilho; Théo→Matheus IV; tela do assessor com capa, falar com ele, como pedir, Integrações e Configurações. Interno dos módulos intocado.
area: infra
tipo: registro
---

- **Pedido** — «publique as mudanças que fizemos no site/hub/assessor». ⚠️ O site público não teve mudança neste ramo (só hub, trilho da área M4 e assessor).
- **Tela do assessor** (depois de «nao gostei»): início = capa + falar com ele (número lido da Meta, botão que abre a conversa) + como pedir (6 frases) + o que ele faz + atividade + próximos; tomada = estado das integrações + Google + Meta/Vercel; engrenagem = quem pode usar. Acréscimos escolhidos por ele: botão direto para a conversa e exemplos de pedido.
- **Conferido no preview com sessão dele**: /hub, Antares abrindo, tela do assessor nas três partes. No preview o número aparece «não configurado» (variáveis do assessor não estão no ambiente de preview).
- **⚠️ Erro meu**: a primeira versão quebrou a /conta — o `PersistQueryClientProvider` devolveu o painel guardado sem o campo novo `whatsapp`. Corrigido tratando a ausência como «consultando». Lição: campo novo em dado que o app persiste no navegador tem de tolerar ausência.
- **Meta**: script `~/Downloads/m4-meta/meta.py` (fora do git; token em `~/.m4-meta/token`, 600, nunca impresso) pronto e sem uso — o portfólio só aceita 1 usuário do sistema administrador (o «M4 API», de produção); o `m4-terminal` deve ser criado como Funcionário. ⚠️ Não anular os tokens do «M4 API». Ele deixou para depois.
- **Pendências**: modelos da Meta com «Théo» no texto; número do assessor (94317-8711, decisão de 17/11) cadastrado/verificado na Meta e o ID na Vercel; vetores do designer (quinta 27/11); `brandbook-v1` (interno dos módulos) guardado; `CLAUDE.md` ainda diz Théo.
