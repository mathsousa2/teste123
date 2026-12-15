# Inventário na fonte — banco do M4 no Lovable Cloud

- **Projeto Lovable**: `1c2e762b-63f1-4805-8381-182789c1c1cb`
- **Banco**: `postgres` — PostgreSQL 17.6 (aarch64-unknown-linux-gnu, gcc 15.2.0, 64-bit)
- **Medido em**: 2026-09-05 (UTC)
- **Método**: somente `SELECT` via `mcp__Lovable__query_database`. Nenhuma escrita, nenhuma migration, nenhum segredo decifrado.
- **Erros de permissão**: **nenhum**. Todas as 30 consultas rodaram. `cron.job`, `vault.secrets`, `auth.users`, `auth.identities`, `storage.objects` e `pg_roles` foram todos legíveis.

---

## 1. Tabelas do schema `public` — 82 tabelas

`pg_stat_user_tables` e `pg_class` concordam: **82 tabelas** (`relkind='r'`).

### 1.1 Retrato completo (`n_live_tup`), em ordem alfabética

| # | Tabela | Linhas |
|---:|---|---:|
| 1 | `_backup_extras_rdp_20260810` | 56 |
| 2 | `amortizacao_metas` | 0 |
| 3 | `app_flags` | 1 |
| 4 | `banco_conciliacoes` | 0 |
| 5 | `banco_conexoes` | 3 |
| 6 | `banco_contas` | 3 |
| 7 | `banco_sync_execucoes` | 113 |
| 8 | `banco_sync_pedidos` | 42 |
| 9 | `banco_transacoes` | 11.921 |
| 10 | `care_access_requests` | 12 |
| 11 | `care_brands` | 19 |
| 12 | `care_device_sync` | 27 |
| 13 | `care_floorplans` | 2 |
| 14 | `care_invites` | 24 |
| 15 | `care_load_maintenance` | 2 |
| 16 | `care_machine_changes` | 0 |
| 17 | `care_machines` | 180 |
| 18 | `care_maintenance_events` | 0 |
| 19 | `care_maintenance_return_comments` | 0 |
| 20 | `care_maintenance_returns` | 0 |
| 21 | `care_maintenance_rule_changes` | 0 |
| 22 | `care_maintenance_rule_proposals` | 0 |
| 23 | `care_maintenance_rules` | 4 |
| 24 | `care_models` | 87 |
| 25 | `care_muscle_groups` | 16 |
| 26 | `care_notifications` | 2 |
| 27 | `care_occurrence_audit` | 0 |
| 28 | `care_occurrences` | 4 |
| 29 | `care_phone_verifications` | 0 |
| 30 | `care_product_muscle_groups` | 1.190 |
| 31 | `care_products` | 1.252 |
| 32 | `care_selection_systems` | 2 |
| 33 | `care_supply_requests` | 0 |
| 34 | `care_tecnico_agenda` | 0 |
| 35 | `care_tecnico_agenda_dia` | 0 |
| 36 | `care_unit_seq` | 2 |
| 37 | `care_units` | 3 |
| 38 | `care_user_roles` | 8 |
| 39 | `care_wa_debug` | 3 |
| 40 | `care_wa_sent` | 4 |
| 41 | `congelamento_contratos` | 0 |
| 42 | `custom_rows` | 2 |
| 43 | `divida_congelada` | 0 |
| 44 | `entidades_juridicas` | 3 |
| 45 | `evo_checkin_dump` | **51.992** |
| 46 | `evo_credentials` | 3 |
| 47 | `evo_deposit_dump` | **37.301** |
| 48 | `evo_plano_dump` | 21 |
| 49 | `evo_sales_dump` | 3.182 |
| 50 | `evo_venda_dump` | 1.736 |
| 51 | `evo_venda_item_dump` | 1.855 |
| 52 | `extras` | 59 |
| 53 | `finance_emails` | 17 |
| 54 | `finance_ia_perguntas` | 42 |
| 55 | `finance_ia_sinonimos` | 0 |
| 56 | `financiamento_amortizacoes` | 0 |
| 57 | `financiamento_parcelas` | 420 |
| 58 | `financiamento_planos` | 0 |
| 59 | `financiamentos` | 8 |
| 60 | `lease_adjustments` | 0 |
| 61 | `legal_campos` | 38 |
| 62 | `legal_contratos` | 4 |
| 63 | `legal_correcoes` | 7 |
| 64 | `legal_devolucoes` | 0 |
| 65 | `legal_documentos` | 5 |
| 66 | `legal_faixas` | 7 |
| 67 | `legal_gabaritos` | 19 |
| 68 | `legal_ia_uso` | 8 |
| 69 | `legal_invites` | 1 |
| 70 | `legal_paginas` | 33 |
| 71 | `legal_perfis` | 2 |
| 72 | `legal_user_roles` | 4 |
| 73 | `monthly_entries` | 66 |
| 74 | `profiles` | 16 |
| 75 | `proj_equipamentos` | 0 |
| 76 | `proj_projetos` | 6 |
| 77 | `rescisao_itens` | 0 |
| 78 | `resultado_congelado` | 9 |
| 79 | `row_order` | 8 |
| 80 | `units` | 3 |
| 81 | `user_roles` | 7 |
| 82 | `user_units` | 15 |

**Total de linhas: 111.881** (medido com `sum(n_live_tup)`, não somado à mão).

**22 das 82 tabelas estão vazias** (0 linhas); 60 têm dados. As 2 maiores (`evo_checkin_dump` + `evo_deposit_dump`) concentram **89.293 linhas, 80% do banco inteiro**.

### 1.2 Confirmação com `count(*)` — as 12 maiores

`n_live_tup` bateu **exatamente** com `count(*)` nas 12. Nenhuma divergência de estatística.

| Tabela | `n_live_tup` | `count(*)` | Confere | Tamanho em disco |
|---|---:|---:|:---:|---:|
| `evo_checkin_dump` | 51.992 | **51.992** | ✔ | 40 MB |
| `evo_deposit_dump` | 37.301 | **37.301** | ✔ | 63 MB |
| `banco_transacoes` | 11.921 | **11.921** | ✔ | 6.800 kB |
| `evo_sales_dump` | 3.182 | **3.182** | ✔ | 816 kB |
| `evo_venda_item_dump` | 1.855 | **1.855** | ✔ | 2.312 kB |
| `evo_venda_dump` | 1.736 | **1.736** | ✔ | 4.080 kB |
| `care_products` | 1.252 | **1.252** | ✔ | 904 kB |
| `care_product_muscle_groups` | 1.190 | **1.190** | ✔ | 232 kB |
| `financiamento_parcelas` | 420 | **420** | ✔ | 232 kB |
| `care_machines` | 180 | **180** | ✔ | 216 kB |
| `banco_sync_execucoes` | 113 | **113** | ✔ | — |
| `care_models` | 87 | **87** | ✔ | — |

