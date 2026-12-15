---
data: 2026-10-19
titulo: Projetos — «Baixar» liberado para todos (convidado inclusive) e o formato IFC
estado: PREVIEW (ramo projetos-layout-teste) — aguarda «pode publicar»
resumo: o botão Baixar deixou de ser só do dono nas 5 telas que o têm (Mercês, Mercês antiga, Vila Prudente, Santana, Jabaquara); novo formato IFC (IFC4) gerado da cena, com o tipo de cada peça pelo material e pela forma, por pavimento, e as salas como IfcSpace; validado no IfcOpenShell com 0 erro
area: projetos
tipo: registro
---

- **Pedido:** «tem como colocar IFC e DWG no /projetos/?» → respondi que o DXF já abre no AutoCAD (DWG nativo exigiria o ODA, que não roda no site) e propus o IFC «inteligente»; depois «preciso liberar o download/baixar para convidados também nos projetos, aproveite e já inclua a versão IFC».
- **Baixar de todos:** `{dono && <MenuBaixar…/>}` virou `<MenuBaixar…/>` em JabaquaraTela, MercesTela, SantanaTela, VilaPrudenteTela e MercesSubsoloTela; nas 4 primeiras o `dono` só servia a isso e saiu; na Mercês ele continua (aprova layouts do M4 Layout). Petrópolis não tem o botão. Reversível: a condição volta.
- **IFC** (`src/lib/projetos/ifc.ts`, `src/components/projetos/exportarIfc.ts`): IFC4 em STEP escrito à mão, sem biblioteca. As cenas agora dão nome aos grupos (`g.name = k`) e aos materiais (`m.name = k`); o tipo sai do material (vidro → IfcPlate CURTAIN_PANEL, caixilho → IfcMember MULLION, guarda → IfcRailing, pilar → IfcColumn) e da forma (fina e alta → IfcWall, rasa e larga → IfcSlab FLOOR/ROOF); rua/grama → IfcGeographicElement no IfcSite; máquinas do M4 Layout → IfcFurniture em caixa com o nome do aparelho (a malha pesaria centenas de MB); letreiros e faixas → proxy. Malha em IfcTriangulatedFaceSet, cor da tela (IfcSurfaceStyle), ficha «M4_Projeto» (camada, material).
- **Mercês:** manda os pavimentos pelas cotas (Subsolo −3,20, Térreo 0, Mezanino 5, Cobertura 10) e as salas (Academia no térreo, 1.082 m²; vestiários, fitness, recovery, DML, escritório, copa no mezanino). O grupo da frente/rampa/muros chama-se «lote» (peça do prédio, não do terreno). Sem pavimentos (família Vila Prudente), cada grupo dá o seu (l1 → 1º pavimento…).
- **Medido:** baixado pela tela em Chrome sem login (como convidado): Mercês.ifc 743 KB, 3.953 entidades; Vila Prudente com Térreo/1º/2º/Cobertura. IfcOpenShell 0.8.4 `validate`: **0 erro** nos dois. Suíte 136 / 2041 (era 135 / 2037: +1 arquivo, +4 testes).
- **DWG:** não feito — o DXF do mesmo menu abre no AutoCAD e salva como DWG; converter aqui no Mac (ODA File Converter) fica oferecido.
