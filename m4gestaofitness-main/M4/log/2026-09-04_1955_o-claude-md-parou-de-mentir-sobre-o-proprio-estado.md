---
data: 2026-09-04 19:55 UTC
titulo: O CLAUDE.md parou de mentir sobre o próprio estado
estado: ESCRITO E ENTREGUE — falta o Gustavo pôr no clone e commitar
---

## Por que era o item mais alavancado

**O arquivo que governa toda sessão futura estava errado em coisas mensuráveis.** Não vago:
errado.

| o que ele dizia | medido em 04/09 |
|---|---|
| «75 arquivos, **814** testes» | **847** |
| policies `legal%` → **22** · `e4775522…` | **23** · `c3cfb4422bf0c14078214d8d9ab68964` |
| funções `legal_worker_*` → **14** · `4b7dbf41…` | **15** · `75aeec1318acd98ceb997be9f4a19ead` |
| «as **11** tabelas `legal_*`» | **12**, todas com RLS |
| impressões digitais de **03/09** | remedidas em **04/09** |

⭐ **O «11 tabelas» eu só achei porque medi para escrever o §7.** Não estava na lista de
pendências de ninguém.

## O que entrou de regra nova — e cada uma saiu de um defeito do dia

**§1 — medir**
- 🔴 **Leia o diff INTEIRO, não o relatório: os defeitos moram no que o agente NÃO menciona.**
  O L81 entregou a lógica perfeita e trocou a moldura do diálogo por conta própria.
- ⭐ Terceira pergunta acrescentada: **antes de escrever prompt, leia o arquivo inteiro.** Ler
  aos pedaços produziu o L68 incompleto; ler as 640 linhas antes do L87 pagou duas vezes.
- 🔴 **Número de aceite não arredonda — e aceite com número errado é pior que aceite sem
  número.** Escrevi «espero três linhas» num grep que só podia devolver duas; três prompts
  depois o agente fechou com «close enough» e **explicou a diferença com um número que não
  mediu**. **Eu treinei o comportamento que depois cobrei.**

**§2 — organização**
- ⭐ **§2.1 «Ninguém conhece campo por nome»**, com o caso medido: `CAMPO_LABEL` tinha três
  rótulos já divergentes do banco, e ninguém notou porque a tela mostrava a cópia.
- 🔴 **§2.2 «Todo campo do gabarito precisa de contraparte DECLARADA»**, com o arame de tropeço
  e a instrução de **não afrouxar o teste — ensinar o campo**.
- A tabela das três camadas agora nomeia `CAMPOS_COMPARADOS` e `SEM_CONTRAPARTE`.

**§3 — verdade**
- 🔴 **§3.1 «não tem» não é «não sei»** — o inverso da regra central, **encontrado três vezes na
  mesma tela** em 04/09.
- ⚠️ **Corte no «neutro ganha»:** vale para texto que **descreve estado**. Texto que **instrui**
  ou que **descreve o que o sistema faz** precisa ser específico — genérico ali falha no único
  trabalho que tem, e errado ali desmente a própria tela. Com a saída: **escolha o verbo sem
  concordância** («Adicionar contrato», não «Novo contrato»).

**§4 — banco**
- ⚠️ **`update` de DADO também vira migration**, e o `drizzle-kit` não gera sozinho — **peça o
  arquivo explicitamente**, senão o banco reconstruído volta ao texto errado.
- ⭐ Assinatura igual → `CREATE OR REPLACE` preserva a ACL; confira mesmo assim.

**§5 — onde as coisas moram**
- ⚠️ **`CLAUDE.md` NÃO existe no sandbox do Lovable** — `read_file` devolve **404**. Medido hoje.
  Ele vive no clone do Mac e no GitHub. **Para atualizá-lo, edite no clone.**
- O comando do deploy da Fly, com o `cd` que faltou hoje.

**§6 — armadilhas**
- ⚠️ **O navegador do agente do Lovable fica `signed_out`** nas rotas `/legal`. **Ele não confere
  tela.** E **medir por outro caminho não é a mesma medição** — o script dele deu
  `{confere:2, diverge:1}` onde a tela diz «4 de 4».
- ⚠️ **`DialogContent` não tem `max-h` nem `overflow-y-auto` e renderiza o próprio X** — a classe
  completa, escrita, para não repetir o defeito do L81.
- 🔴 **§6.1 «contiguidade é do DOCUMENTO, não do flag»**: nenhum modo de extração cola rótulo e
  valor num formulário; trocar o flag troca **quais** campos quebram. **Quem resolve é a
  instrução**, e «uma frase inteira» é linguagem de prosa. De 6/11 para **11/11**.
- ⚠️ **§6.2 «releitura refaz a extração»**, e o bloco `igual` é o que torna isso seguro — com o
  aviso de que campo que voltar diferente perde a conferência.

**§7 — impressões digitais**
- Remedidas, com duas consultas novas: **as 12 tabelas `legal_*` e o RLS**, e **migrations +
  gabarito**.
- ⭐ **Regra nova:** quando um md5 mudar de propósito, **ponha o novo no aceite do prompt
  seguinte**. Um md5 velho no aceite «falha» corretamente e não ensina nada.

## ⚠️ O que falta, e é do Gustavo

1. **Pôr o arquivo em `~/Downloads/m4-repo/CLAUDE.md` e commitar.** A ponte com o Mac caiu no
   meio da sessão e não voltou, então eu não consegui escrever lá.
2. ⏳ **Resolver o branch `claude/claude-md` (`9ce4b510`).** Ele tinha uma reescrita do §7 que
   **esta versão supersede** — o §7 novo está remedido de 04/09. **Abandonar o branch é o
   caminho limpo.**
3. ⚠️ **O clone está velho** em `63ff961b` e precisa de `git pull` antes de qualquer coisa.

## Pendências que seguem abertas

- ⏳ **Ver as telas do L86 e do L87** — nenhuma foi observada por ninguém.
- ⏳ **O `p-0` dos quatro diálogos** — alinhar num sentido ou no outro.
- ⏳ **A contagem 843 × 844 do L86** — medir, não explicar.
- ⏳ **O «R$ 0,00/mês» da Aricanduva.**
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883).
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **P3 a P7** do desenho. O **P7**: a **data** (não o dia) e o **NL** no cadastro do Finance —
  e antes dele uma decisão do Gustavo: **IPTU com parcelas desiguais ou desconto à vista cabe no
  formato de hoje?**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