Extras conferidas: `monthly_entries` = 66, `extras` = 59, `_backup_extras_rdp_20260810` = 56.

> ⚠️ `evo_deposit_dump` (63 MB) + `evo_checkin_dump` (40 MB) = **103 MB dos 138 MB do banco**. São dois dumps brutos do EVO; decidir se atravessam ou se são regerados na origem.
>
> ⚠️ `_backup_extras_rdp_20260810` é uma tabela de backup de 56 linhas, **sem chave primária** (única do schema sem PK) e **sem policy nenhuma**. Candidata a não atravessar.

---

## 2. RLS e policies

| Métrica | Número |
|---|---:|
| Tabelas em `public` | **82** |
| Tabelas com `rowsecurity = true` | **82** |
| Tabelas sem RLS | **0** |
| Tabelas com `FORCE ROW LEVEL SECURITY` | **0** |
| Total de policies em `pg_policies` (schema `public`) | **159** |
| Tabelas que têm ao menos 1 policy | **78** |
| ⚠️ Tabelas com RLS ligado e **zero policies** | **4** |

### ⚠️ 2.1 As 4 tabelas trancadas (RLS on, nenhuma policy)

Só `service_role` / `postgres` (que têm `BYPASSRLS`) enxergam. Para `anon` e `authenticated` são invisíveis.

| Tabela | Linhas |
|---|---:|
| `_backup_extras_rdp_20260810` | 56 |
| `care_phone_verifications` | 0 |
| `care_wa_debug` | 3 |
| `care_wa_sent` | 4 |

### 2.2 As 159 policies

