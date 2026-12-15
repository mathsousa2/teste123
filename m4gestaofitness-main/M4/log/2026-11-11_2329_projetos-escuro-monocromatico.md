---
data: 2026-11-11 23:29 UTC
titulo: Projetos em escuro fixo quase monocromático — grafite + creme, verde só no que está ativo
estado: NÃO no main — ramo landing-marca (5154e78f); no preview (JabaquaraTela mesclada à mão)
resumo: As 6 telas de projeto (19 links) e a lista /projetos ganham tema escuro fixo .m4-projeto, ignorando a Aparência; marca «M4 Projetos» sem link no topo.
area: infra
tipo: registro
---

- **Pergunta do Gustavo** — «/projetos/ como é algo que os investidores têm acesso, corretores, talvez seria melhor fazer em dark mode e monocromático? o que acha? seja sincero … quero ver como você está planejando».
- **Minha resposta** — escuro sim (o 3D vira protagonista; números legíveis; quem é de fora vê sempre igual → fixo, fora da Aparência); monocromático TOTAL não (sem acento ninguém vê o que está ligado; sem as cores do símbolo o link deixa de parecer M4) → **quase monocromático**: grafite + creme, verde só em caixa marcada/aba/botão principal, sem marinho. Ressalvas ditas: a lista /projetos só é vista por quem tem login; leitura ao sol no celular é a desvantagem real do escuro. Ele: «pode aplicar nas 6 telas».
- **Dúvida dele respondida** — «as 6 telas» = os 6 componentes (MercesTela, MercesSubsoloTela, SantanaTela, JabaquaraTela, VilaPrudenteTela, PetropolisTela) que servem os 19 links `/projetos/*`; «a lista» = a página `/projetos` criada antes (cartão Projetos em Ferramentas).
- **O que entrou** — `:root .m4-tema.m4-projeto` em `area.css` (especificidade 0,3,0 > `html[data-m4-aparencia] .m4-tema`); classe `m4-projeto` na raiz e na Sheet do celular das 6 telas e na raiz de `/projetos`; topo «▣ M4 Projetos | Nome» (`.m4a-marca-projeto`) — ⭐ **sem link**, porque o convidado não pode ganhar porta para dentro do M4 (a 1ª versão apontava para /hub; corrigido antes do commit). Lista em `columns` (cartões sem buraco).
- **Contraste** — creme no painel #232323 13,93; secundário #a8a49c 6,33 (painel) e 5,63 (muted); borda de campo #807c74 3,78; #1a1a1a no verde 10,02; verde no painel 9,05.
- **Medições** — `tsc` = 0; build na pasta limpa (`git archive 5154e78f`) = sucesso; captura CDP do Mercês (1440 e 390 px, convidado; WebGL ausente no headless) e da lista; `routeTree.gen.ts` com 0 `tela-teste`.
- **Preview** — o ramo `projetos-jabaquara-rev00` também mexe na `JabaquaraTela.tsx`: na mescla do preview, a versão dele recebe o mesmo casco por script (`casco_projeto.py` no scratchpad da sessão). ⚠️ Ao levar os dois ramos ao `main`, esse arquivo precisa da mesma mescla.
