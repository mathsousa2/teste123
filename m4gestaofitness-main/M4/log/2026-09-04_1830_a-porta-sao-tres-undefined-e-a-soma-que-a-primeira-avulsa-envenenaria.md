---
data: 2026-09-04 18:30 UTC
titulo: A porta do Legal são três `undefined`, e a soma que a primeira cadeia avulsa envenenaria
estado: DESENHADO E MEDIDO — L80 e L81 escritos e entregues, nenhum dos dois construído
---

## As duas provas que o Gustavo pediu, ambas sem escrever no banco

### 1. O bloco `igual` preserva — provado, mas só metade da promessa

- Rodei **em SELECT** a comparação exata que `legal_worker_campo` faz, alimentada com os
  próprios valores das linhas conferidas. **`true` nos 7 campos.** A lógica de preservação
  está certa.
- ⚠️ **Erro meu, corrigido pela medição:** eu tinha dito «as duas cadeias de locação estão
  conferido com 8 campos cada». **Medido: ACADEMIA tem 1 de 8 conferido; ESTACIONAMENTO tem
  6 de 8.** São **sete** conferências, não dezesseis. Afirmei de cabeça o que dava para contar.
- ⏳ **O que continua sem prova:** que uma releitura de verdade devolva os mesmos sete campos.
  Isso é pergunta sobre o modelo, não sobre a função — e nenhum teste garante.

### 2. O `pdftotext` não pode tocar nas cadeias de locação

- Rodei `pdftotext` nas **31 páginas** dos três PDFs de locação (`Contrato Locacao - RDP.pdf`
  18 pág., `Aditivo - RDP.pdf` 5, `Contrato Locacao Estacionamento` 8). **Zero caracteres
  úteis em todas as 31.**
- ⭐ **São digitalizações puras.** O `pdftotext` devolve nada, o worker cai no tesseract sobre
  a mesma imagem renderizada com os mesmos parâmetros, e **o texto sai idêntico**. O risco que
  eu mesmo levantei — «a releitura vai mudar o texto e matar as conferências» — **não existe
  para essas cadeias.**
- ⭐ **Decisão: não vale gastar 7 conferências para testar o que o código já mostra.** O que
  sobra de incerto é deriva do modelo, e ela não se resolve com um experimento destrutivo.

---

## A porta do M4 Legal — o mapa medido

### ⭐ São três `undefined`

```tsx
// nível 1 — unidades
para={linhas.length === 0 ? undefined : { unidade: u.id }}
// nível 2 — categorias
para={linhas.length === 0 ? undefined : { unidade: unidade!, categoria: p }}
// nível 3 — cadeias
<div …>Nenhum contrato enviado.</div>
```

⭐ **A árvore fecha exatamente o nó vazio — que é onde se precisa criar algo.** Escritos quando
não havia porta nenhuma, quando fechar o vazio era honesto.

**Medido no banco:**

| unidade | cadeias | `extras` | papéis no Legal |
|---|---|---|---|
| **Aricanduva (`ari`)** | 0 | 0 | 1 |
| Rio das Pedras (`rdp`) | 3 | 59 | 1 |
| **Taipas (`tai`)** | 0 | 0 | 1 |

⚠️ **Correção ao desenho de 15:15:** ele chama `ari` de «Araraquara». **É Aricanduva.**

⭐ **E o nível 3 já tem unidade e categoria na URL** (`?unidade=ari&categoria=iptu`) — a porta
ali não precisa perguntar nada disso.

### ⭐ O banco e o servidor já aceitam cadeia avulsa

- `legal_contratos.extra_id` é `nullable`, FK `ON DELETE SET NULL`.
- `listContratos` **não** derruba cadeia sem cadastro: busca `extras` só para os ids não nulos.
- `identificador` já cai para `c.titulo` quando não há cadastro.
- **A linha da cadeia (nível 3) já distingue as três situações**, com comentário e tudo:
  `valor` · `«valor não sei»` (tem cadastro, não li) · `«sem cadastro ligado»`.

### 🔴 O defeito que a primeira cadeia avulsa acionaria

```ts
function somaValores(linhas: LinhaContrato[]): number | null {
  for (const l of linhas) { if (l.valorMensal === null) return null; … }
}
```

- **A soma NÃO foi consertada junto com a linha.** A primeira cadeia sem cadastro faria o total
  da unidade — e do consolidado — virar «valor não sei», **não porque não se sabe, mas porque
  não há**.
- ⭐ **É a regra do projeto na forma invertida:** «não sei» ≠ «não há», e **«não tem» também não
  é «não sei»** — não pode apagar um total que está inteiro.
