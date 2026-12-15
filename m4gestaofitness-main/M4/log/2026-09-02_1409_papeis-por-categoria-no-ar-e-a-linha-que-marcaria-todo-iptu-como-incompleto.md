---
data: 2026-09-02 14:09 UTC
titulo: Papéis por categoria no ar — e a linha que marcaria todo IPTU como incompleto
estado: APLICADO E CONFERIDO EM PREVIEW, falta publicar; L67b escrito
---

## O que entrou (L67, commit `341eae9`, «Substituiu "contrato" por papel»)

- **Migration `0017_legal_documento_principal`** — os três arquivos do Drizzle saíram
  (`.sql`, `meta/0017_snapshot.json`, `meta/_journal.json` com `idx: 17`). O snapshot vem com
  `"tables": {}`, como todos os outros deste projeto.
- **A coluna `legal_documentos.principal boolean not null default false`** nasceu, o backfill pegou
  **exatamente 2 linhas** (`papel = 'contrato'`), e o índice virou genérico:
  `CREATE UNIQUE INDEX legal_documentos_principal_uq ON public.legal_documentos (contrato_id) WHERE principal`.
- ⭐ **O defeito que isso fecha, medido antes:** o índice antigo era
  `WHERE (papel = 'contrato')` — **um IPTU cujo principal é a Notificação não teria trava nenhuma**
  contra duas notificações na mesma cadeia.
- **`PAPEIS` passou de 3 para 7** — `contrato · cof · aditivo · anexo · notificacao · boleto ·
  comprovante` — e a `FichaCategoria` ganhou `papeis: readonly PapelDoc[]` e `papelPrincipal`.
- **Locação:** `["contrato","aditivo","anexo"]`, principal `contrato`.
  **Franquia:** `["cof","contrato","aditivo","anexo"]`, principal **`contrato`** — a COF vem primeiro
  no seletor porque a Lei 13.966/2019 a entrega dez dias antes, mas quem manda na cadeia é o
  contrato. **IPTU:** `["notificacao","boleto","comprovante","anexo"]`, principal `notificacao`.
- **`mensagemSeContratoPrincipalDuplicado` virou `mensagemSePrincipalDuplicado`** e agora monta a
  alternativa a partir da ficha: no IPTU diz «marque como Boleto, Comprovante ou Anexo».
- **`podeEnviar`, `papelPadrao` e `decidirDepoisDaRemocao`** passaram a receber a ficha ou o papel
  principal. Nasceu `papelSecundario(ficha)` — o primeiro papel que não é o principal.
- ⭐ **Os textos do painel viraram neutros, de propósito:** «Já tem documento lido», «Lendo os
  documentos», «Na fila de leitura», «Arraste o documento aqui ou clique para escolher», «Solte aqui
  outro documento desta cadeia». **Razão registrada: em português o gênero muda com a palavra — «o
  contrato lido», «a notificação lida». Template por categoria carregaria concordância, e
  concordância errada é pior que texto genérico.**
- **`listContratos`** passou a tirar o principal da coluna (`meus.find((d) => d.principal)`) e a
  ordem da cadeia da ficha (`pesoPapel` = índice em `PERFIL_FICHA[perfil].papeis`, desconhecido → 99).

## O que eu medi, e não aceitei de relatório

- **Índice, coluna e backfill**, direto no banco: `contrato/true/2`, `aditivo/false/1`, e o
  `indexdef` com `WHERE principal`.
- 🔴 **Testei que o índice morde** com o bloco `DO` em que os dois caminhos levantam exceção — o
  `update` que tentava um segundo principal na cadeia do aditivo devolveu
  `P0001: OK: o indice mordeu`. **Nada foi gravado**, e a releitura confirmou `aditivo/false`.
- **Os quatro outros índices de `legal_documentos` intactos** (`sha_uq`, `ordem_uq`, `fila`, `pkey`)
  e o `legal_contratos_perfil_ck` ainda com as três categorias.
