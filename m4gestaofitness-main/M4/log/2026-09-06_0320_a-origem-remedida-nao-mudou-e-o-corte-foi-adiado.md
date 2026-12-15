---
data: 2026-09-06 03:20 UTC
titulo: A origem remedida não mudou — e o corte foi adiado por causa da hora
estado: CORTE ADIADO · números de aceite conferidos e válidos · tudo pronto, sem prazo
---

O lembrete das 22:10 disparou, a origem foi remedida, e o corte **não aconteceu** — a conversa
ficou parada duas horas depois do disparo e, quando voltou, já era **00:16 de domingo**.

## Os números de aceite, remedidos às 22:12 e válidos

Todos os nove eixos do §7 **bateram com o que está escrito no `CLAUDE.md`**. Nenhum precisou de
atualização.

| eixo | medido na origem |
|---|---|
| policies `legal_*` | 23 · `c3cfb4422bf0c14078214d8d9ab68964` |
| funções `legal_worker_*` | 15 · `75aeec1318acd98ceb997be9f4a19ead` |
| as 14 sem a gabarito | `facf5817dc1525f5109df7f1db9dae9d` |
| 🔴 alcançáveis por `anon`/`authenticated` | **0** |
| tabelas `legal_*` | 12, todas com RLS |
| gabarito · texto | `a16087b5542d5aa2e1f61f0ae13c7262` |
| gabarito · faixa | `f9296bf44738fc88fbe05ce619cbbe0a` |
| gabarito · tipos | `7c84a4e787f79d903cbd9a90bb95f6e0` |
| constraints | 294 · `a09a619b0048cbc5283b79c6b832eb9c` |
| funções por `anon` / `authenticated` | 64 / 114 de 135 |
| migrations | 31 |

⭐ **E o delta desde 05/09 01:23 é ZERO** — nenhum arquivo de storage novo, nenhum usuário novo,
nenhuma migration nova. 128 arquivos, 16 usuários, 19 identidades.

⚠️ **Estes números valem até entrar migration nova na produção.** Se o corte for em outro dia,
remedir antes — três dos md5 mudam com qualquer alteração de função ou gabarito.

## São Paulo, conferida no mesmo minuto

```
82 tabelas · 135 funcoes · 294 constraints · 128 arquivos
9 policies de storage · 2 segredos no cofre · worker_banco entrando · 16 usuarios
```

## A duração, estimada com o que já foi medido

A estimativa de «2 horas» que eu vinha repetindo era conservadora. Somando o que é previsível:

| fase | tempo |
|---|---|
| baixar e conferir o export | 3 min |
| limpar São Paulo | segundos |
| **`pg_restore`** | **~3 min** — medido no ensaio de 05/09 |
| policies de storage + default privileges | 1 min |
| aceite nos dois bancos | 5 min |
| os sete valores no editor da Lovable | 10 min |
| `fly secrets set` nos dois robôs | 3 min |
| `care_webhook_secret` + publish | 8 min |
| conferência final | 12 min |

**45 a 50 minutos de trabalho previsível**, mais a espera do export — o único passo que não depende
de nós e que ninguém mediu ainda. **Janela realista de congelamento: 1h a 1h30.**

⚠️ **Registrar para a próxima vez:** medir quanto o export demora entre o pedido e o e-mail. É a
única incerteza que sobrou no runbook.

## O que ficou

Nada expira. O limite de 24h do export está vencido há muito, os dois bancos estão estáveis, os
cinco arquivos da pasta `corte` estão íntegros e o `02_restaurar.sh` passou na conferência de
sintaxe. **O corte acontece quando o Gustavo marcar** — sem prazo e sem pressão.

## Pendências

- ⏳ Marcar a nova data do corte.
- ⏳ Remedir a origem antes, se entrar migration nova.
- ⏳ Depois do corte: reconciliar o repositório, conectar o GitHub, Etapas 3 e 4 do Plano A.