- ⚠️ **É literalmente a pergunta do CLAUDE.md §1:** *«quantas outras têm a mesma forma?»*.
  Alguém consertou a linha; a soma tem a mesma forma e ficou. **Terceira vez neste projeto.**

### O painel: 12 leituras de `cadastro.`, em três grupos

| grupo | linhas | com cadastro | sem cadastro |
|---|---|---|---|
| identidade | 71, 201 | `perfilDoKind(kind)`, `label` | **escolhida, digitado** |
| vínculo | 94, 106, 130, 188, 195, 216 | busca a cadeia viva por `extra_id` | **`null` — nada a buscar** |
| cabeçalho | 443, 445 | descrição · unidade · vigência · valor | **sem vigência nem valor** |

⭐ **O painel já pergunta posição, tipo e descrição** conforme `usaPosicao`/`usaTipo` da ficha,
e já só pergunta quando não há cadeia viva (`perguntaClassificacao`). **O único campo novo é o
Título.**

🔴 **Mais duas frases que dizem «contrato» e o L68 não pegou:** o próprio título do painel
(«Importar contrato · via M4 Legal») e o toast «Falha ao conferir contrato existente».
**Terceira leva.**

---

## Decisão do Gustavo

- **Trava contra cadeia de franquia duplicada:** ⭐ **«Aviso na tela, sem trava.»** O painel
  diz que já existe e deixa criar assim mesmo.
- **Medido, para embasar:** `legal_contratos_posicao_uq` é
  `UNIQUE (unit_id, perfil, posicao) WHERE posicao IN ('primario','secundario') AND status <> 'arquivado'`.
  **Locação já está protegida com ou sem cadastro.** IPTU não tem trava e está certo (um por
  exercício). **Franquia não usa posição e não tinha nada** — e o L81 será a primeira maneira
  de criar uma.
- ⭐ **O aviso vira campo da ficha (`esperaUmaPorUnidade`), não `if (perfil === "franquia")`.**

---

## Os dois prompts, escritos e entregues

### L80 — `prompt_L80_o_painel_deixa_de_conhecer_cadastro.txt`
- **Dois arquivos, refatoração pura.** `cadastro: CadastroResumo` → `destino: DestinoDaCadeia`,
  com `extraId: string | null` e `perfil` vindo pronto de quem chama.
- 🔴 **Aceite ao contrário: «nada muda na tela».** As duas telas do Finance têm de continuar
  idênticas.
- ⭐ **É a convenção do projeto aplicada:** o que muda entre os dois lados vira **campo**, não
  `if` espalhado por 607 linhas.

### L81 — `prompt_L81_a_porta_do_m4_legal.txt`
- **Quatro arquivos e um de teste.** Os três `undefined`; `somaValoresMensais` em
  `contagem.ts` com teste; `esperaUmaPorUnidade` + `avisoDeDuplicata` em `upload.ts`; o campo
  Título e o cabeçalho sem « · » órfão no painel; o botão **Adicionar** e o diálogo no nível 3.
- ⭐ **«Adicionar contrato» e não «Novo contrato»:** «novo» concorda em gênero e a próxima
  categoria pode ser feminina; «adicionar» não concorda com nada. É a regra do §3 do CLAUDE.md.
- ⏳ **Dívida declarada e não consertada:** «Nenhum ${substantivo.um} guardado» — «Nenhum» é
  masculino. Quando existir categoria de substantivo feminino, o gênero vira campo da ficha.
- **Espera 825 testes** (818 + 7).

⚠️ **O L81 depende do L80.** O prompt manda parar se o painel ainda estiver com `cadastro`.

---

## Pendências

- ⏳ **L80 e L81 no Lovable** — escritos, entregues, nenhum construído.
- ⏳ **P2 do desenho:** acrescentar documento a uma cadeia que já existe. Anda sozinho e reusa
  o painel — fica muito barato depois do L80.
- ⏳ **P3 a P7:** o `diretor` no Finance, a tabela de pedidos, as duas telas, a criação do
  cadastro a partir do contrato conferido, a data e o NL no IPTU.
- ⏳ **A releitura de uma cadeia conferida** continua sem prova em produção — e agora, com o
  L79, ela roda a extração sozinha. ⚠️ **Vale considerar um aviso na tela antes de reenviar
  documento de cadeia `conferido`**, dizendo quantas conferências estão em jogo.
- ⏳ **As 4 perguntas ao suporte do Lovable**, escritas e não enviadas.
- ⏳ **Merge do branch `claude/claude-md`** (`9ce4b510`); o §7 ainda traz as impressões de 03/09.
- ⏳ **§8 do desenho:** `indice_reajuste`/`dia_vencimento`; `cadastro_imovel` no Finance; IPTU
  com parcelas desiguais; a árvore agrupando IMÓVEL › ACADEMIA › [Contrato, IPTU].
