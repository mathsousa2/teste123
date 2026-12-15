---
tipo: referencia
area: infra
---

# Perguntas ao suporte da Lovable — 05/09/2026

**Para colar como está.** Em inglês de propósito: o suporte da Lovable responde em inglês, e
pergunta traduzida costuma voltar como link de documentação.

⭐ **O método aqui é um só: abrir dizendo o que já foi feito e medido.** Suporte que vê
«82 tabelas, 111.667 linhas, restaurado e conferido» não responde com o tutorial de export —
responde a pergunta.

🔴 **A pergunta 1 é a que trava a data do corte.** As outras podem esperar; ela não.

---

## O texto

> **Subject:** Migrating GYM FINANCE (`1c2e762b-63f1-4805-8381-182789c1c1cb`) from Lovable Cloud to our own Supabase — 6 specific questions
>
> Hi,
>
> We are planning to move the backend of our project **GYM FINANCE**
> (`1c2e762b-63f1-4805-8381-182789c1c1cb`) from Lovable Cloud to a Supabase project we own.
>
> We have already used the official **Cloud → Overview → Advanced settings → Export project
> data**, and we have restored that dump into our own Supabase project successfully: 82 tables,
> 111,667 rows, 295 constraints, 159 RLS policies, 135 functions, 769 GRANT/REVOKE statements
> and 16 auth users, all verified against the source. So this is not a "how do I export"
> question.
>
> These are the things we cannot answer from the documentation:
>
> **1. Order of operations — this is the one blocking our cutover date.**
> Does the option *"Already have a Supabase project? Connect it here"* appear **only after**
> `Remove Lovable Cloud` has been executed? Or can a project that currently uses Cloud be
> connected to an external Supabase project **before** removing Cloud?
> We ask because `Remove Lovable Cloud` is irreversible. If connecting is only possible
> afterwards, there is a window in which the application has no backend at all, and we need to
> know how long that window lasts in order to schedule it. This app is in daily production use
> by 16 people across 3 gym locations.
>
> **2. Is `Remove Lovable Cloud` reversible within any grace period?**
> If connecting our own Supabase fails immediately after removal, can support restore the Cloud
> instance within some number of hours? Or is the Postgres data deleted immediately and
> permanently?
>
> **3. What is the current backup and retention policy of Lovable Cloud?**
> Specifically: are automatic backups taken, at what frequency, with what retention, and can a
> customer request a point-in-time restore? We could not find this documented anywhere.
> We would like this answer regardless of whether we end up migrating.
>
> **4. Edge functions on an external Supabase.**
> Once the project runs on our own Supabase project, does Lovable still deploy and manage edge
> functions to it? And what happens to the function secrets that today live in
> **Cloud → Secrets**?
>
> **5. Lovable AI on an external backend.**
> Does `LOVABLE_API_KEY` / the Lovable AI gateway keep working when the backend is an external
> Supabase project, or do AI features stop working?
>
> **6. Export retention.**
> The export file is stored in a Cloud storage bucket (`database_export_03_09_26`, in our
> case). For how long is it kept? The confirmation dialog says the export can no longer be
> downloaded once Cloud has been disabled — we would like to confirm that this is correct, and
> whether there is any other way to retrieve it afterwards.
>
> Thank you,
> Gustavo Medeiros

---

## Por que cada uma está aí

| # | por que importa para o M4 |
|---|---|
| **1** | 🔴 **Trava a data.** Três fontes independentes — o guia do bworlds, o tutorial do Caldeira e a minha medição de 04/09 — fazem na ordem «remove, depois conecta». **Nenhuma prova que é obrigatório.** Se for, existe uma janela com o M4 sem backend, e ela tem de ser combinada, não descoberta. |
| **2** | É a rede de segurança. Sem ela, o corte é de mão única e o plano B é restaurar tudo de novo do zero. |
| **3** | ⭐ **Vale ser feita mesmo que a migração nunca aconteça** — hoje ninguém sabe qual é a política de backup do banco onde o M4 vive. Foi a falta dessa resposta que começou tudo, em 03/09. |
| **4** | O M4 tem edge functions e **6 segredos no Vault**. Se a Lovable parar de fazer o deploy delas, isso vira trabalho novo que não está no runbook. |
| **5** | Fecha a dúvida sobre as features de IA. **Baixo risco** — o leitor de contratos usa a API da Anthropic direto pelo worker da Fly, não o gateway da Lovable. |
| **6** | Confirma por escrito o que o diálogo já diz. **Na prática já está resolvido:** a cópia local de 03/09 é a que sobrevive. |

## O que NÃO está mais na lista, e por quê

- ⭐ **«Dá para apontar o build para um Supabase da minha conta?»** — **respondida sozinha.**
  A tela do Lovable oferece *"Already have a Supabase project? Connect it here"*. A pergunta
  virou a de número 1, que é sobre **ordem**, não sobre possibilidade.
- ⭐ **OAuth do Google** — **eliminado em 05/09.** O app não oferece login por Google, as 6
  identidades são históricas, e ficou provado que quem só tem identidade Google entra por
  senha. Não há o que perguntar.