- **Na tela, em preview:** IPTU → ACADEMIA → «Importar contrato» mostra
  **Notificação · Boleto · Comprovante · Anexo** com `notificacao` por padrão, e «Arraste o documento
  aqui ou clique para escolher». Locação → ACADEMIA mostra **Contrato · Aditivo · Anexo** em
  `aditivo`, «Já tem documento lido · 2 documentos, 23 páginas» e «Solte aqui outro documento desta
  cadeia».
  ⚠️ **Método:** para ler o seletor de papel é preciso ter arquivo na lista, então soltei um `File`
  falso de 8 bytes via `DataTransfer` + evento `drop`. **Nada foi enviado** — o SHA é calculado no
  navegador e o insert só acontece no clique de «Enviar para leitura», que não dei.
- **A árvore intacta:** `DOCUMENTOS 2 · ARQUIVOS 3 · 31 páginas lidas · PARA CONFERIR 13 de 23`,
  `ARI · nada guardado`, `RDP · 2 contratos · R$ 50.000,00/mês`, `TAI · nada guardado`, e o nível 3
  com `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês`.
- **O balão do IPTU continua dizendo «Sem contrato no M4 Legal»** — confirmado pelo `aria-label`
  `M4 Legal: sem contrato no m4 legal` nos dois cartões de IPTU. **É feio e é de propósito**: mudar
  aquilo exige o `perfil` chegar ao `EstadoContrato`, e é o L68.

## 🔴 O defeito que sobrou — e por que ele é grave

- **Em `ImportarContratoPanel.tsx`, depois do envio, uma linha ficou com a string crava:**
  `const inseriuPrincipal = papeisInseridos.includes("contrato");`
- **Consequência, traçada linha a linha:** a primeira Notificação de um IPTU dá
  `papeisInseridos = ["notificacao"]` → `inseriuPrincipal = false` → cai no `else if` → grava
  `ficha.pendencias.sem_contrato_principal = true`. **A cadeia nasce marcada como «sem documento
  principal» com o documento principal dentro dela.**
- ⭐ **E a marca nunca sai:** só sumiria com um arquivo de papel literal `contrato`, que o seletor do
  IPTU não oferece mais. **Pendência falsa, permanente, impossível de limpar pela tela.**
- ⚠️ **Ela é lida em três lugares** — o selo da árvore, o `badge` âmbar do balão do Finance e o
  `gritaPorLeitura` do `marcaLegal`. **Todo IPTU passaria a gritar.**
- 🔴 **O pior é a contradição na mesma tela:** o aviso *antes* de enviar já usa a ficha e está certo —
  com a Notificação marcada ele não aparece. A pessoa envia, a tela não reclama, e o banco grava o
  contrário. **A tela e o banco discordam em silêncio.**
- ⭐ **A lição:** o bug existiu porque **a mesma pergunta foi feita duas vezes — uma com a função
  `podeEnviar`, outra com uma string literal**. A correção não é trocar a string pela ficha: é parar
  de fazer a pergunta duas vezes. `podeEnviar(papeisInseridos, fichaPapeis.papelPrincipal)` já
  responde, e já tem teste.

## ⚠️ Erro meu

- **O prompt L67 pediu explicitamente, no item 5.3.1, «procure QUALQUER outro lugar que compare com
  a string `"contrato"`».** O agente respondeu ao pedido e ainda assim deixou esta linha. **Eu
  também não a listei no prompt** — eu tinha mapeado «cinco lugares» e este era um sexto que não
  entrou na minha conta. **Pedir para procurar não substitui ter encontrado.**
- ⚠️ **Alarme falso de fingerprint, quase.** Rodei o md5 das policies com uma formulação diferente da
  original e deu `4a01470…` com **168** policies em vez de `23f0579…` com 21 — cheirava a mudança.
  **Não era:** minha consulta nova varria o banco inteiro. Reconstruí a formulação e as duas bateram
  exatamente. **Registro as consultas agora, para nunca mais confundir bookkeeping com regressão:**
  - **21 policies = `23f0579add3738e6183b05c91d60b871`**
    `md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))`
    em `pg_policies where schemaname='public' and tablename like 'legal%'`
  - **13 `legal_worker_*` = `ce6be47052259f7064adb715cb5edbd7`**
    `md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by proname, args))`
    em `pg_proc` × `pg_namespace` com `nspname='public' and proname like 'legal_worker%'`
  - **Ambos conferidos e intactos depois do L67** — coluna nova não muda policy nem função.

