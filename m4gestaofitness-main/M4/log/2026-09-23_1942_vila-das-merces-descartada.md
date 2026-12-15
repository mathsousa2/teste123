---
data: 2026-09-23 19:42 UTC
titulo: Vila das Mercês descartada — o ramo projetos-vdm foi apagado sem entrar no main
estado: descartado; nunca esteve no main
resumo: O Gustavo decidiu que o projeto VDM não deu certo. O ramo projetos-vdm (17915127) foi apagado no GitHub e no clone, e as prévias foram apagadas; produção não foi tocada.
area: infra
tipo: registro
---

- Decisão do Gustavo: «esse projeto não deu certo, pode excluí-lo».
- Medido antes de apagar: 17915127 não é ancestral de origin/main (f7feae5f). Nada no ar, nada a reverter.
- Apagados: o ramo remoto e o local projetos-vdm, e ~/Downloads/vdm-previa/.
- Foi junto a tela genérica (ProjetoTela, cenaProjeto.ts, projeto3d.ts), que só existia nesse ramo. A VP segue como estava no main. Se um próximo projeto vier, o commit 17915127 ainda pode ser recuperado pelo sha enquanto o GitHub o guardar, e o registro anterior descreve o desenho.
- NÃO apagado: o artifact claude.ai/artifact/3H8maektqgR7Q2Zbo1DWey, que é do Gustavo e fica fora do repositório.
- Reversibilidade: parcial. O sha 17915127 continua acessível por um tempo; depois disso, só refazendo.
