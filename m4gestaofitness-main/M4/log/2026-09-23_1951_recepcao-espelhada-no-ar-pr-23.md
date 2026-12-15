---
data: 2026-09-23 19:51 UTC
titulo: Recepção espelhada no ar (PR #23)
estado: NO AR em a4d85c95
resumo: origin/main a4d85c95 contém d0cb71cc; produção serve cena-CcFMoYYB.js, idêntico byte a byte (shasum 49df040770d1f6ca) ao do vite build local do commit.
area: infra
tipo: registro
---

- Produção carrega cena-CcFMoYYB.js (referência lida em projetos.vilaprudente-Dx7o1pMC.js, no __vite__mapDeps e no import()). O shasum é o mesmo do arquivo gerado pelo vite build local de d0cb71cc: 49df040770d1f6ca nos dois.
- ⚠️ Erro meu, corrigido antes de fechar este registro: a primeira sonda apontou «cena-CsbVrNEH.js» e eu escrevi que batia com o build local. Não batia, e esse arquivo nem existe (a URL devolve o HTML do app). A sonda pegava o primeiro nome cena-*.js de uma lista ordenada, não a referência de import da rota. E comparar NOME de chunk entre builds não prova nada; quem prova é o shasum do conteúdo.
- Regra que fica: para conferir código servido, (1) ler a referência de import() dentro do chunk da ROTA e (2) comparar o shasum com o do build local do mesmo commit.
