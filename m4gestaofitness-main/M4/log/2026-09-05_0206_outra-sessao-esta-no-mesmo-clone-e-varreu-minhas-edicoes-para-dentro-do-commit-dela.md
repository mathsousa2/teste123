---
data: 2026-09-05 02:06 UTC
titulo: Outra sessão está no mesmo clone — e varreu minhas edições para dentro do commit dela
estado: COMMITADO LOCAL (434e6b1b), falta o Gustavo dar push
---

## O que o Gustavo pediu, e que está feito

Três coisas no `CLAUDE.md`, mais uma que apareceu no caminho:

1. **§1 — greppe quem IMPORTA a constante exportada, testes inclusive.** Com o número medido: os
   únicos arquivos que importam `SEM_CONTRAPARTE`/`CAMPOS_COMPARADOS` são **`comparacao.test.ts` e
   `legalPuro.test.ts`** — os dois de teste. ⭐ **Constante que só teste importa é invisível para o
   `tsc`; quem avisa é a suíte, e só depois de rodar.** Mais: `legalPuro.test.ts` **não** é «o»
   arquivo de teste do M4 Legal — são **oito**.
2. **§1 — suíte 75 arquivos / 873 testes** (05/09, depois do L92). E o par `841 × 863` do parágrafo
   da régua ganhou carimbo, para não ler como contradição.
3. **§2.2 — o congelamento de lista vale nos DOIS sentidos**, com os dois arames nomeados lado a
   lado: o do gabarito pega **campo esquecido**; o congelado pega **decisão tomada sem segunda
   leitura**.
4. **§6 (nova) — o clone é compartilhado por mais de uma conversa.** É a regra que este log conta.

## 🔴 O incidente

- **Medido:** commit **`5a1426a2`**, às **02:02:36**, autor `Claude`, sessão
  `session_01GoustiZno45xEfTR3SpwXi` — **não é esta.** Mensagem: «CLAUDE.md §7: dois eixos novos, e
  o zero obrigatorio passa a cobrir authenticated».
- 🔴 **Eu tinha quatro edições na árvore de trabalho, ainda não commitadas. Elas foram junto.**
  Estão em `5a1426a2`, sob uma mensagem que fala só do §7. **Nada se perdeu** — conferi as quatro no
  `HEAD` uma a uma. ⚠️ **Mas um `git checkout` ou `git stash` do outro lado teria apagado.**
- ⚠️ **E o commit dele deixou `index.lock` e `HEAD.lock` para trás**, os dois carimbados 02:02:36.
  Meu commit falhou duas vezes por causa deles.

### O erro meu dentro do incidente

- 🔴 **Apaguei o `index.lock` julgando-o velho com evidência fina:** zero bytes e o mesmo segundo de
  um commit concluído. **Dois minutos de idade não é «claramente velho».** Deu certo, e podia não
  ter dado — apagar lock de processo vivo corrompe índice.
- ⭐ **Na segunda vez a evidência era boa, e eu a escrevi antes de agir:** os DOIS locks no mesmo
  segundo do commit que virou `HEAD`, e o `HEAD` parado havia três minutos. **A diferença entre as
  duas decisões não foi a sorte — foi ter enunciado a prova antes.**

## ⭐ E o que a outra sessão achou é sério — conferido por mim

O §7 tinha uma impressão digital marcada **🔴 «este tem de dar SEMPRE ZERO»** que media só o papel
`anon`. **`anon` é quem não fez login; quem entra no M4 é `authenticated`.** A outra sessão
acrescentou `authenticated` ao mesmo teste e dois eixos novos (concessões e constraints).

**No banco restaurado em São Paulo, ela mediu 135 de 135 funções abertas — as 15 `legal_worker_*`
inclusive.** Causa registrada por ela: o Supabase tem `ALTER DEFAULT PRIVILEGES … GRANT EXECUTE …
TO anon, authenticated` no `public`, e o `REVOKE … FROM PUBLIC` do `pg_dump` **não desfaz concessão
nominal**.

- ⭐ **Medi eu mesmo, agora, no Lovable Cloud (o banco no ar):** `legal_worker_*` alcançáveis por
  **`anon` = 0** e por **`authenticated` = 0**. **A produção está fechada.** O buraco é do
  procedimento de restauração, não do banco em uso.
- ⚠️ **E corrige uma afirmação minha desta madrugada:** no log das 01h20 escrevi «os NOVE valores
  saíram idênticos», com `anon_alcanca: 0`. **Era verdade e era estreito** — eu medi o papel que não
  é o de quem usa o sistema. **A impressão digital estava certa e não media a coisa certa**, que é
  pior que estar errada, porque passa despercebida.

## Para o Gustavo

```
cd ~/Downloads/m4-repo && git pull --rebase && git push
```

⚠️ **A outra sessão pode estar querendo empurrar também.** Se o push falhar, repita o
`pull --rebase`. E ⚠️ **se aparecer `index.lock` ou `HEAD.lock`, confira a hora antes de apagar.**

## Pendências

- ⏳ **Push do `434e6b1b`** (e do `5a1426a2`, da outra sessão).
- ⏳ ⚠️ **Decidir se duas conversas devem compartilhar este clone.** É decisão sua — a árvore de
  trabalho é uma só e não há tranca entre nós.
- ⏳ **Preencher data e NL no cadastro do ACADEMIA** — ato de pessoa.
- ⏳ **P3–P6**; decisões abertas do §8 do desenho; o aviso de limites em cadeia sem cadastro;
  `dataPT` × `dataDoPapel`.

