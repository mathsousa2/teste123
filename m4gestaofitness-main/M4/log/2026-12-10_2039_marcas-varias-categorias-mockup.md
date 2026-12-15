---
data: 2026-12-10 20:39 UTC
titulo: Marca pode ter várias categorias (Gustavo) — mockup do cadastro de marcas, ficha principal da máquina e filial na unidade com QR em /gavioes/<unidade>/maquinas/<n>
estado: DECISÃO + MOCKUP (andaime fora do git, localhost /tela-teste-maquinas), NADA IMPLEMENTADO
resumo: categorias Máquina · Representante/importador · Banco · Sistema de academia · Agregador · Franqueadora; filial nasce ao «Publicar o Pátio»; campos da ficha principal não se editam na filial
area: care
tipo: registro
---

- **Gustavo, 10/12**: «pode ter varias categorias» (resposta à pergunta a do registro anterior).
- **Mockup** `src/routes/tela-teste-maquinas.tsx` (andaime, ignorado pelo git), três telas:
  - **Configurações › Marcas**: lista única com filtro por categoria; exemplos com números medidos (EvoGear 273 modelos + representa Rosen; Buckler 224 + importa Real Leader; Technogym 269; Matrix 266; Life Fitness 88; Gaviões franqueadora; Santander 3 contas; EVO; Wellhub; TotalPass).
  - **Configurações › Máquinas**: ficha principal do Puxador alto com Remada (Life Fitness OP-LR, musculação, bateria, 200×89×216, foto + 3D) e «Nas unidades: Rio das Pedras 0 filiais (eram 6, nº 30–35, cópia 0214)».
  - **Rio das Pedras › nº 30**: QR em `/gavioes/riodaspedras/maquinas/30`, campos «desta unidade» (número, posição, série, cor, foto real, situação) × «da ficha principal» (não editáveis); a filial nasce em Ferramentas › Pátio › «Publicar o Pátio»; tirar do Pátio = filial encerrada.
- ⚠️ **Propostas minhas no mockup, ainda não decididas por ele**: a categoria «Representante / importador»; o caminho `/maquinas/<n>` do QR; Marcas e Máquinas dentro de Configurações; «Publicar o Pátio» como o ato que cria as filiais.
- **Reversível**: nada no banco nem no ramo além deste registro.
