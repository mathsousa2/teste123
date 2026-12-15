---
data: 2026-12-10 16:58 UTC
titulo: Imóvel vira dado da unidade (0207) — cadastrado na página da unidade, escolhido pelo Contas em locação e IPTU; 3 imóveis ligados aos 4 extras e 4 contratos que já existiam
estado: NÃO no main — ramo configuracoes-nova (4d06e17d); preview avançado; 0207 APLICADA
resumo: m4_unidade_imoveis + extras.imovel_id + legal_contratos.imovel_id; RDP ACADEMIA/ESTACIONAMENTO e ARI ACADEMIA ligados pelo rótulo; aba «Imóveis» na ficha da unidade; Contas escolhe o imóvel; renomear propaga ao rótulo
area: finance
tipo: registro
---

- **Pedido do Gustavo (10/12)**: «variável no banco de dados da academia -> Imóvel / Imóveis»; confirmado: «Exato, assim o imóvel é cadastado da pagina da unidade e já reflete no contas».
- **Medido antes**: o imóvel só existia como rótulo — `extras.label` (RDP: ACADEMIA locação R$ 38.000 + IPTU 2026; ESTACIONAMENTO locação + IPTU 2026) e `legal_contratos.tipo` (RDP locação academia/estacionamento + IPTU academia; ARI IPTU sem extra). Taipas: nada → nenhum imóvel criado (sem fonte, não se inventa).
- **0207** (aditiva, aplicada e conferida): tabela `m4_unidade_imoveis` (nome, uso, mesmo endereço da unidade ou endereço próprio, área, SQL do IPTU, proprietário, situação ativo/encerrado; RLS sem policy, só o servidor). Colunas `extras.imovel_id` e `legal_contratos.imovel_id` (nulas). Ligação medida: RDP ACADEMIA = locação+IPTU no Contas e locação+IPTU no Acordo; RDP ESTACIONAMENTO = locação+IPTU no Contas, locação no Acordo; ARI ACADEMIA = IPTU no Acordo. O gatilho `extras_set_updated_at` mudou o `updated_at` das 4 linhas ligadas (efeito colateral conhecido); o de `legal_contratos` não dispara (só unit_id/perfil/subcategoria).
- **Tela**: aba «Imóveis» na ficha da unidade (`ImoveisUnidade.tsx`): lista com o que está ligado no Contas e no Acordo e selo do que falta (área, SQL, proprietário, endereço se diferente); Adicionar/Editar; «Encerrado» em vez de apagar. Medido no preview: RDP mostra os 2.
- **Contas**: locação («Imóvel» no lugar de «Descrição») e IPTU («Imóvel» no lugar de «Identificação») escolhem da lista (`EscolhaImovel.tsx`, `imoveisParaContas` com `can_access_unit`). Sem imóvel na unidade → texto livre + caminho para cadastrar; lista que falha → texto livre com aviso («não sei» ≠ «não tem»). `saveExtra` recusa imóvel de outra unidade. Renomear o imóvel atualiza `label` (e `meta.identificacao` do IPTU) dos extras ligados. Medido no preview: o formulário de Nova locação lista ACADEMIA e ESTACIONAMENTO (fechado sem salvar).
- **Checagens**: tsc limpo; suíte 179 arquivos / 2.538 testes (era 2.536, +2 de `imoveis.test.ts`); build OK com andaimes fora; routeTree 0 tela-teste; porteira 0 bloqueio.
- ⚠️ **Pendente**: valor do aluguel na ficha do imóvel (decidi NÃO mostrar número — o `monthly_value` convive com `meta.steps` e eu mostraria valor talvez errado); Acordo ainda não escolhe imóvel ao guardar contrato (liga só os que já existiam); dados dos imóveis (área, SQL, proprietário) vazios — sem fonte.
- **Reversibilidade**: aditiva; colunas nulas; tirar exige só parar de ler — nada se perdeu.
