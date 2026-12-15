---
tipo: referencia
area: legal
---

# M4 Legal — não dá pra adicionar aditivo nem reenviar contrato (28/08/2026) — RESOLVIDO

## O sintoma
Depois que uma locação já tem contrato no M4 Legal, **some a única porta de envio de arquivo do app**. Um admin não consegue anexar aditivo, nem reenviar quando a leitura falhou (status `erro`). Confirmado ao vivo no preview: no balão da ACADEMIA ("Conciliado com o contrato · 4 de 4 conferem · 2 documentos · 23 páginas") a única ação era **"Ver a ficha"**.

## A causa exata
O botão não está na tela Cadastros — está no balão do `LegalMarcaBotao`, e quem decide é `marcaLegal()`:

**`src/lib/legal/upload.ts:208`** — `acao: "importar"` só era devolvido no ramo em que **não existe estado nenhum** (`if (!e)`). Os demais status mapeiam assim: `recebido`/`lendo` → `"acompanhar"`; `lido`/`conferido`/**`erro`**/`arquivado` → `"ficha"`. Existiu linha em `legal_contratos`, o botão de envio sumia — inclusive no `erro`.

**`src/components/legal/LegalMarcaBotao.tsx`** tratava `importar` como ramo exclusivo de um ternário: ou o botão de importar, ou acompanhar/ficha. Nunca os dois.

## Não havia outra porta
- `ImportarContratoPanel` é importado em **um único lugar do app**: `src/routes/_authenticated/finance/cadastros.tsx`.
- `/legal/contratos` tem "Reenviar para leitura", mas é `reenviarParaLeitura({ documentoId })` — recoloca na fila um documento que já existe, não sobe arquivo.
- O cartão "Importar contrato" do `EscolherComoCadastrar` é `<div aria-disabled>` "em construção".

## O painel já sabia fazer aditivo — o bug era só o portão
`buscarOuCriarContrato()` reaproveita a cadeia viva; `papelPadrao(i, temContratoVivo)` devolve `"aditivo"`; `textoAreaSoltar(true)` diz "Solte aqui um aditivo ou anexo"; `blocoEstadoCadeia` mostra "Esta locação já tem contrato lido".

## Modelo de dados
- **Aditivo NÃO é linha nova em `legal_contratos`** — é linha nova em `legal_documentos` com `papel = 'aditivo'` e `ordem` incrementada, sob o mesmo `contrato_id`.
- Índices que governam tudo: `legal_contratos_extra_vivo_uq` — `UNIQUE (extra_id) WHERE extra_id IS NOT NULL AND status <> 'arquivado'` (**uma cadeia viva por locação; arquivar libera outra**); `legal_documentos_principal_uq` — `UNIQUE (contrato_id) WHERE papel = 'contrato'`; `legal_documentos_sha_uq` — `UNIQUE (contrato_id, sha256) WHERE sha256 IS NOT NULL`.

## Por que o `erro` NÃO ganhou botão de reenvio
Com cadeia viva, `papelPadrao` marca todo arquivo como `aditivo`; trocar o papel para Contrato na mão bate no `legal_documentos_principal_uq` e a remessa inteira faz rollback; e o mesmo PDF é barrado pelo sha em três camadas (no cálculo ao escolher, na reconsulta antes do upload, e no `legal_documentos_sha_uq`). Todo caminho dá em beco. O reenvio de verdade é o `reenviarParaLeitura`, governado pelo `ocr_status` do **documento** — que o cartão não conhece. Ficou para outra fatia; o balão só ganhou uma linha apontando para a lista do M4 Legal.

## A correção (commit `48851421` — "Corrigiu botão M4 no balão", 28/08 23:08 UTC)
Dois arquivos, como pedido.

**`LegalMarcaBotao.tsx`** — o rodapé virou duas peças independentes:
- **Peça B (envio), sempre renderizada.** Rótulo derivado do estado, primeiro caso que casa: carregando → `Contrato` (desabilitado); sem `est` → `Importar contrato`; `arquivado` → `Importar contrato` (abre cadeia nova, por causa do índice parcial); `semContratoPrincipal` → `Enviar o contrato principal`; qualquer outro → `Adicionar aditivo ou anexo` (secundário).
- **Peça A (ficha/acompanhar), só quando `est` existe.** As duas asserções `est!.contratoId` foram trocadas por guarda `{est && (…)}` — **era isso que derrubaria a tela** se as peças fossem separadas sem guarda (a rota não tem `errorComponent`).
- Estado de carregando neutraliza quatro coisas: título (`Contrato`), frase (`Consultando o M4 Legal…`), botão desabilitado e `ariaLabel` próprio (`M4 Legal: consultando`). Feito sobre o retorno de `marcaLegal`, que ficou intocada.
- No `erro`, linha em letra miúda com link para `/legal/contratos`.

**`cadastros.tsx`** — `const { data: estados = {}, isLoading: carregandoEstados }` e `carregando={carregandoEstados}`. **`isLoading`, não `isPending`**: a consulta tem `enabled: kind === "locacao" && isAdmin`, e no TanStack Query v5 consulta desabilitada fica `isPending: true` para sempre — o botão travaria em "Contrato".

## Conferido ao vivo (preview, 28/08)
- ACADEMIA (conferido): balão mostra **"Adicionar aditivo ou anexo" + "Ver a ficha"**. Clicar no primeiro abre o painel com "Esta locação já tem contrato lido · 2 documentos, 23 páginas" e "Solte aqui um aditivo ou anexo". ✔
- Console: só dois warnings do Radix (`aria-describedby` faltando no `DialogContent`), pré-existentes.
- **Não testado por falta de dado:** locação **sem** contrato — só existem 2 locações no sistema e as duas têm contrato conferido. O caminho `est == null` foi verificado por código (nenhum `est!` restante + guarda no lugar), não por execução. Testar na próxima locação nova.

## Pendências cosméticas (nenhuma é bug, nenhuma veio desta mudança)
- O painel abre com **dois cabeçalhos e dois X**: o `Dialog` de fora em `cadastros.tsx` e o header próprio do `ImportarContratoPanel`.
- No rodapé do balão o botão **secundário aparece acima do primário**.

## Nota de processo — o preview mente por alguns minutos
Depois do build, o host `id-preview--<id>.lovable.app` continuou servindo o bundle antigo por ~10 minutos (chunk `cadastros-kntVmtvU.js`, sem as strings novas), enquanto o repo já estava no commit certo. Não era service worker (não havia nenhum registrado) nem cache do navegador. **Como conferir sem adivinhar:** buscar uma string nova dentro dos chunks `.js` servidos, ou abrir o host fixado no commit — `id-preview-<sha curto>--<id>.lovable.app` — que já serve o build novo (mas é outra origem, então sem sessão).

