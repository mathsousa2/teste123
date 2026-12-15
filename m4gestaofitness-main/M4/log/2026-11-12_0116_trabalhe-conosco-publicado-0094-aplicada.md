---
data: 2026-11-12 01:16 UTC
titulo: «Trabalhe conosco» de verdade — /trabalhe-conosco + 0094 m4_candidaturas aplicada (RLS, 0 policy, só service_role; balde privado 5 MB PDF); pasta limpa 137/2060
estado: publicado por push no main a pedido («pode publicar o trabalhe conosco», 12/11); 0094 APLICADA em São Paulo
resumo: formulário público de currículo (duas portas academia × equipe M4, unidades de public.units, área com «Outros», PDF ≤ 5 MB por upload assinado, LGPD 12 meses) grava em m4_candidaturas e manda aviso ao contato@ (PDF anexo, reply-to do candidato) + confirmação; 0094 aplicada, RLS ligado, grants só postgres/service_role/sandbox_exec; sem expurgo automático
area: infra
tipo: registro
---

- **Pedido:** «certo» ao formulário real (cai no e-mail E no banco, para o M4 Human usar depois); depois «pode publicar o trabalhe conosco».
- **Banco — 0094 (`m4_candidaturas`):** RLS ligado, **0 policy**, `revoke all … from public, anon, authenticated`. Medido depois de aplicar: grants só `postgres`, `service_role` e `sandbox_exec` (INSERT, SELECT — o mesmo papel tem concessão em 105 tabelas de `public`, é o padrão do projeto, não desta migration). Balde `candidaturas`: privado, 5.242.880 bytes, só `application/pdf`. 0 linhas.
  - Livros: `_journal.json` e `supabase_migrations` com 0094; `drizzle.__drizzle_migrations` segue em 31 linhas (o caminho do MCP não escreve lá — como as anteriores).
  - ⚠️ A primeira tentativa de aplicar (11/11) foi barrada pelo modo automático («Production Deploy»); aplicada só depois do pedido explícito de publicar.
  - Reversibilidade: tabela e balde novos, aditivos; voltar = migration que remove, **mas** depois que houver candidatura isso apaga dado — decisão do Gustavo.
- **Servidor (`src/lib/m4/candidaturas.functions.ts`):** unidades por cliente admin (falha = `null`, a tela diz que não carregou); upload do PDF por URL assinada direto ao Storage (5 MB não cabe no corpo da função da Vercel); envio confere `%PDF-`, ≤ 5 MB, caminho não reusado, honeypot, 3/e-mail/24 h e 30/10 min; e-mails pelo Resend; falha de e-mail não desfaz a candidatura (status gravado em `aviso_status`/`confirmacao_status`).
- **Tela:** `/trabalhe-conosco` igual ao mockup aprovado; anexo por clique (abre o seletor de arquivos) OU arrastando (pergunta do Gustavo). Home: «Enviar currículo» no cartão; saiu o selo «Formulário em desenvolvimento».
- **Erros meus no caminho:** `ilike` no e-mail tratava `_`/`%` como curinga → trocado por `eq` (o e-mail é gravado em minúsculas). Quadro do anexo empilhava o ícone: `.cv-campos label` (0,1,1) vencia `.cv-arquivo` → seletor `.cv-campos .cv-arquivo`.
- **Medido:** pasta limpa do commit `79e3c368`: install, `tsc`, `vite build` ok; vitest **137 arquivos / 2060 testes** (sem teste novo — o formulário não tem teste unitário, pendência).
- ⚠️ **Não testado de ponta a ponta em produção:** um envio real manda e-mail, e a regra é não mandar e-mail de teste. O primeiro envio de verdade é o teste; conferir `aviso_status` na primeira linha.
- **Pendências:** expurgo dos 12 meses (`expira_em` gravado, sem exclusão automática — decisão dele); teste unitário do validador; ligar ao M4 Human quando existir.
- **Em paralelo (andaime, não publicado):** mockup «Nossas academias» M4 × Academia Gaviões 24h em `tela-teste-academias` — Taipas com endereço só de agregador («a confirmar»), Instagram só o de Aricanduva conhecido.
