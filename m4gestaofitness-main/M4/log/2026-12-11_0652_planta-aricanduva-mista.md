---
data: 2026-12-11T06:52:28Z
titulo: Planta do Zelo de Aricanduva restaurada em misto (0234)
estado: APLICADO E CONFERIDO no preview (ramo configuracoes-nova), falta publicar
resumo: vestiários do térreo, escada de entrada e paredes do DXF 0303; paredes de contorno preenchidas; demais escadas de hoje
area: zelo
tipo: build
---

- **Gustavo 11/12:** «vestiário da versão nova superior … escada de entrada na planta do térreo/mezanino e grossura/ajustes ao redor/ paredes tb superior, o resto prefiro a versão de hoje»; depois «deixe tudo preto essa parede próxima ao vestiário».
- **Composição** (função `hibrido` do mockup `tela-teste-restauro`): paredes (traço + cheias) do DXF em toda a planta; paredes só de contorno (dois traços paralelos 6–35 cm, sobreposição ≥ 25 cm) preenchidas — 49 no térreo, 38 no mezanino; portas, louças, vidros e escada do DXF só nos vestiários do térreo (x −2…77, y 253…332) e na escada de entrada (x 123…152, y 130…200); fora delas, as escadas de hoje.
- **Gravado** pelo app logado em `floors.terreo.desenho` (80.558 chars) e `floors.mezanino.desenho` (22.486); conferido: fora do desenho, andares e resto do jsonb iguais ao backup 0232. Migração 0234 = conferência (raise se faltar).
- **Scripts** versionados em `scripts/plantas_dxf/` (extrai, depois_rdp, depois_ari, preenche_ari).
- ⚠️ A cópia literal do JSON gravado NÃO está no repositório (a tentativa pela área de transferência travou a aba); reproduzível pelos scripts + regiões da 0234, e o dado vive no banco com o backup ao lado.
- Reversível: remover a chave `desenho` volta ao desenho de hoje.
