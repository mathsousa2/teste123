---
data: 2026-09-05 02:18 UTC
titulo: A documentação respondeu as cinco — e o corte não é o que eu desenhei
estado: MEDIDO na documentação oficial · 🔴 CORRIGE o runbook de 04/09 e o desenho do «último metro»
---

O Gustavo mandou pesquisar em vez de esperar o suporte. **A documentação oficial responde as cinco
perguntas** — e a resposta da primeira desmonta a premissa em que o runbook inteiro foi escrito.

## 🔴 O corte não passa pelo `Remove`, nem pelo conector

O caminho oficial existe, tem nome e tem nove passos: **Deploying and hosting outside Lovable →
Host backend and data on a managed provider (Supabase example) → Manual migration using the
Supabase dashboard**. E o corte é o **passo 2 e o passo 3**:

| passo | o que é |
|---|---|
| 1 | criar o projeto Supabase ✅ **feito** |
| **2** | **editar o `.env` no código do projeto** — `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL` |
| **3** | **editar `supabase/config.toml`** — `project_id = "…"` |
| 4 | rodar as migrations no destino ✅ **feito melhor** (restauração completa) |
| 5 | exportar e importar o dado ✅ **feito** |
| 6 | reconfigurar autenticação |
| 7 | subir os arquivos de storage ⏳ |
| 8 | recadastrar segredos em Edge Functions → Manage Secrets ⏳ |
| 9 | conferir |

🔴 **Não existe passo «Remove Lovable Cloud». Não existe passo «escolher o projeto no conector».**
O app passa a apontar para São Paulo porque as variáveis de build mudaram, e mais nada.

⭐ **Consequência direta: não há janela sem backend, e não há ato irreversível.** O «último metro»
que eu vinha tratando como o perigo do plano é uma mudança de duas linhas em dois arquivos,
revertível por `revert`. Passei dois dias desenhando risco em torno de um passo que o caminho
oficial não tem.

### E o que era o conector, então

A doc é explícita sobre a porta que eu achei ontem: *«The link appears on projects that **don't
have a backend yet**, next to the Enable Cloud option.»* Ou seja, com o Cloud de pé ela **não**
aparece na tela do projeto — e o que o Gustavo encontrou em **Conectores → Supabase** é o **passo 1
de 2**: o vínculo da **organização** com o **workspace**, que é workspace-level e vale para todos os
projetos. Ligar **este** projeto a **este** banco é o passo 2, e esse exige projeto sem backend.

⚠️ **E a FAQ oficial não manda converter o projeto: manda criar outro.** *«you export your Cloud
data, connect a Supabase project to a **new Lovable project**, and rebuild the schema there.
Remixing a Cloud project produces another Cloud project, so it does not switch the backend for
you.»*

### As duas rotas, e o que cada uma custa

| | **A · trocar as variáveis** | **B · remover o Cloud e conectar** |
|---|---|---|
| janela sem backend | **nenhuma** | existe, e não está medida |
| reversível | **sim**, `git revert` | **não** |
| o app lê São Paulo | sim | sim |
| o **agente da Lovable** escreve em | 🔴 **ainda no Cloud** | São Paulo |
| custo do Cloud | continua correndo | acaba |

🔴 **O furo da rota A está na última linha:** o projeto continua «com Cloud», então o agente
continua rodando migration, lendo schema e fazendo deploy de edge function **contra o banco
antigo**, enquanto o app lê o novo. Isso não é um estado para ficar — é um estado para **atravessar
depressa**, ou para o qual é preciso combinar que ninguém peça mudança de banco ao agente.

## As outras quatro

- **Reverter o `Remove`: não.** *«This permanently deletes your Cloud instance and cannot be
  undone.»* O fluxo tem 5 passos, duas caixas (a segunda só destrava depois da primeira) e exige
  digitar o nome do projeto. Nenhuma janela de arrependimento documentada.
