---
data: 2026-12-15
titulo: Sem tela de boas-vindas nos módulos; Acordo e Equipe entram na unidade do hub; aviso da Nova admissão
estado: no preview (a24855e0), fora do main
resumo: pedido dele — a unidade se escolhe no hub, então nada de tela «Seja bem-vindo» nem de tela de escolher unidade ao entrar; «Escolha o cargo» em vermelho solto ficou fora
area: tela
tipo: build
---
- `WelcomeSplash` saiu do layout logado (`_authenticated/route.tsx`); `clearWelcomeFlag` continua (o «Sair» chama). O splash de CARREGAMENTO da raiz (LegalSplash/CareSplash, ~1,9 s no primeiro carregamento) continua — não é o de boas-vindas.
- `usePainelLembrado` (mesma consulta/chave do hub): Acordo sem `?unidade=` em /acordo/contratos vai para a unidade do painel (medido: /acordo/contratos → ?unidade=rdp); Equipe sem unidade em /equipe vai para `?unidade=<m4_unidades.id>` (medido) ou `?so=m4` no painel da M4. Menu «Contratos»/«Colaboradores» leva a unidade junto (`busca` no ItemMenu). Painel da M4 no Acordo segue vendo todas; «todas as unidades» só sai do seletor quando há unidade no painel.
- Nova admissão: começa na unidade do hub (medido: Rio das Pedras + empresa contratante preenchidas); o que falta para concluir virou texto neutro com ícone («Para concluir: escolha o cargo.»), nunca vermelho; a barra de concluir saiu de `sticky` (presa, cobria os campos no meio da tela — tentei presa acima da IA e piorou) e fica no fim do formulário com folga para o botão da IA.
- Zelo: o hub já guarda a unidade; a tela «Equipamentos / Estrutura» é escolha de ÁREA, não de unidade — não mexi.
- Suíte 2804, build ok. Reversível: ramo/preview.
