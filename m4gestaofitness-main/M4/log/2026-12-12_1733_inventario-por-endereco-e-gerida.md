---
data: 2026-12-12 17:33 UTC
titulo: Inventário pelo endereço no preview (5ceaa338); Empresas sem «grupo» (0244) e com «Gerida pela M4» (0245)
estado: NÃO no main — ramo configuracoes-nova, no preview; 0244 e 0245 APLICADAS no banco
resumo: /<rede>/<unidade>/inventario/<árvore>/<nº> lê care_categorias e lerInventario (só admin, só leitura); categoria grupo desativada, «Gerida pela M4» marca RDP/Aricanduva/Taipas
area: care
tipo: registro
---

- **Gustavo, 12/12**: «nao quero "empresa do grupo" m4 na teoria é uma empresa que faz s gestao de outras empresas e nao faz parte desse grupo». 0244 desativa a categoria `grupo` e as 5 marcações (ativo=false, nada apagado; reverter = ativo true).
- **Nome da categoria nova**: propus 6 opções; recomendei «Gerida pela M4» (clareza; «cliente» no M4 é o aluno). Ele: «pode aplicar, lepada e rosa de ouro ficam de fora». 0245 marca as 3 entidades ligadas a m4_unidades.
- **Inventário pelo endereço** (mockup aprovado «Ok pode colocar no preview»): rota `$rede.$unidade_.inventario.$.tsx`, componente `src/components/inventario/InventarioPorEndereco.tsx`; helpers `lerEnderecoDoInventario`, `caminhoDoEndereco`, `filhasDa`, `dentroDa` com 3 testes. Suíte 186 arquivos / 2.606 testes (era 2.603, +3). Conferido no preview: Máquinas 105, peça nº 7 com área «Musculação · Térreo».
- ⚠️ **Erro meu**: no mockup e no 1º rascunho do PDF eu disse que as 180 peças de RDP não tinham área — li `m4_unidade_areas.nome` nulo (área nomeada pelo tipo). Medido: 125 de 180 têm área. Doc corrigido antes de exportar o PDF final.
- **Pendentes**: QR impresso; visão do professor (só nome + chamado, proposta); gerente por unidade (permissões unificadas, pausadas); invent. da M4 sem endereço; espaços do vestiário seguem só no mockup tela-teste-espacos (nada construído).
- **PDF**: ~/Downloads/Árvore do inventário M4.pdf (doc claude.ai P6mQ6saYXbQuYqVyDrmuJT).
