---
data: 2026-12-11 03:22 UTC
titulo: Configurações com o cartão da direita acompanhando o painel (M4 ou unidade) — mockup refeito, página da unidade descartada
estado: DESENHADO, mockup local /tela-teste-unidade (fora do git), nada implementado
resumo: Gustavo recusou a página da unidade + ícone no trilho («não gostei»); vale a ideia dele — Configurações, cartão da direita = painel escolhido; sem painel «só a marca» por enquanto
area: care
tipo: registro
---

- **Gustavo, 11/12**: «não gostei. o que você tinha achado da minha sugestão de colocar nessa tela mesmo?» → a página /<empresa>/<unidade> com ícone no trilho (registro anterior, mesma data) fica DESCARTADA.
- ⚠️ **Erro meu**: eu tinha recomendado manter o cartão da M4 fixo em Configurações; o argumento (some Catálogo/Integrações com unidade escolhida) era fraco — quem administra escolhe «M4» no seletor. E perguntei sobre «Gaviões sem unidade», caso que NÃO existe: o seletor (listarMeusPaineis) só tem painel M4 ou unidade; a coluna da marca só filtra.
- **Gustavo**: «mas tem como não deixar uma unidade escolhida?» → hoje não; recomendei criar «Todas as unidades» (/gavioes) só quando o 1º módulo precisar de visão somada (provável DRE consolidado no Contas), porque soma sem Taipas bancária parece completa sem estar. Ele seguiu com «refaz o mockup».
- **Mockup** (src/routes/tela-teste-unidade.tsx, reescrito): casco, cartões m4c-bloco/m4c-linha, ficha m4c-ficha e classes do seletor (m4u-pop v3) iguais aos reais. Subtítulo vira «A sua conta e [seletor], num lugar só.» — o seletor também em Configurações (escolha minha, a confirmar).
  - Painel M4: Empresa · Pessoas e acessos · Unidades · **Catálogo** (1.945 modelos, todos equipamentos) · **Inventário** da M4 (não contado) · Integrações (em decisão).
  - Painel unidade (RDP): A unidade · **Inventário** (abre: 4 grupos + árvore; 180 peças) · Imóvel · Documentos (em breve) · Pessoas da unidade.
- ⚠️ **Ícones**: faltam oficiais para Catálogo, Inventário, Imóvel e «A unidade» — usei lista/grade/relógio provisórios (Catálogo e Inventário repetem «lista»).
- ⚠️ Com 6 itens no cartão da M4 a ficha passa da altura em 1470×784 (m4h--cabe).
- **Reversível**: só desenho.
