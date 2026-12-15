---
data: 2026-11-23
titulo: Pátio — export no formato de hoje com código em destaque/discreto, catálogo em lista/grade com números opcionais, totais nos títulos — publicado
estado: publicado (main 0036106c + db4b6576 + 2c834642), conferido logado na produção
resumo: tipos com nomes/ordem do Care; export com código em destaque ou discreto, marca no cabeçalho, sem m² com filtro, título do grupo repetido por página, rodapé «página X de Y», total por grupo; modo Editar com lista/grade e chaves «No pátio»/«Total do catálogo»; tela Ver com «N unidades · N modelos» nos títulos
area: ferramentas/patio
tipo: build
---

- **Decisões do Gustavo (23/11):** manter o PDF de HOJE (filtrar marca = mandar ao fabricante); rejeitou o modo «orçamento» separado e a reestruturação por setor/marca; quis o código em destaque E uma variação discreta; nome oficial do fabricante NÃO (nem todos cadastrados); «Peso livre» → tipos do Care (Musculação / Cardio / «Bancos, Hacks, Suportes e Equipamentos»).
- **Código:** `SETOR_LABEL`/`SETORES` (patioCatalog) com nomes e ordem do Care; `PatioPrint` (título no thead — o Chrome repete por página; «(continuação)» impossível em CSS; rodapé por `@page` margin boxes com margem de baixo 10 mm e tfoot 4 mm); `patioExport` (PNG, WhatsApp, texto e CSV); `src/lib/preferencias.ts` (preferência por pessoa em localStorage: vista do catálogo, as duas chaves, código do export); `PatioEditor` `CatalogoCartoes`; `PatioVer` `TotalGrupo`.
- **Medido:** pasta limpa 143 arquivos / 2087 testes (+1/+4 preferências; antes +1/+5 recorte/tipos). PDF real do componente impresso pelo Chrome headless: cabeçalho «Nautilus · data», código em negrito, «36 unidades», título repetido na pág. 2, rodapé «Mercês · Nautilus / página 1 de 2», total sem m²; com e sem «cabeçalhos e rodapés» o PDF sai idêntico.
- **Produção (logado, x-vercel-id gru1):** Ver mostra «7 unidades · 4 modelos», «40 unidades · 15 modelos»; Editar mostra chaves No pátio=ligada / Total=desligado, Lista ativa, logos e «7 no pátio».
- **Pendente:** mockup da divisória entre tipos (claude.ai/artifact/ENrZinUb8CQJwjRLQ3YyTT) aguardando resposta; ordem Bancos×Cardio a confirmar (ele escreveu Musculação/Bancos/Cardio; o Care usa Musculação/Cardio/Bancos). Etiquetas do Care ainda dizem «Peso livre».
- **Reversibilidade:** revert dos três commits; sem banco.
