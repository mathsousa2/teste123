---
data: 2026-10-19 17:06 UTC
titulo: M4 Layout — «Neste layout» em sanfona por pavimento e miniaturas nos cards curtos
estado: PREVIEW (ramo projetos-layout-teste d1c478db) — aguarda «pode publicar»
resumo: «Neste layout» da gaveta virou bloco que abre e fecha, com sub-abas Térreo / Mezanino (também abrem e fecham) mostrando só os modelos e a contagem daquele pavimento; clicar coloca no pavimento da sub-aba; os cards curtos passaram a seguir o Foto | 3D
area: projetos
tipo: registro
---

- **Pedido:** (captura com Mezanino escolhido) «térreo e mezanino mostram as mesmas informações, deveria ter Neste layout e ao clicar poderia ocultar ou abrir as máquinas do layout todo com sub abas… por setor térreo/subsolo/mezanino».
- **Feito:** `Sanfona` em CatalogoLayout; estado em localStorage `m4-layout:neste-layout` (começa aberto no pavimento escolhido). Sub-aba vazia fica desligada («Nenhuma máquina»). `aoEscolher(k, piso?)`: dentro da sub-aba, coloca naquele pavimento e muda o seletor do topo para ele. Cards curtos: miniatura foto/3D (antes só a pegada). Fora das sub-abas: «0 no mezanino · 3 no térreo» (pavimento escolhido primeiro).
- **Subsolo:** sem sub-aba — o editor só tem `PISOS` térreo e mezanino (o subsolo é estacionamento). Se vier pavimento novo em `PISOS`, a sub-aba aparece sozinha.
- **Conferido:** suíte 136 / 2.045; tela na Mercês local (convidado): bloco aberto, Térreo 18 máquinas · 9 modelos com fotos, Mezanino vazio.
- **Reversível:** só código.