| Tabela | Policy | Roles | Cmd |
|---|---|---|---|
| `amortizacao_metas` | amortizacao_metas read | authenticated | SELECT |
| `amortizacao_metas` | amortizacao_metas write | authenticated | ALL |
| `app_flags` | app_flags escrita admin | authenticated | INSERT |
| `app_flags` | app_flags leitura autenticada | authenticated | SELECT |
| `app_flags` | app_flags update admin | authenticated | UPDATE |
| `banco_conciliacoes` | banco_conciliacoes_admin_le | authenticated | SELECT |
| `banco_conexoes` | banco_conexoes_admin_atualiza_validade | authenticated | UPDATE |
| `banco_conexoes` | banco_conexoes_admin_le | authenticated | SELECT |
| `banco_contas` | banco_contas_admin_le | authenticated | SELECT |
| `banco_sync_execucoes` | banco_sync_execucoes_admin_le | authenticated | SELECT |
| `banco_sync_pedidos` | banco_sync_pedidos_admin_le | authenticated | SELECT |
| `banco_transacoes` | banco_transacoes_admin_le | authenticated | SELECT |
| `care_access_requests` | Anyone can create access request | **anon**, authenticated | INSERT |
| `care_access_requests` | Care managers can update requests | authenticated | UPDATE |
| `care_access_requests` | Care managers can view requests | authenticated | SELECT |
| `care_brands` | care_brands_read | authenticated | SELECT |
| `care_brands` | care_brands_write | authenticated | ALL |
| `care_device_sync` | cds_gestao_read | authenticated | SELECT |
| `care_device_sync` | cds_self_write | authenticated | ALL |
| `care_floorplans` | care_floorplans_read | authenticated | SELECT |
| `care_floorplans` | care_floorplans_write | authenticated | ALL |
| `care_invites` | inv_insert | authenticated | INSERT |
| `care_invites` | inv_read | authenticated | SELECT |
| `care_invites` | inv_update_admin | authenticated | UPDATE |
| `care_load_maintenance` | care_load_maintenance_read | authenticated | SELECT |
| `care_load_maintenance` | care_load_maintenance_write | authenticated | ALL |
| `care_machine_changes` | cmc_insert | authenticated | INSERT |
| `care_machine_changes` | cmc_read | authenticated | SELECT |
| `care_machine_changes` | cmc_update | authenticated | UPDATE |
| `care_machines` | care_machines_read | authenticated | SELECT |
| `care_machines` | care_machines_write | authenticated | ALL |
| `care_maintenance_events` | care_maintenance_events_insert | authenticated | INSERT |
| `care_maintenance_events` | care_maintenance_events_read | authenticated | SELECT |
| `care_maintenance_return_comments` | care_retc_insert | authenticated | INSERT |
| `care_maintenance_return_comments` | care_retc_read | authenticated | SELECT |
| `care_maintenance_returns` | care_ret_cancel | authenticated | UPDATE |
| `care_maintenance_returns` | care_ret_insert | authenticated | INSERT |
| `care_maintenance_returns` | care_ret_read | authenticated | SELECT |
| `care_maintenance_rule_changes` | care_mrc_read | authenticated | SELECT |
| `care_maintenance_rule_proposals` | care_mrp_read | authenticated | SELECT |
| `care_maintenance_rules` | care_maintenance_rules_read | authenticated | SELECT |
| `care_maintenance_rules` | care_maintenance_rules_write | authenticated | ALL |
| `care_models` | care_models_read | authenticated | SELECT |
| `care_models` | care_models_write | authenticated | ALL |
| `care_muscle_groups` | care_muscle_groups_read | authenticated | SELECT |
| `care_muscle_groups` | care_muscle_groups_write | authenticated | ALL |
| `care_notifications` | cn_insert | authenticated | INSERT |
| `care_notifications` | cn_read | authenticated | SELECT |
| `care_notifications` | cn_update | authenticated | UPDATE |
| `care_occurrence_audit` | coa_insert | authenticated | INSERT |
| `care_occurrence_audit` | coa_read | authenticated | SELECT |
| `care_occurrences` | care_occ_delete | authenticated | DELETE |
| `care_occurrences` | care_occ_insert | authenticated | INSERT |
| `care_occurrences` | care_occ_read | authenticated | SELECT |
| `care_occurrences` | care_occ_update | authenticated | UPDATE |
| `care_product_muscle_groups` | care_product_muscle_groups_read | authenticated | SELECT |
| `care_product_muscle_groups` | care_product_muscle_groups_write | authenticated | ALL |
| `care_products` | care_products_read | authenticated | SELECT |
| `care_products` | care_products_write | authenticated | ALL |
| `care_selection_systems` | care_selection_systems_read | authenticated | SELECT |
| `care_selection_systems` | care_selection_systems_write | authenticated | ALL |
| `care_supply_requests` | csr_delete | authenticated | DELETE |
| `care_supply_requests` | csr_insert | authenticated | INSERT |
| `care_supply_requests` | csr_read | authenticated | SELECT |
| `care_supply_requests` | csr_update | authenticated | UPDATE |
| `care_tecnico_agenda` | care_tecnico_agenda_read | authenticated | SELECT |
| `care_tecnico_agenda_dia` | care_tecnico_agenda_dia_delete | authenticated | DELETE |
| `care_tecnico_agenda_dia` | care_tecnico_agenda_dia_insert | authenticated | INSERT |
| `care_tecnico_agenda_dia` | care_tecnico_agenda_dia_select | authenticated | SELECT |
| `care_tecnico_agenda_dia` | care_tecnico_agenda_dia_update | authenticated | UPDATE |
| `care_unit_seq` | care_unit_seq_read | authenticated | SELECT |
| `care_unit_seq` | care_unit_seq_write | authenticated | ALL |
| `care_units` | care_units_read | authenticated | SELECT |
| `care_units` | care_units_write | authenticated | ALL |
| `care_user_roles` | cur_admin_write | authenticated | ALL |
| `care_user_roles` | cur_self_read | authenticated | SELECT |
| `congelamento_contratos` | congelamento_contratos_admin | authenticated | ALL |
| `congelamento_contratos` | congelamento_contratos_select | authenticated | SELECT |
| `custom_rows` | custom_rows_read | authenticated | SELECT |
| `custom_rows` | custom_rows_write | authenticated | ALL |
| `divida_congelada` | divida_congelada_admin | authenticated | ALL |
| `divida_congelada` | divida_congelada_select | authenticated | SELECT |
| `entidades_juridicas` | entidades_juridicas_admin_le | authenticated | SELECT |
| ⚠️ `evo_checkin_dump` | admin manages evo_checkin_dump | **public** | ALL |
| `evo_credentials` | evo_cred admin read | authenticated | SELECT |
| `evo_credentials` | evo_cred admin write | authenticated | ALL |
| `evo_deposit_dump` | evo_dump admin | authenticated | ALL |
| `evo_plano_dump` | evo_plano_dump admin | authenticated | ALL |
| `evo_sales_dump` | evo_sales_dump admin | authenticated | ALL |
| `evo_venda_dump` | evo_venda_dump admin | authenticated | ALL |
| `evo_venda_item_dump` | evo_venda_item_dump admin | authenticated | ALL |
| `extras` | extras_read | authenticated | SELECT |
| `extras` | extras_write | authenticated | ALL |
| `finance_emails` | finance_emails_select_admin | authenticated | SELECT |
| `finance_ia_perguntas` | own questions insert | authenticated | INSERT |
| `finance_ia_perguntas` | own questions select | authenticated | SELECT |
| `finance_ia_sinonimos` | sinonimos_admin_write | authenticated | ALL |
| `finance_ia_sinonimos` | sinonimos_select_aprovados | authenticated | SELECT |
| `financiamento_amortizacoes` | financiamento_amortizacoes_read | authenticated | SELECT |
| `financiamento_amortizacoes` | financiamento_amortizacoes_write | authenticated | ALL |
| `financiamento_parcelas` | financiamento_parcelas_read | authenticated | SELECT |
| `financiamento_parcelas` | financiamento_parcelas_write | authenticated | ALL |
| `financiamento_planos` | financiamento_planos read | authenticated | SELECT |
| `financiamento_planos` | financiamento_planos write | authenticated | ALL |
| `financiamentos` | financiamentos_read | authenticated | SELECT |
| `financiamentos` | financiamentos_write | authenticated | ALL |
| `lease_adjustments` | lease_adj_read | authenticated | SELECT |
| `lease_adjustments` | lease_adj_write | authenticated | ALL |
| `legal_campos` | legal_campos_ler | authenticated | SELECT |
| `legal_contratos` | legal_contratos_apagar | authenticated | DELETE |
| `legal_contratos` | legal_contratos_criar | authenticated | INSERT |
| `legal_contratos` | legal_contratos_editar | authenticated | UPDATE |
| `legal_contratos` | legal_contratos_ler | authenticated | SELECT |
| `legal_correcoes` | legal_correcoes_desfazer | authenticated | UPDATE |
| `legal_correcoes` | legal_correcoes_lancar | authenticated | INSERT |
| `legal_correcoes` | legal_correcoes_ler | authenticated | SELECT |
| `legal_devolucoes` | legal_devolucoes_devolver | authenticated | INSERT |
| `legal_devolucoes` | legal_devolucoes_ler | authenticated | SELECT |
| `legal_documentos` | legal_documentos_apagar | authenticated | DELETE |
| `legal_documentos` | legal_documentos_criar | authenticated | INSERT |
| `legal_documentos` | legal_documentos_editar | authenticated | UPDATE |
| `legal_documentos` | legal_documentos_ler | authenticated | SELECT |
| `legal_faixas` | legal_faixas_ler | authenticated | SELECT |
| `legal_gabaritos` | legal_gabaritos_ler | authenticated | SELECT |
| `legal_ia_uso` | legal_ia_uso_ler | authenticated | SELECT |
| `legal_invites` | legal_invites_convidar | authenticated | INSERT |
| `legal_invites` | legal_invites_ler | authenticated | SELECT |
| `legal_paginas` | legal_paginas_ler | authenticated | SELECT |
| `legal_perfis` | legal_perfis_ler | authenticated | SELECT |
| `legal_user_roles` | legal_user_roles_direcao | authenticated | ALL |
| `legal_user_roles` | legal_user_roles_ler_o_proprio | authenticated | SELECT |
| `monthly_entries` | entries_read | authenticated | SELECT |
| `monthly_entries` | entries_write | authenticated | ALL |
| `profiles` | profile_self_read | authenticated | SELECT |
| `profiles` | profile_self_update | authenticated | UPDATE |
| `proj_equipamentos` | proj_equipamentos_delete_own | authenticated | DELETE |
| `proj_equipamentos` | proj_equipamentos_insert_own | authenticated | INSERT |
| `proj_equipamentos` | proj_equipamentos_select_own | authenticated | SELECT |
| `proj_equipamentos` | proj_equipamentos_update_own | authenticated | UPDATE |
| `proj_projetos` | proj_projetos_delete_own | authenticated | DELETE |
| `proj_projetos` | proj_projetos_insert_own | authenticated | INSERT |
| `proj_projetos` | proj_projetos_select_own | authenticated | SELECT |
| `proj_projetos` | proj_projetos_update_own | authenticated | UPDATE |
| `rescisao_itens` | rescisao_itens_read | authenticated | SELECT |
| `rescisao_itens` | rescisao_itens_write | authenticated | ALL |
| `resultado_congelado` | resultado_congelado_delete_admin | authenticated | DELETE |
| `resultado_congelado` | resultado_congelado_insert_admin | authenticated | INSERT |
| `resultado_congelado` | resultado_congelado_select_authenticated | authenticated | SELECT |
| `resultado_congelado` | resultado_congelado_update_admin | authenticated | UPDATE |
| `row_order` | row_order read | authenticated | SELECT |
| `row_order` | row_order write | authenticated | ALL |
| `units` | admin_write | authenticated | ALL |
| `units` | approved_read | authenticated | SELECT |
| `user_roles` | Admins can select all user_roles | authenticated | SELECT |
| `user_roles` | Admins manage user_roles | authenticated | ALL |
| `user_roles` | Users can read their own roles | authenticated | SELECT |
| `user_units` | Admins can select all user_units | authenticated | SELECT |
| `user_units` | Admins manage user_units | authenticated | ALL |
| `user_units` | Users read own user_units | authenticated | SELECT |

