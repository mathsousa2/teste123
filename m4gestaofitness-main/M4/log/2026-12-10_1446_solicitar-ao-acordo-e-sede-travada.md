---
data: 2026-12-10 14:46 UTC
titulo: Item 5 no preview — «Solicitar ao M4 Acordo» (0204) com fila no Acordo; item 3 já estava pronto; item 4 (Sede no Acordo) parado por mexer em produção
estado: NÃO no main — ramo configuracoes-nova (b041481f); preview avançado; 0204 APLICADA no banco
resumo: 0204 m4_solicitacoes_acordo (RLS sem policy, um aberto por unidade+subcategoria, atender só com contrato da mesma unidade); RDP mostra a COF do Acordo, Aricanduva o botão; Sede no Acordo exige linha em units e vazaria para o Contas em produção
area: legal
tipo: registro
---

- **Item 3 (módulos por unidade) já estava no preview desde 10/12 de madrugada** (0a9597b6, 2bc40f72): medido hoje, `/gavioes/aricanduva/acordo` abre o Acordo em Aricanduva e `/gavioes/riodaspedras/contas` abre o Contas em RDP, os dois já com a aba Apontamentos. Falta só o endereço DENTRO do módulo (segue `/contas/...`); aninhar ~100 rotas fica como etapa própria.
- **Item 4 (Sede no Acordo) PARADO — decisão dele.** Medido: `legal_contratos.unit_id` é NOT NULL com FK para `units` (rdp/ari/tai); as 4 policies de `legal_contratos` e `legal_pode_conferir` são por `unit_id`; `units` tem FK de 17 tabelas e é lida por ~20 lugares (Contas, EVO — `evo.functions.ts:1138` itera `units` —, IA, candidaturas). Pôr a Sede em `units` apareceria NO AR na hora (banco é um só). Opções levadas a ele: (A) Sede em `units` com marca «não é academia» e filtros no Contas/EVO, linha inserida só na publicação; (B) `unit_id` opcional + policies novas pela unidade M4 (mexe no Acordo inteiro). Recomendo A.
- **Item 5 — «Solicitar ao M4 Acordo» (0204, aplicada)**: `m4_solicitacoes_acordo` (unidade, subcategoria FK `m4_acordo_subcategorias`, assunto, origem, estado aberta|atendida|cancelada, contrato_id; CHECK atendida ⇔ contrato). Índice único: um pedido aberto por unidade+subcategoria. RLS sem policy.
  - `m4_solicitacao_atender(_uid,_id,_contrato_id)`: só admin ou quem `legal_pode_conferir` na unidade; contrato tem de ser da MESMA `unidade_id`; avisa quem pediu (`finance_notifications`, alvo `solicitacao_acordo`).
  - Gatilho `m4_solicitacao_avisar`: aviso no sino do Acordo para cada diretor aprovado. ACL das duas: só postgres/service_role (medido).
  - Tela: fila «Pedidos ao M4 Acordo» no topo de Apontamentos do Acordo (escolher contrato da unidade, mesma subcategoria primeiro, ou «Guardar contrato novo»); número da aba soma os pedidos abertos. Configurações › Unidade › Franquia ganhou «Contrato no M4 Acordo»: RDP mostra «Guardado no Acordo: COF Gavioes Rio das Pedras»; Aricanduva mostra «Solicitar ao M4 Acordo» (medido no preview; **não cliquei** — criaria pedido real).
  - O formulário «Registrar o contrato» FICOU: ele é o «acordado», uma das fontes dos apontamentos. (A proposta antiga de tirar o formulário é anterior à decisão «tudo vira dado»; registrado para ele confirmar.)
- Suíte 2.536 (sem teste novo: a lógica está no banco); tsc limpo; build ok; routeTree sem tela-teste (dev parado antes).
- Reversibilidade: aditivo; nada publicado.
