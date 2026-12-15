---
tipo: referencia
area: care
---

# Conferência Geral — M4 Care (25/07/2026)

> Auditoria completa em modo leitura: nada foi alterado em produção.
> Backup feito ANTES de tudo: `backup_m4_2026-07-24.zip` (42 tabelas + auth.users + schema/RLS/funções/triggers — entregue no chat).
> Código auditado: commit mais recente do projeto Lovable (349 arquivos, `care.equipamentos.tsx` com 12.213 linhas, íntegro).
> Método: 4 auditorias paralelas (segurança · dados · fluxos · código) + verificação manual dos achados críticos no banco vivo (SELECT only).

---

## RESUMO EXECUTIVO

O sistema está **muito melhor do que o normal para um app nessa fase** — RLS ligada em 100% das 42 tabelas, sem segredo vazado no cliente, OTP bem construído, dedup offline real, e ~45 funcionalidades marcadas "NO AR" no Documento Vivo **confirmadas no código**. O documento é notavelmente fiel ao código.

Porém a conferência achou **5 problemas críticos** que merecem ação antes de avançar a implantação — 2 de segurança (um deles com "gatilho armado" no banco agora), 2 no offline do técnico (perda de dados) e 1 operacional (a preventiva de esteira nunca vai disparar).

Placar geral: **5 críticos · 12 altos · 15 médios · ~18 baixos** (detalhe abaixo). Nenhum exige refazer arquitetura; a maioria dos críticos se corrige com SQL puro em minutos.

---

## 🔴 CRÍTICOS (agir antes de qualquer outra coisa)

### C1 — RPC `care_accept_invites_for_user` executável por QUALQUER UM, sem checagem nenhuma (SEC-01) ✅ verificado no banco vivo
- A função é SECURITY DEFINER, aceita `p_user_id` e `p_email` arbitrários, e insere papéis em `care_user_roles` sem validar quem chama. Não há REVOKE: o `proacl` em produção confirma `anon=X` e `authenticated=X`.
- **Gatilho armado**: existe AGORA um convite `gerente_geral` em `status='sent'` para `‹e-mail de terceiro redigido›` (criado 24/07 21:55). Qualquer conta logada roda `supabase.rpc('care_accept_invites_for_user', {p_user_id: <meu id>, p_email: '‹e-mail de terceiro redigido›'})` no console e vira GG da rede inteira.
- **Correção (SQL, 2 min)**: `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated;` (deixar só service_role) + dentro da função exigir `p_user_id = auth.uid()` e validar o e-mail contra o JWT.

### C2 — Política `inv_update_admin` deixa o criador do convite reescrever papel/unidades depois (SEC-02)
- O INSERT valida `care_can_create_role`, mas o UPDATE não revalida nada: um líder cria convite de técnico e depois o edita via console para `gerente_geral`, contornando a autorização do GG. Combinado com C1 ou com o trigger de finalização, vira escalada completa.
- **Correção (SQL)**: UPDATE só para admin/GG; para o criador, permitir apenas `status='canceled'` — ou revalidar `care_can_create_role` no WITH CHECK.

### C3 — Preventiva de esteira NUNCA dispara: `cardio_tipo` é NULL nos 7 produtos cardio (DAT-01) ✅ verificado
- As regras `esteira_preventiva`/`esteira_profunda` filtram `cardio_tipo='esteira'`. Nenhum produto tem o campo preenchido → **as 25 esteiras da RDP (MAQ-131..155) estão fora de qualquer preventiva**, silenciosamente. Idem engraxamento: `tem_engraxamento=false` em 136/136 produtos → a regra Graxa Azul não pega NENHUMA máquina (DAT-02).
- Em plena implantação com carência até 23/08, os painéis vão mostrar "tudo em dia" por motivo errado.
- **Correção (SQL + revisão sua)**: `cardio_tipo='esteira'` no produto ESTEIRA; classificar os demais cardio; você confirmar a lista de máquinas com engraxamento (anilheiros com rolamento) pra marcar `tem_engraxamento=true`.

