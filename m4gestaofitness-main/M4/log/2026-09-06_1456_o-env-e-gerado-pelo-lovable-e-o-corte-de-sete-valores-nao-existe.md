---
data: 2026-09-06T14:56:00Z
titulo: O `.env` é gerado pelo Lovable — o «corte de sete valores» não existe
estado: 🔴 CORTE INVIABILIZADO NO DESENHO ATUAL · descoberto num Remix cobaia, produção intocada
---

- 🔴 **A premissa do runbook está errada na raiz.** O corte foi desenhado como «trocar sete
  valores no `.env` e nos Secrets». **O `.env` é arquivo gerado pelo Lovable**, e o valor que falta
  (`SUPABASE_SERVICE_ROLE_KEY`) **não tem porta nenhuma** enquanto o Lovable Cloud for o backend
  vinculado.
- **Produção não foi tocada.** Nada publicado. O único efeito das edições da manhã é que o `.env` e
  o `config.toml` do projeto agora dizem São Paulo enquanto o app ao vivo continua no Cloud.

#### A prova, e como ela apareceu

- O Gustavo perguntou por que eu não olhava o Lovable pelo Chrome eu mesmo. Olhei.
- Em **Cloud → Advanced settings** só existem três ações: `Export data`, `Pause Cloud`,
  `Remove Lovable Cloud`. ⭐ **Não existe «conectar Supabase próprio» com o Cloud ligado** — a
  documentação descreve essa opção, mas ela não aparece nesta situação.
- Em **Conectores → Todos os conectores** existem duas entradas distintas: **Cloud** («Built-in
  backend») e **Supabase** («Connect an external Supabase project»). A segunda está **Enabled** no
  workspace e com a organização Supabase já vinculada.
- ⚠️ **O botão «Usar Supabase» não abre tela: ele manda «Ative Supabase para este projeto.» ao
  agente do Lovable.** É a mesma mensagem que estava no histórico de produção de 04/09 — foi assim
  que ela chegou lá.
- ⭐ **Testado num Remix descartável** (`Remix of M4`, 80 tabelas, **0 linhas, 0 usuários**), a
  pedido do Gustavo, para não apostar na produção.

#### O que o raciocínio do agente do Lovable revelou

Três coisas, lidas do próprio registro da conversa dele:

1. 🔴 **As instruções do agente listam o `.env` como arquivo proibido:**
   *«Never touch auto-gen: `client.ts`, `previewAuthStorage.ts`, `client.server.ts`,
   `auth-middleware.ts`, `auth-attacher.ts`, `types.ts`, **`.env`** (VITE_SUPABASE_URL /
   _PUBLISHABLE_KEY / _PROJECT_ID). **`supabase/config.toml` auto-gen** — don't change
   project-level settings.»*
   **São exatamente os dois arquivos que o runbook manda editar à mão, e o `client.server.ts`, que
   eu tinha cogitado renomear.**
2. **Existe uma ferramenta `supabase--rebind_secrets`** — «re-deriva e re-vincula o ambiente
   Supabase». O agente a chamou.
3. ⭐ **Antes do rebind, o `.env` do Remix apontava para `umwcyhvhtukgknhrvvee` (o Cloud da
   PRODUÇÃO, herdado na cópia) enquanto o backend real dele é `fawiywfvcxpliauglorw`. Depois do
   rebind, o arquivo passou a dizer `fawiywfvcxpliauglorw`.** Medido: li o `.env` do Remix antes
   (pelo relato do agente) e depois (pela API).

- 🔴 **Conclusão: o Lovable reescreve o `.env` a partir do vínculo dele.** A edição feita à mão
  vale até o primeiro rebind. E o `SUPABASE_SERVICE_ROLE_KEY`, que **não está no `.env`**, vem
  sempre do vínculo — ou seja, **sempre do Lovable Cloud**, enquanto o Cloud for o backend.

#### O que aconteceria se publicássemos agora

- Navegador → **São Paulo** (as `VITE_*` do `.env` editado).
- Servidor → **Lovable Cloud** (a chave de servidor injetada).
- **Metade do app em cada banco, sem erro na tela.** É o cenário que o próprio runbook marca em
  vermelho na Fase 7. ⏳ **Por isso o `.env` e o `config.toml` devem voltar aos valores do Lovable
  hoje** — não por medo, mas porque um Publish acidental de qualquer outra frente causaria isso.

#### Os dois caminhos que sobram

| caminho | o que é | preço |
|---|---|---|
| **A · `Remove Lovable Cloud` e depois vincular São Paulo** | É o caminho oficial: a documentação diz que «a troca entre os dois não é automática» e que se deve «decidir cedo». | 🔴 **Irreversível.** Some o banco de origem, que hoje é a rede de segurança. Só com o export do dia na mão e São Paulo provado — que é justamente o estado de agora. |
| **B · tirar a hospedagem do Lovable** | Construir e hospedar fora (o «Plano A» que o Gustavo já queria). Sem o Lovable no meio, não há vínculo nem `.env` gerado, e o app aponta para São Paulo direto. | Exige montar build e hospedagem antes. Não é irreversível, e o Lovable fica de pé o tempo todo. |

- ⭐ **O caminho B transforma a pergunta.** Enquanto o app for hospedado pelo Lovable, o Lovable
  manda no backend — por desenho, não por defeito. **Sair da hospedagem e sair do banco são o mesmo
  movimento**, e o Gustavo já tinha pedido o primeiro em 05/09.

#### Erros meus nesta sessão, registrados

- ⚠️ **O runbook de 05/09 foi escrito sem ninguém ter tentado nenhuma das duas telas.** A Fase 7
  descreve um cadastro que a tela recusa e uma edição de arquivo que a plataforma desfaz. **Plano
  detalhado não é plano medido** — e eu apresentei um como se fosse o outro.
- ⚠️ **Em 05/09 o Gustavo perguntou «não podemos já conectar?» e eu disse que não.** Hoje ele
  perguntou «não é mais fácil você mesmo acessar o Lovable pelo Chrome?» — e foi assim que tudo
  isto apareceu, em vinte minutos. **As duas vezes a intuição dele valeu mais que a minha cautela.**
- ⚠️ **O teste no Remix gastou um crédito e o agente reescreveu o `roadmap.md` de lá e reiniciou o
  dev server dele.** Efeito real, num projeto descartável, dito aqui para não virar surpresa.

#### Fica aberto

- ⏳ **Reverter `.env` e `supabase/config.toml` do projeto de produção** para
  `umwcyhvhtukgknhrvvee` (valores exatos conferidos no clone local).
- ⏳ **Decisão do Gustavo entre A e B.**
- ⭐ **São Paulo continua pronto e conferido** — 20 eixos idênticos à origem, medidos hoje às 14:27.
  Nada do trabalho da manhã se perde em nenhum dos dois caminhos; só o export envelhece, e refazer
  custa dois minutos.

