---
data: 2026-09-06 17:30 UTC
titulo: Correção — o corte não foi conferido porque não aconteceu
estado: CORREÇÃO, arquivo novo (a convenção proíbe editar o anterior)
---

## 🔴 Corrige `M4/log/2026-09-06_1700_o-corte-conferido-os-nove-eixos-batem-em-sao-paulo.md`

**O título daquele arquivo engana quem ler depois. O corte NÃO foi conferido — ele não aconteceu.**

- **O que aquele log realmente mediu, e continua verdadeiro:** que a **cópia** em São Paulo é fiel à
  origem em nove eixos, incluindo o do `authenticated`. **Isso vale.**
- **O que o título faz parecer, e é falso:** que a migração foi ao ar. **Nada foi publicado.** O app
  das 16 pessoas roda **100% no Lovable Cloud**.
- ⭐ **O título certo teria sido «a cópia conferida», não «o corte conferido».** *Cópia provada não é
  corte feito*, e eu apaguei essa distinção numa palavra.

## 🔴 E o erro maior, no mesmo par de logs: eu inverti o §0

Escrevi, duas vezes, que o §0 tinha uma linha vencida — a que diz *«migration é aplicada pela
Lovable **enquanto o banco for o Lovable Cloud**»*. Meu argumento foi: «o banco não é mais».

**O banco AINDA É o Lovable Cloud. A linha está correta.** Eu li a condição e concluí o oposto dela.

- ⚠️ **É a terceira vez nesta frente que eu afirmo um defeito sem conferir a premissa** — como o
  `rotuloBotaoLote`, como o `fora === 1` do `avisoDeLimites`. Nos três casos a guarda estava lá e eu
  não olhei. **Aqui a guarda era uma oração subordinada dentro da própria frase que eu citei.**
- ⭐ **A regra que sai:** *quando a regra tem um "enquanto", a premissa é parte da regra. Meça a
  premissa antes de declarar a regra vencida.*

## E a inversão prática, que é o que importava

Escrevi: «se a virada já aconteceu, o `query_database` da Lovable virou o instrumento errado».
**A conclusão certa é a oposta, e o Gustavo a enunciou melhor:**

> ⭐ **O `query_database` do MCP da Lovable É o banco vivo. Todas as conferências de banco valem.
> Medir São Paulo achando que é o vivo é que seria o erro.**

## O contexto que eu não tinha — relatado pelo Gustavo, NÃO medido por mim

⚠️ **Registro como relato, não como medição minha.** Os itens abaixo vieram da outra conversa; eu
não os verifiquei.

- 🔴 **O corte foi TENTADO hoje e PARADO antes do Publish.** Descoberta medida lá: **enquanto a
  Lovable publicar, ela VINCULA o backend** — gera o `.env`, gera o `supabase/config.toml`, injeta o
  `SUPABASE_SERVICE_ROLE_KEY` (o prefixo `SUPABASE_` é reservado e a tela recusa cadastrar) e
  reescreve tudo num `supabase--rebind_secrets`. ⭐ **«O corte de sete valores não existe.»**
- **Os dois `Revert "Code edited in Lovable Code Editor"` das 12:30 eram exatamente essa tentativa**
  — `.env` e `config.toml` apontando para São Paulo. Foram revertidos por isso. ⚠️ Eu tinha medido
  os dois reverts e **não descobri o que eles desfaziam**; parei em «não tocaram no legal».
- **Decisão: PLANO C** — fazer o Plano A (construção fora da Lovable) e **adiar o banco**. São Paulo
  fica como **cópia provada, envelhecendo**.
- **São Paulo tem 20 eixos conferidos, não nove.** Os cinco novos: linhas tabela a tabela,
  sequências, gatilhos de `public`, o gatilho de `auth.users` e o livro-caixa do `drizzle`.
  **Dois defeitos foram achados e corrigidos lá:** o schema `drizzle` **não** atravessa
  `--schema=public`, e o gatilho `on_auth_user_created` **também não**.

## E um número meu que estava velho

- **A suíte está em 883, não em 876.** 876 era a base; entraram 7 testes em `01bdd183`, e depois
  vieram `097b5b28` e o HEAD atual.
- ⭐ **E o 876 era relatado, não medido** — veio do agente da Lovable. **É exatamente o buraco que o
  worktree fecha:** com `node_modules` próprio eu rodo `vitest` e paro de citar número de terceiro.

## O que fica valendo do log das 17:00

- ✅ **Os nove eixos batem entre Lovable Cloud e São Paulo** — a cópia é fiel.
- ✅ **O `ZERO` com o eixo do `authenticated` dá zero nos dois** — a porta que o ensaio de 05/09
  achou escancarada está fechada.
- ✅ **O mapa das instâncias**, medido com `pg_postmaster_start_time()`: Lovable Cloud
  (`umwcyhvhtukgknhrvvee`, de 25/06, **o vivo**), São Paulo (`mfksixaunpfmzbhfwqqq`, de 05/09) e o
  ensaio (`nygydokpmwsiznoelbac`, defasado, 3 documentos).

