---
data: 2026-09-05 13:12 UTC
titulo: A trava disparou no banco certo — e São Paulo ficou pronta para o corte
estado: FEITO · senha do worker em hex, cofre com 2 · só falta o corte, que é um momento só
---

## ⭐ A trava pegou o mesmo erro de ontem — desta vez de propósito

O Gustavo colou o bloco no editor do Lovable outra vez. E desta vez o erro foi o meu:

```
ERROR: P0001: PARE: este e o Lovable Cloud, nao Sao Paulo. Nada foi alterado.
CONTEXT: PL/pgSQL function inline_code_block line 4 at RAISE
```

⭐ **Ontem quem segurou foi a transação, por acidente de projeto; hoje foi uma trava que existe para
isso.** A diferença importa: a transação desfaz **depois** de tentar, a trava impede **antes**. E a
mensagem diz o que houve, em vez de deixar um erro de chave duplicada para ser decifrado.

⚠️ **A regra que faltava dizer, e que é o defeito de fundo:** os dois editores parecem iguais na
tela. O que os separa não é nada dentro da página — **é o programa**. O de São Paulo é uma aba do
**Chrome**; o do Cloud é uma janela do **aplicativo Lovable**. Enquanto eu descrevia cabeçalhos e
endereços, o Gustavo errava; com essa frase, acertou de primeira.

⭐ E abrir a aba certa para ele pelo navegador resolveu o resto. Instrução vale menos que a aba já
aberta no lugar.

## 🔴 `vault.update_secret` não serviu, e o desvio foi seguro

A assinatura nesta versão é
`update_secret(secret_id uuid, new_secret text, new_name text, new_description text, new_key_id uuid)`
— chamei com dois argumentos e não passou.

⭐ **Em vez de insistir, troquei por `delete` + `create_secret`**, que já tinha funcionado na mão
dele. Só foi seguro porque estava medido: **nenhuma função procura o `worker_banco_senha` pelo id**
— ele só fica guardado para consulta. Com as três chaves do EVO o mesmo desvio destruiria o vínculo.
A medida de ontem foi o que autorizou o atalho de hoje.

## O estado de São Paulo, conferido agora

```
segredos no cofre .......... 2   (care_webhook_base_url, worker_banco_senha)
worker_banco_senha ......... 48 caracteres, so hex   <- URL-safe, nao quebra DATABASE_URL
worker_banco pode entrar ... true
funcoes concedidas a ele ... 86   <- iguais as de antes; o delete/create nao mexeu em permissao
arquivos de storage ........ 128
policies em public ......... 159
```

⭐ **O `so_hex = true` é o aceite que importa:** prova que entrou a senha nova e não o placeholder,
e prova que ela não tem `+` nem `/` para quebrar a URI dos workers.

## O que falta é um momento só

Não sobrou nenhuma tarefa de preparação. **Tudo o que resta acontece junto, no corte:**

- `.env` — 6 linhas — e `supabase/config.toml` — 1 linha
- `fly secrets set` nos dois workers (comandos já escritos, com a senha hex)
- `care_webhook_secret` novo em São Paulo **e** no `CARE_WEBHOOK_SECRET` do Lovable + **publish**
- logo depois: as 3 chaves do EVO resalvas pela tela de admin

⏳ E as duas pendências que não são do corte: teto de gasto desligado desde ontem, e o ensaio
`nygydokpmwsiznoelbac` ainda de pé a $10/mês guardando cópia de financeiro e contratos.

