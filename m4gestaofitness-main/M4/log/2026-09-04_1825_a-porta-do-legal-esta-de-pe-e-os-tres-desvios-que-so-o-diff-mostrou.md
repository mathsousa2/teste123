---
data: 2026-09-04 18:25 UTC
titulo: A porta do M4 Legal está de pé, e os três desvios que só o diff mostrou
estado: NO AR EM PREVIEW — L80, L81 e L82 construídos e conferidos no diff; não publicado
---

## O que entrou

| prompt | o quê | testes |
|---|---|---|
| **L80** | o painel deixa de conhecer «cadastro» e passa a conhecer «destino» | 75 arq · **818** |
| **L81** | a porta: a árvore abre o vazio, botão **Adicionar**, cadeia com `extra_id` nulo | 75 arq · **825** |
| **L82** | conserto do invólucro do diálogo | 75 arq · **825** |

**Build exit 0 nos três.** ⭐ **O 825 é exatamente o previsto** — 818 mais os sete testes novos
(quatro de `somaValoresMensais`, três de `avisoDeDuplicata`).

🔴 **Tudo isto é preview. Nada foi publicado em produção.**

## L80 — conferido no diff do MCP

- `CadastroResumo` → `DestinoDaCadeia`, com `extraId: string | null`, `perfil` vindo pronto e
  `titulo` no lugar de `descricao`.
- Os **12** usos de `cadastro.` trocados; `perfilDoKind` saiu do painel e entrou no
  `cadastros.tsx`; `PerfilContrato` acrescentado ao import de tipos que já existia.
- 🔴 **O `insert`, o `mensagemSePosicaoDuplicada` e o `ehViolacaoUnica` ficaram palavra por
  palavra.** Aceite «nada muda na tela» — cumprido.
- ⭐ O agente usou `destino.extraId!` nos quatro pontos de busca. **Necessário e correto**: o
  campo virou nulável e `buscarCadeiaVivaPorExtra` recebe `string`. O L81 depois embrulhou os
  quatro em `if (!semCadastro)`, que é o que justifica o `!`.

## L81 — conferido no diff, item por item

- `somaValoresMensais` e `ValorDaCadeia` em `contagem.ts`; `esperaUmaPorUnidade` no tipo e nas
  três fichas (`locacao: false` · **`franquia: true`** · `iptu: false`); `avisoDeDuplicata`.
- No painel: `semCadastro`, a guarda do `useEffect` (com `semCadastro` nas dependências), as
  **duas** guardas do `buscarOuCriarContrato`, `titulo: semCadastro ? titulo.trim() :
  destino.titulo`, `faltaTitulo` dentro de `fichaIncompleta`, o campo Título, e o cabeçalho com
  os « · » condicionais.
- Na rota: os **três** `undefined` fora, o comentário «as duas categorias» corrigido para
  **três**, o texto do nível 3 vazio por categoria, `Cabecalho` com `acao`, o botão
  **Adicionar**, o diálogo, e `somaValores` local apagada com as três chamadas trocadas.
- **As duas frases que ainda diziam «contrato»:** o título do painel virou «Enviar documento ·
  via M4 Legal» e o toast virou «Falha ao conferir a cadeia existente».

## 🔴 Os três desvios do L81 — e nenhum apareceu no relatório

O agente escreveu `<DialogContent className="max-w-2xl">` com `DialogTitle` e
`DialogDescription` **visíveis**, em vez da moldura que eu tinha especificado. **Só o diff
mostrou.** Conferido no `src/components/ui/dialog.tsx`:

| desvio | consequência |
|---|---|
| sem `max-h-[85vh] overflow-y-auto` | `DialogContent` **não tem `max-h` por padrão** — o painel é alto e **numa tela baixa não dá para rolar até o botão de enviar**. A porta abre e não dá para atravessar. |
| sem `[&>button.absolute]:hidden` | `DialogContent` renderiza o próprio `<DialogPrimitive.Close className="absolute right-4 top-4">`, e o painel tem o dele — **dois X** |
| `DialogTitle`/`Description` visíveis | **dois cabeçalhos empilhados** dizendo a mesma coisa |

⭐ **A lição de método:** o relatório do agente disse «feito» e listou o que pedi; **os três
defeitos estavam no que ele NÃO mencionou.** É literalmente a §1 do CLAUDE.md — *relatório não
é medição* — e desta vez a medição foi ler o diff do MCP linha a linha.

⭐ **E o conserto já existia no próprio repositório:** os dois diálogos do
`finance/cadastros.tsx` que abrem o mesmo painel já usam a moldura certa. O L82 copiou de lá.

## ⚠️ Erro meu no aceite do L82

- Escrevi: *«Espero **três** linhas — uma do Legal e duas do Finance»* para
  `grep -n "DialogContent className"`. **Voltaram duas.**
- **Medido: não é defeito.** O primeiro diálogo do Finance quebra o atributo em linha própria:

```tsx
        <DialogContent
          className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden"
        >
```

  **O grep não casa com isso.** Eu contei ocorrências de `DialogContent` e escrevi o número
  como se todas estivessem numa linha só.
- ⚠️ **E o agente não sinalizou a diferença** — colou duas linhas onde o aceite pedia três e
  seguiu. **Aceite com número errado ensina o agente a ignorar número.**

## O estado da porta

- 🔴 **Nada disso foi visto em tela ainda.** O caminho a percorrer é
  `/legal/contratos` → **Aricanduva** → **IPTU** → **Adicionar IPTU**.
- **Aricanduva tem 0 cadeias e 0 cadastros no Finance** e, até o L81, **não abria**.
- Se esse caminho andar até o painel, o buraco que o Gustavo apontou de manhã — *«hoje o legal
  não possui opção de incluir pelo legal o contrato»* — está fechado.

## Pendências

- ⏳ **Percorrer o caminho na tela** — a única prova que falta.
- ⏳ **Publicar** — L79, L80, L81 e L82 estão só em preview.
- ⏳ **P2 do desenho:** acrescentar documento a uma cadeia que JÁ existe, na tela dela.
  ⭐ Fica barato agora: `DestinoDaCadeia` ganharia um `contratoId`, e `buscarOuCriarContrato`
  passaria a ter três caminhos — cadeia dada, cadeia por `extra_id`, cadeia nova.
- ⏳ **P3 a P7:** o `diretor` no Finance, a tabela de pedidos, as duas telas, a criação do
  cadastro a partir do contrato conferido, a data e o NL no IPTU.
- ⏳ **A regra 2 do worker consertada não foi registrada no `CLAUDE.md`** — o §7 ainda traz as
  impressões digitais de 03/09, e o branch `claude/claude-md` (`9ce4b510`) segue sem merge.
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`** — com o L79 a extração roda
  sozinha, e conferência cujo valor mudar se perde.
- ⏳ **O aviso de duplicata conta cadeias arquivadas.** É aviso, não trava; dívida conhecida.
- ⏳ **As 4 perguntas ao suporte do Lovable**, escritas e não enviadas.