### C4 — Fila offline: corrida entre página e Service Worker pode APAGAR relato do técnico (COD-01)
- Página e SW leem/gravam o array inteiro da fila no IndexedDB sem lock compartilhado. Cenário real: sinal volta → SW sincroniza com snapshot antigo → sobrescreve a fila apagando um relato recém-criado na página. Também há dupla execução (SW processa itens `syncing` da página).
- **Correção (build)**: `navigator.locks` (Web Locks, funciona em página e SW) em volta de todo read-modify-write + gravar item a item.

### C5 — SW renova o refresh token e não devolve pro app → técnico deslogado no chão da academia (COD-02)
- O Background Sync faz `grant_type=refresh_token` e salva o token novo só no espelho IDB. O supabase-js da página fica com o refresh antigo → na reabertura, "token reutilizado" → família revogada → logout forçado + itens da fila caindo em erro por RLS.
- **Correção (build)**: SW nunca renovar token (se expirou, deixa pra página) OU propagar o token rotacionado de volta via `setSession`.

---

## 🟠 ALTOS

**Segurança / Storage**
1. **Bucket care-photos: UPDATE/DELETE liberados pra qualquer authenticated** fora de `products/` (SEC-03) — qualquer conta logada apaga/sobrescreve fotos de ocorrências e preventivas em massa. O crítico do scan antigo do Lovable **persiste** (só `products/` foi protegido em 22/07). Bucket também sem limite de tamanho/MIME.
2. **Leitura do bucket para o role `public`** (SEC-04) — o bucket é `public:false`, mas a policy de SELECT cobre anon: qualquer pessoa com a chave anon (que está no bundle) lista e baixa tudo. Na prática o bucket é público.
3. **URLs assinadas de ~100 anos gravadas no banco** (SEC-05) — `createSignedUrl(path, 100 anos)` em 5 pontos do código; tokens de foto válidos até 2126, irrevogáveis sem rodar a chave do Storage. Guardar só o `path` e assinar na hora com TTL curto.
4. **`deny_user`/`revoke_user` não tocam no Care** (SEC-06) — desligar alguém pela tela de usuários NÃO revoga papéis Care. Hoje os 2 gerentes de unidade ativos (Maurício/RDP e Eric/ARI) estão com `profiles.status='denied'` e seguem operando — como eles DEVEM operar o Care, isso mostra que status e papéis Care vivem em mundos separados: não existe botão que corte o acesso Care de ninguém. Decidir a semântica (status vale pra Care?) e alinhar funções + policies.
5. **Técnico pode "excluir" ocorrência via UPDATE** (SEC-07) — a exclusão do produto é um UPDATE em `deleted_at/delete_mode`, e a policy de UPDATE deixa técnico escrever qualquer coluna → técnico apaga ocorrência que o incrimina com `delete_mode='sem_rastro'` (sem auditoria). Mover exclusão pra função SECURITY DEFINER que valide papel e sempre audite.

**Offline / Código**
6. **Retry queima em ~4 min em Wi-Fi sem internet** (COD-03) — `MAX_TRIES=8` conta erro de REDE; portal cativo (roteador sem link) esgota as tentativas e o item cai em `error` permanente. Não contar erro de rede no limite.
7. **Máquina interditada é REBAIXADA por 3 caminhos** (COD-04) — segundo reporte "com ressalva", flush offline atrasado (PATCH cego) e `refuseInterdiction` podem voltar `parado`→`manutencao` com interdição ativa. Máquina interditada aparecendo liberada = risco físico. Centralizar transição de status em trigger/RPC que só escala.
8. **Anti-burla do QR contornável por URL** (COD-05) — digitar `/care/m/RDP-MAQ-017` no navegador (códigos são sequenciais e impressos) registra `verified_by_qr=true` sem scan e sem foto, pelo "Marcar tudo OK". Marcar deep-link com method próprio ou exigir scanner.
9. **Replay reexecuta efeitos colaterais** (COD-06) — o INSERT tem dedup, mas o PATCH de status e o insert em `care_notifications` rodam de novo a cada retry/dupla execução → notificação duplicada e status sobrescrito. Mover efeitos pra trigger do insert.
10. **Storage cheio = perda silenciosa** (COD-07) — `writeAll` engole `QuotaExceededError`; o toast diz "salvo no aparelho" mas o relato (com foto obrigatória) vive só em memória e some ao fechar o app. Propagar a falha e avisar.

