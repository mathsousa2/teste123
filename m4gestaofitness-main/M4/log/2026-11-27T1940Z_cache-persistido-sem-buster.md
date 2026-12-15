---
data: 2026-11-27
titulo: Cache das consultas não vira a cada deploy (VITE_BUILD_ID inexistente)
estado: contornado só na concorrência; problema geral ABERTO
resumo: o PersistQueryClient guarda 24 h no IndexedDB com buster fixo «m4-build-1»; resposta velha sobrevive ao deploy
area: app
tipo: bug
---
- Sintoma (Gustavo, preview 16h33): Concorrência com resumo mas mapa e lista vazios — a resposta sem «pontos» veio do IndexedDB (aberta antes do deploy).
- Medido: produção devolve 45 pontos no endereço real (-23.59633, -46.57717). `persistBuster` lê `VITE_BUILD_ID`, que não existe em lugar nenhum → buster constante.
- Contorno: chave «v2» na consulta da concorrência (estudo-de-ponto 8072fa47; preview c5a366fc).
- ABERTO: qualquer mudança de formato de resposta tem o mesmo risco no app inteiro por até 24 h. Correção possível: definir VITE_BUILD_ID (ex.: VERCEL_GIT_COMMIT_SHA) no build. Não feito — decisão do Gustavo.
