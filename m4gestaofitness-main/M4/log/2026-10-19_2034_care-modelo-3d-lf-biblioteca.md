---
data: 2026-10-19
titulo: Biblioteca de layout da Life Fitness inteira baixada e cruzada; 3D oficial para mais 48 produtos do Care
estado: NO RAMO care-lf-biblioteca (sobre care-hs-select) — migrations 0077 e 0078 ESCRITAS, NÃO APLICADAS; aguarda «pode publicar»
resumo: 85 pacotes da biblioteca (Widen) baixados com o formulário preenchido pelo Gustavo; cruzados com os 191 códigos LF/Hammer do Care (155 com 3D); 48 produtos sem 3D ganham GLB com cor linear e textura (skp2glb v2 e FBX pelo Blender com a cor convertida)
area: care
tipo: registro
---

- **Pedido:** o Eder (representante LF) mandou go.lifefitness.com/biblioteca-de-layout; «preencher com minhas informações e baixar todos», depois «extrair e cruzar tudo cuidadosamente» e «converter e aplicar — cuidado com cor e textura, que na Movement você esqueceu».
- **Download:** a extensão do Chrome não estava conectada. Pelo REA vi o fluxo da Widen (e-mail, uso «Other — Projeto de layout de academia», EULA e consentimento; o mesmo e-mail medeirosmoreiragustavo@gmail.com que ele autorizou). Depois rodei o mesmo formulário com Playwright e o Chrome do Mac. Foram 85 de 91 links (13 GB) para `~/Downloads/LifeFitness-biblioteca/zips/`. Faltam 2 Insignia (a página não tem botão de baixar) e 4 links com 404 (Elevation CAD, Activate, Optima, Fit 3).
- **Cruzamento:** inventário de 7.392 modelos com marca de 2D/3D (os pacotes «CAD_»/«2D» são planta). 191 códigos: 155 com 3D, 31 só 2D (28 Insignia SS-*, FW-DB, O-BWS, LBR-DF) e 5 sem nada (HDU-HRACK/2/3, HDU-PDS, HDU-PTS). Os .skp sem código foram casados pelo nome dentro do par SketchUp×3D da mesma linha. Saída: `~/Downloads/LifeFitness-biblioteca/indice-por-codigo.csv`.
- **Cor e textura (a lição da Movement):** .skp pelo skp2glb v2, com cor sRGB→linear e textura. ⚠️ **O FBX do 3ds Max também guarda a cor em sRGB** (Frame_Platinum 0,757 = 193/255), e o importador do Blender a grava como linear. A MTS teria saído clara demais, repetindo o erro do v1. Medido pelo preto da mesma linha no .skp, ~0,016 = lin(0,133). O `fbx2glb.py` passou a converter e a dar brilho pelo nome. Todos os 46 GLB têm material com cor; 40 têm textura (logos, placas e piso de madeira da ISP).
- **Erros dos arquivos da LF pegos na conferência:**
  - O `LBR-OT.skp` contém o Utility Bench (as medidas 73×90×90 batiam com as do LBR-UT). O Weight Tree veio do FBX.
  - O `LBR-UT.skp` e os ELT-HR/PR-8 .skp estão vazios para o SDK. Os FBX ELT-HR/PR-8 vêm só com os postes; usei a configuração Standard.
  - ELT-HR/PR-STRD e HDU-CCOR 42/72 traziam planos soltos de cena (até 8×5 m). Foram removidos por uma regra de área (só esses 4 casaram).
- **Conferência:** render de todos (folha de contato), foto do cadastro × render nos 16 com foto local (as formas batem; a cor da foto é opção de acabamento, o 3D traz o padrão preto/cinza) e medidas: 35 de 48 a menos de 15 cm. Os que diferem contam a barra (LBR-O*), o suporte de anilhas (ELT) ou as alças (MTS). O cadastro do HDU-CCORDAP-72S repete os 155 cm do 42.
- **Equivalências (código LF ≠ Care), para o Gustavo conferir:** LUTA=MTSLE; LBR-UB=LBR-UT; ELT-ADJN = HS Multi-Adj sem Dock N Lock; HDU-ADJ e HDU-MAB = com DNL; HDU-CCORDAP-42/42S = Cable CORE 42 e 72S = 72; ELT-HR/PR = Standard; ISP = 4×8.
- **Reversível:** a 0078 traz no cabeçalho o `update … set model_3d_url = null` pelos 48 ids. Ela só preenche onde está vazio.
- **Ordem para publicar:** `main` primeiro (os GLB), depois aplicar a 0077 e a 0078, senão o Care aponta para arquivo que ainda não existe em produção.