## ⚠️ Duas dívidas menores, medidas no mesmo passe

- **O painel ainda deduz o principal do papel em vez de ler a coluna:**
  `.select("papel, sha256")` e `docs.some((d) => d.papel === fichaPapeis.papelPrincipal)`. O
  `contratos.functions.ts` já lê a coluna. **Duas fontes para o mesmo fato**; hoje concordam porque a
  migration preencheu as duas.
- **`removerDocumento` engole o erro da consulta de perfil:**
  `const { data: perfilDaCadeia } = await …` sem ler `error`, com `?? "locacao"` no fim. Se falhar num
  IPTU, apagar um Boleto marcaria a cadeia como sem principal **com a Notificação lá dentro** — o
  mesmo defeito do item acima entrando por outra porta. **E a consulta roda depois de o arquivo e a
  linha já terem sido apagados**, então lançar ali seria tarde.
- **`fichaPapeis = ficha ?? PERFIL_FICHA.locacao`:** não deixa enviar nada (`liberado` exige
  `!!ficha`), mas o `podeEscolherArquivo` não olha a ficha — dá para soltar arquivo e ler um seletor
  dizendo **Contrato · Aditivo · Anexo** num cadastro sem categoria. ⚠️ **Não é regressão do L67** —
  antes o seletor era hardcoded com as mesmas três palavras. **Dívida antiga que custa um booleano.**

## Arquivos tocados pelo L67 — oito, não seis

- Esperava seis; saíram oito. Os dois a mais: **`src/integrations/supabase/types.ts`** (gerado, três
  hunks, todos só acrescentando `principal: boolean`) e
  **`src/lib/legal/__tests__/legalPuro.test.ts`** (obrigatório — as assinaturas mudaram).
- ⭐ **Os testes novos são bons e cobrem o que importa:** `papelPadrao` do IPTU dando
  `["notificacao","boleto"]`, a franquia exigindo `contrato` e recusando `["cof"]` sozinho,
  `decidirDepoisDaRemocao` com principal `notificacao`, e `mensagemSePrincipalDuplicado` batendo
  `/Boleto, Comprovante ou Anexo/`. **Nenhum deles alcança a linha quebrada — ela mora dentro do
  componente.**

## Pendências ao fim

- ⏳ **L67b escrito e entregue**, não rodado: a linha do `inseriuPrincipal` virando `podeEnviar`, o
  painel lendo a coluna `principal`, o `podeEscolherArquivo` exigindo ficha, e o `removerDocumento`
  lendo o erro do perfil **antes** de apagar qualquer coisa.
- ⏳ **L66 e L67 não foram publicados** — só conferidos em preview.
- ⏳ **L68** — as palavras do balão (`LegalMarcaBotao` / `marcaLegal`), que exigem o `perfil` chegar
  ao `EstadoContrato` via `listEstadoPorExtra`.
- ⏳ **Passo 1 do leitor multi-categoria:** migration para `legal_worker_extrair_pegar()` devolver
  `perfil` e `tipo`.
- ⏳ **`legal_gabaritos`** + migrar o gabarito da locação + inserir o do IPTU.
- ⏳ **Cadastrar o IPTU de Taipas no M4 Finance** (`R JOAO CORREA CASTRO, 11-15`, cadastro
  `190.095.0042-9`, exercício 2026, R$ 4.689,00 → 10 × R$ 468,90, Fev–Nov/2026, dia 28).
- ⚠️ **Divergência da RDP em aberto:** o cadastro diz `dueDay: 20`, a Notificação diz 22/02/2026.
- ⏳ IPTU dos estacionamentos (adiado por decisão), franquia sem contrato, trabalhista e prestador
  sem documento e sem categoria.