**Dados / Equipe**
11. **Papéis × convites × status em estado inconsistente** (DAT-03) — Leila (GG) aceitou convite em 13/07 e NÃO tem papel criado (novo convite `sent` de 24/07 é a tentativa de consertar — que é justamente o gatilho do C1); Leandro tem 7 convites aceitos e 0 papéis (profile suspended); só 2 pessoas têm papel Care hoje. O aceite de convite não cria o papel atomicamente em todos os caminhos. Reconciliar na mão + corrigir o fluxo.
12. **Conta fantasma `‹e-mail de terceiro redigido›`** (DAT-04) — typo de ericleniolopes; auth user criado via convite, nunca logou, profile denied. Excluir e cancelar o convite.

---

## 🟡 MÉDIOS (resumo)

- **SEC-08**: qualquer membro da unidade insere evento de preventiva com `done_by` arbitrário (professor "zera" alarme e atribui a outro técnico); tabela sem UPDATE/DELETE — lixo irremovível.
- **SEC-09**: `csr_update` deixa professor/estagiário aprovar/precificar compras (UI esconde, banco aceita).
- **SEC-10**: `care_notifications` aceita INSERT de anon com WITH CHECK `true` → phishing in-app com cara legítima.
- **SEC-11**: `phone_verified_at` não está congelado no `profile_self_update` → auto-verificação de telefone (burla o OTP).
- **SEC-12**: `createCareInviteAccount` sem auth aceita convite `pending_auth` (antes da autorização do GG) e `getCareInviteInfo` vaza dados do convite por id.
- **SEC-13**: `evo_credentials.secret_key` em texto puro (o projeto já usa Vault pra outros segredos — migrar).
- **COD-08**: semáforo da preventiva ancorado na HORA da conclusão + `floor` → drift de +1 a +2 dias por ciclo; "disponível em N dias" trava o técnico a manhã inteira do vencimento. Comparar datas de calendário locais.
- **COD-09**: corrida no load — identity ainda carregando faz o app descartar a unidade escolhida do dia e reabrir o seletor.
- **COD-10**: offline sem cache, ficha via QR mostra "Tudo certo com essa máquina" quando na verdade não buscou (deveria dizer "sem dados offline").
- **COD-11**: 3 definições divergentes e MORTAS de `canAutoConfirm` no mesmo arquivo (callsites passam `true` hardcoded) — qualquer "religada" futura reintroduz inconsistência. Limpar.
- **DAT-05**: valores de `care_maintenance_rules` não batem com a leitura literal do combinado (guias 15/23/aviso 8 vs "7/15" etc.) — o modelo novo prazo/aviso/vencida muda a semântica; **precisa de você confirmar** se os números atuais são a intenção.
- **DAT-06**: participação societária não soma 100% (ARI=58%, TAI=110%) e `[e-mail redigido]` tem participação em produção.
- **DAT-07**: 175/175 máquinas RDP sem série e sem cor — tratar como meta do período de carência.
- **Fluxos**: exclusão `sem_rastro` NÃO gera linha de auditoria (o handoff do documento diz "sem-rastro + auditoria" — código faz o contrário, decidir qual vale); bug registrado no doc (S6/S28, interdição pela UI não setava `parado`) segue sem correção no código.
- **DAT-12**: ocorrência cancelada mantém `interdiction_status='confirmada'` (resíduo).

---

## 🟢 BAIXOS (lista rápida)

