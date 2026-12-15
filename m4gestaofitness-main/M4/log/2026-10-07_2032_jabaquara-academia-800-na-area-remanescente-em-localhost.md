---
data: 2026-10-07 20:32 UTC
titulo: Jabaquara — academia sem farmácia (2 × 800 m² + recepção 80 m² quadrada) na área remanescente da Rua dos Marapés, em localhost
estado: NÃO no main nem no GitHub — ramo local projetos-jabaquara (f15d0cdd), aguardando a aprovação do Gustavo no localhost
resumo: projeto novo /projetos/jabaquara copiado do Mercês só academia; terreno tirado do PDF vetorial do levantamento (1.364 m² desenhados contra 1.414,53 do quadro); laje de 8 lados com 800 m² dentro dos recuos; 50 vagas
area: projetos
tipo: registro
---

- **Pedido do Gustavo (07/10)**: mapear um projeto na matrícula 77.810 (8º RI), nome «Jabaquara», «igual /vilaprudente/ porém sem farmácia», 800 m² por pavimento da academia (2 pavimentos), 1 recepção no térreo com 80 m² «em formato simétrico», na área remanescente do levantamento `SPC_SAOPAULO_RMARAPES_TOP_01_LEV_R0` (Projecto, jun/2023, para a Raia Drogasil); zoneamento pela consulta GeoSampa da R. Guian 13. Fazer em localhost; depois da aprovação, mandar para o M4 projetos.
- **Terreno — medição**: o PDF do levantamento é vetorial e sem texto (letras desenhadas como traço). Os caminhos foram lidos pelo pdf.js (`unpdf` do repo) com o nome da camada do CAD (OCG): «AREA REMANESCENTE» (laranja) traça a testada na Marapés e a divisa dos fundos; «AREA OFERTADA» (azul) a divisa da direita; o lado do córrego não tem traço laranja — veio da «ESCRITURA» (vermelha), em curva.
  - Escala: a malha de coordenadas tem 2.356 unidades = 20,00 m (1:200 confere); a ofertada desenhada dá 686,6 m² contra 687,26 do quadro.
  - A remanescente desenhada dá **1.364 m²** (= matrícula 2.058 − ofertada 687 ≈ 1.371). O quadro do levantamento diz **1.414,53 m²** «real». Os ~50 m² de diferença devem estar na divisa do córrego, que a planta não traça na camada da remanescente. **A conferir com o topógrafo** — a laje não depende disso (fica 3 m para dentro).
  - Testada 33,81 m na Marapés; divisa com a ofertada 30,61 m, abrindo 22,6° (o lote alarga para o fundo à direita); esquerda e fundos em curva no córrego.
- **Zoneamento (GeoSampa, SQL 091.334.0168-3, 04/04/2024)**: ZM; PA 4; OUC Água Espraiada (MEM subsetor Faria Lima – Água Espraiada – Chucri Zaidan); CA 0,30 / 1 / 2; TO 0,70; gabarito 28 m; recuo frontal 5 (i); laterais/fundos NA até 10 m, 3 m acima (j); permeabilidade 0,25; QA 0,48. Marapés = via estrutural N3; Guian = local.
- **Decisões minhas (a validar pelo Gustavo)**, todas reversíveis editando `src/lib/projetos/jabaquara.ts`:
  - Base: o Mercês só academia (que é a releitura da Vila Prudente sem farmácia, com a recepção «simétrica» = quadrada, como o Gustavo pediu no Mercês em 06/10). Recepção 8,94 × 8,94 m na fachada, à esquerda (x 2,50), vidro na frente, nos fundos e à direita.
  - Laje: 3 m das laterais e dos fundos e fachada 1,50 m depois das vagas da rua (y 6,50), como no Mercês. O máximo dentro dos recuos é 864 m²; o fundo foi cortado numa reta paralela à rua em y 30,75 para dar **800 m²**. Contorno de 8 lados (a curva do córrego vira três retas por dentro da linha dos 3 m). Fachada 31,03 m.
  - Entrada de carros de 5 m junto da divisa direita (do lado da ofertada, longe da ponte), como na Vila Prudente. Dois corredores paralelos à rua; **50 vagas** (11 na rua, 3 de idoso), nenhuma travada; só entra vaga que cabe inteira no lote.
  - Alturas iguais às do Mercês: térreo 5,50 (livre 5,00), andares 4,50, total 15,60 m.
  - Índices: TO 0,59 (800 m²); CA ≈ 1,23 (1.680 m² computáveis estimados) — **acima do básico 1: outorga onerosa sobre ~316 m²** (com 1.414,53 m² de terreno, ~266).
- **Riscos que deixei escritos na tela (Medidas)**: faixa não edificável / APP do córrego Jabaquara não aplicada; a Marapés é via estrutural — vaga com manobra direto na rua precisa de aval da CET; permeabilidade de 25% (341 m²) depende de piso drenante.
- **Código**: `src/lib/projetos/jabaquara.ts` (dados), `src/components/projetos/jabaquara/cena.ts` (cópia da cena do Mercês com laje poligonal: paredes, platibanda e telhado seguem o contorno; córrego como canal com água e margens; ofertada como volume neutro; Rua Guian), `JabaquaraTela.tsx` (cópia da tela do Mercês, sem versão), rota `src/routes/projetos.jabaquara.tsx` («Jabaquara - 3D», link público com convidado), teste `src/lib/projetos/__tests__/jabaquara.test.ts` (10).
- **Medido**: `tsc --noEmit` limpo; `bunx vitest run --root . --dir src` = 112 arquivos, 1.634 testes, todos passando (a suíte de main antes do ramo não foi medida nesta sessão — os 10 novos são deste arquivo); `grep -c tela-teste src/routeTree.gen.ts` = 0. Capturas em Chrome headless (swiftshader) das vistas três quartos, frontal, planta e aérea: o modelo abre e as cotas aparecem.
- **Localhost**: `bunx vite dev --port 5186` no worktree `.claude/worktrees/jabaquara` → `http://localhost:5186/projetos/jabaquara`.
- **Próximo passo**: com a aprovação, `git push -u origin projetos-jabaquara`, o Gustavo abre o PR e faz o merge (produção em `m4gestaofitness.com.br/projetos/jabaquara`).
