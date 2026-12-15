---
data: 2026-12-14
titulo: Moldura dos módulos (Equipe e Acordo) e telas internas do Acordo no preview
estado: no preview, fora do main
resumo: design-m4 v2 aplicado em código no ramo moldura-modulos; preview avançado sem reescrever; céu discreto (DS-22) com propostas ?ceu=a…g aguardando escolha
area: tela
tipo: build
---
- Ramo `moldura-modulos` (de origin/preview). Moldura comum `src/components/marca/moldura/` (MolduraModulo, CeuModulo, moldura.css): saudação com unidade na frase, céu da IA, marca 64/25, menu na linha do painel, expandir (Esc, lembra), botão da IA arrastável no celular.
- Equipe: MolduraEquipe usa a moldura comum, mesma interface; menu inclui «Envios ao eSocial» (conflito resolvido com 9de6f27f de outra sessão).
- Acordo: AppShell deixa `/acordo` sem a barra comum; `MolduraAcordo` no layout. Telas internas no desenho de 14/12: unidade em cartões por categoria (Com documento / Todas), subcategoria com trilha, 4º contador «Por mês» e gaveta lateral; ficha com «Para conferir» / «Conferidos» e trecho fixo à direita (≥1280 px); Apontamentos com fontes em cartões. Lógica de contagem e «não sei» intacta.
- Céu: regra DS-22 do Gustavo («discreto, sem efeito… nada perto de letras e ícones»). Propostas por `?ceu=` (a–d exageradas, e–g meio-termo; padrão e). Remover as que não forem escolhidas.
- Medido: tsc sem erro nos arquivos tocados, vitest 207 arquivos / 2789 testes no worktree (não em pasta limpa), vite build ok; DOM do preview conferido (Equipe, unidade, Locação, ficha com trecho, Apontamentos).
- `src/routeTree.gen.ts` entrou num commit regenerado (rotas do Equipe que faltavam no preview); `tela-teste` = 0.
- Pendências: escolha do céu; frase da ficha sem a unidade («Contratos e documentos»); seletor da frase em Apontamentos leva para Contratos; celular das telas internas; gavetas com escolha por botões (o painel de envio é compartilhado e não foi mexido).
- Reversível: tudo em ramo/preview; main intocado.
