---
data: 2026-11-12 04:54 UTC
titulo: Proposta BTS (PDF e PNG) e documentos do Pátio (PDF e PNG) na identidade M4 — 13 formatos da proposta simulados com dados fictícios
estado: NO AR (push no main a pedido, «pode publicar», 12/11)
resumo: só cor/fonte/marca — Shell marinho, Turn Key verde M4 (antes vermelho × ouro), Sora/Manrope, símbolo M4 + «M4 Gestão Fitness · Ferramentas», filete marinho→verde; PNG do Pátio com cores fixas (não lê o tema): lista off-white + cabeçalho marinho (escolhas dele); simulador-andaime fora do git; exemplos em ~/Downloads/m4-exemplos-documentos-ferramentas
area: infra
tipo: registro
---

- **Pedido:** «deixe as propostas caracterizadas no M4 ferramentas/BTS — o documento muda de formato conforme o preenchimento, simule todos os cenários — assim como o Pátio; mande exemplos fictícios».
- **Mudou só aparência** (estrutura e regras de formato intactas): BtsPropostaPrint (PDF), btsPng (canvas, espelha o PDF), PatioPrint (lista e comparação), patioExport.baixarPng.
- **Simulados** (rota tela-teste-docs-ferramentas, gitignored, usa os componentes reais): 1 locatário Shell; só Turn Key; Shell+Turn Key lado a lado; 3 players com estac./obra/sistema por player; entregas fixas mistas; 2 players com as duas propostas; terreno próprio + taxa oculta; dois terrenos; blocos rateio/terreno desligados (faixa «Locatários»); anexo 1/2/3 fotos; nomes longos. Pátio: completo com fotos, recorte + fora do catálogo, comparação, PNG com/sem foto. Todos conferidos página a página; nenhum formato quebrou.
- **Decisões dele:** PNG do Pátio primeiro ficou marinho inteiro → «prefiro o off-white do brand» → «cabeçalho M4 em azul pra não ficar off-white no documento todo». Âmbar escuro (5,6:1) só para «fora do catálogo».
- **Nota:** no PDF do Pátio o filete depende de imprimir com cores (o PrintRoot já pede print-color-adjust: exact).
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só front; revert simples.