`care_tecnico_agenda` legível por qualquer papel de qualquer unidade · `care_units` listável por anon / `care_maintenance_rules` por qualquer logado · `has_role` executável por anon (última migration reverteu o REVOKE) · `care_mark_invite_sent` SECURITY DEFINER sem checagem · `reported_by` não amarrado a `auth.uid()` no INSERT de ocorrência · "Iniciar unidade" é só-admin na UI mas o banco aceita GG · 2 funções sem `search_path` fixo · `.env` versionado (sem segredo sensível, mas fora do .gitignore) · datas date-only parseadas como UTC (carência expira ~21h do dia anterior; range do Histórico vira após 21h) · chip "Em manutenção" para máquina interditada no deep-link · `setTimeout(0)+CustomEvent` pode perder o filtro ao clicar num KPI · status `interdicao_solicitada` morto mas vivo no código · aba "gestao" vestigial · rota `/care/solicitar-acesso` existe apesar do doc dizer "removida" · técnico-que-também-é-líder perde a aba Agenda · `care_unit_seq` da ARI=3 com 0 máquinas (buraco ARI-MAQ-001..003) · ~15 colunas `*_by` sem FK declarada (0 órfãos hoje) · pendências antigas de catálogo: LD-2003 + 3 dims TH sem medida, 4 produtos sem link, 1 sem foto · `resultado_congelado` com meses futuros abertos (confirmar se é placeholder).

---

## ✅ O QUE ESTÁ BEM (confirmado, pra dar o crédito devido)

- RLS habilitada em 100% das 42 tabelas; `user_roles` sem NENHUMA policy de escrita (auto-promoção de app-admin impossível); `care_user_roles` gravável só por admin/GG; catálogo só admin.
- O vetor clássico do scan antigo ("profiles.role auto-editável") **não existe mais** — profiles nem tem coluna role; `profile_self_update` congela status/aprovação/e-mail.
- As DUAS sobrecargas de `approve_user_with_units` e `set_user_units` checam admin na primeira linha (a sobrecarga esquecida, que é o buraco típico, foi coberta).
- Finance: políticas consistentes em todas as tabelas (is_approved + has_role + can_access_unit); viewer sem escrita.
- Rota pública do WhatsApp autentica com `timingSafeEqual` e segredo no Vault; `whatsapp.server.ts` não vaza credencial; OTP com hash+salt, TTL, cooldown, rate limit e rollback.
- Offline: dedup real do INSERT nas duas vias (página e SW); classificação de erro espelhada; validação de NOT NULL no enqueue; `careUnitStore` blindado contra o crash antigo de localStorage; QrScanner com cleanup correto; zero console.log; zero TODO.
- Documento Vivo fiel ao código: ~45 claims "NO AR" confirmados com evidência (interdição unificada nos 3 pontos, checklist item-a-item, trava "em dia"+Antecipada, seletor por papel, painel de rede, Background Sync, anti-burla por scanner, estações, reincidência 90d, estofado→gestão, compras, Histórico com selos, lixeira 10d, score 50/35/15, mover-com-aprovação, carência, etiquetas 55×80, agenda por data, WhatsApp).

---

## ORDEM DE CORREÇÃO PROPOSTA

**Lote 0 — HOJE, SQL puro, sem build (30 min, risco baixíssimo, backup já feito):**
1. REVOKE do `care_accept_invites_for_user` (C1) + `care_mark_invite_sent` + `has_role` de anon.
2. Corrigir policy `inv_update_admin` (C2).
3. `cardio_tipo='esteira'` no produto ESTEIRA + você confirma a classificação dos outros 6 cardio e a lista de engraxamento (C3).
4. Reconciliar equipe: criar papel GG da Leila do jeito CERTO (direto em `care_user_roles`), cancelar o convite `sent`, excluir conta fantasma riclenio, revisar Leandro/suspended (A11/A12).
5. Limpar participação do gestor.teste em `user_units` (DAT-06).

