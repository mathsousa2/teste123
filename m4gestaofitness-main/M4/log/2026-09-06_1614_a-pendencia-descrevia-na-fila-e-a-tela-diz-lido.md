---
data: 2026-09-06T16:14:00Z
titulo: A pendência dizia «na fila» — medido, a tela diz «Lido», que é pior
estado: DEFEITO MEDIDO E CARACTERIZADO · nada corrigido ainda · pendência registrada estava errada
---

- 🔴 **Quando a extração falha, NENHUMA tela do M4 mostra isso.** A cadeia aparece como
  **«Lido, ainda não conferido»**, com a frase *«O texto foi lido. Nada foi comparado com este
  cadastro»* e um link para a ficha — **uma ficha que nunca foi produzida.**
- ⚠️ **A pendência registrada dizia «a tela rotula `extracao_status='erro'` como *na fila*». Está
  errada, e para o lado ruim.** «Na fila» ao menos manda esperar; **«Lido» manda ir olhar.**
  ⭐ **Pendência anotada sem medir é pendência que descreve um defeito mais brando do que o real** —
  e quem for corrigi-la vai procurar a string errada.

#### A cadeia de causa, medida ponta a ponta

| passo | o que faz |
|---|---|
| `legal_worker_concluir` (fim do OCR) | grava `legal_contratos.status` = `'erro'` se algum documento tem `ocr_status='erro'`, senão **`'lido'`**; e devolve `extracao_status` para `'pendente'` |
| `legal_worker_extrair_pegar` | `'pendente'` → `'rodando'`, e destrava `'rodando'` preso de volta para `'pendente'` |
| `legal_worker_extrair_concluir` | 🔴 grava `extracao_status` = `'ok'` ou `'erro'`, `extracao_fim` e `extracao_erro` — **e NÃO encosta em `status`** |

- ⭐ **São dois campos de estado na mesma linha, e a tela lê só um.** O `status` fala do OCR; o
  `extracao_status` fala da extração da ficha. Uma cadeia pode ter OCR perfeito e extração
  fracassada — e é exatamente esse o caso invisível.
- **Vocabulário do `extracao_status`, medido nas três funções:** `pendente` → `rodando` →
  `ok` | `erro`. Padrão da coluna: `'pendente'`. ⚠️ **Não há check constraint** — qualquer texto
  entra.

#### A prova de que ninguém lê

- `grep` em `src` por `extracao_status`, `extracao_erro`, `extracao_fim`, `extracao_inicio`:
  **zero ocorrências fora do `src/integrations/supabase/types.ts`**, que é gerado.
- O `select` que monta o estado (`contratos.functions.ts:43`) pede
  `id, contrato_id, paginas, ocr_erro` — **nenhum campo de extração**.
- A interface `EstadoContrato` (`upload.ts:281`) tem `status` e `ocrErro`. **Não tem
  `extracaoStatus` nem `extracaoErro`.** As duas funções de tela — `marcaLegal` e
  `blocoEstadoCadeia` — não poderiam distinguir mesmo que quisessem.
- Consumidores das duas funções: `ImportarContratoPanel.tsx`, `LegalMarcaBotao.tsx` e o teste
  `legalPuro.test.ts`.

#### Estado do banco hoje

- **4 cadeias, todas com `extracao_status='ok'`** (2 `conferido`, 2 `lido`). 🔴 **O defeito é
  latente: ninguém o viu porque nenhuma extração falhou ainda.** Ele estreia sem aviso, no primeiro
  contrato que o extrator não conseguir ler.

#### ⭐ É o §3 de novo, na terceira variante

- O §3 caça «não sei» virando «não há». Aqui é pior: **«falhou» virando «pronto»**. A tela não
  omite — ela **afirma** um estado que não aconteceu, e ainda convida a clicar.
- ⭐ **E o §1 se provou de novo:** a pendência estava escrita, parecia medida, e o `grep` pela
  string «na fila» encontrou a linha certa **no lugar errado** (`status === "recebido"`). Só a
  leitura das funções inteiras, mais as três funções do banco, disse o que acontece de verdade.

#### O conserto, se for feito

Quatro arquivos de aplicação e um de teste — não é «tela pequena» como o plano imaginava:

| arquivo | o que muda |
|---|---|
| `src/lib/legal/contratos.functions.ts` | o `select` passa a trazer `extracao_status` e `extracao_erro`; os dois pontos que montam o estado passam a carregá-los |
| `src/lib/legal/upload.ts` — `EstadoContrato` | dois campos opcionais novos |
| `src/lib/legal/upload.ts` — `marcaLegal` | com extração em `erro`, o caso `lido`/`conferido` não pode dizer «Lido» |
| `src/lib/legal/upload.ts` — `blocoEstadoCadeia` | idem, e o `comLink: true` precisa de segunda leitura |
| `src/lib/legal/__tests__/legalPuro.test.ts` | testes novos |

- ⚠️ **Os campos novos entram OPCIONAIS**, pela mesma razão que o `perfil` é opcional: os testes que
  já existem montam `EstadoContrato` sem eles.
- 🔴 **Decisão de texto que não é minha:** o que a tela deve dizer quando OCR deu certo e a extração
  falhou. Não é «Falha ao ler» — o documento FOI lido. É outra coisa, e é o Gustavo quem nomeia.
- ⏳ **Nada foi alterado.** Esta sessão só mediu.

