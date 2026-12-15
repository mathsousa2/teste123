---
data: 2026-09-23 14:02 UTC
titulo: Correção — /projetos/vilaprudente saiu com a cara do Finance; refeita no casco da área M4
estado: NÃO no main — ramo vilaprudente-padrao-m4, 1 commit à frente (7dbc74ea)
resumo: A página publicada no PR #16 usava o vermelho do Finance e saía da régua em silêncio; refeita no casco do /conta, renderizada no app antes, e enviada em ramo.
area: infra
tipo: registro
---

- Erro do assistente: os registros anteriores de hoje dizem «identidade do M4». Era falso. O casco das Ferramentas tem acento --primary, que é o vermelho do Finance, e as etiquetas, a linha de recuo e o Checkbox também ficaram vermelhos. Li a design-m4 e não segui. O Gustavo apontou.
- Saídas da régua que não declarei: borda do Checkbox em --brand-red a 2,76:1 (reprova o 3:1); linhas separadas por traço; rounded-xl e text-xl fora do padrão; nenhuma renderização no app antes de publicar.
- Correção: casco do conta.tsx (rail #141b17, cabeçalho MAIL_M4.headerBg, seções rounded-2xl, acento off-white só no wrapper). Etiquetas com borda MAIL_M4.accent. Linhas de cota em --iron-0. Recuo tracejado. Medidas separadas por fundo.
- Contrastes medidos: borda do Checkbox 16,65:1; borda da etiqueta sobre o próprio fundo 8,77:1; texto da etiqueta 17,72:1; linha de cota sobre o piso 6,13:1 (o verde daria 1,43:1).
- Renderizado antes de commitar, com Chrome headless e swiftshader: tela-teste a 1440 px nas vistas três quartos e planta, e iframe de 390 px. No celular o cabeçalho quebrava em 3 linhas e a caixa de medidas cobria o modelo; os dois foram consertados e remedidos. Andaime apagado; tela-teste no routeTree = 0.
- Medido: tsc 0; vitest 105/1574, sem variação; build ok; porteira 0.
- Dívida: o rail agora tem três cópias (hub, conta, vilaprudente). É candidato a componente.
- Reversibilidade: o ramo não entrou no main. Para descartar, basta apagar o ramo.
