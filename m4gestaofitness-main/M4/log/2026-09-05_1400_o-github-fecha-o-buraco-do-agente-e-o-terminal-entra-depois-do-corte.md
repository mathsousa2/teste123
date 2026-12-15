---
data: 2026-09-05 14:00 UTC
titulo: O GitHub fecha o buraco do agente — e o terminal entra depois do corte
estado: DUAS PENDÊNCIAS NOVAS, as duas para DEPOIS do corte · Claude Code instalado
---

Duas perguntas do Gustavo, e as duas apontaram para coisas que o plano não cobria.

## 🔴 «Não vamos conectar o Supabase com o GitHub?»

A pergunta expôs um buraco que eu tinha deixado aberto e nomeado sem resolver: **depois do corte,
por onde as migrations novas chegam em São Paulo?**

Com a rota escolhida — trocar as variáveis, sem remover o Cloud — **o agente da Lovable continua
aplicando migration no banco antigo.** O app leria São Paulo e o esquema divergiria em silêncio. Eu
tinha escrito «é um estado para atravessar depressa» sem dizer por onde se atravessa.

⭐ **Conectar o Supabase ao GitHub é a resposta.** A documentação confirma: *«connect your repository
and changes pushed to `main` are automatically deployed to your project»*, e o passo 5 do fluxo de
deploy é aplicar as migrations pendentes. Funciona **sem** remover o Cloud, e mantém os dois bancos
em sincronia durante o intervalo. Está em qualquer plano — o que é pago é o *branching* com ambiente
por pull request, que o M4 não precisa.

🔴 **Mas não hoje, e a razão é um número:**

```
arquivos em supabase/migrations/ no repo ......... 108
histórico de migrations em São Paulo .............   4
```

Conectar o GitHub faria o Supabase tratar as **108 como pendentes** e tentar aplicá-las num banco
onde tudo já existe. Falha em massa — e no meio da noite do corte.

⭐ **O conserto é chato e simples:** registrar as 108 como já aplicadas em
`supabase_migrations.schema_migrations` antes de conectar. As versões saem do próprio nome dos
arquivos. Dez minutos, com calma, e conferível.

⚠️ **Enquanto isso não estiver de pé, vale a regra que já está no runbook:** ninguém pede mudança
de esquema ao agente da Lovable.

## O terminal

O Gustavo instalou o **Claude Code** (versão 2.1.261). ⚠️ **E meu passo a passo estava errado:** eu
mandei fechar e reabrir o Terminal supondo que o instalador tivesse editado o `.zshrc`. Ele não
edita — só **avisa** que `~/.local/bin` não está no `PATH` e imprime o comando. Reabrir não resolve
nada enquanto a linha não existir. O comando do próprio aviso resolveu de primeira.

⭐ **E o terreno já estava preparado sem que ninguém planejasse:** o `CLAUDE.md` que viemos mantendo
em `~/Downloads/m4-repo` é exatamente o arquivo que o Claude Code lê sozinho ao abrir naquela pasta.
As regras do §1, o arame do §7, o histórico dos erros — tudo isso passa a valer de saída, sem
ninguém explicar. O documento vivo deste projeto virou a configuração da ferramenta.

⚠️ Combinado: **estrear com coisa pequena**, e deixar o M4 de verdade para depois do corte. Trocar
de ferramenta na noite da virada transforma um problema em dois.

## Pendências, todas para depois do corte

- ⏳ **Reconciliar as 108 migrations** e conectar o Supabase ao GitHub. Antes de qualquer pedido de
  mudança de banco ao agente.
- ⏳ Usar o Claude Code no repositório para valer.
- ⏳ `Pause Cloud`, depois `Remove Lovable Cloud` (baixando os exports antes).
- ⏳ Apagar o ensaio `nygydokpmwsiznoelbac`.
- ⏳ Decidir o teto de gasto — religar derruba o limite de upload para 50 MB.

