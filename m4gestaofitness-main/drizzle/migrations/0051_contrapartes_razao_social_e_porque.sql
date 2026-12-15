-- ════════════════════════════════════════════════════════════════════════
-- 0051 — a razão social da LEPADA, e POR QUE a Padaria nunca aparece.
--
-- 🔴 ESTE ARQUIVO É 0051 E O LIVRO DO BANCO DIZ 0041. É intencional, e o
--    §4.3 do CLAUDE.md manda registrar em vez de esconder.
--
--    Conferi o `_journal.json` antes de escrever e o 41 estava livre. Mas
--    OUTRA SESSÃO tinha aplicado DEZ migrations no banco, todas etiquetadas
--    `0041_*`, sem ainda ter escrito arquivo nenhum aqui — o trabalhista do
--    M4 Legal, das 19h36 às 19h53: as guardas de perfil, as fichas de CLT
--    (a, b, c, d) e de estágio (a, b, c), e os dois gabaritos. O meu foi às
--    20h23.
--
-- ⭐ Critério de desempate: quem aplicou primeiro fica com o número. Dez
--    aplicações viram entre cinco e dez arquivos — não dá para saber quantos
--    antes de eles escreverem —, então este pulou para 0051, bem além do
--    alcance possível deles. Buraco na numeração é barato e o §4.3 já
--    registra um (0019 → 0022); colisão não é.
--    O `supabase_migrations.schema_migrations` continua com a etiqueta
--    `0041_contrapartes_razao_social_e_porque`, porque renomear linha de
--    livro-caixa é o que já custou caro duas vezes neste projeto (07 e
--    08/09) — o conteúdo é o que vale, e ele está aplicado e conferido.
--
-- ⚠️ Conferir o `_journal.json` NÃO BASTA quando outra conversa está rodando:
--    ela aplica no banco antes de escrever o arquivo. A conferência que pega
--    é a do banco:
--      select version, name from supabase_migrations.schema_migrations
--       order by version desc limit 5;
--
-- 🔴 ISTO É `update` DE DADO, não de esquema. O `drizzle-kit` não gera essas
--    sozinho (ele compara estrutura), e sem o arquivo um banco reconstruído
--    volta ao texto antigo — §4.3 do CLAUDE.md.
--
-- ⚠️ E O QUE ELE **NÃO** FAZ: não acrescenta a nota que eu ia escrever. Ela já
--    existia, semeada na `0040`:
--      Padaria → «Empresa do grupo, titular dos financiamentos FGI 2 Milhoes
--                 e FGI 600K.»
--      LEPADA  → «Empresa do grupo, industria ligada a padaria.»
--    Eu investiguei e perguntei ao Gustavo uma coisa que esta própria tabela
--    já respondia. Fica registrado: cadastro que não casa com nada não é
--    convite para investigar do zero — é convite para ler a nota primeiro.
--
-- ── O que muda, e por quê ────────────────────────────────────────────────
--
-- 1. `nome` da LEPADA. Estava «LEPADA», que é apelido, não razão social — e a
--    Padaria, na mesma tabela, já tinha a razão social inteira. Duas linhas,
--    duas convenções. Conferido no registro público em 09/09/2026
--    (brasilapi, CNPJ 31.652.586/0001-00): **LEPADA PRODUTOS ALIMENTICIOS
--    LTDA**, ativa, comércio atacadista de produtos alimentícios.
--    ⭐ Os dois CNPJs passam nos dígitos verificadores, conferido no mesmo dia.
--    ⚠️ Trocar o `nome` NÃO quebra o casamento por nome: `lerContraparte` tenta
--       o `apelido` antes, e ele continua «LEPADA».
--
-- 2. A nota dos dois ganha o fato que faltava — e que vale dinheiro.
--    Medido em 09/09/2026 sobre 11.985 transações: a Padaria dá **zero por
--    CNPJ e zero por nome**. Não é erro de cadastro: ela é TITULAR, e quem
--    RECEBE é a LEPADA. No extrato os dois FGI saem com `complemento =
--    "lepada"` — 11 linhas de R$ 20.189,48 (FGI 600K) e 4 de R$ 66.193,32
--    (FGI 2 Milhões), nenhuma com o CNPJ dela.
--
--    🔴 Consequência para o motor: «lepada» no complemento NÃO identifica
--       contraparte em pelo menos 15 das 90 linhas — identifica um débito de
--       financiamento. Casar «lepada» com «empresa do grupo» estaria errado
--       justamente nas linhas de maior valor. É por isso que `cadastro` e
--       `cronograma` vêm antes de `contraparte` na ordem (`ordem.ts`), e é o
--       par que `PARES_MEDIDOS` guarda com custo de R$ 154.820,40.
--
-- 3. `apelido` da Padaria: «Padaria Rosas de Ouro» → «Padaria Rosa de Ouro».
--    A razão social diz ROSA, singular. Cosmético, e sem efeito no
--    casamento (o `nome` já era exato) — mas é o rótulo que aparece na tela.
-- ════════════════════════════════════════════════════════════════════════

update public.banco_contrapartes
   set nome  = 'LEPADA PRODUTOS ALIMENTICIOS LTDA',
       notas = 'Empresa do grupo, industria de alimentos ligada a padaria. '
            || 'E ELA que RECEBE os debitos dos dois FGI: no extrato os dois saem '
            || 'com complemento "lepada", nunca com o CNPJ da titular. '
            || 'Por isso casar "lepada" com "empresa do grupo" erra nas linhas de '
            || 'maior valor -- ver PARES_MEDIDOS em reconhecimento/ordem.ts.'
 where documento = '31652586000100';

update public.banco_contrapartes
   set apelido = 'Padaria Rosa de Ouro',
       notas   = 'Empresa do grupo, TITULAR dos financiamentos FGI 2 Milhoes e FGI 600K. '
              || 'NAO APARECE NO EXTRATO, e isso e esperado: medido em 09/09/2026 sobre '
              || '11.985 transacoes, zero por CNPJ e zero por nome. Quem recebe os '
              || 'debitos e a LEPADA (31652586000100). Cadastro que casa zero nao e '
              || 'cadastro errado: guarda o CNPJ para o dia em que algo vier com ele.'
 where documento = '46279600000131';
