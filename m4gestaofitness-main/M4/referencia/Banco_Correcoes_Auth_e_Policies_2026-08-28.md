---
tipo: referencia
area: infra
---

# Banco — duas correções aplicadas em produção (28/08/2026)

Vieram dos alertas "3 problemas encontrados enquanto você estava ausente" do Lovable. Diagnosticadas por SQL e corrigidas por SQL cirúrgico (não pelo botão "Tentar corrigir", que não conhece o escopo do projeto).

## 1) Admin "Users" dava 500 — `confirmation_token` NULL em `auth.users`

**Causa:** 1 usuário de 13 — `qa.tecnico@m4gestaofitness.com.br`, id `aa000000-0000-4000-8000-0000000000a1`, criado 24/08 17:51, `last_sign_in_at` null. O UUID escrito à mão denuncia: foi **inserido por SQL direto** (seed de QA da homologação), não pela API de auth. Quatro colunas ficaram NULL: `confirmation_token`, `recovery_token`, `email_change_token_new`, `email_change`.

O GoTrue lê essas colunas como texto e quebra em NULL (`converting NULL to string is unsupported`). Como ele lista todos os usuários de uma vez, **um registro ruim derruba a tela inteira**. Não era "novo" — existia desde 24/08; o alerta só nasce quando alguém abre a lista.

**Correção aplicada:** `UPDATE auth.users SET <coluna> = coalesce(<coluna>, '')` nas 8 colunas de token/change, onde qualquer uma fosse NULL. 1 linha afetada. String vazia é o valor padrão do GoTrue. Verificado depois: 0 usuários com token NULL.

**Regra pra frente:** usuário de QA/seed criado por SQL direto em `auth.users` precisa nascer com `''` (não NULL) nessas 8 colunas — ou ser criado pela API de auth.

## 2) "Permission denied" nas funções de papel — policies com role PUBLIC

**Causa:** as funções SECURITY DEFINER usadas nas policies têm EXECUTE revogado do PUBLIC (só `authenticated`, `service_role`, `postgres`): `care_can_access_unit`, `care_can_manage_unit`, `care_is_admin_or_gg`, `care_is_gestao`, `care_is_membro`, `has_role`, `is_approved`.

Só que **22 policies estavam com role PUBLIC** (que inclui `anon`) em vez de `TO authenticated` — ao contrário de praticamente todo o resto do schema. Requisição sem JWT válido → Postgres avalia a policy → tenta chamar a função → **erro duro** (`permission denied for function ...`) em vez de "0 linhas". Morde em: sessão expirada, outbox offline reenviando depois do token vencer, e qualquer acesso deslogado. Logado como admin o console fica limpo — por isso não aparecia no uso normal.

**Tabelas afetadas.** Care: `care_machine_changes` (3 policies), `care_maintenance_return_comments` (2), `care_maintenance_returns` (3), `care_maintenance_rule_changes` (1), `care_maintenance_rule_proposals` (1), `care_occurrence_audit` (2), `care_supply_requests` (3). Legal: `legal_campos`, `legal_contratos`, `legal_correcoes`, `legal_documentos`, `legal_faixas`, `legal_paginas` (1 cada) + `legal_bucket_admin` em `storage.objects`.

**Correção aplicada:** `ALTER POLICY <nome> ON <tabela> TO authenticated;` nas 22. **Nenhuma expressão foi tocada** — só o escopo de role. Não afrouxa nada: `anon` passa a receber 0 linhas em vez de erro.

**Deixadas de fora de propósito:** `cron.job` / `cron.job_run_details` (`cron_job_policy`, `cron_job_run_details_policy`) — são do pg_cron, usam `username = CURRENT_USER` e não chamam essas funções.

**Verificado depois no preview, logado como admin:** Care home carrega (180 máquinas, 126 a fazer, 6 solicitações de acesso), aba Compras (que lê `care_supply_requests`) abre sem erro, e `/finance/cadastros` mostra as marcas do M4 Legal normalmente. Console limpo.

## 3) Aditivo / reenvio de contrato (M4 Legal) — diagnosticado, NÃO corrigido ainda

Ver `M4/Legal_Aditivo_Bloqueado_Diagnostico_2026-08-28.md`.