**Notas de roles**
- 157 policies são `{authenticated}`.
- 1 policy é `{anon,authenticated}`: `care_access_requests` → *Anyone can create access request* (INSERT). É a porta de entrada de pedido de acesso — **precisa continuar valendo para `anon`**.
- ⚠️ 1 policy é `{public}`: `evo_checkin_dump` → *admin manages evo_checkin_dump* (ALL). `public` inclui `anon`. A cláusula `USING` provavelmente restringe, mas o alvo do `TO` é mais largo que o resto do banco — vale reconferir na origem.

---

## 3. Funções do schema `public`

| Métrica | Número |
|---|---:|
| Total em `pg_proc` (schema `public`) | **135** |
| `prokind = 'f'` (funções) | 135 |
| `prokind = 'p'` (procedures) | 0 |
| `prokind = 'a'` / `'w'` (agregados / window) | 0 |
| ⚠️ **`SECURITY DEFINER`** | **124** |
| `SECURITY INVOKER` | 11 |
| ⚠️ Funções que tocam `vault.*` no corpo | **5** |
| ⚠️ Funções que tocam `net.http*` (pg_net) | **1** |
| Funções sem `search_path` fixado | **0** (todas as 124 SECURITY DEFINER têm `search_path` no `proconfig`) |

### ⚠️ 3.1 As 124 funções `SECURITY DEFINER`

Todas rodam com os privilégios do dono (`postgres`) e furam RLS. Em uma restauração, o **dono precisa ser o mesmo** — restaurar com outro owner muda quem elas encarnam.

`admin_create_unit(_name text, _color text)` · `admin_delete_unit(_id text)` · `admin_quem_tem_senha()` · `admin_update_unit(_id text, _name text, _color text)` · `admin_update_user_profile(target uuid, _display_name text, _gender text)` · `admin_user_modules()` · `approve_user(target uuid, _role app_role)` · `approve_user_with_units(target uuid, _role app_role, _unit_ids text[], _pcts numeric[])` · `approve_user_with_units(target uuid, _role app_role, _unit_ids text[])` · `banco_conciliado_detalhe(...)` · `banco_conciliado_por_linha(...)` · `banco_conciliar(...)` · `banco_conciliar_lote(_itens jsonb, _lote_id uuid)` · ⚠️ `banco_conexao_credenciais_gravar(...)` · `banco_desfazer_lote(_lote_id uuid)` · `banco_ingerir(_conta_id uuid, _origem text, _linhas jsonb)` · `banco_meses_carregados(_conta_id uuid)` · `banco_pedido_criar(...)` · `banco_pedido_expirar()` · `banco_pedido_fechar(...)` · `banco_pedido_pegar()` · `banco_pendentes(...)` · `banco_pendentes_contagem(_conta_id uuid)` · `banco_worker_autorizado()` · `banco_worker_certificado(...)` · `banco_worker_contas()` · ⚠️ `banco_worker_credenciais(_conexao_id uuid)` · `banco_worker_diagnostico()` · `banco_worker_execucao_abrir(...)` · `banco_worker_execucao_fechar(...)` · `can_access_unit(_user_id uuid, _unit_id text)` · `care_accept_invites_for_user(...)` · `care_actor_ativo(_uid uuid)` · `care_applicable_maintenance(p_unit_id uuid)` · `care_authorize_invite(_invite_id uuid)` · `care_authorize_invite_only(_invite_id uuid)` · `care_can_access_unit(_uid uuid, _unit_id uuid)` · `care_can_create_role(...)` · `care_can_edit_catalog(_uid uuid)` · `care_can_manage_unit(...)` · `care_can_see_catalog(_uid uuid)` · `care_cancel_invite(_invite_id uuid)` · `care_decide_maintenance_rule_proposal(...)` · `care_deny_invite(_invite_id uuid, _reason text)` · `care_email_has_account(_email text)` · `care_has_role(...)` · `care_is_admin_or_gg(_uid uuid)` · `care_is_gestao(_uid uuid)` · `care_is_membro(_uid uuid)` · `care_machine_fully_interdicted(_machine_id uuid)` · `care_mark_invite_sent(_invite_id uuid)` · `care_next_machine_seq(p_unit_id uuid)` · `care_nunca_feitas_by_unit(p_unit_id uuid)` · `care_overdue_preventivas_by_tecnico(p_user_id uuid)` · `care_overdue_preventivas_by_unit(p_unit_id uuid)` · `care_process_coverage_by_unit(p_unit_id uuid)` · `care_recompute_machine_status(_machine_id uuid)` · `care_refresh_preventiva_notifs(p_user_id uuid)` · `care_role_needs_authorization(...)` · `care_submit_maintenance_rule_change(...)` · `care_unidades_publicas()` · `care_upcoming_preventivas_by_unit(p_unit_id uuid)` · `care_update_maintenance_rule(...)` · `change_user_role(target uuid, _role app_role)` · `complete_my_onboarding(_display_name text, _gender text)` · `deny_user(target uuid, reason text)` · `eu_tenho_senha()` · ⚠️ `evo_save_credential(_unit_id text, _dns text, _secret text, _branch_id integer)` · ⚠️ `evo_secret_key(_unit_id text)` · ⚠️ `handle_new_user()` · `has_finance_access(_user_id uuid)` · `has_role(_user_id uuid, _role app_role)` · `is_approved(_user_id uuid)` · `legal_actor_ativo(_uid uuid)` · `legal_admin_global(_uid uuid)` · `legal_conferir_campo(...)` · `legal_conferir_faixa(_faixa_id uuid)` · `legal_convite_aceitar()` · `legal_convite_cancelar(_id uuid, _motivo text)` · `legal_correcoes_sem_devolucao_aberta()` · `legal_desfazer_campo(_campo_id uuid)` · `legal_desfazer_faixa(_faixa_id uuid)` · `legal_devolucao_resolver(_documento_id uuid)` · `legal_direcao(_uid uuid)` · `legal_minhas_unidades()` · `legal_pode(_uid uuid)` · `legal_pode_conferir(_uid uuid, _unit text)` · `legal_pode_escrever(_uid uuid, _unit text)` · `legal_pode_unidade(_uid uuid, _unit text)` · `legal_tem_papel(_uid uuid, _papeis legal_role[])` · `legal_unidade_do_contrato(_contrato uuid)` · `legal_unidade_do_documento(_documento uuid)` · `legal_worker_campo(...)` · `legal_worker_concluir(...)` · `legal_worker_data_documento(...)` · `legal_worker_extrair_concluir(...)` · `legal_worker_extrair_pegar()` · `legal_worker_faixas(...)` · `legal_worker_faixas_aviso(...)` · `legal_worker_fila()` · `legal_worker_gabarito(_perfil text)` · `legal_worker_pagina(...)` · `legal_worker_paginas(...)` · `legal_worker_pegar()` · `legal_worker_perfil(_perfil text)` · `legal_worker_texto_da_cadeia(_contrato_id uuid)` · `legal_worker_uso(...)` · `revoke_finance_access(target uuid)` · `revoke_user(target uuid)` · `set_user_units(target uuid, _unit_ids text[], _pcts numeric[])` · `set_user_units(target uuid, _unit_ids text[])` · `substituir_parcelas(_financiamento_id uuid, _parcelas jsonb)` · `tg_care_finalize_invite()` · ⚠️ `tg_care_machine_notify_stopped()` · `tg_care_machine_status_guard()` · `tg_care_machines_assign_seq()` · `tg_care_machines_bump_seq()` · `tg_care_occ_guard_delete_cols()` · `tg_care_occ_sync_machine_status()` · `tg_profiles_guard_phone_verified()` · `update_my_profile(_display_name text, _gender text)` · `user_can_see_all_units(_user_id uuid)` · `wipe_finance_data()` · `wipe_unit_finance(p_unit_id text)`