- ⭐ **Mas existe o `Pause`, e ele é o ensaio que faltava.** Pausa banco, auth, storage e edge
  functions, **e volta quando se quiser**. É o jeito reversível de perguntar *«o app vive sem o
  Cloud?»*: se algo ainda depender dele, aparece na hora. ⚠️ O storage continua sendo cobrado
  pausado — *«your data stays in place»*.
- **Backup do Lovable Cloud: diário, ~14 dias, restauração self-service** em More → Cloud →
  Database → Backups, cada linha com carimbo UTC. Restaurar é permanente, reverte schema junto e
  derruba o banco por alguns minutos. Não há PITR.
  ⚠️ **Este eixo PIORA com a migração:** o Supabase Pro dá backup diário com **7** dias. De 14 para
  7, a menos que se pague o PITR. Era a pergunta que começou tudo em 03/09, e a resposta não é a
  que eu esperava.
- **Edge functions e segredos no Supabase externo: continuam.** A Lovable escreve, faz deploy no
  projeto dele e os segredos ficam em Edge Functions → Manage Secrets, no Supabase dele.
- **Retenção do export: não documentada.** Confirmado só o que o diálogo já dizia — *«Exports can no
  longer be downloaded after Cloud is removed»*, teto de 5 GB, um a cada 24h.

## 🔴 O que se perde ao sair do Cloud — lista oficial

As views de **Database, Users, Storage, Secrets, Jobs, Usage e Logs** dentro do Lovable; **backup,
pause e resize** de dentro do Lovable; pagamentos Paddle/Stripe pela Lovable; **e-mail do domínio
próprio**; configurar auth pelo chat (inclusive Google gerenciado e SAML); **varredura de dados
sensíveis**; e —

⚠️ **`Signed-in browser testing`: o agente da Lovable só testa páginas que não exigem login.**
Para um projeto em que o agente mede tela, essa é a perda concreta. Vale conferir contra o que ele
faz hoje antes de decidir a rota.

## Duas coisas que a doc afirma e a nossa medição desmente

- 🔴 *«User passwords are not exported in a usable form»* e *«you cannot export user passwords, so
  you need to trigger a password reset flow»* — **falso no nosso caso.** Os **12 hashes bcrypt**
  vieram no dump oficial e foram conferidos em São Paulo em 05/09. Ninguém precisa trocar senha.
  Já estava medido desde 03/09; agora está claro que contraria a documentação, não só a expectativa.
- ⚠️ **O `.env` do M4 tem SEIS variáveis, não três.** O walkthrough lista só as `VITE_*`. O arquivo
  real tem também `SUPABASE_PROJECT_ID`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_URL`. Seguir a doc
  ao pé da letra deixaria três apontando para o banco velho.

## Os valores do corte, medidos

```
de: umwcyhvhtukgknhrvvee   https://umwcyhvhtukgknhrvvee.supabase.co
para: mfksixaunpfmzbhfwqqq  https://mfksixaunpfmzbhfwqqq.supabase.co
anon: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…V1sXHCR5RTOFEPDv4twjnFS-0pseFsywajKvTD4Nr_Y
```

Seis linhas no `.env`, uma no `supabase/config.toml`. **Não foi feito** — é decisão do Gustavo.

## Pendências que isto muda

- ⏳ **Decidir a rota**, A ou B. A pergunta que decide: **o agente da Lovable ainda vai mexer no
  banco depois do corte?** Se sim, a rota A não serve como estado permanente.
- ⏳ **O e-mail ao suporte continua valendo** — a pergunta 1 agora é confirmação, não descoberta, e
  a 5 (retenção do export) continua sem resposta na doc.
- ⏳ Storage, segredos do Vault, senha do `worker_banco`, apagar o ensaio `nygydokpmwsiznoelbac`.
- ⭐ **O runbook de 04/09 precisa de sucessor**, não de emenda: ele foi escrito em cima de «remove,
  depois conecta», que não é o caminho oficial.

