---
data: 2026-09-05 00:30 UTC
titulo: «Nada a somar» parou de ser zero — e o comando de aceite que eu nunca rodei
estado: EM PREVIEW — L89 construído; não publicado, não visto em tela
---

## L89 — duas dívidas fechadas

**856 testes, todos passando. Build exit 0.**

### O padding duplo

**Medido no `ui/dialog.tsx`:** `DialogContent` tem **`p-6`** nas classes base, e o
`ImportarContratoPanel` é `rounded-xl border border-border bg-card **p-4**`. **40 px de padding
e uma caixa com borda dentro de outra caixa.**

⭐ **O `p-0` que o agente pôs no L87 sem declarar estava CERTO** — quem estava fora do padrão
eram os outros três diálogos, e o meu prompt do L82 que os fixou assim. Os quatro agora têm.

### «Nada a somar» ≠ «o total é zero»

`somaValoresMensais` devolvia `number | null` — **dois valores para três situações**, e por isso
uma teve de se disfarçar de outra. Passou a devolver:

```ts
export type SomaMensal =
  | { tipo: "valor"; total: number }
  | { tipo: "nao_sei" }
  | { tipo: "nada_a_somar" };
```

E `textoDaSoma` devolve **`null` para OMITIR o pedaço**, nunca «R$ 0,00/mês».
**Calculado:** a Aricanduva passa a ler `ARI · 1 IPTU`, sem pedaço de valor.

⚠️ **E o teste `«só avulsas dá zero, não null»` — que eu escrevi junto com a função no L81 —
congelava o comportamento errado.** Foi reescrito, com o comentário dizendo o que era. **Teste
escrito junto com a função herda o erro dela.**

### A terceira dívida saiu da lista, depois de medida

`c.campo === "aluguel_mensal"` são **oito** ocorrências, não uma, e são a máquina de
**escalonamento e correção** — âncora dos degraus, alvos dos botões de corrigir, o JSX. ⭐
**Escalonamento é conceito de locação de verdade** (carência, degrau, reajuste); generalizar exige
um `usaEscalonamento` na ficha e uma decisão sobre o que significaria escalonar um IPTU.

**Medido que não causa defeito visível:** na ficha do IPTU, `porNome.get("aluguel_mensal")` é
`undefined` e as condições dão falso — **nada errado renderiza**. ⏳ **É acoplamento latente, não
bug**, e fica registrado como tal, sem prazo.

## 🔴 Erro meu — o QUINTO número errado num aceite, e a causa exata

Escrevi *«espero **quatro** linhas»* para
`grep -rn "max-h-\[85vh\]" src/routes/_authenticated/`. **Voltaram seis** — as quatro do painel
mais `finance/resumo.tsx:420` (outro diálogo) e um `div` em `contratos_.$contratoId.tsx:1102`.

⭐⭐ **A causa, e ela é mais específica que a regra que já está no `CLAUDE.md`:** eu rodei
`grep -rn "DialogContent"` em **dois caminhos** e escrevi no aceite um
`grep -rn "max-h-\[85vh\]"` em **`src/routes/_authenticated/` inteiro**. **Padrão diferente,
escopo diferente — e eu previ o número de um comando que nunca executei.**

> **A regra que falta: o comando do aceite tem de ser EXATAMENTE um que eu rodei. Não um
> parecido.** Estimar o resultado de um comando que se tem à mão é escolher adivinhar.

⭐ **E o agente fez o certo pela terceira vez seguida:** achou seis, **disse que eram seis**,
explicou as duas que não são do painel, e não silenciou o número para caber no meu aceite.

⚠️ **Os cinco números errados meus, nesta sessão:** «espero três linhas» no grep dos diálogos
(eram duas); «espero 852 testes» (eram 853, seis novos e não cinco); «espero 6 itens conferidos»
no ESTACIONAMENTO (são 9 — 6 campos + 3 faixas, e eu tinha escrito no mesmo prompt que a
contagem inclui faixas); «espero quatro linhas» aqui (seis). **Nenhum era estimativa impossível:
os quatro dados estavam a um comando de distância.**

## Pendências

- ⏳ **Publicar o L89.**
- ⏳ **Ver as telas** — L86 (a frase do aviso), L87 («Adicionar documento» na cadeia avulsa),
  L88 (a pergunta antes de reler) e L89 (a legenda da Aricanduva). **Nenhuma foi observada.**
  ⚠️ **A do L88 é obrigatoriamente do Gustavo:** o botão dispara `confirm()`, e diálogo modal
  trava as ferramentas de browser.
- ⏳ **A contagem 843 × 844 do L86** — segue sem explicação.
- ⏳ **`c.campo === "aluguel_mensal"`** — acoplamento latente, sem prazo.
- ⏳ **P3 a P6** do desenho de dois lados.
- ⏳ **P7 — a data e o NL no cadastro do IPTU.** ⭐ Medido hoje: a **Notificação não traz a
  tabela de parcelas nem o desconto à vista** — só o total e a data da 1ª prestação. Isso mora no
  **carnê/boleto**, papel aceito pela categoria e que nenhuma cadeia tem. **Portanto o P7 é só a
  data e o NL.** ⚠️ E a pergunta que fiz ao Gustavo sobre parcelas desiguais estava mal feita:
  nenhum documento que temos preencheria esse campo hoje.
- ⏳ **As 4 perguntas ao suporte do Lovable.**
