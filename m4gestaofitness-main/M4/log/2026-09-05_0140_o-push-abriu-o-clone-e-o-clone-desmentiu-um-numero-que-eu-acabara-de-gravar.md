---
data: 2026-09-05 01:40 UTC
titulo: O push abriu o clone — e o clone desmentiu um número que eu acabara de gravar
estado: COMMITADO LOCAL (21604048), falta o Gustavo dar push
---

- **`b5a5ea60` está no `main` do GitHub.** O `pull --rebase` do Gustavo trouxe `ebd7a7cd..b7dc4114`
  e reaplicou o meu commit por cima; o push saiu `b7dc4114..b5a5ea60`.
- ⭐ **E isso mudou o que eu consigo medir:** o clone deixou de estar três commits atrás. Pela
  primeira vez ele tem L89 e L90, então os dois números que eu tinha acabado de gravar no
  `CLAUDE.md` **passaram a ser verificáveis** — e eu fui verificar.

## Os dois números, medidos em `b5a5ea60`

| o que | eu tinha escrito | medido |
|---|---|---|
| vão entre `grep` de declaração e `vitest` | «diferença **fixa de 23**» | **841 declarações × 863 testes = 22.** Não é fixa. |
| diálogos com a classe do painel | (tinha **tirado** o número, por não tê-lo medido) | **quatro**, com arquivo e linha |

- **Os quatro:** `finance/cadastros.tsx` 307 e 1729, `legal/contratos_.$contratoId.tsx` 747,
  `legal/contratos.tsx` 800. ⭐ **E o achado que vale mais que a contagem:** `max-h-[85vh]` sozinho
  aparece em **treze** lugares (Sheets do Pátio, diálogos do Care e do Finance, um `div` na própria
  ficha). **Quem identifica o painel é `max-w-[720px]` junto com `p-0`**, não a altura — que é
  exatamente por que o meu `grep` de 04/09 devolveu seis onde eu esperava quatro.

## O erro, e ele é o mais fino da sessão

- 🔴 **«Diferença fixa de 23» era um número CRUZADO, não medido.** As 824 declarações eu contei; os
  847 testes eu **li do registro**, não de uma execução minha. Cruzar as duas coisas e chamar o
  resultado de «fixo» é montar uma medição que nunca existiu.
- 🔴 **E ele estava dentro do parágrafo que proíbe exatamente isso** — o que diz que o aceite tem
  de pedir a variação sobre base medida. **A regra e a violação na mesma dúzia de linhas.**
- ⚠️ **É o sétimo número não medido meu nesta sessão**, e o segundo dentro do próprio `CLAUDE.md` em
  quinze minutos (o primeiro foi «quatro diálogos», que eu peguei antes de gravar; este passou).
- ⭐ **O que mudou no arquivo:** o parágrafo agora carrega o próprio contra-exemplo — *«este
  parágrafo já errou uma vez, no dia em que foi escrito»* — e fecha com **«número entra medido ou
  não entra — nem entre parênteses»**. Regra com a cicatriz à vista é mais difícil de descartar que
  regra polida.

## O padrão que aparece quando se olha as sete

- **Todas as sete têm a mesma forma:** um número que eu **derivei** (de outro número, de um grep, de
  uma expectativa) apresentado com a mesma confiança de um número que eu **medi**. Nenhuma foi
  invenção — todas foram derivação sem carimbo.
- ⭐ **O carimbo é a correção:** todo número num aceite ou numa regra tem de vir com **onde foi
  medido** (`b5a5ea60`, `04/09 19h55 UTC`, «o `vitest` reporta»). Onde o carimbo não couber, o
  número não devia estar ali.

## Para o Gustavo

```
cd ~/Downloads/m4-repo && git push
```

(Sem `pull --rebase` desta vez, a não ser que o Lovable tenha empurrado algo nos últimos minutos.)

## Pendências

- ⏳ **Push do `21604048`.**
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão do Gustavo.
- ⏳ **O seletor de papel do painel de continuação** — só aparece com arquivo anexado; falta ver.
- ⏳ **Os ~40 ternários de plural do Finance e do Care** — dívida declarada no L90.
- ⏳ **P7** (só a data e o NL) × **P3–P6** (conciliação de dois lados).

