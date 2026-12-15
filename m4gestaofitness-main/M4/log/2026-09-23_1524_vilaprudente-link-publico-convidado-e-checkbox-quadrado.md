---
data: 2026-09-23 15:24 UTC
titulo: Vila Prudente — link público com visão de convidado, e caixas de marcar quadradas
estado: NÃO no main — ramo vilaprudente-padrao-m4 (1fb790ab)
resumo: A página deixou de pedir login. Sem sessão, a pessoa é convidado e vê só o modelo, sem nenhuma navegação do M4. As caixas de marcar ficaram quadradas.
area: infra
tipo: registro
---

- Decisão do Gustavo: link público, igual ao artifact, em vez de link secreto revogável. Reversibilidade: total, basta a rota voltar a pedir sessão. O que pesa contra: o endereço é adivinhável, o link não se revoga, e os dados do modelo já iam no bundle do navegador de qualquer jeito.
- Se o link secreto for pedido depois: tabela com RLS, código na URL e o modelo entregue por server fn. É um PR próprio, com migration.
- Convidado = sem sessão, ou sessão ilegível (erro no getUser também vira convidado, para a navegação nunca abrir por engano). Ele não vê nada do rail além da marca M4, nem o «Hub» do cabeçalho. Camadas continua, porque sem ela o celular não usa a página.
- Medido com Chrome headless sem sessão, na rota de verdade: no DOM há 0 Hub/Ferramentas/Configurações/Perfil/Sair/Voltar ao hub, 0 /auth, Camadas presente, 14 checkboxes. Screenshots a 1440 px e iframe de 390 px conferem.
- NÃO medido: a visão logada depois desta mudança. Pelo código, o ramo com sessão é o mesmo de 7dbc74ea.
- Checkbox rounded-[3px] só nesta tela: rounded-sm vale 7 px e desenha um círculo numa caixa de 16 px. Sai da régua de propósito; ui/checkbox.tsx intocado.
- Medido: tsc 0; vitest 105/1574; build ok; tela-teste no routeTree = 0; porteira 0.
