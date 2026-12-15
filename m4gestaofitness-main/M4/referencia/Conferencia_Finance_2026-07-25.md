---
tipo: referencia
area: finance
---

# Conferência Geral — M4 Finance (25/07/2026)

> Auditoria em modo leitura: nada foi alterado. Backup de 24/07 cobre todas as tabelas do Finance.
> Escopo: dados, fluxos vs. documento (PARTE 8 do Bruto) e código. **Segurança do Finance já havia sido auditada na conferência do Care e passou limpa** — políticas consistentes (is_approved + has_role + can_access_unit) em todas as tabelas.
> Nota de método: a auditoria foi feita de forma mais enxuta que a do Care (limite de uso da conta durante a madrugada). Os achados abaixo foram todos verificados diretamente no banco/código; a cobertura de leitura fina do `lancamentos.tsx` e `cadastros.tsx` (88 KB + 84 KB) ficou parcial.

---

## RESUMO EXECUTIVO

O Finance está **em estado melhor que o Care estava** — não há nenhum crítico de segurança nem bug de cálculo encontrado. A engenharia dele é sólida em pontos onde o Care tropeçou: **todas as 80+ funções de servidor têm autenticação**, e a competência (mês/ano) é tratada com aritmética de inteiros (`ano*12+mês`), o que o torna **imune aos bugs de fuso horário** que corrigimos no Care.

O que existe são **armadilhas de dados e um descompasso de uso**: o mês gravado no banco é 0-indexed (dezembro = 11), a integração EVO importou só 5% do faturamento de junho, e **nenhum investidor consegue acessar o portal hoje** — todos os perfis estão suspensos.

Placar: **0 críticos · 3 altos · 4 médios · 3 baixos**.

---

## 🟠 ALTOS

### F1 — Nenhum investidor consegue entrar no portal (0 perfis ativos)
- Verificado no banco agora: **1 único perfil `approved`** (você). Todos os demais — João Pedro (60% RDP), Leandro (25% RDP / 33% ARI / 100% TAI), Lucilene e Gabi — estão `suspended`. As políticas do Finance exigem `is_approved()`, então o portal do investidor está inacessível para 100% dos sócios.
- Provável causa: a virada para invite-only de 15/07 ("contas antigas Google ficam bloqueadas — não apagadas"). Se a intenção era manter os sócios fora por ora, está correto; se não, o portal está no ar sem público.
- **Decisão sua**: reativar quem deve ver, ou confirmar que o portal segue fechado até a rodada de convites.

### F2 — Integração EVO importou 5% do faturamento (R$ 10.125,93 de ~R$ 200.850)
- `evo_deposit_dump` tem 113 recebíveis de 02 a 30/06, **todos com `payment_type = 'Deposit'`**, somando R$ 10.125,93. O lançamento manual de vendas do mesmo mês é R$ 200.850,19.
- Ou seja: o import trouxe **apenas os depósitos** — cartão, PIX, dinheiro e recorrência ficaram de fora. Quem olhar a tabela achando que é o faturamento vai errar por 20×. E a conciliação EVO×banco, que hoje é manual, não tem como ser automatizada nesse estado.
- **Correção**: revisar o filtro de `payment_type` na importação (evo.functions.ts) para trazer todos os tipos, ou documentar explicitamente que a tabela é só de depósitos.

### F3 — O mês no banco é 0-indexed (janeiro = 0, dezembro = 11)
- Confirmado: o faturamento que o documento registra como **junho** (R$ 200.850,19) está gravado com `month = 5`. O app é consistente internamente (usa `MONTHS[month]` como índice de array), então **nenhuma tela mostra mês errado**.
- O risco é externo: qualquer consulta SQL manual, backup lido em planilha, relatório novo, integração futura ou build do Lovable que assuma o padrão comum (1 = janeiro) vai errar o mês em silêncio — e num módulo financeiro isso vira número errado em relatório de sócio. Já quase me pegou nesta auditoria.
- **Correção sugerida**: não migrar (risco alto, ganho baixo), mas **documentar de forma gritante** — comentário no schema, nota no Documento Bruto e um `COMMENT ON COLUMN` no próprio banco, que aparece pra quem inspeciona a tabela.

---

## 🟡 MÉDIOS