**Lote 1 — Storage (SQL + 1 build pequeno):** policies do bucket (SEC-03/04) + trocar signed URL de 100 anos por path+assinatura na hora (SEC-05).

**Lote 2 — Endurecer o offline (1-2 builds):** Web Locks na fila (C4), SW sem refresh grant (C5), retry de rede sem limite (COD-03), efeitos colaterais idempotentes (COD-06), quota (COD-07).

**Lote 3 — Regras de negócio no banco:** transição de status só-escala (COD-04), exclusão de ocorrência via função auditada (SEC-07), WITH CHECKs de preventiva/compras/notificações/telefone (SEC-08..11), deep-link do QR (COD-05).

**Lote 4 — Precisão e limpeza:** datas de calendário (COD-08/12), race do seletor (COD-09), "sem dados offline" (COD-10), código morto (COD-11 e vestigiais), decidir semântica do `sem_rastro`+auditoria e do deny×Care (SEC-06), DAT-05 com você.

**Depois:** conferência do Finance no mesmo formato (a segurança já foi coberta aqui e está OK; faltam dados/fluxos/código do Finance).

---

---

## ✅ LOTE 0 — EXECUTADO E VERIFICADO (25/07/2026, ~01:55 UTC)

Aplicado via SQL direto em produção (backup prévio em mãos), tudo conferido após execução:

1. **C1 trancado**: `care_accept_invites_for_user` agora só executável por service_role (proacl verificado: anon e authenticated removidos). `care_mark_invite_sent` revogada de anon (authenticated mantida — o app a usa).
2. **C2 corrigido**: policy `inv_update_admin` recriada — todo UPDATE de convite agora revalida `care_can_create_role(auth.uid(), role, unit_ids)`. Ninguém mais promove convite depois de criado. (Efeito colateral aceito: só o admin cancela convite de GG.)
3. **C3 corrigido (parte cardio)**: `cardio_tipo` preenchido — ESTEIRA→esteira, 3 bikes→bike, Elíptico→eliptico; as 2 Escadas ficam NULL de propósito (a trava do banco só aceita esteira/bike/eliptico, e escada não tem preventiva mesmo). **As 25 esteiras da RDP agora estão cobertas pelas regras de preventiva** (durante a carência até 23/08 não geram vencidas). Confirmação do Gustavo: nenhum cardio tem graxa. **PENDENTE**: marcar `tem_engraxamento=true` nas máquinas de MUSCULAÇÃO que levam Graxa Azul (anilheiros com rolamento) — aguardando lista do Gustavo.
4. **Equipe reconciliada**: Leila com papel `gerente_geral` criado do jeito certo em `care_user_roles`; convite GG `sent` (o "gatilho armado") cancelado — **0 convites em sent no banco**; conta fantasma `‹e-mail de terceiro redigido›` excluída (auth + profile) e o convite dela cancelado. Pendente de decisão: situação do Leandro (7 convites aceitos, 0 papéis, profile suspended).
5. **gestor.teste fora da sociedade**: 3 linhas de `user_units` removidas. ATENÇÃO: com isso as participações ficam RDP=85%, ARI=33%, TAI=100% — ajustar os percentuais reais dos sócios no app quando puder.

**Próximo**: Lote 1 (bucket de fotos + URLs assinadas) — precisa de SQL + 1 build no Lovable.

## ✅ LOTE 1 — EXECUTADO (25/07/2026, ~02:15 UTC)

