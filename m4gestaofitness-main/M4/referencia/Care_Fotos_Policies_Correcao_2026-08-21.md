---
tipo: referencia
area: care
---

# Bucket `care-photos` — dois críticos reais, e a armadilha do conserto óbvio (21/08/2026, 23h55)

> Apareceram porque o Lovable **recusou publicar** com 2 achados críticos. Não
> tinham nada a ver com a integração bancária — e a minha primeira suspeita
> (de que o scanner estava reclamando das tabelas `banco_*`) estava errada.

---

## Os achados, e eles eram verdade

O bucket `care-photos` (privado, 121 objetos) tinha:

```sql
SELECT: qual       = (bucket_id = 'care-photos')
INSERT: with_check = (bucket_id = 'care-photos')
```

Literalmente isso. **Qualquer um dos 12 usuários autenticados lia todas as fotos e
podia subir arquivo no bucket** — incluindo quem só usa o Finance e os dois
sócios-investidores. DELETE e UPDATE já estavam certos (dono ou `care_is_gestao`).

## A armadilha

O conserto óbvio seria copiar o bucket `financiamentos`, que faz certo: escopo pela
primeira pasta do caminho, que lá é a unidade. **Teria quebrado o Care.**

1. **No `care-photos` a primeira pasta não é unidade.** É `products` (113),
   `occurrences` (5), `machines` (2), `produtos` (1).
2. **Dos 5 usuários do Care, só 2 têm vínculo em `user_units`.** Escopar por unidade
   trancaria 3 para fora — incluindo o único `tecnico`, justamente quem sobe foto
   de ocorrência.

E a segunda armadilha, que só apareceu ao ler o código: **o bucket serve três donos
diferentes**, não um.

| prefixo | o que é | quem consome |
|---|---|---|
| `products/` `produtos/` | catálogo de equipamento (`care_products.photo_url`) | o **Pátio**, em `/ferramentas`, aberto a qualquer autenticado |
| `bts/` | fotos da calculadora **BTS** | ferramenta aberta a qualquer autenticado |
| `occurrences/` `machines/` `occ_*` `preventives/` `returns/` `compras/` `supply_other/` | dado operacional do Care | só o Care |

Um "só membros do Care" — que era a minha proposta inicial — teria apagado as fotos
do Pátio e do BTS para todo mundo de fora. E **em silêncio**: as URLs são assinadas
no cliente do próprio usuário, então a policy negando faz o `createSignedUrls`
falhar e o componente cair para a plaquinha de código. Nunca imagem quebrada —
some e ninguém entende por quê.

## O conserto aplicado

`care_is_membro(_uid)` = admin **ou** qualquer papel em `care_user_roles`. Policies
por prefixo:

- **Leitura:** `products/ produtos/ bts/` → qualquer autenticado. Resto →
  `care_is_membro`.
- **Escrita:** `products/ produtos/` → `care_can_edit_catalog` (que é admin, e é o
  que o app já exigia). `bts/` → qualquer autenticado. Resto → `care_is_membro`.

## Quem mudou de fato

| | vê ocorrência/máquina | vê catálogo e BTS |
|---|---|---|
| 2 admins | ✅ (mantém) | ✅ |
| 5 do Care (ger. geral, 2 ger. unidade, técnico) | ✅ (mantém) | ✅ |
| 2 sócios-investidores | ❌ **perdeu** | ✅ |
| 1 viewer | ❌ **perdeu** | ✅ |
| 2 sem papel | ❌ **perdeu** | ✅ |

Ninguém do Care perdeu nada. Nenhuma ferramenta quebrou.

*(Também fechei o `EXECUTE` de `banco_hash_dedupe` para `PUBLIC` e `anon` — nasceu
aberto hoje pelo padrão do Postgres. Só calcula um md5, mas era meu.)*

## Notas de processo

**O gate de publicação lê o último scan, não o estado atual.** Consertei no banco e
a publicação continuou barrada até rodar o "Basic security scan" de novo. Não é bug
— é só a ordem: consertar, escanear, publicar.

**O botão "Try to fix all" continua proibido**, e este episódio mostra por quê: a
correção automática teria escopado por unidade, que era a resposta plausível e
errada, e teria trancado o técnico para fora sem ninguém perceber.

**Fica aberto** (todos como *warning*, nenhum bloqueia): policy de delete de
ocorrência sem checar unidade; possibilidade de bloquear técnico / adulterar
ocorrência; requisições anônimas de acesso sem limite; nome e código de unidade
expostos sem autenticação; outra função SECURITY DEFINER executável por PUBLIC;
`search_path` mutável em alguma função; e 25 vulnerabilidades conhecidas em 68
dependências. Cada um merece leitura própria, não um botão.

