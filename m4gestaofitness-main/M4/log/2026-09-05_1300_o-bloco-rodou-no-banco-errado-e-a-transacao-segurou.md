---
data: 2026-09-05 13:00 UTC
titulo: O bloco rodou no banco errado — e a transação segurou
estado: FEITO · 2 dos 6 segredos em São Paulo, worker_banco com senha · produção conferida intacta
---

Manhã de tropeços, uma quase-catástrofe e uma simplificação que eu devia ter achado antes.

## 🔴 A quase-catástrofe: o bloco rodou na produção

O Gustavo colou o bloco dos segredos no SQL editor **do Lovable**, não no de São Paulo. Deu erro de
chave duplicada em `care_webhook_base_url` — que **só existe no banco antigo**. Foi assim que se
soube onde ele tinha rodado.

⭐ **O `begin; … commit;` desfez tudo.** Conferido na produção logo depois:

```
6 segredos, mesmos ids de sempre (md5 96b1704e516c9c6b577b839b1eef8db4)
ultima alteracao: 2026-08-22   <- nada escrito hoje
worker_banco pode entrar: true
3 chaves do EVO ainda ligadas
```

🔴 **Sem a transação, o `alter role worker_banco with login password 'COLE_AQUI_A_SENHA_NOVA'` teria
rodado na produção** — e o worker do banco pararia de entrar, com senha igual ao texto do
placeholder. Os robôs da Fly cairiam calados.

⭐ **A correção que ficou:** todo bloco destinado a São Paulo passa a começar com uma trava que
**se recusa a rodar** no banco errado:

```sql
do $$
begin
  if exists (select 1 from pg_extension where extname='pg_cron') then
    raise exception 'PARE: este e o Lovable Cloud, nao Sao Paulo. Nada foi alterado.';
  end if;
end $$;
```

Funciona porque o `pg_cron` existe no Cloud e **não** em São Paulo — a diferença de extensão medida
ontem, que parecia só curiosidade, virou o discriminador que impede o acidente.

## ⭐ Cinco dos seis segredos não precisavam ser copiados

Gastei várias rodadas empurrando o Gustavo a extrair seis valores de um painel de resultados que não
deixava copiar. Fui ler como cada um é usado e a lista encolheu sozinha:

| segredo | precisa vir do banco velho? | por quê |
|---|---|---|
| `care_webhook_base_url` | **não** | é `https://m4gestaofitness.com.br`, está no código |
| `worker_banco_senha` | **não** | senha nova serve; a Fly vai ser reconfigurada de qualquer jeito |
| as 3 do EVO | **não** | resalvar pela tela de admin; `evo_save_credential()` grava cofre e vínculo |
| `care_webhook_secret` | **precisa casar com o app** | o endpoint compara com `process.env.CARE_WEBHOOK_SECRET` |

⚠️ **E o único que precisava é justamente o que não dá para ler:** o painel `Cloud → Secrets` do
Lovable mostra **nome e data, nunca o valor** — é só de escrita. Então ele não será copiado: no dia
do corte gera-se um valor novo e põe-se **nos dois lados ao mesmo tempo**.
⚠️ O próprio painel avisa: *«Changing a secret applies immediately in preview, but requires publish
to apply on the live app.»* **Trocar esse segredo exige publish.** É um passo do corte, não um
detalhe.

## O que ficou de pé em São Paulo

```
segredos: 2  ->  care_webhook_base_url, worker_banco_senha
care_webhook_base_url = https://m4gestaofitness.com.br  (30 caracteres)
worker_banco: pode entrar = true, senha nova de 32 caracteres
```

⭐ **Os 30 caracteres confirmam a leitura de ontem:** o valor no Cloud também tem 30, então o
endereço digitado é o mesmo que estava lá. A inferência virou medida.

## Lição de forma, não de conteúdo

⚠️ **Mandei código sem explicar o que era para fazer com ele, e o Gustavo travou.** Ele disse com
todas as letras: *«você manda um código e não fala nada»*. Não era falta de instrução técnica — era
falta de dizer **onde clicar, o que esperar ver, e como saber que deu certo**. O bloco que
finalmente funcionou foi o mesmo de antes, com passos numerados em volta.

⭐ **E o erro do banco errado tem a mesma raiz:** duas abas parecidas, e eu nunca disse como
distingui-las. Agora está dito — no topo tem de aparecer **M4 Gestao Fitness** e o endereço começa
com `supabase.com`.

## Pendências

- ⏳ **`fly secrets set`** nos dois workers, com a senha nova e a string de São Paulo.
- ⏳ **O corte:** seis linhas do `.env` e uma do `supabase/config.toml`.
- ⏳ **No dia do corte:** `care_webhook_secret` novo nos dois lados + publish; as 3 do EVO pela tela.
- ⏳ Teto de gasto desligado; ensaio `nygydokpmwsiznoelbac` ainda a $10/mês.

