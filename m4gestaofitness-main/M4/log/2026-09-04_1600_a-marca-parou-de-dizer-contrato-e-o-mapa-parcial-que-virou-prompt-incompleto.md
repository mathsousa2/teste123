---
data: 2026-09-04 16:00 UTC
titulo: A marca parou de dizer «contrato» — e o mapa parcial que virou prompt incompleto
estado: NO AR EM PREVIEW · L75, L68 e L68b conferidos no diff do MCP
---

## Três prompts, conferidos um a um pelo diff do MCP

**L75 — `69fc6ed8`, «Renomeou label para Imóvel».**
Um arquivo, um hunk, uma linha. ⭐ **Dentro da linha, só o texto entre aspas mudou:**
`locacao:` continua a chave, e `usaPosicao`, `usaTipo`, `kindDoFinance: "locacao"`,
`substantivo`, `papeis` e `papelPrincipal` saíram byte a byte iguais. É isso que garante que
a URL `?categoria=locacao` e os `CHECK` de `legal_contratos` e `legal_gabaritos` continuam
valendo — **o rótulo é de tela, a chave é de banco.**
⏳ O `substantivo` continua `{um: "contrato", muitos: "contratos"}`, então a pasta diz
«Imóvel · 2 contratos». Se for para virar «2 imóveis», é outra decisão.

**L68 — `6a153764`, «Trocou "contrato" para "documento"».**
Três arquivos, 14 textos, e o teste novo com os dez estados. `"O cadastro bate com o papel."`
ficou intacto, como o §4.1 mandava. 🔴 **A troca que mais importava era o botão
«Adicionar aditivo ou anexo» → «Adicionar documento»**: as outras treze diziam uma palavra
imprecisa; essa **oferecia uma ação que não existe na categoria** — IPTU não tem aditivo.

**L68b — `d3b01bb5`, «Corrigiu balão sem contrato».**
Quatro arquivos. `EstadoContrato` ganhou `perfil?` (opcional), `listEstadoPorExtra` passou a
trazê-lo do banco, e nasceu a função pura `avisoSemPrincipal`.

## 🔴 O erro que gerou o L68b, e ele é de método

- **Escrevi o L68 depois de ler o `LegalMarcaBotao.tsx` aos pedaços** — linhas 1-70 e
  178-192 — e afirmei no prompt que eram «catorze textos». **Nunca vi o meio do arquivo.**
- Lá estavam duas frases com o mesmo defeito:
  *«Cadeia sem o contrato principal — só aditivo ou anexo»* e
  *«marque o arquivo como **Contrato** no seletor de papel»*.
- ⭐ **Mapa parcial vira prompt incompleto, e prompt incompleto passa no próprio aceite.**
  O L68 cumpriu tudo que pedia; o que faltava era o pedido.
- ⚠️ **E o teste que eu mandei escrever não pegaria isso:** ele varre `marcaLegal`, e as duas
  frases estavam no JSX do componente. **O teste protege o que foi mapeado, não o que foi
  esquecido.**

## ⭐ A distinção que decidiu o desenho do L68b

**Descrever estado ≠ instruir.**

- As catorze do L68 **descrevem** — «Lendo o documento», «Arquivado no M4 Legal». Para
  descrever, a palavra genérica basta: ninguém vai *fazer* nada com ela.
- 🔴 **As duas do L68b são instrução**: aparecem porque falta algo, e o único trabalho delas
  é dizer o que fazer. *«Marque com o papel principal»* obriga a pessoa a abrir o seletor
  para descobrir qual é — **a frase falha naquilo para que existe.**
- Por isso ali a neutralização (que resolve o §3 do `CLAUDE.md`) **não** era a resposta: o
  nome do papel **é** o conteúdo.

**E a armadilha da concordância se resolveu sem template:** a frase não leva artigo antes do
nome — *«Falta o principal desta cadeia: Notificação»*. «o Contrato» e «a Notificação»
mudariam o artigo. ⭐ **O padrão já existia no mesmo arquivo**: a
`mensagemSePrincipalDuplicado` escreve *«Esta cadeia já tem Contrato — marque este arquivo
como Aditivo, Anexo»*.

## Decisões do L68b que valem ficar escritas

- **`perfil` nasce OPCIONAL no `EstadoContrato`.** Obrigatório quebraria todos os testes que
  hoje montam um estado sem ele — e `marcaLegal` não o usa.
- **Sem categoria, cai no texto neutro.** 🔴 Genérico é pior que específico, mas é muito
  melhor que mentiroso: dizer «Contrato» num IPTU manda a pessoa procurar um papel que não
  existe naquele seletor.
- **A regra saiu do JSX e virou função pura com teste** — mesmo caminho do `contagem.ts`.
  Um dos três testes é arame de tropeço explícito: *o aviso do IPTU não pode dizer «contrato»
  nem «aditivo»*.
- ⭐ **Efeito colateral que serve para outra coisa:** o `EstadoContrato` **passou a saber de
  que categoria a cadeia é**, e isso vinha de graça do banco. Era dívida — é a informação
  mais básica sobre uma cadeia. O agrupamento da árvore por imóvel vai querer isso.

## Estado no fim

- **818 testes** (815 + 3), 75 arquivos. Nenhum teste removido em nenhum dos três diffs.
- 🔴 **Nada disso está em produção** — os três estão em preview.
- ⭐ **Não sobrou string de tela com «contrato» no `LegalMarcaBotao.tsx`**: o que resta é
  tipo (`EstadoContrato`), campo (`semContratoPrincipal`), rota e comentário.

## Pendências

- ⏳ **Publicar** o L75 + L68 + L68b.
- ⏳ **Provar o leitor novo** — o worker está no ar desde 15:20 UTC e **nunca leu nada**. O
  teste que não custa nada é um IPTU: os cadastros `kind='iptu'` de ACADEMIA e ESTACIONAMENTO
  já existem no Finance e o cartão de cada um tem a marca do Legal.
- ⏳ **As 4 perguntas ao suporte do Lovable.**
- ⏳ **Fundir `claude/claude-md`** (`9ce4b510`). ⚠️ Antes, `git pull` — o clone está parado em
  `63ff961b`.
- ⏳ **As decisões do §8** de `M4/Legal_Vinculo_e_Conciliacao_Desenho_2026-09-04.md`.
- ⏳ **P1 e P2 do desenho** — a porta no Legal e o «adicionar documento» na cadeia. Valem
  sozinhos.