### ⚠️ 3.2 As 5 funções com `search_path` fora de `public`

São as que dependem de schemas que **um dump de `public` não traz**:

| Função | `search_path` | Depende de |
|---|---|---|
| ⚠️ `banco_conexao_credenciais_gravar` | `public, vault, extensions` | `vault`, `pgcrypto` |
| ⚠️ `banco_worker_credenciais` | `public, vault, extensions` | `vault`, `pgcrypto` |
| ⚠️ `evo_save_credential` | `public, vault, extensions` | `vault`, `pgcrypto` |
| ⚠️ `evo_secret_key` | `public, vault, extensions` | `vault`, `pgcrypto` |
| ⚠️ `tg_care_machine_notify_stopped` | `public, extensions, vault` | `pg_net`, `vault` |

### 3.3 As 11 funções `SECURITY INVOKER`

`_slugify_unit(_name text)` · `banco_hash_dedupe(...)` · `care_role_rank(_role text)` · `legal_justificativa_ok(j jsonb)` · `proj_set_updated_at()` · `registrar_amortizacao_lote(...)` · `tg_care_brands_validate_default_selection()` · `tg_care_products_validate_selection_system()` · `tg_care_updated_at()` · `tg_extras_updated_at()` · `tg_profiles_reset_phone_verified()`

---

## 4. Triggers

| Métrica | Número |
|---|---:|
| Triggers em `public` (`pg_trigger`, não-internos) | **33** |
| Linhas em `information_schema.triggers` (1 por evento) | 37 |
| ⚠️ Triggers **fora** de `public` que dependem de `public` | **1** |
| Triggers nativos do `storage` (não migram, vêm com o Supabase) | 4 |

### 4.1 Os 33 triggers do schema `public`

| Tabela | Trigger | Função | Momento | Eventos |
|---|---|---|---|---|
| `amortizacao_metas` | `amortizacao_metas_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `care_access_requests` | `tg_care_access_requests_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_brands` | `trg_care_brands_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_brands` | `trg_care_brands_validate_default_selection` | `tg_care_brands_validate_default_selection` | BEFORE ROW | INSERT, UPDATE |
| `care_invites` | `care_invites_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_machines` | `care_machines_assign_seq` | `tg_care_machines_assign_seq` | BEFORE ROW | INSERT |
| `care_machines` | `care_machines_bump_seq` | `tg_care_machines_bump_seq` | AFTER ROW | INSERT |
| `care_machines` | `care_machines_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| ⚠️ `care_machines` | `trg_care_machine_notify_stopped_ins` | `tg_care_machine_notify_stopped` | AFTER ROW | INSERT |
| ⚠️ `care_machines` | `trg_care_machine_notify_stopped_upd` | `tg_care_machine_notify_stopped` | AFTER ROW | UPDATE |
| `care_machines` | `trg_care_machine_status_guard` | `tg_care_machine_status_guard` | BEFORE ROW | UPDATE |
| `care_models` | `trg_care_models_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_muscle_groups` | `trg_care_mg_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_occurrences` | `trg_care_occ_guard_delete` | `tg_care_occ_guard_delete_cols` | BEFORE ROW | UPDATE |
| `care_occurrences` | `trg_care_occ_sync_machine_status` | `tg_care_occ_sync_machine_status` | AFTER ROW | INSERT, DELETE, UPDATE |
| `care_products` | `trg_care_products_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_products` | `trg_care_products_validate_selection_system` | `tg_care_products_validate_selection_system` | BEFORE ROW | INSERT, UPDATE |
| `care_selection_systems` | `trg_care_selection_systems_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_tecnico_agenda` | `care_tecnico_agenda_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_tecnico_agenda_dia` | `care_tecnico_agenda_dia_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `care_units` | `care_units_updated_at` | `tg_care_updated_at` | BEFORE ROW | UPDATE |
| `custom_rows` | `tg_custom_rows_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `extras` | `extras_set_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `financiamento_amortizacoes` | `financiamento_amortizacoes_updated_at` | `proj_set_updated_at` | BEFORE ROW | UPDATE |
| `financiamento_parcelas` | `financiamento_parcelas_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `financiamentos` | `financiamentos_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `legal_correcoes` | `legal_correcoes_trava_devolucao` | `legal_correcoes_sem_devolucao_aberta` | BEFORE ROW | INSERT |
| `profiles` | `care_finalize_invite` | `tg_care_finalize_invite` | AFTER ROW | INSERT |
| `profiles` | `trg_profiles_guard_phone_verified` | `tg_profiles_guard_phone_verified` | BEFORE ROW | UPDATE |
| `profiles` | `trg_profiles_reset_phone_verified` | `tg_profiles_reset_phone_verified` | BEFORE ROW | UPDATE |
| `proj_projetos` | `proj_projetos_set_updated_at` | `proj_set_updated_at` | BEFORE ROW | UPDATE |
| `rescisao_itens` | `rescisao_itens_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |
| `resultado_congelado` | `tg_resultado_congelado_updated_at` | `tg_extras_updated_at` | BEFORE ROW | UPDATE |

### ⚠️ 4.2 O trigger que vive FORA de `public`

| Schema | Tabela | Trigger | Função (schema `public`) |
|---|---|---|---|
| ⚠️ **`auth`** | **`users`** | **`on_auth_user_created`** | **`public.handle_new_user()`** |

