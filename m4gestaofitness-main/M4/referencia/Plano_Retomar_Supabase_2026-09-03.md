---
tipo: referencia
area: infra
---

# Retomar a posse do Supabase — plano completo

**03/09/2026.** Escrito depois de confirmar, nas fontes oficiais, que o projeto
`umwcyhvhtukgknhrvvee` pertence ao Lovable e não ao Gustavo. Todos os números abaixo foram
**medidos no banco**, não estimados.

---

## 1. O que está em jogo, medido

| | |
|---|---|
| tabelas | **82**, sendo **60 com dado** |
| linhas | **111.667** |
| tamanho do banco | **138 MB** |
| arquivos no storage | **126** · **203 MB** — `care-photos` 123, `legal-contratos` 3, `financiamentos` 0 |
| funções (suas, fora de extensão) | **135** |
| policies | **159** |
| triggers | **39** |
| tipos enum próprios | **9** — `app_role`, `account_status`, `care_sector`, `care_load_type`, `care_voltage`, `care_machine_status`, `care_role`, `care_access_request_status`, `legal_role` |
| usuários no Auth | **16** |
| segredos no Vault | **6** 🔴 |
| jobs do `pg_cron` | **nenhum** ✅ — uma preocupação a menos |
| extensões | `plpgsql`, `pg_stat_statements`, `uuid-ossp`, `pgcrypto`, `supabase_vault`, `pg_net`, `pg_cron` |

⭐ **É pequeno para os padrões de migração, e é a menor que vai ser.** Cresce todo dia.

---

## 2. Fase 0 — o backup, hoje, e não depende de decisão nenhuma

🔴 **Hoje não existe nenhuma cópia dos dados sob o controle do Gustavo.** Esta fase fecha isso, e
**é a fase 1 da migração de qualquer forma** — o trabalho não é jogado fora se a migração não
acontecer.

**O que eu gero, pelo MCP do Lovable, e gravo na pasta do Mac:**

- **esquema completo em SQL executável** — 82 tabelas com colunas, tipos, defaults, constraints e
  índices; os 9 enums; as 135 funções; as 159 policies; os 39 triggers;
- **os dados**, tabela por tabela, em CSV (melhor para conferir) e em SQL (melhor para restaurar);
- **o inventário do storage** — os 126 caminhos, tamanhos e buckets;
- **a lista dos 16 usuários** — `id` e `email` apenas. 🔴 **Nunca hash de senha.**

⚠️ **O que eu NÃO consigo por aqui:** os **arquivos** do storage (precisam da chave `service_role`,
que é credencial e eu não pego) e os **6 segredos do Vault**. Para os dois eu escrevo o script; quem
roda é o Gustavo.

---

## 3. Fase 0.5 — perguntar ao Lovable antes de construir nada

⭐ **Custa uma mensagem e pode economizar o plano inteiro.** A documentação diz que não há migração
automática, **mas documentação não é a última palavra do suporte.** Perguntar exatamente:

1. É possível **transferir a posse** do projeto Supabase `umwcyhvhtukgknhrvvee` para a minha conta?
2. Se não, vocês fornecem um **dump completo** (`pg_dump`) do banco e dos buckets?
3. Qual é a **política de backup e retenção** do Lovable Cloud hoje, e como eu recupero se algo der
   errado?
4. Como migrar os **usuários do Auth** preservando os `id`, e os **segredos do Vault**?

**A pergunta 3 vale por si só**, independente de migrar: hoje ninguém sabe a resposta.

---

## 4. O plano completo, se a resposta deles for não

### Fase 1 — o projeto novo *(Gustavo, ~15 min)*
Criar um projeto Supabase **na conta dele**. Região **São Paulo (`sa-east-1`)** — latência.
⚠️ **Plano pago importa**: backup diário e *point-in-time recovery* são pagos. Foi a falta disso que
começou esta conversa.

