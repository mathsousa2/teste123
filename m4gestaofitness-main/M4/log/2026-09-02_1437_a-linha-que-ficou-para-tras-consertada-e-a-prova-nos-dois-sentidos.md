---
data: 2026-09-02 14:37 UTC
titulo: A linha que ficou para trás, consertada — e a prova nos dois sentidos
estado: APLICADO E CONFERIDO EM PREVIEW, falta publicar
---

## O que entrou (L67b, commit `f1b4425`, «Corrigiu import de contrato»)

- **Dois arquivos, exatamente os do escopo** — `ImportarContratoPanel.tsx` e
  `contratos.functions.ts`. **Nenhuma migration, nenhum `upload.ts`, nenhum `types.ts`.**
- 🔴 **A correção do defeito:**
  `const inseriuPrincipal = podeEnviar(papeisInseridos, fichaPapeis.papelPrincipal);` no lugar de
  `papeisInseridos.includes("contrato")`. O comentário virou «Cadeia sem o documento principal da
  categoria fica marcada; a chegada dele limpa a pendência».
- ⭐ **A forma da correção é o que importa:** o bug existia porque **a mesma pergunta era feita duas
  vezes** — uma com a função `podeEnviar`, outra com uma string literal. Trocar a string pela ficha
  teria consertado o sintoma; usar a função que já existe e já tem teste fecha a porta.
- **O painel deixou de deduzir e passou a ler:** `.select("papel, sha256, principal")` e
  `principal: docs.some((d) => d.principal)`. **Os dois tipos locais** do mesmo `useEffect` (o
  `return` do caminho vazio e o cast do `docsRes.data`) ganharam `principal: boolean`.
- **`podeEscolherArquivo` passou a exigir ficha:** `!conferindoCadeia && !enviando && !!ficha`.
- **`removerDocumento` parou de engolir erro:** a leitura do `perfil` subiu para **antes** do
  `storage.remove`, com `if (erroPerfil) throw` e `if (!cadeia) throw`, ambos dizendo «Nada foi
  removido». O `import` dinâmico do `upload.ts` subiu junto.

## A prova, medida — e desta vez nos dois sentidos

- ⭐ **IPTU com a Notificação marcada: o aviso âmbar NÃO aparece.** Troquei o papel para **Boleto** e
  ele apareceu, com a palavra certa: *«Nenhum arquivo marcado como **Notificação**. A cadeia vai
  ficar registrada como **sem documento principal** até ele ser enviado.»* **Testar só um sentido
  teria passado batido antes; é a troca que prova.**
- **Locação intacta:** balão «Conciliado com o contrato · 4 de 4 conferem · 2 documentos ·
  23 páginas»; painel «Já tem documento lido · 2 documentos, 23 páginas», «Solte aqui outro documento
  desta cadeia», seletor **Contrato · Aditivo · Anexo** em **Aditivo**, e **sem aviso âmbar** — a
  cadeia já tem principal, agora sabido **pela coluna**, não pelo papel.
- **A árvore idêntica:** nível 1 com `DOCUMENTOS 2 · ARQUIVOS 3 · 31 páginas lidas · PARA CONFERIR 13
  de 23`, `ARI · nada guardado`, `RDP · 2 contratos · R$ 50.000,00/mês`, `TAI · nada guardado`;
  nível 3 com `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês` e
  `Contrato 13/02/2026 · 8 páginas · R$ 12.000,00/mês`.
- **Banco intocado:** `aditivo/false/1` e `contrato/true/2`.
- ⚠️ **Método, de novo:** para ler o seletor de papel é preciso ter arquivo na lista, então soltei um
  `File` falso de 9 bytes via `DataTransfer` + evento `drop`. **Nada foi enviado** — o SHA roda no
  navegador e o insert só acontece no clique de «Enviar para leitura», que não dei.

## ⭐ A resposta do item 4 do aceite, medida no banco em vez de perguntada

Queria saber se existe outro caminho que insere em `legal_documentos` e não gravaria a coluna
`principal`. **Do lado do servidor a resposta é definitiva:**

```sql
select p.proname,
       case when p.prosrc ~* 'insert\s+into\s+(public\.)?legal_documentos' then 'INSERE'
            when p.prosrc ~* 'update\s+(public\.)?legal_documentos'        then 'atualiza'
            else '-' end
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prosrc ~* 'legal_documentos';
```

- **Nenhuma função INSERE.** As que tocam a tabela só **atualizam**: `legal_worker_concluir`,
  `legal_worker_data_documento`, `legal_worker_pagina`, `legal_worker_paginas`, `legal_worker_pegar`.
- ⭐ **Consequência:** o painel é o único caminho de insert, e ele agora grava `principal`. **A coluna
  não tem como nascer errada.**

## ⚠️ O `!!ficha` é prevenção, não conserto visível

- Conferi **todas as abas** de `/finance/cadastros`: o botão do M4 Legal só existe em
  **Despesas Fixas → Locações** e **Despesas Fixas → IPTUs**. **Investimentos, Financiamentos,
  Entradas Extras e Outras fixas têm zero.**
- **Ou seja: nenhum cadastro sem categoria tem porta de importar hoje**, e o caminho que o `!!ficha`
  fecha é inalcançável. **Registro que a mudança é preventiva** — ela paga quando a próxima categoria
  do Finance ganhar o botão antes de ganhar ficha, que é exatamente como o defeito nasceria.

## ⚠️ Erro meu (método)

- **Li `innerText` com o splash do M4 Finance por cima** e reportei para mim mesmo que a aba
  «Despesas Fixas» mostrava dois botões do M4 Legal. Não mostrava: o DOM antigo ainda estava atrás do
  overlay de carregamento. **É o primo do erro de conferir antes do preview reconstruir — desta vez
  dentro da mesma página.**
- **E eu tinha lido a estrutura das abas errado:** são **dois níveis** —
  `Despesas Fixas · Investimentos · Financiamentos · Entradas Extras` em cima, e
  `Locações · IPTUs · Outras fixas` **dentro** de Despesas Fixas. Meu laço clicava misturando os dois
  níveis e os números não queriam dizer o que eu achava. **Só o screenshot resolveu.** ⭐ **Lição: DOM
  lido às cegas mente sobre layout; uma imagem custa uma chamada.**

## Pendências ao fim

- ⏳ **L66, L67 e L67b não foram publicados** — os três estão conferidos só em preview.
- ⏳ **L68** — as palavras do balão (`LegalMarcaBotao` / `marcaLegal`). O IPTU continua dizendo «Sem
  contrato no M4 Legal» e «Este cadastro ainda não tem contrato guardado». Exige o `perfil` chegar ao
  `EstadoContrato` via `listEstadoPorExtra`.
- ⏳ **Passo 1 do leitor multi-categoria:** migration para `legal_worker_extrair_pegar()` devolver
  `perfil` e `tipo`.
- ⏳ **`legal_gabaritos`** + migrar o gabarito da locação + inserir o do IPTU.
- ⏳ **Cadastrar o IPTU de Taipas no M4 Finance** (`R JOAO CORREA CASTRO, 11-15`, cadastro
  `190.095.0042-9`, exercício 2026, R$ 4.689,00 → 10 × R$ 468,90, Fev–Nov/2026, dia 28).
- ⚠️ **Divergência da RDP em aberto:** o cadastro diz `dueDay: 20`, a Notificação diz 22/02/2026.
- ⏳ IPTU dos estacionamentos (adiado por decisão), franquia sem contrato, trabalhista e prestador
  sem documento e sem categoria.