- **F4 — Meses futuros "pré-abertos"**: `resultado_congelado` tem 6 linhas da RDP para os meses seguintes (jun→dez), todas `fechado=false`, `valor=null`. Parecem placeholders criados ao navegar pelos meses no app. Inofensivo hoje, mas polui a tabela e pode confundir um relatório que conte "meses com registro". Confirmar se é intencional; se não, limpar as vazias e só criar linha ao fechar/congelar de fato.
- **F5 — Participações societárias não somam 100%**: depois da limpeza do usuário de teste (Lote 0), ficou RDP = 85% (João Pedro 60 + Leandro 25), ARI = 33% (só Leandro) e TAI = 100%. Lucilene e Gabi estão com 0% nas três. Se os percentuais reais não forem esses, o "Sua participação" do portal vai mostrar valor errado quando os sócios voltarem a acessar.
- **F6 — 13º: código diz novembro E dezembro, documento diz "SÓ novembro"**. O código (`onlyMonths: [10, 11]`) e o rótulo da tela ("somente nov/dez") estão coerentes entre si — a divergência é com o documento. Provavelmente evolução consciente (13º tem duas parcelas). Só confirmar e atualizar o documento.
- **F7 — Chave da API EVO em texto puro** (herdado da conferência do Care, SEC-13): `evo_credentials.secret_key` é legível no banco e em qualquer backup. O projeto já usa o Vault do Supabase para outros segredos — migrar é barato.

---

## 🟢 BAIXOS

- **F8** — `custom_rows` tem duas linhas ("Energia (ESTACIONAMENTO)" e "Água (ESTACIONAMENTO)") derivadas do **mesmo** extra de locação (ESTACIONAMENTO, R$ 7.000). Verificado: é intencional, não é duplicata — mas é um padrão que merece atenção se um dia alguém excluir o extra de origem (não há FK; as linhas ficariam órfãs).
- **F9** — `evo_sales_dump` está vazia enquanto `evo_deposit_dump` tem 113 linhas: confirmar se a tabela de vendas foi abandonada em favor da de depósitos (candidata a remoção) ou se é etapa não implementada.
- **F10** — 22 dos 68 lançamentos estão zerados. Normal em DRE (linha existe, valor zero), mas vale saber que "linha criada" ≠ "valor informado" na hora de medir preenchimento.

---

## ✅ O QUE ESTÁ BEM (verificado)

- **Autenticação impecável nas funções de servidor**: varri todos os arquivos de `lib/finance/*` e `evo.functions.ts` — **100% das funções exportadas têm middleware de auth**. Nenhum buraco do tipo que achamos no Care (`createCareInviteAccount`).
- **Competência imune a fuso horário**: os cálculos de período usam `ano*12+mês` com inteiros (`isActiveInMonth`, `effectiveMonthlyValue`, `installmentIndex`) — nada de `new Date()` decidindo em que mês um lançamento cai. É exatamente o bug que corrigimos no Care, e aqui ele **não existe**. `toISOString()` só aparece em `updated_at` (correto).
- **Arredondamento sadio**: `toFixed` só é usado em percentuais de exibição/exportação, nunca em valores que somam. Os totais trabalham com números completos.
- **Locação escalonada**: implementada de verdade (`effectiveMonthlyValue` percorre os degraus e aplica o vigente do mês).
- **Congelamento maduro**: 17 funções, com escopo por unidade **e** por investidor, `reopenMonth`, `clearInvestorOverrides`, override individual e observação — mais completo do que a PARTE 8 descreve.
- **Pendência antiga resolvida**: "Limpar mês" existe (`clearMonth` + botão com ícone borracha no menu). O auto-save funciona por `onBlur` (salva ao sair do campo).
- **IPTU com lembrete de virada de ano** implementado (`iptuReminder`).
- **Sem valores negativos ou duplicatas** em `monthly_entries`; nenhum lançamento órfão de unidade; nenhum registro financeiro do usuário fantasma excluído no Lote 0.

---

## PRÓXIMOS PASSOS SUGERIDOS

**Rápido (SQL, posso fazer quando você decidir):** documentar o mês 0-indexed no banco (`COMMENT ON COLUMN`) · limpar os meses futuros vazios · mover a chave EVO para o Vault · ajustar participações quando você me passar os percentuais reais.

**Precisa de você:** decidir sobre o acesso dos investidores (F1) e conferir o filtro da importação EVO (F2) — esse segundo vale um teste seu no EVO pra confirmar quais tipos de recebimento deveriam vir.

**Fica registrado:** a leitura fina de `lancamentos.tsx` e `cadastros.tsx` ficou parcial nesta rodada. Quando a conta renovar o uso, posso completar essa parte com o mesmo rigor da auditoria do Care (replicação de despesa fixa ao editar o passado, rollback de update otimista, e o comportamento de excluir uma fixa com meses futuros já materializados).

---

*Conferência de 25/07/2026. Complementa `Conferencia_Care_2026-07-25.md`. IDs F1–F10.*