Este é o mais perigoso do inventário: **um `pg_dump --schema=public` não o inclui**, porque o trigger é objeto de `auth.users`. Sem ele, todo cadastro novo entra no `auth.users` e **nunca ganha linha em `profiles`** — a cadeia de onboarding morre em silêncio.

Triggers nativos do `storage` (recriados pelo próprio Supabase, não precisam migrar): `enforce_bucket_name_length_trigger`, `protect_buckets_delete`, `protect_objects_delete`, `update_objects_updated_at`.

---

## 5. Constraints (`pg_constraint`, schema `public`)

| Tipo | Significado | Total |
|---|---|---:|
| `p` | PRIMARY KEY | **81** |
| `f` | FOREIGN KEY | **97** |
| `u` | UNIQUE | **31** |
| `c` | CHECK | **85** |
| — | **TOTAL** | **294** |

> ⚠️ 81 PKs para 82 tabelas: **`_backup_extras_rdp_20260810` não tem chave primária.**

### ⚠️ 5.1 As 25 FKs que apontam para FORA de `public`

**Todas as 25 apontam para `auth.users`.** Um restore só de `public` falha nas 25 se `auth.users` não existir e não estiver populado **antes**.

| Tabela de origem | Constraint |
|---|---|
| `care_access_requests` | `care_access_requests_handled_by_fkey` |
| `care_device_sync` | `care_device_sync_user_id_fkey` |
| `care_invites` | `care_invites_accepted_user_id_fkey` |
| `care_invites` | `care_invites_authorized_by_fkey` |
| `care_invites` | `care_invites_invited_by_fkey` |
| `care_products` | `care_products_created_by_fkey` |
| `care_tecnico_agenda` | `care_tecnico_agenda_user_id_fkey` |
| `care_user_roles` | `care_user_roles_created_by_fkey` |
| `care_user_roles` | `care_user_roles_user_id_fkey` |
| `finance_emails` | `finance_emails_enviado_por_fkey` |
| `finance_emails` | `finance_emails_user_id_fkey` |
| `finance_ia_perguntas` | `finance_ia_perguntas_user_id_fkey` |
| `finance_ia_sinonimos` | `finance_ia_sinonimos_criado_por_fkey` |
| `legal_devolucoes` | `legal_devolucoes_devolvido_por_fkey` |
| `legal_devolucoes` | `legal_devolucoes_resolvido_por_fkey` |
| `legal_invites` | `legal_invites_aceito_por_fkey` |
| `legal_invites` | `legal_invites_cancelado_por_fkey` |
| `legal_invites` | `legal_invites_convidado_por_fkey` |
| `legal_user_roles` | `legal_user_roles_created_by_fkey` |
| `legal_user_roles` | `legal_user_roles_user_id_fkey` |
| `monthly_entries` | `monthly_entries_updated_by_fkey` |
| `profiles` | `profiles_approved_by_fkey` |
| **`profiles`** | **`profiles_id_fkey`** (a PK de `profiles` É o `auth.users.id`) |
| `user_roles` | `user_roles_user_id_fkey` |
| `user_units` | `user_units_user_id_fkey` |

As outras 72 FKs são internas a `public`.

---

## 6. Índices

| Métrica | Número |
|---|---:|
| Total em `pg_indexes` (schema `public`) | **212** |
| Índices UNIQUE | 131 |
| Índices não-únicos | 81 |

---

## 7. Extensões instaladas — 7

| Extensão | Versão | Schema | Migração |
|---|---|---|---|
| `plpgsql` | 1.0 | `pg_catalog` | padrão, vem sempre |
| `pg_stat_statements` | 1.11 | `extensions` | padrão do Supabase |
| `uuid-ossp` | 1.1 | `extensions` | padrão do Supabase |
| ⚠️ `pgcrypto` | 1.3 | `extensions` | **necessária** — o `vault` e as 5 funções de credencial dependem dela |
| ⚠️ `supabase_vault` | 0.3.1 | `vault` | **necessária** — 6 segredos vivem aqui |
| ⚠️ `pg_net` | 0.20.3 | `extensions` | **necessária** — `tg_care_machine_notify_stopped` faz `net.http_*` para o webhook do care |
| ⚠️ `pg_cron` | 1.6.4 | `pg_catalog` | instalada, mas **sem nenhum job** (ver item 11) |

Fila do `pg_net` (`net.http_request_queue`): **0 linhas** no momento da medição.

---

## 8. Enums e tipos próprios

**9 enums no schema `public`** (11 outros são nativos de `auth`/`storage`/`net` e vêm com a plataforma).

| Enum (`public`) | Valores |
|---|---|
| `account_status` | pending, approved, denied, suspended |
| `app_role` | admin, manager, viewer, socio_investidor |
| `care_access_request_status` | pending, handled, dismissed |
| `care_load_type` | bateria, anilheiro, bateria_anilheiro |
| `care_machine_status` | ok, manutencao, parado, interdicao_solicitada |
| `care_role` | gerente_geral, gerente_unidade, lider, tecnico, professor, estagiario |
| `care_sector` | cardio, musculacao, peso_livre |
| `care_voltage` | 110, 220, bivolt |
| `legal_role` | admin, diretor, gerente_geral, gerente, advogado, socio_investidor |

Enums de plataforma (não migram, o Supabase recria): `auth.aal_level`, `auth.code_challenge_method`, `auth.factor_status`, `auth.factor_type`, `auth.oauth_authorization_status`, `auth.oauth_client_type`, `auth.oauth_registration_type`, `auth.oauth_response_type`, `auth.one_time_token_type`, `net.request_status`, `storage.buckettype`.

Nenhum tipo composto ou domínio próprio em `public`.

---

## 9. Views e materialized views

| Tipo | Total |
|---|---:|
| Views (`relkind='v'`) | **1** |
| Materialized views (`relkind='m'`) | **0** |
| Tabelas particionadas (`relkind='p'`) | 0 |
| Foreign tables (`relkind='f'`) | 0 |

Única view:

```sql
-- public.legal_paginas_contagem
SELECT documento_id, (count(*))::integer AS paginas
  FROM legal_paginas
 GROUP BY documento_id;
```

---

## 10. Sequences do schema `public` — 6

Todas são `identity`/`serial` das tabelas de dump do EVO.

| Sequence | Tabela dona |
|---|---|
| `evo_checkin_dump_id_seq` | `evo_checkin_dump` |
| `evo_deposit_dump_id_seq` | `evo_deposit_dump` |
| `evo_plano_dump_id_seq` | `evo_plano_dump` |
| `evo_sales_dump_id_seq` | `evo_sales_dump` |
| `evo_venda_dump_id_seq` | `evo_venda_dump` |
| `evo_venda_item_dump_id_seq` | `evo_venda_item_dump` |

> Atenção operacional: `pg_restore` só acerta o `setval` se os dados vierem no mesmo dump. Restaurar schema e dados separados sem `setval` faz o próximo INSERT colidir com a PK.

