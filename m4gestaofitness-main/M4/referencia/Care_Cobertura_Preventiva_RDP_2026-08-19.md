---
tipo: referencia
area: care
---

# M4 Care › Cobertura da preventiva na RDP — quem fica de fora

> 19/08/2026. Levantamento feito direto no banco (177 máquinas da Rio das Pedras).
> Origem: o Gustavo notou que a aba **Processos** do Painel gerencial lista os quatro processos
> num bloco só, sem dizer a que tipo de equipamento cada um se aplica.
> **Status: construído no mesmo dia, em preview** (commit `0ace9a19`), não publicado.

## 0. ⚠️ Armadilha do card "A fazer 126" — 126 NÃO são máquinas

O card **A fazer** conta **pares (máquina × rotina)**, não máquinas. As funções
`care_upcoming/overdue_preventivas_by_unit` montam o conjunto `applicable` com um
`CROSS JOIN LATERAL` que emite **uma linha por rotina aplicável**, e a esteira emite duas.

```
126 pares = 76 guias + 25 esteira_preventiva + 25 esteira_profunda + 0 engraxamento
101 máquinas distintas têm pelo menos uma rotina
 76 máquinas não têm rotina nenhuma
```

Portanto **177 − 126 = 51 não significa nada** — subtrai máquinas de tarefas. O número certo de
equipamento descoberto é **76**.

## 1. A quem cada processo realmente se aplica (regra em vigor)

| Processo | Regra de aplicabilidade | Máquinas na RDP |
|---|---|---|
| **Lubrificar guias** (15 d) | musculação `load_type in (bateria, bateria_anilheiro)` + anilheiro com `tem_guias = sim` | **76** (61 + 15) |
| **Engraxar** (40 d) | musculação com `care_machines.tem_engraxamento = sim` | **0** — as 177 estão em branco |
| **Preventiva** (40 d) | `sector = cardio` e `cardio_tipo = esteira` | **25** |
| **Preventiva profunda** (180 d) | idem | **25** |

⚠️ "Preventiva" **não é geral** — apesar do nome, só existe para esteira. Esse é exatamente o
mal-entendido que a tela sem agrupamento provoca.

## 2. As 76 máquinas sem rotina nenhuma

### Musculação anilheiro sem guias — 31
063 Puxador Alto Inclinado · 064 Remada Articulada · 065 DY Remada · 066 Puxador Supinado ·
067 Puxador Convergente · 068 Remada Alta · 069 Remada Baixa · 070 Desenvolvimento ·
071–072 Supino Inclinado · 073–074 Supino Declinado · 075 Supino Wide ·
076 Elevação Lateral (Sentado) · 077–078 Abdutora Articulado · 083 Flexão Nórdica ·
087–088 Elevação Pélvica (PRO) · 089 Crucifixo Articulado · **093 Belt Squat (guias em branco)** ·
097 Remada Cavalinho s/ apoio · 098 Remada Cavalinho c/ apoio · 099 Super Fly ·
100 Agachamento Pêndulo (PRO) · 102 Supino Deitado · 103 Squat Power · 104 Búlgaro Squat ·
105 Biceps Curl · 106 Panturrilha Sentado · 107 Squat Articulado
*(todas Total Health; 063–078 térreo, 083–107 subsolo)*

### Peso livre — 25 (108–132)
108–109 Gaiola de Agachamento · 110 Biceps Scott · 111 (MESA) Supino Inclinado ·
112 (MESA) Supino Declinado · 113 (MESA) Supino Reto · 114–115 Suporte Agachamento Búlgaro ·
116 Sissy · 117 Suporte Remada · 118 Banco Romano · 119 Paralela · 120–128 Banco Regulável (9) ·
129–131 Banco 90º · 132 Banco de Alongamento (Life Fitness, térreo)
*(o resto Total Health, subsolo)*

### Cardio não-esteira — 20 (158–177, todas térreo)
158–162 Escada (Total Health) — **`cardio_tipo` em branco, nem classificada** ·
163–166 Elíptico Profissional RTE · 167–169 Bicicleta Horizontal LXR G4 ·
170–172 Bicicleta Vertical LXU G4 · 173–177 Bicicleta Spinning Tour *(Movement)*

## 3. O que isso revela — decisões pendentes do Gustavo

