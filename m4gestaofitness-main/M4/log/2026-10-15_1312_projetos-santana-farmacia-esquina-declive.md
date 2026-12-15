---
data: 2026-10-15 13:12 UTC
titulo: Santana em /projetos/santana — farmácia de 200 m² na esquina, 2 × 780 m², garagem em −3,80 no declive da Moreira de Barros; 69 vagas, 1.982 testes
estado: NÃO no main — ramo projetos-santana (a4f52a15), 1 commit à frente; no preview fixo
resumo: Santana (Moreira de Barros 2841 × Ramal dos Menezes): térreo ±0,00 = 749,30 no nível da esquina, farmácia 200 m² na quina cortada, recepção 80, andares 780, garagem −3,80 com 30 vagas; 69 vagas; outorga est. R$ 161.742
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — «monte um projeto em m4/projetos/ igual vila prudente com 200m2 de farmacia / 80 recepçao > terre / primeiro andar: 780m e segundo andar 780m2. deixe a farmacia na esquina», com a foto do Street View e o aviso de que a Moreira de Barros «é íngreme e sobe até a rua nivelada; rua Ramal dos Menezes». Mandou a consulta de zoneamento, o IPTU 2026 e a matrícula 128.112.
- **Decisões dele:** rota `/projetos/santana`. A porta da farmácia e o estacionamento ficaram «você que sabe». Pedi também a conferência do lado inclinado do trapézio: «Não sei, confira».
- **Terreno** — pela matrícula: 40 m de frente, 50 m «da frente aos fundos, de ambos os lados» e 26 m nos fundos, o que dá **1.650 m²** e fecha com o IPTU. O GeoSampa (`lote_cidadao`, lido por WFS) desenha o mesmo lote com o lado da Ramal em esquadro e o do vizinho inclinado, mas com **1.492 m²** e 46,4 m de fundo. ⚠️ **Contradição registrada, não resolvida:** o estudo usa a matrícula e só um levantamento planialtimétrico decide.
- ⭐ **Relevo medido** pelas curvas do GeoSampa (`curva_mestra` / `curva_intermediaria` 1:1.000, `ponto_cotado`) no sistema do lote:
  - a Moreira de Barros vai de 743,0 no começo da testada a 748,8 na esquina (5,8 m em 40 m, 14,5%);
  - a Ramal fica entre 749 e 750;
  - modelo: `terreno(x, y)` em `src/lib/projetos/santana.ts`, um plano por partes ajustado às curvas.
- **Térreo no nível da esquina (±0,00 = 749,30)** — é o único nível acessível sem degrau pelas duas calçadas e plano com a Ramal. Onde o chão cai (metade esquerda), em vez de aterro e arrimo de até 6 m, fica uma **garagem em −3,80** (745,50). A entrada dela é pela Moreira em x 13,5–18,5, onde a rua está em ~745,3: a rampa sai quase plana. São 30 vagas, fora da área computável.
- **Farmácia na esquina** com **quina cortada a 45° (3 m)** e a porta na quina, virada para o cruzamento. A **faixa zebrada de 1,50 m** vai da esquina até a porta (11,3 m, sobe 0,50 m, 4%), cumprindo a regra do recuo de pedestre. A frente fica 1,50 m depois do recuo de 5 m nas duas ruas (galerias de 1,50 m). A laje do 1º andar passa por cima da quina e serve de marquise. As 6 vagas da farmácia ficam no recuo da Ramal, de frente para a rua; ⚠️ manobra direto na rua depende de aval da CET.
- **Recepção** quadrada de 80 m², colada à farmácia na fachada da Moreira. Andares em trapézio de 4 lados, dentro dos recuos, com área de **780,01 m²** (fundo em y 38,98), vidro nas duas fachadas da esquina.
- **Números medidos** (`numeros()`):
  - área computável 1.840 m², CA 1,12, TO 0,47;
  - 69 vagas: 39 no térreo e 30 na garagem;
  - **outorga onerosa estimada em R$ 161.742**. O V da face 071.127 na planilha oficial `oodc-prot-v1.1.0.xlsm`, aba «v», é **R$ 1.898,11** na Moreira (codlog 142425) e R$ 1.637,39 na Ramal (168483). Fp nR 0,5 da MQU.
- ⚠️ **Pendências a validar:**
  - permeabilidade: 268 m² contra 330 exigidos (faltam ~62 m², com piso drenante);
  - balanço de ~4 m nos fundos da laje, depois da última linha de pilares;
  - recuo frontal de 5 m aplicado nas duas ruas do lote de esquina (conservador);
  - aval da CET para as vagas da farmácia.
- **Código:** `src/lib/projetos/santana.ts`, `src/components/projetos/santana/{cena.ts,SantanaTela.tsx}`, `src/routes/projetos.santana.tsx`, `routeTree.gen.ts` (+21 linhas, zero `tela-teste`). `exportar.ts` passou a aceitar `Pick<Cena, "foto" | "objeto">`, porque Santana tem camadas próprias (garagem `sub` e cota `cs`).
- **Testes:** **130 arquivos / 1.982 testes**, contra 129 / 1.966 da base (+1 arquivo, +16 testes). `tsc` limpo, `vite build` ok. Tela conferida em prints do Chrome headless por CDP: as quatro vistas, a cota da garagem e os carros.
- ⚠️ **Erro meu registrado** — os rótulos da planta saíram encavalados na primeira versão (matrícula, vizinho, recuo, entrada da garagem), e a linha do contorno do lote flutuava na altura do térreo por cima do talude. Só o print mostrou: `tsc` e testes passavam. Corrigido antes do commit.
- **Reversibilidade** — total: está só no ramo e no preview; não há banco nem `main`.
