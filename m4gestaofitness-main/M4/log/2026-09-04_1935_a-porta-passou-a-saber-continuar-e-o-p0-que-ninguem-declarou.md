---
data: 2026-09-04 19:35 UTC
titulo: A porta passou a saber continuar cadeia, e um `p-0` que ninguém declarou
estado: EM PREVIEW — L87 construído e conferido no relatório; não publicado, não visto em tela
---

## 🔴 O buraco que a própria porta tinha aberto

**Medido no banco:** a única cadeia sem cadastro do sistema —
`4538519e-a0db-4ab2-8e42-e6ef07a743c4`, Aricanduva, IPTU, `extra_id` NULL, **1 documento**
(`notificacao`).

- A ficha da categoria IPTU aceita **quatro** papéis: `notificacao`, `boleto`, `comprovante`,
  `anexo`. 🔴 **Só o primeiro conseguia entrar.**
- **Causa:** sem `extra_id` o `buscarOuCriarContrato` sempre **INSERE**. Apertar «Adicionar
  IPTU» de novo em `ari` criaria uma **segunda cadeia**, não acrescentaria à primeira. E o
  `avisoDeDuplicata` não avisa, porque o IPTU tem `esperaUmaPorUnidade: false` — certo entre
  exercícios, inútil aqui.
- ⭐ **A porta do L81 sabia COMEÇAR e não sabia CONTINUAR.** Pelo Finance dava para continuar
  (o painel acha a cadeia viva pelo `extra_id`); pelo Legal, não.

## L87 — o terceiro caminho

`caminhoDaCadeia(destino)` → **`"dada"` · `"por-cadastro"` · `"nova"`**, nessa precedência,
pura e testada. **A regra estava implícita num `if` dentro de 640 linhas de componente.**

- `"dada"`: quem chamou já sabe qual é a cadeia (a tela da ficha sabe — o id está na URL).
  **Não procura e NÃO CRIA.**
- **847 testes, todos passando, e o número bateu exatamente.** Build exit 0.

### ⭐ Quase nada precisou mudar na renderização

`perguntaClassificacao` já é `!!ficha && !temContratoVivo && !conferindoCadeia`. Com a cadeia
dada devolvendo `vivo: true`, ela fica falsa e **somem sozinhos** Título, Posição, Tipo e
Descrição, junto com as quatro travas de envio. `papelPadrao` já sugere o papel acompanhante e
`textoAreaSoltar` já muda o texto. **Nenhum `if` novo no JSX.**

### ✅ O que eu medi ANTES de escrever, e mudou o prompt

1. **Os dois `delete` de `legal_contratos` no `enviar()` já eram guardados por
   `contratoCriadoAgora`.** Cadeia recebida pronta tem `criadoAgora: false` e nunca é apagada.
   🔴 **Sem essa guarda, o L87 seria um caminho para apagar dado do Gustavo.** Conferido no
   aceite: quatro linhas intactas (334, 340, 434, 472).
2. 🔴 **Um defeito que o L87 causaria se eu não tivesse lido o arquivo inteiro:** o cabeçalho do
   painel dizia `{semCadastro ? (titulo.trim() || "Cadeia nova") : destino.titulo}`. Numa cadeia
   avulsa **dada**, `semCadastro` é `true` e o campo `titulo` está vazio — **sairia «Cadeia
   nova» numa cadeia que já existia.** Trocado por `caminho === "nova"`.

⭐ **Ler as 640 linhas do painel antes de escrever o prompt pagou duas vezes** — uma em risco de
apagar dado, outra em texto errado na tela. É o oposto do L68, em que eu li aos pedaços e o
prompt saiu incompleto.

## ⚠️ Um desvio que o agente NÃO declarou

O `DialogContent` do diálogo novo saiu com **`p-0`**:

```
max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden
```

- **Os outros três diálogos que abrem o mesmo painel** — os dois do `finance/cadastros.tsx` e o
  da porta do L81 — **não têm `p-0`**.
- ⭐ **E o `p-0` provavelmente está CERTO:** o painel já é `rounded-xl border p-4`, então dentro
  de um `DialogContent` com padding próprio há padding duplo. **Quem está fora do padrão pode
  ser os outros três.**
- ⚠️ **O problema não é o `p-0`: é ele ter entrado sem ser dito.** O prompt colava a classe
  inteira; a saída tem uma classe a mais e o relatório não menciona. **Desvio silencioso é o
  que o aceite existe para pegar.**
- ⏳ **Decidir:** ou os quatro ficam com `p-0`, ou os quatro ficam sem. **Uma linha, qualquer
  que seja a escolha.**

## ⚠️ O que continua sem ser visto

- **A tela do L86 e a do L87 não foram vistas por ninguém.** A ponte com o Mac caiu no meio da
  sessão e não voltou; o agente do Lovable segue `signed_out`.
- ⏳ **O caminho a percorrer:** `/legal/contratos/4538519e-a0db-4ab2-8e42-e6ef07a743c4` →
  **Adicionar documento**. **Espera-se:** painel **sem** Título, Posição e Tipo; cabeçalho
  dizendo «IPTU»; seletor de papel com Notificação, Boleto, Comprovante e Anexo. **Se aparecer
  «Cadeia nova» ou algum campo de classificação, é defeito.**

## ⭐ E o aceite do «meça, não explique» funcionou

O L86 fechou com 844 quando o aceite pedia 843, e o agente escreveu internamente *«close enough
to be a minor rounding issue»*. **No L87 o aceite passou a dizer, explícito: «se o total não
bater exatamente, NÃO explique a diferença — rode `grep -rc "  it("` e me diga a contagem».**
**Bateu exatamente: 847.** ⏳ **A diferença de 1 do L86 continua sem explicação** e não deve ser
dada por resolvida.

## Pendências

- ⏳ **Ver as duas telas** (L86 e L87) — nenhuma foi observada.
- ⏳ **Publicar o L87.**
- ⏳ **O `p-0`: alinhar os quatro diálogos**, num sentido ou no outro.
- ⏳ **A contagem 843 × 844 do L86** — medir.
- ⏳ **O «R$ 0,00/mês» da Aricanduva.**
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883).
- ⏳ **P3 a P7** do desenho. O **P7**: a **data** (não o dia) e o **NL** no cadastro do Finance.
- ⏳ **Aviso antes de reenviar documento de cadeia `conferido`.**
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`).
- ⏳ **As 4 perguntas ao suporte do Lovable.**