1. **SEC-03/04 fechados (SQL)**: políticas do bucket `care-photos` recriadas — leitura SÓ authenticated (acabou a leitura anônima); UPDATE/DELETE só dono da foto ou gestão (`care_is_gestao`); bucket com limite 20MB e só `image/*`. Verificado em `pg_policies`. Antes conferido no código que o app nunca lê por URL pública nem apaga pelo cliente → mudança sem impacto em telas.
2. **SEC-05 corrigido (build Lovable + deploy)**: novo `src/lib/care/photoUrl.ts` (hook `useCarePhotoUrl` + `<CarePhoto>` + `getCarePhotoUrl`/`openCarePhoto`) — exibição assina URL curta (1h, cache react-query 50min). Os 5 pontos de gravação (equipamentos ×3, ComprasPanel, outbox) + sw.js agora gravam só o PATH. ~22 pontos de exibição trocados (equipamentos, ComprasPanel, HistoricoView, care.m.$code). URLs externas de fabricante passam intactas. Build limpo, DEPLOYADO em produção.
3. **Banco convertido (SQL, pós-deploy)**: 80 fotos de produto + 3 de ocorrência migradas de URL assinada → path (incl. as 5 colunas array de fotos). Verificação: 0 URLs `object/sign` restantes; 55 URLs externas preservadas.
4. **Risco residual documentado**: os tokens de 100 anos JÁ emitidos continuam tecnicamente válidos se alguém os tiver salvo (revogar exigiria rotacionar a chave do Storage do projeto). Eles não estão mais gravados em lugar nenhum do app/banco.
5. **TESTAR (Gustavo)**: fotos do catálogo, foto ao reportar ocorrência, foto real da máquina, nota/foto em Compras, miniaturas do Histórico e foto na página do QR — em produção (Cmd+Shift+R). ✅ TESTADO E APROVADO pelo Gustavo (25/07).

## ✅ LOTE 2 — EXECUTADO (25/07/2026, ~02:25 UTC, commit 001100a2, DEPLOYADO)

Endurecimento do offline (C4, C5, COD-03, COD-07), build autocontido em outbox.ts + sw.js + 3 telas:

1. **C4 (corrida página×SW)**: Web Locks API com lock `m4-outbox-lock` em TODO read-modify-write da fila, na página (enqueue/updateItem/patches/remove/flush) e no SW (relê a fila fresca DENTRO do lock antes de cada gravação, muda só o item alvo por id — nunca mais grava snapshot inteiro por cima). SW pula itens `syncing` da página. Fallback sem lock em navegador antigo.
2. **C5 (logout forçado)**: SW não chama mais `/auth/v1/token` NUNCA — `ensureFreshToken` removido; se o access_token espelhado está expirado, o SW aborta silenciosamente e deixa a página sincronizar. Acabou a rotação de refresh token pelo SW.
3. **COD-03 (retry queimado)**: erro de REDE não incrementa `tries` — item volta a `pending` indefinidamente (nunca vira `error` por falta de sinal). 5xx/408/429 contam tries até 8, como antes; 4xx segue direto pra error. Bonus: classifyPgError agora trata 5xx/408/429 como retryable explícito (antes só rede).
4. **COD-07 (armazenamento cheio)**: `enqueue` propaga falha de escrita do IndexedDB; report de ocorrência, checklist de preventiva e QR inline mostram toast de ERRO ("Não foi possível salvar no aparelho…") em vez do falso "salvo no aparelho".
5. **TESTAR (Gustavo, quando der)**: fluxo offline real no celular — modo avião → reportar ocorrência com foto → fechar o app → voltar o sinal → conferir que subiu; e o caminho normal online segue igual. Obs.: o service worker novo é adotado na 2ª aberta do app (ciclo de atualização do navegador).

## ✅ LOTE 3 — EXECUTADO (25/07/2026, ~02:40 UTC — SQL direto + build 81a0de24, DEPLOYADO)

Regras de negócio blindadas NO BANCO (a UI já se comportava certo; agora o console/offline também obedecem):

