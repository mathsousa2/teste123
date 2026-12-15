---
data: 2026-12-11 04:25 UTC
titulo: Áreas — andares recolhidos e busca que limpa ao acrescentar (fluxo mais rápido)
estado: NO PREVIEW (ramo f3e28238, preview 90e6a57f); NÃO no main; sem migração
resumo: tipo que não repete entra ao escolher na lista e a busca volta vazia com o cursor; andares começam recolhidos com a lista das áreas na linha
area: care
tipo: registro
---

- **Gustavo, 11/12**: «depois que eu acrescento a área fica escrito ainda e tenho que apagar, atrapalha a agilidade do fluxo»; «deixe térreo assim como subsolo minimizado ao abrir a página e ao clicar ele expande».
- **Causa**: BuscaTipo guardava o texto no próprio estado; o pai limpava só o tipo escolhido. Correção: remonta a busca (key por rodada) depois de gravar, com autoFocus.
- **Decisão minha (dizer a ele)**: tipo que não repete entra DIRETO ao escolher na lista (sem apertar Acrescentar); sala/depósito seguem com nome opcional + Acrescentar. Errou? Excluir existe.
- **Recolhido**: linha do andar mostra «N áreas: …» com os nomes; abre sozinho só o andar único vazio (onde aparece a sugestão do padrão). Conferido no preview em Aricanduva (térreo recolhido, «2 áreas: Entrada / Recepção, Musculação» — dados dele mudaram desde a 0224).
- **Medido**: tsc ok; vitest 183 arquivos / 2.565; build ok. ⚠️ rodei prettier no AreasUnidade.tsx — diff grande de formatação (349+/120−) só nesse arquivo.
- **Reversível**: só código de tela.
