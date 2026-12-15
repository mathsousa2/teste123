---
data: 2026-11-30 16:40 UTC
titulo: 121 produtos novos no Care (crossovers LF/Hammer + Matrix força e cardio), 104 com 3D conferido por render — 0139 escrita, NÃO aplicada
estado: NÃO no main — ramo care-matrix-lf-cabos (816316b2); 0139 NÃO aplicada
resumo: pedido de crossovers LF + bancos/acessórios/crossovers e todo o cardio Matrix; 3 pesquisas nos sites oficiais → lista aprovada; 121 itens (9 LF/Hammer, 85 Matrix força, 27 Matrix cardio), 121 fotos webp, 104 GLB do ECDESIGN (esteiras sem a malha ECDDesignOnly_01 = tapete Safety Zone, que inflava o comprimento para 4,2 m)
area: care
tipo: registro
---

- **Pedido** (Gustavo, 30/11): «no catalogo da life fitness nao vieram os cross overs, também quero que inclua os bancos e acessorios da matrix/cross overs» e «também quero toda parte de cardio da matrix». Lista apresentada e aprovada («ok»), depois «conseguiu o 3d de todos?» e «ok».
- **Fontes**: lifefitness.com (pt-br/en-us) e br.matrixfitness.com/ptb (+ us. onde o BR não tem a ficha), lidas por 3 subagentes; JSON em scratchpad. Fora: só-EUA (21 Matrix + ALB-PS, S-Drive Metrics), configuráveis sem medida (PWR Play, SYNRGY, XT-RIG), módulos fora de linha (SYNRGY90/180/360, Multi-Jungle), HDU-CCOR (= HDU-CCORDAP já no catálogo).
- **3D**: biblioteca ECDESIGN5 (Matrix reconvertida em 20/10 15:59, depois da correção das faces; LF/Hammer 20/10 16:52). Casamento por código (força) e por nome (cardio). 104 de 121. Sem 3D (17): HDU-DPR, GO-AB, MG-A78S, MG-A99, 10 Xult MAC-*, MG-MR47 x 2, MG-PLAT, MG-VRSPLAT — nunca o 3D de outro aparelho. UBC-M/P e Remo/RXP dividem o mesmo modelo (a biblioteca tem um só).
- **Conferência**: render Blender de cada GLB ao lado da foto oficial (7 folhas em ~/Downloads/M4-catalogo-matrix-lf-conferencia). Medida do 3D vs site: bancos olímpicos com barra e anilhas (~220 cm, conhecido); ⭐ **esteiras com 4,2 m** = malha `ECDDesignOnly_01` (tapete «Safety Zone», marcação de projeto do ECDESIGN) → removida com glTF-Transform + center; ficaram 227/220/214/201 cm = site. Só as 4 esteiras tinham essa malha (varridos os 104).
- **Migration 0139** (gerada por script a partir do manifesto): marca Matrix/cardio nova, 15 linhas novas em care_models, 121 produtos com id md5('cat3011:'||chave), nome PT + secundário EN, bateria → pino seletor + tem_guias, estações (8 torres limitadas a 6 pelo CHECK, com nota), grupos musculares. Validação estática: 0 erro nos CHECKs. Ensaio no banco NÃO feito (73 KB pelo conector duas vezes); aplicar com conferência de contagem logo depois.
- ⚠️ **Erros meus**: (1) escrevi «o 3D eu casei» antes de fazer o cruzamento — ele perguntou «conseguiu o 3d de todos?»; (2) somei 132/96/115 na lista; a ficha deu 121 itens (85 Matrix força, não 96) e 104 com 3D. Lição: número de lista vem da contagem da ficha, nunca de soma de cabeça.
- ⚠️ **Achado à parte, não mexido**: o OP-DAP (Axiom) usa `/care/modelos-3d/cm-dap.glb`, que é o 3D da CMDAP (Cable Motion/Signature) — produto diferente.
- **Reversibilidade**: arquivos novos; 0139 só insere (delete pelas chaves cat3011).
