---
data: 2026-09-05 01:30 UTC
titulo: O CLAUDE.md aprendeu as cinco regras do dia — e o número que eu quase inventei de novo
estado: COMMITADO LOCAL, falta o Gustavo dar push
---

- **Editado direto no clone do Gustavo** (`~/Downloads/m4-repo`), commit local **`bdacec0c`** sobre
  `ebd7a7cd`. ⚠️ **Falta o `git push`** — o shell da ponte não tem chave SSH (§6).
- **Antes de escrever, medi o alvo:** clone em `main`, árvore limpa, `CLAUDE.md` com **413 linhas**,
  último a tocá-lo foi o meu `fef4216a`. **Ninguém mexeu nele desde ontem.** Foi a regra 3 do §1
  aplicada ao próprio arquivo — a mesma que em 04/09 me impediu de gravar por cima de uma cópia
  velha do contêiner.
- **413 → 470 linhas, +59/−4, e nada além do `CLAUDE.md` mudou.** Estrutura conferida seção por
  seção (§7 do próprio arquivo manda comparar assim, nunca por md5 do arquivo inteiro): **10 seções
  e 10 subseções**, e as **6** consultas SQL do §7 intactas.

## As cinco regras que entraram

1. **§1 — `grep` acha candidato; só a leitura do arquivo afirma defeito.** Com o caso das duas
   guardas corretas que anunciei como defeito, e do filtro que escondeu um caso real.
2. **§1 — a régua do aceite tem de PODER dar a resposta que pede.** «824 linhas de declaração contra
   847 testes, diferença fixa de 23». E a saída: **variação sobre base medida, ou uma régua só.**
3. **§1 — suíte 75 arquivos / 863 testes**, com a data de hoje.
4. **§1 e §6.3 — uma leitura de DOM sozinha não é medição; medição é a que se repete e não muda.**
5. **§6.3 (nova) — medir tela pela ponte do Chrome**: mundo isolado, retorno antes da promise, o
   `<script>` no mundo principal com captador de `confirm` e armadilha de `fetch`, **o controle que
   valida a armadilha**, o diálogo suprimido em aba de segundo plano, e o `document.title` que não
   serve de canal.

**E mais duas correções de arquivo desatualizado:**

- **§6 — o `p-0` obrigatório no `DialogContent`.** A regra listava as classes **sem** ele, e o
  código ganhou `p-0` no L89: a regra estava ensinando o className errado.
- **§7 — impressões digitais remedidas** em 05/09, 01h20 UTC: **os nove valores idênticos** aos de
  04/09. L86–L90 mexeram só em TypeScript.

## O número que eu quase inventei de novo — no arquivo sobre não inventar números

- 🔴 **Escrevi «São quatro diálogos com essa classe (dois em `finance/cadastros.tsx`, um em
  `legal/contratos.tsx`, um na ficha)» e gravei.** Só depois percebi: **eu não medi isso agora.** O
  diff do L89 mostra `cadastros.tsx` ×2 e `contratos.tsx` ×1 — **três**, não quatro — e o clone está
  três commits atrás, então nem dá para conferir ali.
- ⭐ **Troquei a afirmação pela lição que eu tinha medido de verdade:** *«conte antes de afirmar
  quantos são — em 04/09 escrevi “espero quatro linhas” num `grep max-h-[85vh]` que devolveu seis»*.
- ⚠️ **É o sexto número não medido meu nesta sessão, e ele quase entrou no parágrafo que proíbe
  exatamente isso.** A regra que sobrevive: **em texto de regra, prefira o fato medido à contagem
  conveniente**; contagem que não foi medida agora não entra, nem de passagem, nem entre parênteses.

## Para o Gustavo

```
cd ~/Downloads/m4-repo && git pull --rebase && git push
```

⚠️ **O `pull --rebase` é necessário**: o Lovable empurrou pelo menos `48cff3f6` (L89) e `b7dc4114`
(L90) para o `main` depois do `ebd7a7cd`, então o push direto seria recusado.

## Pendências

- ⏳ **Push do `bdacec0c`.**
- ⏳ **O aviso de limites em cadeia sem cadastro** — decisão do Gustavo.
- ⏳ **O seletor de papel do painel de continuação** — só aparece com arquivo anexado; falta ver.
- ⏳ **Os ~40 ternários de plural do Finance e do Care** — dívida declarada no L90.
- ⏳ **P7** (só a data e o NL) × **P3–P6** (conciliação de dois lados).