---

## 11. `cron.job`

A extensão **`pg_cron` 1.6.4 ESTÁ instalada** (schema `pg_catalog`), e o schema `cron` existe.

**`select * from cron.job` retornou 0 linhas. Não existe nenhum job agendado.**

Ou seja: ⚠️ a extensão precisa existir no destino (senão o schema `cron` some e qualquer código que a referencie quebra), mas **não há nenhum agendamento para recriar**. Nada de cron atravessa.

---

## 12. Storage

### 12.1 Buckets — 5

| Bucket | `public` | Limite de arquivo | MIME permitidos | Criado em |
|---|:---:|---:|---|---|
| `care-photos` | false | 20.971.520 (20 MB) | `image/*` | 2026-07-10 |
| `legal-contratos` | false | 104.857.600 (100 MB) | `application/pdf, image/jpeg, image/png` | 2026-08-25 |
| `financiamentos` | false | (sem limite) | (todos) | 2026-08-10 |
| `database_export_03_09_26` | false | (sem limite) | (todos) | 2026-09-03 |
| `database_export_05_09_26` | false | (sem limite) | (todos) | 2026-09-05 |

Nenhum bucket é público. Os 5 exigem JWT válido para leitura.

### 12.2 Objetos — 130 arquivos, 223 MB

| Bucket | Objetos | Bytes | Tamanho |
|---|---:|---:|---:|
| `legal-contratos` | 5 | 151.783.899 | **145 MB** |
| `care-photos` | 123 | 61.036.550 | **58 MB** |
| `database_export_05_09_26` | 1 | 10.290.672 | 10.049 kB |
| `database_export_03_09_26` | 1 | 10.276.598 | 10.036 kB |
| `financiamentos` | **0** | 0 | 0 |
| **TOTAL** | **130** | **233.387.719** | **223 MB** |

> ⚠️ Os 223 MB de binário **não estão no banco** — vivem no object storage. `pg_dump` copia só as linhas de `storage.objects` (os ponteiros), nunca os bytes. Se os arquivos não forem copiados por fora (S3/CLI), o banco restaurado terá 130 ponteiros para o nada.
>
> ⚠️ `legal-contratos` sozinho tem 145 MB em 5 PDFs — média de 29 MB por contrato. Um deles é o contrato de 86 MB já conhecido.

### ⚠️ 12.3 Policies de `storage.objects` — 9

Vivem no schema `storage`, **não no `public`**. Um dump de `public` não as leva.

| Tabela | Policy | Roles | Cmd |
|---|---|---|---|
| `storage.objects` | care-photos delete | authenticated | DELETE |
| `storage.objects` | care-photos insert | authenticated | INSERT |
| `storage.objects` | care-photos read | authenticated | SELECT |
| `storage.objects` | care-photos update | authenticated | UPDATE |
| `storage.objects` | fin docs delete | authenticated | DELETE |
| `storage.objects` | fin docs insert | authenticated | INSERT |
| `storage.objects` | fin docs select | authenticated | SELECT |
| `storage.objects` | fin docs update | authenticated | UPDATE |
| `storage.objects` | legal_bucket_admin | authenticated | ALL |

Sem elas, os 3 módulos (care, financiamentos, legal) param de ler e gravar arquivo, mesmo com os bytes copiados.

---

## 13. Auth

### 13.1 `auth.users` — 16 usuários

| Métrica | Número |
|---|---:|
| Total de usuários | **16** |
| Com `encrypted_password` não nulo | **15** |
| Sem senha (só social login) | **1** |
| Com `email_confirmed_at` preenchido | 14 |
| Que já logaram ao menos uma vez | 13 |
| Banidos (`banned_until`) | 0 |
| Deletados (`deleted_at`) | 0 |

### 13.2 `auth.identities` — 19 identidades

| Provider | Total |
|---|---:|
| `email` | **13** |
| `google` | **6** |
| **TOTAL** | **19** |

19 identidades para 16 usuários: **3 usuários têm e-mail e Google ligados ao mesmo `user_id`**.

> ⚠️ `auth.users` e `auth.identities` **não entram em um dump de `public`**. Sem migrar o schema `auth` (ou reimportar usuários com o hash de senha preservado), as 15 senhas se perdem e as 25 FKs do item 5.1 não têm para onde apontar.
>
> ⚠️ O `provider_id` do Google precisa ser preservado byte a byte, senão os 6 logins sociais viram contas novas em vez de reencontrarem o usuário.

---

## 14. ⚠️ Vault — 6 segredos

**Somente os nomes foram lidos. Nenhum valor decifrado. `decrypted_secret` não foi consultado.**