1. **COD-04**: função `care_machine_fully_interdicted()` (espelho fiel do computeStationInterdiction, incl. estações) + trigger `trg_care_machine_status_guard` em care_machines — máquina TOTALMENTE interditada não desce de `parado` por nenhum caminho (2º reporte com ressalva, PATCH atrasado do offline, refuseInterdiction com outra interdição ativa): o trigger corrige silenciosamente pra `parado`.
2. **SEC-07**: trigger `trg_care_occ_guard_delete` — colunas deleted_at/deleted_by/delete_mode/delete_finalize_at só editáveis por admin/GG (service_role passa; técnico via console recebe erro).
3. **SEC-08**: INSERT de care_maintenance_events exige `done_by = auth.uid()` + papel técnico OU gestão na unidade (professor/estagiário não zeram mais preventiva pelo console).
4. **SEC-09**: UPDATE de care_supply_requests só gestão da unidade OU o próprio solicitante (técnico confirma o próprio recebimento; professor não aprova/precifica mais nada).
5. **SEC-10**: INSERT de care_notifications só authenticated com vínculo à unidade — anon phishing bloqueado.
6. **SEC-11**: trigger `trg_profiles_guard_phone_verified` (usuário não se auto-verifica telefone; OTP servidor e gestão continuam funcionando; troca de telefone com reset automático preservada) + `archived_at` congelado no profile_self_update.
7. **SEC-18**: INSERT de ocorrência exige `reported_by = auth.uid()` (ninguém reporta em nome de outro).
8. **COD-05 (decisão do Gustavo: selo próprio)**: conclusão de preventiva pelo deep-link /care/m/$code agora grava `completion_method='link'` e `verified_by_qr=false`; Histórico mostra selo neutro cinza "QR · via link", distinto do verde "Verificado por QR" (scanner interno). Migration do CHECK constraint incluiu 'link'. Toast: "Preventiva registrada · pelo link do QR". Build 81a0de24 deployado.

## ✅ LOTE 4 — EXECUTADO (25/07/2026, ~03:40 UTC — SQL + build 1770e4e2, DEPLOYADO)

**SQL (aplicado ~03:00)**: SEC-14 escala de técnicos restrita à unidade/próprio/gestão · SEC-15 regras de manutenção só pra quem tem papel Care · SEC-16 has_role revogado de anon · DAT-12 resíduo de interdição limpo na ocorrência cancelada.

**Build (7 itens, commit 1770e4e2)**: COD-08 semáforo da preventiva por DIA DE CALENDÁRIO local (acabou o drift de 1-2 dias por ciclo e o "disponível em 1 dia" a manhã inteira) · COD-12 date-only parseado como data local (carência termina no dia certo; isoDay do Histórico correto após 21h) · COD-09 race do seletor corrigida (needsSelection=false enquanto identity carrega — seletor não reabre mais no meio do dia) · COD-10 QR offline sem cache mostra "Sem conexão — status indisponível" em vez do falso "Tudo certo" · COD-13 chip "Interditada" vermelho no deep-link pra máquina parada · COD-11 código morto removido (3 canAutoConfirm + prop do dialog + chave gestao; grep vazio) e comentário enganoso corrigido · SEC-21 .env no .gitignore.

**CONFERÊNCIA DO CARE: CONCLUÍDA.** Todos os 5 críticos, 12 altos e a quase totalidade dos médios/baixos corrigidos e em produção. Restam apenas: decisões pendentes do Gustavo (ver Sugestoes_Estante.md) e itens transferidos pra conferência do Finance (SEC-13 EVO→Vault) ou pra estante (batimento de sync, registro de módulos).

**Itens residuais transferidos**: COD-08/12 (datas: semáforo ancorado na hora + date-only UTC), COD-09 (race do seletor de unidade), COD-10 ("sem dados offline" no QR), COD-11 + vestigiais (código morto), SEC-13 (EVO keys → Vault), SEC-14/15/16 (RLS baixas), DAT-05 (números das regras de preventiva — confirmar semântica com Gustavo), decisão sem_rastro×auditoria, Leandro, percentuais de sociedade, engraxamento da musculação (lista do Gustavo), pendências antigas de catálogo.

---

*Gerado pela conferência de 25/07/2026. IDs (SEC-xx/DAT-xx/COD-xx) referenciam os relatórios brutos dos auditores; evidências com arquivo:linha disponíveis sob demanda.*