1. **Engraxamento em branco nas 177** é o buraco maior: é a única rotina que alcançaria a
   musculação anilheira, e hoje não alcança ninguém. Preenchido, boa parte dos 31 sai da lista.
2. **Escada sem `cardio_tipo`** (5 máquinas) — o campo só oferece Esteira/Bike/Elíptico. Escada
   tem esteira de degraus, corrente e motor; é candidata natural à Preventiva 40 d.
3. **Bike e elíptico sem preventiva** foi decisão do desenho original (lista da gerente).
   Vale reabrir: são elétricos, com correia e rolamento.
4. **Peso livre sem nada** é defensável (banco não tem mecânica), mas estofado e solda de rack
   hoje só aparecem por ocorrência reativa.
5. **Belt Squat (093)** ficou com `tem_guias` em branco — sobrou da rodada dos 27 de 30/07.

## 4. O que foi construído (19/08, preview, commit `0ace9a19`)

### Banco — a regra saiu de 3 lugares para 2
- ⭐ **`care_applicable_maintenance(p_unit_id)`** — o conjunto `applicable`, que estava
  **duplicado** dentro de `care_overdue_preventivas_by_unit` e `care_upcoming_preventivas_by_unit`,
  virou **uma função só**. As duas passaram a delegar; assinaturas e colunas de retorno intactas,
  corpo restante byte-a-byte igual. `care_overdue_preventivas_by_tecnico` não foi tocada.
  Conferido depois da troca: 126 pares / 101 máquinas / 177 aprovadas — idêntico ao antes.
  **A regra agora vive em 2 lugares** (esta função + `rulesForProduct` no TS), não mais 3.
  O lembrete permanente do Documento Vivo se atualiza: mudou a regra, mude os dois.
- **`care_process_coverage_by_unit(p_unit_id)`** — devolve `(scope, rule_key, machines)`:
  `scope='rule'` com `LEFT JOIN` a partir de `care_maintenance_rules` (é o `LEFT JOIN` que
  faz o **Engraxar = 0 aparecer** em vez de sumir), e `scope='universo'` com os totais de
  musculação (107) e esteira (25) que alimentam o cabeçalho de grupo.

### Tela
Grupos **MUSCULAÇÃO / CARDIO › ESTEIRA / OUTROS** (o OUTROS é rede de segurança: regra futura
com chave nova nunca some da tela), nos modos `locked` e `editing`; contagem do grupo à direita;
linha de alcance por processo (`↳ aplica-se a N máquinas nesta unidade`) com o caso zero em
vermelho. Sem unidade ativa, as linhas somem e o agrupamento continua. `unitId` desce do
`CareIdentityHeader` (mesma origem que `AgendaView`/`EtiquetasPanel`). Nenhum processo renomeado;
travas, motivo obrigatório e governança GG/admin intocados. Suíte 353/353.

## 5. ⚠️ Achado de segurança — pré-existente, project-wide, a decidir

As duas funções novas nasceram com `anon=X` explícito; foi revogado, e o ACL delas agora é
idêntico ao de `care_overdue_preventivas_by_unit`.

**Mas o revoke é cosmético**, e vale registrar por escrito para não gerar falsa sensação de
segurança: todas essas funções mantêm o grant **`=X` para PUBLIC** (o default do Postgres), e
`anon` é membro de PUBLIC. Ou seja, `has_function_privilege('anon', …)` continua `true` — para as
novas **e para a irmã de referência**. Não é regressão desta entrega; é o padrão do projeto.

Escala real medida no schema: **61 funções `SECURITY DEFINER`** em `public` — 30 com `anon=X`
explícito, 31 só com o PUBLIC. O linter da Lovable reporta a mesma coisa (32 anon + 57 authenticated).

O conserto de verdade é `REVOKE EXECUTE … FROM PUBLIC` + grants explícitos, função a função —
uma passada própria, com backup, **sem "Try to fix all"** (o Documento Vivo já registra esse
alerta desde a sessão de 11–12/07). Duas armadilhas conhecidas para essa passada:
`care_upcoming_preventivas_by_unit` e `care_submit_maintenance_rule_change` têm `anon=X`
explícito e o QR público de máquina pode depender da primeira — testar antes de revogar.
A segunda, ao menos, tem guarda interna (`care_is_admin_or_gg(auth.uid())` → `forbidden`).