| Nome | Descrição registrada | Criado em |
|---|---|---|
| ⚠️ `care_webhook_base_url` | Base URL for care webhooks (stable project URL) | 2026-07-21 |
| ⚠️ `care_webhook_secret` | Shared secret for care webhook triggers to authenticate against /api/public/* | 2026-07-21 |
| ⚠️ `evo_secret_key_ari` | Secret Key da API do EVO para a unidade ari (migrada do texto puro em 21/08/2026, F7) | 2026-08-21 |
| ⚠️ `evo_secret_key_rdp` | Secret Key da API do EVO para a unidade rdp (idem) | 2026-08-21 |
| ⚠️ `evo_secret_key_tai` | Secret Key da API do EVO para a unidade tai (idem) | 2026-08-21 |
| ⚠️ `worker_banco_senha` | Senha do papel `worker_banco`, escolhida pelo Gustavo em 21/08/2026 | 2026-08-22 |

> ⚠️ **O Vault não atravessa por dump.** Os valores são cifrados com uma chave da instância (`pgsodium`/root key) que **não existe** no Supabase de destino. Um `pg_dump` de `vault.secrets` traz bytes que o destino não consegue decifrar. Os 6 segredos têm de ser **recadastrados manualmente** no destino, com os valores originais em mãos.
>
> ⚠️ `care_webhook_base_url` guarda a URL do projeto Lovable. **No destino ela muda** — se for recadastrada com o valor antigo, o webhook aponta para o projeto que está sendo desligado.
>
> ⚠️ Segredos do EVO são achados **por nome** (`evo_secret_key_<unit>`, via `evo_secret_key(_unit_id text)`). Recadastrar com nome diferente quebra em silêncio: a função retorna nulo e a sincronização para sem erro visível.

---

## 15. Schemas existentes — 12 (fora de `pg_*` e `information_schema`)

| Schema | O que é | Atravessa? |
|---|---|---|
| `public` | ⭐ o M4 inteiro | **sim, é o alvo** |
| ⚠️ `auth` | 16 usuários, 19 identidades, o trigger `on_auth_user_created` | **sim, e não está em `public`** |
| ⚠️ `storage` | 5 buckets, 130 objetos, 9 policies | **sim, e não está em `public`** |
| ⚠️ `vault` | 6 segredos cifrados | **sim, mas só recadastrando à mão** |
| ⚠️ `cron` | pg_cron (0 jobs) | extensão sim, jobs não há |
| ⚠️ `net` | pg_net, fila HTTP (0 pendentes) | extensão sim |
| `extensions` | pgcrypto, uuid-ossp, pg_stat_statements | recriado pelo Supabase |
| `graphql` / `graphql_public` | pg_graphql da plataforma | recriado pelo Supabase |
| `realtime` | Realtime da plataforma | recriado pelo Supabase |
| ⚠️ `supabase_migrations` | **107 migrations** em `schema_migrations` | histórico — decidir se vai junto |
| ⚠️ `drizzle` | 1 tabela (rastro de ORM/migração) | resíduo, provavelmente descartável |

### ⚠️ 15.1 Papel de banco fora do padrão: `worker_banco`

`pg_roles` tem **16 papéis**; 15 são do Supabase (`anon`, `authenticated`, `authenticator`, `service_role`, `postgres`, `supabase_*`, `dashboard_user`, `sandbox_exec`). O 16º é criação do M4:

| Papel | LOGIN | SUPERUSER | BYPASSRLS |
|---|:---:|:---:|:---:|
| ⚠️ `worker_banco` | **sim** | não | não |

- **Zero** grants de tabela. Ele trabalha exclusivamente por RPC.
- **27 grants de `EXECUTE`** em funções `SECURITY DEFINER` de `public`:
  - Banco (12): `banco_ingerir`, `banco_meses_carregados`, `banco_pedido_expirar`, `banco_pedido_fechar`, `banco_pedido_pegar`, `banco_worker_autorizado`, `banco_worker_certificado`, `banco_worker_contas`, `banco_worker_credenciais`, `banco_worker_diagnostico`, `banco_worker_execucao_abrir`, `banco_worker_execucao_fechar`
  - Legal (15): `legal_worker_campo`, `legal_worker_concluir`, `legal_worker_data_documento`, `legal_worker_extrair_concluir`, `legal_worker_extrair_pegar`, `legal_worker_faixas`, `legal_worker_faixas_aviso`, `legal_worker_fila`, `legal_worker_gabarito`, `legal_worker_pagina`, `legal_worker_paginas`, `legal_worker_pegar`, `legal_worker_perfil`, `legal_worker_texto_da_cadeia`, `legal_worker_uso`
- A senha dele está no Vault (`worker_banco_senha`).

> ⚠️ `pg_dump` **não cria papéis** (isso é `pg_dumpall --roles-only`). Sem recriar `worker_banco` com a mesma senha **antes** do restore, os 27 `GRANT EXECUTE` falham e os dois workers (banco e legal) ficam sem conseguir autenticar.

### 15.2 Outros números de plataforma

| Item | Número |
|---|---:|
| Migrations em `supabase_migrations.schema_migrations` | **107** |
| Tabelas no schema `drizzle` | 1 |
| Publications | 1 (`supabase_realtime`) |
| Tabelas na publication `supabase_realtime` | **0** (Realtime não está publicando nada) |

---

## 16. Tamanho

| Item | Valor |
|---|---|
| `pg_database_size(current_database())` | **138 MB** |
| Storage (bytes de arquivo, fora do banco) | **223 MB** |
| ⚠️ **Total a atravessar** | **≈ 361 MB** |

### As 12 maiores tabelas por espaço (`pg_total_relation_size`)

| Tabela | Tamanho | Bytes |
|---|---:|---:|
| `evo_deposit_dump` | 63 MB | 66.527.232 |
| `evo_checkin_dump` | 40 MB | 42.295.296 |
| `banco_transacoes` | 6.800 kB | 6.963.200 |
| `evo_venda_dump` | 4.080 kB | 4.177.920 |
| `evo_venda_item_dump` | 2.312 kB | 2.367.488 |
| `care_products` | 904 kB | 925.696 |
| `evo_sales_dump` | 816 kB | 835.584 |
| `proj_projetos` | 256 kB | 262.144 |
| `monthly_entries` | 240 kB | 245.760 |
| `care_product_muscle_groups` | 232 kB | 237.568 |
| `financiamento_parcelas` | 232 kB | 237.568 |
| `care_machines` | 216 kB | 221.184 |

---

## ⚠️ Resumo do que quebra num restore só de `public`

Ordenado por gravidade.

| # | Risco | Por que `pg_dump --schema=public` não resolve | Sintoma |
|---|---|---|---|
| 1 | **25 FKs para `auth.users`** | `auth` é outro schema; o dump referencia uma tabela que não existe/está vazia | O restore **falha em massa**, ou entra sem FK e a integridade some |
| 2 | **Trigger `on_auth_user_created` em `auth.users`** | O trigger é objeto de `auth.users`, não de `public` | Cadastro novo nunca cria `profiles`; **quebra em silêncio** |
| 3 | **16 usuários / 19 identidades / 15 senhas** | `auth.users` e `auth.identities` estão fora de `public` | Ninguém loga; os 6 logins Google viram contas novas |
| 4 | **6 segredos do Vault** | Cifrados com a chave da instância de origem; os bytes não decifram no destino | EVO e webhook do care param; worker sem senha |
| 5 | **Papel `worker_banco` + 27 GRANTs** | `pg_dump` não emite `CREATE ROLE` | Os 27 `GRANT EXECUTE` falham no restore; os 2 workers não autenticam |
| 6 | **130 arquivos / 223 MB no storage** | O dump leva os ponteiros de `storage.objects`, nunca os bytes | 130 links quebrados; 145 MB de contratos legais somem |
| 7 | **9 policies de `storage.objects`** | Vivem no schema `storage` | Care, financiamentos e legal param de ler/gravar arquivo |
| 8 | **`pg_net` + `tg_care_machine_notify_stopped`** | A extensão precisa ser instalada antes do restore | `CREATE FUNCTION` falha, ou o trigger dispara contra `net.http_post` inexistente |
| 9 | **124 funções `SECURITY DEFINER`** | Restauram, mas com o **owner de quem rodou o restore** | Se o owner mudar, as funções encarnam outro papel — RLS pode afrouxar ou travar |
| 10 | **`pgcrypto` + `supabase_vault` em `extensions`/`vault`** | 5 funções têm `search_path` cruzando para lá | `CREATE FUNCTION` passa, mas a chamada estoura em runtime |
| 11 | **6 sequences do EVO** | `setval` só vem se schema e dados vierem no mesmo dump | Próximo INSERT colide com a PK |
| 12 | **`care_webhook_base_url` aponta para o Lovable** | É um valor, não estrutura | Recadastrado com o valor antigo, o webhook fala com o projeto desligado |

---

*Documento gerado por medição direta na fonte. Somente `SELECT`. Nenhum valor de segredo foi lido ou registrado.*
