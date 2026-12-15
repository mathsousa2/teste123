---
data: 2026-09-08 14:30 UTC
titulo: Ninguém usa o app ainda — e o corte do banco não é problema de banco, é de hospedagem
estado: PLANO ESCRITO, nada executado
---

## 🔴 A correção que reordena tudo

> «Ninguém está usando ainda» — Gustavo

Todo o planejamento desde 05/09 — Plano A/B/C, o adiamento do corte, a ordem cuidadosa — foi
desenhado supondo **16 pessoas usando em três unidades, diariamente**. ⚠️ **Eu repeti esse número
em pelo menos três recomendações do dia** (a urgência do Sentry, a gravidade do contraste em
produção, e a cautela sobre mexer em hospedagem) **sem nunca ter medido nem perguntado**.

⭐ **O que muda:** não existe janela de produção para proteger. Toda operação de migração é agora
a mais barata que jamais será. **O que não muda:** os dados são reais mesmo sem usuários — o
cuidado com as dez cópias na workspace da Lovable continua inteiro.

## ⭐⭐ A inversão

O corte do banco estava travado por três medições de 06/09: `SUPABASE_` é prefixo reservado de
secret na Lovable; as instruções do agente proíbem tocar em `.env` / `config.toml` /
`client.server.ts`; e `supabase--rebind_secrets` regenera o `.env`.

**Conclusão que ninguém tinha tirado: isso não é um problema de banco de dados. É um problema de
hospedagem.** Enquanto a Lovable publicar, ela amarra o backend.

🔴 **A ordem correta é hospedagem primeiro, banco depois.** Sair da publicação da Lovable
**destrava** o corte, que hoje é impossível por construção. Sete dias de conversa trataram o corte
como o primeiro passo, e ele é o terceiro.

## O que medi hoje, e ninguém tinha medido

| o quê | resultado |
|---|---|
| arquivo de deploy no repositório | **nenhum** — sem `wrangler.*`, `vercel.json`, `fly.toml`, `Dockerfile` |
| `vite.config.ts` | uma linha, de `@lovable.dev/vite-tanstack-config` 2.13.1 — que embute **nitro com alvo padrão `cloudflare`** |
| `nitro` | 3.0.260603-beta, **dependência direta** — a camada que torna o alvo trocável |
| driver de banco em runtime | ⭐⭐ **nenhum.** Nada importa `postgres` nem `drizzle-orm` no `src/`. O app fala com o Supabase **por HTTP** |
| Drizzle | só `drizzle-kit`, para migration; `drizzle.config.ts` usa `LOVABLE_DB_MIGRATION_URL` |
| runtime da Lovable no código | **um arquivo só** — `src/integrations/lovable/index.ts`, `createLovableAuth` |
| variáveis de ambiente | dez, e três delas são o prefixo `SUPABASE_` que a Lovable recusa |

- ⭐ **A ausência de driver TCP derruba a minha própria objeção.** Eu vinha dizendo que o Drizzle
  falando Postgres direto seria o bloqueio da Cloudflare. **Não existe esse código.** O Worker
  deixa de ser problema, e as três opções de host voltam a ficar tecnicamente empatadas.
- ⭐ **A trava da Lovable é menor do que parecia no runtime e maior no build:** um import de auth
  contra uma config de build inteira + 304 tarballs em registro privado.

## O DNS e o e-mail, medidos

- Servidores de nome em **`a.sec.dns.br` / `c.sec.dns.br`** — DNS no **Registro.br**, sem camada.
- `m4gestaofitness.com.br` → **185.158.133.1**, que **não está em faixa da Cloudflare**.
- **Sem MX no domínio principal** — o domínio não recebe e-mail. ⭐ Isso remove a parte mais
  perigosa de migrar DNS.
- Resend: **DKIM e DMARC (`p=none`) no domínio principal**, mas o **SPF só existe no `send.`**
  (`include:amazonses.com`, retorno em `sa-east-1`).
- ⚠️ O `registry.ts` manda o Finance enviar de `finance@m4gestaofitness.com.br` — domínio principal,
  **sem SPF**. Com o DKIM alinhado o DMARC passa, então não está quebrado; mas falta uma perna, e
  `p=none` significa que **ninguém é avisado se falhar**.

## ⚠️ Erro meu registrado

- **Afirmei em três respostas que «você publica pela Cloudflare com Wrangler».** Peguei de um
  resumo de stack e **nunca conferi**. Medido: não há arquivo de Wrangler no repositório, e o IP do
  site não é da Cloudflare. ⭐ A origem do engano é real — o build **tem** alvo `cloudflare` por
  padrão —, mas alvo de build não é lugar de publicação. **Isso está escrito errado no
  levantamento de ferramentas que publiquei ontem**, e precisa de correção.
- 🔴 **E a contradição que sobra é boa pergunta:** se o build gera para Cloudflare e o site não
  está na Cloudflare, **onde a Lovable publica?** Ninguém sabe, e a resposta muda se «trocar de
  host» é adotar algo novo ou apenas assumir o que já é gerado.

## O que ficou escrito

`~/Downloads/plano-migracao-m4.md` — **160 linhas**, fora do repositório. Cinco etapas
(destravar o build → montar o host → cortar o banco → DNS → o resto), as três contradições a
resolver antes de qualquer uma, o que não fazer, e as duas decisões que são só do Gustavo.

## Pendências

- ⏳ **A escolha do host** — Cloudflare, Vercel ou Fly. Tecnicamente empatadas depois da medição de
  hoje; o desempate é custo, número de fornecedores e quanto ele quer administrar.
- ⏳ **Quando as academias entram** — muda se é tudo agora ou com calma.
- ⏳ Corrigir a linha errada sobre Cloudflare no levantamento de ferramentas publicado em 07/09.
- ⏳ Os dois defeitos silenciosos do restore de 05/09 (schema `drizzle`, gatilho
  `on_auth_user_created`) continuam sem conserto.
- ⏳ O acento da área M4 (C ou D) e as três rotas-andaime, ainda abertos.

