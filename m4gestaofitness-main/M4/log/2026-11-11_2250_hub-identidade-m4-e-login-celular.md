---
data: 2026-11-11 22:50 UTC
titulo: Hub (/hub) na identidade M4 + assinatura no login do celular; carregamento e login aprovados pelo Gustavo
estado: NÃO no main — ramo landing-marca (0cf824ba); no preview
resumo: Hub redesenhado só no visual (lógica intacta), com perfil/sair no topo do celular; login no celular ganha «Gestão que aprende.» no fim; Gustavo aprovou carregamento e login.
area: infra
tipo: registro
---

- **Aprovações do Gustavo (11/11)** — «tela de carregamento aprovada»; login: «e essa aqui tambem».
- **Login no celular** — ele perguntou como fica; mostrei e propus a frase da marca no espaço vazio do fim (no celular a metade marinho some); «pode ser» → `.m4e-assinatura-celular` («Gestão que aprende.» + lema), só abaixo de 820 px.
- **Hub** — pedido: «elabore uma tela para cá também para subirmos tudo junto». `src/routes/hub.tsx` + `src/components/marca/hub.css`: trilho marinho de 64 px com o símbolo (creme/verde) e ícones (ativo em verde); topo marinho com saudação (nome em verde) e os três números em blocos; corpo creme com cartões de módulo brancos (ombro do M, corte do 4, cunha na cor do módulo, ícone em fundo tênue da cor + traço marinho), estado «Ativo / Em breve / Futuro» mantido (tela interna — o pedido de não mostrar estado era só para a home); ferramentas em cartões brancos.
- ⭐ **Lógica intacta, conferida no diff** — nenhuma linha de `beforeLoad`, filtro por papel (`CARE_OPEN`, `isAdmin`, `hasFinance`, `hasCare`), `financeTo`, `m.home` ou `navigate` mudou; o `signOut` virou a função `sair` (mesmo corpo), usada no trilho e no topo do celular.
- **Novo no celular** — perfil (`/conta`) e sair no topo: o trilho é `sm:` (some < 640 px) e o hub antigo não dava caminho para eles no celular.
- **Conferência sem login** — rota descartável `src/routes/tela-teste-hub.tsx` (ignorada pelo git) com dados falsos semeados no cache (`["sessao"]`, `["units"]`, `["has-care-role"]`) renderizando `HubRoute.options.component`; capturas 1440 e 390 px. Defeito achado e corrigido: o ícone das ferramentas desalinhado (`.m4h-ferramenta span` pegava o quadrado do ícone). Rota apagada; `routeTree.gen.ts` restaurado — `grep -c tela-teste` = 0 e idêntico ao commit.
- ⚠️ **Fora da régua da `design-m4`, dito:** números do hub em Sora com `tabular-nums` (a régua pede Azeret Mono); rótulos dos números em caixa normal (a régua pede caixa-alta espaçada); cartões sem `src/components/ui/` — tudo pela identidade nova. Contraste: `--tinta-suave` no branco ≈ 7,5; `#a9babe` em marinho-2 = 6,00; creme em marinho = 12,59.
- **Medições** — `tsc` = 0; `eslint src/routes/hub.tsx` = 4 erros de prettier em linhas antigas (o arquivo do `main` tinha 13); build na pasta limpa = sucesso.
- ⏳ **Pendentes do Gustavo** — trocar «Tudo conectado» por «Tudo numa base só»; canais de contato (e-mail do domínio, Instagram, WhatsApp); a identidade nova vale para o app todo? (a `design-m4` ainda descreve a Gaviões); publicar só com «pode publicar».
