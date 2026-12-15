---
data: 2026-10-05T16:29:34Z
titulo: Vila Prudente anexo — farmácia de 200 m² deixa o L e vira retângulo (a frente acompanha), recepção 76 m², 84 vagas
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: anexo-farmacia-200 com farmácia 14,47 × 13,85 m em x 11,53–26,00; recepção 8,53 × 8,92 m; o pedaço farmacia-anexo sai.
area: projetos
tipo: desenho
---

- **Corrige o desenho do registro de 16:12** (farmácia em L com 0,69 × 8,92 m tirados da recepção). O pedaço do L ficava como um degrau branco ao lado da parede do letreiro, porque a recepção começa em y 11,43 e a farmácia em y 6,50.
- **O Gustavo:** «voce esqueceu de fazer a parte frontal acomapnhar». A farmácia avança para a esquerda **em toda a profundidade**, fachada e parede do letreiro juntas.
- ⭐ **Medidas:** mantive os **+20 m²** (pedido original). A farmácia vai +1,00 m à direita e **+0,44 m à esquerda**: **14,47 × 13,85 m = 200,47 m²**, x 11,53–26,00. A recepção fica com **8,53 × 8,92 m = 76 m²** (no L eram 74). O retângulo também ocupa 0,44 × 4,93 m do pátio na frente da recepção. O caminho de pedestre até a porta da recepção (x 6,51–8,01) não é afetado.
- ⚠️ **Escolha minha:** acompanhar exatamente a linha do L (0,69 m) daria 14,72 × 13,85 = **204 m²** e recepção de 74 m². Fiquei com os 200 m² do pedido; é só trocar se o Gustavo quiser a outra.
- **Medido:** **84 vagas** (67 academia, 12 farmácia, 5 travadas), nenhuma sobreposição nova, nada além de x 40. Porta da farmácia no centro da fachada, x ≈ 18,76. `tsc` limpo; prints da frontal e da planta no localhost:5181.
- **Código:** o suporte a farmácia em L (`farAnexo` em `cena.ts`, `areaFarmacia`) continua no código, mas sem uso nesta versão. Ramo `vilaprudente-1961-farmacia20`.
- ⚠️ **Preview:** os envios `fe0a859e` e `9eece30c` não trocaram o preview do ramo (o Gustavo recarregou e continuou vendo 14,47 e recepção de 80). O build do commit passa numa pasta limpa (`git archive` + `bun run build`). O MCP da Vercel dá 403/404 para este time, então a causa não foi medida. Pedi ao Gustavo um print da aba Deployments.
- **Servidor local:** o primeiro `vite dev` caiu no limite de 30 min do background; religado com limite de 2 h.