### Fase 2 — o esquema *(eu escrevo, ele aplica)*
Rodar o SQL da Fase 0 no projeto novo, **nesta ordem**: extensões → enums → tabelas → índices →
funções → triggers → policies → buckets.
⚠️ **Gerado do banco vivo, não das migrations do repositório** — houve mudança feita direto no banco
que nunca virou migration, e o `drizzle/` está incompleto. **O banco é a verdade.**

### Fase 3 — os dados *(eu gero, ele carrega)*
111.667 linhas, em ordem de dependência. As grandes são despejos da EVO
(`evo_checkin_dump` 51.992, `evo_deposit_dump` 37.301, `banco_transacoes` 11.748).
⭐ **Boa notícia:** os despejos da EVO são reimportáveis da fonte; se algo falhar ali, não é perda.

### Fase 4 — os arquivos *(script meu, ele roda)*
126 arquivos, 203 MB, três buckets. Baixar do antigo e subir no novo **preservando o caminho** — as
tabelas guardam `storage_path` e um caminho diferente quebra os links dos contratos.

### Fase 5 — os usuários 🔴 *a parte mais delicada*
**O problema não são as senhas — são os UUIDs.** O `auth.users.id` é referenciado por `user_roles`,
`user_units`, `legal_user_roles`, `conferido_por`, `devolvido_por` e outros. **Usuário novo com UUID
novo quebra todas essas referências.**

⭐ **A saída limpa:** criar os 16 usuários no projeto novo **com os mesmos `id`** (a Admin API do
Supabase aceita `id` na criação) e **cada um redefine a senha** pelo fluxo de "esqueci minha senha".
**Nenhum hash é tocado, por ninguém.** Para 16 pessoas, é uma mensagem no WhatsApp.

### Fase 6 — apontar o app *(Gustavo)*
Trocar `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nos Segredos de build do Lovable, e no
`DATABASE_URL` do worker na Fly. ⚠️ **Criar o papel `worker_banco` no projeto novo com os mesmos
`GRANT EXECUTE`** — senão o leitor para em silêncio.

### Fase 7 — conferir *(eu)*
Contagem de linhas tabela a tabela contra o original; as 159 policies e as 135 funções; as
impressões digitais do `CLAUDE.md`; e as telas do Finance, Care e Legal abertas uma a uma.

### Fase 8 — o corte *(janela combinada)*
Durante a cópia, **escrita no sistema antigo se perde**. Escolher uma janela de baixo movimento,
avisar as unidades, refazer a cópia das tabelas que mudam (Finance e Care) na hora do corte.

---

## 5. As três coisas genuinamente difíceis

1. 🔴 **Os 6 segredos do Vault.** São credenciais — provavelmente as do banco (`client_id` /
   `client_secret` da integração bancária). **Eu não os leio e não os movo.** O Gustavo os recadastra
   no projeto novo pela tela que já existe.
2. 🔴 **Os 16 usuários.** Resolvido pelo caminho da Fase 5, mas exige coordenar 16 pessoas num dia.
3. ⚠️ **A janela de corte.** É o único momento em que o sistema fica indisponível ou perde escrita.

---

## 6. Tamanho honesto

**Não é uma tarde.** É um projeto de alguns dias de trabalho concentrado, com uma janela de corte
combinada. A parte que eu faço — esquema, dados, scripts, conferência — é a maior em volume e a
menor em risco. A parte do Gustavo é curta em horas e é onde mora o risco: as credenciais, os
usuários e o corte.

⭐ **E o que muda a urgência não é o tamanho de hoje, é o de amanhã.** 111.667 linhas e 203 MB é o
menor que este banco vai ser.

---

## 7. A ordem recomendada

1. **Hoje:** Fase 0 — o backup. Fecha o risco imediato e não depende de nenhuma decisão.
2. **Esta semana:** Fase 0.5 — a pergunta ao suporte do Lovable, com as quatro perguntas do §3.
3. **Depois da resposta:** decidir se migra, e quando.

⚠️ **A pergunta 3 do §3 — qual é a política de backup do Lovable Cloud — deve ser feita mesmo que a
migração nunca aconteça.**

