---
mes: 2026-09
tipo: prompts-lovable
prompts: 101
projeto_lovable: 1c2e762b-63f1-4805-8381-182789c1c1cb
extraido_em: 2026-09-11
---
# Prompts do Gustavo ao Lovable — 2026-09 · 101
[[LEIA-ME_lovable|índice]]

## [2026-09-01T00:45:59Z] USUÁRIO · main:user#00000000003064#usr:L5P6CXRZ

# A esteira, parte 3 — a devolução na tela

1. **Escopo.** Só o M4 Legal, e só a devolução. Ficam de fora, sem exceção: qualquer arquivo de

   `care/`, `finance/`, `tools/`, `components/ui/`, `components/app/`; qualquer migration;

   qualquer policy, função ou gatilho no banco. **O banco já está pronto** — este prompt só

   consome o que existe.

   Se algo fora disso parecer necessário, **pare e diga** antes de escrever.

2. **Comece mapeando, e me diga o que achou antes de mudar.** Preciso dos nomes reais:

   | o que procurar | como achar |

   |---|---|

   | a tela da lista `/legal/contratos` | tem as colunas `IDENTIFICADOR · UNIDADE · CADASTRO · DOCS · PÁGINAS · STATUS · **SITUAÇÃO** · ENVIADO` |

   | a tela da ficha `/legal/contratos/:id` | tem `ANDAMENTO — N de M conferidos` e `CADASTRO — N de M conferem` |

   | **onde hoje existe o botão "reenviar para leitura"** | chama `reenviarParaLeitura` |

   | onde ficam os botões de corrigir o cadastro | chamam `corrigirCadastro` |

   ⚠️ **Liste os quatro no relatório, com caminho de arquivo**, mesmo que estejam no mesmo

   arquivo. É esse mapa que eu quero ver junto com o resultado.

---

## 3. O que já existe no banco, e que este prompt só usa

| peça | o que faz |

|---|---|

| `legal_devolucoes(documento_id, motivo, devolvido_em, devolvido_por, resolvido_em, resolvido_por)` | aberta = `resolvido_em is null`; no máximo **uma aberta por documento** |

| policy `legal_devolucoes_devolver` | quem confere (admin · diretor · gerente_geral) insere, com `devolvido_por = auth.uid()` |

| policy `legal_devolucoes_ler` | quem enxerga a unidade do documento lê |

| `legal_devolucao_resolver(_documento_id)` | fecha a aberta — **já é chamada** pelo `reenviarParaLeitura` |

| gatilho `legal_correcoes_trava_devolucao` | recusa lançar com devolução aberta na cadeia |

| `check` do `motivo` | entre **10 e 1000** caracteres depois do `btrim` |

4. **A regra de negócio, para a tela contar a mesma história que o banco:** o gerente sobe →

   fica pendente de conferência para o Gerente Geral → depois da conferência, o Diretor lança.

   **Devolver é o contrário de conferir**, e devolução aberta **impede o lançamento**.

---

## 5. O lado do servidor — `src/lib/legal/contratos.functions.ts`

5.1. **`listContratos`** ganha, por contrato, um `temDevolucaoAberta: boolean`. Uma consulta a

mais **em lote** para a tela inteira, no mesmo estilo das que já estão lá — nunca uma por

linha.

5.2. **`listDocumentos`** ganha, por documento,

`devolucao: { motivo: string; devolvidoEm: string } | null` — **só a aberta**.

5.3. **`fichaDoContrato`** ganha

`devolucoesAbertas: Array<{ documentoId: string; papelDocumento: string | null; motivo: string; devolvidoEm: string }>`.

Vazio quando não há.

⚠️ **Trate falha de consulta como as duas já tratadas nessa função** (`mesesFechados`,

`correcoes`): erro vira `null`, e a tela diz *"não sei"* em vez de *"não há"*. **Aqui isso

importa mais que nos outros dois:** dizer "não há devolução" quando na verdade a consulta

falhou é oferecer um lançamento que o banco vai recusar.

5.4. **Uma função de servidor nova**, no mesmo formato das que já existem no arquivo

(`createServerFn` + `requireSupabaseAuth` + `inputValidator` com zod):

```ts

devolverDocumento({ documentoId: string, motivo: string })

```

- `motivo` validado no zod com `.trim().min(10).max(1000)` — **o mesmo limite do `check`**, para

  a pessoa ver o aviso antes de o banco recusar;

- insere em `legal_devolucoes` com `devolvido_por: context.userId`;

- **quem pode é a policy que decide** — não escreva verificação de papel em TypeScript. Se o

  insert for recusado, devolva a mensagem;

- **se o erro for violação da única aberta** (`legal_devolucoes_uma_aberta`), devolva uma

  mensagem própria: *"este documento já está devolvido"*. Erro de índice único cru não diz nada

  a quem está na tela.

6. **Nada mais nesse arquivo muda.** `reenviarParaLeitura` já fecha a devolução e **não é

   tocado**. `conferirCampo`, `corrigirCadastro`, `removerDocumento` e as demais saem idênticas.

---

## 7. As telas

7.1. **Na lista, a coluna `SITUAÇÃO`** — que hoje mostra `—` — passa a mostrar **`devolvido`**

quando `temDevolucaoAberta`. Continua `—` quando não há. Nenhuma outra coluna muda, nenhuma

coluna nova.

7.2. **Onde hoje existe "reenviar para leitura"**, entra ao lado **"Devolver"**, e ele abre um

campo de texto ali mesmo — **não crie diálogo novo, não instale componente**. O campo:

- rótulo que diz o que se espera: *"Por que está voltando? O gerente vai ler isto."*

- **contador visível** de caracteres com o mínimo de 10 — a pessoa tem de saber por que o botão

  está desligado, em vez de descobrir clicando;

- botão de confirmar **desligado** até o motivo ter 10 caracteres depois de tirar os espaços;

- ao confirmar: `toast.success`, e a lista de documentos recarrega.

7.3. **No documento que está devolvido**, ao lado do nome do arquivo: a marca **`devolvido`** e o

motivo, com a data. O motivo é o conteúdo — **não o esconda atrás de um `title` ou de um

tooltip**: quem abre a tela precisa ler por que aquilo voltou sem descobrir que há algo para

passar o mouse em cima.

7.4. **Na ficha**, quando `devolucoesAbertas` não estiver vazio, um bloco de aviso **acima dos

botões de corrigir o cadastro**, dizendo qual documento voltou, o motivo e desde quando — e que

**o lançamento está impedido até isso ser resolvido**.

7.5. **Os botões de corrigir o cadastro ficam desligados** enquanto houver devolução aberta, com

o motivo do impedimento visível. ⭐ **Este é o ponto do prompt inteiro:** o gatilho do banco já

recusa, mas recusar depois do clique é uma armadilha. O Diretor tem de ver **antes**.

7.6. ⚠️ **Quando `devolucoesAbertas` vier `null`** (a consulta falhou), **não** desligue os

botões e **não** diga que não há devolução. Diga que **não foi possível conferir** e deixe o

banco decidir — o gatilho segura de qualquer jeito. Desligar por falha de leitura tranca o

trabalho por causa de um erro de rede.

---

## 8. A cor — leia antes de escolher

8.1. **O M4 Legal não tem paleta semântica.** O acento dele é o azul `#468ADD` de

`src/lib/legal/marca.ts`, e ele é **identidade**, não semântica: azul não quer dizer "atenção".

8.2. **Use o mesmo token semântico que o resto do aplicativo já usa** para aviso — o mesmo que o

`src/components/legal/ImportarContratoPanel.tsx` usa hoje no bloco de "sem contrato principal".

Semântica é **chrome**: atenção, erro e tudo-certo são iguais em todos os módulos do M4; o que

muda por módulo é o acento.

8.3. ⛔ **Não invente cor nova, não escreva hexadecimal na tela, e não use `LEGAL_AZUL` para

estado de atenção.** Já aconteceu uma vez de o acento de um módulo vizinho entrar aqui, e é o

tipo de erro que ninguém percebe até a tela ficar confusa.

8.4. **Diga no relatório qual token você usou** e qual é o valor dele no tema. Quero julgar a

escolha, não descobri-la depois.

---

## O que não pode mudar

9. **Nenhum arquivo de `care/`, `finance/`, `tools/`, `components/ui/` ou `components/app/`.**

10. **Nenhuma migration, policy, função de banco, gatilho, tabela, coluna ou índice.**

11. **Nenhum pacote novo.** Nada de `npm install`, nada de biblioteca de diálogo ou de

    formulário. O que existe basta.

12. **`reenviarParaLeitura`, `conferirCampo`, `corrigirCadastro` e `removerDocumento`** saem com

    a lógica idêntica — só o que a tela mostra muda.

13. **Nenhuma linha de dado** inserida no banco por você. `legal_devolucoes` continua **vazia**

    ao fim; quem cria a primeira devolução sou eu, pela tela.

14. Nenhuma outra coluna, filtro, ordenação ou botão nas duas telas.

## Aceite

15. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita.

    1. **O mapa do item 2:** os quatro lugares, com arquivo e linha.

    2. **O token de cor do item 8.4**, com o valor no tema.

    3. Cole a assinatura e o corpo do `devolverDocumento`.

    4. Cole os campos novos de `listContratos`, `listDocumentos` e `fichaDoContrato` — só as

       linhas novas.

    5. **A trava dos 10 caracteres está nos DOIS lados:** cole a linha do zod e a linha da tela

       que desliga o botão. Se estiverem escritas com números diferentes, **pare** — é a mesma

       regra em dois lugares, e ela tem de sair do mesmo número.

    6. **O caminho da falha:** cole o trecho que trata `devolucoesAbertas` nulo, e diga o que a

       tela mostra nesse caso. **Os botões continuam ligados** — confirme em palavras.

    7. `select count(*) from public.legal_devolucoes;` → **0**.

    8. `select count(*) from pg_policies where schemaname='public' and tablename like 'legal%';`

       → **21**, e nenhuma migration nova em `drizzle/migrations/`.

    9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,

       **pare e explique antes de entregar**.

    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — o ambiente

        commita sozinho a cada turno. Se der vazio, **diga que deu vazio**, não conclua "nada

        mudou"; eu confiro de fora pelo `get_diff`. Liste os arquivos que você editou, um por

        linha, com o que cada um recebeu. **Espero apenas `src/lib/legal/contratos.functions.ts`

        e os dois arquivos de tela do item 2.** Nenhuma migration, nenhum `types.ts` — este

        prompt não muda o esquema.

---

## [2026-09-01T01:04:35Z] USUÁRIO · main:user#00000000003071#usr:BNGTMEUP

# Dois ajustes na devolução — o aviso repetido, e duas consultas que engolem o erro

1. **Escopo.** Dois arquivos, e só eles:

   | arquivo | o que muda |

   |---|---|

   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | **uma linha de lugar** dentro de `acaoDoCampo` |

   | `src/lib/legal/contratos.functions.ts` | tratamento de erro em **duas** consultas de `legal_devolucoes` |

   Nenhuma migration, policy, função de banco ou gatilho. Nenhum `.tsx` além do da ficha.

   Nenhum pacote novo. Nenhuma mudança de texto, cor, ícone ou disposição na tela.

   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O aviso está antes da pergunta errada

Na ficha, hoje:

```ts

function acaoDoCampo(c: CampoFicha, v: Veredito): AcaoCorrigir {

  if (impedidoPorDevolucao) {

    return { tipo: "aviso", texto: "documento devolvido ao gerente — resolva a devolução antes de lançar" };

  }

  if (v.tipo !== "diverge" || !temCadastro) return null;   // ← nunca alcançado quando há devolução

  ...

```

A trava entrou **antes** da linha que decide se aquele campo tem alguma ação. Resultado: com uma

devolução aberta, **todos os oito campos repetem a mesma frase** — inclusive os que conferem e

que normalmente não mostram nada. E o bloco acima dos botões já diz isso uma vez.

3. **A correção é mover, não reescrever.** O `if (impedidoPorDevolucao)` passa para **depois**

do `if (v.tipo !== "diverge" || !temCadastro) return null;`, ficando assim:

```ts

function acaoDoCampo(c: CampoFicha, v: Veredito): AcaoCorrigir {

  if (v.tipo !== "diverge" || !temCadastro) return null;

  if (impedidoPorDevolucao) {

    return { tipo: "aviso", texto: "documento devolvido ao gerente — resolva a devolução antes de lançar" };

  }

  const alvo = alvoDoCampo(c.campo);

  ...

```

**O texto do aviso não muda.** A ordem das outras linhas não muda.

4. ⚠️ **`acaoDoEscalonamento` NÃO muda.** Lá a trava está certa onde está: é um botão só, e o

   impedimento tem de ganhar de qualquer outro aviso. **Não "padronize" as duas.**

---

## 5. Duas consultas descartam o próprio erro

Em `src/lib/legal/contratos.functions.ts`, `listContratos` e `listDocumentos` leem

`legal_devolucoes` assim:

```ts

const { data: devol } = await context.supabase...   // listContratos — sem `error`

const [paginas, devolucoes] = await Promise.all([...]);

for (const d of devolucoes.data ?? []) { ... }      // listDocumentos — `error` ignorado

```

Se a consulta falhar, `data` vem vazio e as duas telas dizem **"não há devolução"** quando a

verdade é **"não consegui saber"**. É o mesmo defeito que a `fichaDoContrato` já evita de

propósito nos meses fechados e no histórico de correções — e que eu mandei evitar lá, mas

esqueci de mandar evitar aqui.

6. **`LinhaContrato.temDevolucaoAberta` passa a `boolean | null`**, e

   **`DocumentoDaCadeia.devolucao`** ganha um irmão: mantenha

   `devolucao: { motivo, devolvidoEm } | null` como está e acrescente

   **`devolucaoDesconhecida: boolean`** — `true` quando a consulta falhou.

   Duas formas diferentes porque o que a tela precisa é diferente: no contrato basta um

   terceiro estado; no documento, a devolução em si continua sendo objeto-ou-nada, e a

   incerteza é um sinalizador à parte.

7. **Na lista, a coluna `SITUAÇÃO`:**

   ```

   temDevolucaoAberta === true   → "devolvido"        (como hoje)

   temDevolucaoAberta === null   → "não sei"          (mesma cor de aviso)

   temDevolucaoAberta === false  → cai no que já existia: "sem contrato principal" ou "—"

   ```

8. **Na linha do documento**, quando `devolucaoDesconhecida` for `true` e não houver

   `devolucao`: onde apareceria a marca `devolvido`, aparece **`não sei`**, na mesma cor.

   **O botão "Devolver" continua ligado** — incerteza não tira ação de ninguém; se já houver

   devolução, o índice único recusa e a mensagem já existe.

9. **Nada mais muda nas duas telas.** Mesma cor, mesmo token, mesmos textos dos outros estados,

   mesma disposição.

---

## O que não pode mudar

10. **Nenhuma migration, policy, função de banco, gatilho, tabela ou coluna.** As **21** policies

    e as **13** funções `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

11. **`devolverDocumento`, `reenviarParaLeitura`, `conferirCampo`, `corrigirCadastro`,

    `removerDocumento`** e as demais funções do arquivo saem com a lógica idêntica.

12. **`fichaDoContrato` continua tratando `devolucoesAbertas` como hoje** — `null` quando falha,

    e a ficha **não** desliga os botões nesse caso. Isso já está certo: **não mexa**.

13. **`MOTIVO_DEVOLUCAO_MIN` e `MAX` não mudam de valor nem de lugar.**

14. **Nenhuma linha de dado.** `legal_devolucoes` continua **vazia**.

15. Nenhum arquivo de `care/`, `finance/`, `tools/`, `components/ui/` ou `components/app/`.

## Aceite

16. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole o `acaoDoCampo` inteiro, como ficou. Quero ver a ordem das duas primeiras linhas.

    2. Cole o `acaoDoEscalonamento` inteiro — para eu confirmar que **não** mudou.

    3. Cole as duas leituras de `legal_devolucoes` de `listContratos` e `listDocumentos`, como

       ficaram, com o tratamento de erro visível.

    4. Cole os tipos novos: a linha de `temDevolucaoAberta` e a de `devolucaoDesconhecida`.

    5. Cole o trecho da coluna `SITUAÇÃO` com os três casos.

    6. **Teste do contrário — o caminho normal não pode ter mudado.** Com `legal_devolucoes`

       vazia e nenhuma consulta falhando: a coluna `SITUAÇÃO` mostra `—` nos dois contratos, e

       a ficha da ACADEMIA mostra os botões de corrigir como antes, **sem** nenhum aviso de

       devolução. Diga o que você viu.

    7. `select count(*) from public.legal_devolucoes;` → **0**;

       `select count(*) from pg_policies where schemaname='public' and tablename like 'legal%';`

       → **21**; nenhum arquivo novo em `drizzle/migrations/`.

    8. `bun run build` e `bun run test` passam — cole o resumo.

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — o ambiente

       commita sozinho a cada turno. Se der vazio, **diga que deu vazio**, não conclua "nada

       mudou"; eu confiro de fora pelo `get_diff`. Espero **exatamente dois**:

       `src/lib/legal/contratos.functions.ts` e

       `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` — mais

       `src/routes/_authenticated/legal/contratos.tsx` **se** a coluna `SITUAÇÃO` e a linha do

       documento estiverem lá. Nenhuma migration, nenhum `types.ts`.

---

## [2026-09-01T01:45:49Z] USUÁRIO · main:user#00000000003076#usr:4EWTC4GI

# A conferência vira função — e o advogado passa a conferir

1. **Escopo.** Uma migration e um arquivo de TypeScript:

   | arquivo | o que muda |

   |---|---|

   | migration nova | 4 funções novas · `legal_pode_conferir` ganha `advogado` · **2 policies saem** |

   | `src/lib/legal/contratos.functions.ts` | 4 funções passam a chamar RPC em vez de `update` |

   Nenhum `.tsx`. Nenhuma tabela, coluna, enum, índice ou gatilho. Nenhum pacote.

   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O problema, e por que a saída é função

O papel `advogado` existe desde 31/08 e **só lê**. Falta ele conferir campo — que é o ofício

dele. Mas dar `update` em `legal_campos` pela policy daria junto o poder de reescrever

`valor_texto` e `trecho`: **o valor lido e a citação que o sustenta.** Policy é por **linha**,

não por coluna, e pelo PostgREST todo mundo chega ao banco como o mesmo usuário — nem permissão

de coluna separa papel.

> **A saída: a conferência inteira passa a ser função `security definer`, que escreve APENAS as

> três colunas de conferência. As duas policies de `update` saem, e `legal_campos` e

> `legal_faixas` ficam só-leitura pelo PostgREST — como `legal_paginas` já é.**

3. **Todo mundo passa pela função, não só o advogado.** Um caminho de escrita, não dois. Dois

   caminhos divergem — é a armadilha 1 do padrão, e já mordeu no remetente do Finance.

---

## 4. As duas regras que precisam MIGRAR junto — e por quê

Hoje elas moram no TypeScript, dentro do `conferirCampo`. Se a escrita virar RPC e elas

ficarem só lá, **qualquer autenticado chama a RPC direto e passa por cima das duas**.

| regra hoje, em TS | o que protege |

|---|---|

| `if (jaConferido && data.valor === undefined) return { ok: true, status: null }` | **reconfirmar sem valor não pode apagar a correção de uma pessoa** |

| `temCitacao()` → *"Sem trecho de origem, este valor só pode ser digitado."* | **a regra D4**: valor sem citação não vira verdade sozinho |

E a definição exata de `temCitacao`, de `src/lib/legal/ficha.ts` — **porte esta, não uma

parecida**:

```ts

return !c.naoEncontrado && !!c.trecho && c.trecho.trim().length > 0;

```

5. **O `acertarStatusDaCadeia` NÃO migra.** Ele recalcula o status da cadeia e continua no

   TypeScript, como hoje. Não é regra de segurança — é derivação — e mexer nele aumentaria o

   prompt sem necessidade.

---

## 6. As impressões digitais de antes

```sql

select md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||

                      coalesce(qual,'')||'|'||coalesce(with_check,''),

                      E'\n' order by tablename, policyname)), count(*)

  from pg_policies where schemaname='public' and tablename like 'legal%';

-- ANTES: 77d1c9075a8f824c37f02af7ae514853 · 21     DEPOIS: 19 (as duas de conferir saem)

```

```sql

select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, p.oid)), count(*)

  from pg_proc p join pg_namespace n on n.oid=p.pronamespace

 where n.nspname='public' and p.proname like 'legal_worker%';

-- antes e depois, igual: ce6be47052259f7064adb715cb5edbd7 · 13

```

7. ⚠️ **Antes de escrever, procure e me diga:** qualquer `.update()`, `.insert()`, `.upsert()`

   ou `.delete()` sobre `legal_campos` e `legal_faixas` em `src/` (busque `from("legal_campos`

   e `from("legal_faixas`). Espero encontrar **quatro**, todas em `contratos.functions.ts`:

   `conferirCampo`, `desfazerConferencia`, `conferirFaixa`, `desfazerConferenciaFaixa`.

   **Se houver uma quinta, PARE e diga qual** — depois do `drop policy` ela quebra em silêncio,

   porque escrita barrada por RLS **não devolve erro**, devolve sucesso com zero linhas.

---

## 8. A migration, inteira. Copie — não reescreva com suas palavras

```sql

-- ---------------------------------------------------------------------------

-- 1. As duas policies de update saem PRIMEIRO.

--    A ordem importa: enquanto elas existirem, acrescentar 'advogado' ao

--    legal_pode_conferir daria a ele update na linha inteira. Tirando antes,

--    o papel novo nasce já sem esse caminho.

--

--    Depois disto, legal_campos e legal_faixas ficam SÓ-LEITURA pelo PostgREST.

--    Toda escrita passa por função nomeada — como legal_paginas já faz.

-- ---------------------------------------------------------------------------

drop policy legal_campos_conferir on public.legal_campos;

drop policy legal_faixas_conferir on public.legal_faixas;

-- ---------------------------------------------------------------------------

-- 2. O advogado entra em quem confere.

--    Agora é seguro: esta função não governa mais nenhuma policy — ela é

--    consultada de dentro das funções abaixo, que escrevem só três colunas.

-- ---------------------------------------------------------------------------

create or replace function public.legal_pode_conferir(_uid uuid, _unit text)

returns boolean language sql stable security definer set search_path to 'public' as $$

  select _unit is not null and public.legal_actor_ativo(_uid) and (

       public.legal_admin_global(_uid)

    or public.legal_tem_papel(_uid,

         array['admin','diretor','gerente_geral','advogado']::public.legal_role[])

  )

$$;

-- ---------------------------------------------------------------------------

-- 3. Conferir um campo.

--    Devolve o `contrato_id` quando gravou, e NULL quando não havia o que fazer

--    — assim quem chamou sabe se precisa recalcular o status da cadeia, sem uma

--    consulta a mais.

--

--    Escreve TRÊS colunas. `valor_texto`, `trecho`, `pagina`, `documento_id`,

--    `confianca` e `observacao` são inalcançáveis por aqui: são a leitura e a

--    citação, e quem as escreve é o worker.

-- ---------------------------------------------------------------------------

create or replace function public.legal_conferir_campo(_campo_id uuid, _valor text default null)

returns uuid language plpgsql security definer set search_path to 'public' as $$

declare c record; _unit text; _confirmado text;

begin

  select k.contrato_id, k.valor_texto, k.conferido_em, k.trecho, k.nao_encontrado

    into c from public.legal_campos k where k.id = _campo_id;

  if not found then raise exception 'campo nao encontrado'; end if;

  _unit := public.legal_unidade_do_contrato(c.contrato_id);

  if not public.legal_pode_conferir(auth.uid(), _unit) then

    raise exception 'sem permissao para conferir neste contrato';

  end if;

  -- Reconfirmar sem valor não pode apagar a correção de uma pessoa.

  if c.conferido_em is not null and _valor is null then

    return null;

  end if;

  -- D4: sem trecho de origem, o valor só pode ser DIGITADO.

  -- Espelha temCitacao() de src/lib/legal/ficha.ts, linha por linha.

  if _valor is null

     and not (not coalesce(c.nao_encontrado, false)

              and coalesce(btrim(c.trecho), '') <> '') then

    raise exception 'sem trecho de origem, este valor so pode ser digitado';

  end if;

  _confirmado := coalesce(nullif(btrim(coalesce(_valor, '')), ''), c.valor_texto);

  if coalesce(btrim(_confirmado), '') = '' then

    raise exception 'este campo nao tem valor para confirmar — digite um';

  end if;

  update public.legal_campos

     set valor_confirmado = _confirmado,

         conferido_em     = now(),

         conferido_por    = auth.uid()

   where id = _campo_id;

  return c.contrato_id;

end $$;

-- ---------------------------------------------------------------------------

-- 4. Desfazer a conferência de um campo. Zera as três, e só as três.

-- ---------------------------------------------------------------------------

create or replace function public.legal_desfazer_campo(_campo_id uuid)

returns uuid language plpgsql security definer set search_path to 'public' as $$

declare _contrato uuid;

begin

  select k.contrato_id into _contrato from public.legal_campos k where k.id = _campo_id;

  if _contrato is null then raise exception 'campo nao encontrado'; end if;

  if not public.legal_pode_conferir(auth.uid(),

        public.legal_unidade_do_contrato(_contrato)) then

    raise exception 'sem permissao para conferir neste contrato';

  end if;

  update public.legal_campos

     set valor_confirmado = null, conferido_em = null, conferido_por = null

   where id = _campo_id;

  return _contrato;

end $$;

-- ---------------------------------------------------------------------------

-- 5. Conferir e desfazer um degrau. Sem valor digitado nesta build — conferir

--    um degrau é dizer "o leitor leu certo", e corrigir é outra conversa.

-- ---------------------------------------------------------------------------

create or replace function public.legal_conferir_faixa(_faixa_id uuid)

returns uuid language plpgsql security definer set search_path to 'public' as $$

declare _contrato uuid;

begin

  select f.contrato_id into _contrato from public.legal_faixas f where f.id = _faixa_id;

  if _contrato is null then raise exception 'degrau nao encontrado'; end if;

  if not public.legal_pode_conferir(auth.uid(),

        public.legal_unidade_do_contrato(_contrato)) then

    raise exception 'sem permissao para conferir neste contrato';

  end if;

  update public.legal_faixas

     set conferido_em = now(), conferido_por = auth.uid()

   where id = _faixa_id;

  return _contrato;

end $$;

create or replace function public.legal_desfazer_faixa(_faixa_id uuid)

returns uuid language plpgsql security definer set search_path to 'public' as $$

declare _contrato uuid;

begin

  select f.contrato_id into _contrato from public.legal_faixas f where f.id = _faixa_id;

  if _contrato is null then raise exception 'degrau nao encontrado'; end if;

  if not public.legal_pode_conferir(auth.uid(),

        public.legal_unidade_do_contrato(_contrato)) then

    raise exception 'sem permissao para conferir neste contrato';

  end if;

  update public.legal_faixas

     set conferido_em = null, conferido_por = null

   where id = _faixa_id;

  return _contrato;

end $$;

```

---

## 9. O TypeScript

Em `src/lib/legal/contratos.functions.ts`, as quatro funções trocam o `update` pela RPC.

**A assinatura de entrada e o formato de saída de cada uma ficam idênticos** — quem chama na

tela não muda.

- **`conferirCampo`** — apaga a leitura prévia do campo, a checagem de `temCitacao` e as duas

  mensagens de erro (agora vêm do banco). Fica: chamar

  `legal_conferir_campo({ _campo_id, _valor })`, e

  - se devolveu `null` → **não gravou** (já estava conferido): devolva `{ ok: true, status: null }`,

    como hoje;

  - se devolveu um `uuid` → chame `acertarStatusDaCadeia(context.supabase, <esse uuid>)` e

    devolva `{ ok: true, status }`.

  - erro da RPC → `throw new Error(<mensagem do banco>)`.

- **`desfazerConferencia`** → `legal_desfazer_campo`, depois `acertarStatusDaCadeia` com o uuid

  devolvido. Saída `{ ok: true, status }`.

- **`conferirFaixa`** → `legal_conferir_faixa`. Saída `{ ok: true }`.

- **`desfazerConferenciaFaixa`** → `legal_desfazer_faixa`. Saída `{ ok: true }`.

10. **`import { temCitacao }` sai de `contratos.functions.ts` se ficar sem uso** — mas

    **`temCitacao` continua existindo em `ficha.ts`**, porque a tela usa para decidir o lote e

    para o `MOTIVO_SEM_CITACAO`. **Não apague a função.**

---

## O que não pode mudar

11. **As outras 19 policies.** Só as duas nomeadas saem.

12. **As 13 funções `legal_worker_*`** e as demais funções `legal_*` de acesso.

13. **`acertarStatusDaCadeia` sai idêntico** — nem uma linha.

14. **Nenhuma linha de dado.** Os 7 campos conferidos continuam 7; as 3 faixas continuam 3.

15. **Nada em `.tsx`.** Nenhuma tela muda de aparência nem de comportamento.

16. **`ficha.ts` sai intocado.**

## Aceite

17. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita.

    1. **O resultado da busca do item 7**, com arquivo e linha.

    2. As duas impressões do item 6, antes e depois. Policies **21 → 19**; worker igual.

    3. `select tablename, count(*) from pg_policies where schemaname='public'

       and tablename like 'legal%' group by tablename order by tablename;` —

       `legal_campos` **1**, `legal_faixas` **1**, o resto igual. Total **19**.

    4. `select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and proname like 'legal_conferir%' or proname like 'legal_desfazer%'

       order by 1;` — as quatro.

    5. **A trava da citação funciona.** Pegue um campo com `trecho` não nulo e um com

       `nao_encontrado = true` (se não houver, **diga que não há**) e mostre que o segundo

       recusa confirmar sem valor digitado, com a mensagem

       `sem trecho de origem, este valor so pode ser digitado`.

    6. **Teste do contrário — o caminho normal continua funcionando.** Numa transação que você

       desfaz, confirme um campo **não conferido** e mostre que ele grava:

       ```sql

       begin;

         select public.legal_conferir_campo(

           (select id from public.legal_campos where conferido_em is null limit 1));

         select count(*) filter (where conferido_em is not null) from public.legal_campos;

       rollback;

       ```

       Tem de sair **8** dentro da transação (eram 7). ⚠️ **Este item vale mais que o anterior:**

       uma trava que barra tudo passa em qualquer teste de "barrou?" e é inútil.

    7. **Reconfirmar não apaga correção:** chame a função num campo **já conferido**, sem valor.

       Tem de devolver **NULL** e não mexer em nada.

    8. **Dado intocado ao fim:** `select (select count(*) filter (where conferido_em is not null)

       from public.legal_campos), (select count(*) filter (where conferido_em is not null)

       from public.legal_faixas), (select count(*) from public.legal_contratos);`

       → **7 · 3 · 2**.

    9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,

       **pare e explique antes de entregar** — um teste que trava o caminho antigo da

       conferência é exatamente o que queremos ver antes de mexer.

    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — o ambiente

        commita sozinho a cada turno; se der vazio, **diga que deu vazio**, não conclua "nada

        mudou". Espero **quatro**: a migration `.sql`, os dois de contabilidade do drizzle

        (`meta/000N_snapshot.json` e `meta/_journal.json`), e

        `src/lib/legal/contratos.functions.ts`. **Mais `src/integrations/supabase/types.ts`**,

        porque funções novas mudam a superfície de tipos. Qualquer outro, explique.

---

## [2026-09-01T02:01:49Z] USUÁRIO · main:user#00000000003081#usr:GASD444M

# O convite do M4 Legal — só o banco. Nenhuma tela, nenhum e-mail.

1. **Escopo.** Uma migration que **acrescenta**: uma tabela, dois índices, duas policies e duas
   funções. **Nada em `src/`** além da regeneração automática de
   `src/integrations/supabase/types.ts`. Nenhuma outra policy, função, tabela ou coluna é
   tocada. Nenhum envio de e-mail, nenhuma rota, nenhum `.tsx`.

   Se algo fora disso parecer necessário, **pare e diga**.

2. **O que este prompt é e o que não é.** É o registro do convite e o ato de aceitá-lo. A tela
   de usuários, o botão de convidar e o envio pelo Resend são o prompt seguinte — o e-mail do
   Legal já existe (`MODULES.legal.mail`) e não muda aqui.

---

## 3. Três coisas do `care_invites` que NÃO devem ser copiadas

Medi a tabela do Care antes de desenhar. Ela funciona, e tem três decisões que aqui ficam
diferentes **de propósito**:

| no Care | no Legal | por quê |
|---|---|---|
| `unit_ids uuid[]` | **`unit_id text`**, uma só | `legal_user_roles.unit_id` é `text` → `units(id)`, e **só o `gerente` é preso a uma unidade**. Um array de `uuid` aqui não casaria com nada — é a armadilha de copiar o Care onde o uso difere |
| `status text` **sem trava**, default `'pending_auth'` | `status` com **`check`** | texto livre está a um `'aceitoo'` de um convite parado num estado que nenhuma tela reconhece |
| nada impede **dois convites abertos** para o mesmo e-mail | **índice único parcial** | dois convites pendentes para a mesma pessoa é ambiguidade sem dono |

4. **E uma quarta diferença: não há etapa de autorização.** O Care tem
   `requires_authorization` porque lá um gerente de unidade convida e o Gerente Geral aprova.
   No Legal, **só a direção convida** (`legal_direcao` = admin e diretor), então não há segundo
   passo. Se um dia o Gerente Geral passar a convidar, a autorização entra — e o desenho abaixo
   comporta, porque o estado já é um campo com `check`.

---

## 5. As impressões digitais de antes

```sql
select md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||
                      coalesce(qual,'')||'|'||coalesce(with_check,''),
                      E'\n' order by tablename, policyname)), count(*)
  from pg_policies where schemaname='public' and tablename like 'legal%';
-- ANTES: 4e3beb34c85f35520865600458b73690 · 19      DEPOIS: 21
```

```sql
select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, p.oid)), count(*)
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'legal_worker%';
-- antes e depois, igual: ce6be47052259f7064adb715cb5edbd7 · 13
```

---

## 6. A migration, inteira. Copie — não reescreva com suas palavras

```sql
-- ---------------------------------------------------------------------------
-- 1. O convite.
--
--    `status` com CHECK e não enum: aqui o estado não é citado por policy
--    nenhuma, então mudar a lista depois é uma linha — sem a restrição do
--    ALTER TYPE, que proíbe usar o valor novo na mesma migration.
--
--    O e-mail é guardado em minúsculas por trava, não por convenção: é a chave
--    que casa o convite com quem aceita, e "Joao@" e "joao@" são a mesma pessoa.
-- ---------------------------------------------------------------------------
create table public.legal_invites (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  display_name  text,
  role          public.legal_role not null,
  unit_id       text references public.units(id) on delete cascade,

  status        text not null default 'pendente',
  convidado_por uuid not null references auth.users(id),
  criado_em     timestamptz not null default now(),

  aceito_por    uuid references auth.users(id) on delete set null,
  aceito_em     timestamptz,
  cancelado_por uuid references auth.users(id) on delete set null,
  cancelado_em  timestamptz,
  motivo        text,

  constraint legal_invites_email_ck
    check (email = lower(btrim(email)) and position('@' in email) > 1),

  constraint legal_invites_status_ck
    check (status in ('pendente','aceito','cancelado')),

  -- A MESMA regra de unidade da tabela de crachás. Escrita de novo aqui porque
  -- o convite tem de nascer coerente com o crachá que vai virar — um convite
  -- de `admin` com unidade produziria um crachá impossível na hora do aceite.
  constraint legal_invites_unit_ck check (
    (role =  'gerente' and unit_id is not null) or
    (role <> 'gerente' and unit_id is null)
  ),

  -- Cada estado carrega o seu carimbo, e só o seu.
  constraint legal_invites_carimbo_ck check (
    (status = 'pendente'  and aceito_em is null and cancelado_em is null)
 or (status = 'aceito'    and aceito_em is not null and aceito_por is not null and cancelado_em is null)
 or (status = 'cancelado' and cancelado_em is not null and cancelado_por is not null and aceito_em is null)
  )
);

-- Um convite ABERTO por e-mail. Parcial: os fechados não contam, então a mesma
-- pessoa pode ser convidada de novo depois, e o histórico inteiro fica.
create unique index legal_invites_um_pendente
  on public.legal_invites (email)
  where status = 'pendente';

create index legal_invites_pendentes on public.legal_invites (status, criado_em desc);

alter table public.legal_invites enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Quem lê e quem convida: só a direção.
--    Não existe policy de UPDATE nem de DELETE — mudar o estado de um convite
--    é ato, e ato passa por função (é a mesma razão da devolução e da
--    conferência: policy é por linha, não por coluna).
-- ---------------------------------------------------------------------------
create policy legal_invites_ler on public.legal_invites
  for select to authenticated
  using (public.legal_direcao(auth.uid()));

create policy legal_invites_convidar on public.legal_invites
  for insert to authenticated
  with check (
        public.legal_direcao(auth.uid())
    and convidado_por = auth.uid()
    and status = 'pendente'
  );

-- ---------------------------------------------------------------------------
-- 3. Cancelar um convite pendente.
-- ---------------------------------------------------------------------------
create or replace function public.legal_convite_cancelar(_id uuid, _motivo text default null)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare _n integer;
begin
  if not public.legal_direcao(auth.uid()) then
    raise exception 'sem permissao para cancelar convite do M4 Legal';
  end if;

  update public.legal_invites
     set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid(),
         motivo = nullif(btrim(coalesce(_motivo, '')), '')
   where id = _id and status = 'pendente';

  get diagnostics _n = row_count;
  return _n > 0;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Aceitar. É a função mais sensível do módulo: ela CRIA CRACHÁ.
--
--    Três travas, e cada uma existe por uma razão:
--
--    · NÃO recebe e-mail por parâmetro. O e-mail vem de auth.users pelo
--      auth.uid() de quem chamou — quem aceita é quem entrou, e ninguém
--      resgata convite alheio digitando o endereço de outra pessoa.
--    · `security definer` porque quem aceita AINDA NÃO TEM crachá: pela policy
--      de legal_user_roles ele não conseguiria inserir a própria linha.
--    · `on conflict do nothing` porque aceitar duas vezes não pode duplicar
--      crachá, e o índice único de legal_user_roles é quem garante.
-- ---------------------------------------------------------------------------
create or replace function public.legal_convite_aceitar()
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _uid uuid; _email text; c record;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado para aceitar o convite'; end if;

  select lower(btrim(u.email)) into _email from auth.users u where u.id = _uid;
  if _email is null or _email = '' then raise exception 'usuario sem e-mail'; end if;

  select i.id, i.role, i.unit_id into c
    from public.legal_invites i
   where i.email = _email and i.status = 'pendente'
   order by i.criado_em desc
   limit 1;
  if not found then raise exception 'nao ha convite pendente do M4 Legal para este e-mail'; end if;

  insert into public.legal_user_roles (user_id, role, unit_id, created_by)
  values (_uid, c.role, c.unit_id, _uid)
  on conflict do nothing;

  update public.legal_invites
     set status = 'aceito', aceito_em = now(), aceito_por = _uid
   where id = c.id;

  return c.id;
end $$;
```

---

## O que não pode mudar

7. **As 19 policies existentes.** As duas novas **somam**, dando 21.
8. **As 13 funções `legal_worker_*`** e as 14 funções `legal_*` que já existem — inclusive
   `legal_conferir_campo` e as três irmãs, criadas no prompt 39.
9. **`legal_user_roles` sai intocada** — nem coluna, nem check, nem policy, nem linha. O
   **1 crachá** continua sendo 1.
10. **Nenhuma linha de dado** em tabela alguma. `legal_invites` nasce **vazia**.
11. **Nada em `src/`** além do `types.ts`. Nenhum `.tsx`, nenhuma rota, nenhum envio.
12. **Nenhum `drop`.**

## Aceite

13. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
    para testar** — prefiro o item em branco com a razão escrita.

    1. As duas impressões do item 5, antes e depois. Policies **19 → 21**; worker igual.
    2. `select tablename, count(*) from pg_policies where schemaname='public'
       and tablename like 'legal%' group by tablename order by tablename;` —
       `legal_invites` **2**, o resto igual. Total **21**.
    3. Nenhuma policy aberta: `select ... where qual='true' or with_check='true';` → **vazio**.
    4. **As travas barram o errado.** Rode cada bloco e diga **qual constraint** nomeou a falha:
       ```sql
       begin;  -- e-mail com maiúscula: falha por legal_invites_email_ck
         insert into public.legal_invites (email, role, convidado_por)
         select 'Fulano@exemplo.com', 'advogado', u.id from auth.users u limit 1;
       rollback;

       begin;  -- admin COM unidade: falha por legal_invites_unit_ck
         insert into public.legal_invites (email, role, unit_id, convidado_por)
         select 'fulano@exemplo.com', 'admin', 'rdp', u.id from auth.users u limit 1;
       rollback;

       begin;  -- gerente SEM unidade: falha pela mesma
         insert into public.legal_invites (email, role, convidado_por)
         select 'fulano@exemplo.com', 'gerente', u.id from auth.users u limit 1;
       rollback;

       begin;  -- status inventado: falha por legal_invites_status_ck
         insert into public.legal_invites (email, role, status, convidado_por)
         select 'fulano@exemplo.com', 'advogado', 'aceitoo', u.id from auth.users u limit 1;
       rollback;

       begin;  -- 'aceito' sem carimbo: falha por legal_invites_carimbo_ck
         insert into public.legal_invites (email, role, status, convidado_por)
         select 'fulano@exemplo.com', 'advogado', 'aceito', u.id from auth.users u limit 1;
       rollback;
       ```
    5. ⚠️ **Teste do contrário — o que prova que as travas não barram tudo.** Este vale mais que
       o item 4: uma trava que recusa tudo passa em qualquer teste de "barrou?" e é inútil.
       ```sql
       begin;
         insert into public.legal_invites (email, role, convidado_por)
         select 'fulano@exemplo.com', 'advogado', u.id from auth.users u limit 1;

         insert into public.legal_invites (email, role, unit_id, convidado_por)
         select 'outro@exemplo.com', 'gerente', 'rdp', u.id from auth.users u limit 1;

         select count(*) as devem_ser_2 from public.legal_invites;
       rollback;
       ```
       **Os dois entram.** Cole o `2`.
    6. **Dois pendentes para o mesmo e-mail não cabem:**
       ```sql
       begin;
         insert into public.legal_invites (email, role, convidado_por)
         select 'fulano@exemplo.com', 'advogado', u.id from auth.users u limit 1;
         insert into public.legal_invites (email, role, convidado_por)
         select 'fulano@exemplo.com', 'gerente_geral', u.id from auth.users u limit 1;
       rollback;
       ```
       O segundo falha por `legal_invites_um_pendente`.
    7. **Aceitar sem convite recusa com a mensagem certa:**
       ```sql
       begin;
         select set_config('request.jwt.claims',
                json_build_object('sub', (select id from public.profiles
                  where lower(email)='medeirosmoreiragustavo@gmail.com'))::text, true);
         select public.legal_convite_aceitar();
       rollback;
       ```
       → `nao ha convite pendente do M4 Legal para este e-mail`.
    8. **Dado intocado:** `select (select count(*) from public.legal_invites),
       (select count(*) from public.legal_user_roles),
       (select count(*) filter (where conferido_em is not null) from public.legal_campos),
       (select count(*) from public.legal_contratos);` → **0 · 1 · 7 · 2**.
    9. `bun run build` passa — cole o resumo.
    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der
        vazio, **diga que deu vazio**, não conclua "nada mudou"; eu confiro de fora pelo
        `get_diff`. Espero **quatro**: a migration `.sql`, os dois de contabilidade do drizzle,
        e `src/integrations/supabase/types.ts`. **Nenhum `.tsx`, nenhum outro `.ts`.**

---

## [2026-09-01T02:08:14Z] USUÁRIO · main:user#00000000003088#usr:4P44IBGP

# Ver uma amostra de qualquer endpoint que responde — texto para colar no Lovable

Cole exatamente o que está entre as linhas.

---

Uma adição em `src/lib/integrations/evo.functions.ts`, `src/lib/integrations/evoCatalogo.ts`

e `src/routes/_authenticated/finance/integracao-evo.tsx`. **Não toca no DRE, no

`AppShell`, no worker do banco, em SQL nem em RLS.** Continua tudo `GET`, só leitura.

## Por que

A sonda mede **se** o endpoint responde. Não mostra **o que** ele responde. Vinte e três

caminhos abriram nas últimas 48 horas e nenhum deles foi lido — não dá para desenhar

auditoria em cima de um código 200.

O `<details>` "Ver o que o EVO respondeu" do `group-branches` já provou o valor: foi ele

que revelou que as filiais vinham aninhadas dentro de grupos, coisa que eu estava

adivinhando errado. **Agora isso vira geral.**

O caso mais urgente é `/api/v1/management/aggregators/checkins/search`. Ele decide se a

conferência de R$ 252 mil por mês de repasse fecha exata ou fica em média — e para isso

é preciso ver se o retorno traz **identificador de usuário** e **plano** por check-in.

## O que fazer

### 1. Uma consulta de amostra, por caminho

Nova função de servidor em `evo.functions.ts`, no mesmo padrão da sonda

(`createServerFn` + `requireSupabaseAuth` + `assertAdmin`):

```ts

evoAmostraCaminho({ unitId: string, path: string })

```

Regras, todas obrigatórias:

- **O `path` tem de estar em `EVO_CATALOGO`.** Se não estiver, recusar. Não aceite caminho

  livre vindo da tela — isso viraria um proxy aberto para qualquer URL.

- **Só `GET`.** Nenhum outro método, em nenhuma hipótese.

- Devolver `{ status, url, corpo }`, com `corpo` = os primeiros **8.000 caracteres** do

  texto da resposta, sem transformar nada. Se cortar, acrescentar `\n… (cortado)`.

- Uma requisição por chamada. Nada de laço.

### 2. Alguns caminhos precisam de janela de data

`/api/v1/receivables` recusa consulta sem filtro de data — e o de check-ins provavelmente

faz o mesmo quando se pede conteúdo de verdade.

Acrescente um campo opcional ao catálogo:

```ts

/** Query extra para a amostra, com {de} e {ate} substituídos por datas ISO. */

amostraQuery?: string;

```

E preencha nestes:

```ts

"/api/v1/receivables"                                  → "receivingDateStart={de}&receivingDateEnd={ate}&take=3"

"/api/v1/management/aggregators/checkins/search"       → "startDate={de}&endDate={ate}&take=3"

"/api/v1/entries"                                      → "registerDateStart={de}&registerDateEnd={ate}&take=3"

```

`{de}` e `{ate}` = os **últimos 30 dias**, formato `YYYY-MM-DD`.

Se o endpoint de check-ins recusar esses nomes de parâmetro, **não adivinhe outros**:

devolva o corpo do erro como está. A mensagem do EVO costuma dizer o nome do campo que

falta, e é isso que a gente precisa ler.

Para os demais caminhos, a amostra usa `?take=3` quando o catálogo já marca `take: true`,

e nenhuma query quando marca `false`.

### 3. Na tela

No mapa "O que esta chave enxerga", cada linha que responde (`2xx`, e também `400` —

porque o corpo do 400 é informativo) ganha um botão discreto **"ver amostra"** à direita

do código.

Ao clicar, abre um `<details>` embaixo da linha com:

- a URL exata que foi chamada, em `<code>`;

- o status;

- o corpo num `<pre>` rolável, `max-height: 24rem`, `white-space: pre-wrap`.

Um de cada vez: enquanto uma amostra está carregando, os outros botões ficam

desabilitados — o limite de 40 requisições por minuto é compartilhado pelas três chaves.

Linhas em `403`, `404` e `500` **não** ganham o botão. Não há o que amostrar.

---

## O que NÃO fazer

- **Nenhum método que não seja `GET`.** Nem POST, nem PUT, nem DELETE.

- **Não aceite `path` fora do `EVO_CATALOGO`.** A validação é no servidor, não na tela.

- Não grave a amostra em lugar nenhum — nem em tabela, nem em cache persistente. É para

  ler na hora.

- Não mexa na sonda, no catálogo de caminhos, nos rótulos, no espaçamento de requisições

  nem na retomada por lote.

- Não mexa na importação de recebíveis, no `evo_deposit_dump`, no `evo_sales_dump` nem no

  filtro por `idBranchMember`.

- Não mexa no `AppShell`, no DRE, no worker do banco, em SQL nem em RLS.

- Sem emoji.

## Como conferir

1. Rodar a sonda na **Rio das Pedras** e clicar em **ver amostra** na linha

   `/api/v1/management/aggregators/checkins/search`. Tem de aparecer a URL chamada, o

   status e o corpo — seja o JSON dos check-ins, seja a mensagem de erro dizendo qual

   parâmetro falta.

2. O mesmo em `/api/v2/employees` e `/api/v1/payables`: corpo visível.

3. Em `/api/v1/receivables`, que responde 400 sem data: com a janela de 30 dias, a amostra

   tem de vir **200** com até 3 linhas.

4. Nas linhas em 403 **não** existe botão de amostra.

5. Na aba Rede do navegador, **nenhuma requisição que não seja GET**.

6. Chamar `evoAmostraCaminho` direto no servidor com um `path` que não está no catálogo é

   **recusado**.

---

## [2026-09-01T02:20:40Z] USUÁRIO · main:user#00000000003094#usr:MSKOJKJA

# O convite do M4 Legal, ponta a ponta — convidar, receber, aceitar

1. **Escopo.** O ciclo do convite, e nada além dele:

   | arquivo | o que faz |

   |---|---|

   | `src/lib/modules/registry.ts` | **uma linha**: `MODULES.legal.invitePath` |

   | `src/lib/legal/acesso.functions.ts` | **novo** — convidar, listar, cancelar, reenviar |

   | a rota `/legal/convite` | **nova** — a tela de aceite, reusando o componente que já existe |

   | a rota `/legal/usuarios` | **nova** — quem tem crachá e quais convites estão pendentes |

   Nenhuma migration, policy, função de banco, tabela ou coluna — **o banco já está pronto**

   (prompt 40). Nenhum arquivo de `care/`, `finance/` ou `tools/`. Nenhum pacote novo.

   Se algo fora disso parecer necessário, **pare e diga**.

2. ⛔ **NÃO envie e-mail de teste para ninguém.** Nem para você, nem para endereço inventado,

   nem para o meu. O primeiro convite de verdade quem manda sou eu, pela tela. Se um item do

   aceite precisar de um envio para ser verificado, **deixe o item em branco com a razão**.

---

## 3. Comece mapeando, e me diga o que achou antes de escrever

| o que procurar | por quê |

|---|---|

| **onde o Finance monta o link do convite** (uso de `montarLinkConvite` de `src/lib/auth/conviteToken.ts`) | é o formato certo — **item 4** |

| **onde o Finance/Care chama `generateLink`** e qual propriedade usa | preciso do nome exato da propriedade do token |

| **como `/finance/convite` usa `src/components/app/InviteAccept.tsx`** | a tela de aceite do Legal **reusa esse componente**, não escreve outro |

| `src/lib/shared/inviteEmail.ts` — a assinatura de `buildInviteEmail` | o e-mail vem daí, montado da ficha |

⚠️ **Liste os quatro com arquivo e linha no relatório.**

---

## 4. 🔴 A regra que mais importa neste prompt: o link NÃO é o do Supabase

O endpoint `/auth/v1/verify` **consome o token no PRIMEIRO GET, de quem quer que seja** —

e pré-visualização de WhatsApp e varredura de segurança da Microsoft abrem links **antes da

pessoa**. O convite morre antes de chegar.

Está escrito no cabeçalho de `src/lib/auth/conviteToken.ts`, e o Finance já resolveu: o que

circula é **um endereço nosso**, carregando um parâmetro só — `?c=<tipo>.<hashed_token>` — e

**só o clique gasta o token**.

> ⛔ **NÃO mande `properties.action_link` no e-mail.** Use o `hashed_token` de `generateLink` e

> monte a URL com `montarLinkConvite(origin, hashedToken, tipo, "/legal/convite")`.

>

> ⚠️ **Se a propriedade do token não vier na resposta do `generateLink`, PARE e diga** — não

> caia de volta no `action_link`. Um link que morre em pré-visualização só aparece quando

> alguém reclama que não recebeu.

5. **O `type` do link:** `invite` para quem não tem conta; se o `generateLink` recusar por

   e-mail já registrado, cai para `magiclink` — é o que o Care já faz, e essa parte dele está

   certa. **Mantenha os dois tipos**, porque `montarLinkConvite` os distingue e um link

   truncado de `invite` viraria um `magiclink` que sempre falha.

---

## 6. O registry

```ts

// MODULES.legal

invitePath: "/legal/convite",

```

Só isso. `mail`, `brand`, cores, `loginPath` e `rolesTable` **não mudam** nesta linha.

---

## 7. `src/lib/legal/acesso.functions.ts` — novo

Todas com `createServerFn` + `requireSupabaseAuth`, no mesmo formato de

`src/lib/legal/contratos.functions.ts`.

7.1. **`listarAcessoLegal()`** devolve duas listas:

- **quem tem crachá**: de `legal_user_roles` — `userId`, `nome`, `email`, `role`, `unitId`,

  `unitName`, `criadoEm`;

- **convites pendentes**: de `legal_invites` onde `status = 'pendente'` — `id`, `email`,

  `displayName`, `role`, `unitId`, `unitName`, `criadoEm`, e o **nome de quem convidou**.

⚠️ **Para ler `profiles`, use o cliente da sessão.** Se a RLS de `profiles` não deixar,

**PARE e me diga** — **não** troque pelo `supabaseAdmin` por conta própria. Quem lê esta tela

já é `legal_direcao`, mas ler perfil de terceiro é decisão minha, não sua.

7.2. **`convidarParaLegal({ email, displayName, role, unitId })`**

- zod: `email` normalizado para **minúsculas** com `.trim().toLowerCase()`, `displayName`

  opcional, `role` entre os seis do enum, `unitId` opcional;

- **a regra da unidade é a mesma do banco**: `gerente` exige `unitId`; qualquer outro papel

  exige `unitId` ausente. Recuse antes com mensagem clara, para a pessoa não descobrir pelo

  `check`;

- **insere em `legal_invites` pelo cliente da sessão** — quem autoriza é a policy

  `legal_invites_convidar`, **não** um `if` em TypeScript;

- se o insert falhar por `legal_invites_um_pendente`, devolva

  *"já existe um convite pendente para este e-mail"*;

- gera o link (item 4), monta o e-mail com `buildInviteEmail` a partir de

  **`MODULES.legal.mail`**, e envia pelo Resend — `from: MODULES.legal.mail!.from`,

  `reply_to` do e-mail de quem convidou;

- ⚠️ **se o envio falhar depois de o convite estar gravado**, o convite fica `pendente` e a

  mensagem tem de dizer isso: *"o convite foi registrado, mas o e-mail não saiu — use

  Reenviar"*. **Não apague o convite** e **não finja que deu certo**.

7.3. **`cancelarConviteLegal({ conviteId, motivo })`** → chama a RPC

`legal_convite_cancelar`. Se devolver `false`, o convite não estava pendente: diga isso.

7.4. **`reenviarConviteLegal({ conviteId })`** — só para `status = 'pendente'`. Gera link novo

e reenvia. **Não cria convite novo.**

8. ⛔ **Nenhuma dessas funções escreve em `legal_user_roles`.** Crachá nasce **só** por

   `legal_convite_aceitar()`, que já existe e já foi conferida. Se alguma tela ou função

   parecer precisar inserir papel direto, **pare e diga**.

---

## 9. A rota `/legal/convite` — a tela de aceite

**Reusa `src/components/app/InviteAccept.tsx`**, como `/finance/convite` faz. As cores vêm de

`MODULES.legal.brand`, que já existe. **Não escreva outra tela de aceite, não copie a do

Finance, não invente cor.**

O que ela faz de diferente do Finance, e é o essencial: **depois do resgate do token bem

sucedido, chama a RPC `legal_convite_aceitar()`** — é ela que cria o crachá. Só então manda a

pessoa para `/legal/contratos`.

10. **Se a RPC recusar** (*"nao ha convite pendente…"*), a tela diz que o convite não é válido

    para aquele endereço e **não** manda a pessoa para dentro. Entrar sem crachá levaria a uma

    tela vazia sem explicação.

---

## 11. A rota `/legal/usuarios` — a tela de acesso

Mesma casca das telas do Legal que já existem (`/legal/contratos`): cabeçalho do módulo, mesmo

container, mesmas linhas divididas. **Sem invenção visual.**

- **Quem tem acesso** — nome, e-mail, papel, unidade (ou "todas as unidades"), desde quando.

- **Convites pendentes** — e-mail, papel, unidade, quem convidou, quando; e por linha,

  **Reenviar** e **Cancelar**.

- **Convidar** — e-mail, nome, papel, e o seletor de unidade que **só aparece quando o papel é

  `gerente`**. Botão desligado enquanto faltar campo.

- **Estados semânticos pela regra de 01/09** (`M4/Legal_Paleta_Semantica_2026-09-01.md`):

  atenção usa o token de aviso do aplicativo; o azul do Legal é **ação**, nunca estado. ⛔ Nada

  de hexadecimal escrito na tela.

- Se a lista vier vazia, diga em uma frase o que isso significa — nunca uma área em branco.

12. **Quem chega em `/legal/usuarios` sem ser direção** vê a mesma recusa que o resto do módulo

    já dá — não uma tela em branco, não um erro cru.

---

## O que não pode mudar

13. **Nenhuma migration, policy, função de banco, tabela, coluna ou índice.** As **21** policies

    e as **13** funções `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

14. **`contratos.functions.ts` sai intocado.** As telas de contratos e a ficha também.

15. **`inviteEmail.ts`, `conviteToken.ts` e `InviteAccept.tsx` saem intocados** — são

    compartilhados; mexer neles mexe no Care e no Finance. Se algum precisar mudar para o Legal

    caber, **PARE e diga qual e por quê**.

16. **Nada de `care/`, `finance/`, `tools/`, `components/ui/`.**

17. **Nenhuma linha de dado.** `legal_invites` continua **vazia**, `legal_user_roles` com **1**.

18. **Nenhum e-mail enviado** (item 2).

## Aceite

19. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita. Vários itens aqui só se

    verificam enviando, e **enviar está proibido**: nesses, escreva o código e diga que não

    testou.

    1. **O mapa do item 3** — os quatro, com arquivo e linha.

    2. ⭐ **Cole o trecho que monta o link do convite.** Quero ler com meus olhos que ele usa

       `montarLinkConvite` e **não** `properties.action_link`. Diga também o nome exato da

       propriedade de onde saiu o token.

    3. Cole um exemplo da URL montada, com o token trocado por `XXX` — quero ver o formato

       `https://…/legal/convite?c=invite.XXX`.

    4. Cole o trecho que monta o e-mail. Tem de sair de `MODULES.legal.mail` por

       `buildInviteEmail`. **Zero cor, zero HTML de template escrito à mão.**

    5. Cole o trecho de `/legal/convite` que chama `legal_convite_aceitar()`, com o que

       acontece quando ela recusa.

    6. **Busque em `src/` por escrita em `legal_user_roles`** (`from("legal_user_roles`).

       Espero **nenhuma**. Se houver, **pare e diga onde**.

    7. **A regra da unidade está nos dois lados:** cole a validação do TypeScript e diga qual

       `check` do banco ela espelha.

    8. **Teste do contrário:** com `legal_invites` vazia, `/legal/usuarios` carrega, mostra o

       seu crachá de `admin` na lista de acesso e a lista de convites vazia com a frase de

       vazio. Diga o que viu.

    9. `select count(*) from public.legal_invites;` → **0**;

       `select count(*) from public.legal_user_roles;` → **1**;

       `select count(*) from pg_policies where schemaname='public' and tablename like 'legal%';`

       → **21**; nenhum arquivo novo em `drizzle/migrations/`.

    10. `bun run build` e `bun run test` passam — cole o resumo.

    11. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

        vazio, **diga que deu vazio**. Espero: `registry.ts`, `acesso.functions.ts` (novo), as

        duas rotas novas, e o que a geração de rotas do TanStack atualizar sozinha. **Nenhuma

        migration, nenhum `types.ts`** — este prompt não muda o esquema.

---

## [2026-09-01T03:57:11Z] USUÁRIO · main:user#00000000003100#usr:D4J5BARG

# O menu do usuário passa a vir da ficha do módulo

1. **Escopo.** Dois arquivos, e só eles:

   | arquivo | o que muda |

   |---|---|

   | `src/lib/modules/registry.ts` | um tipo novo e o campo `menu` nas cinco fichas |

   | `src/components/app/AppShell.tsx` | o menu do usuário passa a ler a ficha |

   Nenhuma migration, policy, função de banco. Nenhuma outra tela. Nenhum arquivo de `care/`,

   `finance/`, `legal/` ou `tools/`. Nenhum pacote novo.

   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O defeito, medido

O `AppShell` troca o ícone e o nome conforme a rota:

```ts

const activeModule = moduleForPath(pathname) ?? MODULES.finance;

```

Mas o **menu do usuário** nunca virou por módulo. Dentro dele, os destinos estão escritos à mão:

```tsx

<Link to="/finance/usuarios">   <Users/> Usuários

<Link to="/finance/unidades">   ...

<Link to="/finance/congelamento"> ...

<Link to="/finance/integracao-evo"> ...

<Link to="/finance/integracao-banco"> ...

```

**Resultado medido:** de dentro do M4 Legal, "Administração → Usuários" leva para

`/finance/usuarios`. E como `hideTabs = !isFinanceModule` apaga as abas fora do Finance,

**não existe caminho nenhum para chegar em `/legal/usuarios`** — só digitando a URL.

3. **A regra que isso viola** é a que governa o projeto inteiro, da `CONVENCAO_modulos.md`:

   > **Se muda por módulo, é campo no `registry.ts` — nunca `if (modulo)` dentro do componente.**

   Cor, ícone, manifesto e e-mail já seguem. O menu não.

---

## 4. O tipo novo, em `registry.ts`

```ts

/**

 * Um item do menu do usuário. Mora na ficha do módulo porque muda por módulo —

 * e é exatamente por isso que ele NÃO pode voltar a ser escrito no AppShell.

 */

export type ModuleMenuItem = {

  to: string;

  label: string;

  /** Nome do ícone lucide, resolvido no AppShell. */

  icon: string;

  /**

   * Quem enxerga:

   *  · "admin_app" — só quem tem o papel `admin` global (comportamento de hoje);

   *  · "modulo"    — qualquer um que já esteja dentro do módulo.

   */

  nivel: "admin_app" | "modulo";

  /** Agrupa itens sob um submenu; ausente = item solto. */

  grupo?: string;

  grupoIcon?: string;

};

```

E em `ModuleDef`:

```ts

/** Itens que este módulo põe no menu do usuário. `null` = nenhum. */

menu: ModuleMenuItem[] | null;

```

---

## 5. As cinco fichas

5.1. **`MODULES.finance.menu`** recebe **exatamente** o que hoje está escrito no `AppShell` —

mesma ordem, mesmos rótulos, mesmos ícones, mesmos agrupamentos, todos com

`nivel: "admin_app"`:

```

grupo "Administração" (SlidersHorizontal):

  Usuários      → /finance/usuarios        (Users)

  Unidades      → /finance/unidades        (Building2)

  Congelamento  → /finance/congelamento    (Snowflake)

  Backup        → /finance/backup          (Archive)

grupo "Integração" (Plug):

  EVO                 → /finance/integracao-evo    (Plug)

  Banco (Santander)   → /finance/integracao-banco  (Landmark)

```

⚠️ **"Ver como investidor" NÃO vai para a ficha.** Ele não é um link — abre um diálogo com

estado. Continua no `AppShell`, e continua **só no Finance** (item 7.3).

5.2. **`MODULES.legal.menu`**:

```

Acesso → /legal/usuarios   (Users)   nivel: "modulo"

```

Item solto, sem grupo — o Legal tem um item só, e um submenu para um item é cerimônia.

⚠️ **`nivel: "modulo"` e não `"admin_app"`, de propósito, com a imperfeição conhecida:** quem

decide de verdade é a policy — a tela `/legal/usuarios` já recusa quem não é direção. Mostrar

o item para um `gerente` que depois é recusado é ruim, e **é dívida anotada**: o nível por

**crachá do módulo** é um passo separado, que exige o shell saber consultar `legal_direcao`.

Não invente esse mecanismo aqui.

5.3. **`care`, `human` e `supply`** recebem `menu: null`. O Care tem cabeçalho próprio

(`CareIdentityHeader`) e não passa por aqui; os outros dois não existem ainda.

---

## 6. O `AppShell` passa a ler a ficha

6.1. O bloco de `Administração` e `Integração` escrito à mão **sai**, e no lugar entra a

renderização de `activeModule.menu`:

- item **sem** `grupo` → `DropdownMenuItem` com `Link`;

- itens **com** o mesmo `grupo` → um `DropdownMenuSub` com aquele rótulo e `grupoIcon`,

  na ordem em que aparecem no array;

- `nivel: "admin_app"` → só renderiza quando `isAdmin`; `nivel: "modulo"` → sempre.

6.2. **Os ícones vêm de um mapa** no próprio `AppShell` — `{ Users, Building2, Snowflake,

Archive, Plug, Landmark, SlidersHorizontal }` — e **ícone desconhecido não quebra a tela**:

cai num padrão. Uma ficha com um nome errado não pode derrubar o cabeçalho do app inteiro.

6.3. **Três coisas do Finance passam a ser só do Finance** — hoje aparecem em qualquer módulo:

| o quê | hoje | passa a ser |

|---|---|---|

| **Trocar unidade** | `!isPortalOnly` / `isPortalOnly` | **e** `isFinanceModule` |

| `OrionTrigger` no cabeçalho | `isPortalOnly` | **e** `isFinanceModule` |

| `ExplorarPainel` | `isSocio` | **e** `isFinanceModule` |

| `Ver como investidor` | `isAdmin` | **e** `isFinanceModule` |

**Trocar unidade some do Legal de propósito:** ela mexe no `usePeriod()`, que é estado do

Finance e que as telas do Legal ignoram — hoje é um controle que não faz nada. O Legal ganha

o seu seletor de unidade no Degrau 3, quando a navegação por unidade existir.

6.4. **`Meu perfil` e `Sair` continuam onde estão**, fora da ficha: são do aplicativo, não de

módulo nenhum.

6.5. ⚠️ **As abas (`TABS_FULL`) NÃO mudam neste prompt.** Continuam do Finance e continuam

escondidas fora dele. Dar abas ao Legal é decisão de desenho, não de arrumação.

---

## O que não pode mudar

7. **O menu do Finance sai IDÊNTICO** — mesmos itens, mesma ordem, mesmos rótulos, mesmos

   ícones, mesmos agrupamentos, mesma regra de quem vê. É o item mais importante do aceite.

8. **O ponto de alerta da integração bancária** (`bancoAlertaDot`) continua onde está: no

   gatilho do menu e ao lado de "Integração" e de "Banco (Santander)".

9. **Nenhuma rota nova, nenhuma tela nova, nenhuma tela existente muda de aparência** — fora

   o menu.

10. **Nada de banco.** Nenhuma migration; as **21** policies e as **13** funções

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

11. **`CareIdentityHeader` e qualquer arquivo de `care/`, `finance/` ou `legal/` saem

    intocados.** Se algum precisar mudar, **pare e diga qual e por quê**.

## Aceite

12. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole o tipo `ModuleMenuItem` e o `menu` do **finance** e do **legal**, inteiros.

    2. Cole o trecho do `AppShell` que renderiza o menu a partir da ficha.

    3. **Nenhum destino do Finance escrito à mão sobrou no menu.** Busque por

       `to="/finance/` dentro do `AppShell` e cole o resultado — os que restarem têm de ser

       **fora** do bloco do menu (abas, home), e você diz quais são e por quê.

    4. **A lista de `isFinanceModule`:** todas as ocorrências no `AppShell`, com linha e o que

       cada uma guarda. Quero ver que as quatro do item 6.3 entraram.

    5. ⭐ **Teste do contrário — o Finance não pode ter mudado.** Abra `/finance/lancamentos`

       com o seu usuário admin e descreva o menu inteiro, item por item, na ordem. Tem de ser

       **exatamente** o de hoje: Trocar unidade · Meu perfil · Administração (Usuários,

       Unidades, Congelamento, Backup) · Integração (EVO, Banco) · Ver como investidor · Sair.

       **Este item vale mais que todos os outros:** o objetivo é o Legal ganhar menu, não o

       Finance perder o dele.

    6. **Em `/legal/contratos`**, o menu mostra: o e-mail · **Acesso** · Meu perfil · Sair.

       E **não** mostra Trocar unidade, Administração, Integração nem Ver como investidor.

       Descreva o que apareceu.

    7. **O caminho que estava quebrado agora existe:** de `/legal/contratos`, clicar em

       **Acesso** leva a `/legal/usuarios` — e não a `/finance/usuarios`. Confirme em palavras.

    8. **Ícone desconhecido não derruba a tela:** ponha temporariamente um `icon: "NaoExiste"`

       num item, confirme que a tela ainda abre, e **tire depois**. Diga o que aconteceu.

    9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,

       **pare e explique antes de entregar**.

    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

        vazio, **diga que deu vazio**, não conclua "nada mudou"; eu confiro de fora pelo

        `get_diff`. Espero **exatamente dois**: `src/lib/modules/registry.ts` e

        `src/components/app/AppShell.tsx`. Nenhuma migration, nenhum `types.ts`.

---

## [2026-09-01T04:04:14Z] USUÁRIO · main:user#00000000003106#usr:KKDF6TET

# Uma linha: o menu do módulo volta a sumir na pré-visualização

1. **Escopo.** **Uma linha**, em `src/components/app/AppShell.tsx`. Mais nada — nem

   `registry.ts`, nem outra tela, nem banco, nem pacote. Se algo além disso parecer necessário,

   **pare e diga**.

2. **O que quebrou.** Antes do prompt 42, os itens de Administração e Integração viviam dentro

   de `{isAdmin && !previewActive && (...)}`. Ao mover o menu para a ficha, o `isAdmin` foi

   junto e **o `!previewActive` ficou para trás**.

   **Efeito:** com "Ver como investidor" ligado, o menu de administração **reaparece** — e o

   modo de pré-visualização existe justamente para o admin ver o aplicativo como o investidor

   vê. Menu de admin dentro dele quebra a única coisa que a tela promete.

3. **A correção.** No filtro que monta os itens da ficha:

```ts

// antes

const itens = (activeModule.menu ?? []).filter(

  (i) => i.nivel === "modulo" || (i.nivel === "admin_app" && isAdmin),

);

// depois

const itens = (activeModule.menu ?? []).filter(

  (i) => i.nivel === "modulo" || (i.nivel === "admin_app" && isAdmin && !previewActive),

);

```

4. ⚠️ **`nivel: "modulo"` continua sem a trava, de propósito.** A pré-visualização é do Finance

   — `previewActive` só é verdadeiro em `/finance/portal` —, então ela não alcança o Legal de

   qualquer jeito. Amarrar item de módulo a um estado do Finance seria plantar o mesmo defeito

   que este prompt está consertando.

## O que não pode mudar

5. **Nada além dessa linha.** Nenhum outro `filter`, nenhuma outra guarda, nenhuma reordenação.

6. **`registry.ts` sai intocado.**

7. **Nada de banco.** As **21** policies e as **13** funções `legal_worker_*`

   (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

## Aceite

8. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

   para testar** — prefiro o item em branco com a razão escrita.

   1. Cole a linha nova.

   2. **Com a pré-visualização LIGADA** (`/finance/portal?as=<investidor>`): o menu mostra o

      e-mail, Meu perfil e Sair — e **não** mostra Administração, Integração nem Ver como

      investidor. Descreva o que apareceu.

   3. ⭐ **Teste do contrário — o caminho normal não pode ter mudado.** Em

      `/finance/lancamentos`, sem pré-visualização, o menu continua com Trocar unidade ·

      Meu perfil · Administração (Usuários, Unidades, Congelamento, Backup) · Integração

      (EVO, Banco) · Ver como investidor · Sair. **Este item vale mais que o anterior:** uma

      guarda que esconde demais é tão ruim quanto uma que esconde de menos.

   4. **Em `/legal/contratos`**, o menu continua com **Acesso** · Meu perfil · Sair.

   5. `bun run build` passa — cole o resumo.

   6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

      **diga que deu vazio**. Espero **um**: `src/components/app/AppShell.tsx`.

---

## [2026-09-01T04:58:21Z] USUÁRIO · main:user#00000000003111#usr:NFPJNRPT

# A redefinição de senha deixa de ser do Care

1. **Escopo.** Seis arquivos, e só eles:

   | arquivo | o que muda |
   |---|---|
   | `src/lib/modules/registry.ts` | campo novo `resetPath` nas cinco fichas + uma linha no Legal |
   | `src/lib/shared/passwordReset.ts` | **novo** — a função compartilhada |
   | `src/lib/care/invite.functions.ts` | `sendCarePasswordReset` **sai** de lá |
   | `src/routes/legal.convite.tsx` | passa a chamar a compartilhada com `"legal"` |
   | `src/routes/finance.login.tsx` | idem, com `"finance"` |
   | `src/routes/care.login.tsx` | idem, com `"care"` |

   Nenhuma migration, policy ou função de banco. **Nenhuma rota nova.** Nenhum pacote novo.
   Nenhuma tela muda de aparência. Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O defeito, medido

Em `src/routes/legal.convite.tsx`, o botão de definir senha do convite do **M4 Legal** faz isto:

```ts
const { sendCarePasswordReset } = await import("@/lib/care/invite.functions");
await sendCarePasswordReset({ data: { email, path: "/reset-password" } });
```

E `sendCarePasswordReset` é do Care de ponta a ponta — não por acidente de nome, por conteúdo:

```ts
from:    MODULES.care.mail!.from            // "M4 Care <care@m4gestaofitness.com.br>"
subject: "Redefinir sua senha — M4 Care"
shell:   buildModuleEmailShell(MODULES.care.mail!, { title: "Redefinir senha — M4 Care", … })
corpo:   "Você pediu para redefinir sua senha no <strong>M4 Care</strong>."
```

**Resultado:** quem é convidado como Diretor do jurídico recebe um e-mail laranja da manutenção,
de um módulo que ele não tem. E o `path` não tem módulo: o `manifest-legal.webmanifest` declara
`"scope": "/legal"`, então `/reset-password` **sai do escopo do PWA instalado**.

⭐ **E não é só o Legal.** Em `src/routes/finance.login.tsx`, o "Esqueci a senha" faz exatamente
o mesmo:

```ts
const { sendCarePasswordReset } = await import("@/lib/care/invite.functions");
await sendCarePasswordReset({ data: { email: email.trim(), path: "/finance/reset-password" } });
```

**Ela é a única função de senha do aplicativo inteiro.** Quem usa o M4 Finance e clica em
"Esqueci a senha" recebe hoje um e-mail com a marca do M4 Care. O caminho está certo; a
identidade, não.

3. **A regra violada é a mesma que governa o projeto:**

   > **Se muda por módulo, é campo no `registry.ts` — nunca escrito à mão no ponto de uso.**

   Remetente, cores, manifesto e menu já obedecem. **A senha é o último e-mail que não obedece.**

4. ⚠️ **O que eu medi na produção, para você não inventar rota:**

   | endereço | resultado |
   |---|---|
   | `/finance/reset-password` | **existe** — "Definir senha — M4 Finance" |
   | `/reset-password` | **existe** — "Definir senha — M4 Gestão Fitness" (genérico) |
   | `/legal/reset-password` | **404** |
   | `/care/reset-password` | **404** |
   | `/legal/login` | **404** |

---

## 5. O campo novo na ficha

Em `ModuleDef`:

```ts
/**
 * Para onde o link de redefinição de senha leva. É campo de ficha porque o
 * caminho muda por módulo — e porque um caminho fora do `scope` do manifesto
 * joga a pessoa para fora do app instalado.
 * `null` = o módulo não manda e-mail de senha.
 */
resetPath: string | null;
```

**Os valores são exatamente os caminhos que cada módulo já usa hoje** — este prompt não cria
rota nenhuma:

| ficha | `resetPath` | por quê — lido na chamada de hoje |
|---|---|---|
| `finance` | `"/finance/reset-password"` | `finance.login.tsx` passa exatamente isso |
| `care` | `"/reset-password"` | `care.login.tsx` chama **sem `path`** → cai no padrão |
| `legal` | `"/reset-password"` | `legal.convite.tsx` passa exatamente isso |
| `human`, `supply` | `null` | não existem |

⚠️ **Se você encontrar uma chamada passando um caminho diferente de um destes, PARE e diga
qual** — significa que a minha tabela está errada, e eu prefiro parar a gravar o valor errado
na ficha.

⏳ **Fica de propósito por resolver:** o Care e o Legal **têm** redefinição de senha e ela
funciona — o que eles não têm é **tela própria**. Os dois caem no `/reset-password` genérico, que
existe, mas está fora do `scope` dos manifestos deles. **A tela própria é passo separado** —
criar `/legal/reset-password` ou `/care/reset-password` aqui seria rota nova, e rota nova está
fora do escopo deste prompt.

6. **Uma linha a mais no Legal, e só ela:**

```ts
rolesTable: "legal_user_roles",   // hoje: null
```

⚠️ **`loginPath` do Legal continua `null`.** Não preencha: `/legal/login` é 404, e ficha
apontando para 404 é pior que ficha vazia.
⚠️ Se `rolesTable` for **lido** em algum lugar que mude comportamento (e não só documentação —
o do Finance é `"profiles.role"`, que nem tabela é), **pare e diga onde** antes de preencher.

---

## 7. A função compartilhada

Arquivo novo `src/lib/shared/passwordReset.ts`, irmã de `inviteEmail.ts`:

```ts
sendPasswordReset({ email, moduleKey })
```

7.1. **O `path` sai da entrada.** O caminho vem de `MODULES[moduleKey].resetPath` — é o ponto
inteiro do prompt. Quem chama diz **de qual módulo é**, não para onde vai.

7.2. `moduleKey` validado por `z.enum` só com os módulos que têm `mail` **e** `resetPath`.
Módulo sem os dois → erro claro, nunca um e-mail sem identidade.

7.3. **Tudo o que hoje é fixo no Care passa a sair da ficha:**

| hoje | passa a ser |
|---|---|
| `from: MODULES.care.mail!.from` | `mail.from` |
| `"Redefinir sua senha — M4 Care"` | `` `Redefinir sua senha — ${mail.moduleName}` `` |
| `buildModuleEmailShell(MODULES.care.mail!, …)` | `buildModuleEmailShell(mail, …)` |
| `"…sua senha no <strong>M4 Care</strong>"` | `` `…sua senha no <strong>${mail.moduleName}</strong>` `` |
| `redirectTo = origin + (path ?? "/reset-password")` | `redirectTo = origin + resetPath` |

7.4. ⭐ **O resto do corpo da função é copiado, não reescrito.** Especificamente, continuam
idênticos: `generateLink({ type: "recovery" })`; a checagem de `RESEND_API_KEY`; o POST para
`https://api.resend.com/emails`; os `console.error` com os mesmos prefixos; e —

> ⚠️ **o anti-enumeração**: e-mail sem conta devolve `{ ok: true }` **sem revelar que não
> existe**. Se isso mudar, o formulário de "esqueci minha senha" vira um verificador de quem tem
> conta no M4. Erro de infra continua estourando.

7.5. `sendCarePasswordReset` **deixa de existir**. Nada de casca fina: enquanto ela existir, a
próxima tela nova vai chamá-la de novo. Apagando, o **compilador** encontra todos os pontos de
uso — que é o único jeito de eu ter certeza de que nenhum ficou para trás.

---

## 8. As chamadas

8.1. **São três, e eu li cada uma.** Troque as três por `sendPasswordReset`:

| arquivo | onde | `moduleKey` |
|---|---|---|
| `src/routes/finance.login.tsx` | `handleReset`, o "Esqueci a senha" | `"finance"` |
| `src/routes/care.login.tsx` | `handleReset`, o "Esqueci a senha" | `"care"` |
| `src/routes/legal.convite.tsx` | `onReset` do `InviteAccept` | `"legal"` |

8.2. **Busque `sendCarePasswordReset` mesmo assim.** ⚠️ **Se a busca achar uma quarta chamada,
PARE e diga qual** — a minha lista veio de leitura, mas leitura minha também erra, e eu prefiro
parar a você chutar de que módulo ela é. **Chutar o módulo aqui é chutar de quem é o e-mail que
a pessoa vai receber.**

---

## O que não pode mudar

9. **Nenhuma rota nova, nenhuma tela nova, nenhuma tela existente muda de aparência.**
10. **O caminho de cada módulo é o de hoje** — o Finance continua indo para
    `/finance/reset-password`.
11. ⭐ **O e-mail do Finance e do Care MUDA de propósito, e isso não é regressão.** O Finance
    passa a mandar e-mail do Finance; o Care continua mandando do Care (nada muda para ele).
    **Não "preserve" a marca do Care no Finance achando que está protegendo o Finance** — é
    exatamente o defeito que este prompt existe para tirar.
12. **Nada de banco.** As **21** policies e as **13** funções `legal_worker_*`
    (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
13. ⚠️ **Não dispare e-mail de teste para endereço nenhum** — nem real, nem inventado. O que
    não der para provar rodando, prove citando o código.

## Aceite

14. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole o campo `resetPath` do tipo e os cinco valores das fichas.
    2. Cole `src/lib/shared/passwordReset.ts` inteiro.
    3. ⭐ **Busque `sendCarePasswordReset` no projeto e cole o resultado. Tem de voltar zero.**
    4. Cole a lista de arquivos que agora chamam `sendPasswordReset`, **com o módulo que cada
       um passa**. Espero **exatamente as três** do item 8.1 — nem mais, nem menos. Qualquer
       diferença, **diga qual**.
    5. ⭐ **Teste do contrário — o anti-enumeração continua.** Cole o trecho que trata
       `user_not_found` e mostre que ele ainda devolve `{ ok: true }` sem revelar nada.
    6. Confirme em palavras: `MODULES.legal.loginPath` continua `null`, e nenhuma rota foi
       criada.
    7. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,
       **pare e explique antes de entregar**.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**, não conclua "nada mudou". Espero **exatamente os seis** do item 1.
       Nenhuma migration, nenhum `types.ts`.
# A redefinição de senha deixa de ser do Care

1. **Escopo.** Seis arquivos, e só eles:

   | arquivo | o que muda |
   |---|---|
   | `src/lib/modules/registry.ts` | campo novo `resetPath` nas cinco fichas + uma linha no Legal |
   | `src/lib/shared/passwordReset.ts` | **novo** — a função compartilhada |
   | `src/lib/care/invite.functions.ts` | `sendCarePasswordReset` **sai** de lá |
   | `src/routes/legal.convite.tsx` | passa a chamar a compartilhada com `"legal"` |
   | `src/routes/finance.login.tsx` | idem, com `"finance"` |
   | `src/routes/care.login.tsx` | idem, com `"care"` |

   Nenhuma migration, policy ou função de banco. **Nenhuma rota nova.** Nenhum pacote novo.
   Nenhuma tela muda de aparência. Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O defeito, medido

Em `src/routes/legal.convite.tsx`, o botão de definir senha do convite do **M4 Legal** faz isto:

```ts
const { sendCarePasswordReset } = await import("@/lib/care/invite.functions");
await sendCarePasswordReset({ data: { email, path: "/reset-password" } });
```

E `sendCarePasswordReset` é do Care de ponta a ponta — não por acidente de nome, por conteúdo:

```ts
from:    MODULES.care.mail!.from            // "M4 Care <care@m4gestaofitness.com.br>"
subject: "Redefinir sua senha — M4 Care"
shell:   buildModuleEmailShell(MODULES.care.mail!, { title: "Redefinir senha — M4 Care", … })
corpo:   "Você pediu para redefinir sua senha no <strong>M4 Care</strong>."
```

**Resultado:** quem é convidado como Diretor do jurídico recebe um e-mail laranja da manutenção,
de um módulo que ele não tem. E o `path` não tem módulo: o `manifest-legal.webmanifest` declara
`"scope": "/legal"`, então `/reset-password` **sai do escopo do PWA instalado**.

⭐ **E não é só o Legal.** Em `src/routes/finance.login.tsx`, o "Esqueci a senha" faz exatamente
o mesmo:

```ts
const { sendCarePasswordReset } = await import("@/lib/care/invite.functions");
await sendCarePasswordReset({ data: { email: email.trim(), path: "/finance/reset-password" } });
```

**Ela é a única função de senha do aplicativo inteiro.** Quem usa o M4 Finance e clica em
"Esqueci a senha" recebe hoje um e-mail com a marca do M4 Care. O caminho está certo; a
identidade, não.

3. **A regra violada é a mesma que governa o projeto:**

   > **Se muda por módulo, é campo no `registry.ts` — nunca escrito à mão no ponto de uso.**

   Remetente, cores, manifesto e menu já obedecem. **A senha é o último e-mail que não obedece.**

4. ⚠️ **O que eu medi na produção, para você não inventar rota:**

   | endereço | resultado |
   |---|---|
   | `/finance/reset-password` | **existe** — "Definir senha — M4 Finance" |
   | `/reset-password` | **existe** — "Definir senha — M4 Gestão Fitness" (genérico) |
   | `/legal/reset-password` | **404** |
   | `/care/reset-password` | **404** |
   | `/legal/login` | **404** |

---

## 5. O campo novo na ficha

Em `ModuleDef`:

```ts
/**
 * Para onde o link de redefinição de senha leva. É campo de ficha porque o
 * caminho muda por módulo — e porque um caminho fora do `scope` do manifesto
 * joga a pessoa para fora do app instalado.
 * `null` = o módulo não manda e-mail de senha.
 */
resetPath: string | null;
```

**Os valores são exatamente os caminhos que cada módulo já usa hoje** — este prompt não cria
rota nenhuma:

| ficha | `resetPath` | por quê — lido na chamada de hoje |
|---|---|---|
| `finance` | `"/finance/reset-password"` | `finance.login.tsx` passa exatamente isso |
| `care` | `"/reset-password"` | `care.login.tsx` chama **sem `path`** → cai no padrão |
| `legal` | `"/reset-password"` | `legal.convite.tsx` passa exatamente isso |
| `human`, `supply` | `null` | não existem |

⚠️ **Se você encontrar uma chamada passando um caminho diferente de um destes, PARE e diga
qual** — significa que a minha tabela está errada, e eu prefiro parar a gravar o valor errado
na ficha.

⏳ **Fica de propósito por resolver:** o Care e o Legal **têm** redefinição de senha e ela
funciona — o que eles não têm é **tela própria**. Os dois caem no `/reset-password` genérico, que
existe, mas está fora do `scope` dos manifestos deles. **A tela própria é passo separado** —
criar `/legal/reset-password` ou `/care/reset-password` aqui seria rota nova, e rota nova está
fora do escopo deste prompt.

6. **Uma linha a mais no Legal, e só ela:**

```ts
rolesTable: "legal_user_roles",   // hoje: null
```

⚠️ **`loginPath` do Legal continua `null`.** Não preencha: `/legal/login` é 404, e ficha
apontando para 404 é pior que ficha vazia.
⚠️ Se `rolesTable` for **lido** em algum lugar que mude comportamento (e não só documentação —
o do Finance é `"profiles.role"`, que nem tabela é), **pare e diga onde** antes de preencher.

---

## 7. A função compartilhada

Arquivo novo `src/lib/shared/passwordReset.ts`, irmã de `inviteEmail.ts`:

```ts
sendPasswordReset({ email, moduleKey })
```

7.1. **O `path` sai da entrada.** O caminho vem de `MODULES[moduleKey].resetPath` — é o ponto
inteiro do prompt. Quem chama diz **de qual módulo é**, não para onde vai.

7.2. `moduleKey` validado por `z.enum` só com os módulos que têm `mail` **e** `resetPath`.
Módulo sem os dois → erro claro, nunca um e-mail sem identidade.

7.3. **Tudo o que hoje é fixo no Care passa a sair da ficha:**

| hoje | passa a ser |
|---|---|
| `from: MODULES.care.mail!.from` | `mail.from` |
| `"Redefinir sua senha — M4 Care"` | `` `Redefinir sua senha — ${mail.moduleName}` `` |
| `buildModuleEmailShell(MODULES.care.mail!, …)` | `buildModuleEmailShell(mail, …)` |
| `"…sua senha no <strong>M4 Care</strong>"` | `` `…sua senha no <strong>${mail.moduleName}</strong>` `` |
| `redirectTo = origin + (path ?? "/reset-password")` | `redirectTo = origin + resetPath` |

7.4. ⭐ **O resto do corpo da função é copiado, não reescrito.** Especificamente, continuam
idênticos: `generateLink({ type: "recovery" })`; a checagem de `RESEND_API_KEY`; o POST para
`https://api.resend.com/emails`; os `console.error` com os mesmos prefixos; e —

> ⚠️ **o anti-enumeração**: e-mail sem conta devolve `{ ok: true }` **sem revelar que não
> existe**. Se isso mudar, o formulário de "esqueci minha senha" vira um verificador de quem tem
> conta no M4. Erro de infra continua estourando.

7.5. `sendCarePasswordReset` **deixa de existir**. Nada de casca fina: enquanto ela existir, a
próxima tela nova vai chamá-la de novo. Apagando, o **compilador** encontra todos os pontos de
uso — que é o único jeito de eu ter certeza de que nenhum ficou para trás.

---

## 8. As chamadas

8.1. **São três, e eu li cada uma.** Troque as três por `sendPasswordReset`:

| arquivo | onde | `moduleKey` |
|---|---|---|
| `src/routes/finance.login.tsx` | `handleReset`, o "Esqueci a senha" | `"finance"` |
| `src/routes/care.login.tsx` | `handleReset`, o "Esqueci a senha" | `"care"` |
| `src/routes/legal.convite.tsx` | `onReset` do `InviteAccept` | `"legal"` |

8.2. **Busque `sendCarePasswordReset` mesmo assim.** ⚠️ **Se a busca achar uma quarta chamada,
PARE e diga qual** — a minha lista veio de leitura, mas leitura minha também erra, e eu prefiro
parar a você chutar de que módulo ela é. **Chutar o módulo aqui é chutar de quem é o e-mail que
a pessoa vai receber.**

---

## O que não pode mudar

9. **Nenhuma rota nova, nenhuma tela nova, nenhuma tela existente muda de aparência.**
10. **O caminho de cada módulo é o de hoje** — o Finance continua indo para
    `/finance/reset-password`.
11. ⭐ **O e-mail do Finance e do Care MUDA de propósito, e isso não é regressão.** O Finance
    passa a mandar e-mail do Finance; o Care continua mandando do Care (nada muda para ele).
    **Não "preserve" a marca do Care no Finance achando que está protegendo o Finance** — é
    exatamente o defeito que este prompt existe para tirar.
12. **Nada de banco.** As **21** policies e as **13** funções `legal_worker_*`
    (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
13. ⚠️ **Não dispare e-mail de teste para endereço nenhum** — nem real, nem inventado. O que
    não der para provar rodando, prove citando o código.

## Aceite

14. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole o campo `resetPath` do tipo e os cinco valores das fichas.
    2. Cole `src/lib/shared/passwordReset.ts` inteiro.
    3. ⭐ **Busque `sendCarePasswordReset` no projeto e cole o resultado. Tem de voltar zero.**
    4. Cole a lista de arquivos que agora chamam `sendPasswordReset`, **com o módulo que cada
       um passa**. Espero **exatamente as três** do item 8.1 — nem mais, nem menos. Qualquer
       diferença, **diga qual**.
    5. ⭐ **Teste do contrário — o anti-enumeração continua.** Cole o trecho que trata
       `user_not_found` e mostre que ele ainda devolve `{ ok: true }` sem revelar nada.
    6. Confirme em palavras: `MODULES.legal.loginPath` continua `null`, e nenhuma rota foi
       criada.
    7. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,
       **pare e explique antes de entregar**.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**, não conclua "nada mudou". Espero **exatamente os seis** do item 1.
       Nenhuma migration, nenhum `types.ts`.

---

## [2026-09-01T05:08:47Z] USUÁRIO · main:user#00000000003113#usr:BAGHFHPR

# Resposta ao item 8.2 — as seis chamadas, com o módulo de cada uma

1. **Você parou certo, e a lista errada era a minha.** São **seis chamadas em cinco arquivos**,

   não três. Eu li as duas que faltavam. Segue a decisão de cada uma — **pode seguir com o

   prompt 43 inteiro, com esta tabela no lugar do item 8.1.**

2. **As seis:**

   | # | arquivo | onde | `moduleKey` | por quê |

   |---|---|---|---|---|

   | 1 | `src/routes/finance.login.tsx` | `handleReset` | `"finance"` | passa `/finance/reset-password` |

   | 2 | `src/routes/finance.convite.tsx` | `onReset` | `"finance"` | **a mesma tela já declara `moduleKey="finance"`** no `InviteAccept`; passa `/finance/reset-password` |

   | 3 | `src/routes/care.login.tsx` | `handleReset` | `"care"` | é a tela do Care |

   | 4 | `src/routes/auth.tsx` → `CareInviteAuth` | `onReset` | `"care"` | **a mesma tela já declara `moduleKey="care"`** duas linhas acima |

   | 5 | `src/routes/legal.convite.tsx` | `onReset` | `"legal"` | é o `InviteAccept` do Legal |

   | 6 | `src/routes/auth.tsx` → `GenericAuth` | `handleReset` | `"care"` ⚠️ | **provisório — leia o item 4** |

3. ✅ **A tabela do item 5 do prompt 43 (o `resetPath` das fichas) continua valendo sem mudança.**

   Conferido: `finance.convite.tsx` passa `/finance/reset-password`, igual ao `finance.login.tsx`;

   as duas do `auth.tsx` chamam sem `path`, igual ao `care.login.tsx`. Nenhum caminho novo

   apareceu.

4. ⚠️ **Sobre a #6 — e este comentário tem de ficar no código, em cima da chamada:**

```ts

// PROVISÓRIO. Esta é a porta genérica: ela não é de módulo nenhum — o título da rota é

// "Entrar — M4 Gestão Fitness" e é para cá que o "Voltar" do /finance/login e do /care/login

// apontam. Ela herda "care" só porque é o que já fazia antes de a senha virar por módulo.

// Ela existe porque o M4 Legal ainda não tem /legal/login. Quando o Legal ganhar a porta

// dele, este login genérico perde a função e esta chamada sai — não invente identidade nova

// para ela.

```

   **Não crie ficha, remetente nem identidade "hub".** Herdar `"care"` aqui é a escolha, e ela

   está registrada; inventar um remetente novo para uma tela que vai ser aposentada é gastar

   decisão em coisa de vida curta.

5. **O escopo passa de seis para oito arquivos:**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/modules/registry.ts` | `resetPath` nas cinco fichas + `rolesTable` do Legal |

   | `src/lib/shared/passwordReset.ts` | **novo** |

   | `src/lib/care/invite.functions.ts` | `sendCarePasswordReset` sai |

   | `src/routes/finance.login.tsx` | `"finance"` |

   | `src/routes/finance.convite.tsx` | `"finance"` |

   | `src/routes/care.login.tsx` | `"care"` |

   | `src/routes/auth.tsx` | `"care"` nas duas, **e o import estático do topo (linha 5) some junto** |

   | `src/routes/legal.convite.tsx` | `"legal"` |

6. **Todo o resto do prompt 43 continua valendo palavra por palavra** — o `path` sai da entrada,

   a função antiga é apagada (não vira casca), o anti-enumeração fica idêntico, nenhuma rota

   nova, `MODULES.legal.loginPath` continua `null`, nada de banco, e nenhum e-mail de teste.

## Acrescente ao aceite

7. Cole o comentário do item 4 como ele ficou no arquivo, junto da chamada.

8. Confirme que o **import estático** de `sendCarePasswordReset` no topo do `auth.tsx` sumiu —

   e que a busca por `sendCarePasswordReset` no projeto volta **zero**, incluindo imports.

9. Os arquivos tocados: espero **exatamente os oito** do item 5. Se aparecer um nono, **diga

   qual**.

---

## [2026-09-01T05:23:36Z] USUÁRIO · main:user#00000000003119#usr:OMDAZYAW

# A redefinição de senha passa a acontecer dentro do módulo

1. **Escopo.** Cinco arquivos, e só eles:

   | arquivo | o que muda |

   |---|---|

   | `src/components/app/ResetPasswordForm.tsx` | ganha `moduleKey` opcional |

   | `src/routes/finance.reset-password.tsx` | passa `moduleKey="finance"` |

   | `src/routes/legal.reset-password.tsx` | **novo** |

   | `src/routes/care.reset-password.tsx` | **novo** |

   | `src/lib/modules/registry.ts` | `resetPath` do legal e do care apontam para as rotas novas |

   Nenhuma migration, policy ou função de banco. Nenhum pacote novo. Nenhuma outra tela.

   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O defeito, medido

`src/routes/finance.reset-password.tsx` existe por um motivo escrito nele mesmo:

```tsx

// Existe dentro de /finance para que o link de recuperação aberto pela janela

// instalada do M4 Finance permaneça no escopo do manifesto.

component: ResetPasswordForm

```

E `src/routes/reset-password.tsx` renderiza **o mesmo componente**. As duas rotas são a mesma

coisa menos o `<head>`. O componente é cego de módulo:

```tsx

<div style={{ background: "#0a0a0a" }}>…<div>M4 Gestão Fitness</div>   // sem cor de módulo

"Este link expirou ou é inválido. Peça um novo em /auth"                // login genérico

navigate({ to: "/" });                                                 // ⭐ depois de definir

```

> ⭐ **O calço resolve a ENTRADA no escopo e joga fora na SAÍDA.** A pessoa clica no link do

> e-mail, entra em `/finance/reset-password` — dentro do escopo, como planejado —, define a senha,

> e o formulário a manda para `/`, **fora do escopo, no último passo.** A rota inteira se anula ali.

---

## 3. O componente passa a receber o módulo

```tsx

export function ResetPasswordForm({ moduleKey }: { moduleKey?: ModuleKey })

```

`moduleKey` **ausente** = a tela genérica de hoje, **sem nenhuma mudança**. Presente, tudo o que

hoje está cravado passa a vir da ficha:

| hoje, cravado | com `moduleKey` | sem `moduleKey` |

|---|---|---|

| `background: "#0a0a0a"` | `brand.pageBg` | **igual a hoje** |

| painel `#111` | `brand.panelBg` | igual |

| borda `#26262a` | `brand.border` | igual |

| título `#fff` | `brand.heading` | igual |

| texto `#a1a1aa` | `brand.muted` | igual |

| label `#e5e5e5` | `brand.text` | igual |

| quadrado "M4" + "M4 Gestão Fitness" | `iconSvg` do módulo + `name` | igual |

| `Link to="/auth"` | `loginPath ?? "/auth"` | igual |

| `navigate({ to: "/" })` | **item 4** | igual |

3.1. ⚠️ **As cores de erro (`#1a1210`, `#3b1f1a`, `#fca5a5`) NÃO vêm da ficha.** Erro é

semântica, e semântica é igual em todo módulo M4 — a `ModuleBrand` não tem token semântico de

propósito. Ficam como estão nos dois casos.

3.2. ⚠️ **O `#f0a830` do link para `/auth` é o laranja do Care, cravado na tela genérica.**

**Não mude a cor** — é decisão visual, não arrumação. Deixe um comentário de uma linha marcando

que é laranja do Care numa tela que não é do Care. Com `moduleKey`, esse link usa `brand.accent`.

---

## 4. ⭐ O destino final — o item que mais pesa

```tsx

// sem módulo: continua exatamente como hoje

navigate({ to: "/" });

// com módulo:

window.location.assign(MODULES[moduleKey].home ?? "/");

```

4.1. ⚠️ **Por que `window.location.assign` e não `navigate`:** o roteador do TanStack é tipado e

`home` é `string | null` — `navigate({ to: home })` não compila. **O projeto já resolve assim**:

`finance.login.tsx` e `care.login.tsx` fazem `window.location.href = safeTo` pelo mesmo motivo.

**Não adicione `as never` nem `as any` para forçar o `navigate`.**

4.2. O `invalidarIdentidade(qc)` continua antes do destino, nos dois caminhos.

---

## 5. Os dois calços

Cópias do `finance.reset-password.tsx` — mesma estrutura, `ssr: false`, mesmo comentário

explicando para que servem —, com **o head vindo da ficha** (`MODULES.legal.appleTitle`,

`.themeColor`, `.iconSvg`), não de literais:

```tsx

// src/routes/legal.reset-password.tsx

// Existe dentro de /legal para que o link de recuperação aberto pela janela

// instalada do M4 Legal permaneça no escopo do manifesto.

export const Route = createFileRoute("/legal/reset-password")({

  ssr: false,

  head: () => ({ meta: [{ title: "Definir senha — M4 Legal" }, /* … da ficha … */] }),

  component: () => <ResetPasswordForm moduleKey="legal" />,

});

```

E o mesmo para `/care/reset-password` com `moduleKey="care"`.

5.1. ⏳ **Não mexa no head do `finance.reset-password.tsx`** — ele usa literais hoje; passar para

a ficha é arrumação de outro dia. Aqui ele só ganha o `moduleKey="finance"`.

---

## 6. As fichas

```ts

MODULES.legal.resetPath = "/legal/reset-password"   // era "/reset-password"

MODULES.care.resetPath  = "/care/reset-password"    // era "/reset-password"

```

⭐ **É esta linha que muda o destino do link no e-mail.** `finance` fica como está; `human` e

`supply` continuam `null`.

---

## O que não pode mudar

7. ⭐ **`/reset-password` genérico: pixel a pixel igual, e continua terminando em

   `navigate({ to: "/" })`.** Este é o item mais pesado do aceite.

8. **O Finance muda de propósito, e não é regressão:** mesma rota, mesmo caminho no e-mail, mas

   a tela passa a ser vermelha do Finance e o final passa a ser `/finance/lancamentos` em vez de

   `/`. **É o conserto.** Diga que viu, não "preserve" o comportamento antigo.

9. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções

   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

10. **Nenhuma rota de login nova.** `MODULES.legal.loginPath` continua `null` — `/legal/login` é

    404 e é outro prompt.

11. ⚠️ **Não dispare e-mail de teste** para endereço nenhum.

12. ⚠️ **Um risco que está fora do projeto e que você NÃO consegue conferir:** o `redirectTo`

    precisa estar na lista de URLs permitidas do Supabase. `/finance/reset-password` e

    `/legal/convite` já são usados, o que sugere curinga — **mas isso não está medido**. Se os

    caminhos novos não estiverem permitidos, o Supabase troca o link pela Site URL **em silêncio**.

    **Não tente conferir e não invente contorno**; quem confere sou eu, depois de publicar.

## Aceite

13. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole a assinatura nova do `ResetPasswordForm` e o bloco que escolhe cores/nome/link.

    2. Cole o trecho do destino final, com os dois caminhos à vista.

    3. Cole os dois calços novos, inteiros.

    4. Cole o `resetPath` das cinco fichas.

    5. ⭐ **Teste do contrário.** Abra `/reset-password` **sem token** e descreva a tela: fundo

       `#0a0a0a`, quadrado "M4", "M4 Gestão Fitness", e a mensagem de link inválido com o link

       laranja para `/auth`. **Tem de estar idêntica.**

    6. Abra `/finance/reset-password`, `/legal/reset-password` e `/care/reset-password` **sem

       token** e descreva cada uma — sem token a tela mostra "link expirou ou é inválido", que é o

       estado esperado; o que eu quero ver é **a cor e o nome de cada módulo**, e que as duas

       rotas novas **não dão 404**.

    7. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,

       **pare e explique antes de entregar**.

    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **exatamente os cinco** do item 1. Nenhuma migration,

       nenhum `types.ts`.

---

## [2026-09-01T05:34:02Z] USUÁRIO · main:user#00000000003125#usr:3Z6MOVLX

# Uma coisa: o botão de definir senha para de ser vermelho fora do Finance

1. **Escopo.** **Um arquivo**, `src/components/app/ResetPasswordForm.tsx`, e dentro dele **um

   elemento**: o `<Button type="submit">`. Mais nada — nem `registry.ts`, nem rota, nem banco,

   nem pacote. Se algo além disso parecer necessário, **pare e diga**.

2. **O que eu vi na tela, depois do prompt 45.** Abri `/legal/reset-password` na

   pré-visualização: ícone do Legal, "M4 Legal", painel azul `#1A2130`, borda do Legal — e o

   botão **vermelho**.

   O `<Button>` do shadcn usa `--primary`, e **`--primary` do aplicativo é `#B51F14`, o vermelho

   do Finance** (medido no `Legal_Paleta_Semantica_2026-09-01.md`). Então a ação principal de uma

   tela do jurídico está pintada com a identidade do financeiro.

   ⚠️ **Isto não é regressão do 45.** O botão já era vermelho antes — o 45 é que trouxe o resto

   da tela para a identidade certa e deixou o botão para trás. **Foi falha do meu prompt**, que

   listou todas as cores menos a do botão.

3. **A correção.** Com `moduleKey`, o botão usa o acento da ficha:

```tsx

// antes

<Button type="submit" disabled={loading} style={{ marginTop: 4 }}>

// depois

<Button

  type="submit"

  disabled={loading}

  style={

    brand

      ? { marginTop: 4, background: brand.accent, color: brand.accentText }

      : { marginTop: 4 }

  }

>

```

   Use o `brand` que o prompt 45 já criou no componente. **Sem `moduleKey`, o botão fica

   exatamente como está hoje** — o `<Button>` padrão, vermelho, na tela genérica.

4. **O que cada módulo passa a mostrar** — conferido na ficha, não chutado:

   | módulo | `accent` | `accentText` |

   |---|---|---|

   | finance | `#B51F14` | `#fff5f4` |

   | care | `#f0a830` | `#3a2400` |

   | legal | `LEGAL_AZUL` | `#07111f` |

   ⭐ **O Finance não muda visivelmente** — `brand.accent` dele já é o mesmo vermelho. É de graça,

   e é o teste do contrário embutido.

## O que não pode mudar

5. **`/reset-password` genérico: pixel a pixel igual**, botão vermelho incluído.

6. **Nenhuma outra cor, nenhum outro elemento.** As cores de erro continuam fora da ficha —

   erro é semântica, e semântica é igual em todo módulo.

7. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções

   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

8. ⚠️ **Não dispare e-mail de teste.**

## Aceite

9. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu

   para testar.**

   1. Cole o `<Button>` como ficou.

   2. Abra `/legal/reset-password` e descreva o botão — tem de ser **azul do Legal** com texto

      escuro.

   3. Abra `/care/reset-password` — botão **laranja** com texto escuro.

   4. ⭐ **Teste do contrário, duas partes:** `/finance/reset-password` continua com o botão

      vermelho de sempre, e `/reset-password` genérico continua **idêntico** — mesmo vermelho,

      mesmo quadrado "M4", mesmo "M4 Gestão Fitness".

   5. `bun run build` e `bun run test` passam — cole o resumo.

   6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

      **diga que deu vazio**. Espero **um**: `src/components/app/ResetPasswordForm.tsx`.

      Nenhuma migration, nenhum `types.ts`, nenhum `routeTree.gen.ts`.

---

## [2026-09-01T05:54:47Z] USUÁRIO · main:user#00000000003130#usr:BYPPNQCG

# O M4 Legal ganha a porta de entrada dele

1. **Escopo.** Seis arquivos, e só eles:

   | arquivo | o que muda |
   |---|---|
   | `src/routes/legal.login.tsx` | **novo** — a tela de entrada do Legal |
   | `src/routeTree.gen.ts` | **gerado** pelo TanStack por causa da rota nova |
   | `src/lib/modules/registry.ts` | `MODULES.legal.loginPath` deixa de ser `null` |
   | `src/lib/auth/erroAuth.ts` | **novo** — o tradutor de erro de autenticação, compartilhado |
   | `src/routes/finance.login.tsx` | passa a importar o tradutor em vez de ter cópia própria |
   | `src/routes/auth.tsx` | **só um comentário**, item 7 |

   Nenhuma migration, policy ou função de banco. Nenhum pacote novo. Nenhuma outra tela.
   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. Por que esta tela

`MODULES.legal.loginPath` é `null` e `/legal/login` é **404** — medido em produção. Consequência:
quem tem crachá só no jurídico entra pela porta genérica `/auth`, que se apresenta como
"M4 Gestão Fitness". O Finance e o Care têm porta própria desde sempre; **o Legal é o único
módulo ativo sem uma.**

⏳ **O que este prompt NÃO faz:** a tela de quem entrou e **não tem papel no módulo**. Ela exige
decidir onde mora a verificação (rota de layout do Legal, que não existe) e é passo separado.
**Não invente esse mecanismo aqui.**

---

## 3. A tela, copiada do que já existe — e com uma diferença

Use `src/routes/care.login.tsx` como molde: `ssr: false`, `validateSearch` com `redirect?`, o
`safeRedirect()` (que recusa o que não começa com `/`, o `//` e o que tem `\`), o `useEffect` que
manda quem já está logado para dentro, o formulário de e-mail e senha com
`supabase.auth.signInWithPassword`, e o rodapé dizendo que o acesso é **somente por convite**.

3.1. ⭐ **A diferença que importa: nenhuma cor escrita à mão.** O `care.login.tsx` tem
`const CARE = "#f0a830"` e o `finance.login.tsx` tem `const FIN = "#B51F14"` — os dois
desobedecem a convenção. **A tela nova lê tudo de `MODULES.legal.brand`:**

| onde | campo da ficha |
|---|---|
| fundo da página | `brand.pageBg` |
| painel / cartão | `brand.panelBg` |
| bordas | `brand.border` |
| título e nome | `brand.heading` |
| texto e rótulos | `brand.text` |
| textos secundários | `brand.muted` |
| fundo e borda dos campos | `brand.inputBg`, `brand.inputBorder` |
| botão **Entrar** | `brand.accent` com `brand.accentText` |
| ícone do quadrado | `MODULES.legal.iconSvg` |
| nome e subtítulo | `MODULES.legal.name`, `.subtitle` |

⚠️ **Não "arrume" o `care.login.tsx` nem o `finance.login.tsx` para lerem a ficha.** É certo, e é
outro prompt — aqui eles só não podem mudar.

3.2. **Depois do login:** com `redirect` válido, `window.location.href = safeTo`; sem ele,
`window.location.assign(MODULES.legal.home ?? "/legal/contratos")`.
⚠️ `home` é `string | null` e o `navigate` tipado não aceita — é o mesmo motivo do prompt 45, e o
`finance.login.tsx` e o `care.login.tsx` já resolvem assim. **Nada de `as never` nem `as any`.**

3.3. ⭐ **O "Esqueci a senha" chama o módulo certo:**

```ts
const { sendPasswordReset } = await import("@/lib/shared/passwordReset");
await sendPasswordReset({ data: { email: email.trim(), moduleKey: "legal" } });
```

**É o fecho da corrente que o prompt 43 abriu:** a porta do jurídico manda o e-mail do jurídico,
que volta para `/legal/reset-password`, que é a tela do jurídico.

3.4. **O head vem da ficha** (`MODULES.legal.appleTitle`, `.themeColor`, `.iconSvg`), com
`{ title: "Entrar — M4 Legal" }`. Mesmo padrão do `legal.reset-password.tsx`.

3.5. O `← Voltar` aponta para `/auth`, igual ao Finance e ao Care.

---

## 4. O tradutor de erro vira compartilhado

O `finance.login.tsx` tem um `traduzErroAuth` bom (credencial inválida, e-mail não confirmado,
excesso de tentativas, e-mail inválido, usuário não encontrado). O `auth.tsx` tem um ainda maior.
**Um terceiro cópia-e-cola seria o começo do apodrecimento.**

4.1. Crie `src/lib/auth/erroAuth.ts` exportando `traduzErroAuth(msg: string): string` com
**exatamente** o corpo que hoje está no `finance.login.tsx` — cópia, não reescrita.

4.2. `finance.login.tsx` apaga a função local e passa a importar. ⭐ **As mensagens do Finance
têm de continuar idênticas, palavra por palavra.**

4.3. `legal.login.tsx` importa a mesma.

4.4. ⏳ **`care.login.tsx` e `auth.tsx` ficam como estão.** As versões deles são diferentes, e
unificar mudaria mensagem que o usuário lê — decisão de outro dia, não arrumação de hoje.
**Anote como dívida no topo do `erroAuth.ts`, em um comentário.**

---

## 5. A ficha

```ts
MODULES.legal.loginPath = "/legal/login"   // era null
```

⚠️ **Só esta linha no `registry.ts`.** `resetPath`, `invitePath`, `menu` e `rolesTable` ficam como
estão.

⭐ **Efeito colateral bom, e é para conferir:** o `ResetPasswordForm` usa
`mod?.loginPath ?? "/auth"` na mensagem de link expirado. Com a ficha preenchida,
`/legal/reset-password` passa a mandar a pessoa para **`/legal/login`** em vez de `/auth` —
**sem tocar no componente.** É a ficha fazendo o trabalho.

---

## 6. O que não pode mudar

- **O Finance e o Care não mudam em nada** — nem cor, nem mensagem, nem comportamento. O
  `finance.login.tsx` só troca a origem da função.
- **Nenhuma rota existente muda.** `/auth` continua funcionando exatamente como hoje.
- **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções
  `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
- ⚠️ **Não dispare e-mail de teste** para endereço nenhum.

## 7. O comentário do `auth.tsx` — e só o comentário

Dentro de `GenericAuth.handleReset` existe um bloco marcado `PROVISÓRIO` que diz *"Ela existe
porque o M4 Legal ainda não tem /legal/login"*. **Isso deixa de ser verdade neste prompt.**
Troque **apenas o texto do comentário** por:

```ts
// PROVISÓRIO. Esta é a porta genérica: ela não é de módulo nenhum — o título da rota é
// "Entrar — M4 Gestão Fitness" e é para cá que o "Voltar" das portas de módulo aponta.
// Ela herda "care" só porque é o que já fazia antes de a senha virar por módulo.
// Desde o prompt 46 todos os módulos ativos têm porta própria (/finance/login, /care/login,
// /legal/login), então esta tela não é mais a única entrada de ninguém. Aposentar o login
// genérico é decisão de produto, não arrumação — enquanto ela existir, o módulo dela é este.
```

⚠️ **A chamada continua com `moduleKey: "care"`. Não mexa no código, só no comentário.**

## Aceite

8. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
   para testar** — prefiro o item em branco com a razão escrita.

   1. Cole `src/routes/legal.login.tsx` inteiro.
   2. Cole `src/lib/auth/erroAuth.ts` e o trecho do `finance.login.tsx` que passou a importar.
   3. **Busque por `#468add`, `#0f1218`, `#1A2130` e `LEGAL_` dentro de `legal.login.tsx`** e cole
      o resultado: tem de vir **vazio**, fora o import da ficha. ⭐ Nenhuma cor à mão.
   4. Abra `/legal/login` e descreva a tela: cores do Legal, ícone da balança, "M4 Legal",
      botão **azul** com texto escuro, e a frase de acesso por convite.
   5. **Entre com o seu usuário** e diga onde caiu — tem de ser `/legal/contratos`.
   6. ⭐ **Teste do contrário.** Abra `/finance/login` e `/care/login` e descreva as duas: têm de
      estar **idênticas**. E force um erro no Finance (senha errada) para mostrar que a mensagem
      continua a mesma: *"E-mail ou senha incorretos."*
   7. ⭐ **O efeito da ficha, sem tocar no componente:** abra `/legal/reset-password` **sem
      token** e mostre que a mensagem de link inválido agora aponta para **`/legal/login`**, e
      não mais para `/auth`.
   8. Cole o comentário novo do `auth.tsx` como ficou, e confirme que a **chamada** continua
      `moduleKey: "care"`.
   9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,
      **pare e explique antes de entregar**.
   10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **exatamente os seis** do item 1, `routeTree.gen.ts`
       incluído. Nenhuma migration, nenhum `types.ts`.

---

## [2026-09-01T06:24:13Z] USUÁRIO · main:user#00000000003137#usr:4KSPS6WO

# A tela de carregamento do M4 Legal — e o `if (modulo)` que sobrou no `__root`

1. **Escopo.** Dois arquivos, e só eles:

   | arquivo | o que muda |
   |---|---|
   | `src/components/legal/LegalSplash.tsx` | **novo** — a balança que pesa |
   | `src/routes/__root.tsx` | o `BootSplash` passa a escolher pela ficha, não por `if` |

   Nenhuma migration, policy ou função de banco. Nenhuma rota. Nenhum pacote novo. Nenhuma outra
   tela. **Não mexa no `head()` do `__root`** — o `/legal/*` já é resolvido pelo `server.ts`
   através de `ssrHeadRewrite`. Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O defeito, medido no celular

Abrindo qualquer tela do jurídico, a espera mostra **"M4 · GESTÃO FITNESS · Carregando…"** — o
`NeutralSplash`. O Finance tem o `LoadingSplash` e o Care tem o `CareSplash`; **o Legal não tem**.

E o motivo está no `BootSplash`, dentro do `__root.tsx`:

```ts
if (hasCareInvite || path === "/care" || path.startsWith("/care/") || path.startsWith("/care.")) {
  return <CareSplash />;
}
const isFinance = FINANCE_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
return isFinance ? <LoadingSplash /> : <NeutralSplash />;
```

3. **É a mesma regra violada do prompt 42**, no último lugar que ainda a desobedecia:

   > **Se muda por módulo, sai da ficha — nunca `if (modulo)` dentro do componente.**

   O cabeçalho já obedece. A tela de carregamento é a última.

---

## 4. `src/components/legal/LegalSplash.tsx`

4.1. **Molde:** `src/components/app/CareSplash.tsx`. Mesma estrutura, mesmos tempos
(`fading` em 1400 ms, `gone` em 1900 ms, transição de opacidade .45s), mesmo `position:fixed`,
`inset:0`, `zIndex:9999`, e a mesma roda de 12 traços no rodapé.

⚠️ **Fica na pasta do módulo, `src/components/legal/`, e não em `components/app/`.** O
`CareSplash` e o `LoadingSplash` moram em `app/` — é dívida antiga e **não é para movê-los aqui**.
Módulo novo põe a tela dele na pasta dele.

4.2. **Cores e traço saem da marca, nenhuma escrita à mão.** Importe de
`@/lib/legal/marca`: `LEGAL_AZUL`, `LEGAL_QUADRADO_BG`, `LEGAL_QUADRADO_BORDA`, `LEGAL_TRACO`.
O fundo da tela vem de `MODULES.legal.brand!.pageBg`, e os textos de `brand.heading` e
`brand.muted`. Nada de `#468ADD` digitado.

4.3. **O nome é `"M4 Legal"`**, com "Legal" em `LEGAL_AZUL` e "M4 " em `brand.heading`; abaixo,
`Jurídico` em `brand.muted`, 12px, `letter-spacing: .4px`. ⚠️ O `marca.ts` manda: **nunca só
"Legal"**.

---

## 5. ⭐ A animação — é aqui que o prompt se ganha ou se perde

O ícone é a balança do lucide (`Scale`), **mas não dá para usar o componente `<Scale>`**: ele
devolve os cinco traços num bloco só, e a animação precisa separá-los. Escreva o `<svg>` à mão,
com `stroke={LEGAL_AZUL}` e `strokeWidth={LEGAL_TRACO}`:

```tsx
<svg viewBox="0 0 24 24" fill="none" stroke={LEGAL_AZUL} strokeWidth={LEGAL_TRACO}
     strokeLinecap="round" strokeLinejoin="round" width={44} height={44}>
  {/* PARADOS — o poste e o pé nunca se movem */}
  <path d="M12 3v18" />
  <path d="M7 21h10" />
  {/* PESA — a viga gira no topo do poste, em (12,5) */}
  <g className="m4legal-viga">
    <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    {/* Os pratos PENDURAM: giram ao contrário para continuarem de pé */}
    <g className="m4legal-prato-e">
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
    </g>
    <g className="m4legal-prato-d">
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
    </g>
  </g>
</svg>
```

```css
@keyframes m4legal-pesa {
  0%      { transform: rotate(-6.5deg); }
  40%,60% { transform: rotate(6.5deg); }
  100%    { transform: rotate(-6.5deg); }
}
@keyframes m4legal-contrapeso {
  0%      { transform: rotate(6.5deg); }
  40%,60% { transform: rotate(-6.5deg); }
  100%    { transform: rotate(6.5deg); }
}
.m4legal-viga    { transform-box: view-box; transform-origin: 12px 5px; animation: m4legal-pesa 2.2s ease-in-out infinite; }
.m4legal-prato-e { transform-box: view-box; transform-origin:  5px 8px; animation: m4legal-contrapeso 2.2s ease-in-out infinite; }
.m4legal-prato-d { transform-box: view-box; transform-origin: 19px 8px; animation: m4legal-contrapeso 2.2s ease-in-out infinite; }
```

5.1. ⭐ **A regra por trás disso, para não se perder:** **numa marca com parte fixa e parte móvel,
animar o conjunto destrói o sentido.** A balança significa alguma coisa porque a viga se move
**contra** um poste parado; girando tudo junto, vira balança caindo. O `40%,60%` existe para ela
**inclinar, segurar e voltar** — pesar, não oscilar.

5.2. **O pulso da borda do quadrado é copiado do Care**, trocando laranja por `LEGAL_AZUL`:
`box-shadow: 0 0 16px 1px rgba(70,138,221,.32)` no meio do ciclo, e a borda indo de
`LEGAL_QUADRADO_BORDA` a `LEGAL_AZUL`.

5.3. ⚠️ **Se, no iPhone, o ícone inteiro girar em vez de só a viga, PARE e diga.** A causa seria o
`transform-box: view-box`; **não invente contorno** — eu decido o que fazer.

5.4. Respeite `@media (prefers-reduced-motion: reduce)`: sem animação, a tela aparece parada.

---

## 6. O `__root.tsx` passa a escolher pela ficha

6.1. O bloco de `if` do `BootSplash` **sai**, e no lugar entra um mapa — **mesma forma do
`MENU_ICONS` que o prompt 42 criou no `AppShell`**:

```ts
const SPLASHES: Partial<Record<ModuleKey, () => JSX.Element | null>> = {
  finance: LoadingSplash,
  care: CareSplash,
  legal: LegalSplash,
};
```

e a escolha passa a ser `moduleForPath(path)` → `SPLASHES[mod.key]` → `NeutralSplash` como padrão.

6.2. ⚠️ **O caso especial do `care_invite` continua.** A tela `/auth?care_invite=…` é o aceite do
Care e tem de continuar mostrando o `CareSplash`, **antes** de qualquer olhada no caminho — o
caminho ali é `/auth`, que não é de módulo nenhum.

6.3. ⚠️ **`NeutralSplash` continua sendo o padrão** de tudo que não é módulo: `/`, `/auth`,
`/hub`, `/ferramentas/*`, `/reset-password`.

6.4. ⭐ **Módulo sem tela própria não pode quebrar:** `human` e `supply` não estão no mapa e caem
no `NeutralSplash` — é o que já acontece hoje e tem de continuar.

## O que não pode mudar

7. **O Finance e o Care continuam com as telas de hoje, idênticas** — inclusive o
   `/auth?care_invite=`. Este é o item mais pesado do aceite.
8. **`CareSplash.tsx`, `LoadingSplash.tsx` e `NeutralSplash.tsx` saem intocados.**
9. **O `head()` do `__root` sai intocado**, e nenhuma rota é criada.
10. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções
    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

## Aceite

11. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole `LegalSplash.tsx` inteiro.
    2. Cole o `BootSplash` como ficou, com o mapa.
    3. **Busque `#468` , `#1A2130`, `#27466F` e `#0f1218` dentro de `LegalSplash.tsx`** e cole o
       resultado: tem de vir **vazio** — tudo vem de `marca.ts` e da ficha.
    4. Abra `/legal/contratos` e descreva a tela de carregamento: quadrado azul pulsando, balança,
       "M4 Legal", "Jurídico", roda embaixo. ⭐ **E diga explicitamente se o poste e o pé ficaram
       parados** — é o ponto do prompt.
    5. ⭐ **Teste do contrário, três partes.** `/finance/lancamentos` continua com o gráfico que se
       desenha; `/care` continua com a chave inglesa; e `/` (ou `/hub`) continua com o
       `NeutralSplash`. Descreva as três.
    6. **O caso especial:** abra `/auth?care_invite=teste` e confirme que aparece o `CareSplash`,
       e não o neutro.
    7. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,
       **pare e explique antes de entregar**.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **exatamente dois**. Nenhuma migration, nenhum `types.ts`,
       nenhum `routeTree.gen.ts` (não há rota nova).

---

## [2026-09-01T06:35:48Z] USUÁRIO · main:user#00000000003143#usr:JCUH5243

# O guarda compartilhado para de ser o guarda do Finance

1. **Escopo.** **Um arquivo**, `src/routes/_authenticated/route.tsx`, e dentro dele **só o
   `beforeLoad`**. Nada de banco, nenhuma rota, nenhuma tela, nenhum pacote, e o
   `AuthenticatedLayout` sai intocado. Se algo além disso parecer necessário, **pare e diga**.

---

## 2. O defeito, lido no código

O `_authenticated` é o guarda de **todas** as telas com sessão — e as telas do M4 Legal moram
debaixo dele (`_authenticated/legal/contratos.tsx`, `contratos_.$contratoId.tsx`, `usuarios.tsx`).
Mas ele decide **pelo papel global do Finance, sem olhar o caminho**:

```ts
// sem sessão → sempre a porta do Finance, mesmo vindo do /legal
throw redirect({ to: "/finance/login", search: { redirect: location.href } });

// papel que não é do Finance → sempre o Care, venha de onde vier
if (profile.role !== "admin" && profile.role !== "manager" &&
    profile.role !== "socio_investidor" && profile.role !== "viewer") {
  throw redirect({ to: "/care" });
}

// sócio-investidor → lista de permitidas que só tem caminho do Finance
const permitidas = ["/finance/portal", "/finance/perfil", …];
if (!permitidas.some((p) => location.pathname.startsWith(p))) {
  throw redirect({ to: "/finance/portal" });
}
```

3. ⭐ **A consequência, medida no dado de hoje.** O primeiro convidado do M4 Legal tem papel
   global **`socio_investidor`** e foi convidado como **`diretor`** do jurídico. Quando ele
   aceitar o convite, o `/legal/convite` manda para `/legal/contratos` — e este `beforeLoad`
   **vai jogá-lo em `/finance/portal`**, porque nenhum caminho `/legal/…` está na lista de
   permitidas.

   **As policies do Legal deixariam ele entrar. Ele nunca chega na rota.**

   E o mesmo vale para um técnico do Care que abra o jurídico: cai no `/care`. Isso já estava
   escrito no §6 do padrão — *"alguém do jurídico cai numa tela de manutenção de esteira"* — e
   nunca foi consertado.

4. **A regra violada é a de sempre:** *se muda por módulo, sai da ficha, nunca escrito à mão
   dentro do componente.* Aqui o componente é o guarda, e o que está escrito à mão são os
   caminhos e os papéis **de um módulo só**.

---

## 5. O que passa a valer

5.1. No começo do `beforeLoad`, descubra o módulo pelo caminho — **pela ficha, não por
`startsWith` escrito à mão**:

```ts
import { moduleForPath } from "@/lib/modules/registry";
const mod = moduleForPath(location.pathname);
const isFinance = mod?.key === "finance";
```

5.2. **O que continua valendo para TODO MUNDO** (são regras do aplicativo, não do Finance) —
não mexa nelas:

- a sessão (`sessaoQueryOptions`), e o `catch` que redireciona quem não tem;
- `precisaCriarSenha(...)` → `ROTA_CRIAR_SENHA`;
- `!profile.onboarded` → `/onboarding`;
- `profile.status !== "approved"` → `/aguardando-aprovacao`.

5.3. ⭐ **O que passa a valer SÓ quando `isFinance`** — os quatro blocos de papel, exatamente
como estão hoje, apenas dentro do `if`:

| bloco | hoje | passa a ser |
|---|---|---|
| papel fora dos quatro do Finance → `/care` | global | **só no Finance** |
| `viewer` → lista de permitidas | global | **só no Finance** |
| `socio_investidor` → lista de permitidas | global | **só no Finance** |
| admin/manager em `/portal` ou seletor → `/hub` | global | **só no Finance** |

⚠️ **Não reescreva a lógica dos blocos.** Copie como está e envolva. Qualquer mudança dentro
deles é fora do escopo.

5.4. **A porta de entrada passa a ser a do módulo.** Quem chega sem sessão em `/legal/contratos`
tem de cair em `/legal/login`, não no do Finance:

```ts
const login = mod?.loginPath ?? "/finance/login";
throw redirect({ href: `${login}?redirect=${encodeURIComponent(location.href)}` });
```

⚠️ **Use a forma que aceite uma string sem cast.** O `to` do TanStack é tipado contra a árvore de
rotas e `loginPath` é `string | null`. **Se `redirect({ href })` não existir nesta versão, PARE e
diga** — não force com `as never`, `as any`, nem troque por uma escada de `if` com caminhos
escritos à mão. Eu decido o que fazer.

---

## 6. O que este prompt deliberadamente NÃO faz

6.1. ⏳ **Não cria a tela de quem não tem papel no módulo.** Depois desta mudança, alguém sem
crachá do Legal que abra `/legal/contratos` **entra e vê listas vazias** — a RLS devolve zero
linhas e a tela não explica nada. **É exatamente o que já acontece hoje com um admin sem crachá**,
e é o próximo prompt. Estado intermediário conhecido, não descuido.

⚠️ **A defesa do dado continua sendo a RLS**, que não muda aqui: ninguém passa a ver contrato de
ninguém. O que muda é quem **alcança a rota**.

6.2. ⏳ **Não mexe no `AuthenticatedLayout`.** ⚠️ Anotado como dívida para outro dia: ele
renderiza `<FinanceAssistant />` para **todas** as rotas com sessão, inclusive as do Legal. O
gatilho do Orion no cabeçalho já está fechado por `isFinanceModule` desde o prompt 42, mas o
componente continua montado fora do Finance. **Não conserte aqui.**

## O que não pode mudar

7. ⭐ **Nada muda para quem usa o Finance.** Mesmos redirecionamentos, mesma ordem, mesmas listas.
   É o item mais pesado do aceite.
8. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções
   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
9. Nenhuma rota nova, nenhum `routeTree.gen.ts`, nenhuma migration, nenhum `types.ts`.

## Aceite

10. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
    para testar** — prefiro o item em branco com a razão escrita.

    1. Cole o `beforeLoad` inteiro, como ficou.
    2. Confirme em palavras quais checagens ficaram **fora** do `if (isFinance)` e por quê.
    3. ⭐ **Teste do contrário, com o seu usuário admin.** Descreva o que acontece em:
       `/finance/lancamentos` (abre), `/finance/portal` sem `?as=` (vai para `/hub`),
       `/finance/portal?as=<algum id>` (fica na pré-visualização). **Tem de ser igual a hoje.**
    4. `/legal/contratos` continua abrindo normalmente para o admin.
    5. ⚠️ **O que você NÃO consegue testar, e eu quero por escrito:** o comportamento de um
       `socio_investidor` e de um técnico do Care, porque você não tem esses usuários. **Deixe o
       item em branco dizendo isso** — não descreva o que "deveria" acontecer como se tivesse
       testado.
    6. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ Se algum teste de rota ou de
       guarda precisou mudar, **pare e explique antes de entregar**: teste que muda junto com a
       regra que ele deveria proteger não protege nada.
    7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **um**.

---

## [2026-09-01T06:45:51Z] USUÁRIO · main:user#00000000003148#usr:VWUZDFMR

# A tela de quem entra no módulo sem crachá

1. **Escopo.** Quatro arquivos:

   | arquivo | o que é |
   |---|---|
   | `src/lib/legal/cracha.ts` | **novo** — a pergunta "eu tenho crachá no Legal?", com cache |
   | `src/components/app/SemPapelModulo.tsx` | **novo** — a tela, genérica, movida pela ficha |
   | `src/routes/_authenticated/legal/route.tsx` | **novo** — a rota de layout que decide |
   | `src/routeTree.gen.ts` | **gerado** pelo TanStack por causa da rota nova |

   Nenhuma migration, policy ou função de banco. Nenhum pacote. Nenhuma tela existente muda.
   Se algo fora disso parecer necessário, **pare e diga**.

---

## 2. O que falta, e por quê agora

É o último item do inventário mínimo de telas do §6 do padrão. Depois do prompt 48, quem tem
conta no M4 mas **não tem crachá no Legal** alcança `/legal/contratos` — e vê **listas vazias**,
porque a RLS devolve zero linhas e a tela não explica nada. Parece defeito; é falta de acesso.

⚠️ **A defesa do dado continua sendo a RLS e não muda aqui.** Esta tela é para a pessoa
entender, não para proteger o dado.

---

## 3. A pergunta do crachá — e ela já é barata

A policy `legal_user_roles_ler_o_proprio` é `SELECT` com `user_id = auth.uid()`: **qualquer um já
pode ler o próprio crachá.** Não invente função `security definer` nem RPC nova.

```ts
// src/lib/legal/cracha.ts
supabase.from("legal_user_roles").select("role, unit_id").eq("user_id", userId)
```

3.1. ⚠️ **O `.eq("user_id", userId)` é obrigatório, não é otimização.** Quem é direção enxerga
**todas** as linhas pela policy `legal_user_roles_direcao` — sem o filtro, a pergunta "eu tenho
crachá?" daria `true` para qualquer um que a direção enxergasse.

3.2. **Cache curto, pelo mesmo motivo do `sessaoQueryOptions`:** *cache de identidade é cache de
permissão.* Use `staleTime: SESSAO_STALE_MS` importado de `@/lib/shared/sessaoQuery` — **não
escreva 30000 à mão**, é a segunda cópia da mesma regra.

3.3. ⭐ **Falha de rede NÃO é ausência de crachá.** Se a consulta der erro, **deixe a pessoa
passar** e quem decide é a RLS — ela vê listas vazias, que é o comportamento de hoje. Uma
oscilação de rede não pode trancar ninguém fora do módulo. Deixe isso escrito em comentário.

---

## 4. A tela, genérica e movida pela ficha

`src/components/app/SemPapelModulo.tsx`, recebendo `moduleKey`:

```tsx
export function SemPapelModulo({ moduleKey }: { moduleKey: ModuleKey })
```

4.1. **Por que genérica e por que em `components/app/`:** ela é **uma tela só com o dado do
módulo** — ícone, nome, cor e destino saem de `MODULES[moduleKey]` e de `brand`. É o mesmo caso
do `ResetPasswordForm`. ⚠️ **Diferente do `LegalSplash`**, que é arte própria de cada módulo e por
isso mora na pasta do módulo. **A regra: peça igual para todos, parametrizada pela ficha, fica no
shell; peça que é do módulo fica no módulo.**

4.2. **O que a tela diz** (o texto usa `MODULES[k].name`, nunca "Legal" cravado):

- o quadrado com `iconSvg` do módulo, como nas telas de senha e login;
- título: **“Você ainda não tem acesso ao M4 Legal”**;
- corpo: que o acesso é **por convite**, e que quem administra os contratos pode enviar um;
- um botão **Voltar ao hub** → `/hub`, com `brand.accent` / `brand.accentText`.

⚠️ Cores de `MODULES[k].brand`, nenhuma escrita à mão. Nada de âmbar, nada de vermelho: **isto
não é erro nem alerta, é ausência de permissão.**

---

## 5. A rota de layout

`src/routes/_authenticated/legal/route.tsx` — passa a ser o pai de `/legal/contratos`,
`/legal/contratos/$contratoId` e `/legal/usuarios`.

5.1. No `beforeLoad`, semeie a pergunta e devolva a resposta ao componente:

```ts
beforeLoad: async ({ context }) => {
  const temCracha = await ...ensureQueryData(crachaLegalQueryOptions(context.user.id))...
  return { temCracha };
}
```

O `context.user` vem do `beforeLoad` do `_authenticated`, que já rodou. **Não repita a consulta de
sessão.**

5.2. O componente renderiza `<Outlet />` quando tem crachá e `<SemPapelModulo moduleKey="legal" />`
quando não tem. ⚠️ **Não lance `redirect`:** mandar a pessoa para outro lugar esconde o motivo, e
o motivo é o ponto desta tela. A URL fica onde está.

5.3. ⚠️ **As telas públicas do Legal NÃO passam por aqui, e não podem passar:** `/legal/login`,
`/legal/convite` e `/legal/reset-password` são rotas de raiz, fora do `_authenticated`. **Se
alguma delas cair sob este layout, o aceite do convite quebra** — quem aceita ainda não tem
crachá no instante em que abre a página.

5.4. ⏳ **Uma consequência conhecida, e ela é coerente:** o menu do cabeçalho continua mostrando
**Acesso** para quem não tem crachá (o `nivel: "modulo"`, dívida registrada no prompt 42).
Clicando, a pessoa cai em `/legal/usuarios` — que também está sob este layout e mostra **a mesma
tela**. Não conserte o `nivel` aqui.

## O que não pode mudar

6. **Quem tem crachá não sente nada** — mesma tela, mesma velocidade. A consulta é uma, cacheada,
   e roda junto com a de sessão.
7. **O Finance e o Care saem intocados.** Nenhuma rota deles passa por este layout.
8. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções
   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

## Aceite

9. Teste você mesmo e diga o resultado de cada item. **Não escreva que testou o que não deu
   para testar** — prefiro o item em branco com a razão escrita.

   1. Cole `cracha.ts`, `SemPapelModulo.tsx` e a rota de layout, inteiros.
   2. Confirme que o `.eq("user_id", …)` está lá e diga, em palavras, o que aconteceria sem ele.
   3. Mostre o trecho do tratamento de erro e confirme: **falha de consulta deixa passar.**
   4. Com o seu usuário (que **tem** crachá): `/legal/contratos`, `/legal/usuarios` e o detalhe de
      um contrato abrem normalmente. ⭐ **O detalhe do contrato importa** — o arquivo se chama
      `contratos_.$contratoId.tsx` e o `_` faz ele sair do layout de `contratos`; confirme que ele
      **continua dentro** do layout de `legal`.
   5. ⭐ **A tela em si.** Force temporariamente o galho de "sem crachá" (uma constante, um
      `true`), abra `/legal/contratos`, **descreva o que apareceu** — e **desfaça**. Depois busque
      no arquivo pelo que você usou para forçar e **cole o resultado provando que saiu**.
   6. ⭐ **Teste do contrário, e é o que mais importa aqui:** abra `/legal/convite` e
      `/legal/login` e confirme que **não** passam por este layout — nenhuma das duas pode mostrar
      a tela de sem-crachá. Se qualquer uma passar, **pare e diga**: o aceite do convite quebra.
   7. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste precisou mudar,
      **pare e explique antes de entregar**.
   8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
      **diga que deu vazio**. Espero **exatamente quatro**, `routeTree.gen.ts` incluído. Nenhuma
      migration, nenhum `types.ts`.

---

## [2026-09-01T06:52:54Z] USUÁRIO · main:user#00000000003153#usr:XTN5UMTC

# Uma rota: `/legal` deixa de ser uma tela em branco

1. **Escopo.** Um arquivo novo e o gerado:

   | arquivo | o que é |

   |---|---|

   | `src/routes/_authenticated/legal/index.tsx` | **novo** — o índice do módulo, que só redireciona |

   | `src/routeTree.gen.ts` | **gerado** pelo TanStack |

   Nada de banco, nenhuma outra tela, nenhum componente, nenhum pacote. Se algo além disso

   parecer necessário, **pare e diga**.

2. **O que eu medi, depois do prompt 49.** Abri `https://…/legal` e apareceu isto:

   > **“Está demorando mais que o normal. Recarregar · Ir para o login”** — dentro do cabeçalho

   > do M4 Legal, com o corpo vazio.

   **Antes do 49, `/legal` era 404.** A rota de layout tornou `/legal` endereçável, e como não

   existe índice, o `Outlet` não tem filho: a rota fica pendente, o `BootStuck` do `__root` conta

   10 segundos e mostra o aviso de demora. **A tela não está demorando — ela não existe.**

   Aviso de falha para uma coisa que não falhou é pior que 404.

3. **É o mesmo buraco que o Finance e o Care não têm:** `src/routes/finance.index.tsx` e

   `src/routes/care.index.tsx` existem. **O Legal era o único módulo sem índice**, e isso só

   passou a doer quando ele ganhou layout.

## 4. A correção

```tsx

// src/routes/_authenticated/legal/index.tsx

// O módulo não tem tela de índice própria: `/legal` manda para a home da ficha.

export const Route = createFileRoute("/_authenticated/legal/")({

  beforeLoad: () => {

    throw redirect({ href: MODULES.legal.home ?? "/legal/contratos" });

  },

});

```

4.1. ⚠️ **O destino vem da ficha (`MODULES.legal.home`), não escrito à mão.** É a mesma razão de

sempre: se a home do módulo mudar, este arquivo não pode ficar para trás.

4.2. ⚠️ **`href` e não `to`**, pelo mesmo motivo do prompt 48: `home` é `string | null` e o `to`

é tipado contra a árvore de rotas. **Nada de `as never` nem `as any`.**

4.3. **Redireciona no `beforeLoad`, sem componente.** A rota não tem tela — quem chega em

`/legal` nunca deve ver nada, só ir para `/legal/contratos`.

## O que não pode mudar

5. **A guarda de crachá do prompt 49 continua valendo.** Quem não tem crachá e for para `/legal`

   é redirecionado para `/legal/contratos` e **lá** vê a tela de sem-crachá — o redirecionamento

   é do índice, a explicação é do layout. ⚠️ **Não replique a checagem de crachá aqui.**

6. **`/legal/contratos`, `/legal/contratos/$contratoId` e `/legal/usuarios` não mudam.**

7. **`/legal/login`, `/legal/convite` e `/legal/reset-password` continuam fora de tudo isto.**

8. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13** funções

   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

## Aceite

9. Teste você mesmo e diga o resultado de cada item.

   1. Cole o arquivo novo inteiro.

   2. Abra `/legal` e diga onde você parou. Tem de ser `/legal/contratos`, **sem** passar pelo

      aviso de "está demorando mais que o normal".

   3. ⭐ **Teste do contrário:** `/legal/contratos`, o detalhe de um contrato e `/legal/usuarios`

      continuam abrindo iguais; e `/finance` e `/care` continuam indo para as home deles.

   4. `bun run build` e `bun run test` passam — cole o resumo.

   5. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

      **diga que deu vazio**. Espero **dois**, `routeTree.gen.ts` incluído.

---

## [2026-09-01T15:28:18Z] USUÁRIO · main:user#00000000003158#usr:3PYCDIRT

# Corrigir o nome do parâmetro do endpoint de check-ins de agregador — texto para colar no Lovable

Cole exatamente o que está entre as linhas.

---

Uma correção pequena e cirúrgica em **`src/lib/integrations/evoCatalogo.ts`**, mais um ajuste

de rótulo. **Não toca no `AppShell`, no DRE, no worker do banco, em SQL nem em RLS.** Continua

tudo `GET`, só leitura.

## Escopo — só estes arquivos

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evoCatalogo.ts` | Só o campo `amostraQuery` de três caminhos e o rótulo de um. Nada mais. |

| `src/lib/integrations/evo.functions.ts` | **Só se** a substituição de `{de}`/`{ate}` precisar mudar. Se não precisar, **não abra o arquivo.** |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga** — não crie.

**Não mexa** em `src/routes/_authenticated/finance/integracao-evo.tsx`, na sonda, no

espaçamento de requisições, na retomada por lote, na importação de recebíveis, no

`evo_deposit_dump`, no `evo_sales_dump` nem no filtro por `idBranchMember`.

## O problema, com o caso real

O catálogo manda a amostra de `/api/v1/management/aggregators/checkins/search` com

`startDate` e `endDate`. **Esses nomes não existem na API.** Foram inventados quando o campo

`amostraQuery` foi criado, sem consultar a documentação.

A documentação oficial (`https://evo-integracao.w12app.com.br/swagger/v1/swagger.json`) diz que

o endpoint aceita, com estas grafias exatas:

```

DtStart · DtEnd · IdBranch · IdBranchOrigin · CheckinBranchIds · Aggregators · Skip · Take

```

**`DtStart` e `DtEnd`, com D maiúsculo.** Como os nomes estavam errados, o filtro era ignorado

e a amostra voltava `{"total": 0, "list": []}` — o que foi lido como "não há check-in", quando

na verdade era "o filtro não foi entendido".

Isso importa porque o retorno desse endpoint traz, por check-in, **`idMember`**, **`product`**

e **`aggregator`** — que é exatamente a matéria-prima da conferência de repasse de Wellhub e

TotalPass. O caminho **já responde 200 nas três unidades**; só estava sendo chamado errado.

## O que fazer

### 1. Corrigir a `amostraQuery` de três caminhos

| Caminho | `amostraQuery` HOJE (errado) | `amostraQuery` NOVA |

|---|---|---|

| `/api/v1/management/aggregators/checkins/search` | `startDate={de}&endDate={ate}&take=3` | **`DtStart={de}&DtEnd={ate}&Take=3`** |

| `/api/v1/receivables` | `receivingDateStart={de}&receivingDateEnd={ate}&take=3` | **não mudar** — esses nomes estão certos |

| `/api/v1/entries` | `registerDateStart={de}&registerDateEnd={ate}&take=3` | **não mudar** — esses nomes estão certos |

Só a primeira linha muda. As outras duas estão na tabela para deixar claro que **não** devem

ser tocadas.

### 2. Acrescentar `amostraQuery` em `/api/v2/sales`

Hoje esse caminho não tem janela de data, e por isso a amostra volta `[]` de madrugada. Ponha:

```

amostraQuery: "saleDateStart={de}&saleDateEnd={ate}&take=3"

```

⚠️ **Se a API recusar esses nomes, não adivinhe outros.** Devolva o corpo do erro como está —

a mensagem do EVO costuma dizer o nome do campo que falta, e é isso que precisamos ler.

**Por que:** o retorno de `/api/v2/sales` traz `saleItens` embutido, com `discount`, `voucher`,

`idMembership` e `idMemberMembership`. Precisamos ver **uma venda real** para confirmar se esse

array vem preenchido — disso depende pedir ou não o `sales-items` à franqueadora.

### 3. Corrigir um rótulo

O rótulo de `/api/v1/management/aggregators/checkins/search` hoje é "Check-ins por agregador".

Troque para **"Check-ins por agregador (traz idMember, plano e agregador)"** — para quem abrir

a tela saber o que esperar antes de clicar.

## O que não pode mudar

- **A lista de 34 caminhos do catálogo continua com 34.** Não acrescente nem remova caminho.

- **Nenhum método que não seja `GET`.**

- A janela de `{de}`/`{ate}` continua sendo os **últimos 30 dias**, formato `YYYY-MM-DD`.

- A validação de `path` contra `EVO_CATALOGO` no servidor continua igual.

- Nada é gravado em tabela nem em cache — a amostra é para ler na hora.

- Sem emoji.

## Como conferir

1. Rodar a sonda na **Rio das Pedras** e clicar em **ver amostra** na linha

   `/api/v1/management/aggregators/checkins/search`. A URL mostrada tem de conter

   **`DtStart=`** e **`DtEnd=`**, e o corpo tem de vir com check-ins de verdade — não

   `{"total": 0}`.

2. O mesmo na **Aricanduva** e na **Taipas**.

3. Clicar em **ver amostra** em `/api/v2/sales`: a URL tem de conter a janela de data, e o

   corpo tem de trazer pelo menos uma venda com o array `saleItens`. **Se vier vazio ou der

   erro, não conserte adivinhando — mostre o erro.**

4. **Teste do contrário:** `/api/v1/receivables` e `/api/v1/entries` continuam com os mesmos

   nomes de parâmetro de antes, e continuam voltando 200 com até 3 linhas.

5. Na aba Rede, **nenhuma requisição que não seja GET**.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T15:44:34Z] USUÁRIO · main:user#00000000003163#usr:NSY6XPHE

# O bloco de importar extrato só existe para uma conta — texto para colar no Lovable

Cole exatamente o que está entre as linhas.

---

Uma correção em **`src/routes/_authenticated/finance/integracao-banco.tsx`**. **Não toca no

`AppShell`, no DRE, no worker, em SQL nem em RLS.** Nenhuma função de servidor muda.

## Escopo — um arquivo só

| Arquivo | Limite |

|---|---|

| `src/routes/_authenticated/finance/integracao-banco.tsx` | Só o bloco "Pedido manual de leitura" / "Importar extrato": repeti-lo por conta em vez de renderizar uma vez. Nada mais na tela muda. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga**.

**Não mexa** em `src/lib/integrations/banco.functions.ts`, em `banco.ts`, na tela de

conciliação, na tira de meses de outras telas, nem em nenhuma RPC.

## O problema, com o caso real e o número

A tela mostra as **três conexões** — Rio das Pedras, Aricanduva e Taipas — cada uma com seu

certificado e sua última execução. Mas o bloco de importação (a tira de 12 meses com

"Importar novamente", o "Visualizar" de cada mês e o accordion "Período personalizado")

**aparece uma vez só, preso à conta `Ag. 0001 · Cc. 130349218` da Rio das Pedras.**

Conferido na tela em 01/09: existem **12 botões "Importar novamente"** na página inteira,

todos no contexto da Rio das Pedras, e **um único** "Período personalizado". A legenda do bloco

diz, textualmente: *"Pedido manual de leitura — Ag. 0001 · Cc. 130349218."*

**A consequência é um buraco de dado que ninguém conseguia tapar.** Em agosto de 2026:

| Conta | Dias com lançamento em agosto | Dias úteis do mês |

|---|---|---|

| Rio das Pedras | 21 (depois de reimportar hoje) | 21 |

| **Aricanduva** | **10** — só de 18/08 em diante | 21 |

| **Taipas** | **10** — só de 18/08 em diante | 21 |

O histórico de `banco_sync_pedidos` mostra por quê: **nunca houve um pedido manual para a

Aricanduva nem para a Taipas em agosto.** Os últimos pedidos dessas duas contas foram de

01/07 a 31/07, feitos em 24 e 25 de agosto. O que existe de 18/08 em diante veio da rodada

automática diária do worker, que só busca dias recentes — ela nunca vai voltar e buscar o

começo do mês.

**Sem esse bloco por conta, os dias 01 a 17 de agosto da Aricanduva e da Taipas não têm como

entrar.** E qualquer número de agosto dessas duas unidades está errado até entrarem.

## O que fazer

1. **Renderizar o bloco de importação dentro do cartão de cada conta**, não uma vez fora

   deles. Cada conta ganha a sua tira de 12 meses, os seus botões e o seu "Período

   personalizado".

2. **A legenda passa a nomear a conta daquele cartão** — hoje ela diz "Ag. 0001 · Cc.

   130349218" fixo. Deve dizer a agência e a conta do cartão em que está.

3. **Cada bloco chama `puxarExtrato` com o `contaId` do próprio cartão.** A função de servidor

   já recebe `contaId`; é só parar de passar sempre o mesmo.

4. **O estado de carregamento é por conta.** Clicar em "Importar" na Aricanduva não pode

   desabilitar nem mostrar spinner nos botões da Taipas.

## O que não pode mudar

- **`puxarExtrato` e `banco_pedido_criar` não mudam.** Nenhuma validação nova, nenhuma

  removida — as regras de janela invertida, data futura, repetição em menos de 10 minutos e

  fila cheia continuam exatamente como estão, no banco.

- **Nada de SQL, nada de migração, nada de RLS.**

- O resto da tela — certificado, "Salvar", última execução, contas listadas — fica igual.

- A tira continua com **12 meses**, na mesma ordem, com os mesmos rótulos.

- Sem emoji.

## Como conferir

1. Abrir `/finance/integracao-banco` e contar: tem de haver **três** blocos de importação, um

   por conta, e **três** accordions "Período personalizado".

2. A legenda de cada bloco nomeia a conta certa: `130349218` na Rio das Pedras,

   `000130348107` na Aricanduva, `000130348066` na Taipas.

3. Clicar em **Importar novamente** no mês de **agosto/2026 da Aricanduva**. Depois de o

   pedido fechar, a Aricanduva tem de passar de **10 para 21 dias** com lançamento em agosto.

4. O mesmo na **Taipas**: de 10 para 21 dias.

5. **Teste do contrário:** a Rio das Pedras continua com 21 dias em agosto e o mesmo número de

   linhas de antes — reimportar não pode duplicar. (A deduplicação por `hash_dedupe` já existe

   e está funcionando: a última execução registrou "2 nova(s) · 61 repetida(s)".)

6. Enquanto a Aricanduva importa, os botões da Taipas continuam clicáveis.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T15:55:54Z] USUÁRIO · main:user#00000000003168#usr:E6D6MTLI

# Tirar o guarda do M4 Finance de dentro do M4 Legal

1. **Escopo.** **Um** arquivo:

   | arquivo | o que é |
   |---|---|
   | `src/routes/_authenticated/legal/contratos.tsx` | apaga o `beforeLoad` |

   Nenhuma rota nova, nenhum componente, nenhum arquivo gerado, nada de banco, nenhum pacote.
   Se algo além disso parecer necessário, **pare e diga**.

---

## 2. O que está errado hoje

2.1. No topo do arquivo:

```ts
export const Route = createFileRoute("/_authenticated/legal/contratos")({
  head: () => ({ meta: [{ title: "Contratos — M4 Legal" }] }),
  beforeLoad: ({ context }) => {
    // Só administrador: o resto volta para o cadastro de onde veio.
    const role = (context as { profile?: { role?: string } }).profile?.role;
    if (role !== "admin") throw redirect({ to: "/finance/cadastros" });
  },
  component: ContratosPage,
});
```

2.2. **Esse `role` é o papel global do aplicativo, não o crachá do M4 Legal.** O crachá do Legal
mora em `legal_user_roles`; este `if` pergunta outra coisa, de outro módulo.

2.3. **A consequência, medida no banco.** Existe um convite pendente para
`[e-mail redigido]` como **Diretor do M4 Legal**. O papel global dessa conta é
`socio_investidor`. No minuto em que ela aceitar:

```
/legal  →  /legal/contratos
  _authenticated        não é rota do Finance   → passa
  _authenticated/legal  tem crachá no Legal     → passa
  /legal/contratos      role ≠ "admin"          → redirect /finance/cadastros
  _authenticated        agora É rota do Finance, e socio_investidor não pode cadastros
                                                → redirect /finance/portal
```

> **O Diretor do jurídico cai no portal do investidor do financeiro.** Duas telas do M4 Finance,
> nenhuma delas do módulo para o qual ele foi convidado.

2.4. Isto é **leitura de código e de banco**, não medição de tela — não há sessão dessa pessoa
para abrir. As quatro linhas acima são determinísticas e estão citadas.

---

## 3. A correção

3.1. **Apague o `beforeLoad` inteiro. Não ponha nada no lugar.** A rota fica assim:

```ts
export const Route = createFileRoute("/_authenticated/legal/contratos")({
  head: () => ({ meta: [{ title: "Contratos — M4 Legal" }] }),
  component: ContratosPage,
});
```

3.2. ⚠️ **Remova também o `redirect` do import** do `@tanstack/react-router` se ele ficar sem uso
— o `Link` e o `createFileRoute` continuam sendo usados. **Não mexa em mais nenhum import.**

3.3. **Quem defende esta tela depois disso — três camadas que já existem:**

| camada | o que ela pergunta |
|---|---|
| `_authenticated` | tem sessão, senha criada, onboarding feito e status aprovado? |
| `_authenticated/legal` | tem crachá em `legal_user_roles`? Se não, mostra a tela de sem-crachá |
| **RLS** | `legal_contratos_ler` = `legal_pode_unidade(auth.uid(), unit_id)` — linha a linha |

3.4. **É exatamente a postura que `/legal/usuarios` já tem.** Aquela rota **não tem `beforeLoad`
nenhum** e deixa a defesa para a RLS e para a função `legal_direcao`. Esta fica igual.

3.5. ⚠️ **Efeito lateral, e é melhoria:** quem clica em «abrir no M4 Legal» a partir de
`/finance/cadastros` sem ter crachá no Legal passa a ver a **tela de sem-crachá explicando que o
acesso é por convite**, em vez de voltar ao cadastro sem explicação nenhuma.

---

## O que não pode mudar

4. **O corpo da tela não muda em nada.** A tabela, os quatro cartões, a linha que expande com os
   documentos, os botões **Ver, Baixar, Reenviar para leitura, Devolver e Remover**, o
   `STATUS_LABEL`, o «devolvido», o «não sei», o «sem contrato principal» — tudo fica igual.
   ⚠️ **Este prompt apaga seis linhas e não escreve nenhuma.**
5. **`/legal/contratos/$contratoId`, `/legal/usuarios`, `/legal/login`, `/legal/convite` e
   `/legal/reset-password` não são tocadas.**
6. **`_authenticated/route.tsx` e `_authenticated/legal/route.tsx` não são tocados.** A guarda de
   crachá do prompt 49 continua exatamente como está — ⚠️ **não replique checagem de crachá aqui.**
7. **Nada de banco.** As **21** policies do Legal (`23f0579add3738e6183b05c91d60b871`) e as **13**
   funções `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas. Nenhuma migration,
   nenhum `types.ts`.

---

## Aceite

8. Teste você mesmo e diga o resultado de cada item. **Não diga «deve funcionar» — diga o que
   apareceu na tela.**

   1. Cole as linhas que você apagou.
   2. `/legal/contratos` continua abrindo com os **2 contratos** na tabela.
   3. ⭐ **Expandir a linha da ACADEMIA ainda lista os 2 documentos**, com **Ver, Baixar, Reenviar
      para leitura, Devolver e Remover**. Diga quais botões você viu.
   4. O identificador ainda leva para a ficha, e a ficha abre.
   5. **Teste do contrário:** `/finance/cadastros`, `/finance/lancamentos` e `/care` continuam
      abrindo iguais — este prompt não pode ter efeito nenhum fora do Legal.
   6. `bun run build` e `bun run test` passam — cole o resumo.
   7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
      **diga que deu vazio**. Espero **um**. Se aparecer `routeTree.gen.ts`, **diga**: não criei
      nem removi rota, e quero saber por quê.

---

## [2026-09-01T15:59:46Z] USUÁRIO · main:user#00000000003172#usr:PDJYCR4P

# O acesso do M4 Legal passa a ser por conjunto de unidades — só o banco

1. **Escopo.** Quatro arquivos, e nenhum a mais:

   | arquivo | o que é |
   |---|---|
   | `drizzle/migrations/0008_legal_acesso_por_unidades.sql` | **novo** — o SQL abaixo, inteiro |
   | `drizzle/migrations/meta/0008_snapshot.json` | **gerado** pelo drizzle |
   | `drizzle/migrations/meta/_journal.json` | **gerado** — hoje termina em `idx: 7` |
   | `src/integrations/supabase/types.ts` | **regenerado** — o esquema mudou |

   ⚠️ **Nenhum arquivo de tela, nenhum componente, nenhuma rota, nenhum `.functions.ts`, nenhum
   pacote.** A tela de convite é o **próximo** prompt e não pode ser tocada neste. Se algo além
   disso parecer necessário, **pare e diga**.

---

## 2. A decisão, para o SQL não parecer arbitrário

2.1. Hoje o alcance de quem entra no M4 Legal é decidido pelo **papel**, e o banco **proíbe**
escolher unidade para quase todo mundo. Está escrito na própria mensagem de erro do app:

> *"Só o gerente de unidade é preso a uma unidade — os demais papéis enxergam todas."*

2.2. **A partir daqui o alcance é uma lista escolhida no convite**, como no M4 Care — cuja tabela
`care_invites` já guarda `unit_ids` como **array**. O M4 Legal copiou a estrutura do Care e não
copiou este modelo; este prompt fecha essa diferença.

2.3. ⭐ **A única exceção é o papel `admin` do Legal, que continua global** (`unit_id` nulo). É a
mesma razão pela qual `care_is_admin_or_gg` mantém o admin do aplicativo no topo da hierarquia:
**impedir que alguém fique trancado do lado de fora quando a tabela de papéis está vazia.**
O `legal_admin_global` (o admin do M4 Finance) também continua como rede de segurança, intocado.

2.4. **O estado de hoje, medido antes de escrever** — é isto que a migration precisa atravessar:

```
legal_user_roles   1 linha    admin · unit_id NULL   (medeirosmoreiragustavo@)
legal_invites      1 linha    diretor · unit_id NULL · pendente   (leandrocarmonamoreira@)
units              3 linhas   ari · rdp · tai
```

---

## 3. O SQL, inteiro

### 3.1. `legal_invites`: uma unidade vira um conjunto

```sql
alter table public.legal_invites
  add column unit_ids text[] not null default '{}';

-- Preserva o significado de hoje, linha por linha:
--   unit_id preenchido → aquela unidade
--   admin              → nenhuma (é global)
--   os demais com NULL → TODAS as unidades, que é o que "enxergam todas" queria dizer
update public.legal_invites
   set unit_ids = case
     when unit_id is not null then array[unit_id]
     when role = 'admin'      then '{}'::text[]
     else coalesce((select array_agg(u.id order by u.id) from public.units u), '{}'::text[])
   end;

alter table public.legal_invites drop constraint legal_invites_unit_ck;

alter table public.legal_invites
  add constraint legal_invites_unidades_ck check (
    (role =  'admin' and cardinality(unit_ids) = 0) or
    (role <> 'admin' and cardinality(unit_ids) >= 1)
  );
```

⚠️ **A coluna `unit_id` NÃO é apagada neste prompt.** O app ainda escreve nela; ela morre depois
que a tela mudar. Ficam as duas convivendo, e isso é de propósito.

### 3.2. `legal_user_roles`: a unidade deixa de ser exclusiva do gerente

```sql
alter table public.legal_user_roles drop constraint legal_user_roles_unit_ck;

alter table public.legal_user_roles
  add constraint legal_user_roles_unit_ck check (
    (role =  'admin' and unit_id is null) or
    (role <> 'admin' and unit_id is not null)
  );
```

⚠️ A única linha existente é `admin · NULL` — **passa**. O índice único
`legal_user_roles_uq (user_id, role, coalesce(unit_id,'*'))` já existe e não muda.

### 3.3. O aceite cria **um crachá por unidade**

```sql
create or replace function public.legal_convite_aceitar()
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare _uid uuid; _email text; c record;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'e preciso estar autenticado para aceitar o convite'; end if;

  select lower(btrim(u.email)) into _email from auth.users u where u.id = _uid;
  if _email is null or _email = '' then raise exception 'usuario sem e-mail'; end if;

  select i.id, i.role, i.unit_ids into c
    from public.legal_invites i
   where i.email = _email and i.status = 'pendente'
   order by i.criado_em desc
   limit 1;
  if not found then raise exception 'nao ha convite pendente do M4 Legal para este e-mail'; end if;

  if c.role = 'admin' then
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    values (_uid, c.role, null, _uid)
    on conflict do nothing;
  else
    insert into public.legal_user_roles (user_id, role, unit_id, created_by)
    select _uid, c.role, x, _uid from unnest(c.unit_ids) as x
    on conflict do nothing;
  end if;

  update public.legal_invites
     set status = 'aceito', aceito_em = now(), aceito_por = _uid
   where id = c.id;

  return c.id;
end $$;
```

⚠️ **Só o corpo muda.** Assinatura, nome, `security definer` e `search_path` ficam idênticos —
é a mesma função que a tela de convite já chama.

### 3.4. Quem **enxerga** uma unidade

```sql
create or replace function public.legal_pode_unidade(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and (r.role = 'admin' or r.unit_id = _unit)))
  )
$$;
```

### 3.5. Quem **escreve** numa unidade

```sql
create or replace function public.legal_pode_escrever(_uid uuid, _unit text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select _unit is not null and (
       public.legal_admin_global(_uid)
    or (public.legal_actor_ativo(_uid) and exists (
          select 1 from public.legal_user_roles r
           where r.user_id = _uid
             and r.role <> 'socio_investidor'
             and (r.role = 'admin' or r.unit_id = _unit)))
  )
$$;
```

⚠️ **`legal_pode_unidade` deixa de ser definida em cima de `legal_pode_escrever`.** As duas passam
a ser independentes, e a diferença entre elas é uma linha: o `socio_investidor` lê e não escreve.

### 3.6. A função que hoje não existe: as unidades do meu crachá

```sql
create or replace function public.legal_minhas_unidades()
returns table (unit_id text, unit_name text)
language sql stable security definer set search_path to 'public' as $$
  select u.id, u.name
    from public.units u
   where public.legal_pode_unidade(auth.uid(), u.id)
   order by u.name
$$;

grant execute on function public.legal_minhas_unidades() to authenticated;
```

⭐ **Ela reusa o predicado em vez de repetir a regra.** Se `legal_pode_unidade` mudar amanhã, esta
função muda junto — não existe segunda cópia da regra para divergir.

---

## 4. O que este prompt muda de comportamento, e você tem de dizer que entendeu

4.1. **`diretor`, `gerente_geral` e `advogado` deixam de enxergar todas as unidades por papel.**
Passam a enxergar as unidades do crachá. É o ponto da mudança, não um efeito colateral.

4.2. **`socio_investidor` para de depender do `user_units`** (a tabela do M4 Finance) para o
alcance dele no Legal. O alcance passa a vir do `legal_user_roles`, como todo mundo.

4.3. ⚠️ **Entre este prompt e o próximo, convidar alguém vai FALHAR** — o app ainda não escreve
`unit_ids`, então o `insert` cai no `legal_invites_unidades_ck`. **Isso é esperado e é barulhento,
não silencioso.** Reenviar e cancelar convite continuam funcionando; o convite pendente do Leandro
continua de pé. ⚠️ **Não invente nenhum contorno para isso** — nem trigger, nem default, nem
`unit_ids` escrito de dentro do banco. O próximo prompt resolve.

4.4. **O convite pendente do Leandro sobrevive com o mesmo significado:** era `diretor` sem
unidade (= todas) e vira `diretor` com as **três** unidades. Aceitar depois disto cria **três**
linhas em `legal_user_roles`.

---

## O que não pode mudar

5. **Nenhuma policy.** As **21** policies do M4 Legal saem intactas —
   `md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))`
   tem de continuar **`23f0579add3738e6183b05c91d60b871`**. ⚠️ **O texto das policies não muda** —
   elas chamam as mesmas funções pelos mesmos nomes; só o corpo das funções mudou.
6. **Nenhuma função do worker.** As **13** `legal_worker_*` saem intactas —
   `md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))` tem de continuar
   **`ce6be47052259f7064adb715cb5edbd7`**.
7. **`legal_actor_ativo`, `legal_admin_global`, `legal_tem_papel`, `legal_direcao` e
   `legal_convite_cancelar` não são tocadas.**
8. **Nenhum dado de contrato encostado.** Os 2 contratos, os 16 campos, as 7 faixas e os 3
   documentos continuam exatamente como estão.
9. **`enum legal_role` não muda** — os seis papéis continuam os seis.

---

## Aceite

10. Rode e cole o resultado de cada item. **Não diga «deve funcionar» — cole a saída.**

    1. **As duas travas novas:**
       `select conname, pg_get_constraintdef(oid) from pg_constraint where conname in ('legal_invites_unidades_ck','legal_user_roles_unit_ck');`
       — espero **duas** linhas, e **nenhuma** delas mencionando `gerente`.
    2. ⭐ **O convite do Leandro atravessou:**
       `select email, role, unit_id, unit_ids from legal_invites;`
       — espero `diretor`, `unit_id` **null**, `unit_ids` com as **três** unidades.
    3. **O crachá que já existia continua um só:**
       `select role, unit_id from legal_user_roles;` — espero **uma** linha, `admin · null`.
    4. ⭐ **A função nova existe e é presa à sessão:**
       `select * from public.legal_minhas_unidades();`
       — ⚠️ **rodando SQL fora de uma sessão do app, `auth.uid()` é nulo e ela devolve ZERO
       linhas. Isso é o resultado CERTO** e é a prova de que ela não vaza. **Não “conserte” isso.**
       Cole as zero linhas e diga que a função existe.
    5. **Os dois carimbos:** cole os dois `md5` do item 5 e do item 6 acima.
    6. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **A build tem de ficar verde:**
       a coluna `unit_id` continua existindo, então nenhuma tela quebra de compilar.
    7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **quatro**. Se aparecer qualquer arquivo de tela ou de
       `src/lib/legal/`, **pare e diga**: este prompt não toca em nenhum.

---

## [2026-09-01T16:08:12Z] USUÁRIO · main:user#00000000003178#usr:NI4FYMRP

# `legal_pode_conferir` recebe a unidade e não olha para ela

1. **Escopo.** Três arquivos — a migration e os dois gerados:

   | arquivo | o que é |

   |---|---|

   | `drizzle/migrations/0009_legal_conferir_por_unidade.sql` | **novo** — o SQL abaixo |

   | `drizzle/migrations/meta/0009_snapshot.json` | **gerado** pelo drizzle |

   | `drizzle/migrations/meta/_journal.json` | **gerado** — hoje termina em `idx: 8` |

   ⚠️ **Nenhum `types.ts`**: a função já existe e **a assinatura não muda**, só o corpo. Nenhuma

   tela, nenhum componente, nenhuma policy, nenhum pacote. Se algo além disso parecer necessário,

   **pare e diga**.

---

## 2. O que o prompt 51 deixou para trás

2.1. A função, como está agora no banco:

```sql

CREATE OR REPLACE FUNCTION public.legal_pode_conferir(_uid uuid, _unit text)

...

  select _unit is not null and public.legal_actor_ativo(_uid) and (

       public.legal_admin_global(_uid)

    or public.legal_tem_papel(_uid,

         array['admin','diretor','gerente_geral','advogado']::public.legal_role[])

  )

```

2.2. ⭐ **Ela recebe `_unit` e a única coisa que faz com ele é conferir se não é nulo.**

`legal_tem_papel` não olha unidade nenhuma — pergunta só se a pessoa tem o papel em **alguma**

linha de `legal_user_roles`.

2.3. **Antes do 51 isso era inofensivo**, porque `diretor`, `gerente_geral` e `advogado` enxergavam

mesmo todas as unidades. **O 51 mudou isso e não mudou esta função.** O buraco é meu, e é este:

> Um **advogado com crachá só da Taipas** pode **conferir** um campo e **devolver** um documento de

> um contrato do **Rio das Pedras** — uma unidade que o `legal_pode_unidade` agora diz que ele nem

> pode ler.

2.4. **Isto não é uma função esquecida num canto.** Ela é o portão de cinco coisas — medido:

| onde | o quê |

|---|---|

| policy `legal_devolucoes_devolver` (INSERT) | devolver um documento ao gerente |

| `legal_conferir_campo` | conferir um campo lido |

| `legal_desfazer_campo` | desfazer a conferência do campo |

| `legal_conferir_faixa` | conferir um degrau |

| `legal_desfazer_faixa` | desfazer a conferência do degrau |

2.5. **E é a única com esse defeito.** Contei as três funções `legal_*` que recebem `_unit`:

`legal_pode_unidade` e `legal_pode_escrever` citam `_unit` **três** vezes cada (assinatura, teste

de nulo e a comparação); `legal_pode_conferir` cita **duas** — falta justamente a comparação.

---

## 3. A correção

```sql

-- `legal_pode_conferir` passa a olhar a unidade, exatamente como

-- `legal_pode_escrever` faz desde o 0008. Os papéis que podem conferir são os

-- MESMOS de antes — admin, diretor, gerente geral e advogado; o `gerente` segue

-- de fora de propósito, porque quem sobe o documento não é quem confere.

create or replace function public.legal_pode_conferir(_uid uuid, _unit text)

returns boolean language sql stable security definer set search_path to 'public' as $$

  select _unit is not null and (

       public.legal_admin_global(_uid)

    or (public.legal_actor_ativo(_uid) and exists (

          select 1 from public.legal_user_roles r

           where r.user_id = _uid

             and r.role in ('admin','diretor','gerente_geral','advogado')

             and (r.role = 'admin' or r.unit_id = _unit)))

  )

$$;

```

3.1. ⚠️ **A lista de papéis não muda.** Quatro antes, quatro agora. **Não acrescente `gerente`** —

a ausência dele é decisão, não esquecimento.

3.2. ⚠️ **`r.role = 'admin'` é o passe global**, do mesmo jeito que nas outras duas funções: o

`admin` do M4 Legal tem `unit_id` nulo por `check`, então comparar unidade com ele nunca casaria.

3.3. ⚠️ **`legal_admin_global` continua fora do `exists`** — é o admin do M4 Finance, a rede de

segurança contra tranca-fora, e ele não tem linha em `legal_user_roles`.

---

## O que não pode mudar

4. **A assinatura da função é idêntica**: `(_uid uuid, _unit text) returns boolean`, `stable`,

   `security definer`, `search_path = public`. Quem a chama não muda **nada**.

5. **Nenhuma policy é reescrita.** A `legal_devolucoes_devolver` continua com o texto que tem —

   ela chama esta função pelo mesmo nome. As **21** policies têm de continuar

   **`23f0579add3738e6183b05c91d60b871`**.

6. **As 13 `legal_worker_*` continuam `ce6be47052259f7064adb715cb5edbd7`.**

7. **`legal_conferir_campo`, `legal_desfazer_campo`, `legal_conferir_faixa`, `legal_desfazer_faixa`

   e `legal_unidade_do_documento` não são tocadas.** Elas chamam esta função; o conserto é aqui.

8. **`legal_pode_unidade`, `legal_pode_escrever`, `legal_minhas_unidades`, `legal_convite_aceitar`,

   `legal_tem_papel`, `legal_actor_ativo`, `legal_admin_global`, `legal_direcao` e `legal_pode`

   não são tocadas** — o 0008 acabou de deixá-las certas.

9. **Nenhuma tabela, nenhuma coluna, nenhum `check`, nenhum dado.** Os 2 contratos, os 16 campos,

   as 7 faixas, o crachá do admin e o convite pendente do Leandro (com as três unidades) ficam

   exatamente como estão.

---

## Aceite

10. Rode e cole o resultado de cada item.

    1. **O corpo novo:**

       `select pg_get_functiondef(oid) from pg_proc where proname='legal_pode_conferir';`

       — tem de aparecer `r.unit_id = _unit`.

    2. ⭐ **A contagem que provava o defeito, refeita:**

       ```sql

       select p.proname,

         (length(pg_get_functiondef(p.oid)) - length(replace(pg_get_functiondef(p.oid),'_unit',''))) / 5 as usos

       from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname like 'legal\_%'

         and pg_get_function_arguments(p.oid) like '%_unit %' order by 1;

       ```

       — as **três** funções têm de aparecer agora com **3**. Nenhuma com 2.

    3. **Os dois carimbos:** cole o `md5` das 21 policies e o das 13 funções do worker.

    4. **Nada mudou de dado:**

       `select role, unit_id from legal_user_roles;` → uma linha, `admin · null`.

       `select role, unit_ids from legal_invites;` → `diretor` com as três unidades.

    5. `bun run build` e `bun run test` passam — cole o resumo.

    6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **três**. Se aparecer `types.ts`, **pare e diga**: a

       assinatura não mudou.

---

## [2026-09-01T16:14:29Z] USUÁRIO · main:user#00000000003183#usr:TGPEFFQ4

# O convite do M4 Legal passa a marcar unidades

1. **Escopo.** Três arquivos, e nenhum a mais:

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/acesso.functions.ts` | convite, listagem e e-mail passam a falar em conjunto |
   | `src/routes/_authenticated/legal/usuarios.tsx` | o seletor de unidades e as duas listas |
   | `src/lib/modules/registry.ts` | **uma linha**: `legal.mail.scopeWording` |

   ⚠️ **Nenhuma migration, nenhum `types.ts`, nenhuma função SQL, nenhuma policy, nenhum pacote.**
   O banco já está pronto — foi o prompt 51. Se algo além disso parecer necessário, **pare e diga**.

2. **O que o prompt 51 já deixou no banco**, e é o chão deste aqui:

   - `legal_invites.unit_ids text[] not null`, com
     `legal_invites_unidades_ck`: **`admin` = nenhuma unidade; qualquer outro papel = pelo menos uma.**
   - `legal_user_roles`: **uma linha por unidade**; `admin` tem `unit_id` nulo.
   - `legal_convite_aceitar()` já cria um crachá por unidade.
   - ⚠️ A coluna velha **`legal_invites.unit_id` ainda existe e não tem mais trava nenhuma.**
     Depois deste prompt ninguém mais a lê nem escreve. **Não a apague aqui** — é o prompt 52b.

---

## 3. `src/lib/legal/acesso.functions.ts`

### 3.1. A regra da unidade, no plural

Substitua `erroDaUnidade` por:

```ts
/** Mesma regra do `check` do banco `legal_invites_unidades_ck`. */
export function erroDasUnidades(role: LegalRole, unitIds: string[]): string | null {
  if (role === "admin") {
    return unitIds.length
      ? "O administrador do M4 Legal enxerga todas as unidades — não marque nenhuma."
      : null;
  }
  return unitIds.length ? null : "Escolha pelo menos uma unidade.";
}
```

3.1.1. ⚠️ **Não crie regra mais apertada que a do banco.** O `gerente` pode ter **mais de uma**
unidade — o `check` permite, e inventar aqui um "exatamente uma" recria exatamente o ramo por
papel que o 51 acabou de tirar.

3.1.2. ⚠️ `erroDaUnidade` **some**. Ela é exportada e usada na tela; a tela muda neste mesmo prompt.

### 3.2. Convidar

```ts
.inputValidator((i: unknown) =>
  z.object({
    email: z.string().trim().toLowerCase().email().max(255),
    displayName: z.string().trim().min(1).max(120).optional(),
    role: ROLE,
    unitIds: z.array(z.string().trim().min(1)).default([]),
  }).parse(i),
)
```

e no `insert`, `unit_ids: data.unitIds` no lugar de `unit_id`. ⚠️ **Não escreva `unit_id`** — ela
fica nula e morre no 52b. O tratamento do erro `legal_invites_um_pendente` continua igual.

### 3.3. As duas listagens

3.3.1. `listarAcessoLegal` passa a ler `unit_ids` no lugar de `unit_id` nos convites, e a resolver
o nome de **todas** as unidades citadas em uma consulta só a `units` — como já faz hoje, só que
achatando os arrays antes de montar o `in`.

3.3.2. ⭐ **Os crachás precisam ser AGRUPADOS.** `legal_user_roles` agora tem **uma linha por
unidade**: sem agrupar, o Leandro apareceria três vezes na tela. Agrupe por
**(`user_id`, `role`)** e junte as unidades:

```ts
export interface CrachaLegal {
  userId: string;
  nome: string | null;
  email: string | null;
  role: LegalRole;
  /** Vazio = admin, que enxerga todas. */
  unitIds: string[];
  unitNames: string[];
  /** A mais antiga das linhas do grupo. */
  criadoEm: string;
}
```

3.3.3. `ConvitePendente` muda igual: `unitIds: string[]` e `unitNames: string[]` no lugar de
`unitId`/`unitName`.

3.3.4. ⚠️ **Ordene `unitNames` pelo nome**, para a mesma pessoa não aparecer com as unidades em
ordem diferente a cada carregamento.

### 3.4. O e-mail

```ts
async function enviarEmailDoConvite(o: { …; unitNames: string[]; … }) {
  const escopo = o.unitNames.join(", ");
  const built = buildInviteEmail(mail, {
    …,
    scopeLabel: escopo,
    scopeAll: !escopo,
    subject: escopo ? `${mail.subjectPrefix} — ${escopo}` : mail.subjectPrefix,
  });
```

3.4.1. ⭐ **Marcar as três unidades manda as três escritas no e-mail — não «todas as unidades».**
É de propósito: depois do 51, «todas» deixou de ser um estado; é uma lista que por acaso está
cheia. Quando abrir uma quarta unidade, quem foi convidado para três continua com três, e o
e-mail que ele guardou continua verdadeiro.

3.4.2. `scopeAll` só fica verdadeiro para o `admin`, que é o único sem unidades.

3.4.3. Em `enviarConvite`, a consulta de nome da unidade vira `.in("id", linha.unit_ids)`,
devolvendo os nomes na ordem do item 3.3.4. Se o array vier vazio, **não consulte** `units`.

### 3.5. O aceite

Em `aceitarConviteLegal`, o `chips` hoje é `[unitName ?? "Todas as unidades"]`. Passa a ser a
lista de nomes das unidades do crachá — e **`["Todas as unidades"]` só quando o papel é `admin`**.

---

## 4. `src/routes/_authenticated/legal/usuarios.tsx`

### 4.1. O seletor

4.1.1. O `<select>` de unidade vira **uma linha por unidade, marcável no clique** — caixas de
seleção ou etiquetas que ligam e desligam. **É o gesto do M4 Care**, que é de onde este modelo veio.

4.1.2. ⚠️ **Aparece para todo papel MENOS `admin`.** Hoje a condição é `role === "gerente"`; passa
a ser `role !== "admin"`. Para o `admin`, no lugar do seletor, uma frase:
**«O administrador enxerga todas as unidades.»**

4.1.3. O botão de enviar continua desabilitado enquanto `erroDasUnidades` devolver texto, e o
texto continua aparecendo ao lado do botão, como já acontece.

4.1.4. Trocar de papel **limpa** a seleção — é o que o código já faz com `setUnitId("")`.

4.1.5. ⚠️ **Não invente um botão «marcar todas».** São três unidades; e um atalho que marca "todas
as de hoje" é exatamente a ideia que o 51 aposentou.

### 4.2. As duas listas

4.2.1. Onde hoje sai `c.unitName ?? "todas as unidades"`, sai agora a lista:
`c.unitNames.join(" · ")` — e **«todas as unidades»** só quando `unitNames` estiver vazio (admin).

4.2.2. Mesma coisa na lista de convites pendentes.

4.2.3. ⚠️ **Nada mais na tela muda.** Cabeçalho, `LegalMark`, as três seções, Reenviar, Cancelar,
o `LEGAL_ROLE_LABEL`, as cores — tudo fica.

---

## 5. `src/lib/modules/registry.ts` — uma linha

```ts
// MODULES.legal.mail
scopeWording: "lista",   // era "unidade"
```

5.1. **Por quê:** o construtor compartilhado, com `"unidade"`, escreve *"como Diretor **da unidade**
Aricanduva, Taipas"* — que fica errado assim que houver duas. Com `"lista"` ele escreve
*"como Diretor **— Aricanduva, Taipas**"*, que é o que o M4 Finance já usa.

5.2. ⚠️ **Só essa chave.** Nenhuma cor, nenhum outro campo da ficha, e **o Care não é tocado** —
ele tem o mesmo risco no `scopeWording`, mas nos 20 convites dele nunca houve duas unidades, e
mexer no Care não é deste prompt.

---

## O que não pode mudar

6. **Nenhuma migration e nenhum `types.ts`.** O esquema não muda aqui.
7. **Nenhuma policy e nenhuma função SQL.** As **21** policies
   (`23f0579add3738e6183b05c91d60b871`) e as **13** `legal_worker_*`
   (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
8. **`legal_convite_aceitar`, `legal_convite_cancelar` e `legal_direcao` são chamadas, não
   reescritas.** Nada em TypeScript escreve em `legal_user_roles` — quem cria crachá é o banco.
9. **As duas regras do topo do arquivo continuam valendo:** o que circula **nunca** é a URL do
   Supabase (`properties.action_link` segue sem uso), e **crachá não nasce aqui**.
10. **`/legal/contratos`, `/legal/login`, `/legal/convite` e `/legal/reset-password` não são
    tocadas.** O prompt 50 acabou de tirar o `beforeLoad` de `contratos.tsx` — ⚠️ **não o traga de
    volta.**
11. **Nenhum dado tocado.** O convite pendente do Leandro continua pendente, com as três unidades
    que o 51 gravou.

---

## Aceite

12. Teste você mesmo e cole o resultado de cada item. **Não diga «deve funcionar».**

    1. `/legal/usuarios` abre. Em **Convidar**, escolha o papel **Advogado**: aparecem as **três**
       unidades marcáveis. Diga o que apareceu.
    2. Com **nenhuma** marcada, o botão fica desabilitado e o texto é
       **«Escolha pelo menos uma unidade.»**
    3. ⭐ Escolha o papel **Administrador**: o seletor **some** e no lugar aparece
       **«O administrador enxerga todas as unidades.»**
    4. **Sem enviar convite nenhum**, cole o que a lista **Convites pendentes** mostra hoje para o
       `[e-mail redigido]` — espero `Diretor` e as **três** unidades escritas.
    5. **Quem tem acesso** continua mostrando **uma** linha (`Administrador · todas as unidades`),
       não três.
    6. `bun run build` e `bun run test` passam — cole o resumo.
    7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **três**. Se aparecer migration, `types.ts` ou qualquer
       arquivo de `src/routes/_authenticated/legal/contratos*`, **pare e diga**.

13. ⚠️ **Não envie convite de teste para endereço nenhum** — nem real, nem inventado. A conferência
    do e-mail é feita lendo o assunto e o corpo que o `buildInviteEmail` monta, não disparando.

---

## [2026-09-01T16:25:51Z] USUÁRIO · main:user#00000000003188#usr:M6CFHCFB

# O que o consolidado precisa saber — banco e leitura, sem tocar em tela

1. **Escopo.** Seis arquivos:

   | arquivo | o que é |

   |---|---|

   | `drizzle/migrations/0010_legal_perfil_e_limpeza.sql` | **novo** — duas instruções |

   | `drizzle/migrations/meta/0010_snapshot.json` | **gerado** |

   | `drizzle/migrations/meta/_journal.json` | **gerado** — hoje termina em `idx: 9` |

   | `src/integrations/supabase/types.ts` | **regenerado** — uma coluna some |

   | `src/lib/legal/upload.ts` | ganha o vocabulário de categoria |

   | `src/lib/legal/contratos.functions.ts` | `listContratos` + uma função nova |

   ⚠️ **Nenhuma tela, nenhum componente, nenhuma rota, nenhum `routeTree.gen.ts`, nenhum pacote.**

   As telas são o prompt 54. Se algo além disso parecer necessário, **pare e diga**.

2. ⚠️ **Nada aqui muda o que a tela desenha hoje.** `listContratos` ganha **dois campos novos** e

   nada perde — a tabela de `/legal/contratos` continua exatamente igual depois deste prompt.

   Isso é de propósito: o banco e a leitura entram primeiro, medidos, e a tela vem depois.

---

## 3. A migration

```sql

-- A coluna morreu no prompt 52: desde ele, nada no app lê nem escreve

-- `legal_invites.unit_id`. Quem manda é `unit_ids`.

alter table public.legal_invites drop column unit_id;

-- `perfil` vira PASTA na tela no prompt 54. Texto livre numa coluna é dado feio;

-- texto livre virando pasta é categoria fantasma na tela de alguém.

alter table public.legal_contratos

  add constraint legal_contratos_perfil_ck

  check (perfil in ('locacao','franquia'));

```

3.1. **As duas linhas de `legal_contratos` são as duas `locacao`** — conferi antes de escrever. A

trava valida sem reescrever nada.

3.2. ⚠️ **`drop column` leva junto a chave estrangeira** `legal_invites.unit_id → units(id)`. É o

esperado; **não a recrie**. A `legal_invites_unit_ck` já tinha sido apagada no `0008`.

3.3. ⚠️ **`legal_invites.unit_ids` NÃO tem chave estrangeira** e não vai ter neste prompt —

Postgres não faz FK de elemento de array. Fica anotado como dívida conhecida, não como tarefa.

---

## 4. O vocabulário, em `src/lib/legal/upload.ts`

Junto de `PapelDoc` e `PAPEL_LABEL`, que já moram lá e têm exatamente esta forma:

```ts

/** As categorias de contrato do M4 Legal. Fonte única — a mesma lista do

 *  `legal_contratos_perfil_ck`. */

export const PERFIS = ["locacao", "franquia"] as const;

export type PerfilContrato = (typeof PERFIS)[number];

export const PERFIL_LABEL: Record<PerfilContrato, string> = {

  locacao: "Locação",

  franquia: "Franquia",

};

export function ehPerfil(v: unknown): v is PerfilContrato {

  return typeof v === "string" && (PERFIS as readonly string[]).includes(v);

}

```

4.1. ⚠️ **A ordem de `PERFIS` é a ordem da tela.** Locação primeiro porque é o que existe.

4.2. ⚠️ **Não mexa no `ImportarContratoPanel`.** Ele grava `perfil: "locacao"` literal, e continua

certo: hoje o único caminho de entrada de contrato é o cadastro de locação do M4 Finance.

**Nenhuma tela cria contrato de franquia** — é dívida conhecida, não é deste prompt.

---

## 5. `src/lib/legal/contratos.functions.ts`

### 5.1. As unidades do meu crachá — a função que a tela vai pedir

```ts

export interface UnidadeDoCracha {

  id: string;

  name: string;

}

/**

 * As unidades que o crachá do M4 Legal deixa ver — vem da RPC

 * `legal_minhas_unidades()`, que pergunta `legal_pode_unidade` unidade por

 * unidade. NUNCA use `listUnits` do Finance para isto.

 */

export const minhasUnidadesLegal = createServerFn({ method: "GET" })

  .middleware([requireSupabaseAuth])

  .handler(async ({ context }) => {

    const { data, error } = await context.supabase.rpc("legal_minhas_unidades");

    if (error) throw new Error(error.message);

    return ((data ?? []) as Array<{ unit_id: string; unit_name: string }>).map((u) => ({

      id: u.unit_id,

      name: u.unit_name,

    })) satisfies UnidadeDoCracha[];

  });

```

5.1.1. ⭐ **Se a RPC falhar, LANCE.** Não devolva lista vazia e **não caia para `listUnits`**.

> **«Sem contrato» e «sem acesso» não são a mesma coisa.** Um gerente preso à Rio das Pedras que

> visse «Aricanduva — sem contrato guardado» estaria lendo uma mentira sobre o que existe. Lista

> vazia por falha é a mesma mentira com outro nome.

5.1.2. ⚠️ **Nenhuma verificação de papel em TypeScript.** Quem decide é a RPC, que é

`security definer` e lê `auth.uid()`.

### 5.2. `listContratos` ganha `perfil`

Hoje o `select` traz `id, unit_id, extra_id, identificador, titulo, status, ficha, created_at` e

**não traz o `perfil`**. Acrescente a coluna ao `select` e o campo à interface `LinhaContrato`,

tipado como `PerfilContrato`.

### 5.3. `listContratos` ganha `pendencias: number | null`

Quantos campos e faixas da cadeia ainda **não** foram conferidos. É o número que faz a árvore

valer o clique.

```ts

// Duas consultas para a tela inteira — nunca uma por contrato, do mesmo jeito

// que as devoluções logo acima já fazem.

const [camposPend, faixasPend] = await Promise.all([

  context.supabase.from("legal_campos").select("contrato_id")

    .is("conferido_em", null).in("contrato_id", ids),

  context.supabase.from("legal_faixas").select("contrato_id")

    .is("conferido_em", null).in("contrato_id", ids),

]);

const pendenciaErro = !!camposPend.error || !!faixasPend.error;

const pendPorContrato = new Map<string, number>();

for (const r of [...(camposPend.data ?? []), ...(faixasPend.data ?? [])]) {

  pendPorContrato.set(r.contrato_id, (pendPorContrato.get(r.contrato_id) ?? 0) + 1);

}

```

e na linha: `pendencias: pendenciaErro ? null : pendPorContrato.get(c.id) ?? 0`.

5.3.1. ⚠️ **Se QUALQUER uma das duas falhar, o número é `null` para todo mundo** — não é `null` só

na metade que falhou. **Meia contagem é contagem errada, e contagem errada é pior que «não sei».**

É a mesma regra do `temDevolucaoAberta` que já está no arquivo.

5.3.2. **Os números certos, para você conferir:** hoje são **13** pendências, todas na Rio das

Pedras — **11** na ACADEMIA (7 campos + 4 faixas) e **2** no ESTACIONAMENTO (2 campos + 0 faixas).

---

## O que não pode mudar

6. **Nenhuma tela.** `/legal/contratos`, `/legal/contratos/$contratoId`, `/legal/usuarios`,

   `/legal/login`, `/legal/convite` e `/legal/reset-password` ficam **byte por byte** como estão.

   ⚠️ Se a build reclamar de alguma delas, **pare e diga** — não conserte a tela.

7. **`/legal` continua redirecionando** para `MODULES.legal.home`, e `MODULES.legal.home` continua

   `"/legal/contratos"`. **O `registry.ts` não é tocado neste prompt.**

8. **O resto de `contratos.functions.ts` não muda:** `listEstadoPorExtra`, `fichaDoContrato`,

   `listDocumentos`, `devolverDocumento`, `linkDoDocumento`, `removerDocumento`,

   `reenviarParaLeitura`, `conferirCampo`, `desfazerConferencia`, `definirRegimePagamento`,

   `corrigirCadastro`, `desfazerCorrecao`, `conferirFaixa`, `desfazerConferenciaFaixa`.

9. **Nenhuma policy e nenhuma função SQL nova.** As **21** policies

   (`23f0579add3738e6183b05c91d60b871`) e as **13** `legal_worker_*`

   (`ce6be47052259f7064adb715cb5edbd7`) saem intactas. ⚠️ **`legal_minhas_unidades` já existe** —

   foi criada no `0008`. **Não a recrie.**

10. **Nenhum dado tocado.** 2 contratos, 16 campos, 7 faixas, 3 documentos, 1 crachá, e o convite

    pendente do Leandro com `unit_ids = {ari, rdp, tai}`.

---

## Aceite

11. Rode e cole o resultado de cada item. **Não diga «deve funcionar» — cole a saída.**

    1. **A coluna morreu:**

       `select column_name from information_schema.columns where table_name='legal_invites' order by 1;`

       — **`unit_id` não pode aparecer**; `unit_ids` tem de aparecer.

    2. **O convite do Leandro atravessou de novo:**

       `select email, role, unit_ids, status from legal_invites;`

    3. **A trava do perfil:**

       `select conname, pg_get_constraintdef(oid) from pg_constraint where conname='legal_contratos_perfil_ck';`

       e `select perfil, count(*) from legal_contratos group by perfil;` — espero `locacao | 2`.

    4. ⭐ **A RPC continua sendo a mesma do 0008:**

       `select pg_get_functiondef(oid) from pg_proc where proname='legal_minhas_unidades';`

       — cole. ⚠️ Rodando SQL fora de uma sessão do app, `select * from legal_minhas_unidades();`

       devolve **zero linhas**, e **isso é o certo** — `auth.uid()` é nulo. **Não “conserte”.**

    5. **Os dois carimbos:** cole o `md5` das 21 policies e o das 13 funções do worker.

    6. ⭐ **A tela não mudou:** abra `/legal/contratos` e diga que a tabela dos **2 contratos**

       continua igual, e que expandir a ACADEMIA ainda mostra **Ver, Baixar, Reenviar para

       leitura, Devolver e Remover**.

    7. `bun run build` e `bun run test` passam — cole o resumo.

    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **seis**. Se aparecer `registry.ts`, `routeTree.gen.ts` ou

       qualquer arquivo de `src/routes/`, **pare e diga**.

---

## [2026-09-01T16:34:27Z] USUÁRIO · main:user#00000000003193#usr:I2CDUJLR

# Prompt 54 — o coletor de check-ins de agregador (texto para colar no Lovable)

Cole exatamente o que está entre as linhas.

---

Uma funcionalidade nova: **gravar os check-ins de agregador do EVO numa tabela**, do mesmo jeito

que já gravamos recebíveis. **Continua tudo `GET`, só leitura do EVO.** Não toca no `AppShell`,

no DRE, no `monthly_entries`, no worker do banco, em nenhuma tabela `banco_*` nem em nenhum

módulo que não seja o Finance.

## Escopo — só estes arquivos

| Arquivo | Limite |

|---|---|

| `drizzle/migrations/0010_evo_checkin_dump.sql` + `drizzle/migrations/meta/0010_snapshot.json` + `meta/_journal.json` | **Novos** (o journal ganha uma entrada). Criar a tabela `evo_checkin_dump`, os índices e a policy. Nada mais no banco: nenhuma tabela existente alterada, nenhuma policy existente tocada. ⚠️ **A `0009` é de hoje e outra conversa está trabalhando neste repositório — se a `0010` já existir quando você chegar, use o próximo índice livre e diga qual usou.** As migrations aqui são SQL escrito à mão e os snapshots vêm quase vazios (`"tables": {}`): isso é o padrão do projeto, não um defeito. |

| `src/lib/integrations/evoCheckins.ts` | **Novo.** Só a varredura paginada do endpoint de check-ins e o cálculo do hash de deduplicação. Importa `EVO_BASE`, `RATE_INTERVAL_MS`, `sleep` e `evoGet` de `./evoScan` — **e não altera `evoScan.ts`**. |

| `src/lib/integrations/evo.functions.ts` | **Só acrescentar** a função de servidor `evoDumpCheckins` e o tipo `EvoDumpCheckinsResponse`, no fim do arquivo. **Nenhuma função existente muda uma linha.** |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | Só os seis pontos listados no item 4 abaixo. O resto da tela fica igual. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga** — não crie.

🔴 **`src/lib/integrations/evoScan.ts` é intocável.** Ele é compartilhado com a importação de

recebíveis, que está em produção e alimenta o DRE. As constantes `RATE_INTERVAL_MS`,

`BUDGET_MS` e `MAX_ITEMS` **não mudam de valor**. Se você achar que precisa mudar alguma,

**pare e diga por quê** em vez de mudar.

Também não mexa em: `evoCatalogo.ts` · `evoImportPreview` · `evoDumpDeposits` · `evoDumpSales` ·

`evoAplicarNoDre` · `evoConferencia` · `evoDumpStatus` · `LancarEvoDialog` · qualquer RLS que já

exista.

---

## 1. O problema, com o caso real e o número

O endpoint `GET /api/v1/management/aggregators/checkins/search` **já responde 200 nas três

unidades** e, desde a correção de hoje (`f95f4c4e`, que trocou `startDate` por **`DtStart`**),

devolve dado de verdade. A amostra de 30 dias na Rio das Pedras voltou:

```json

{"total":25340,"list":[{"idMember":1148568, … ,"product":"1 - Musculação + Aulas",

  "tokenUsed":"3501753144765","aggregator":"Wellhub"}, … ]}

```

**Esses 25.340 check-ins não são gravados em lugar nenhum.** A amostra é lida na hora e jogada

fora. Não existe tabela de check-in no banco — conferido nas 77 tabelas do schema `public`.

Sem essa tabela **não existe conferência de repasse de agregador**: hoje sabemos, pelos

relatórios do portal da Wellhub, que a Rio das Pedras teve **9.560 check-ins não remunerados em

2026 (9,1% do total)**, e não temos como cruzar isso com o que o EVO registrou. É essa a

auditoria que este coletor destrava — e o mesmo endpoint traz **Wellhub e TotalPass juntos**, no

campo `aggregator`.

---

## 2. Três armadilhas medidas — leia antes de escrever qualquer código

### 2.1 🔴 A lista vem em `list`, não em `data` nem em `items`

O `scanReceivables` de `evoScan.ts` lê a página assim:

```ts

const page: any[] = Array.isArray(r.body) ? r.body : (r.body?.data ?? r.body?.items ?? []);

```

**`list` não está aí.** Se você copiar essa linha, `page` vem `[]`, o laço interpreta isso como

"fim da lista", e a importação termina **com sucesso e zero linhas** — sem erro, sem aviso.

Seria a terceira vez que este projeto leva um zero silencioso (a primeira foi o PostgREST

cortando em 1.000 linhas; a segunda foi o `startDate` inventado).

⚠️ **Leia `body.list`.** E se `list` não existir na resposta, **não invente fallback e não

devolva zero**: devolva o corpo cru no campo de erro, para a gente ler o nome verdadeiro.

### 2.2 ⭐ O endpoint devolve `total` — use-o como prova de completude

O `/api/v1/receivables` não diz quantos itens existem; por isso o `scanReceivables` só sabe que

acabou quando a página volta vazia. **Este endpoint diz.** Guarde o `total` da primeira página e

devolva-o na resposta como `totalApi`.

Isso vira o aceite mais forte que temos: **quando a importação não for parcial, o número de

linhas gravadas na janela tem de ser igual ao `totalApi`.** Se for menor, alguma coisa se

perdeu, e a tela precisa dizer isso.

### 2.3 ⚠️ Nós NÃO sabemos se a chave de uma unidade enxerga só ela

Na importação de recebíveis existe um filtro por `idBranchMember`, porque a chave enxerga mais

de uma filial. **Aqui não sabemos**, e não vamos adivinhar.

**Portanto: não mande `IdBranch`, `IdBranchOrigin` nem `CheckinBranchIds` na consulta, e não

descarte nenhuma linha por filial.** Grave tudo o que vier, com as duas filiais que a resposta

traz (`originBranchId` e `checkinBranchId`), e **devolva o histograma de `checkinBranchId` na

resposta**, do mesmo jeito que `contarFiliais` já faz para os recebíveis.

A primeira importação é que vai responder essa pergunta. Filtrar antes de medir é como o erro

some.

> **Consequência de modelagem, e ela importa:** a coluna `unit_id` da tabela nova significa **a

> chave que leu**, não a unidade onde o check-in aconteceu. Quem diz onde o check-in aconteceu é

> `checkin_branch_id`. Escreva isso como comentário na migration.

---

## 3. A tabela

```sql

create table public.evo_checkin_dump (

  id                 bigint generated always as identity primary key,

  unit_id            text not null,        -- a CHAVE que leu, não a unidade do check-in

  id_member          bigint,

  id_prospect        bigint,

  member_name        text,

  origin_branch_id   integer,

  origin_branch_name text,

  checkin_branch_id  integer,              -- onde o check-in aconteceu

  checkin_date       timestamptz,

  checkin_time       text,

  status             text,

  product            text,

  token_used         text,

  aggregator         text,

  hash_dedupe        text not null,

  raw                jsonb,

  dumped_at          timestamptz not null default now()

);

```

**Índice único: `unique (unit_id, hash_dedupe)`** — exatamente a forma que

`banco_transacoes_conta_id_hash_dedupe_key` já usa neste projeto. O `hash_dedupe` é calculado no

código (não é coluna gerada), a partir de:

```

id_member · id_prospect · checkin_branch_id · checkin_date · checkin_time · aggregator

```

com nulo virando string vazia. Use `md5` do texto concatenado com um separador que não apareça

nos valores.

**Índices de leitura:** `(unit_id, checkin_date)` e `(aggregator, checkin_date)`.

**RLS:** ligada, com **uma** policy `for all`, idêntica às dos outros dois dumps:

```sql

using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))

with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))

```

---

## 4. O que fazer, arquivo por arquivo

### 4.1 `src/lib/integrations/evoCheckins.ts` (novo)

Uma função `scanCheckins`, espelhando `scanReceivables` **em comportamento**, com estas

diferenças, todas deliberadas:

| | `scanReceivables` | `scanCheckins` |

|---|---|---|

| caminho | `/api/v1/receivables` | `/api/v1/management/aggregators/checkins/search` |

| janela | `receivingDateStart`/`End` | **`DtStart`** / **`DtEnd`** (grafia do Swagger, D maiúsculo) |

| paginação | `take` / `skip` | **`Take`** / **`Skip`** (grafia do Swagger) |

| lista | `body` \| `body.data` \| `body.items` | **`body.list`** |

| total | não existe | **`body.total`**, guardado da primeira página |

O que **não** muda, e é para copiar igual:

- **Uma requisição por vez, espaçadas por `RATE_INTERVAL_MS`.** Nunca em paralelo.

- **`evoGet` para toda chamada** — ele já trata 429 com backoff.

- **Avançar o `Skip` por `page.length`**, o que realmente veio, nunca pelo `Take` pedido.

- **Só considerar a lista terminada quando a página voltar vazia.**

- **`Take` começa em 200 e cai para 50** se a API responder 400 ou 422, sem perder a posição.

- **Orçamento e teto:** use `BUDGET_MS` e `MAX_ITEMS` importados de `./evoScan`, **sem alterá-los**,

  devolvendo `partial: true` e `nextSkip` quando estourar.

- **Nunca descartar o que já veio.**

⚠️ **Conta que você precisa saber:** 25.340 check-ins a `Take=200` são ~127 requisições; a 1,7s

cada, ~218 segundos. O `BUDGET_MS` é 100.000. **Portanto um mês de uma unidade vai vir parcial e

vai precisar de duas ou três continuações — isso é o esperado, não é bug.** Não tente contornar

aumentando o orçamento.

### 4.2 `src/lib/integrations/evo.functions.ts` — só acrescentar

Uma função `evoDumpCheckins`, no fim do arquivo, com a mesma assinatura e a mesma disciplina do

`evoDumpSales`:

- `createServerFn({ method: "POST" })` + `requireSupabaseAuth` + `assertAdmin`.

- Entrada: `{ unitId, year, month, startSkip? }`.

- Credencial pela RPC `evo_secret_key` — **a Secret Key vive no Vault; a coluna

  `evo_credentials.secret_key` não existe.**

- Janela do mês via o `janelaMes` que já existe no arquivo.

- **`startSkip === 0` apaga só a janela do mês daquela `unit_id`** (`checkin_date >= iniIso` e

  `< fimIso`), nunca o histórico inteiro. Continuação não apaga nada.

- **Upsert em blocos de 500, com `onConflict: "unit_id,hash_dedupe"`** — repetir uma continuação

  tem de ser inofensivo.

- Resposta com, no mínimo: `ok`, `count`, `totalApi`, `partial`, `pagesFetched`, `requests`,

  `nextSkip`, `paginaMaxObservada`, `filiais` (o histograma de `checkinBranchId`),

  `agregadores` (contagem por `aggregator`) e `error`.

### 4.3 `src/routes/_authenticated/finance/integracao-evo.tsx` — seis pontos, e só eles

1. **Linha ~178**, ao lado de `salesFn`: um `useServerFn(evoDumpCheckins)`.

2. **Linhas ~202-203**, ao lado de `salesResults`/`salesId`: os dois estados equivalentes.

3. **Depois da linha ~347**: um runner `runCheckins(unitId, startSkip = 0)`, espelhando

   `runSales` — inclusive o `toast.warning` no parcial.

4. **Linha ~208 e o `AlertDialog` (~1321-1378):** 🔴 a união hoje é

   `{ tipo: "recebiveis" | "vendas"; unitId: string }` e o diálogo decide por

   `const isRec = confirmacao.tipo === "recebiveis"` — **lógica binária que passa a mentir com um

   terceiro caso.** Trate os três explicitamente. O título e o botão do caso novo têm de nomear

   check-ins, não vendas.

5. **Dentro do `Passo` 3, entre as linhas ~844 e 845**, logo depois do parágrafo "importar também

   as vendas por data de venda": o gatilho novo, no mesmo tom. Não crie passo novo e **não

   renumere os passos** — `passoAtual` e `p3Feito` continuam como estão.

6. **Entre as linhas ~914 e 917**, entre o bloco `salesResults` e o `dumpResults`: o bloco de

   resultado, na forma do de vendas, mostrando `count`, `totalApi`, `pagesFetched`, `requests`,

   o selo " · parcial", o botão **"Continuar de onde parou"**, `linhaFiliais(...)` e a contagem

   por agregador. Erro em vermelho.

⭐ **Uma linha a mais neste bloco, que os outros dois não têm:** quando **não** for parcial e

`count` for **diferente** de `totalApi`, mostrar isso em destaque — *"o EVO diz N, gravamos M"*.

É a prova de completude do item 2.2 e é o que dispensa a gente de confiar no laço.

---

## 5. O que não pode mudar

- **`evoScan.ts` não é aberto.** Nenhuma constante muda de valor.

- **Nenhum método que não seja `GET`** contra o EVO. A API tem escrita e nós não a usamos.

- **A importação de recebíveis e a de vendas continuam idênticas** — mesma contagem, mesmo

  filtro por `idBranchMember`, mesmo `onConflict: "unit_id,id_receivable"`.

- **O DRE não é tocado.** Nada é lançado em `monthly_entries`. O coletor só grava na tabela nova.

- **A sonda do catálogo continua com 34 caminhos** e o `evoCatalogo.ts` não muda.

- Nenhuma policy existente é alterada; nenhuma tabela existente ganha ou perde coluna.

- O espaçamento de 35 req/min continua valendo, e a faixa "Aguarde — …" continua funcionando.

- Sem emoji.

---

## 6. Como conferir

Faça na **Rio das Pedras**, período **agosto/2026**.

1. **Importar os check-ins.** Ele vai voltar **parcial** — clique em "Continuar de onde parou"

   até fechar. Anote quantas continuações precisou.

2. ⭐ **A prova de completude:** ao terminar sem parcial,

   `select count(*) from evo_checkin_dump where unit_id='rdp' and checkin_date >= '2026-08-01'

   and checkin_date < '2026-09-01'` tem de dar **exatamente o `totalApi`** que a tela mostrou.

   **Se der diferente, não conserte adivinhando — mostre os dois números.**

3. **Sem colisão de hash:** `select count(*), count(distinct hash_dedupe) from evo_checkin_dump

   where unit_id='rdp'` — os dois números têm de ser iguais. Se forem diferentes, a chave de

   deduplicação está errada e **eu quero saber, não quero que você mude a chave sozinho.**

4. **Idempotência (o teste que mais importa):** importar **o mesmo mês de novo, do zero**. A

   contagem tem de ficar **igual** — não pode subir. É o mesmo comportamento que a importação de

   recebíveis já tem.

5. **Meça e me diga, não decida:**

   - `select checkin_branch_id, count(*) from evo_checkin_dump where unit_id='rdp' group by 1

     order by 2 desc` — **quantas filiais a chave da Rio das Pedras enxergou?**

   - `select aggregator, count(*) from evo_checkin_dump group by 1 order by 2 desc` — Wellhub e

     TotalPass aparecem os dois?

   - `select status, count(*) from evo_checkin_dump group by 1 order by 2 desc`.

6. **Teste do contrário — o que NÃO pode mudar:** na mesma tela, importar os **recebíveis** de

   agosto/2026 da Rio das Pedras de novo. A contagem tem de ficar **igual à de antes** (hoje são

   **1.675** linhas), e o bloco "Importação de recebíveis" tem de continuar mostrando o

   `DiagnosticoImportacao` como mostrava.

7. **Segundo teste do contrário:** abrir o **M4 Care** e o hub, com sessão iniciada, e conferir

   que nada quebrou. ⚠️ Se o preview estiver deslogado, **este passo não foi feito** — entre uma

   vez e refaça.

8. Na aba Rede, **nenhuma requisição que não seja GET** para o EVO.

⚠️ **Não escreva que testou o que não deu para testar.** Prefiro o item em branco com a razão

escrita a um ✅ de fé.

---

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, **o índice da migration que você usou**, e o

`git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T16:40:02Z] USUÁRIO · main:user#00000000003197#usr:VQ4TWXMA

# A navegação do M4 Legal: consolidado → unidade → categoria → contratos

1. **Escopo.** Dois arquivos:

   | arquivo | o que é |
   |---|---|
   | `src/routes/_authenticated/legal/contratos.tsx` | a tela vira três níveis |
   | `src/routes/_authenticated/legal/usuarios.tsx` | **uma linha** — conserta uma cor |

   ⚠️ **Nenhuma rota nova, nenhum `routeTree.gen.ts`, nenhuma migration, nenhum `types.ts`,
   nenhum `.functions.ts`, nenhum componente novo, nenhum pacote.** O dado já está pronto — foi o
   prompt 53. Se algo além disso parecer necessário, **pare e diga**.

2. **O que o 53 deixou pronto e você vai consumir:**
   - `listContratos()` já devolve **`perfil`** (`"locacao" | "franquia"`) e
     **`pendencias: number | null`** por contrato.
   - `minhasUnidadesLegal()` devolve `{ id, name }[]` — **as unidades do crachá**.
   - `PERFIS`, `PERFIL_LABEL` e `ehPerfil` moram em `@/lib/legal/upload`.

---

## 3. `usuarios.tsx` — a linha da cor

3.1. O prompt 52 escreveu `accent-[var(--legal-accent,#468ADD)]` na caixinha de unidade.
**`#468ADD` escrito à mão numa tela do Legal** é o que o plano de 31/08 proíbe: *"Nenhuma tela do
Legal escreve `#468ADD` à mão. Nunca."*

3.2. O arquivo **já importa `LEGAL_AZUL`**. Troque a classe por
`style={{ accentColor: LEGAL_AZUL }}` no ``, e tire a classe de cor.
⚠️ **Nada mais nesse arquivo muda.**

---

## 4. `contratos.tsx` — três níveis na mesma rota

### 4.1. Os endereços

| endereço | nível |
|---|---|
| `/legal/contratos` | **1 — Consolidado** (as unidades do seu crachá) |
| `/legal/contratos?unidade=rdp` | **2 — a unidade** (as categorias) |
| `/legal/contratos?unidade=rdp&categoria=locacao` | **3 — os contratos** |

4.1.1. ⚠️ **Por que search param e não `/legal/contratos/$unitId`:** já existe
`/legal/contratos/$contratoId` — a ficha. `$unitId` no mesmo lugar seria o mesmo padrão de rota
duas vezes. E de brinde **o botão voltar do navegador anda a árvore de trás para frente**.

4.1.2. O `validateSearch`:

```ts
validateSearch: (busca: Record) => ({
  unidade: typeof busca.unidade === "string" && busca.unidade ? busca.unidade : undefined,
  categoria: ehPerfil(busca.categoria) ? busca.categoria : undefined,
}),
```

4.1.3. ⚠️ **`categoria` só vale acompanhada de `unidade`.** Sozinha, é ignorada e a tela é o
nível 1. E `categoria` que não é um `PERFIS` cai fora na validação — endereço velho leva ao
nível 2, nunca a uma lista vazia que parece defeito.

4.1.4. A navegação entre níveis é ``. **Nada de
`window.location`.**

### 4.2. Nível 1 — Consolidado

4.2.1. Título **«Consolidado»** e, embaixo, em letra miúda, os nomes das unidades do crachá
separados por `·`. Com uma unidade só: **«Você tem acesso a uma unidade: »**.

4.2.2. **A faixa de resumo, três números** — e são **contagens**, não dinheiro:

```
CONTRATOS        2      em 1 unidade
DOCUMENTOS       3      31 páginas lidas
PARA CONFERIR   13      de 23 campos e degraus
```

⚠️ **O mockup tinha uma quarta caixa, «Por mês, em contrato · R$ 50.000». Ela NÃO entra.** Aquele
número sairia de `extras.monthly_value`, que é **o valor do cadastro do M4 Finance, não o valor
lido do papel**. Chamar o número do cadastro de "em contrato" dentro do módulo que existe para
confrontar os dois seria mentira. **Quando o valor lido (`legal_campos.aluguel_mensal`) virar
coluna dessa consulta, a caixa volta.** Fica anotado, não construído.

4.2.3. **Uma linha por unidade de `minhasUnidadesLegal()`**, na ordem que ela devolve:

```
Rio das Pedras   [13 por conferir]   RDP · 2 contratos           ›
Aricanduva                           ARI · sem contrato guardado
Taipas                               TAI · sem contrato guardado
```

4.2.4. ⚠️ **Unidade sem contrato aparece e NÃO é clicável** — `

`, não ``. Sumir faria
parecer que a unidade não existe.

4.2.5. ⚠️ **A lista vem de `minhasUnidadesLegal()`, NUNCA de `listUnits`.**
> **«Sem contrato» e «sem acesso» não são a mesma coisa.** O `listUnits` do Finance devolve as três
> unidades para qualquer um; usá-lo aqui faria um gerente preso à Rio das Pedras ler «Aricanduva —
> sem contrato guardado» sobre uma unidade que ele simplesmente não pode ver.

4.2.6. ⚠️ **Se `minhasUnidadesLegal` falhar, mostre o erro** — não uma lista vazia, e **não caia
para `listUnits`**. A sigla é `u.id.toUpperCase()`.

### 4.3. Nível 2 — a unidade

4.3.1. Um botão **«‹ Todas as unidades»** que volta ao nível 1; título com o nome da unidade; a
mesma faixa de resumo, agora só daquela unidade.

4.3.2. **Uma linha por item de `PERFIS` — sempre as duas**, mesmo vazias:

```
‹ Todas as unidades
Locação    [13 por conferir]   2 contratos    ›
Franquia                       nenhum contrato guardado
```

4.3.3. ⭐ **A Franquia aparece antes de existir, de propósito.** É como quem abre a tela descobre
que a categoria está prevista. Linha morta, não clicável — mesma regra do 4.2.4.

4.3.4. ⚠️ Se a `unidade` do endereço não estiver na lista do crachá, **diga isso** — uma linha de
aviso e o botão de voltar. **Não mostre uma unidade vazia como se ela existisse e não tivesse nada.**

### 4.4. Nível 3 — os contratos

4.4.1. Um botão **«‹ »**, título com o `PERFIL_LABEL`, e **a tabela que já existe
hoje**, filtrada por unidade e categoria.

4.4.2. ⚠️ **A tabela continua inteira, com uma coluna a menos e uma a mais.** Sai **Unidade** (é o
cabeçalho da tela agora), entra **Pendências**. **Tudo o mais fica:** o link do identificador para
`/legal/contratos/$contratoId`, a linha que expande com o `` — **Ver,
Baixar, Reenviar para leitura, Devolver e Remover** —, o «devolvido», o «não sei», o «sem contrato
principal», o `STATUS_LABEL`, os estados de carregando e vazio.

> ⚠️ **Nada disso pode sumir.** O ciclo de devolução ainda não foi exercido por gente nenhuma, e
> essa linha expandida é a única porta dele.

### 4.5. A etiqueta de pendência — a mesma nos três níveis

| `pendencias` | o que aparece |
|---|---|
| `null` | **«não sei»**, no mesmo tratamento que a coluna Situação já usa para `temDevolucaoAberta === null` |
| `0` | **nada** |
| `n > 0` | **«n por conferir»**, em etiqueta **neutra** |

4.5.1. 🔴 **A etiqueta de contagem é NEUTRA — nada de âmbar, nada de `text-warning`, nada de
amarelo.** Use os tokens neutros que a tela já usa (a mesma família do `bg-accent
text-muted-foreground` da etiqueta de papel do documento).

> **O âmbar `#f0a830` é o acento do M4 Care.** Amarelo aqui empresta a identidade do vizinho, e o
> §6.2.1 do padrão já diz que **cor emprestada confunde**. Âmbar fica reservado ao que grita —
> erro e divergência —, e contagem pendente não grita.

4.5.2. ⚠️ **`0` não vira «conferido».** Uma cadeia recém-enviada, ainda na fila, tem zero campos e
zero faixas — logo zero pendências — e diria «conferido» sem ninguém ter conferido nada. Quem diz
em que pé está a leitura é a coluna **Status**.

4.5.3. Nos níveis 1 e 2 o número é a **soma** do que está abaixo. ⚠️ **Se qualquer contrato do
grupo vier com `null`, o grupo inteiro é «não sei»** — meia contagem é contagem errada.

### 4.6. Desenho

4.6.1. ⚠️ **Nenhuma cor escrita à mão.** Só `LEGAL_AZUL` e o que o arquivo já importa de
`@/lib/legal/marca`. **Nada de `--primary`** — é o vermelho do Finance e falha como texto.

4.6.2. O cabeçalho da página com `<LegalMark />` e o `head` continuam como estão.

---

## O que não pode mudar

5. **`/legal/contratos/$contratoId`, `/legal/usuarios` (fora da linha da cor), `/legal/login`,
   `/legal/convite` e `/legal/reset-password` não são tocadas.**
6. **`/legal` continua redirecionando** para `MODULES.legal.home`, que continua `"/legal/contratos"`.
   **O `registry.ts` não é tocado.**
7. **O `beforeLoad` do prompt 50 continua ausente.** ⚠️ **Não traga guarda de papel de volta**, e
   **não replique a checagem de crachá** — ela é do layout, do prompt 49.
8. **Nada de `.functions.ts`.** `listContratos` e `minhasUnidadesLegal` são **chamadas**, não
   reescritas.
9. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**
   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
10. ⏳ **A barra do topo NÃO é deste prompt.** O mockup mostra `M4 Legal │ Todas as unidades` e a
    troca de unidade no menu — isso mora no `AppShell`, que é **chrome compartilhado com o Finance
    e o Care**. ⚠️ **Não encoste no `AppShell`.**

---

## Aceite

11. Teste você mesmo e diga o resultado de cada item. **Não diga «deve funcionar» — diga o que
    apareceu na tela.**

    1. `/legal/contratos` mostra **«Consolidado»**, a faixa com **2 · 3 · 13**, e **três
       unidades**: Rio das Pedras com **«13 por conferir»** e «RDP · 2 contratos»; Aricanduva e
       Taipas com **«sem contrato guardado»** e **sem seta**.
    2. ⭐ **A etiqueta «13 por conferir» é NEUTRA** — cinza, não amarela. Diga a cor que você viu.
    3. Clicar em Rio das Pedras vai para `?unidade=rdp`: **Locação (13 por conferir, 2 contratos)**
       e **Franquia (nenhum contrato guardado)**.
    4. Clicar em Locação vai para `?unidade=rdp&categoria=locacao`: **ACADEMIA (11 por conferir)**
       e **ESTACIONAMENTO (2 por conferir)**.
    5. ⭐ **Expandir a ACADEMIA ainda lista os 2 documentos**, com **Ver, Baixar, Reenviar para
       leitura, Devolver e Remover**. Diga quais botões você viu.
    6. O identificador ainda leva para a ficha, e a ficha abre.
    7. **O botão voltar do navegador** desce um nível por vez: contratos → categorias →
       consolidado.
    8. ⭐ **Endereço estragado:** `?unidade=rdp&categoria=xpto` cai no nível 2, **não** numa lista
       vazia. `?categoria=locacao` sozinho cai no nível 1. `?unidade=zzz` **avisa que a unidade não
       está no seu acesso** — não mostra unidade vazia.
    9. `bun run build` e `bun run test` passam — cole o resumo.
    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
        **diga que deu vazio**. Espero **dois**. Se aparecer `routeTree.gen.ts`, `AppShell.tsx` ou
        qualquer `.functions.ts`, **pare e diga**.

---

## [2026-09-01T16:44:42Z] USUÁRIO · main:user#00000000003199#usr:WZSNUHQ6

---

Uma correção pequena no coletor de check-ins que acabou de entrar (`8aa65b67`). **Não toca no

banco: nenhuma migration, nenhuma tabela, nenhuma policy.** Não toca no `evoScan.ts`, no

`evoCheckins.ts`, no DRE, nem na importação de recebíveis ou de vendas.

## Escopo — dois arquivos, e pouca coisa em cada

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evo.functions.ts` | **Só** a função `evoDumpCheckins` e o tipo `EvoDumpCheckinsResponse`. Acrescentar **um** campo à resposta e **uma** consulta de contagem depois do upsert. Nenhuma outra função do arquivo muda. |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | **Só** o bloco de resultado "Check-ins de agregador". Nenhum outro bloco, nenhum outro estado, nenhum outro passo. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evoCheckins.ts`, `evoScan.ts`, `evoDumpDeposits`, `evoDumpSales`,

`evoDumpStatus`, `evoImportPreview`, no `AlertDialog` nem na migration `0011`.

## O problema, com o caso real e a aritmética

O 54 acertou a ideia: o endpoint declara `total`, e comparar o que gravamos contra esse `total`

é a primeira prova de completude que uma importação nossa tem. **Mas a comparação foi ligada no

número errado.**

Hoje o servidor devolve `count: rows.length` — **só o que veio nesta chamada** — e a tela compara

esse `count` com `totalApi`, que é o total **da janela inteira**:

```tsx

{!checkinResults[r.unit_id].partial &&

  checkinResults[r.unit_id].totalApi != null &&

  checkinResults[r.unit_id].count !== checkinResults[r.unit_id].totalApi && ( … "Faltou linha" … )}

```

**A conta que mostra o defeito.** A amostra de 30 dias na Rio das Pedras voltou **25.340**

check-ins. A `Take=200` são ~127 requisições; a ~1,7s de espaçamento, ~218 segundos. O

`BUDGET_MS` é 100.000. Logo o mês vem em **três chamadas**, mais ou menos assim:

| chamada | `partial` | `count` (só desta chamada) | `totalApi` | o que a tela faz |

|---|---|---|---|---|

| 1 | true | ~11.600 | 25.340 | nada (é parcial) |

| 2 | true | ~11.600 | 25.340 | nada (é parcial) |

| 3 | **false** | **~2.140** | 25.340 | 🔴 **"Faltou linha: o EVO diz 25.340, gravamos 2.140"** |

> **O alarme dispara exatamente no caminho de sucesso.** A verificação só está certa quando a

> janela inteira cabe numa chamada — que é justamente o caso que o próprio 54 disse que nunca vai

> acontecer para um mês.

Um alarme que grita quando está tudo certo é pior que não ter alarme: ensina a ignorar o aviso.

## O que fazer

### 1. Contar na tabela, não na chamada

Em `evoDumpCheckins`, **depois** do laço de upsert e **antes** do `return`, contar as linhas que

existem na janela daquela chave:

```ts

const { count: totalNoBanco } = await context.supabase

  .from("evo_checkin_dump")

  .select("*", { count: "exact", head: true })

  .eq("unit_id", data.unitId)

  .gte("checkin_date", iniIso)

  .lt("checkin_date", fimIso);

```

É a mesma forma de contagem que o `evoDumpStatus` já usa neste arquivo (`count: "exact"`,

`head: true`) — **e é `head: true` de propósito: não traz linha nenhuma.** ⚠️ Uma contagem feita

com `select()` solto seria cortada em 1.000 pelo PostgREST, que é o erro que o `lerTudoEvo` deste

mesmo arquivo existe para evitar.

Acrescentar `totalNoBanco: number | null` ao `EvoDumpCheckinsResponse` e devolvê-lo. Se a

contagem falhar, devolver `null` — **não devolver zero**, porque zero é uma afirmação e `null` é

"não sei".

### 2. A tela compara o número certo

No bloco "Check-ins de agregador":

- A linha de cima passa a dizer as duas coisas separadas, porque as duas interessam:

  **`{count}` nesta chamada · `{totalNoBanco}` no mês · o EVO diz `{totalApi}`**.

- O aviso âmbar **"Faltou linha"** passa a comparar **`totalNoBanco` com `totalApi`**, e só

  aparece quando: não é parcial, **e** `totalApi != null`, **e** `totalNoBanco != null`, **e** os

  dois são diferentes.

- ⭐ **Acrescentar o caso contrário, que hoje não existe:** se `totalNoBanco` for **maior** que

  `totalApi`, o texto tem de dizer isso — *"sobrou linha"* —, porque duplicata é um problema

  diferente de linha faltando e a chave de deduplicação é nova e não foi testada com dado real.

- Quando `totalNoBanco` vier `null`, **não mostrar aviso nenhum** — não sabemos, e "não sei" não

  vira alarme nem vira ✅.

## O que não pode mudar

- **Nada no banco.** Nenhuma migration nova, a `0011` fica como está.

- `scanCheckins`, `lerLista` e `textoDedupe` ficam **idênticos** — o defeito não está lá.

- A janela continua sendo o mês inteiro; `DtStart`/`DtEnd`/`Take`/`Skip` continuam com a mesma

  grafia; continua sem filtro de filial.

- O `delete` da janela continua acontecendo **só** quando `startSkip === 0`.

- O `onConflict: "unit_id,hash_dedupe"` continua igual.

- O `AlertDialog` de três casos fica como está.

- A importação de recebíveis e a de vendas não mudam uma linha.

- Sem emoji.

## Como conferir

1. Importar os check-ins de **agosto/2026 da Rio das Pedras**, clicando em "Continuar de onde

   parou" até fechar.

2. ⭐ Na última chamada, a linha tem de mostrar os três números, e **`totalNoBanco` tem de bater

   com `totalApi`** — sem aviso âmbar. Se aparecer aviso, **é achado de verdade agora**: me diga

   os dois números em vez de consertar.

3. Refazer a contagem à mão e comparar com o que a tela mostrou:

   ```sql

   select count(*) from evo_checkin_dump

    where unit_id='rdp' and checkin_date >= '2026-08-01' and checkin_date < '2026-09-01';

   ```

4. **Teste do contrário:** importar os **recebíveis** de agosto/2026 da Rio das Pedras. A

   contagem tem de continuar em **1.675** — o mesmo número de antes do 54 — e o bloco

   "Importação de recebíveis" continua com o `DiagnosticoImportacao` como estava.

5. **Segundo teste do contrário:** o bloco "Dump vendas (registrationDate)" continua idêntico,

   sem número novo e sem aviso.

6. Na aba Rede, **nenhuma requisição que não seja GET** para o EVO.

⚠️ **Não escreva que testou o que não deu para testar.**

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T17:46:15Z] USUÁRIO · main:user#00000000003204#usr:7YBD7N3G

# A navegação do M4 Legal: consolidado → unidade → categoria → contratos

0. ⚠️ **Uma execução anterior deste mesmo prompt foi interrompida no meio** — ela leu arquivos e
   não gravou commit nenhum. **Antes de começar, olhe o estado atual dos dois arquivos abaixo.**
   Se encontrar mudança parcial de uma tentativa anterior, **complete ou desfaça — não empilhe em
   cima.** E se a build acusar problemas que já estavam lá antes de você começar, **diga quais
   antes de mexer.**

1. **Escopo.** Dois arquivos:

   | arquivo | o que é |
   |---|---|
   | `src/routes/_authenticated/legal/contratos.tsx` | a tela vira três níveis |
   | `src/routes/_authenticated/legal/usuarios.tsx` | **uma linha** — conserta uma cor |

   ⚠️ **Nenhuma rota nova, nenhum `routeTree.gen.ts`, nenhuma migration, nenhum `types.ts`,
   nenhum `.functions.ts`, nenhum componente novo, nenhum pacote.** O dado já está pronto — foi o
   prompt 53. Se algo além disso parecer necessário, **pare e diga**.

2. **O que o 53 deixou pronto e você vai consumir:**
   - `listContratos()` já devolve **`perfil`** (`"locacao" | "franquia"`) e
     **`pendencias: number | null`** por contrato.
   - `minhasUnidadesLegal()` devolve `{ id, name }[]` — **as unidades do crachá**.
   - `PERFIS`, `PERFIL_LABEL` e `ehPerfil` moram em `@/lib/legal/upload`.

---

## 3. `usuarios.tsx` — a linha da cor

3.1. O prompt 52 escreveu `accent-[var(--legal-accent,#468ADD)]` na caixinha de unidade.
**`#468ADD` escrito à mão numa tela do Legal** é o que o plano de 31/08 proíbe: *"Nenhuma tela do
Legal escreve `#468ADD` à mão. Nunca."*

3.2. O arquivo **já importa `LEGAL_AZUL`**. Troque a classe por
`style={{ accentColor: LEGAL_AZUL }}` no ``, e tire a classe de cor.
⚠️ **Nada mais nesse arquivo muda.**

---

## 4. `contratos.tsx` — três níveis na mesma rota

### 4.1. Os endereços

| endereço | nível |
|---|---|
| `/legal/contratos` | **1 — Consolidado** (as unidades do seu crachá) |
| `/legal/contratos?unidade=rdp` | **2 — a unidade** (as categorias) |
| `/legal/contratos?unidade=rdp&categoria=locacao` | **3 — os contratos** |

4.1.1. ⚠️ **Por que search param e não `/legal/contratos/$unitId`:** já existe
`/legal/contratos/$contratoId` — a ficha. `$unitId` no mesmo lugar seria o mesmo padrão de rota
duas vezes. E de brinde **o botão voltar do navegador anda a árvore de trás para frente**.

4.1.2. O `validateSearch`:

```ts
validateSearch: (busca: Record) => ({
  unidade: typeof busca.unidade === "string" && busca.unidade ? busca.unidade : undefined,
  categoria: ehPerfil(busca.categoria) ? busca.categoria : undefined,
}),
```

4.1.3. ⚠️ **`categoria` só vale acompanhada de `unidade`.** Sozinha, é ignorada e a tela é o
nível 1. E `categoria` que não é um `PERFIS` cai fora na validação — endereço velho leva ao
nível 2, nunca a uma lista vazia que parece defeito.

4.1.4. A navegação entre níveis é ``. **Nada de
`window.location`.**

### 4.2. Nível 1 — Consolidado

4.2.1. Título **«Consolidado»** e, embaixo, em letra miúda, os nomes das unidades do crachá
separados por `·`. Com uma unidade só: **«Você tem acesso a uma unidade: »**.

4.2.2. **A faixa de resumo, três números** — e são **contagens**, não dinheiro:

```
CONTRATOS        2      em 1 unidade
DOCUMENTOS       3      31 páginas lidas
PARA CONFERIR   13      de 23 campos e degraus
```

⚠️ **O mockup tinha uma quarta caixa, «Por mês, em contrato · R$ 50.000». Ela NÃO entra.** Aquele
número sairia de `extras.monthly_value`, que é **o valor do cadastro do M4 Finance, não o valor
lido do papel**. Chamar o número do cadastro de "em contrato" dentro do módulo que existe para
confrontar os dois seria mentira. **Quando o valor lido (`legal_campos.aluguel_mensal`) virar
coluna dessa consulta, a caixa volta.** Fica anotado, não construído.

4.2.3. **Uma linha por unidade de `minhasUnidadesLegal()`**, na ordem que ela devolve:

```
Rio das Pedras   [13 por conferir]   RDP · 2 contratos           ›
Aricanduva                           ARI · sem contrato guardado
Taipas                               TAI · sem contrato guardado
```

4.2.4. ⚠️ **Unidade sem contrato aparece e NÃO é clicável** — `

`, não ``. Sumir faria
parecer que a unidade não existe.

4.2.5. ⚠️ **A lista vem de `minhasUnidadesLegal()`, NUNCA de `listUnits`.**
> **«Sem contrato» e «sem acesso» não são a mesma coisa.** O `listUnits` do Finance devolve as três
> unidades para qualquer um; usá-lo aqui faria um gerente preso à Rio das Pedras ler «Aricanduva —
> sem contrato guardado» sobre uma unidade que ele simplesmente não pode ver.

4.2.6. ⚠️ **Se `minhasUnidadesLegal` falhar, mostre o erro** — não uma lista vazia, e **não caia
para `listUnits`**. A sigla é `u.id.toUpperCase()`.

### 4.3. Nível 2 — a unidade

4.3.1. Um botão **«‹ Todas as unidades»** que volta ao nível 1; título com o nome da unidade; a
mesma faixa de resumo, agora só daquela unidade.

4.3.2. **Uma linha por item de `PERFIS` — sempre as duas**, mesmo vazias:

```
‹ Todas as unidades
Locação    [13 por conferir]   2 contratos    ›
Franquia                       nenhum contrato guardado
```

4.3.3. ⭐ **A Franquia aparece antes de existir, de propósito.** É como quem abre a tela descobre
que a categoria está prevista. Linha morta, não clicável — mesma regra do 4.2.4.

4.3.4. ⚠️ Se a `unidade` do endereço não estiver na lista do crachá, **diga isso** — uma linha de
aviso e o botão de voltar. **Não mostre uma unidade vazia como se ela existisse e não tivesse nada.**

### 4.4. Nível 3 — os contratos

4.4.1. Um botão **«‹ »**, título com o `PERFIL_LABEL`, e **a tabela que já existe
hoje**, filtrada por unidade e categoria.

4.4.2. ⚠️ **A tabela continua inteira, com uma coluna a menos e uma a mais.** Sai **Unidade** (é o
cabeçalho da tela agora), entra **Pendências**. **Tudo o mais fica:** o link do identificador para
`/legal/contratos/$contratoId`, a linha que expande com o `` — **Ver,
Baixar, Reenviar para leitura, Devolver e Remover** —, o «devolvido», o «não sei», o «sem contrato
principal», o `STATUS_LABEL`, os estados de carregando e vazio.

> ⚠️ **Nada disso pode sumir.** O ciclo de devolução ainda não foi exercido por gente nenhuma, e
> essa linha expandida é a única porta dele.

### 4.5. A etiqueta de pendência — a mesma nos três níveis

| `pendencias` | o que aparece |
|---|---|
| `null` | **«não sei»**, no mesmo tratamento que a coluna Situação já usa para `temDevolucaoAberta === null` |
| `0` | **nada** |
| `n > 0` | **«n por conferir»**, em etiqueta **neutra** |

4.5.1. 🔴 **A etiqueta de contagem é NEUTRA — nada de âmbar, nada de `text-warning`, nada de
amarelo.** Use os tokens neutros que a tela já usa (a mesma família do `bg-accent
text-muted-foreground` da etiqueta de papel do documento).

> **O âmbar `#f0a830` é o acento do M4 Care.** Amarelo aqui empresta a identidade do vizinho, e o
> §6.2.1 do padrão já diz que **cor emprestada confunde**. Âmbar fica reservado ao que grita —
> erro e divergência —, e contagem pendente não grita.

4.5.2. ⚠️ **`0` não vira «conferido».** Uma cadeia recém-enviada, ainda na fila, tem zero campos e
zero faixas — logo zero pendências — e diria «conferido» sem ninguém ter conferido nada. Quem diz
em que pé está a leitura é a coluna **Status**.

4.5.3. Nos níveis 1 e 2 o número é a **soma** do que está abaixo. ⚠️ **Se qualquer contrato do
grupo vier com `null`, o grupo inteiro é «não sei»** — meia contagem é contagem errada.

### 4.6. Desenho

4.6.1. ⚠️ **Nenhuma cor escrita à mão.** Só `LEGAL_AZUL` e o que o arquivo já importa de
`@/lib/legal/marca`. **Nada de `--primary`** — é o vermelho do Finance e falha como texto.

4.6.2. O cabeçalho da página com `<LegalMark />` e o `head` continuam como estão.

---

## O que não pode mudar

5. **`/legal/contratos/$contratoId`, `/legal/usuarios` (fora da linha da cor), `/legal/login`,
   `/legal/convite` e `/legal/reset-password` não são tocadas.**
6. **`/legal` continua redirecionando** para `MODULES.legal.home`, que continua `"/legal/contratos"`.
   **O `registry.ts` não é tocado.**
7. **O `beforeLoad` do prompt 50 continua ausente.** ⚠️ **Não traga guarda de papel de volta**, e
   **não replique a checagem de crachá** — ela é do layout, do prompt 49.
8. **Nada de `.functions.ts`.** `listContratos` e `minhasUnidadesLegal` são **chamadas**, não
   reescritas.
9. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**
   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.
10. ⏳ **A barra do topo NÃO é deste prompt.** O mockup mostra `M4 Legal │ Todas as unidades` e a
    troca de unidade no menu — isso mora no `AppShell`, que é **chrome compartilhado com o Finance
    e o Care**. ⚠️ **Não encoste no `AppShell`.**

---

## Aceite

11. Teste você mesmo e diga o resultado de cada item. **Não diga «deve funcionar» — diga o que
    apareceu na tela.**

    1. `/legal/contratos` mostra **«Consolidado»**, a faixa com **2 · 3 · 13**, e **três
       unidades**: Rio das Pedras com **«13 por conferir»** e «RDP · 2 contratos»; Aricanduva e
       Taipas com **«sem contrato guardado»** e **sem seta**.
    2. ⭐ **A etiqueta «13 por conferir» é NEUTRA** — cinza, não amarela. Diga a cor que você viu.
    3. Clicar em Rio das Pedras vai para `?unidade=rdp`: **Locação (13 por conferir, 2 contratos)**
       e **Franquia (nenhum contrato guardado)**.
    4. Clicar em Locação vai para `?unidade=rdp&categoria=locacao`: **ACADEMIA (11 por conferir)**
       e **ESTACIONAMENTO (2 por conferir)**.
    5. ⭐ **Expandir a ACADEMIA ainda lista os 2 documentos**, com **Ver, Baixar, Reenviar para
       leitura, Devolver e Remover**. Diga quais botões você viu.
    6. O identificador ainda leva para a ficha, e a ficha abre.
    7. **O botão voltar do navegador** desce um nível por vez: contratos → categorias →
       consolidado.
    8. ⭐ **Endereço estragado:** `?unidade=rdp&categoria=xpto` cai no nível 2, **não** numa lista
       vazia. `?categoria=locacao` sozinho cai no nível 1. `?unidade=zzz` **avisa que a unidade não
       está no seu acesso** — não mostra unidade vazia.
    9. `bun run build` e `bun run test` passam — cole o resumo.
    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
        **diga que deu vazio**. Espero **dois**. Se aparecer `routeTree.gen.ts`, `AppShell.tsx` ou
        qualquer `.functions.ts`, **pare e diga**.

---

## [2026-09-01T18:01:47Z] USUÁRIO · main:user#00000000003206#usr:YPA7RLQN

# Três correções na navegação do M4 Legal

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |

   |---|---|

   | `src/routes/_authenticated/legal/contratos.tsx` | a validação da categoria e a legenda da faixa |

   | `src/lib/legal/contratos.functions.ts` | `listContratos` passa a contar o total |

   ⚠️ **Nenhuma rota, nenhum `routeTree.gen.ts`, nenhuma migration, nenhum `types.ts`, nenhum

   componente novo, nenhum pacote, nada de banco.** Se algo além disso parecer necessário,

   **pare e diga**.

2. ⚠️ **Como eu conferi, e por que isso importa para este prompt.** O commit do prompt anterior

   **não registrou** no histórico do projeto — o código está no ar na pré-visualização, mas eu não

   consigo abrir o diff. **Então tudo abaixo é medido na tela, não lido no código.** Descrevo o

   comportamento errado e o certo; **cole o trecho que você mudar**, porque eu não tenho como

   comparar sozinho.

---

## 3. 🔴 O defeito: categoria inválida cai no nível 3 vazio

3.1. **Medido agora, na pré-visualização:**

```

/legal/contratos?unidade=rdp&categoria=xpto

  →  ‹ Rio das Pedras

     Rio das Pedras

     CONTRATOS 0 · DOCUMENTOS 0 · PARA CONFERIR 0

     IDENTIFICADOR  CADASTRO  DOCS  PÁGINAS  PENDÊNCIAS  STATUS  SITUAÇÃO  ENVIADO

     Nenhum contrato enviado.

```

3.2. **O que está errado, em três pontos:**

   - É o **nível 3** (a tabela), quando `xpto` não é uma categoria que existe;

   - o título é **«Rio das Pedras»**, que é título de nível 2, dentro de uma tela de nível 3;

   - o voltar diz **«‹ Rio das Pedras»** e aponta para a própria tela.

3.3. **O certo é cair no nível 2** — as categorias da unidade. É o que o prompt anterior pedia:

> *endereço velho leva ao nível 2, nunca a uma lista vazia que parece defeito.*

3.4. ⚠️ **«Nenhum contrato enviado» é a pior resposta possível aqui**, porque ela é indistinguível

da verdade. Quem abre um link velho não pode ficar achando que a unidade esvaziou.

3.5. **A regra, escrita como comportamento:**

| endereço | tela |

|---|---|

| `?unidade=rdp&categoria=locacao` | nível 3 |

| `?unidade=rdp&categoria=franquia` | nível 3 (vazio, mas é uma categoria REAL) |

| `?unidade=rdp&categoria=xpto` | **nível 2** |

| `?unidade=rdp&categoria=` | **nível 2** |

| `?unidade=rdp` | nível 2 |

3.6. A intenção era que `ehPerfil` derrubasse o valor no `validateSearch`, deixando `categoria`

como `undefined`. **Alguma coisa nesse caminho não está segurando** — pode ser a validação, pode

ser o componente lendo o valor cru da URL. ⚠️ **Descubra qual dos dois é**, conserte, e **cole as

linhas do `validateSearch` e da decisão de nível.**

3.7. ⚠️ **Não conserte filtrando a lista.** Se a tela ainda for o nível 3 e só a lista vier vazia,

o defeito continua — o que tem de mudar é **qual tela aparece**.

---

## 4. A faixa: falta o total, e a culpa é minha

4.1. Hoje a terceira caixa diz **«PARA CONFERIR · 13 · campos e degraus»**. O prompt anterior

pediu **«de 23 campos e degraus»** — e **não dava**: o total não existia em `listContratos`, e

aquele prompt proibia mexer em `.functions.ts`. **Foi erro meu, não seu.** Este prompt libera.

4.2. Em `listContratos`, as duas consultas de pendência já existem. **Tire o filtro e conte os

dois números de uma vez:**

```ts

const [campos, faixas] = await Promise.all([

  context.supabase.from("legal_campos").select("contrato_id, conferido_em").in("contrato_id", ids),

  context.supabase.from("legal_faixas").select("contrato_id, conferido_em").in("contrato_id", ids),

]);

const contagemErro = !!campos.error || !!faixas.error;

const pendPor = new Map<string, number>();

const totalPor = new Map<string, number>();

for (const r of [...(campos.data ?? []), ...(faixas.data ?? [])]) {

  totalPor.set(r.contrato_id, (totalPor.get(r.contrato_id) ?? 0) + 1);

  if (r.conferido_em == null) pendPor.set(r.contrato_id, (pendPor.get(r.contrato_id) ?? 0) + 1);

}

```

e na linha, ao lado de `pendencias`:

```ts

conferiveis: contagemErro ? null : totalPor.get(c.id) ?? 0,

```

4.2.1. ⚠️ **Continuam sendo DUAS consultas para a tela inteira** — só passaram a trazer uma coluna

a mais. **Nunca uma consulta por contrato.**

4.2.2. ⚠️ **A regra do `null` não muda:** se qualquer uma das duas falhar, **os dois** números são

`null` para todo mundo. Meia contagem é contagem errada.

4.2.3. Acrescente `conferiveis: number | null` à interface `LinhaContrato`, com o comentário de

por que ele existe.

4.3. Na tela, a legenda da terceira caixa passa a ser **«de N campos e degraus»**, somando o

`conferiveis` do recorte. ⚠️ **Se a soma for `null`, a legenda é só «campos e degraus»** — sem

inventar total.

---

## 5. «em 1 unidade» não quer dizer nada no nível 3

5.1. Hoje a legenda da primeira caixa é **«em 1 unidade»** nos **três** níveis. No nível 2 e no 3

a unidade já está no título — a legenda ali é ruído, e no nível 3 chega a confundir, porque

sugere que existe mais de uma.

5.2. **Nível 1:** a legenda vira **«em N de M unidades»** — `N` = unidades do crachá **com pelo

menos um contrato**, `M` = total de unidades do crachá. Hoje sairia **«em 1 de 3 unidades»**, que

diz uma coisa verdadeira e útil: os 2 contratos estão todos numa unidade só.

5.3. **Níveis 2 e 3: sem legenda nenhuma** nessa caixa. Só o número.

5.4. ⚠️ Cuide do singular: **«em 1 de 1 unidade»** para quem tem uma unidade só.

---

## O que não pode mudar

6. **Os três níveis continuam como estão** — conferi na tela e estão certos: «Consolidado» com a

   faixa e as três unidades, «‹ Todas as unidades» → as duas categorias, «‹ Rio das Pedras» → a

   tabela. ⚠️ **Não redesenhe nada disso.**

7. **A etiqueta continua NEUTRA** (`bg-accent text-muted-foreground`). ⚠️ **Nada de âmbar.** E

   `0` continua não mostrando etiqueta nenhuma.

8. ⭐ **`?unidade=zzz` continua dizendo «Unidade fora do seu acesso».** Está certo e é a melhor

   coisa da tela — **não encoste.**

9. **A linha que expande continua com os cinco botões** — Ver, Baixar, Reenviar para leitura,

   Devolver, Remover. ⚠️ **Nada disso pode sumir.**

10. **`/legal/contratos/$contratoId`, `/legal/usuarios`, `/legal/login`, `/legal/convite` e

    `/legal/reset-password` não são tocadas.** O `AppShell` **não** é tocado.

11. **O resto de `contratos.functions.ts` não muda** — só `listContratos`. `minhasUnidadesLegal`

    fica como está.

12. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

13. Teste você mesmo e diga o resultado de cada item.

    1. 🔴 **`?unidade=rdp&categoria=xpto` mostra as CATEGORIAS** — «Locação» e «Franquia» —,

       **não** a tabela. Diga o título que apareceu.

    2. **`?unidade=rdp&categoria=franquia`** continua no **nível 3**, com a tabela vazia — porque

       franquia **é** uma categoria de verdade. As duas coisas têm de se comportar diferente.

    3. Cole as linhas do `validateSearch` e da decisão de qual nível desenhar, **e diga qual dos

       dois estava deixando o `xpto` passar.**

    4. `/legal/contratos` mostra **«CONTRATOS 2 · em 1 de 3 unidades»** e

       **«PARA CONFERIR 13 · de 23 campos e degraus»**.

    5. `?unidade=rdp` e `?unidade=rdp&categoria=locacao` mostram **«CONTRATOS 2»** e

       **«PARA CONFERIR 13 · de 23 campos e degraus»**, e **sem** a legenda de unidade na primeira

       caixa.

    6. ⭐ **Nada regrediu:** as três unidades no nível 1 com a etiqueta **cinza**, `?unidade=zzz`

       ainda dizendo «Unidade fora do seu acesso», e a ACADEMIA ainda expandindo com os **cinco**

       botões. Diga quais botões você viu.

    7. **Confirme uma coisa do prompt anterior que eu não consegui ver:** em `/legal/usuarios`, a

       caixinha de unidade usa `style={{ accentColor: LEGAL_AZUL }}` e **não** tem mais

       `#468ADD` escrito em classe nenhuma. Cole a linha.

    8. `bun run build` e `bun run test` passam — cole o resumo.

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-01T18:27:27Z] USUÁRIO · main:user#00000000003211#usr:GW2W4AUN

# O consolidado diz «você não tem unidade» antes de saber

1. **Escopo.** **Um** arquivo:

   | arquivo | o que muda |

   |---|---|

   | `src/routes/_authenticated/legal/contratos.tsx` | os estados do nível 1 |

   ⚠️ **Nenhuma rota, nenhum `.functions.ts`, nenhuma migration, nenhum `types.ts`, nenhum

   componente novo, nenhum pacote, nada de banco.** Se algo além disso parecer necessário,

   **pare e diga**.

---

## 2. O que eu medi, e o que eu NÃO consegui reproduzir

2.1. **Na primeiríssima carga de `https://m4gestaofitness.com.br/legal/contratos` depois de

publicar**, com a conta do administrador — que tem crachá `admin` e enxerga as **três** unidades:

```

Consolidado

CONTRATOS       0   em 0 de 0 unidades

DOCUMENTOS      0   0 páginas lidas

PARA CONFERIR   0   de 0 campos e degraus

Seu crachá do M4 Legal ainda não tem nenhuma unidade.

```

**Esperei 8 segundos e continuava assim.** Na navegação seguinte, e em todas as depois dela

(medidas a 2 s, 7 s e 15 s), a tela veio certa: as três unidades, `2 · 3 · 13`,

`em 1 de 3 unidades`.

2.2. ⚠️ **Não reproduzi.** Pode ter sido a função de servidor fria logo depois do deploy, a sessão

ainda não semeada, ou a consulta demorando. **Não sei qual**, e não vou fingir que sei.

2.3. ⭐ **Mas a causa não muda o que precisa ser consertado**, porque o defeito não é a lentidão:

> **A tela afirmou um fato que era falso.** *«Seu crachá do M4 Legal ainda não tem nenhuma

> unidade»* foi dito a quem tem três. E os três zeros da faixa foram desenhados como se fossem

> medição.

2.4. **É a mesma regra que já governa o resto deste módulo:** `temDevolucaoAberta` devolve `null`

para dizer «não sei» em vez de «não há»; `listContratos` zera a contagem inteira quando metade

falha; e o `minhasUnidadesLegal` **lança** em vez de devolver lista vazia, exatamente para isto

não acontecer. **Falta a tela obedecer a mesma regra.**

2.5. ⚠️ **E quem vai bater nisso é o próximo usuário de verdade.** O convite do Leandro está

pendente; **a primeira carga dele vai ser uma carga fria.** Se ele ler «seu crachá não tem nenhuma

unidade» no primeiro segundo do módulo, ele vai achar que o convite não funcionou — e essa é a

única coisa que a gente não pode deixar acontecer no primeiro acesso de alguém.

---

## 3. A correção: três estados, não um

3.1. O nível 1 passa a distinguir **carregando**, **falhou** e **vazio de verdade**:

| estado da consulta de unidades | o que a tela mostra |

|---|---|

| **carregando** | «Carregando as suas unidades…» — ⚠️ **e a faixa NÃO é desenhada** |

| **falhou** | «Não consegui carregar as suas unidades.» + botão **Recarregar** — ⚠️ **faixa também não** |

| **carregou e veio vazia** | «Seu crachá do M4 Legal ainda não tem nenhuma unidade.» |

3.2. ⚠️ **Os zeros da faixa são o mesmo problema com outra roupa.** `0 · 0 · 0` desenhado antes da

resposta é um número inventado. **Enquanto a consulta não responder, não desenhe a faixa** — nem

com zeros, nem com traços.

3.3. ⚠️ **Nada de `?? []`, nada de `data ?? []` que transforme «ainda não sei» em «lista vazia».**

Se a leitura hoje faz isso em algum ponto do nível 1, **é aí que está o defeito** — e é o que este

prompt manda tirar. Use os estados que o `useQuery` já dá (`isLoading`/`isPending`, `isError`).

3.4. ⚠️ **A mesma regra vale para a consulta dos contratos**, que alimenta os números da faixa e as

contagens por unidade: **enquanto qualquer uma das duas não respondeu, a faixa não sai.**

3.5. **Só o nível 1 muda.** Os níveis 2 e 3 já têm os estados «Carregando…» e «Nenhum contrato

enviado» dentro da tabela, e ficam como estão.

---

## O que não pode mudar

4. **A tela certa continua exatamente a mesma** — conferi em produção depois da primeira carga:

   «Consolidado», `Aricanduva · Rio das Pedras · Taipas`, `CONTRATOS 2 · em 1 de 3 unidades`,

   `DOCUMENTOS 3 · 31 páginas lidas`, `PARA CONFERIR 13 · de 23 campos e degraus`, e as três

   linhas de unidade. ⚠️ **Não redesenhe nada disso.**

5. **A etiqueta continua NEUTRA** e `0` continua não mostrando etiqueta nenhuma.

6. ⭐ **`?unidade=zzz` continua dizendo «Unidade fora do seu acesso»** — e é uma tela **diferente**

   desta. Uma unidade que não é sua ≠ você não ter unidade nenhuma. ⚠️ **Não junte as duas.**

7. **`?unidade=rdp&categoria=xpto` continua caindo no nível 2**, e `categoria=franquia` continua

   indo para o nível 3 vazio. ⚠️ **Não mexa no `validateSearch` nem na decisão de nível.**

8. **A linha que expande continua com os cinco botões** — Ver, Baixar, Reenviar para leitura,

   Devolver, Remover.

9. **`minhasUnidadesLegal` e `listContratos` não são tocadas.** Elas já estão certas — quem mente é

   a tela.

10. **`/legal/usuarios`, `/legal/contratos/$contratoId`, `/legal/login`, `/legal/convite`,

    `/legal/reset-password` e o `AppShell` não são tocados.**

11. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

12. Teste você mesmo e diga o resultado de cada item.

    1. ⭐ **Cole o trecho que decide entre os três estados**, e diga **onde estava** o ponto que

       transformava «ainda não sei» em «lista vazia».

    2. **Se você conseguir simular a demora** (atrasar a resposta da consulta, ou o modo lento das

       ferramentas do navegador), diga o que aparece durante a espera. Espero

       **«Carregando as suas unidades…» e NENHUMA faixa** — nem zeros.

       ⚠️ **Se não conseguir simular, diga que não conseguiu.** Não invente o resultado.

    3. `/legal/contratos` carregado normalmente continua mostrando «Consolidado» com

       `2 · 3 · 13`, `em 1 de 3 unidades`, `de 23 campos e degraus` e as três unidades.

    4. `?unidade=zzz` continua em «Unidade fora do seu acesso» — **e é uma tela diferente** da de

       crachá sem unidade. Diga as duas frases que aparecem em cada uma.

    5. `?unidade=rdp&categoria=xpto` continua no nível 2; `?unidade=rdp&categoria=franquia`

       continua no nível 3 vazio.

    6. `bun run build` e `bun run test` passam — cole o resumo.

    7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **um**.

---

## [2026-09-01T18:39:24Z] USUÁRIO · main:user#00000000003216#usr:5V55677Z

# Prompt 55 — coletor de vendas do EVO (`/api/v2/sales`), com os itens da venda

Cole exatamente o que está entre as linhas.

---

Um coletor novo, no mesmo formato do coletor de check-ins que acabou de entrar

(`8aa65b67` / `98b772e1`). **Só leitura do EVO, todos os métodos `GET`.** Não toca no DRE, em

`monthly_entries`, no worker do banco, na importação de recebíveis nem na de check-ins.

## Escopo — estes arquivos, e mais nenhum

| Arquivo | Limite |

|---|---|

| `drizzle/migrations/NNNN_evo_venda_dump.sql` | Duas tabelas novas + índices + RLS. **Use o próximo índice livre e diga qual usou** — outra conversa está viva no mesmo repositório e pode ter levado o número. |

| `drizzle/migrations/meta/NNNN_snapshot.json` + `meta/_journal.json` | O que a migration exige. |

| `src/lib/integrations/evoVendas.ts` | **Arquivo novo.** O varredor de `/api/v2/sales`. Importa de `evoScan.ts`, **não altera nada lá**. |

| `src/lib/integrations/evo.functions.ts` | **Só acrescentar no fim**: `evoDumpVendas` + os tipos dela. Nenhuma função existente muda. |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | Só: o `useServerFn` novo, os dois estados, o `runVendas`, o gatilho dentro do `Passo` 3, o bloco de resultado, e o quarto caso do `confirmacao`. |

⚠️ **`src/lib/integrations/evoScan.ts` é INTOCÁVEL.** É ele que alimenta a importação de

recebíveis que abastece o DRE. `BUDGET_MS`, `MAX_ITEMS` e `RATE_INTERVAL_MS` **não mudam de

valor** — são compartilhados.

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

## Por que, com o número medido

Hoje existe o `evo_sales_dump`, e ele **não é** o que o nome diz. Medido em 01/09:

| | |

|---|---|

| Linhas | **3.182** |

| Meses presentes (por `registration_date`) | **um só: julho/2026** |

| Unidades | rdp 1.871 · ari 1.311 · **taipas 0** |

| `dumped_at` mínimo = máximo | **11/08/2026** |

⭐ **Ele é `/api/v1/receivables` filtrado por `registrationDate` — recebível, não venda.** Não tem

vendedor, não tem desconto, não tem voucher, não tem plano, não tem item. **Nenhuma auditoria de

venda pode ser feita com ele.** Este prompt não mexe nele; cria outra coisa ao lado.

O `/api/v2/sales` **já responde 200 nas três unidades** e traz, por venda, o vendedor

(`nameEmployeeSale`), o comissionado (`nameCommissionedEmployee`) e o array **`saleItens`** com

`discount`, `corporateDiscount`, `voucher`, `idMembership`, `idMemberMembership`, `idService` e

`idProduct`. **Conferido numa amostra real em 01/09:** o array veio preenchido (multa de

cancelamento, `idService` 614) e o vendedor veio com nome.

Isso destrava quatro auditorias: desconto irregular, quem vendeu, venda × recebível, e preço

praticado contra a tabela de planos.

## O que fazer

### 1. Duas tabelas

**`evo_venda_dump`** — uma linha por venda:

```

id                        bigint identity pk

unit_id                   text not null      -- a CHAVE que leu, não a filial da venda

id_sale                   bigint not null

id_branch                 integer            -- filial da venda, se vier

sale_date                 timestamptz

id_member                 bigint

member_name               text

id_employee_sale          integer

name_employee_sale        text

id_commissioned_employee  integer

name_commissioned_employee text

total_value               numeric

receivable_ids            bigint[]           -- os idReceivable de `receivables[]`

raw                       jsonb

dumped_at                 timestamptz not null default now()

```

`unique (unit_id, id_sale)`.

**`evo_venda_item_dump`** — uma linha por item:

```

id                  bigint identity pk

unit_id             text not null

id_sale             bigint not null

seq                 integer not null        -- índice do item dentro de saleItens

description         text

item                text

item_value          numeric

sale_value          numeric

quantity            numeric

discount            numeric

corporate_discount  numeric

voucher             text

tax                 numeric

id_membership       integer

id_member_membership integer

id_service          integer

id_product          integer

accounting_code     text

value_next_month    numeric

raw                 jsonb

dumped_at           timestamptz not null default now()

```

`unique (unit_id, id_sale, seq)`.

⭐ **Como no coletor de check-ins, `unit_id` é a chave que leu, não a filial da venda.** Se o

retorno trouxer id de filial, guarde em `id_branch` e **não filtre por ele** — devolva o

histograma e a gente decide depois.

Índices de leitura: `evo_venda_dump (unit_id, sale_date)`, `evo_venda_item_dump (unit_id, id_sale)`

e `evo_venda_item_dump (id_membership)`.

**RLS ligada nas duas**, com a mesma policy dos outros dumps e **`to authenticated`**, igual à do

`evo_deposit_dump` — não deixe cair em `public` por omissão:

```sql

create policy "evo_venda_dump admin" on public.evo_venda_dump for all to authenticated

  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))

  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));

```

### 2. `src/lib/integrations/evoVendas.ts` — o varredor

Copie a **forma** do `evoCheckins.ts`, que já está em produção: serial, uma requisição por vez,

espaçadas por `RATE_INTERVAL_MS`, avançando por `page.length` (nunca pelo `take` pedido), parando

por `BUDGET_MS`/`MAX_ITEMS` com `partial` + `nextSkip`, e caindo de `take=200` para `50` em 400/422.

URL: `/api/v2/sales?saleDateStart={inicio}&saleDateEnd={fim}&take={take}&skip={skip}`

⚠️ **Minúsculas aqui.** O `take` minúsculo foi medido funcionando na amostra de 01/09; o do

endpoint de check-in é `Take` maiúsculo. **São endpoints diferentes com grafias diferentes — não

uniformize.**

🔴 **O envelope da resposta NÃO é conhecido.** No endpoint de check-in a lista vinha em

**`list`**, e o varredor de recebíveis — que só entende array cru, `data` e `items` — teria lido

zero e chamado isso de "acabou". **Não repita isso:**

- Aceite: **array cru**, `body.list`, `body.data`, `body.items`.

- Se nenhum casar, **pare e devolva o corpo cru** (até 600 caracteres) no campo `error`.

  **Nunca devolva zero linha em silêncio, e não invente um quinto formato.**

Devolva também `totalApi` quando o corpo trouxer um `total` numérico — se trouxer, ganhamos a

mesma prova de completude do coletor de check-ins.

### 3. `evoDumpVendas` em `evo.functions.ts`

Assinatura igual à do `evoDumpCheckins`: `{ unitId, year, month, startSkip? }`, `assertAdmin`,

credencial pelo `evo_secret_key` do Vault, janela do mês.

- Quando `startSkip === 0`, **apagar só a janela daquela chave** nas duas tabelas

  (`unit_id` + `sale_date` dentro do mês). Em continuação, **não apagar** — o upsert acrescenta.

- Gravar as vendas em blocos de 500, `onConflict: "unit_id,id_sale"`.

- Gravar os itens em blocos de 500, `onConflict: "unit_id,id_sale,seq"`, com `seq` = índice do

  item dentro do `saleItens` daquela venda.

- ⚠️ **Venda sem `saleItens`, ou com array vazio, grava a venda e nenhum item** — e o contador de

  itens tem de refletir isso. **Não invente item.**

- Depois do upsert, contar na tabela — `count: "exact", head: true`, filtrado por unidade e

  janela — e devolver **`vendasNoBanco`** e **`itensNoBanco`**. `null` quando a contagem falhar;

  **zero é uma afirmação e não sabemos.**

- Devolver também: `pagesFetched`, `requests`, `paginaMaxObservada`, `partial`, `nextSkip`,

  o histograma de `id_branch`, e **`semItens`** — quantas vendas vieram sem nenhum item.

### 4. Na tela

Dentro do `Passo` 3, ao lado de "importar os check-ins de agregador", um terceiro link:

**"importar as vendas com os itens (traz vendedor, desconto e plano)"**.

O bloco de resultado, na forma do de check-ins: `N vendas · M itens nesta chamada`, depois

`V vendas no mês · I itens no mês`, o `totalApi` quando existir, páginas, requisições, o selo

`· parcial`, o histograma de filiais, **`semItens`**, e o botão "Continuar de onde parou".

⚠️ **O `confirmacao` hoje tem três casos** (`"recebiveis" | "vendas" | "checkins"`). Acrescente o

quarto (`"vendasv2"` ou nome equivalente) **e confira as três derivações dentro do diálogo** —

título, texto e rótulo do botão. Um caso novo que caia no `else` mostra o texto errado num botão

que apaga e regrava um mês.

## O que não pode mudar

- **`evoScan.ts`, `evoCheckins.ts`, `evoDumpDeposits`, `evoDumpSales`, `evoDumpCheckins` e

  `evoDumpStatus` ficam idênticos.** O `evo_sales_dump` antigo **não é migrado nem apagado.**

- **Nenhum método que não seja `GET`** no EVO.

- Nada entra em `monthly_entries` nem no DRE.

- A tira de meses, o seletor de período e os passos 1, 2 e 4 ficam como estão.

- Sem emoji.

## Como conferir

1. Importar **julho/2026 da Rio das Pedras** (mês que sabemos ter movimento) e clicar em

   "Continuar de onde parou" até fechar.

2. `select count(*) from evo_venda_dump where unit_id='rdp' and sale_date >= '2026-07-01' and sale_date < '2026-08-01';`

   tem de bater com o `vendasNoBanco` mostrado na tela.

3. ⭐ **Uma venda de verdade, olhada inteira:**

   ```sql

   select v.id_sale, v.name_employee_sale, i.seq, i.description, i.sale_value, i.discount, i.voucher, i.id_membership

     from evo_venda_dump v join evo_venda_item_dump i using (unit_id, id_sale)

    where v.unit_id='rdp' order by v.sale_date desc limit 10;

   ```

   **Tem de vir vendedor com nome e pelo menos uma linha de item.** Se `name_employee_sale` vier

   nulo em todas, **diga — não conserte adivinhando outro campo.**

4. `select count(*), count(distinct (id_sale, seq)) from evo_venda_item_dump;` — os dois números

   iguais.

5. **Teste do contrário — três, e todos por consulta:**

   - `evo_sales_dump` continua com **3.182** linhas e `evo_checkin_dump` não muda de contagem.

   - Recebíveis de agosto/2026 da Rio das Pedras continuam em **1.675**.

   - As policies das tabelas antigas não mudam.

6. Na aba Rede, **nenhuma requisição que não seja GET** para o EVO.

⚠️ **Não escreva que testou o que não deu para testar** — prefiro o item em branco com a razão.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, o número da migration que você usou, e o

`git diff --stat`. **Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser

revertida.**

---

## [2026-09-01T18:48:06Z] USUÁRIO · main:user#00000000003221#usr:NMRMWYDQ

# O aceite do convite trava na entrada do módulo

1. **Escopo.** **Um** arquivo:

   | arquivo | o que muda |

   |---|---|

   | `src/routes/legal.convite.tsx` | **uma função**: o `onEnter` do `<InviteAccept />` |

   ⚠️ **Nenhuma rota, nenhum componente, nenhum `.functions.ts`, nenhuma migration, nenhum

   `types.ts`, nenhum pacote, nada de banco.** Se algo além disso parecer necessário, **pare e diga**.

---

## 2. O que aconteceu, com uma pessoa de verdade

2.1. **01/09, 15h44.** O Leandro aceitou o convite do M4 Legal no celular, tocou em

**«Entrar no M4 Legal»** e **a tela travou**. Palavras do Gustavo:

> *"ele travou nessa tela e eu tive que clicar na url e dar «enter» de novo para atualizar

> direcionar ele para essa tela"*

2.2. **O crachá nasceu certo** — conferi no banco: `legal_invites` em `aceito` às `18:41:31`, e

**três** linhas em `legal_user_roles` (`diretor · ari`, `diretor · rdp`, `diretor · tai`), todas no

mesmo microssegundo. **O aceite funcionou. O que quebrou foi só a ida para dentro.**

2.3. **E o consolidado abre certo depois do recarregamento** — ele viu `2 · 3 · 13`, as três

unidades, a etiqueta cinza. **Não é a tela de destino que está quebrada.**

---

## 3. A causa: esta é a única porta do módulo que usa navegação de aplicação

3.1. Hoje, no fim do arquivo:

```tsx

onEnter={async () => {

  toast.success("Bem-vindo ao M4 Legal!");

  navigate({ to: "/legal/contratos" });

}}

```

3.2. ⭐ **Todas as outras entradas do M4 Legal fazem navegação de DOCUMENTO, e não é por acaso:**

| onde | como entra |

|---|---|

| `legal.login.tsx` → `irParaDentro()` | `window.location.assign(MOD.home ?? "/legal/contratos")` |

| `ResetPasswordForm` (senha criada) | `window.location.assign(MODULES[moduleKey].home ?? "/")` |

| `_authenticated/legal/index.tsx` (49b) | `throw redirect({ href: MODULES.legal.home ?? … })` — `href`, não `to` |

| **`legal.convite.tsx`** | **`navigate({ to: … })`** ← o único |

3.3. **Por que isso importa aqui mais que em qualquer outro lugar.** `/legal/convite` é `ssr: false`

e mora **fora** do `_authenticated`. A sessão acabou de nascer, neste mesmo clique, dentro do

`verifyOtp`. Um `navigate()` mantém a aplicação viva e entrega o roteamento a um

`_authenticated.beforeLoad` que vai perguntar a sessão pelo cache `["sessao"]` — cache montado num

instante em que **ainda não havia sessão nenhuma**, e um crachá que **acabou de ser criado**.

> ⭐ **A prova é o conserto que o Gustavo fez à mão:** clicar na URL e dar Enter **é** a navegação de

> documento. Ele executou manualmente exatamente o que este arquivo deveria ter feito sozinho.

3.4. ⚠️ **Eu NÃO reproduzi.** O convite é consumido no clique e eu não fabrico convite para

endereço nenhum. O diagnóstico vem de quatro coisas: o relato dele, o código acima, o fato de o

recarregamento resolver, e o padrão das três telas irmãs. **É leitura bem sustentada, não medição.**

---

## 4. A correção

```tsx

onEnter={async () => {

  // Navegação de DOCUMENTO, igual ao login e à criação de senha. A sessão e o

  // crachá acabaram de nascer neste clique; recarregar do zero é o que garante

  // que o `_authenticated` pergunte a sessão nova em vez de um cache montado

  // quando ainda não havia nenhuma.

  window.location.assign(MODULES.legal.home ?? "/legal/contratos");

}}

```

4.1. ⚠️ **O destino vem da ficha (`MODULES.legal.home`), não escrito à mão.** É a mesma razão de

sempre: se a home do módulo mudar, este arquivo não pode ficar para trás. O `?? "/legal/contratos"`

existe porque `home` é `string | null`.

4.2. ⚠️ **Tire o `toast.success("Bem-vindo ao M4 Legal!")`.** Numa navegação de documento a página

morre no mesmo instante — o aviso seria desenhado para não ser lido. **Chegar dentro do módulo é a

confirmação;** um toast que some antes de ser visto é feedback mentiroso, não feedback.

Se o `toast` ficar sem uso no arquivo, **remova o import**.

4.3. ⚠️ **Se o `navigate`/`useNavigate` ficar sem uso, remova os dois.** Não deixe import morto.

---

## 5. Uma pergunta, não uma tarefa

5.1. ⚠️ **Os outros módulos usam o mesmo `InviteAccept`.** Olhe o `onEnter` de

`src/routes/finance.convite.tsx` e o do aceite do Care, e **diga o que eles fazem** — se usam

`navigate()` também, o mesmo travamento existe lá.

5.2. 🔴 **NÃO CONSERTE NENHUM DELES NESTE PROMPT.** Só relate. O Finance e o Care têm gente usando

hoje, e mexer no aceite deles é outra decisão, com outra conferência.

---

## O que não pode mudar

6. **Nada antes do `onEnter`.** ⚠️ Em especial: a página **continua não fazendo nada ao carregar**

   (robô que abrir não gasta o convite), o resgate continua acontecendo **só no clique** do

   «Entrar no M4 Legal», e `aceitarConviteLegal()` continua sendo chamada exatamente uma vez, depois

   do `verifyOtp` e antes do `setInfo`.

7. **As quatro telas de recusa ficam intactas** — «Este link não está completo», «Este link não vale

   mais», «Este convite não vale para este endereço» e «Nada para aceitar aqui».

8. **O `onReset` não muda.**

9. **`InviteAccept.tsx` não é tocado** — ele é compartilhado com os outros módulos.

10. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas. ⚠️ **E nenhum dado de

    convite ou de crachá é tocado:** o Leandro continua com as três linhas de `diretor`.

---

## Aceite

11. Diga o resultado de cada item.

    1. Cole o `onEnter` inteiro, depois da mudança.

    2. Diga quais imports ficaram sem uso e foram removidos.

    3. **O que o `onEnter` do Finance e o do Care fazem?** Cole as duas linhas. ⚠️ **Sem consertar.**

    4. `bun run build` e `bun run test` passam — cole o resumo.

    5. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **um**.

    6. ⚠️ **Sobre testar na tela: não invente.** O convite do Leandro já foi consumido e você não

       tem como aceitar um convite. **Diga que não testou, e por quê.** Quem testa é o Gustavo,

       mandando um convite novo para o mesmo endereço do Leandro — aceitar de novo é inofensivo,

       porque `legal_convite_aceitar` insere com `on conflict do nothing` e ele já tem as três

       linhas.

---

## [2026-09-01T18:56:09Z] USUÁRIO · main:user#00000000003226#usr:IBQFEX74

# Prompt 55b — a limpeza da janela lê no máximo 1.000 vendas

Cole exatamente o que está entre as linhas.

---

Uma correção de uma consulta em **`src/lib/integrations/evo.functions.ts`**, dentro da função

`evoDumpVendas` que acabou de entrar (`408acf5b`). **Nada de banco, nada de migration, nada de

RLS, nada de tela.** Nenhuma outra função muda.

## Escopo — um arquivo, uma consulta

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evo.functions.ts` | **Só** o bloco `if (startSkip === 0)` de `evoDumpVendas`, onde os `id_sale` antigos são lidos para apagar os itens. Nada mais no arquivo. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evoVendas.ts`, `evoCheckins.ts`, `evoScan.ts`, na migration `0012`, na rota, nem

em nenhuma outra função de dump.

## O problema, e ele é o defeito mais antigo desta base

Ao reimportar um mês, a função apaga os itens das vendas daquela janela assim:

```ts

const { data: antigas, error: selErr } = await context.supabase

  .from("evo_venda_dump")

  .select("id_sale")

  .eq("unit_id", data.unitId)

  .gte("sale_date", iniIso)

  .lt("sale_date", fimIso);

const ids = (antigas ?? []).map((r: any) => r.id_sale);

```

🔴 **`select()` solto, sem paginação. O PostgREST corta em 1.000 linhas sem erro e sem aviso.**

O comentário do `lerTudoEvo`, **neste mesmo arquivo**, descreve exatamente isso e o preço que já

custou: *"julho/2026 da RDP: 1.732 linhas no dump, 1.000 lidas, R$ 96.795,86 a menos indo para o

DRE"*. E o comentário termina com uma instrução direta: *"não reintroduza `.select()` solto em

consulta sem teto"*.

**O que acontece com mais de 1.000 vendas num mês de uma unidade:** só os 1.000 primeiros

`id_sale` voltam, os itens das vendas restantes **não são apagados**, e a reimportação deixa

linha velha para trás. O upsert por `(unit_id, id_sale, seq)` sobrescreve o que casar — mas um

item cujo `seq` deixou de existir (venda que tinha 3 itens e passou a ter 2) **fica lá para

sempre**, e passa a contar como item de uma venda que não o tem mais.

⚠️ **Ainda não aconteceu:** as duas tabelas estão vazias. É defeito latente, e é para consertar

antes da primeira carga grande, não depois.

## O que fazer

Trocar a leitura solta pelo helper que já existe neste arquivo:

```ts

const antigas = await lerTudoEvo<{ id_sale: number }>(() =>

  context.supabase

    .from("evo_venda_dump")

    .select("id_sale")

    .eq("unit_id", data.unitId)

    .gte("sale_date", iniIso)

    .lt("sale_date", fimIso)

    .order("id", { ascending: true }),

);

const ids = antigas.map((r) => r.id_sale);

```

⚠️ **A ordenação estável (`.order("id")`) não é enfeite** — sem ela o `.range()` do helper pode

repetir e pular linha entre blocos.

O `lerTudoEvo` **lança** em erro, em vez de devolver `{ error }`. Envolva a chamada num

`try/catch` e devolva o mesmo formato de erro que o bloco usa hoje

(`error: \`select: ${mensagem}\``), para o comportamento da tela não mudar.

## O que não pode mudar

- **`lerTudoEvo` não muda.** É usado pelo `evoImportPreview` e pelo `evoConferencia`.

- A ordem das operações continua: ler os ids → apagar os itens → apagar as vendas → gravar.

- O apagar só acontece quando `startSkip === 0`. Continuação continua sem apagar nada.

- Os `onConflict` continuam `unit_id,id_sale` e `unit_id,id_sale,seq`.

- Nada de tela, nada de SQL, nada de migration.

- Sem emoji.

## Como conferir

1. Importar **julho/2026 da Rio das Pedras**, deixar terminar, e anotar `vendasNoBanco` e

   `itensNoBanco`.

2. **Importar o mesmo mês de novo, do zero.** Os dois números têm de vir **idênticos** aos da

   primeira vez — é isso que prova que a limpeza pegou tudo.

3. Nenhum item órfão:

   ```sql

   select count(*) from evo_venda_item_dump i

    where not exists (select 1 from evo_venda_dump v

                       where v.unit_id = i.unit_id and v.id_sale = i.id_sale);

   ```

   Tem de dar **0**.

4. **Teste do contrário:** `evo_sales_dump` continua com **3.182** linhas, `evo_checkin_dump`

   continua com a contagem que tinha, e os recebíveis de agosto/2026 da Rio das Pedras continuam

   em **1.675**.

5. A prévia do EVO e a tela de conferência continuam abrindo e mostrando os mesmos números —

   é o que prova que o `lerTudoEvo` não foi alterado.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T19:08:36Z] USUÁRIO · main:user#00000000003231#usr:JPKNCXHX

# A mesma correção do aceite, no M4 Finance e no M4 Care

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |
   |---|---|
   | `src/routes/finance.convite.tsx` | o `onEnter` do `<InviteAccept />` |
   | `src/routes/auth.tsx` | a função `entrar()` de `CareInviteAuth` |

   ⚠️ **Nenhuma rota, nenhum componente, nenhum `.functions.ts`, nenhuma migration, nenhum
   `types.ts`, nenhum pacote, nada de banco.** ⚠️ **`InviteAccept.tsx` NÃO é tocado** — ele é
   compartilhado pelos três módulos. Se algo além disso parecer necessário, **pare e diga**.

2. ⚠️ **Estes dois módulos têm gente usando hoje.** Leia o item «O que não pode mudar» antes de
   editar, porque em cada arquivo há um import que **parece** morto e não está.

---

## 3. Por que: o mesmo defeito, já corrigido no M4 Legal

3.1. **01/09, 15h44, com uma pessoa de verdade.** Um Diretor aceitou o convite do M4 Legal no
celular, tocou em «Entrar no M4 Legal» e **a tela travou**. O crachá tinha nascido certo — conferi
no banco — e a tela de destino abre certo. **O que quebrou foi só a transição.**

3.2. **A causa:** o aceite usava `navigate({ to: … })`, uma navegação de **aplicação**. A página de
convite é `ssr: false` e mora **fora** do `_authenticated`; a sessão nasce naquele mesmo clique. Um
`navigate()` entrega o roteamento a um `beforeLoad` que pergunta a sessão a um cache montado quando
**ainda não havia sessão nenhuma**.

3.3. **Corrigido no Legal** (commit `40de0951`) trocando por `window.location.assign(...)` —
navegação de **documento**, igual ao que o login e a criação de senha já faziam.

3.4. ⚠️ **E aqui está a parte honesta: ninguém reproduziu.** O convite é consumido no clique e nem
eu nem você conseguimos fabricar um. Mais: **o M4 Care tem 12 convites aceitos e nenhuma reclamação
de travamento.** Se `navigate()` travasse sempre, teria aparecido — logo **o defeito depende de
tempo**, de o cache da sessão estar montado ou não naquele instante. Uma pessoa pegou a face ruim;
doze pegaram a boa.

> **Isto é profilaxia por analogia, não conserto de bug reproduzido.** O que sustenta é: o padrão é
> idêntico, a correção já está no ar no módulo irmão, e o pior caso dela é **uma navegação de
> documento a mais** na tela que cada pessoa atravessa exatamente uma vez.

3.5. ⭐ **E no Care a exposição é MAIOR que no Legal**, porque a `entrar()` é chamada de **três**
lugares — e em dois deles a sessão acabou de ser criada na mesma função:

```ts
onEnter={entrar}                                   // já tinha sessão
onCreateAccount={async (password) => { …; await supabase.auth.signInWithPassword(…); await entrar(); }}
onLogin={async (password) => { await supabase.auth.signInWithPassword(…); await entrar(); }}
```

---

## 4. `finance.convite.tsx`

4.1. Hoje:

```tsx
onEnter={async () => {
  toast.success("Bem-vindo ao M4 Finance!");
  navigate({ to: "/finance/lancamentos" });
}}
```

4.2. Passa a ser:

```tsx
onEnter={async () => {
  // Navegação de DOCUMENTO: a sessão nasceu neste clique, e recarregar do zero é
  // o que garante que o `_authenticated` pergunte a sessão nova em vez de um
  // cache montado quando ainda não havia nenhuma.
  window.location.assign(MODULES.finance.home ?? "/finance/lancamentos");
}}
```

4.3. **Acrescente o import** `import { MODULES } from "@/lib/modules/registry";` — o arquivo ainda
não importa a ficha.

4.4. ⚠️ **O destino sai da ficha.** `MODULES.finance.home` é `"/finance/lancamentos"` **hoje**, então
o comportamento não muda; o que muda é que amanhã ele não fica para trás.

4.5. **Tire o `toast.success("Bem-vindo ao M4 Finance!")`** — numa navegação de documento a página
morre no mesmo instante, e um aviso desenhado para não ser lido é feedback mentiroso. Chegar dentro
do módulo é a confirmação.

4.6. ⚠️ **Confira se `toast` ficou sem uso no arquivo antes de remover o import**, e diga o que
encontrou.

---

## 5. `auth.tsx` — a `entrar()` do Care

5.1. Hoje:

```ts
async function entrar() {
  await acceptCareInvites().catch(() => ({ accepted: 0 }));
  try { localStorage.removeItem("m4care_pending_invite"); } catch { /* ignora */ }
  toast.success("Bem-vindo ao M4 Care!");
  navigate({ to: "/care" });
}
```

5.2. Passa a ser:

```ts
async function entrar() {
  await acceptCareInvites().catch(() => ({ accepted: 0 }));
  try { localStorage.removeItem("m4care_pending_invite"); } catch { /* ignora */ }
  // Navegação de DOCUMENTO. Esta função é chamada também logo depois de criar
  // conta e de fazer login — nesses dois casos a sessão nasceu no mesmo clique.
  window.location.assign(MODULES.care.home ?? "/care");
}
```

5.3. ⚠️ **A ordem não muda:** `acceptCareInvites()` continua sendo esperada **antes** de tudo, e o
`localStorage.removeItem` continua acontecendo **antes** da navegação. Sair da página antes disso
deixaria o convite pendente marcado.

5.4. **Acrescente o import** `import { MODULES } from "@/lib/modules/registry";`.
`MODULES.care.home` é `"/care"` hoje.

5.5. **Tire o `toast.success("Bem-vindo ao M4 Care!")`**, pela mesma razão do 4.5.

---

## O que não pode mudar

6. 🔴 **`auth.tsx`: NÃO remova o import do `toast`.** Ele é usado em vários pontos do `GenericAuth`
   (erros de login, «Esqueci a senha») e no `onCreateAccount` (`toast.info` para e-mail já
   cadastrado). **Só a linha do `toast.success` do `entrar()` sai.**
7. 🔴 **`auth.tsx`: NÃO remova `useNavigate` do import.** O `GenericAuth` usa `navigate` **duas
   vezes** — no `useEffect` que manda quem já tem sessão para `/`, e no `handleEmail` depois do
   login. ⚠️ **O que fica sem uso é só o `const navigate = useNavigate();` de dentro de
   `CareInviteAuth`** — remova **essa linha**, e mais nada.
8. 🔴 **`finance.convite.tsx`: NÃO remova `useNavigate` nem o `const navigate`.** O `onReset` usa
   `navigate({ to: "/finance/login" })` quando não há e-mail. ⚠️ **Essa linha do `onReset` fica como
   está** — ela vai para uma tela pública, não para dentro do módulo, e não tem o problema.
9. **Nada antes do `onEnter`/`entrar()` muda em nenhum dos dois.** Em especial: as páginas continuam
   **não fazendo nada ao carregar** (robô que abrir não gasta o convite), o resgate continua só no
   clique, e as telas de recusa («Este link de convite está incompleto», «Este link não vale mais»,
   «Não conseguimos carregar seu convite») ficam intactas.
10. **`onReset`, `onCreateAccount` e `onLogin` não mudam** — a não ser pelo que a `entrar()` faz por
    dentro.
11. **O `traduzErroAuth` e o `GenericAuth` inteiro não são tocados**, inclusive o comentário
    `PROVISÓRIO` do `handleReset`.
12. **O M4 Legal não é tocado** — `legal.convite.tsx` já está corrigido.
13. **Nada de banco.** As **21** policies do Legal (`23f0579add3738e6183b05c91d60b871`) e as **13**
    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas, e nenhum convite ou crachá
    de nenhum módulo é tocado.

---

## Aceite

14. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. Cole o `onEnter` do Finance e a `entrar()` do Care, inteiros, depois da mudança.
    2. ⭐ **Cole as linhas de import dos dois arquivos**, para eu ver que `toast` continua em
       `auth.tsx` e que `useNavigate` continua nos dois.
    3. **Quantas vezes `navigate` ainda aparece em cada arquivo?** Espero **2** em `auth.tsx` (as do
       `GenericAuth`) e **1** em `finance.convite.tsx` (a do `onReset`).
    4. **`toast` ainda aparece em `auth.tsx`?** Diga quantas vezes. E em `finance.convite.tsx`,
       sobrou alguma?
    5. `bun run build` e `bun run test` passam — cole o resumo.
    6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **dois**.
    7. ⚠️ **Sobre testar na tela: não invente.** Você não tem como aceitar um convite do Finance nem
       do Care. **Diga que não testou, e por quê.** ⚠️ **Mas diga também se `/auth` e
       `/finance/convite` continuam abrindo** sem erro de console — isso dá para ver.

---

## [2026-09-01T19:14:36Z] USUÁRIO · main:user#00000000003236#usr:CKUJOTTH

# Prompt 56 — a API devolve o mesmo check-in duas vezes no mesmo lote e o upsert quebra

Cole exatamente o que está entre as linhas.

---

Uma correção em **`src/lib/integrations/evo.functions.ts`**, dentro de `evoDumpCheckins`.

**Nada de banco, nada de migration, nada de RLS.** A chave de deduplicação **não muda**.

## Escopo — um arquivo

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evo.functions.ts` | **Só** `evoDumpCheckins` e o tipo `EvoDumpCheckinsResponse`: deduplicar as linhas em memória antes do upsert e devolver quantas foram descartadas. Nenhuma outra função muda. |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | **Só** o bloco de resultado "Check-ins de agregador": mostrar o número novo. Nada mais. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evoCheckins.ts`, `evoScan.ts`, `evoVendas.ts`, na migration `0011`, nem em

nenhuma outra função de dump. **Não mexa na composição do `hash_dedupe`.**

## O problema, medido em produção agora

Importação de **agosto/2026 da Rio das Pedras**, rodada em 01/09 às 19h05. A primeira chamada

funcionou:

```

11.200 nesta chamada · 11.200 no mês · o EVO diz 25.811 · 56 páginas · 56 requisições · parcial

Filiais encontradas: 54 (11.200)

Agregadores: Wellhub (5.732) · Totalpass (5.468)

```

**A segunda chamada, em "Continuar de onde parou", morreu com:**

```

insert: ON CONFLICT DO UPDATE command cannot affect row a second time

```

⭐ **Isso é o Postgres recusando um `INSERT ... ON CONFLICT` em que a MESMA chave de conflito

aparece duas vezes dentro do mesmo comando.** Não é chave errada, não é índice errado: é o

**mesmo check-in vindo duas vezes na mesma leva de 500**.

**Conferido no que já entrou** (16.700 linhas, 11/08 a 31/08):

| | |

|---|---|

| `count(*)` = `count(distinct hash_dedupe)` | **sim** — nenhuma duplicata gravada |

| `checkin_time` nulo | **zero** |

| Granularidade de `checkin_time` | **segundo** (`00:00:30` … `23:59:39`), 14.669 horários distintos em 16.700 linhas |

| Duplicatas por (aluno, dia, hora, agregador) | **nenhuma** |

**Logo a chave está boa.** O que está duplicando é a **origem**: o endpoint não aceita parâmetro

de ordenação (`DtStart`, `DtEnd`, `IdBranch`, `IdBranchOrigin`, `CheckinBranchIds`, `Aggregators`,

`Skip`, `Take` — e mais nada), e a paginação por `Skip` sobre uma ordem que o servidor não garante

faz o mesmo registro cair em duas páginas.

## O que fazer

### 1. Deduplicar em memória, antes do upsert

Depois de montar `rows` e **antes** do laço de `upsert`, colapsar por `hash_dedupe`:

```ts

const porHash = new Map<string, (typeof rows)[number]>();

for (const r of rows) porHash.set(r.hash_dedupe, r);   // a última ocorrência vence

const unicas = [...porHash.values()];

const duplicatasNoLote = rows.length - unicas.length;

```

E fazer o upsert de `unicas`, não de `rows`.

⚠️ **A última ocorrência vence, e isso é deliberado**: as duas cópias vêm da mesma leitura, com o

mesmo conteúdo; qual sobrevive não muda o dado. **Não invente critério de desempate.**

### 2. Devolver e mostrar o número

Acrescentar **`duplicatasNoLote: number`** ao `EvoDumpCheckinsResponse` e devolvê-lo. Na tela, no

bloco "Check-ins de agregador", quando for maior que zero:

> `· 37 repetidas descartadas`

⭐ **Não esconda esse número.** Ele é a única medida que temos de quanto a paginação está

repetindo, e é o que vai dizer se o problema é jitter pequeno ou se está grande demais.

### 3. `count` passa a ser o número de linhas gravadas

Hoje `count: rows.length`. Passa a ser `unicas.length` — o que foi realmente gravado. As

duplicatas descartadas aparecem no campo próprio.

## ⚠️ O que este prompt NÃO resolve, e está registrado de propósito

Paginação instável **também pode pular registro**, não só repetir. Deduplicar conserta a quebra;

**não prova que veio tudo.**

**Quem prova é a comparação que já existe:** terminando sem `parcial`, `totalNoBanco` tem de ser

igual ao `totalApi`. Se depois desta correção a importação fechar e a tela disser *"Faltou linha:

o EVO diz 25.811, temos no mês 24.900"*, **é achado de verdade** — e aí a saída é trocar a janela

de mês para janela de dia, 31 varreduras pequenas em vez de uma grande. **Não faça isso agora.**

## O que não pode mudar

- **A composição do `hash_dedupe` fica idêntica** — `id_member · id_prospect · checkin_branch_id ·

  checkin_date · checkin_time · aggregator`. Ela foi medida e está correta.

- **O índice único `(unit_id, hash_dedupe)` e o `onConflict` continuam iguais.**

- `scanCheckins`, `lerLista` e `textoDedupe` ficam idênticos — o defeito não está lá.

- A janela continua sendo o mês; `DtStart`/`DtEnd`/`Take`/`Skip` continuam com a mesma grafia;

  continua **sem filtro de filial**.

- O `delete` da janela continua só quando `startSkip === 0`.

- **Não aumente o `BUDGET_MS`, o `MAX_ITEMS` nem o `RATE_INTERVAL_MS`** — são compartilhados com

  a importação de recebíveis, que está em produção.

- Sem emoji.

## Como conferir

1. Importar **agosto/2026 da Rio das Pedras** de novo, do começo, clicando em "Continuar de onde

   parou" até fechar. **Tem de fechar sem erro.**

2. Ao fechar, anotar os três números da tela e o `duplicatasNoLote`.

3. `select count(*), count(distinct hash_dedupe) from evo_checkin_dump where unit_id='rdp' and checkin_date >= '2026-08-01' and checkin_date < '2026-09-01';`

   — os dois iguais, e batendo com o `totalNoBanco` da tela.

4. **Se `totalNoBanco` não bater com `totalApi`, NÃO conserte** — me diga os dois números.

5. **Teste do contrário:** `evo_venda_dump` e `evo_venda_item_dump` continuam vazias,

   `evo_sales_dump` continua com **3.182**, e os recebíveis de agosto/2026 da Rio das Pedras

   continuam em **1.675**.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T19:30:12Z] USUÁRIO · main:user#00000000003241#usr:V4Y4AOBP

# A unidade na barra do M4 Legal, e a troca de unidade no menu

1. **Escopo.** Dois arquivos:

   | arquivo | o que é |
   |---|---|
   | `src/components/legal/LegalUnidade.tsx` | **novo** — dois componentes pequenos |
   | `src/components/app/AppShell.tsx` | **dois pontos de montagem**, e nada mais |

   ⚠️ **Nenhuma rota, nenhum `routeTree.gen.ts`, nenhuma migration, nenhum `types.ts`, nenhum
   `.functions.ts`, nenhum pacote, nada de banco.** Se algo além disso parecer necessário,
   **pare e diga**.

2. 🔴 **Este prompt toca o `AppShell.tsx`, que desenha a barra dos TRÊS módulos.** Foi por isso que
   ele ficou por último a noite inteira. **Tudo aqui é ADITIVO:** nenhuma linha existente do Finance
   ou do Care pode mudar de comportamento. Leia o item «O que não pode mudar» antes de editar.

---

## 3. O que falta, comparado ao desenho aprovado

3.1. O mockup (`Consolidado do M4 Legal`) mostra `M4 Legal │ Todas as unidades` na barra, e uma
seção **Unidade** no menu do avatar com o ✓ na cor do módulo. Hoje **nem uma nem outra existem noa
Legal.**

3.2. **A barra já é movida pela ficha** — `moduleForPath` escolhe o módulo, e a marca, o wordmark, o
subtítulo, a home e os itens de menu já saem de `MODULES[k]`. Foi o prompt 42. **O que falta é só a
unidade.**

3.3. **A troca de unidade existe no menu, mas está trancada no Finance:** os dois blocos
«Trocar unidade» são guardados por `isFinanceModule`.

---

## 4. ⚠️ A armadilha: a unidade do Legal NÃO é a unidade do Finance

4.1. O «Trocar unidade» do Finance chama `period.setUnit(...)` — o `PeriodContext`, que é **estado de
sessão do Finance** e tem `"ALL"` como valor possível.

4.2. ⭐ **O M4 Legal não tem unidade escolhida.** A unidade dele é um **lugar na árvore**: o
`?unidade=` de `/legal/contratos`. São coisas diferentes:

> A do Finance é **o que você escolheu**; a do Legal é **onde você está**.

4.3. 🔴 **Portanto: NADA neste prompt pode chamar `period.setUnit`, ler `period.unit`, ou usar
`UnitId`.** Amarrar as duas faria a unidade escolhida no Finance mudar a tela do Legal, e vice-versa
— é exatamente o §6.2.1 do padrão (*o chrome não carrega os destinos de outro módulo*).

4.4. 🔴 **E a lista de unidades vem de `minhasUnidadesLegal()`, NUNCA do `listUnits` do Finance** —
que já está no `AppShell` e serve o Finance. «Sem contrato» e «sem acesso» não são a mesma coisa.

---

## 5. `src/components/legal/LegalUnidade.tsx` — dois componentes

5.1. **O arquivo é do Legal e fica na pasta do Legal.** Ele pode importar
`minhasUnidadesLegal` de `@/lib/legal/contratos.functions` e `LEGAL_AZUL` de `@/lib/legal/marca`.
⚠️ **O `AppShell` não importa nada do Legal além destes dois componentes.**

### 5.2. `<LegalUnidadeNaBarra />` — o texto ao lado da marca

5.2.1. Lê a unidade do **endereço**: o `?unidade=` quando o caminho é `/legal/contratos`.

5.2.2. **O que aparece:**

| onde você está | o que a barra diz |
|---|---|
| `/legal/contratos` (sem `unidade`) | **Todas as unidades** |
| `/legal/contratos?unidade=rdp` | **Rio das Pedras** |
| qualquer outra rota do Legal | **nada** — o componente devolve `null` |

5.2.3. ⭐ **Fora da árvore não existe unidade, e a barra não inventa uma.** Em `/legal/usuarios` ou na
ficha de um contrato não há unidade corrente; escrever «Todas as unidades» ali seria afirmar um fato
que a tela não sustenta.

5.2.4. ⚠️ **Enquanto a lista de unidades não tiver respondido, devolva `null`** — não escreva o
`unitId` cru («rdp») nem um traço. **É a mesma regra do L56:** não afirme antes de saber.

5.2.5. ⚠️ Se o `?unidade=` não estiver na lista do crachá, devolva `null`. A tela de contratos já
avisa «Unidade fora do seu acesso»; a barra não repete o aviso.

5.2.6. **Visual:** um fio vertical e o nome, em letra miúda e cor de texto secundário — o mesmo peso
do subtítulo que já está ali. ⚠️ **Nenhuma cor escrita à mão**; use os tokens que a barra já usa
(`border-border`, `text-muted-foreground`).

### 5.3. `<LegalUnidadeNoMenu />` — a seção do menu do avatar

5.3.1. Um `DropdownMenuSub` com o gatilho **«Unidade»**, ícone `Building2`, e à direita o valor
corrente (o mesmo texto do 5.2.2, ou nada).

5.3.2. **As opções, nesta ordem:**
- **«Todas as unidades»** — vai para `/legal/contratos` **sem** `search`;
- **uma por unidade de `minhasUnidadesLegal()`** — vai para `/legal/contratos?unidade=<id>`.

5.3.3. **A navegação é `<Link>` do TanStack com `search`**, igual à árvore. ⚠️ **Nada de
`window.location`, nada de `navigate` imperativo, e nada de `period`.**

5.3.4. **O ✓ marca a opção corrente**, na cor do módulo (`LEGAL_AZUL`), como o mockup. Fora da
árvore, **nenhuma** opção fica marcada.

5.3.5. ⚠️ **Com uma unidade só no crachá, a opção «Todas as unidades» não aparece** — ela seria a
mesma coisa que a única unidade.

5.3.6. ⚠️ **Se a consulta falhar ou ainda não respondeu, o componente devolve `null`** — o menu fica
sem a seção, em vez de mostrar uma seção vazia.

---

## 6. `AppShell.tsx` — dois pontos de montagem, movidos por mapa

6.1. **Use o mesmo padrão do `__root.tsx`** (prompt 47), que é como este projeto monta coisa por
módulo sem `if (modulo)` espalhado:

```ts
const BARRA_UNIDADE: Partial<Record<ModuleKey, ComponentType>> = { legal: LegalUnidadeNaBarra };
const MENU_UNIDADE:  Partial<Record<ModuleKey, ComponentType>> = { legal: LegalUnidadeNoMenu };
```

6.2. **Na barra:** logo **DEPOIS** do `</Link>` da marca e **ANTES** do link «Voltar ao hub»:

```tsx
{(() => { const C = BARRA_UNIDADE[activeModule.key]; return C ? <C /> : null; })()}
```

6.2.1. ⚠️ **FORA do `<Link to={homeDoModulo}>`.** Dentro dele, clicar no nome da unidade levaria para
a home — a unidade não é um atalho para a home.

6.3. **No menu:** dentro do `DropdownMenuContent`, **logo antes** do `<DropdownMenuItem>` do
«Meu perfil», o mesmo padrão com `MENU_UNIDADE`.

6.3.1. ⚠️ **Depois dos dois blocos «Trocar unidade» existentes**, que continuam onde estão e como
estão.

6.4. ⭐ **Módulo sem entrada no mapa não ganha nada e não muda em nada.** É o que garante que o
Finance e o Care saiam deste prompt idênticos.

---

## O que não pode mudar

7. 🔴 **Nenhuma linha existente do `AppShell` é editada.** Este prompt **acrescenta** dois trechos e
   os imports deles. Em especial, ficam **byte por byte** iguais:
   - os dois blocos **«Trocar unidade»** do Finance, com `period.setUnit` e o `listUnits`;
   - o `TABS` / `TABS_FULL`, o `pendentesBanco`, o `bancoAlertaDot`, o `ExplorarPainel`, o
     `OrionTrigger`, o `InstallBanner`, o diálogo «Ver como investidor»;
   - o `homeDoModulo`, o `voltar()`, o `isHome`, o `previewActive`;
   - o bloco dos itens de menu vindos da ficha (`activeModule.menu`), inclusive o agrupamento;
   - o `MENU_ICONS` e o `menuIcon`;
   - o `Sair`, com o `window.location.href = "/auth"`.
8. ⚠️ **O subtítulo continua só para admin** (`isAdmin && !previewActive`). Mudar isso faria o
   Finance e o Care passarem a mostrar subtítulo para todo mundo. **Não é deste prompt** —
   está anotado.
9. ⚠️ **A ordem da barra não muda.** O mockup mostra `← Hub │ marca │ unidade`; hoje é
   `marca … ← Voltar ao hub`. **Reordenar mexeria nos três módulos.** Fica para outra conversa.
10. **`PeriodContext`, `listUnits`, `useMyProfile` e `moduleForPath` não são tocados.**
11. **Nenhuma tela do Legal é tocada** — `/legal/contratos`, `/legal/usuarios`, a ficha, o login, o
    convite e a redefinição de senha ficam como estão. ⚠️ **A árvore continua lendo o `?unidade=`
    dela mesma;** este prompt só põe um segundo caminho até o mesmo endereço.
12. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**
    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

13. Teste você mesmo e diga o que apareceu na tela. **Não diga «deve funcionar».**

    1. `/legal/contratos` — a barra diz **`M4 Legal │ Todas as unidades`**.
    2. `/legal/contratos?unidade=rdp` — a barra diz **`M4 Legal │ Rio das Pedras`**.
    3. ⭐ `/legal/usuarios` — a barra **não** mostra unidade nenhuma. Diga o que aparece ali.
    4. `/legal/contratos?unidade=zzz` — a barra **não** mostra unidade, e a tela continua dizendo
       **«Unidade fora do seu acesso»**.
    5. O menu do avatar, dentro do Legal, tem **Unidade** (com o valor à direita), **Meu perfil**,
       **Acesso** e **Sair**. Escolher **Rio das Pedras** leva a `?unidade=rdp` e o ✓ passa para ela;
       escolher **Todas as unidades** volta para `/legal/contratos` sem parâmetro.
    6. 🔴 **Teste do contrário, e é o mais importante:** em `/finance/lancamentos` a barra e o menu
       estão **exatamente** como antes — inclusive o «Trocar unidade» com Consolidado —, e em
       `/care` também. **Diga o que você viu nos dois.**
    7. `bun run build` e `bun run test` passam — cole o resumo.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-01T19:35:50Z] USUÁRIO · main:user#00000000003246#usr:77JCC7BJ

# Prompt 57 — a janela de data das vendas está sendo ignorada, e quatro campos vêm nulos

Cole exatamente o que está entre as linhas.

---

Correção do coletor de vendas (`408acf5b` / `89a2029c`). **A primeira importação real mostrou que

o filtro de data não está sendo aplicado.** Continua tudo `GET`, só leitura.

## Escopo

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evoVendas.ts` | Só a URL da varredura: nomes dos parâmetros de data e um parâmetro novo. |

| `src/lib/integrations/evo.functions.ts` | Só `evoDumpVendas`: o mapeamento de quatro campos. Nenhuma outra função muda. |

| `src/lib/integrations/evoCatalogo.ts` | Só o `amostraQuery` de `/api/v2/sales`. Nada mais. |

| `drizzle/migrations/NNNN_venda_removida.sql` (+ snapshot e journal) | Duas colunas novas em `evo_venda_dump`. **Use o próximo índice livre e diga qual usou.** |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evoScan.ts`, `evoCheckins.ts`, `evoDumpCheckins`, `evoDumpDeposits`,

`evoDumpSales`, na tela, nem nas policies.

## O problema, medido em produção

Importação de **julho/2026 da Rio das Pedras**, rodada em 01/09 às 19h29. A tela disse:

```

38 vendas · 39 itens nesta chamada · 0 vendas no mês · 0 itens no mês · 2 páginas

```

⭐ **"38 gravadas" e "0 no mês" ao mesmo tempo.** Conferido no banco: as 38 vendas têm

`sale_date = 2026-09-01` — **hoje**. Pedimos julho e veio o dia de hoje.

**A causa, conferida na fonte** (`evo-integracao.w12app.com.br/swagger/v1/swagger.json`,

parâmetros de `GET /api/v2/sales`):

```

idBranch · idMember · dateSaleStart · dateSaleEnd · removalDateStart · removalDateEnd ·

receivablesRegistrationDateStart · receivablesRegistrationDateEnd · updatedReceivableStartDate ·

updatedReceivableEndDate · showReceivables · take · skip · onlyMembership · atLeastMonthly ·

flSwimming · showOnlyActiveMemberships · showAllowLocker · onlyTotalPass · updateDate

```

🔴 **É `dateSaleStart` / `dateSaleEnd`. Nós mandamos `saleDateStart` / `saleDateEnd` — as palavras

estão invertidas.** Nome que não existe é ignorado em silêncio, e a API devolve o padrão dela.

⚠️ **Estes nomes errados nasceram no prompt 44 e foram "conferidos" olhando se voltava dado.**

Voltou dado, então pareceu certo. **Voltar dado não é o mesmo que filtrar** — é exatamente o erro

do `startDate`/`endDate` do endpoint de check-in, repetido. Desta vez só apareceu porque o

`sale_date` foi gravado e deu para comparar com o mês pedido.

## O que fazer

### 1. Os nomes certos, e o `showReceivables`

Em `evoVendas.ts`, a URL passa a ser:

```

/api/v2/sales?dateSaleStart={inicio}&dateSaleEnd={fim}&showReceivables=true&take={take}&skip={skip}

```

**`showReceivables=true` é obrigatório:** hoje `receivable_ids` está **nulo nas 38 linhas**, porque

o array `receivables` só vem quando esse parâmetro é ligado. Sem ele não existe auditoria de

venda × recebível.

⚠️ **Se a API recusar algum desses nomes, não tente outro.** Devolva o corpo do erro como está.

### 2. Em `evoCatalogo.ts`, a amostra tem os mesmos nomes errados

| Caminho | `amostraQuery` HOJE | NOVA |

|---|---|---|

| `/api/v2/sales` | `saleDateStart={de}&saleDateEnd={ate}&take=3` | **`dateSaleStart={de}&dateSaleEnd={ate}&showReceivables=true&take=3`** |

**Não mude nenhum outro `amostraQuery`.** Os de `/api/v1/receivables`, `/api/v1/entries` e do

endpoint de check-in estão certos e conferidos.

### 3. Quatro campos do mapeamento, todos conferidos na fonte

Medido no banco, nas 38 linhas: `member_name` nulo em **38**, `receivable_ids` nulo em **38**,

`total_value` nulo em **38**.

| Coluna | Por que está nula | O que fazer |

|---|---|---|

| `member_name` | O nome não está na raiz. O objeto `member` é um `MembersApiResumidoVendaViewModel`, com `firstName` e `lastName`. | `[member.firstName, member.lastName].filter(Boolean).join(" ").trim()`, e **`null` quando os dois faltarem** — não invente a partir de `registerName`. |

| `receivable_ids` | Falta `showReceivables=true` | Resolve com o item 1. Continue lendo `idReceivable` de cada item de `receivables`. |

| `total_value` | 🔴 **O campo não existe.** O `VendasResumoApiViewModel` não tem `totalValue`, `total` nem `saleValue` na raiz. | **Calcular**: soma de `saleValue` dos itens daquela venda. Comentar na linha que é **calculado por nós, não devolvido pela API** — quem ler o dado daqui a seis meses precisa saber. Venda sem item fica `null`, não zero. |

| `id_branch` | já funciona (54 nas 38) | não mexer |

### 4. Duas colunas novas: a venda cancelada

O modelo tem **`removed`** (boolean) e **`removalDate`**, e nós não gravamos nenhum dos dois.

> 🔴 **Uma venda cancelada contada como venda boa é exatamente o erro que a auditoria existe para

> achar.** Sem esse campo, todo número de venda que a gente produzir está errado para cima.

Migration com duas colunas em `evo_venda_dump`:

```sql

alter table public.evo_venda_dump add column if not exists removed boolean;

alter table public.evo_venda_dump add column if not exists removal_date timestamptz;

```

Mapear de `removed` e `removalDate`. **Não filtre as canceladas na importação** — grave e marque.

Quem decide o que fazer com elas é a auditoria, não o coletor.

## O que não pode mudar

- **A dedupe, o `onConflict` e os índices** das duas tabelas de venda ficam iguais.

- `BUDGET_MS`, `MAX_ITEMS` e `RATE_INTERVAL_MS` **não mudam de valor**.

- `lerListaVendas` continua aceitando os quatro envelopes.

- A limpeza da janela continua com `lerTudoEvo` e `.order("id")`.

- **Nada de tela.** O bloco de resultado fica como está.

- Sem emoji.

## Como conferir

1. Importar **julho/2026 da Rio das Pedras**. ⭐ **O número de "vendas no mês" tem de deixar de

   ser 0** e passar a bater com o de "nesta chamada" (somadas as continuações).

2. A conferência que pega o defeito de hoje:

   ```sql

   select min(sale_date)::date, max(sale_date)::date, count(*) from evo_venda_dump;

   ```

   **Tem de estar inteiramente dentro de julho/2026.** Se aparecer setembro, o filtro continua

   sendo ignorado — **diga, não conserte adivinhando.**

3. `select count(*) filter (where receivable_ids is null) from evo_venda_dump;` — tem de cair

   muito abaixo de 100%. **Não precisa ser zero** (venda sem recebível existe), mas 100% nulo

   significa que o `showReceivables` não pegou.

4. `select count(*) filter (where member_name is null), count(*) filter (where total_value is null) from evo_venda_dump;`

   — os dois bem abaixo do total.

5. `select removed, count(*) from evo_venda_dump group by 1;` — a coluna existe e vem preenchida.

6. **Teste do contrário:** `evo_checkin_dump` continua com **25.809** linhas de agosto/2026 da

   Rio das Pedras, `evo_sales_dump` continua com **3.182**, e os recebíveis de agosto/2026 da Rio

   das Pedras continuam em **1.675**.

7. Na aba Rede, **nenhuma requisição que não seja GET**.

⚠️ **As 38 linhas de hoje que estão na tabela são lixo de teste** — vieram de uma janela que a API

ignorou. A reimportação de julho não as apaga, porque elas estão em setembro. **Não as apague

neste prompt**; vou tratar isso separado, dizendo antes quantas linhas e de qual tabela.

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, o número da migration que você usou, e o

`git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T19:47:07Z] USUÁRIO · main:user#00000000003251#usr:W3UNFAQ3

# Duas linhas do cabeçalho: a unidade no celular e o subtítulo para todo mundo

1. **Escopo.** Dois arquivos, **uma alteração em cada**:

   | arquivo | o que muda |

   |---|---|

   | `src/components/legal/LegalUnidade.tsx` | tirar `hidden sm:block` |

   | `src/components/app/AppShell.tsx` | uma condição do subtítulo |

   ⚠️ **Nenhuma rota, nenhum componente novo, nenhum `.functions.ts`, nenhuma migration, nenhum

   `types.ts`, nenhum pacote, nada de banco.** Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **O `AppShell.tsx` desenha a barra dos três módulos.** A mudança do item 4 **muda o Finance e

   o Care de propósito** — leia o item 4.3 antes de editar, e confirme no aceite.

---

## 3. A unidade some no celular, e é onde ela mais importa

3.1. O `<LegalUnidadeNaBarra />` foi entregue assim:

```tsx

<div className="hidden sm:block min-w-0 border-l border-border pl-3 text-[11px] text-muted-foreground truncate">

```

3.2. **`hidden sm:block` esconde a unidade abaixo de 640px.** ⚠️ **É exatamente onde ela mais faz

falta:** o Diretor que entrou no M4 Legal ontem usa o módulo pelo celular, e é no telefone — tela

pequena, sem as pistas do desktop — que saber se você está em «Todas as unidades» ou em «Rio das

Pedras» vale mais.

3.3. **Tire `hidden sm:block`.** ⚠️ **Mantenha `min-w-0`, `truncate` e o `border-l pl-3`** — são eles

que fazem o nome encolher em vez de empurrar a barra.

3.4. **Há espaço:** no celular o link «Voltar ao hub» já não aparece (`hidden md:inline-flex`), então

a linha fica `[marca] · M4 Legal · <unidade>` e o menu do usuário.

3.5. ⚠️ **Se em 360px de largura alguma coisa transbordar ou empurrar o menu do usuário para fora,

NÃO invente um jeito** — **pare e diga o que transbordou.**

---

## 4. O subtítulo do módulo só aparece para o admin

4.1. Hoje, no `AppShell`:

```tsx

{isAdmin && !previewActive && (

  <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground truncate">

    {activeModule.subtitle}

  </div>

)}

```

4.2. **Passa a ser:**

```tsx

{!previewActive && (

  <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground truncate">

    {activeModule.subtitle}

  </div>

)}

```

4.2.1. ⚠️ **`!previewActive` FICA.** No «Ver como investidor» o admin está fingindo ser outra pessoa e

o cabeçalho é reduzido de propósito. **Só o `isAdmin &&` sai.**

4.3. **O que isso muda, e é de propósito:**

   - no **M4 Legal**, quem não é admin passa a ver **«JURÍDICO»** — hoje o Diretor não vê;

   - no **M4 Finance**, gerentes, investidores e sócios passam a ver **«FINANCEIRO»**;

   - no **M4 Care**, se ele usar este cabeçalho, **«MANUTENÇÃO»**.

> **O subtítulo diz qual módulo é. Não é informação privilegiada** — esconder de quem não é admin

> nunca teve razão escrita, e deixa a barra de todo mundo menos identificável que a do dono.

4.4. ⚠️ **Não mexa em mais nada dessa condição** — o `isAdmin` continua sendo usado em vários outros

pontos do arquivo (as abas, o `bancoAlerta`, o «Ver como investidor», os itens `admin_app` do menu) e

**nenhum deles muda.**

---

## O que não pode mudar

5. 🔴 **Nenhuma outra linha do `AppShell`.** Este prompt tira **três palavras** (`isAdmin &&`) e mais

   nada. Ficam idênticos: os dois blocos «Trocar unidade» do Finance, as abas, o `pendentesBanco`, o

   `bancoAlertaDot`, o `OrionTrigger`, o `ExplorarPainel`, o `InstallBanner`, o diálogo «Ver como

   investidor», o `homeDoModulo`/`voltar()`/`isHome`, os mapas `BARRA_UNIDADE`/`MENU_UNIDADE`, o

   bloco de itens de menu da ficha, o `MENU_ICONS` e o `Sair`.

6. **Nenhuma outra linha do `LegalUnidade.tsx`.** O `<LegalUnidadeNoMenu />` não é tocado, e o

   `useUnidadeCorrente` continua igual — inclusive devolver `null` enquanto a consulta não respondeu

   e fora de `/legal/contratos`.

7. ⚠️ **A ordem da barra NÃO muda.** O `← Voltar ao hub` continua depois da marca, o wordmark

   continua onde está, e o menu do usuário continua como está. **Reordenar é outra conversa.**

8. **Nenhuma tela de nenhum módulo é tocada.**

9. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

10. Teste você mesmo e diga o que apareceu na tela.

    1. **Em 390px de largura** (celular), `/legal/contratos` mostra a unidade na barra —

       **«Todas as unidades»** — e `?unidade=rdp` mostra **«Rio das Pedras»**. Diga se alguma coisa

       transbordou ou empurrou o menu do usuário.

    2. **Em 1280px** nada mudou: a unidade continua no mesmo lugar.

    3. `/legal/usuarios` continua **sem** unidade na barra, nos dois tamanhos.

    4. ⭐ **O subtítulo agora aparece para não-admin.** Se você conseguir olhar como uma conta que

       não é admin, diga o que viu. ⚠️ **Se não conseguir, diga que não conseguiu** — não invente.

       O que dá para afirmar sem sessão é qual condição ficou no código: **cole a linha.**

    5. 🔴 **Teste do contrário:** `/finance/lancamentos` continua com a marca, o `← Voltar ao hub`, a

       fila de abas com **CONCILIAÇÃO** e o menu do usuário **iguais** — a única diferença permitida é

       o subtítulo **FINANCEIRO** aparecer para quem não é admin. **Diga o que você viu.**

    6. `bun run build` e `bun run test` passam — cole o resumo.

    7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-01T19:57:15Z] USUÁRIO · main:user#00000000003256#usr:NPX6LBQR

# Prompt 58 — a tabela de planos, com o preço promocional

Cole exatamente o que está entre as linhas.

---

Um coletor novo, no formato dos três que já entraram. **Só leitura do EVO, todos `GET`.** Não toca

no DRE, em `monthly_entries`, nos coletores de recebíveis, check-ins ou vendas.

## Escopo

| Arquivo | Limite |

|---|---|

| `drizzle/migrations/NNNN_evo_plano_dump.sql` (+ snapshot e journal) | Uma tabela nova + índices + RLS. **Próximo índice livre; diga qual usou.** |

| `src/lib/integrations/evoPlanos.ts` | **Arquivo novo.** O varredor de `/api/v3/membership`. Importa de `evoScan.ts`, **não altera nada lá**. |

| `src/lib/integrations/evo.functions.ts` | **Só acrescentar no fim**: `evoDumpPlanos` + os tipos. Nenhuma função existente muda. |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | Só: o `useServerFn`, os dois estados, o `runPlanos`, o gatilho e o bloco de resultado, e o **quinto** caso do `confirmacao`. |

⚠️ **`evoScan.ts`, `evoCheckins.ts` e `evoVendas.ts` são INTOCÁVEIS.** `BUDGET_MS`, `MAX_ITEMS` e

`RATE_INTERVAL_MS` **não mudam de valor**.

⚠️ **Toda leitura de tabela no servidor passa pelo `lerTudoEvo`** — o PostgREST corta em 1.000

linhas em silêncio. Nada de `.select()` solto.

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

## Por que, com o número medido hoje

Julho/2026 da Rio das Pedras foi importado: **1.698 vendas, 1.816 itens**. Cruzando item a item:

| | |

|---|---|

| `sale_value = item_value − discount` | **1.186** itens |

| Recorrentes em que `sale_value = value_next_month` | **597** itens |

| **Não se explicam por nenhuma das duas** | **32 itens**, R$ 1.102 de diferença |

| Vendidos ACIMA da tabela | 1 |

⭐ **Os 32 são o primeiro resultado da auditoria, e são poucos o bastante para uma pessoa olhar.**

Mas não dá para concluir nada sobre eles ainda, e a razão é esta: **o `item_value` é o preço que

está no contrato, não o preço que está na tabela.** Quem edita o preço na hora da venda faz o

`item_value` acompanhar — e a diferença some.

**Só um cadastro independente do vendedor serve de referência.** É o `/api/v3/membership`.

⭐ **E há uma pista concreta de que ele resolve boa parte dos 32.** O modelo de resposta

(`ContratosResumoApiViewModel`, conferido no swagger da fonte) tem, além de `value`:

```

typePromotionalPeriod · valuePromotionalPeriod · monthsPromotionalPeriod ·

daysPromotionalPeriod · installmentsPromotionalPeriod · minPeriodStayMembership

```

**Os planos têm preço promocional de entrada.** Se a primeira cobrança é a promocional, é isso que

explica os 32 — e sem esta tabela não há como saber.

## O que fazer

### 1. A tabela `evo_plano_dump` — catálogo VERSIONADO, não sobrescrito

🔴 **Não é um espelho do estado de hoje.** Preço de tabela muda, e uma venda de julho precisa ser

conferida contra o preço de julho. Sobrescrever apaga a única história que teríamos.

```

id                            bigint identity pk

unit_id                       text not null       -- a CHAVE que leu

id_membership                 integer not null

id_branch                     integer

nome                          text                -- nameMembership

display_name                  text

tipo                          text                -- membershipType

duracao_tipo                  text                -- durationType

duracao                       integer

valor                         numeric             -- `value`: o preço de tabela

max_parcelas                  integer             -- maxAmountInstallments

descricao                     text

tipo_periodo_promocional      text

valor_periodo_promocional     numeric

meses_periodo_promocional     integer

dias_periodo_promocional      integer

parcelas_periodo_promocional  integer

periodo_minimo                integer             -- minPeriodStayMembership

inativo                       boolean             -- `inactive`

update_date                   timestamptz

hash_versao                   text not null

raw                           jsonb

primeiro_visto_em             timestamptz not null default now()

ultimo_visto_em               timestamptz not null default now()

```

`unique (unit_id, id_membership, hash_versao)` · índices `(unit_id, id_membership)` e `(unit_id, inativo)`.

**`hash_versao`** = md5 dos campos que importam para preço:

`id_membership · valor · valor_periodo_promocional · meses_periodo_promocional ·

dias_periodo_promocional · parcelas_periodo_promocional · duracao · duracao_tipo · inativo`.

Nulo vira string vazia, separador que não aparece nos valores.

**Na importação:** upsert por `(unit_id, id_membership, hash_versao)` atualizando **só**

`ultimo_visto_em`. **`primeiro_visto_em` nunca é reescrito.**

> ⭐ **Assim, mudança de preço vira linha nova e o histórico se constrói sozinho.** Nada é apagado

> nunca — este coletor **não tem `delete`**.

⚠️ **Diga na resposta, sem enfeitar: isto não recupera o preço de julho.** A história começa hoje.

Para julho a comparação vale com a ressalva de que assume que não houve reajuste no meio.

RLS ligada, policy **`to authenticated`**, igual à do `evo_venda_dump`:

```sql

create policy "evo_plano_dump admin" on public.evo_plano_dump for all to authenticated

  using (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role))

  with check (is_approved(auth.uid()) and has_role(auth.uid(), 'admin'::app_role));

```

### 2. `evoPlanos.ts` — o varredor

Copie a forma do `evoVendas.ts`. URL:

```

/api/v3/membership?take={take}&skip={skip}

```

🔴 **NÃO mande `active` nem `inactive`.** Plano aposentado tem de vir junto — uma venda de julho

pode apontar para um plano desativado em agosto, e filtrar aqui apagaria justamente o caso

interessante. **A coluna `inativo` guarda o estado; o filtro é de quem consulta, não do coletor.**

**Não há janela de data** — é catálogo. Os parâmetros que existem são `idMembership`, `name`,

`idBranch`, `take`, `skip`, `active`, `updateDate` e uma família de `show*`. **Não invente outros:**

se precisar de algo que não está nessa lista, **pare e diga.**

Envelope: aceite **array cru**, `list`, `data` e `items`; se nenhum casar, **devolva o corpo cru**

no `error`. Nunca zero em silêncio. Devolva `totalApi` se vier um `total` numérico.

### 3. `evoDumpPlanos`

`{ unitId, startSkip? }` — **sem `year`/`month`**, porque não há janela. `assertAdmin`, credencial

pelo `evo_secret_key` do Vault. Upsert em blocos de 500.

Devolver: `count` (linhas gravadas), `versoesNovas` (quantas eram inéditas), `duplicatasNoLote`

(colapsar por `hash_versao` em memória antes do upsert — o mesmo cuidado do coletor de check-ins,

que quebrou por não ter isso), `planosNoBanco` (distintos por `id_membership`, contados com

`count: "exact", head: true`; `null` se falhar), `inativos`, `pagesFetched`, `requests`, `partial`,

`nextSkip`, e o histograma de `id_branch`.

### 4. Na tela

No `Passo` 3, um quinto link: **"importar a tabela de planos (preço de tabela e promocional)"**.

O rótulo do diálogo tem de deixar claro que **nada é apagado** — este é o único coletor que só

acrescenta.

⚠️ **O `confirmacao` tem quatro casos hoje.** Acrescente o quinto e **confira as quatro derivações

do diálogo** — título, corpo, despacho e rótulo do botão. Um caso novo que caia no `else` mostra

texto errado.

## O que não pode mudar

- Nenhum outro coletor, nenhuma outra tabela, nenhuma policy existente.

- **Nenhum método que não seja `GET`.**

- Nada entra em `monthly_entries` nem no DRE.

- Sem emoji.

## Como conferir

1. Importar os planos da **Rio das Pedras**. `planosNoBanco` tem de ser maior que zero e bater com

   `select count(distinct id_membership) from evo_plano_dump where unit_id='rdp';`

2. ⭐ **A pergunta que motivou o prompt:**

   ```sql

   select count(*) filter (where valor_periodo_promocional is not null) com_promo,

          count(*) from evo_plano_dump where unit_id='rdp';

   ```

   Diga os dois números. **Não conclua nada a partir deles** — a comparação com as vendas é minha.

3. Importar **de novo, na sequência**. `versoesNovas` tem de ser **0** e o total de linhas não pode

   mudar — é o que prova que o versionamento não duplica.

4. `select count(*), count(distinct (unit_id,id_membership,hash_versao)) from evo_plano_dump;`

   — iguais.

5. Planos inativos vieram: `select inativo, count(*) from evo_plano_dump group by 1;` — se vier

   **só `false`**, diga; pode ser que a API filtre por padrão, e aí é achado, não conserto.

6. **Teste do contrário:** `evo_venda_dump` continua com as vendas de julho, `evo_checkin_dump`

   com **25.809** de agosto/2026 da RDP, `evo_sales_dump` com **3.182**, e os recebíveis de

   agosto/2026 da RDP em **1.675**.

7. Na aba Rede, **nenhuma requisição que não seja GET**.

## Ao final

Uma linha por arquivo, o número da migration usada, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T20:30:28Z] USUÁRIO · main:user#00000000003261#usr:NBZWWRWM

# A árvore do M4 Legal ganha a linha do M4 Care, e o nível 3 vira lista

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |
   |---|---|
   | `src/routes/_authenticated/legal/contratos.tsx` | a forma da linha nos três níveis, e o nível 3 deixa de ser tabela |
   | `src/lib/legal/contratos.functions.ts` | `listContratos` passa a devolver o **valor mensal** e as **datas dos documentos** |

   ⚠️ **Nenhuma rota nova, nenhum componente novo fora deste arquivo, nenhuma migration, nenhum
   `types.ts`, nenhum pacote, nada de banco, e o `AppShell` NÃO é tocado.** Se algo além disso
   parecer necessário, **pare e diga**.

2. 🔴 **O `<DocumentosDaCadeia />` não muda uma linha.** Ele já faz exatamente o que o nível 3 vai
   precisar; **muda a casca em volta dele, não ele.**

---

## 3. Por que: a identidade estrutural do Care nunca foi copiada

3.1. O pedido de 31/08 foi **manter a identidade estrutural do desenho em que nos baseamos no M4
Care**. A árvore foi construída com linhas de texto puro. Comparado agora, tela contra tela:

| | `CareUnitSelector` (o modelo) | a árvore do M4 Legal hoje |
|---|---|---|
| quadrado com ícone | **46×46, `rounded-xl`, ícone de 26 px** | **não existe** |
| nome | 15 px, medium | herda `text-sm` |
| legenda | **12 px, embaixo do nome**, à esquerda | **na mesma linha, encostada à direita** |
| seta | `ChevronRight` 18 px | 16 px |
| espaçamento | `px-5 py-4`, `gap-4` | `px-4 py-3`, `gap-3` |

3.2. ⭐ **É a legenda encostada à direita que estraga.** Numa janela de 1519 px o olho atravessa mais
de mil pixels entre «Rio das Pedras» e «RDP · 2 contratos». Com a legenda **embaixo do nome**, a
sobra vai para depois do conteúdo, antes da seta — e a largura para de incomodar.

3.3. ⚠️ **A largura da coluna NÃO muda.** O Care é um app de celular, com cabeçalho próprio e
`max-w-[640px]`. O M4 Legal mora no mesmo `AppShell` do M4 Finance, cujas telas são de largura
cheia. **O que se copia do Care é a LINHA, não a largura.** Não acrescente `max-w` nenhum.

---

## 4. A linha — uma casca só, usada nos três níveis

4.1. **Faça um componente só neste arquivo** e use nos três níveis. A casca:

```tsx
<span className="inline-flex shrink-0 items-center justify-center rounded-xl border"
      style={{ width: 46, height: 46, background: LEGAL_QUADRADO_BG, borderColor: LEGAL_QUADRADO_BORDA }}>
  <Icone size={26} strokeWidth={LEGAL_TRACO} style={{ color: LEGAL_AZUL }} />
</span>
<span className="min-w-0 flex-1">
  <span className="flex flex-wrap items-center gap-2">
    <span className="truncate text-[15px] font-medium text-foreground">{nome}</span>
    {/* selos */}
  </span>
  <span className="mt-1 block truncate font-mono text-[12px] tabular-nums text-muted-foreground">
    {legenda}
  </span>
</span>
<ChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
```

Envolvido por `flex items-center gap-4 px-5 py-4`, com a divisória entre linhas que já existe
(`border-b border-border/30 last:border-b-0`).

4.2. **As três cores saem de `@/lib/legal/marca`** — `LEGAL_AZUL`, `LEGAL_QUADRADO_BG`,
`LEGAL_QUADRADO_BORDA` e `LEGAL_TRACO` (1.9). ⚠️ **Nenhuma cor escrita à mão, e nada de `#f0a830`:
âmbar é o acento do M4 Care.** O `LEGAL_TRACO` é o traço do módulo — **não use o 1.7 do Care.**

4.3. **Os ícones vêm do `lucide-react`**, que este arquivo já usa. ⚠️ **Nada de `@tabler/icons-react`**
— aquilo é do Care.

| nível | ícone |
|---|---|
| 1 · unidade | `Building2` |
| 2 · categoria | `Folder` |
| 3 · contrato | `FileText` |

4.4. **Linha sem destino continua aparecendo e continua morta** — unidade sem contrato, categoria
vazia. Ela mantém o quadrado e o ícone, fica em `text-muted-foreground`, **não é clicável**, e no
lugar da seta vai um vão de 18 px, como o código já faz hoje. ⭐ **Sumir faria parecer que ela não
existe.**

4.5. ⚠️ **A `EtiquetaPendencia` não muda** — nem o texto, nem a cor neutra, nem o «não sei». Ela
passa a ficar ao lado do nome, dentro do bloco de selos.

---

## 5. Nível 1 — o consolidado

5.1. **Acrescente o rótulo `Unidades`** logo acima da lista, em
`text-[11px] uppercase tracking-wider text-muted-foreground` — a mesma classe que a `FaixaResumo`
já usa nos rótulos dela.

5.2. **O subtítulo ganha o fecho do mockup.** Com mais de uma unidade, hoje é
`Aricanduva · Rio das Pedras · Taipas`; passa a ser
**`Aricanduva · Rio das Pedras · Taipas — as unidades do seu acesso`**.
⚠️ **Com uma unidade só, a frase de hoje fica intacta** (`Você tem acesso a uma unidade: X`).

5.3. **A legenda de cada unidade:**

| caso | legenda |
|---|---|
| com contrato e com valor | `RDP · 2 contratos · R$ 50.000,00/mês` |
| com contrato, valor desconhecido | `RDP · 2 contratos` — **sem valor nenhum** |
| sem contrato | `ARI · sem contrato guardado` |

5.4. 🔴 **Nunca escreva `R$ 0,00` no lugar de um valor que você não sabe.** É a mesma regra do L56.

---

## 6. Nível 2 — as categorias

6.1. **Acrescente o rótulo `Categorias de contrato`**, igual ao 5.1.

6.2. **A legenda:** `2 contratos · R$ 50.000,00/mês`, ou `nenhum contrato guardado`. Mesma regra do
5.3 e do 5.4.

6.3. ⚠️ **As duas categorias continuam aparecendo, mesmo vazias**, com o comentário que já está lá.
A Franquia vazia é de propósito.

---

## 7. Nível 3 — a tabela vira lista que abre

7.1. **A tabela de oito colunas sai. Entra a mesma linha do 4.1**, com `FileText`, e clicar **abre
os documentos embaixo** — o `<DocumentosDaCadeia contratoId={r.id} />` que já existe, sem nenhuma
alteração.

7.2. 🔴 **A interação é a mesma de hoje, byte por byte:**
   - a linha inteira **abre e fecha** a cadeia (é o `onClick` que hoje está no `<tr>`);
   - **o nome continua sendo o `<Link>` para `/legal/contratos/$contratoId`**, com
     `onClick={(e) => e.stopPropagation()}` e em `LEGAL_AZUL`, exatamente como hoje;
   - a seta é `ChevronDown` quando aberta e `ChevronRight` quando fechada, como hoje.

7.3. ⚠️ **Como a linha deixa de ser `<tr>`, ela precisa de teclado:** `role="button"`,
`tabIndex={0}` e `onKeyDown` para **Enter** e **Espaço**, com `preventDefault` no Espaço.
**Não use `<button>`** — um `<a>` dentro de `<button>` é HTML inválido, e o nome é um link.

7.4. **A legenda do contrato**, na ordem:

```
Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês
```

7.4.1. **Os documentos vêm com a data do papel** (`legal_documentos.data_documento`, que o leitor
extraiu com citação). **A ordem é a da cadeia, que já está definida no projeto:** `papel` — contrato
primeiro —, depois `data_documento` crescente, e `ordem` só como desempate.

7.4.2. ⚠️ **Documento sem `data_documento` entra só com o papel, sem data e sem traço** — `Aditivo`,
e mais nada. 🔴 **Nunca invente data, nunca use `created_at` no lugar dela.**

7.4.3. **No máximo três documentos na legenda**; do quarto em diante, `+2 documentos` no fim.

7.4.4. **O valor**, quando conhecido. Quando não:
   - o contrato **tem** cadastro ligado (`extraId` preenchido) mas o valor não veio → `valor não sei`;
   - o contrato **não tem** cadastro (`extraId` nulo) → `sem cadastro ligado`.

   ⭐ **São duas coisas diferentes e a tela não pode confundi-las.**

7.5. **Os selos ao lado do nome**, nesta ordem: a pendência (`EtiquetaPendencia`, sem mudança), o
**status** e a **situação**.

7.5.1. **As cores do status são as de hoje, sem invenção:** `lido` em `LEGAL_AZUL`, `erro` em
`text-warning`, os outros neutros. O texto sai do `STATUS_LABEL` que já existe.

7.5.2. **A situação também é a de hoje:** `devolvido` / `não sei` / `sem contrato principal`, em
`text-warning`; quando não há nenhuma, **nada aparece** — hoje a coluna mostra «—», e sem coluna o
traço não faz sentido.

7.6. ⚠️ **Duas coisas saem da tela de propósito, e isto é decisão registrada:** a coluna
**«Cadastro»** (`extraLabel`) e a coluna **«Enviado»** (`createdAt`). As duas continuam na ficha do
contrato. **Não invente um lugar para elas na legenda** — foi medido que a legenda não comporta.

7.7. **O vazio continua existindo:** sem contrato na categoria, a lista mostra
`Nenhum contrato enviado.` no mesmo lugar em que a tabela mostrava.

7.8. ⚠️ **A `FaixaResumo` do nível 3 FICA.** O mockup não a desenhava; a produção sim, e tirá-la não
é deste prompt.

---

## 8. `contratos.functions.ts` — o valor e as datas

8.1. **`LinhaContrato` ganha dois campos:**

```ts
/** Valor mensal do cadastro ligado, em reais. `null` quando não há cadastro
 *  (`extraId` nulo) OU quando a leitura de `extras` falhou. A tela separa os
 *  dois casos olhando o `extraId`. */
valorMensal: number | null;
/** Os documentos da cadeia com a data do próprio papel, para a legenda.
 *  `dataDocumento` é `null` quando o leitor não achou o fecho. */
documentosDetalhe: Array<{ papel: string; dataDocumento: string | null; ordem: number }>;
```

8.2. **O `select` de `extras` que já existe passa a trazer o valor:**

```ts
const { data: extras, error: extrasError } = await context.supabase
  .from("extras")
  .select("id, label, monthly_value")     // ← monthly_value é novo
  .in("id", extraIds);
```

8.2.1. 🔴 **Hoje o erro dessa consulta não é lido** — `const { data: extras } = await …`. Isso já faz
o «Cadastro» dizer «—» quando a verdade é «não consegui saber». **Capture o erro** e, quando ele
existir, devolva `valorMensal: null` **e** `extraLabel: null` para todas as linhas.

8.2.2. ⚠️ **E aqui está o motivo de isso importar:** a policy `extras_read` exige papel do **M4
Finance** (`admin`, `manager`, `viewer` ou `socio_investidor`) mais `can_access_unit`. **Um usuário
só do M4 Legal não lê `extras` nenhum.** Hoje ninguém está nesse caso — o Diretor também é
`socio_investidor` no Finance —, mas o primeiro advogado que entrar sem papel do Finance vai cair
nele. **A tela tem de dizer «não sei», nunca «não tem».**

8.3. **O `select` de `legal_documentos` que já existe ganha `data_documento`** — a mesma consulta,
mais uma coluna. ⚠️ **Não crie consulta nova, e não consulte por contrato.**

8.4. ⚠️ **`monthly_value` vem do Postgres como `numeric`.** Converta com `Number(...)` e trate
`null`, exatamente como `listEstadoPorExtra` já faz (`x.monthly_value == null ? null : Number(...)`).

8.5. **Na tela, some com a mesma regra da pendência:**

```ts
/** Soma dos valores do grupo. Se QUALQUER linha vier com `null`, o grupo
 *  inteiro é `null` — meia soma é soma errada, igual ao `somaPendencias`. */
function somaValores(linhas: LinhaContrato[]): number | null {
  let total = 0;
  for (const l of linhas) {
    if (l.valorMensal === null) return null;
    total += l.valorMensal;
  }
  return total;
}
```

8.6. **O dinheiro é formatado por `moeda()` de `@/lib/legal/comparacao`**, que já existe. ⚠️ **Não
crie formatador novo e não importe nada de `@/lib/finance/*`.**

---

## O que não pode mudar

9. 🔴 **`<DocumentosDaCadeia />` inteiro** — a consulta, o remover, o reenviar, o devolver com
   motivo, o `abrirDocumento` com a aba nascida no clique, os rótulos e as cores. **Nem uma linha.**
10. 🔴 **Os três estados do nível 1** (carregando ≠ falhou ≠ vazio) do L56, com a faixa **não
    desenhada** enquanto qualquer uma das duas consultas não respondeu, e o botão «Recarregar».
    **Nada de `?? []` para transformar «não sei» em «vazio».**
11. **O `validateSearch` e a segunda tranca do `ehPerfil` no componente** ficam iguais, e
    `?categoria=xpto` continua caindo no nível 2.
12. **«Unidade fora do seu acesso»** continua igual, e as unidades continuam vindo de
    `minhasUnidadesLegal()`. 🔴 **NUNCA `listUnits` do Finance.**
13. **`EtiquetaPendencia`, `somaPendencias`, `somaConferiveis`, `FaixaResumo`, `Cabecalho` e
    `BotaoVoltar`** continuam existindo e fazendo o que fazem. A `FaixaResumo` continua com
    `unidades` só no nível 1.
14. **O `AppShell`, o `LegalUnidade.tsx`, a ficha do contrato e todas as telas do Finance e do Care
    não são tocados.**
15. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**
    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas. Nenhuma coluna nova —
    `posicao` e `tipo` são outro prompt.

---

## Aceite

16. Teste você mesmo e diga o que apareceu na tela. **Não diga «deve funcionar».**

    1. `/legal/contratos` — três linhas com quadrado, ícone de prédio, nome em cima e legenda
       embaixo. **Cole as três legendas.** Espero
       `RDP · 2 contratos · R$ 50.000,00/mês`, e `ARI`/`TAI · sem contrato guardado`.
       O rótulo **Unidades** aparece, e o subtítulo termina em **«— as unidades do seu acesso»**.
    2. `?unidade=rdp` — **Locação** com `2 contratos · R$ 50.000,00/mês` e **Franquia** com
       `nenhum contrato guardado`, morta e sem seta. O rótulo **Categorias de contrato** aparece.
    3. ⭐ `?unidade=rdp&categoria=locacao` — **não há mais tabela.** Duas linhas com ícone de papel.
       **Cole as duas legendas.** Espero
       `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês` na ACADEMIA e
       `Contrato 13/02/2026 · 8 páginas · R$ 12.000,00/mês` no ESTACIONAMENTO.
    4. 🔴 **Clicar na linha abre os documentos**, com Ver, Baixar, Reenviar, Devolver e Remover
       funcionando como antes. **Clicar no NOME leva à ficha e NÃO abre a linha.** Diga o que
       aconteceu nos dois cliques.
    5. **Tab e Enter** abrem e fecham a linha. Diga se funcionou.
    6. Os selos: **11 por conferir** e **2 por conferir**, neutros, e **conferido** nos dois.
       ⚠️ **Nenhum âmbar em lugar nenhum.** Diga se viu algum.
    7. 🔴 **Teste do contrário:** `/finance/lancamentos` e a ficha
       `/legal/contratos/<id>` continuam **exatamente** como estavam. **Diga o que você viu.**
    8. `bun run build` e `bun run test` passam — cole o resumo.
    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-01T20:40:31Z] USUÁRIO · main:user#00000000003266#usr:X63HL3EX

# O que faltou do L61: os dois rótulos, o fecho do subtítulo e a linha morta

1. **Escopo.** **Um arquivo só**, `src/routes/_authenticated/legal/contratos.tsx`, e **quatro

   mudanças pequenas**. ⚠️ **Nenhum arquivo novo, nenhum `.functions.ts`, nenhuma migration, nenhum

   `types.ts`, nenhum pacote, nada de banco.**

2. **O L61 ficou certo no que é grande** — a linha do M4 Care nos três níveis, o nível 3 virando

   lista que abre, o valor mensal, as datas dos documentos. **Conferi na pré-visualização**, e as

   legendas saíram exatamente como pedido:

   `RDP · 2 contratos · R$ 50.000,00/mês`, `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas ·

   R$ 38.000,00/mês`, e o clique na linha abre os documentos enquanto o clique no nome vai para a

   ficha. **Nada disso muda aqui.**

---

## 3. Os dois rótulos de seção que não entraram

3.1. O componente `RotuloLista` **foi criado e está certo**. Ele só não foi usado onde devia.

3.2. **Acrescente `<RotuloLista>Unidades</RotuloLista>`** no **nível 1**, entre a `<FaixaResumo />` e

o `<div className="rounded-xl border border-border bg-card overflow-hidden">` da lista.

3.3. **Acrescente `<RotuloLista>Categorias de contrato</RotuloLista>`** no **nível 2**, no mesmo

lugar relativo.

3.4. 🔴 **E remova o `<RotuloLista>Contratos</RotuloLista>` do nível 3.** Ele não estava no pedido e

**duplica a palavra**: a `FaixaResumo` logo acima já tem a caixa **CONTRATOS 2**, e o rótulo repete

«CONTRATOS» na linha seguinte. ⭐ **No mockup aprovado o nível 3 não tem rótulo** — os rótulos

existem para nomear *o que a lista contém* quando isso não está no título, e no nível 3 o título já

é «Locação». **Mantenha o componente `RotuloLista`**, que os itens 3.2 e 3.3 usam.

---

## 4. O fecho do subtítulo do consolidado

4.1. Hoje, no nível 1:

```tsx

abaixo={

  unidades.length === 1

    ? `Você tem acesso a uma unidade: ${unidades[0]!.name}`

    : nomes

}

```

4.2. **Passa a ser:**

```tsx

abaixo={

  unidades.length === 1

    ? `Você tem acesso a uma unidade: ${unidades[0]!.name}`

    : `${nomes} — as unidades do seu acesso`

}

```

4.3. ⚠️ **O ramo de uma unidade só não muda** — ele já diz a mesma coisa com outras palavras.

---

## 5. A linha morta não parece morta

5.1. **O que está errado na tela:** em `Aricanduva`, `Taipas` e `Franquia` — as linhas sem contrato

— **o ícone sai no azul cheio do módulo**, igual ao das linhas vivas. O `text-muted-foreground` da

linha não alcança o ícone, porque a cor dele é `style={{ color: LEGAL_AZUL }}`, inline.

5.2. ⭐ **No mockup aprovado a linha morta inteira tem `opacity: .45`** — quadrado, ícone, nome e

legenda juntos. É isso que faz «não há nada aqui» ser lido de longe.

5.3. **A correção é uma classe**, no ramo `if (!para)` do `LinhaLista`:

```tsx

if (!para) return <div className={`${CLASSE_LINHA} text-muted-foreground opacity-45`}>{conteudo}</div>;

```

5.4. ⚠️ **Só o ramo sem destino.** A linha clicável não ganha opacidade nenhuma, e o nível 3 não é

tocado — lá não existe linha morta.

5.5. ⚠️ **Nada de cor nova, nada de âmbar, e o `LEGAL_AZUL` do ícone continua o mesmo** — quem

apaga é a opacidade da linha, não uma segunda cor.

---

## 6. Uma coisa que você fez diferente do pedido e **fica como está**

6.1. O item 5.3 do L61 dizia que, com a soma desconhecida, a legenda da unidade ficaria **sem valor

nenhum**. Você escreveu **`valor não sei`**.

6.2. ⭐ **Você tem razão e eu estava errado.** Omitir aproxima de «não há»; «não sei» diz a verdade.

É a mesma regra da `EtiquetaPendencia`. **Não desfaça.**

---

## O que não pode mudar

7. 🔴 **Nada do nível 3 além da remoção do rótulo do item 3.4.** A lista, o `CorpoLinha`, o

   `role="button"` com Enter e Espaço, o `<Link>` do nome com `stopPropagation`, os selos de status

   e situação, o `<DocumentosDaCadeia />` e o `ChevronDown`/`ChevronRight` ficam **idênticos**.

8. 🔴 **`legendaDoContrato`, `dataDoPapel`, `somaValores`, `CorpoLinha`, `CLASSE_LINHA` e

   `LinhaLista`** não mudam, fora a classe do item 5.3.

9. **Os três estados do nível 1** (carregando ≠ falhou ≠ vazio) ficam iguais, e a `FaixaResumo`

   continua não sendo desenhada enquanto qualquer uma das duas consultas não respondeu.

10. **`contratos.functions.ts` não é tocado neste prompt.**

11. **O `AppShell`, o `LegalUnidade.tsx`, a ficha do contrato, o M4 Finance e o M4 Care não são

    tocados.**

12. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

13. Diga o que apareceu na tela.

    1. `/legal/contratos` — o rótulo **UNIDADES** aparece acima da lista, e o subtítulo termina em

       **«— as unidades do seu acesso»**. **Cole o subtítulo inteiro.**

    2. **Aricanduva e Taipas ficam visivelmente apagadas**, ícone incluído, e continuam **não

       clicáveis**. Rio das Pedras continua no brilho cheio.

    3. `?unidade=rdp` — o rótulo **CATEGORIAS DE CONTRATO** aparece, e **Franquia** fica apagada do

       mesmo jeito.

    4. `?unidade=rdp&categoria=locacao` — **não há mais o rótulo CONTRATOS** logo abaixo da faixa, e

       o resto da tela está **exatamente** como antes: as duas linhas, as legendas com data e valor,

       o clique que abre e o nome que leva à ficha. **Diga o que você viu ao clicar nos dois

       lugares.**

    5. `bun run build` e `bun run test` passam — cole o resumo.

    6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **um**.

---

## [2026-09-01T20:58:46Z] USUÁRIO · main:user#00000000003271#usr:42YFF4TB

# A legenda da árvore não pode sumir no celular

1. **Escopo.** **Um arquivo, uma classe:** `src/routes/_authenticated/legal/contratos.tsx`,

   dentro do componente `CorpoLinha`.

   ⚠️ **Nada mais. Nenhum `.functions.ts`, nenhuma migration, nenhum `types.ts`, nenhum pacote,

   nada de banco, nenhum componente novo.** Se algo além disso parecer necessário, **pare e diga**.

---

## 2. O que foi medido

2.1. A legenda de hoje é `truncate` — uma linha só, com reticências. **Em 390 px de largura ela tem

212 px de espaço**, e:

| linha | a legenda precisa de | cabe |

|---|---|---|

| `Contrato 13/02/2026 · 8 páginas · R$ 12.000,00/mês` | **390 px** | 212 |

| `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês` | **562 px** | 212 |

| `RDP · 2 contratos · R$ 50.000,00/mês` | acima de 212 | 212 |

2.2. 🔴 **O valor está no fim da legenda, então é a primeira coisa a sumir.** No celular o dinheiro

— que foi o objeto dos dois últimos prompts — **nunca aparece**, e o corte cai no meio do número.

2.3. ⚠️ **Nada quebra:** as linhas não rolam de lado (`scrollWidth === clientWidth`). O problema é

só informação escondida.

---

## 3. A mudança

3.1. Hoje, na legenda do `CorpoLinha`:

```tsx

<span className="mt-1 block truncate font-mono text-[12px] tabular-nums text-muted-foreground">

```

3.2. **Passa a ser:**

```tsx

<span className="mt-1 block whitespace-normal font-mono text-[12px] tabular-nums text-muted-foreground sm:truncate">

```

3.3. **O que isso faz:** abaixo de 640 px a legenda **quebra em duas ou três linhas** e nada some;

de 640 px para cima ela volta a ser exatamente o que é hoje, uma linha com reticências.

3.4. ⚠️ **A ordem da legenda NÃO muda.** Pôr o valor na frente resolveria o corte, mas quebraria a

leitura cronológica da cadeia (contrato → aditivo) que o mockup aprovou. **Quem cede é o `truncate`,

não a ordem.**

3.5. ⚠️ **O nome continua `truncate`.** Nome de unidade e identificador de contrato são curtos, e

deixá-los quebrar empurraria o selo para longe do nome.

---

## O que não pode mudar

4. 🔴 **Nenhuma outra classe do `CorpoLinha`** — o quadrado de 46 px, o `LEGAL_TRACO`, o

   `text-[15px] font-medium` do nome, o `gap-2` dos selos, o `min-w-0 flex-1` e a seta ficam

   idênticos.

5. **`CLASSE_LINHA`, `LinhaLista`, `legendaDoContrato`, `dataDoPapel`, `somaValores` e

   `RotuloLista`** não mudam.

6. **Os três níveis continuam usando o mesmo `CorpoLinha`** — a correção vale para os três de uma

   vez, e é por isso que ela é uma classe só.

7. **`contratos.functions.ts` não é tocado.**

8. **O `AppShell`, o `LegalUnidade.tsx`, a ficha, o M4 Finance e o M4 Care não são tocados.**

9. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

   `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

10. Diga o que apareceu na tela.

    1. **Numa janela estreita** (celular, ou o navegador em ~390 px), `/legal/contratos` mostra a

       legenda **inteira**, quebrada em mais de uma linha, com o **R$ visível**. Cole a legenda da

       linha «Rio das Pedras» como ela aparece.

    2. `?unidade=rdp&categoria=locacao` no mesmo tamanho — as duas legendas aparecem inteiras,

       inclusive `R$ 38.000,00/mês`. **Diga se algum valor ficou cortado.**

    3. **Em 1280 px nada mudou:** uma linha só, com reticências quando não couber. Confira as três

       telas e diga.

    4. ⚠️ **Se alguma linha passar a rolar de lado ou empurrar a seta para fora, NÃO invente um

       jeito — pare e diga o que transbordou.**

    5. `bun run build` e `bun run test` passam — cole o resumo.

    6. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **um**.

---

## [2026-09-01T21:03:20Z] USUÁRIO · main:user#00000000003275#usr:FRQDHKZP

# Posição e tipo do contrato: as colunas, o preenchimento das duas cadeias e o selo

1. **Escopo.** Quatro arquivos e uma migration:

   | arquivo | o que é |
   |---|---|
   | `drizzle/migrations/00NN_legal_posicao_e_tipo.sql` | **nova** — três colunas, três checks, um índice único e o preenchimento |
   | `src/lib/legal/upload.ts` | o vocabulário de posição e de tipo, ao lado de `PERFIS` |
   | `src/lib/legal/contratos.functions.ts` | `listContratos` devolve `posicao`, `tipo` e `descricao` |
   | `src/routes/_authenticated/legal/contratos.tsx` | **o selo de posição** na linha do nível 3 |

   ✅ **`src/integrations/supabase/types.ts` VAI mudar, e deve** — o esquema mudou. **Regenere.**

2. 🔴 **NENHUMA TELA CRIA POSIÇÃO NESTE PROMPT.** O `ImportarContratoPanel` **não é tocado**. As duas
   cadeias que existem são preenchidas pela migration; cadeia nova nasce com `posicao` nula e
   **sem selo**. A escolha na hora de enviar é outro prompt. **Se você achar que precisa de tela,
   pare e diga.**

3. ⚠️ **A numeração da migration é disputada.** Outra conversa está criando migrations neste mesmo
   projeto — a última é a **`0014_evo_plano_dump`**. **Confira o `meta/_journal.json` na hora e use o
   próximo número livre**, e **diga qual número você usou.**

---

## 4. Por que: a decisão de 31/08, com as palavras dele

4.1. A terceira decisão de 31/08, literal:

> *«teremos a locação primária, que sempre será para a academia **caso o imóvel não seja próprio**.
> Então teremos **primário** (academia (padrão) / estacionamento / outro (descreva)) e **secundário**
> (estacionamento (padrão) / outro). E ter uma opção para um **campo extra** de locação também por
> descrição, onde também é possível anexar os contratos.»*

4.2. ⭐ **Posição ≠ tipo, e esta é a armadilha do prompt.** Ele disse que o **primário pode ser o
estacionamento** — é o que acontece quando o prédio da academia é próprio e só o estacionamento é
alugado. Então **«qual a posição na hierarquia» e «o que é o imóvel» são DUAS colunas**, nunca uma.

4.3. **São contratos separados, um por posição.** O esquema continua **um-para-um**: cada posição
tem a sua própria cadeia, os seus documentos e o seu cadastro no Finance. 🔴 **Nada da conciliação
muda, e o `legal_contratos_extra_vivo_uq` continua de pé.**

---

## 5. A migration

5.1. **As três colunas, todas nulas permitidas:**

```sql
alter table public.legal_contratos
  add column if not exists posicao   text,
  add column if not exists tipo      text,
  add column if not exists descricao text;
```

5.1.1. ⚠️ **Nulo é resposta legítima:** uma cadeia pode existir antes de alguém classificá-la.
**Não ponha `not null`, não ponha `default`.**

5.2. **Os três checks:**

```sql
alter table public.legal_contratos add constraint legal_contratos_posicao_ck
  check (posicao is null or posicao in ('primario','secundario','extra'));

alter table public.legal_contratos add constraint legal_contratos_tipo_ck
  check (tipo is null or tipo in ('academia','estacionamento','outro'));

-- «outro» sem descrição é uma linha que ninguém consegue ler depois
alter table public.legal_contratos add constraint legal_contratos_descricao_ck
  check (tipo is distinct from 'outro' or length(btrim(coalesce(descricao,''))) >= 3);
```

5.3. **O índice único — um primário e um secundário VIVOS por unidade e categoria:**

```sql
create unique index if not exists legal_contratos_posicao_uq
  on public.legal_contratos (unit_id, perfil, posicao)
  where posicao in ('primario','secundario') and status <> 'arquivado';
```

5.3.1. ⭐ **`extra` fica de fora do índice de propósito.** Ele disse «um campo extra», no singular,
mas «outro (descreva)» é a categoria que sempre multiplica — depósito, sala, antena, um segundo
estacionamento. **Um é caso particular de N**, e travar em um só é uma linha a mais no dia em que
ele pedir.

5.3.2. ⚠️ **`status <> 'arquivado'` é o que permite arquivar um primário e cadastrar outro.**

5.4. **O preenchimento das duas cadeias que existem:**

```sql
-- Regra do plano de 31/08: «a locação primária sempre será para a academia
-- caso o imóvel não seja próprio». MEDIDO: o prédio da academia da Rio das
-- Pedras É alugado — existe `extras` com kind='locacao', label='ACADEMIA',
-- monthly_value=38000. Logo o primário é a academia.
update public.legal_contratos set posicao = 'primario',   tipo = 'academia'
 where id = '72e1ec95-e9b4-4526-bdf6-11f694ee8b66';   -- ACADEMIA, rdp

update public.legal_contratos set posicao = 'secundario', tipo = 'estacionamento'
 where id = 'b7fe52fd-6aee-4278-a794-fd4aeadeb98b';   -- ESTACIONAMENTO, rdp
```

5.4.1. ⚠️ **Cada `update` tem de afetar exatamente 1 linha.** Se afetar 0, **pare e diga** — não
tente adivinhar a linha por título.

5.5. ⚠️ **Migration do Drizzle são TRÊS arquivos:** o `.sql`, o `meta/00NN_snapshot.json` e a entrada
nova no `meta/_journal.json`. ⚠️ **Os snapshots deste projeto são legitimamente vazios
(`"tables": {}`)** — confira o `0007_snapshot.json` antes de "consertar" algo que não está quebrado.

---

## 6. `upload.ts` — o vocabulário, ao lado do `PERFIS`

6.1. **No mesmo lugar em que `PERFIS`/`PERFIL_LABEL`/`ehPerfil` moram**, e no mesmo formato:

```ts
/** A posição do contrato dentro da unidade e da categoria. */
export const POSICOES = ["primario", "secundario", "extra"] as const;
export type PosicaoContrato = (typeof POSICOES)[number];
export const POSICAO_LABEL: Record<PosicaoContrato, string> = {
  primario: "Primário", secundario: "Secundário", extra: "Extra",
};
export function ehPosicao(v: unknown): v is PosicaoContrato {
  return typeof v === "string" && (POSICOES as readonly string[]).includes(v);
}

/** O que é o imóvel — independente da posição. Um primário pode ser estacionamento. */
export const TIPOS_IMOVEL = ["academia", "estacionamento", "outro"] as const;
export type TipoImovel = (typeof TIPOS_IMOVEL)[number];
export const TIPO_IMOVEL_LABEL: Record<TipoImovel, string> = {
  academia: "Academia", estacionamento: "Estacionamento", outro: "Outro",
};
export function ehTipoImovel(v: unknown): v is TipoImovel {
  return typeof v === "string" && (TIPOS_IMOVEL as readonly string[]).includes(v);
}
```

6.2. 🔴 **NÃO chame de `TIPOS`.** Já existe `TIPOS_ACEITOS` neste arquivo, que é a lista de MIME de
upload — duas coisas com nome parecido no mesmo arquivo é confusão garantida.

---

## 7. `contratos.functions.ts`

7.1. **`LinhaContrato` ganha três campos:**

```ts
/** Posição na hierarquia da unidade. `null` = ninguém classificou ainda. */
posicao: PosicaoContrato | null;
/** O que é o imóvel. `null` = ninguém classificou ainda. */
tipo: TipoImovel | null;
/** Obrigatória quando `tipo = 'outro'`; nula no resto. */
descricao: string | null;
```

7.2. **O `select` de `legal_contratos` que já existe ganha as três colunas** — a mesma consulta,
não uma nova.

7.3. ⚠️ **Passe pelos guardas antes de devolver**, como o `perfil` já faz:
`posicao: ehPosicao(c.posicao) ? c.posicao : null`. **Valor desconhecido no banco vira `null`, não
quebra a tela.**

7.4. ⚠️ **`fichaDoContrato` NÃO muda neste prompt.**

---

## 8. O selo, na linha do nível 3

8.1. **Um selo, na cor do módulo, ANTES da etiqueta de pendência** — é a ordem do mockup:
`ACADEMIA [Primário] [11 por conferir] conferido`.

```tsx
{r.posicao && (
  <span
    className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0"
    style={{ color: LEGAL_AZUL, borderColor: LEGAL_QUADRADO_BORDA, background: LEGAL_QUADRADO_BG }}
  >
    {POSICAO_LABEL[r.posicao]}
  </span>
)}
```

8.2. ⚠️ **Sem posição, nenhum selo** — nada de «sem posição», nada de traço. Cadeia não classificada
simplesmente não tem o selo.

8.3. 🔴 **O `tipo` NÃO aparece na linha.** Hoje o título do contrato **já é o tipo** («ACADEMIA»,
«ESTACIONAMENTO»), porque ele nasce da descrição do cadastro. O `tipo` existe no banco para o dia do
«outro (descreva)», e para a conciliação saber o que está comparando. **Mostrar os dois seria dizer
a mesma coisa duas vezes.**

8.4. ⚠️ **Nada de âmbar, nada de cor escrita à mão.** As três cores saem de `@/lib/legal/marca`.

8.5. **Os níveis 1 e 2 não ganham selo nenhum.**

---

## O que não pode mudar

9. 🔴 **`ImportarContratoPanel.tsx` não é tocado**, e continua gravando `perfil: "locacao"`. A porta
   de entrada é outro prompt.
10. 🔴 **`legal_contratos_extra_vivo_uq`, `legal_contratos_perfil_ck` e todas as outras constraints
    e índices existentes ficam de pé.** Este prompt **só acrescenta**.
11. 🔴 **As 21 policies (`23f0579add3738e6183b05c91d60b871`) e as 13 `legal_worker_*`
    (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.** Coluna nova não muda policy nenhuma —
    **confira e cole os dois md5 depois.**
12. **Nenhum `drop`, nenhum `alter column`, nenhum dado apagado.** Só `add column`, `add constraint`,
    `create index` e dois `update` de duas linhas conhecidas.
13. **`comparacao.ts`, `veredito.ts`, `correcao.server.ts`, a ficha do contrato, o `AppShell`, o
    `LegalUnidade.tsx`, o M4 Finance e o M4 Care não são tocados.**
14. **A linha do M4 Care, os rótulos, as legendas e a lista que abre** — tudo do L61/L61b/L61c fica
    como está. Este prompt **acrescenta um selo** e nada mais na tela.

---

## Aceite

15. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration você usou**, e as três colunas existem:
       ```sql
       select column_name, is_nullable from information_schema.columns
        where table_schema='public' and table_name='legal_contratos'
          and column_name in ('posicao','tipo','descricao');
       ```
       **Cole o resultado.**
    2. **Os três checks e o índice único existem.** Cole:
       ```sql
       select conname, pg_get_constraintdef(oid) from pg_constraint
        where conrelid='public.legal_contratos'::regclass and conname like '%posicao%'
           or conrelid='public.legal_contratos'::regclass and conname like '%tipo%'
           or conrelid='public.legal_contratos'::regclass and conname like '%descricao%';
       select indexdef from pg_indexes
        where tablename='legal_contratos' and indexname='legal_contratos_posicao_uq';
       ```
    3. ⭐ **As duas cadeias estão preenchidas.** Cole:
       ```sql
       select titulo, unit_id, perfil, posicao, tipo, descricao from public.legal_contratos;
       ```
       Espero `ACADEMIA · rdp · locacao · primario · academia · null` e
       `ESTACIONAMENTO · rdp · locacao · secundario · estacionamento · null`.
    4. 🔴 **O índice único morde.** Rode e diga o que aconteceu — **espero um ERRO**:
       ```sql
       -- NÃO deixe isto gravado: é um teste, e tem de falhar
       begin;
       update public.legal_contratos set posicao='primario'
        where id = 'b7fe52fd-6aee-4278-a794-fd4aeadeb98b';
       rollback;
       ```
       ⚠️ **O `rollback` é obrigatório.** Se por qualquer motivo o `update` passar, **pare e diga** —
       o índice não está fazendo o trabalho dele.
    5. **Na tela**, `?unidade=rdp&categoria=locacao` mostra
       **ACADEMIA `Primário` `11 por conferir` conferido** e
       **ESTACIONAMENTO `Secundário` `2 por conferir` conferido**, com o selo na cor do módulo,
       **antes** da pendência. **Diga o que você viu, e diga se apareceu algum âmbar.**
    6. **Os dois md5 do item 11**, colados.
    7. `bun run build` e `bun run test` passam — cole o resumo.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **sete**: a migration, os dois arquivos de `meta/`, o
       `upload.ts`, o `contratos.functions.ts`, o `contratos.tsx` e o `types.ts`.

---

## [2026-09-01T21:19:46Z] USUÁRIO · main:user#00000000003281#usr:DGPHJTB7

# Prompt 59 — o catálogo da sonda, conferido contra a fonte

Cole exatamente o que está entre as linhas.

---

Correções e acréscimos em **`src/lib/integrations/evoCatalogo.ts`**. **Só leitura, todos `GET`.**

Nada de banco, nada de migration, nada de RLS, nenhum coletor tocado.

## Escopo — um arquivo

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evoCatalogo.ts` | A lista `EVO_CATALOGO`: corrigir quatro entradas e acrescentar quatro caminhos. Nada mais no arquivo. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evo.functions.ts`, `evoScan.ts`, `evoCheckins.ts`, `evoVendas.ts`, `evoPlanos.ts`,

na rota, nem em nenhum coletor.

## O problema, conferido parâmetro a parâmetro no Swagger

A conferência de 01/09 de madrugada comparou **caminhos** — e os 34 estão certos. **Não comparou

parâmetros**, e é lá que estavam os três erros do dia. Refeita agora contra

`evo-integracao.w12app.com.br/swagger/v1/swagger.json`:

### 🔴 1. O 500 do `receivables-conciliation` é chamada nossa incompleta

`GET /api/v1/receivables/receivables-conciliation` tem **três parâmetros obrigatórios**:

```

conciliationType · chargeDateStart · chargeDateEnd

```

A sonda manda **só `?take=1`**. Daí o 500 — que foi registrado como "instabilidade da EVO" e chegou

a entrar numa mensagem para a franqueadora sugerindo abrir chamado com o fornecedor.

**Correção:** dar a esse caminho um `amostraQuery` com os três, e **`take: false`** para o

`urlDoCaminho` parar de mandar `?take=1` sozinho:

```ts

{ grupo: "Financeiro", path: "/api/v1/receivables/receivables-conciliation",

  rotulo: "Conciliação de recebíveis (exige tipo e janela de cobrança)", take: false,

  amostraQuery: "conciliationType=1&chargeDateStart={de}&chargeDateEnd={ate}" },

```

⚠️ **`conciliationType=1` é um palpite de valor, não de nome.** Se a API recusar o valor,

**devolva o erro como está** — a mensagem deve dizer quais valores ela aceita. **Não tente outros

números em sequência.**

### 2. Três caminhos marcados `take: true` que não aceitam `take`

| Caminho | O que a fonte diz | Correção |

|---|---|---|

| `/api/v1/management/aggregators/checkins/search` | o parâmetro é **`Take` maiúsculo** | `take: false` (o `amostraQuery` já manda `Take` certo) |

| `/api/v1/members/services` | não tem `take` | `take: false` |

| `/api/v1/partnership` | não tem `take` | `take: false` |

**Nenhum dos três quebra hoje** — parâmetro desconhecido é ignorado. É a flag que está mentindo, e

flag que mente vira defeito no dia em que alguém confiar nela.

## O que acrescentar — quatro caminhos que nunca sondamos

A API tem **80 operações `GET`**; o catálogo cobre **34**, escolhidos em agosto, antes de sabermos

o que cada auditoria precisa. Cruzando os modelos de resposta contra as auditorias, quatro faltam:

### ⭐⭐ 1. `/api/v1/members/basic` — a carteira inteira

```ts

{ grupo: "Planos, contratos e alunos", path: "/api/v1/members/basic",

  rotulo: "Alunos com os contratos embutidos (preço praticado, cancelamento, congelamento)",

  take: true },

```

**Por que importa mais que todos os outros juntos:** o modelo `MembersBasicApiViewModel` traz, por

aluno, um array `memberships` com

```

idMembership · idMemberMembership · valueNextMonth · originalValue · startDate · endDate ·

cancelDate · cancelCreationDate · membershipStatus · nextCharge · freezes ·

nextDateSuspension · loyaltyEndDate · idSale · saleDate

```

⭐ **É o mesmo conteúdo do `/api/v3/membermembership`, que dá 403 nas três unidades.** A auditoria

de preço da carteira inteira está registrada como *"bloqueada, depende da franqueadora"* — e este

caminho, que **nunca foi sondado**, pode responder 200.

⚠️ **Não conclua nada:** ele pode dar 403 igual. **A sonda é que responde.** Aceita `take` e `skip`.

### 2. `/api/v2/webhook` — a pergunta de maior retorno

```ts

{ grupo: "Comercial e configuração", path: "/api/v2/webhook",

  rotulo: "Webhooks cadastrados (se responde, dá para parar de varrer)", take: false },

```

Está na mensagem para o TI como pergunta. **Sondar responde sozinho.**

### 3 e 4. Dois pequenos

```ts

{ grupo: "Financeiro", path: "/api/v1/receivables/pjbank-boletos",

  rotulo: "Boletos PJBank", take: false },

{ grupo: "Comercial e configuração", path: "/api/v1/configuration/occupation",

  rotulo: "Ocupação da unidade", take: false },

```

## O que NÃO acrescentar, e por quê

Ficam de fora, deliberadamente, os **~35 caminhos restantes**: `activities` (9), `workout` (6),

`appointment` (4), `prospects` (4), `parking` (2), `carts`, `pix/qr-code`, `states`,

`facial-photo`, `fitcoins`, `resetPassword`. **Existem, e não servem a nenhuma das sete auditorias

do M4.** Sondar tudo gasta requisição do limite de 40/min e enche a tela de linha que ninguém lê.

Também ficam de fora os caminhos que exigem id real (`{idMember}`, `{idSale}`,

`{idMemberMembership}`) — a lista `EVO_NAO_SONDAVEIS` já existe para isso. **Acrescente a ela**

`/api/v2/sales/{idSale}`, que tem `removed`, `idEmployeeRemoval` e `removalDate` — os campos de

venda cancelada que voltam vazios na listagem.

## O que não pode mudar

- **A lista passa de 34 para 38 caminhos.** Nenhum dos 34 sai.

- **Nenhum método que não seja `GET`.**

- A janela de `{de}`/`{ate}` continua sendo os últimos 30 dias, `YYYY-MM-DD`.

- Os `amostraQuery` de `/api/v1/receivables`, `/api/v1/entries`, `/api/v2/sales` e do endpoint de

  check-in **ficam idênticos** — foram conferidos na fonte e estão certos.

- A validação de `path` contra `EVO_CATALOGO` no servidor continua igual.

- Sem emoji.

## Como conferir

1. Rodar a sonda na **Rio das Pedras**. Ela agora visita **38** caminhos, e o rodapé de contagem

   tem de dizer 38.

2. ⭐ **O que interessa:** qual foi o status de `/api/v1/members/basic`? **Diga o número, seja ele

   qual for** — 200, 403 ou 400. Se der 200, clique em "ver amostra" e me diga se o array

   `memberships` veio preenchido com `valueNextMonth`.

3. Qual foi o status de `/api/v2/webhook`?

4. `/api/v1/receivables/receivables-conciliation` deixou de dar 500? **Se continuar 500, mostre o

   corpo do erro** — aí é do outro lado mesmo.

5. **Teste do contrário:** os outros 33 caminhos antigos mantêm exatamente o mesmo status da

   rodada anterior (RDP 24 de 34). Se algum mudou, diga qual.

6. Na aba Rede, **nenhuma requisição que não seja GET**.

## Ao final

Uma linha dizendo o que o arquivo recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T21:40:57Z] USUÁRIO · main:user#00000000003286#usr:46OOQNQG

# A ficha de categoria, e o contrato deixa de nascer sempre como «locação»

1. **Escopo.** Quatro arquivos:

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/upload.ts` | **a ficha de categoria** — uma entrada por categoria |

   | `src/routes/_authenticated/legal/contratos.tsx` | os usos de `PERFIL_LABEL` passam pela ficha |

   | `src/components/legal/ImportarContratoPanel.tsx` | a categoria vem do cadastro; posição, tipo e descrição são perguntados |

   | `src/routes/_authenticated/finance/cadastros.tsx` | **uma linha**: o `kind` do cadastro chega ao painel |

   ⚠️ **Nenhuma migration, nenhum `types.ts`, nenhuma categoria nova, nenhum pacote, nada de

   banco.** O `perfil` continua valendo `locacao` ou `franquia` — o `check` não muda.

   Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **O `IptusCard` NÃO é tocado neste prompt.** A categoria IPTU e a porta dela chegam juntas no

   próximo — categoria anunciada que ninguém consegue preencher é o defeito que a «Franquia» já tem,

   e não vamos criar um segundo.

---

## 3. Por que: as categorias vão de duas para quatro

3.1. Hoje são **Locação** e **Franquia**. Vêm **IPTU** e **Trabalhista**. E elas **não usam os mesmos

campos**:

| | posição (primário/secundário/extra) | tipo do imóvel | cadastro no Finance |

|---|---|---|---|

| **Locação** | sim | sim | sim |

| **Franquia** | não | não | **não** — não existe linha de franquia em `extras` |

| IPTU *(próximo prompt)* | não | sim | sim |

| Trabalhista *(quando abrir)* | não | não | provavelmente não |

3.2. ⭐ **Vale aqui a mesma regra que o `registry.ts` estabeleceu para os módulos:**

> **Se muda por categoria, é campo na ficha da categoria — nunca `if (perfil)` dentro do

> componente.**

Sem isso, cada categoria nova espalha um `if` a mais por `ImportarContratoPanel`, `contratos.tsx`,

`comparacao.ts` e pela ficha do contrato.

---

## 4. `upload.ts` — a ficha

4.1. **Ao lado de `PERFIS`**, e ela passa a ser a **fonte única**:

```ts

export interface FichaCategoria {

  /** O rótulo na árvore, no seletor e no cabeçalho. */

  label: string;

  /** Usa posição na hierarquia da unidade? Só a locação, hoje. */

  usaPosicao: boolean;

  /** Usa o tipo do imóvel? Quem fala de um imóvel usa. */

  usaTipo: boolean;

  /**

   * O `extras.kind` do M4 Finance que corresponde a esta categoria.

   * `null` = esta categoria não nasce de um cadastro do Finance.

   */

  kindDoFinance: string | null;

}

export const PERFIL_FICHA: Record<PerfilContrato, FichaCategoria> = {

  locacao:  { label: "Locação",  usaPosicao: true,  usaTipo: true,  kindDoFinance: "locacao" },

  franquia: { label: "Franquia", usaPosicao: false, usaTipo: false, kindDoFinance: null },

};

```

4.2. 🔴 **`PERFIL_LABEL` sai.** Duas fontes para o mesmo rótulo é como as categorias começam a

divergir. Quem precisa do rótulo lê `PERFIL_FICHA[p].label`.

4.2.1. ⚠️ **Procure TODOS os usos de `PERFIL_LABEL` antes de remover.** Espero encontrá-los só em

`src/routes/_authenticated/legal/contratos.tsx`. **Se aparecer em qualquer outro arquivo, pare e

diga onde** — não saia editando.

4.3. **Uma função para achar a categoria a partir do cadastro:**

```ts

/** A categoria que corresponde a um `extras.kind`. `null` quando não há. */

export function perfilDoKind(kind: string): PerfilContrato | null {

  return PERFIS.find((p) => PERFIL_FICHA[p].kindDoFinance === kind) ?? null;

}

```

---

## 5. `ImportarContratoPanel.tsx` — a categoria vem do dado, os campos vêm da ficha

5.1. **`CadastroResumo` ganha um campo:**

```ts

export interface CadastroResumo {

  extraId: string;

  unitId: string;

  /** `extras.kind` — é ele que diz a categoria. */

  kind: string;

  descricao: string;

  unidade: string;

  vigencia: string;

  valorMensal: string;

}

```

5.2. ⭐ **A categoria NÃO é perguntada — ela é derivada.** `perfilDoKind(cadastro.kind)`. **Não

pergunte o que o dado já sabe**: um cadastro de aluguel é Locação, ponto. O painel apenas **mostra**

a categoria, em letra miúda, junto com a unidade e a vigência que ele já mostra.

5.3. 🔴 **Se `perfilDoKind` devolver `null`, o painel RECUSA o envio** e diz:

**«Este tipo de cadastro ainda não tem categoria no M4 Legal.»** ⚠️ **NUNCA caia em `"locacao"` como

padrão** — foi exatamente assim que um IPTU iria parar na pasta de aluguel.

5.4. **Os campos de classificação, movidos pela ficha**, e **só quando a cadeia está sendo criada**:

5.4.1. ⚠️ **Se já existe cadeia viva (`temContratoVivo`), NÃO pergunte nada disso.** A classificação

aconteceu no primeiro envio; aditivo e anexo entram na cadeia que já tem posição e tipo.

5.4.2. Quando `PERFIL_FICHA[perfil].usaPosicao`: um `NativeSelect` **Posição** com

`POSICAO_LABEL` — Primário, Secundário, Extra. **Obrigatório**, sem valor pré-escolhido.

⭐ **Nada de padrão «Primário»:** adivinhar a posição é exatamente o que este módulo não faz.

5.4.3. Quando `PERFIL_FICHA[perfil].usaTipo`: um `NativeSelect` **Tipo do imóvel** com

`TIPO_IMOVEL_LABEL` — Academia, Estacionamento, Outro. **Obrigatório**.

5.4.4. Com **Tipo = Outro**, aparece um campo de texto **Descrição**, **obrigatório, mínimo 3

caracteres** — o mesmo mínimo do `legal_contratos_descricao_ck`. Nos outros tipos a descrição vai

`null`.

5.4.5. **O botão «Enviar para leitura» fica desabilitado** enquanto um campo obrigatório da ficha

estiver vazio, do mesmo jeito que ele já espera o SHA e a conferência da cadeia.

5.5. **O `insert` de `buscarOuCriarContrato` passa a ser:**

```ts

.insert({

  unit_id: cadastro.unitId,

  extra_id: cadastro.extraId,

  perfil,                       // ← derivado do kind, nunca cravado

  posicao: ficha.usaPosicao ? posicao : null,

  tipo:    ficha.usaTipo    ? tipo    : null,

  descricao: ficha.usaTipo && tipo === "outro" ? descricao.trim() : null,

  status: "recebido",

  titulo: cadastro.descricao,

})

```

5.6. 🔴 **O índice único vai morder, e a mensagem crua não serve.** `legal_contratos_posicao_uq`

recusa um segundo primário vivo na mesma unidade e categoria. **Traduza**, no mesmo lugar em que

`mensagemSeContratoPrincipalDuplicado` já traduz:

> **«Já existe um contrato Primário de Locação em Rio das Pedras. Arquive o atual ou escolha outra

> posição.»**

5.6.1. ⚠️ **Reaproveite o `ehViolacaoUnica` que já existe**, e case pelo nome do índice

(`legal_contratos_posicao_uq`). **Não invente detector novo.**

5.6.2. ⚠️ **O rollback já existente continua valendo:** se o insert falhar, nada de arquivo solto e

nada de cadeia órfã.

---

## 6. `cadastros.tsx` — uma linha

6.1. No único lugar que monta o `cadastro` (dentro do `ExtrasPanel`, no `<Dialog>` do

`importFor`), acrescente:

```tsx

kind: importFor.kind,

```

6.2. ⚠️ **E nada mais neste arquivo.** O `isLease`, o `enabled: kind === "locacao"`, o

`LegalMarcaBotao`, o `IptusPanel`, o `IptusCard`, o `EscolherComoCadastrar` e todo o resto ficam

**idênticos**.

---

## O que não pode mudar

7. 🔴 **`IptusCard` e `IptusPanel` não são tocados.**

8. 🔴 **Nenhuma categoria nova.** `PERFIS` continua com dois valores e o `legal_contratos_perfil_ck`

   continua `('locacao','franquia')`. **Nada de migration.**

9. **Nada antes do envio muda:** a conferência de cadeia existente, o SHA-256 um a um, o aviso de

   duplicado, o papel Contrato/Aditivo/Anexo, o «Enviar assim mesmo» sem contrato principal, a ordem

   dos arquivos e o bloco de estado da cadeia ficam **iguais**.

10. **A árvore do M4 Legal não muda de aparência** — a linha do Care, os rótulos, as legendas, o

    selo de posição e a lista que abre continuam como estão. A única alteração em `contratos.tsx` é

    trocar `PERFIL_LABEL[x]` por `PERFIL_FICHA[x].label`.

11. **`contratos.functions.ts`, `comparacao.ts`, a ficha do contrato, o `AppShell` e o M4 Care não

    são tocados.**

12. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas. Nenhuma coluna, nenhum

    índice, nenhum check.

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Cole a `PERFIL_FICHA` inteira** e diga **onde `PERFIL_LABEL` era usado** antes de sumir.

    2. **Cole o `insert` de `buscarOuCriarContrato` depois da mudança**, inteiro.

    3. **Na tela:** abra o painel de importar de uma locação **sem contrato** (`/finance/cadastros`,

       aba Fixas → Locação, a marca do M4 Legal num cadastro sem cadeia). Diga **o que apareceu**:

       espero a categoria **Locação** mostrada, um seletor **Posição** e um **Tipo do imóvel**, os

       dois vazios, e o botão de enviar **desabilitado**.

    4. **Escolha Tipo = Outro** e diga se o campo **Descrição** apareceu e se o botão continuou

       desabilitado com menos de 3 caracteres.

    5. ⭐ **Numa locação que JÁ tem cadeia** (ACADEMIA ou ESTACIONAMENTO da Rio das Pedras), o

       painel abre em modo aditivo e **NÃO pergunta posição nem tipo**. **Diga o que você viu.**

    6. 🔴 **Teste do contrário:** a árvore `/legal/contratos` continua idêntica nos três níveis,

       com **Locação** e **Franquia** escritos como antes e os selos **PRIMÁRIO** e **SECUNDÁRIO**

       no lugar. E `/finance/cadastros` continua com as mesmas abas, o mesmo IPTU e o mesmo

       «Novo IPTU». **Diga o que você viu nos dois.**

    7. ⚠️ **O que você NÃO conseguiu testar:** você não vai conseguir criar um segundo primário sem

       um cadastro de locação novo. **Diga que não testou a mensagem do índice único**, e **cole o

       trecho de código** que a produz.

    8. `bun run build` e `bun run test` passam — cole o resumo.

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **quatro**.

---

## [2026-09-01T21:56:15Z] USUÁRIO · main:user#00000000003291#usr:K4I2YDXA

# Prompt 60 — a sonda mede permissão e diz que mede saúde

Cole exatamente o que está entre as linhas.

---

Correção do diagnóstico da tela de integração do EVO. **Só leitura, todos `GET`.** Nada de banco,

nada de migration, nada de RLS, nenhum coletor tocado.

## Escopo

| Arquivo | Limite |

|---|---|

| `src/lib/integrations/evoCatalogo.ts` | Só `urlDoCaminho` e a lista `EVO_NAO_SONDAVEIS`. A lista `EVO_CATALOGO` **não muda**. |

| `src/routes/_authenticated/finance/integracao-evo.tsx` | Só os rótulos de veredicto da sonda e a linha de aviso do botão. Nenhum coletor, nenhum diálogo, nenhum outro bloco. |

**Não crie arquivo de teste novo.** Se achar que precisa, **pare e diga.**

**Não mexa** em `evo.functions.ts`, `evoScan.ts`, `evoCheckins.ts`, `evoVendas.ts`, `evoPlanos.ts`.

## 🔴 O problema, com o caso que já custou uma conclusão errada

A sonda monta a URL assim:

```ts

export function urlDoCaminho(c: EvoCaminhoCatalogo): string {

  return c.take ? `${c.path}?take=1` : c.path;

}

```

**Ela nunca lê o `amostraQuery`.** Esse campo só é usado por `urlDaAmostra`, que atende o botão

"ver amostra", clicado à mão.

**O caso real, de hoje:** o prompt 59 deu a

`/api/v1/receivables/receivables-conciliation` um `amostraQuery` com os três parâmetros

obrigatórios (`conciliationType`, `chargeDateStart`, `chargeDateEnd`) e marcou `take: false`.

A sonda passou a chamá-lo **puro, sem parâmetro nenhum** — e continuou dando **500 nas três

unidades**. Isso foi lido e registrado como *"continua 500 mesmo com os obrigatórios, logo é do

lado deles"*.

⭐ **Era a nossa chamada incompleta, igual a antes.** Mudar o dado do catálogo não exercitou o

código que consome esse dado.

## O que fazer

### 1. Uma URL só, para sondar e para amostrar

`urlDoCaminho` passa a delegar para `urlDaAmostra`:

```ts

export function urlDoCaminho(c: EvoCaminhoCatalogo, agora: Date = new Date()): string {

  return urlDaAmostra(c, agora);

}

```

⭐ **A razão é estrutural, não de economia:** enquanto existirem duas funções montando URL para o

mesmo caminho, **mudar uma vai continuar deixando a outra para trás.** Uma função, uma verdade.

⚠️ **Consequência assumida:** a sonda passa a pedir `take=3` em vez de `take=1` onde o

`amostraQuery` diz isso. **São 2 linhas a mais por caminho, não 2 requisições a mais.** Não muda o

custo.

Se `urlDaAmostra` estiver declarada depois no arquivo, **mova a declaração para cima em vez de

duplicar a lógica.**

### 2. Os veredictos deixam de ser dois

Hoje a tela tem, na prática, "responde" e "não responde", com um texto que **afirma a causa**.

Passam a ser cinco, e nenhum deles afirma o que não foi medido:

| Status | Texto novo |

|---|---|

| 2xx | *responde* |

| **403** | ***sem permissão nesta chave — marcar a entidade nas permissões do token (Configuração → Integrações → aba Tokens → editar)*** |

| **404** | *o caminho existe na documentação; a chamada provavelmente precisa de um identificador* |

| **400** | *responde, mas quer parâmetro* |

| **5xx** | *erro do lado do EVO, ou valor inválido em algum parâmetro nosso* |

🔴 **O texto atual do 403 é "pedir liberação à franqueadora" e está factualmente errado.** A

documentação oficial da EVO diz que a permissão é uma caixinha marcada no token, editável pelo

próprio cliente na tela de Integrações. **Esse texto na tela já produziu um pedido errado.**

⚠️ **`ok` continua sendo só 2xx.** O contador do cabeçalho (`N de 38 caminhos respondem`) não muda

de regra.

### 3. Um aviso de custo ao lado do botão

Abaixo do botão "Mapear o que esta chave enxerga", uma linha discreta:

> `38 requisições — o plano API Plus do EVO permite 100 por dia e 1.000 por mês.`

**Sem contador, sem estado, sem chamada nova.** É texto fixo, para quem clica saber o que gasta.

O número 38 deve vir de `EVO_CATALOGO.length`, não escrito à mão.

### 4. Um caminho a mais na lista dos não sondáveis

`EVO_NAO_SONDAVEIS` deveria ter recebido isto no 59 e não recebeu:

```

"/api/v2/sales/{idSale}",

```

Já está lá? Então não faça nada — **confira antes de acrescentar duplicado.**

## O que não pode mudar

- **`EVO_CATALOGO` fica com os mesmos 38 caminhos, com as mesmas flags e os mesmos

  `amostraQuery`.** Nenhum caminho entra, sai ou muda.

- `urlDaAmostra` **não muda**.

- O botão "ver amostra" continua funcionando igual.

- A retomada por lote da sonda (`nextIndex`), o espaçamento entre requisições e o `SONDA_LOTE`

  ficam idênticos.

- Nenhum coletor, nenhuma tabela, nenhuma policy.

- Sem emoji.

## Como conferir

1. Rodar a sonda na **Rio das Pedras**. Continua visitando **38** caminhos.

2. ⭐ **A pergunta que motivou o prompt:** qual o status de

   `/api/v1/receivables/receivables-conciliation` agora que ele recebe

   `conciliationType=1&chargeDateStart=…&chargeDateEnd=…`? **Diga o número.** Se continuar 500,

   **mostre o corpo do erro** — só aí dá para dizer que é do lado deles.

3. Um caminho que responde 200 e tem `amostraQuery` — `/api/v2/sales` — **continua 200**. Na aba

   Rede, a URL da sonda agora contém `dateSaleStart=`.

4. Nenhum 403 mudou de status. **A mudança é de texto, não de permissão** — se algum 403 virou 200,

   diga, porque então mudou outra coisa.

5. **Teste do contrário:** clicar em "ver amostra" em três caminhos diferentes continua trazendo o

   corpo como antes.

6. Na aba Rede, **nenhuma requisição que não seja GET**.

⚠️ **Não escreva que testou o que não deu para testar.**

## Ao final

Uma linha por arquivo dizendo o que ele recebeu, e o `git diff --stat`.

**Regeneração de `src/integrations/supabase/types.ts` não conta e não deve ser revertida.**

---

## [2026-09-01T22:02:41Z] USUÁRIO · main:user#00000000003295#usr:MC3TIR26

# O IPTU entra no M4 Legal: a categoria e a porta, juntas

1. **Escopo.** Quatro arquivos e uma migration:

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_perfil_iptu.sql` | **nova** — o `check` do `perfil` aceita `iptu` |

   | `src/lib/legal/upload.ts` | `iptu` no `PERFIS` e na `PERFIL_FICHA` |

   | `src/components/legal/ImportarContratoPanel.tsx` | o valor deixa de ser sempre «mensal», e duas correções |

   | `src/routes/_authenticated/finance/cadastros.tsx` | **a marca do M4 Legal no cartão de IPTU** |

   ⚠️ **Nenhum `types.ts`** — o `check` muda, nenhuma coluna muda. **Nenhum pacote, nenhuma rota,

   nenhum componente novo.** Se algo além disso parecer necessário, **pare e diga**.

2. ⭐ **A categoria e a porta vão juntas de propósito.** Categoria que aparece na árvore e ninguém

   consegue preencher é o defeito que a «Franquia» já tem — e não vamos criar um segundo.

3. ⚠️ **A numeração da migration é disputada.** Outra conversa cria migrations neste mesmo projeto.

   **Confira o `meta/_journal.json` na hora, use o próximo número livre, e diga qual usou.**

---

## 4. Por que o IPTU é uma categoria, e não um anexo da locação

4.1. **O IPTU é do imóvel, não do contrato.** Ele vence com ou sem locação — num prédio próprio não

há contrato de aluguel nenhum e o carnê continua chegando. Pendurá-lo na cadeia da locação seria

amarrar uma obrigação que existe sozinha a um documento que pode não existir.

4.2. **E os contratos já dizem quem paga, com citação** — os dois de jeitos diferentes:

| imóvel | o que o contrato diz | o documento que chega |

|---|---|---|

| **ACADEMIA** | *«os pagamentos relativos ao IPTU serão realizados diretamente pela LOCADORA, e deverão ser pontualmente reembolsados pela LOCATÁRIO, mediante o pagamento dos respectivos boletos bancários»* (contrato, p. 6) | **boleto da locadora** — o carnê da prefeitura não vem |

| **ESTACIONAMENTO** | *«O LOCATÁRIO será responsável por todas as despesas de consumo (água, luz, IPTU etc.)»* (contrato, p. 3) | **carnê da prefeitura** |

4.3. **Os cadastros já existem** em `extras` com `kind = 'iptu'`, exercício 2026:

**ACADEMIA** R$ 118.575,70 em 10× de R$ 11.857,57, dia 20 · **ESTACIONAMENTO** R$ 15.580,00 em

10× de R$ 1.558,00, dia 15.

---

## 5. A migration

```sql

alter table public.legal_contratos drop constraint if exists legal_contratos_perfil_ck;

alter table public.legal_contratos add constraint legal_contratos_perfil_ck

  check (perfil in ('locacao','franquia','iptu'));

```

5.1. ⚠️ **É preciso derrubar o check para alargá-lo** — não há como acrescentar um valor a um

`check` existente. 🔴 **Se a ferramenta de migration recusar o `drop constraint`, PARE e diga** —

não invente contorno, não crie um segundo check com outro nome.

5.2. 🔴 **Nada mais no banco.** Nenhuma coluna, nenhum índice, nenhum dado. As **21** policies

(`23f0579add3738e6183b05c91d60b871`) e as **13** `legal_worker_*`

(`ce6be47052259f7064adb715cb5edbd7`) saem intactas, e o `legal_contratos_posicao_uq`,

o `legal_contratos_extra_vivo_uq`, o `legal_contratos_tipo_ck` e o `legal_contratos_descricao_ck`

ficam como estão.

5.3. ⚠️ **Migration do Drizzle são TRÊS arquivos:** o `.sql`, o `meta/00NN_snapshot.json` e a entrada

nova no `meta/_journal.json`. Os snapshots deste projeto são legitimamente vazios (`"tables": {}`).

---

## 6. `upload.ts`

6.1. **`PERFIS` ganha `iptu`**, e a ficha ganha a entrada:

```ts

export const PERFIS = ["locacao", "franquia", "iptu"] as const;

export const PERFIL_FICHA: Record<PerfilContrato, FichaCategoria> = {

  locacao:  { label: "Locação",  usaPosicao: true,  usaTipo: true,  kindDoFinance: "locacao" },

  franquia: { label: "Franquia", usaPosicao: false, usaTipo: false, kindDoFinance: null },

  iptu:     { label: "IPTU",     usaPosicao: false, usaTipo: true,  kindDoFinance: "iptu" },

};

```

6.2. ⭐ **`usaPosicao: false`, `usaTipo: true`** — e as duas têm razão. **Posição não se aplica:**

não existe «IPTU primário». **Tipo se aplica:** o IPTU é *de* um imóvel, e é o `tipo` que diz de

qual.

6.3. ⚠️ **`PERFIS` é uma tupla `as const`, então o `Record<PerfilContrato, …>` passa a exigir a

terceira chave.** Se o TypeScript reclamar em algum outro `Record` de perfil, **diga qual** — não

saia preenchendo com valor inventado.

6.4. ⚠️ **A ordem em `PERFIS` é a ordem na árvore:** Locação, Franquia, IPTU.

---

## 7. `ImportarContratoPanel.tsx` — três coisas pequenas

### 7.1 🔴 O valor deixa de ser sempre «mensal»

7.1.1. Hoje o painel escreve, cravado:

```tsx

{cadastro.unidade} · {cadastro.vigencia} · <span className="font-mono …">{cadastro.valorMensal}</span> mensal

```

7.1.2. ⚠️ **Num IPTU à vista isso vira mentira:** «R$ 15.580,00 **mensal**» para um carnê pago de uma

vez. **A palavra «mensal» sai do painel e passa a vir de quem chama.**

7.1.3. **`CadastroResumo.valorMensal` vira `valor`**, e o painel imprime `{cadastro.valor}` **sem

acrescentar palavra nenhuma**.

7.1.4. **Quem chama compõe a frase:**

   - `ExtrasPanel` (locação): `` `${fmtBRL(effectiveMonthlyValue(importFor, ano, mês))} mensal` `` —

     **o texto na tela não muda**;

   - `IptusCard`: ver 8.4.

### 7.2 O input de Descrição está invisível

7.2.1. Ele nasceu com `bg-surface`. A classe existe, **mas `--surface` e `--card` são a mesma cor**

(`--iron-1`) e o painel inteiro é `bg-card` — o campo pinta a cor do próprio fundo e só a borda

aparece.

7.2.2. **Troque para o padrão do módulo Legal**, que o próprio painel já usa no bloco do cabeçalho:

```tsx

className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"

```

### 7.3 `perfil` e `ficha` são usados antes de existirem, no texto do arquivo

7.3.1. `buscarOuCriarContrato` lê `perfil` e `ficha`, que são declarados **depois** dela no arquivo.

Funciona por tempo de execução — o corpo do componente termina antes de qualquer clique —, mas

quebra no dia em que alguém chamar a função durante o render.

7.3.2. **Mova as duas linhas para junto dos outros `const` do topo do componente**, antes da primeira

função que as usa. ⚠️ **Só mover. Nenhuma mudança de lógica.**

---

## 8. `cadastros.tsx` — a marca do M4 Legal no IPTU

8.1. **`IptusPanel`:** acrescente, depois do `canEdit`, a linha **idêntica** à do `ExtrasPanel`:

```tsx

const isAdmin = role?.roles.includes("admin") ?? false;

```

e passe `isAdmin={isAdmin}` para o `<IptusCard …/>`. ⚠️ **A query `["role"]` já existe e é a mesma

do `ExtrasPanel` — não custa requisição nova.**

8.2. **`IptusCard`** ganha a prop `isAdmin: boolean` e, junto das consultas que já tem:

```tsx

const fetchEstados = useServerFn(listEstadoPorExtra);

// isLoading (não isPending): a consulta fica desabilitada para quem não é

// admin, e no Query v5 isPending seria true para sempre nesse caso.

const { data: estados = {}, isLoading: carregandoEstados } = useQuery({

  queryKey: ["legalEstados", unitId],

  queryFn: () => fetchEstados({ data: { unitId } }),

  staleTime: 15_000,

  enabled: isAdmin,

});

const [importFor, setImportFor] = useState<Extra | null>(null);

```

8.2.1. ⭐ **A `queryKey` é a MESMA do `ExtrasPanel` de propósito.** O `listEstadoPorExtra` devolve o

estado de **todos** os cadastros da unidade, sem filtrar por `kind` — então as duas telas

compartilham a mesma resposta em vez de pedir duas. ⚠️ **Não invente uma chave nova.**

8.2.2. ⚠️ **Nada de importar coisa nova:** `listEstadoPorExtra`, `LegalMarcaBotao`,

`ImportarContratoPanel`, `Dialog`/`DialogContent`/`DialogTitle`/`DialogDescription` e `useServerFn`

**já estão importados** no topo deste arquivo.

8.3. **Na linha de cada IPTU**, dentro do bloco de ações que hoje tem o lápis e a lixeira, **antes

deles**:

```tsx

{isAdmin && (

  <LegalMarcaBotao

    est={estados[e.id]}

    nome={e.label}

    podeImportar={canEdit && isAdmin}

    motivoTrava={!isAdmin ? "só administrador pode importar contrato" : "sem permissão para editar este cadastro"}

    carregando={carregandoEstados}

    onImportar={() => setImportFor(e)}

  />

)}

```

8.3.1. ⚠️ **Não existe `ownedHere` aqui e não é preciso:** o painel já devolve cedo quando

`unit === "ALL"`, e a lista já filtra `e.unit_id === unitId`. **Não invente a variável.**

8.4. **O diálogo**, irmão do que o `ExtrasPanel` já tem, com a redação do IPTU:

```tsx

<Dialog open={importFor != null} onOpenChange={(v) => { if (!v) setImportFor(null); }}>

  <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden">

    <DialogTitle className="sr-only">Importar documento{importFor ? ` — ${importFor.label}` : ""}</DialogTitle>

    <DialogDescription className="sr-only">

      Envie o carnê ou o boleto do IPTU deste imóvel para leitura no M4 Legal.

    </DialogDescription>

    {importFor && (() => {

      const meta = (importFor.meta as Record<string, unknown> | null) ?? {};

      const ano = (meta.ano as number | undefined) ?? importFor.start_year;

      const n = importFor.installments_total ?? 1;

      const parcela = Number(importFor.monthly_value);

      return (

        <ImportarContratoPanel

          key={importFor.id}

          cadastro={{

            extraId: importFor.id,

            unitId: importFor.unit_id,

            kind: importFor.kind,

            descricao: importFor.label,

            unidade: unitName,

            vigencia: `Exercício ${ano}`,

            valor: n > 1 ? `${n}× ${fmtBRL(parcela)}` : `${fmtBRL(parcela)} à vista`,

          }}

          onClose={() => setImportFor(null)}

          onEnviado={() => {

            qc.invalidateQueries({ queryKey: ["legalEstados"] });

            qc.invalidateQueries({ queryKey: ["legalContratos"] });

          }}

        />

      );

    })()}

  </DialogContent>

</Dialog>

```

8.4.1. ⚠️ **`units` não chega ao `IptusCard`** — use o `unitName` que ele já recebe, **não** invente

um `units.find(...)`.

8.4.2. ⚠️ **A área de soltar arquivo vai dizer «Arraste o contrato aqui»** e o seletor de papel vai

dizer «Contrato / Aditivo / Anexo». **Deixe assim neste prompt** — trocar o vocabulário por

categoria é conversa da ficha, e não é hoje. **Anote no aceite que você viu isso.**

---

## O que não pode mudar

9. 🔴 **O `ExtrasPanel` inteiro**, fora da única linha do `valor` (7.1.4): o `isLease`, o

   `enabled: kind === "locacao" && isAdmin`, o `ownedHere`, o `LegalMarcaBotao` da locação, o

   diálogo dele e o `EscolherComoCadastrar` ficam **idênticos**. **O texto na tela da locação não

   pode mudar nem um caractere.**

10. 🔴 **O formulário de IPTU, o `IptuForm`, o «Novo IPTU», o lembrete «Repetir do ano passado», o

    lápis, a lixeira, o total do ano e a ordenação por exercício ficam intactos.** Este prompt

    **acrescenta** uma marca e um diálogo.

11. **A árvore do M4 Legal não é tocada** — ela vai passar a mostrar três categorias sozinha, porque

    já desenha `PERFIS`. ⚠️ **Não edite `contratos.tsx`.**

12. **`contratos.functions.ts`, `comparacao.ts`, a ficha do contrato, o `AppShell` e o M4 Care não

    são tocados.**

---

## Aceite

13. Diga o resultado de cada item. **Não diga «acho que funciona».**

    1. **Qual número de migration** você usou, e o check novo:

       ```sql

       select pg_get_constraintdef(oid) from pg_constraint

        where conrelid='public.legal_contratos'::regclass and conname='legal_contratos_perfil_ck';

       ```

       **Cole o resultado.** Espero os três valores.

    2. **Cole a `PERFIL_FICHA` inteira** depois da mudança.

    3. **Na tela, `/finance/cadastros` → Despesas Fixas → IPTUs**: a marca do M4 Legal aparece nos

       dois imóveis. **Diga o que o balão diz** em cada um — espero «Sem contrato no M4 Legal» nos

       dois, porque nenhum tem cadeia.

    4. **Clique em «Importar contrato» num deles** e diga o que apareceu no cabeçalho do painel.

       Espero **`Rio das Pedras · Exercício 2026 · 10× R$ 11.857,57`** na ACADEMIA — ⚠️ **sem a

       palavra «mensal»** — e a categoria **IPTU** no fim da linha. E diga se apareceu o seletor

       **Tipo do imóvel** e se **NÃO** apareceu o de Posição.

    5. 🔴 **Teste do contrário, e é o mais importante:** em **Locações**, o cabeçalho do painel da

       ACADEMIA continua dizendo **`Rio das Pedras · Dez/2024 → Nov/2029 · R$ 38.000,00 mensal ·

       Locação`**, com a palavra «mensal» no lugar. **Cole a linha inteira como ela aparece.**

    6. `/legal/contratos?unidade=rdp` passa a listar **três** categorias — Locação, Franquia, IPTU —

       com IPTU e Franquia apagadas e sem seta. **Diga o que você viu.**

    7. **Confirme que você NÃO enviou nenhum arquivo** — o aceite é olhar a tela, não gastar um

       documento de verdade.

    8. ⚠️ **Diga que viu** que a área de soltar arquivo do IPTU fala em «contrato» e que o seletor de

       papel oferece «Contrato / Aditivo / Anexo» — é conhecido e fica para depois.

    9. `bun run build` e `bun run test` passam — cole o resumo.

    10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **seis**: a migration, os dois de `meta/`, o `upload.ts`, o

        `ImportarContratoPanel.tsx` e o `cadastros.tsx`.

---

## [2026-09-01T22:08:41Z] USUÁRIO · main:user#00000000003301#usr:PNV3WTMC

# O chão do app passa a ser o do módulo, e o brilho vermelho sai

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |
   |---|---|
   | `src/styles.css` | o `body` perde o gradiente vermelho e passa a ler uma variável |
   | `src/components/app/FaviconSwitcher.tsx` | escreve a variável a cada troca de rota |

   ⚠️ **Nenhuma cor nova, nenhuma entrada nova no `registry.ts`, nenhuma migration, nenhum
   `types.ts`, nenhum pacote, nada de banco, nenhum componente novo.** Se algo além disso parecer
   necessário, **pare e diga**.

2. 🔴 **Isto muda o fundo dos TRÊS módulos e do hub, de propósito.** Leia o item 4 antes de editar.

---

## 3. O defeito, medido

3.1. Em produção, em `/legal/contratos`, o `body` devolve:

```
background-color: rgb(12, 13, 16)
background-image: radial-gradient(1200px 600px at 85% -10%, rgba(224, 41, 27, 0.07) 0%, rgba(0,0,0,0) 60%)
```

3.2. ⭐ **`rgba(224, 41, 27)` é vermelho**, da família do `--primary #b51f14` do M4 Finance. Está no
`body`, então vale para **todas as rotas**: o M4 Legal, cuja marca é `#468ADD`, está usando a luz de
ambiente do M4 Finance. **É o §6.2.1 do padrão — cor emprestada confunde —, e aqui é a tela
inteira.**

---

## 4. A correção: a cor já existe na ficha

4.1. ⭐ **Não invente cor nenhuma.** Cada módulo já declara o próprio chão no `registry.ts`, no
campo `brand.pageBg`, escolhido quando a identidade do módulo foi definida:

| módulo | `brand.pageBg` |
|---|---|
| `finance` | `#0f0d0d` — preto quente |
| `care` | `#14120f` — preto quente |
| `legal` | `#0f1218` — preto frio |
| `human`, `supply` | `brand` é `null` |

4.2. **O chão do app passa a ser esse valor**, e o gradiente vermelho **some**.

4.3. **Fora de módulo** — o `/hub`, o `/auth`, e qualquer rota que o `moduleForPath` não case —
o chão continua **`#0c0d10`**, exatamente o de hoje. ⚠️ **O hub não é módulo nenhum e não pode
vestir a cor de um deles.** O mesmo vale para `human` e `supply`, cujo `brand` é `null`.

4.4. **O que muda na tela, e é de propósito:**
   - **M4 Legal:** perde o halo vermelho e o chão fica levemente mais frio (`#0c0d10` → `#0f1218`);
   - **M4 Finance:** perde o halo e ganha o próprio preto quente (`#0f0d0d`) — ⭐ **a cor dele
     continua ali, só que na tinta do chão em vez de num brilho emprestado por todo mundo**;
   - **M4 Care:** ganha `#14120f`, que é **exatamente** o fundo que as telas próprias dele já usam;
   - **hub:** perde o halo e mais nada.

---

## 5. `styles.css`

5.1. **Tire o `radial-gradient` do `body`.** ⚠️ **Só ele.** O `background-color`, as fontes, o
`@theme inline` e todos os tokens `--iron-*` ficam **intactos**.

5.2. **O `body` passa a ler uma variável, com o chão de hoje como padrão:**

```css
:root { --chao: var(--iron-0); }   /* #0c0d10 — fora de módulo */
body   { background-color: var(--chao); }
```

5.3. ⚠️ **Nada de `background-image` nenhum.** Se depois quisermos brilho, ele volta pela ficha —
não é hoje.

---

## 6. `FaviconSwitcher.tsx`

6.1. ⭐ **Este é o lugar certo, e o componente já faz isto.** Apesar do nome, ele não troca só o
favicon: ele já resolve `moduleForPath(pathname)` e já aplica `manifest`, `apple-touch-icon`,
`apple-mobile-web-app-title` e `theme-color`. **O chão é mais um item da mesma lista** — e o padrão
da casa é «se muda por módulo, sai da ficha».

6.2. **Dentro do `useEffect` que já existe**, junto do `theme`:

```ts
const chao = mod?.brand?.pageBg ?? CHAO_PADRAO;
document.documentElement.style.setProperty("--chao", chao);
```

com `const CHAO_PADRAO = "#0c0d10";` ao lado dos outros `DEFAULT_*` do topo do arquivo.

6.3. ⚠️ **Não crie componente novo, não duplique o `useRouterState`, e não mexa em nada do favicon,
do manifest ou do `theme-color`.**

6.4. ⚠️ **Deixe um comentário dizendo que o nome do arquivo ficou pequeno** para o que ele faz —
renomear mexe nos imports e não é deste prompt.

---

## 7. O que este prompt aceita como imperfeição

7.1. ⚠️ **Há um piscar teórico na primeira pintura.** O CSS entrega `#0c0d10` e o JavaScript troca
para o chão do módulo logo depois. **Os dois são quase-pretos**, então na prática não se vê —
mas está escrito aqui para ninguém descobrir isso como se fosse defeito novo.

7.2. ⚠️ **O `theme-color` NÃO muda neste prompt.** Ele já vem da ficha (`themeColor`) e vale para a
barra do sistema no celular, que é outra superfície. **Não tente unificar os dois.**

---

## O que não pode mudar

8. 🔴 **`registry.ts` não é tocado.** Todas as cores de que este prompt precisa já estão lá.
9. 🔴 **Nenhuma tela.** O `AppShell`, a árvore do M4 Legal, o `IptusCard`, o
   `ImportarContratoPanel`, as telas do Finance e do Care, o `CareUnitSelector` e as telas de
   convite/login/reset de cada módulo ficam **idênticos** — inclusive os `brand.pageBg` que elas já
   pintam por conta própria.
10. **Os tokens `--background`, `--surface`, `--surface-2`, `--card` e os `--iron-*` não mudam de
    valor.** ⚠️ **O `--background` continua `#0c0d10`** — quem passa a variar é só o chão do `body`.
11. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**
    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

12. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. 🔴 **O gradiente sumiu.** Em `/legal/contratos`, cole o resultado de:
       ```js
       getComputedStyle(document.body).backgroundImage
       ```
       Espero **`none`**. ⚠️ **Se vier qualquer `radial-gradient`, pare e diga.**
    2. **O chão de cada rota.** Cole `getComputedStyle(document.body).backgroundColor` em:
       - `/legal/contratos` → espero `rgb(15, 18, 24)`
       - `/finance/lancamentos` → espero `rgb(15, 13, 13)`
       - `/care` → espero `rgb(20, 18, 15)`
       - `/hub` → espero `rgb(12, 13, 16)`
    3. ⭐ **Navegue entre eles sem recarregar** — do Legal para o hub e de volta — e diga se o chão
       acompanhou. É isso que prova que a variável está sendo reescrita a cada rota, e não só na
       carga.
    4. **Nada mais mudou de cor:** as caixas da faixa, os cartões, a barra do topo, o quadrado de
       46 px e os selos continuam iguais. **Diga o que você viu em `/legal/contratos`.**
    5. 🔴 **Teste do contrário:** `/finance/lancamentos` continua com a marca, as abas, a
       CONCILIAÇÃO e os números **iguais** — a única diferença permitida é o fundo. **Diga o que
       você viu.**
    6. ⚠️ **Se o `/care` não renderizar na pré-visualização, diga que não conseguiu ver** — já
       aconteceu antes. **Não afirme que ele está certo sem ter olhado.**
    7. `bun run build` e `bun run test` passam — cole o resumo.
    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,
       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-02T12:39:59Z] USUÁRIO · main:user#00000000003306#usr:SAQ7JUAL

# As palavras da árvore param de chamar tudo de «contrato»

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/upload.ts` | a ficha da categoria ganha **o substantivo da cadeia** |

   | `src/routes/_authenticated/legal/contratos.tsx` | as legendas e os rótulos dos três níveis |

   ⚠️ **Nenhuma migration, nenhum `types.ts`, nenhum `.functions.ts`, nenhum pacote, nada de banco,

   nenhum componente novo.** Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **Os PAPÉIS não mudam neste prompt.** «Contrato / Aditivo / Anexo», o painel de envio, o balão

   do Finance e o aviso de «sem contrato principal» ficam **exatamente** como estão — eles dependem

   de uma coluna nova no banco e são o prompt seguinte. **Se você mexer neles, quebra.**

---

## 3. Por que: o IPTU não é contrato, e a árvore chama tudo de contrato

3.1. O Gustavo, sobre o IPTU: *«IPTU não é um contrato mas também habita no Legal — IPTU é um

imposto para o governo»*. E hoje a árvore diz «Categorias de **contrato**», «nenhum **contrato**

guardado», «**CONTRATOS** 2».

3.2. ⭐ **A palavra da categoria IPTU é «IPTU».** Não «carnê» — carnê é o bloco de boletos, e o papel

principal se chama outra coisa ainda. **«IPTU» é o que qualquer pessoa diria**, e é o nome da

própria categoria.

---

## 4. `upload.ts` — a ficha ganha o substantivo

4.1. **`FichaCategoria` ganha um campo:**

```ts

/** Como se chama UMA cadeia desta categoria, e várias. */

substantivo: { um: string; muitos: string };

```

4.2. **As três fichas:**

```ts

locacao:  { …, substantivo: { um: "contrato", muitos: "contratos" } },

franquia: { …, substantivo: { um: "contrato", muitos: "contratos" } },

iptu:     { …, substantivo: { um: "IPTU",     muitos: "IPTUs" } },

```

4.3. ⚠️ **Nada mais da ficha muda** — `label`, `usaPosicao`, `usaTipo` e `kindDoFinance` ficam

iguais.

4.4. **Uma função ajudante, no mesmo arquivo:**

```ts

/** «2 contratos», «1 IPTU» — a contagem com a palavra da categoria. */

export function contagemDaCategoria(perfil: PerfilContrato, n: number): string {

  const s = PERFIL_FICHA[perfil].substantivo;

  return `${n} ${n === 1 ? s.um : s.muitos}`;

}

```

---

## 5. Nível 1 — a legenda lista por categoria

5.1. Hoje: `RDP · 2 contratos · R$ 50.000,00/mês`.

5.2. **Passa a listar cada categoria que tem cadeia**, na ordem do `PERFIS`:

```

RDP · 2 contratos · 1 IPTU · R$ 63.415,57/mês

```

5.2.1. ⚠️ **Categoria sem cadeia não entra na lista.** Hoje só há locação, então a legenda continua

dizendo `RDP · 2 contratos · R$ 50.000,00/mês` — **o texto de hoje não pode mudar** enquanto não

existir IPTU guardado. **Confira isso no aceite.**

5.3. **A unidade sem nada muda de texto:** hoje diz `ARI · sem contrato guardado`. ⭐ **Passa a

dizer `ARI · nada guardado`** — porque uma unidade sem contrato pode perfeitamente vir a ter um

IPTU, e «sem contrato» descreve errado o vazio.

5.4. ⚠️ **A soma de dinheiro continua uma só**, com a mesma regra do `somaValores` (qualquer `null`

apaga o total). 🔴 **Está registrado e é de propósito:** quando o primeiro IPTU entrar, essa soma

passa a misturar aluguel e imposto. **Não invente separação de dinheiro por categoria neste

prompt.**

---

## 6. Nível 2 — a palavra da categoria, e o rótulo

6.1. **O rótulo da seção deixa de ser «Categorias de contrato» e passa a ser «Categorias».** ⭐ Nem

todas são contrato.

6.2. **A legenda de cada categoria usa a palavra dela**, via `contagemDaCategoria`:

| categoria | com cadeia | vazia |

|---|---|---|

| Locação | `2 contratos · R$ 50.000,00/mês` | `nenhum contrato guardado` |

| Franquia | `1 contrato · …` | `nenhum contrato guardado` |

| IPTU | `1 IPTU · R$ 13.415,57/mês` | **`nenhum IPTU guardado`** |

6.2.1. ⚠️ **O vazio também usa a palavra da categoria** — é ali que hoje está o erro mais visível,

com a linha «IPTU» dizendo «nenhum contrato guardado».

---

## 7. A faixa de resumo

7.1. Hoje as três caixas são **CONTRATOS · DOCUMENTOS · PARA CONFERIR**, e a primeira conta

**cadeias** enquanto a segunda conta **arquivos**.

7.2. **Passam a ser:**

| caixa | conta | sub-linha |

|---|---|---|

| **DOCUMENTOS** | cadeias (o que hoje é «Contratos») | `em 1 de 3 unidades` — só no nível 1, como hoje |

| **ARQUIVOS** | arquivos (o que hoje é «Documentos») | `31 páginas lidas` — igual |

| **PARA CONFERIR** | igual | igual |

7.3. ⭐ **É só troca de rótulo.** Nenhuma conta muda, nenhum número muda. `DOCUMENTOS 2 ·

ARQUIVOS 3 · 31 páginas lidas` é coerente: dois documentos guardados, três arquivos porque um tem

aditivo.

7.4. ⚠️ **A faixa é usada nos três níveis e não sabe de categoria** — ela soma o recorte que recebe.

**Não tente pôr a palavra da categoria nela.**

---

## O que não pode mudar

8. 🔴 **O nível 3 não é tocado.** A legenda do contrato (`Contrato 01/11/2024 · Aditivo 05/05/2025 ·

   23 páginas · R$ 38.000,00/mês`), os selos de posição e status, a lista que abre e o

   `<DocumentosDaCadeia />` ficam **idênticos**. **As palavras dos papéis são o próximo prompt.**

9. 🔴 **`ImportarContratoPanel.tsx`, `LegalMarcaBotao.tsx` e `cadastros.tsx` não são tocados.**

10. **Os três estados do nível 1** (carregando ≠ falhou ≠ vazio), o `validateSearch`, a segunda

    tranca do `ehPerfil`, «Unidade fora do seu acesso», `minhasUnidadesLegal`, `somaPendencias`,

    `somaConferiveis`, `somaValores`, `CorpoLinha`, `CLASSE_LINHA` e `RotuloLista` ficam iguais.

11. **O rótulo «Unidades» do nível 1 não muda.**

12. **Nada de banco.** As **21** policies (`23f0579add3738e6183b05c91d60b871`) e as **13**

    `legal_worker_*` (`ce6be47052259f7064adb715cb5edbd7`) saem intactas.

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. 🔴 **O texto de hoje NÃO pode mudar enquanto não houver IPTU guardado.** Em

       `/legal/contratos`, a linha da Rio das Pedras tem de continuar dizendo **exatamente**

       `RDP · 2 contratos · R$ 50.000,00/mês`. **Cole a legenda.**

    2. **Aricanduva e Taipas** passam a dizer `ARI · nada guardado` e `TAI · nada guardado`.

       **Cole as duas.**

    3. `?unidade=rdp` — o rótulo é **CATEGORIAS** (sem «de contrato»), a Locação diz

       `2 contratos · R$ 50.000,00/mês`, a Franquia diz `nenhum contrato guardado` e o **IPTU diz

       `nenhum IPTU guardado`**. **Cole as três legendas.**

    4. **A faixa** nos três níveis diz **DOCUMENTOS · ARQUIVOS · PARA CONFERIR**, com os mesmos

       números de antes: `2 · 3 · 13`, e `31 páginas lidas` embaixo de ARQUIVOS. **Cole a faixa.**

    5. 🔴 **O nível 3 está intacto:** `?unidade=rdp&categoria=locacao` continua com as duas linhas,

       as legendas com data e valor, os selos PRIMÁRIO e SECUNDÁRIO, e o clique que abre os

       documentos. **Diga o que você viu.**

    6. 🔴 **`/finance/cadastros` está intacto** — o painel de importar continua dizendo «Importar

       contrato», «Arraste o contrato aqui» e «Contrato / Aditivo / Anexo», nas Locações **e** nos

       IPTUs. **É de propósito neste prompt. Confirme que não mexeu.**

    7. `bun run build` e `bun run test` passam — cole o resumo.

    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **dois**.

---

## [2026-09-02T13:15:48Z] USUÁRIO · main:user#00000000003311#usr:W6BYMTTV

# Os papéis do documento saem da ficha, e a trava do principal deixa de ser a palavra «contrato»

1. **Escopo.** Três arquivos e uma migration:

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_documento_principal.sql` | **nova** — coluna `principal` e o índice único genérico |

   | `src/lib/legal/upload.ts` | os papéis, a ficha, e as funções que hoje cravam `"contrato"` |

   | `src/lib/legal/contratos.functions.ts` | o principal e a ordem da cadeia saem da coluna e da ficha |

   | `src/components/legal/ImportarContratoPanel.tsx` | o seletor de papel, o `insert` e a mensagem do índice |

   ⚠️ **Nenhum `types.ts` a mais do que o gerador fizer sozinho, nenhum pacote, nenhuma rota,

   nenhum componente novo.** Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **O `LegalMarcaBotao.tsx` NÃO é tocado.** O balão do M4 Finance vai continuar dizendo «Sem

   contrato no M4 Legal» mesmo num IPTU — **é feio e é de propósito**: mudar aquilo exige o `perfil`

   chegar ao `EstadoContrato`, e é o prompt seguinte. **Metade feito é pior que nomeado.**

---

## 3. 🔴 O defeito que este prompt fecha, medido no banco

```sql

CREATE UNIQUE INDEX legal_documentos_principal_uq

  ON public.legal_documentos (contrato_id) WHERE (papel = 'contrato');

```

**A trava de «um documento principal por cadeia» conhece uma palavra só.** Um IPTU cujo principal é

a **Notificação** não seria coberto: daria para subir **duas notificações na mesma cadeia** e o banco

não reclamaria.

⭐ **Alargar o índice para `in ('contrato','notificacao')` seria uma migration por categoria nova,

para sempre.** A saída é marcar o principal numa coluna e deixar o índice genérico.

⚠️ **Não há check em `legal_documentos.papel`** — ele é texto livre. Os papéis novos entram sem

constraint nenhuma.

---

## 4. A migration

```sql

alter table public.legal_documentos

  add column if not exists principal boolean not null default false;

-- O que hoje é papel 'contrato' é o principal da cadeia.

update public.legal_documentos set principal = true where papel = 'contrato';

drop index if exists public.legal_documentos_principal_uq;

create unique index legal_documentos_principal_uq

  on public.legal_documentos (contrato_id) where principal;

```

4.1. ⚠️ **A ordem importa:** preenche antes de criar o índice novo.

4.2. 🔴 **Se a ferramenta de migration recusar o `drop index`, PARE e diga.** Não invente contorno,

não crie um segundo índice com outro nome.

4.3. **Espero 2 linhas afetadas** pelo `update` — os dois documentos com papel `contrato`

(ACADEMIA e ESTACIONAMENTO). ⚠️ **Se der outro número, pare e diga.**

4.4. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora — **outra

conversa cria migrations neste mesmo projeto** — e **diga qual número usou**.

---

## 5. `upload.ts` — os papéis e a ficha

5.1. **A lista de papéis passa a cobrir todas as categorias:**

```ts

export const PAPEIS = ["contrato", "cof", "aditivo", "anexo",

                       "notificacao", "boleto", "comprovante"] as const;

export type PapelDoc = (typeof PAPEIS)[number];

export const PAPEL_LABEL: Record<PapelDoc, string> = {

  contrato: "Contrato", cof: "COF", aditivo: "Aditivo", anexo: "Anexo",

  notificacao: "Notificação", boleto: "Boleto", comprovante: "Comprovante",

};

```

5.2. **A ficha ganha dois campos:**

```ts

/** Os papéis que esta categoria aceita, na ordem em que o seletor os mostra. */

papeis: readonly PapelDoc[];

/** O papel que a cadeia exige para não ficar incompleta. */

papelPrincipal: PapelDoc;

```

```ts

locacao:  { …, papeis: ["contrato", "aditivo", "anexo"],                     papelPrincipal: "contrato" },

franquia: { …, papeis: ["cof", "contrato", "aditivo", "anexo"],              papelPrincipal: "contrato" },

iptu:     { …, papeis: ["notificacao", "boleto", "comprovante", "anexo"],    papelPrincipal: "notificacao" },

```

5.2.1. ⭐ **Na franquia a COF vem primeiro no seletor e NÃO é a principal.** São dois documentos

distintos: pela Lei 13.966/2019 a Circular de Oferta é entregue **10 dias antes** do contrato. A

ordem do seletor é cronológica; quem manda na cadeia é o contrato.

5.3. **As funções que hoje cravam `"contrato"` passam a receber a ficha ou o papel principal:**

| função | hoje | passa a ser |

|---|---|---|

| `podeEnviar(papeis)` | `p === "contrato"` | `podeEnviar(papeis, papelPrincipal)` |

| `papelPadrao(i, temVivo)` | índice 0 → `"contrato"`, resto → `"aditivo"` | recebe a ficha: índice 0 → `ficha.papelPrincipal`; resto → **o primeiro papel de `ficha.papeis` que não é o principal** |

| `decidirDepoisDaRemocao(restantes)` | `d.papel === "contrato"` | recebe `papelPrincipal` |

| `mensagemSeContratoPrincipalDuplicado` | casa `papel !== "contrato"` e o nome do índice | vira **`mensagemSePrincipalDuplicado`** — ver 5.4 |

5.3.1. ⚠️ **Procure QUALQUER outro lugar que compare com a string `"contrato"`** e diga o que

encontrou. **Não deixe nenhum para trás e não conserte nada fora do escopo sem avisar.**

5.4. **A mensagem do índice passa a usar os rótulos da ficha:**

> «Esta cadeia já tem **Notificação** — marque este arquivo como **Boleto** ou **Anexo**.»

5.4.1. ⚠️ **O detector casa pelo nome do índice `legal_documentos_principal_uq`**, que continua o

mesmo. Reaproveite o `ehViolacaoUnica`.

5.5. ⭐ **Os textos de estado da cadeia passam a ser NEUTROS, não parametrizados.**

Hoje: `«Esta locação já tem contrato lido»`, `«Lendo o contrato»`,

`«Contrato na fila de leitura»`, e a área de soltar diz `«Arraste o contrato aqui…»`.

**Passam a ser:**

| onde | novo texto |

|---|---|

| `blocoEstadoCadeia` · lido/conferido | **«Já tem documento lido»** |

| `blocoEstadoCadeia` · lendo | **«Lendo os documentos»** |

| `blocoEstadoCadeia` · recebido | **«Na fila de leitura»** |

| `blocoEstadoCadeia` · erro | «Falha ao ler» — **igual** |

| `textoAreaSoltar`, cadeia nova | **«Arraste o documento aqui ou clique para escolher»** |

| `textoAreaSoltar`, cadeia viva | **«Solte aqui outro documento desta cadeia»** |

5.5.1. ⭐ **Por que neutro em vez de por categoria:** em português o gênero muda com a palavra — «o

contrato lido», «a notificação lida». Um template por categoria carregaria concordância, e

concordância errada é pior que texto genérico. **Onde o texto pode ser neutro, neutro ganha.**

5.5.2. ⚠️ **As frases de detalhe não mudam** — `«2 documentos, 23 páginas»` e o link

«abrir no M4 Legal» ficam iguais.

---

## 6. `contratos.functions.ts`

6.1. **O `select` de `legal_documentos` do `listContratos` ganha `principal`.**

6.2. **O principal da cadeia passa a sair da coluna:**

```ts

const principal = meus.find((d) => d.principal) ?? meus[0];

```

⭐ **Some o `d.papel === "contrato"`.**

6.3. **A ordem da cadeia passa a ser:** o principal primeiro; depois a ordem dos papéis na ficha da

categoria; depois `data_documento` crescente (sem data vai para o fim); e `ordem` como desempate.

```ts

const pesoPapel = (papel: string, perfil: PerfilContrato) => {

  const i = PERFIL_FICHA[perfil].papeis.indexOf(papel as PapelDoc);

  return i < 0 ? 99 : i;

};

```

⚠️ **Papel desconhecido vai para o fim (99), não para o começo.** Um documento com papel que a ficha

não prevê não pode furar a fila.

6.4. ⚠️ **`listEstadoPorExtra`, `fichaDoContrato`, `listDocumentos` e todo o resto do arquivo não

mudam.**

---

## 7. `ImportarContratoPanel.tsx`

7.1. **O seletor de papel sai da ficha:**

```tsx

{ficha.papeis.map((p) => <option key={p} value={p}>{PAPEL_LABEL[p]}</option>)}

```

⚠️ **Some o `<option value="contrato">Contrato</option>` escrito à mão.**

7.2. **O `insert` de `legal_documentos` grava a coluna nova:**

```ts

principal: papel === ficha.papelPrincipal,

```

7.3. ⚠️ **As chamadas de `podeEnviar`, `papelPadrao` e `decidirDepoisDaRemocao` passam a mandar a

ficha ou o `papelPrincipal`**, conforme o 5.3.

7.4. ⚠️ **O aviso de cadeia sem principal muda de palavra:** hoje diz «Nenhum arquivo marcado como

Contrato… sem contrato principal». **Passa a nomear o papel da categoria:** «Nenhum arquivo marcado

como **Notificação**… a cadeia fica registrada como **sem o documento principal**».

7.5. 🔴 **Nada mais do painel muda:** a conferência de cadeia existente, o SHA-256 um a um, o aviso

de duplicado, o «Enviar assim mesmo», a ordem dos arquivos, os campos de Posição/Tipo/Descrição, o

rollback e as mensagens de erro ficam **idênticos**.

---

## O que não pode mudar

8. 🔴 **`LegalMarcaBotao.tsx` e `marcaLegal()` não são tocados** — o balão continua com as palavras

   de hoje. É o próximo prompt.

9. 🔴 **`cadastros.tsx` não é tocado.**

10. **A árvore (`contratos.tsx`) não é tocada** — as palavras dela são o L66, já no ar. ⚠️ **Mas o

    `PAPEL_LABEL` é usado lá** para a etiqueta do documento aberto; ele continua funcionando porque

    ganhou chaves, não perdeu.

11. **`legal_documentos_sha_uq`, `legal_documentos_ordem_uq`, `legal_documentos_fila` e

    `legal_documentos_data_ck` ficam intactos.**

12. **As 21 policies (`23f0579add3738e6183b05c91d60b871`) e as 13 `legal_worker_*`

    (`ce6be47052259f7064adb715cb5edbd7`) saem intactas** — coluna nova não muda policy. **Confira e

    cole os dois md5.**

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration**, e o estado do banco:

       ```sql

       select papel, principal, count(*) from public.legal_documentos group by 1,2 order by 1;

       select indexdef from pg_indexes where indexname = 'legal_documentos_principal_uq';

       ```

       Espero `contrato/true/2`, `aditivo/false/1`, e o índice **`WHERE principal`**.

    2. 🔴 **O índice morde.** Rode e diga o que aconteceu — **espero ERRO nos dois caminhos**:

       ```sql

       do $$

       begin

         update public.legal_documentos set principal = true

          where papel = 'aditivo';

         raise exception 'FALHOU: passou, o indice NAO mordeu';

       exception when unique_violation then

         raise exception 'OK: o indice mordeu';

       end $$;

       ```

       ⚠️ **Os dois caminhos levantam exceção de propósito — nada é gravado.** Depois **releia a

       tabela** e confirme que continua `aditivo/false`.

    3. **Cole a `PERFIL_FICHA` inteira** e o `PAPEL_LABEL`.

    4. **Cole todos os lugares onde a string `"contrato"` ainda aparece** em `upload.ts` e

       `contratos.functions.ts` depois da mudança, e diga por que cada um continua.

    5. **Na tela, Locações → ACADEMIA → «Adicionar aditivo ou anexo»:** o seletor de papel oferece

       **Contrato · Aditivo · Anexo**, a área de soltar diz **«Solte aqui outro documento desta

       cadeia»**, e o bloco azul diz **«Já tem documento lido · 2 documentos, 23 páginas»**.

       **Cole os três textos.**

    6. ⭐ **Na tela, IPTUs → ACADEMIA → «Importar contrato»:** o seletor oferece **Notificação ·

       Boleto · Comprovante · Anexo**, e a área de soltar diz **«Arraste o documento aqui ou clique

       para escolher»**. **Cole os dois.**

    7. ⚠️ **Confirme que você NÃO enviou arquivo nenhum.**

    8. 🔴 **Teste do contrário:** a árvore `/legal/contratos` está idêntica nos três níveis, e o

       balão do M4 Legal no cartão de locação continua com os textos de hoje. **Diga o que viu.**

    9. **Os dois md5 do item 12**, colados.

    10. `bun run build` e `bun run test` passam — cole o resumo.

    11. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **seis**: a migration, os dois de `meta/`, o `upload.ts`, o

        `contratos.functions.ts` e o `ImportarContratoPanel.tsx`.

---

## [2026-09-02T14:29:18Z] USUÁRIO · main:user#00000000003316#usr:U3EHZ3O4

# A última palavra «contrato» cravada — e ela marca todo IPTU como incompleto

1. **Escopo.** Dois arquivos:

   | arquivo | o que muda |

   |---|---|

   | `src/components/legal/ImportarContratoPanel.tsx` | a linha que decide se o principal entrou; o `select` da cadeia; o portão do arquivo |

   | `src/lib/legal/contratos.functions.ts` | o erro da consulta de perfil deixa de ser engolido |

   ⚠️ **Nenhuma migration, nenhum `upload.ts`, nenhum `types.ts`, nenhum pacote, nenhum

   componente novo, nenhuma tela nova.** Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **O L67 está no ar e está certo em quase tudo** — medi: a coluna `principal`, o índice

   genérico (e ele morde), o seletor do IPTU dizendo **Notificação · Boleto · Comprovante · Anexo**,

   o da locação dizendo **Contrato · Aditivo · Anexo**, os textos neutros, a árvore intacta. **Este

   prompt conserta uma linha que ficou para trás e duas consultas que engolem erro.**

---

## 3. 🔴 O defeito, com a consequência medida

3.1. Em `ImportarContratoPanel.tsx`, depois do envio:

```ts

const inseriuPrincipal = papeisInseridos.includes("contrato");

try {

  if (inseriuPrincipal && !cadeiaTemPrincipal) await gravarPendencia(contratoId, false);

  else if (!cadeiaTemPrincipal) await gravarPendencia(contratoId, true);

} catch (e) { … }

if (inseriuPrincipal) setCadeiaTemPrincipal(true);

```

3.2. **O que acontece quando a primeira Notificação de IPTU sobe:**

- `papeisInseridos = ["notificacao"]` → `inseriuPrincipal` = **false**

- cai no `else if` → grava `ficha.pendencias.sem_contrato_principal = **true**`

- 🔴 **A cadeia nasce marcada como «sem documento principal» com o documento principal dentro dela.**

3.3. ⭐ **E a marca nunca sai.** Só some quando alguém subir um arquivo com papel literal

`contrato` — que o seletor do IPTU **não oferece mais**. **É uma pendência falsa e permanente,

impossível de limpar pela tela.**

3.4. ⚠️ **Ela é lida em três lugares:** `temPendenciaSemPrincipal` alimenta

`LinhaContrato.semContratoPrincipal` (o selo da árvore), `EstadoContrato.semContratoPrincipal` (o

`badge` âmbar do balão do M4 Finance) e o `gritaPorLeitura` do `marcaLegal`. **Todo IPTU passaria a

gritar.**

3.5. 🔴 **E o pior é a contradição na mesma tela:** o aviso *antes* de enviar já usa a ficha e está

certo — com a Notificação marcada ele **não** aparece. Aí a pessoa envia, a tela não reclama de

nada, e o banco grava o contrário. **A tela e o banco discordam em silêncio.**

---

## 4. A correção — e por que ela é uma função, não uma string

4.1. ⭐ **A pergunta «esta lista tem o principal?» já tem função, testada, no `upload.ts`:**

```ts

export function podeEnviar(papeis: PapelDoc[], papelPrincipal: PapelDoc): boolean

```

4.2. **O bug existiu porque a mesma pergunta foi feita duas vezes — uma com a função, outra com a

string.** Então a correção não é trocar `"contrato"` por `fichaPapeis.papelPrincipal`: é **parar de

fazer a pergunta duas vezes**.

```ts

const inseriuPrincipal = podeEnviar(papeisInseridos, fichaPapeis.papelPrincipal);

```

4.3. ⚠️ **`podeEnviar` já está importado neste arquivo.** Não crie função nova, não mude o

`upload.ts`.

4.4. ⚠️ **O comentário acima da linha diz «Cadeia sem o contrato original fica marcada».**

**Reescreva:** «Cadeia sem o documento principal da categoria fica marcada; a chegada dele limpa a

pendência.»

---

## 5. A cadeia existente ainda pergunta pelo papel, não pela coluna

5.1. No `useEffect` que confere a cadeia:

```ts

supabase.from("legal_documentos").select("papel, sha256").eq("contrato_id", cadeia.id)

…

principal: docs.some((d) => d.papel === fichaPapeis.papelPrincipal),

```

5.2. ⚠️ **Duas fontes para o mesmo fato.** O `contratos.functions.ts` já lê a **coluna**

(`meus.find((d) => d.principal)`); só este painel ainda deduz do papel. Hoje elas concordam porque a

migration preencheu as duas — **mas a coluna é a fonte, e quem tem fonte não deduz.**

5.3. **Passa a ser:**

```ts

.select("papel, sha256, principal")

…

principal: docs.some((d) => d.principal),

```

5.3.1. ⚠️ **O tipo local `Array<{ papel: string; sha256: string | null }>` aparece DUAS vezes** neste

`useEffect` — no `return` do caminho vazio e no cast do `docsRes.data`. **Acerte os dois** com

`principal: boolean`.

---

## 6. Sem categoria, o painel para de fingir que sabe

6.1. Hoje:

```ts

const fichaPapeis = ficha ?? PERFIL_FICHA.locacao;

```

6.2. ⚠️ **Isto não é regressão do L67 e não deixa enviar nada** — o `liberado` já exige `!!ficha`, e

o aviso «Este tipo de cadastro ainda não tem categoria no M4 Legal» aparece. **Mas o `podeEscolherArquivo`

não olha a ficha**, então dá para soltar arquivos, ver o SHA rodar, e ler um seletor dizendo

**Contrato · Aditivo · Anexo** num cadastro que não tem categoria nenhuma. **Palavra emprestada

mentindo, e o botão morto no fim.**

6.3. **Um booleano fecha:**

```ts

const podeEscolherArquivo = !conferindoCadeia && !enviando && !!ficha;

```

6.4. ⭐ **Aí sim o `?? PERFIL_FICHA.locacao` vira o que o comentário promete:** um valor que existe

para o TypeScript e que **nenhum caminho de tela alcança**. ⚠️ **Ajuste o comentário para dizer

isso** — «sem categoria o painel não aceita arquivo nem envia».

---

## 7. `contratos.functions.ts` — o erro engolido

7.1. Em `removerDocumento`:

```ts

const { data: perfilDaCadeia } = await context.supabase

  .from("legal_contratos").select("perfil").eq("id", doc.contrato_id).maybeSingle();

const perfil: PerfilContrato = ehPerfil(perfilDaCadeia?.perfil) ? perfilDaCadeia.perfil : "locacao";

```

7.2. 🔴 **O erro não é lido.** Se a consulta falhar num IPTU, o perfil vira `locacao`, o principal

vira `contrato`, e apagar um Boleto marca a cadeia como sem principal **com a Notificação lá

dentro**. **É o mesmo defeito do item 3, entrando por outra porta.**

7.3. **A correção é ler o erro E subir a consulta.** Hoje ela roda **depois** de o arquivo e a linha

já terem sido apagados — lançar ali deixaria a ficha desatualizada com o estrago já feito.

**Mova a leitura do perfil para logo depois do `if (doc.ocr_status === "rodando")`, antes do

`storage.remove`,** e faça o erro ser fatal:

```ts

const { data: cadeia, error: erroPerfil } = await context.supabase

  .from("legal_contratos").select("perfil").eq("id", doc.contrato_id).maybeSingle();

if (erroPerfil) throw new Error(`Não consegui ler a categoria da cadeia: ${erroPerfil.message}. Nada foi removido.`);

if (!cadeia) throw new Error("Cadeia não encontrada. Nada foi removido.");

const perfil: PerfilContrato = ehPerfil(cadeia.perfil) ? cadeia.perfil : "locacao";

```

7.3.1. ⚠️ **O `import` dinâmico do `upload.ts` tem de subir junto** — `ehPerfil` passa a ser usado

antes. O `decidirDepoisDaRemocao`, o `fichaComPendencia` e o `PERFIL_FICHA` podem vir no mesmo

`import`, no lugar novo.

7.3.2. ⭐ **O `?? "locacao"` sobrevivente agora é só a segunda tranca do `ehPerfil`** — o check

`legal_contratos_perfil_ck` já garante o valor no banco. **Mantenha.**

---

## O que não pode mudar

8. 🔴 **`upload.ts` não é tocado.** `PAPEIS`, `PAPEL_LABEL`, `PERFIL_FICHA`, `podeEnviar`,

   `papelPadrao`, `papelSecundario`, `decidirDepoisDaRemocao`, `mensagemSePrincipalDuplicado`,

   `blocoEstadoCadeia` e `textoAreaSoltar` ficam **exatamente** como estão. **Eu conferi todos eles

   linha a linha e estão certos.**

9. 🔴 **`LegalMarcaBotao.tsx` e `marcaLegal()` continuam intocados** — o balão do IPTU segue dizendo

   «Sem contrato no M4 Legal». É feio, é de propósito, e é o próximo prompt.

10. 🔴 **Nada de banco.** Nenhuma migration, nenhum índice, nenhuma policy. A coluna `principal` e o

    `legal_documentos_principal_uq` já estão certos — **eu testei que o índice morde**.

11. **`cadastros.tsx`, a árvore `contratos.tsx`, `listContratos`, `listEstadoPorExtra`,

    `fichaDoContrato`, `listDocumentos` e `reenviarParaLeitura` não mudam.**

12. **O resto do `ImportarContratoPanel` fica idêntico:** o SHA-256 um a um, o aviso de duplicado, o

    «Enviar assim mesmo», o rollback, a ordem dos arquivos, os campos de Posição/Tipo/Descrição.

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Cole a linha do `inseriuPrincipal`** depois da mudança, e o comentário reescrito.

    2. ⭐ **Procure `"contrato"` como string literal de comparação em TODO o `src/` e cole o que

       sobrou**, dizendo por que cada um continua. ⚠️ **`sem_contrato_principal` é chave de JSON

       gravada no banco e NÃO muda. `temContratoVivo` é nome de variável e NÃO muda.** Espero que

       depois desta correção **não sobre nenhuma comparação de papel**.

    3. **Cole o `select` e a linha `principal:` do `useEffect`**, e diga onde estavam os **dois**

       tipos locais que você acertou.

    4. **Liste TODO lugar do `src/` que faz `.from("legal_documentos").insert`** — quero saber se

       existe outro insert que precisaria gravar a coluna `principal` e não grava. **Se houver, NÃO

       conserte: diga qual é.**

    5. 🔴 **Na tela, IPTUs → ACADEMIA → «Importar contrato»:** solte um PDF qualquer **sem enviar**,

       confirme que o seletor mostra **Notificação** por padrão e que **não aparece** o aviso âmbar

       «Nenhum arquivo marcado como…». **Depois clique Cancelar.** ⚠️ **NÃO clique «Enviar para

       leitura».** Diga o que viu.

    6. **Na tela, Locações → ACADEMIA:** o balão continua «Conciliado com o contrato · 4 de 4

       conferem · 2 documentos · 23 páginas», e o painel continua «Já tem documento lido ·

       2 documentos, 23 páginas» com o seletor **Contrato · Aditivo · Anexo** em **Aditivo**.

       **Cole os textos.**

    7. **Um cadastro sem categoria** — Despesas Fixas, Investimentos ou Financiamentos, se algum

       deles tiver o botão do M4 Legal. **Se nenhum tiver, diga que não tem e pule.** Se tiver: a

       área de soltar tem de estar **desabilitada**, com o aviso «Este tipo de cadastro ainda não tem

       categoria no M4 Legal». **Diga o que viu.**

    8. **Cole o trecho novo do `removerDocumento`**, mostrando que a leitura do perfil está **antes**

       do `storage.remove` e que o erro lança.

    9. 🔴 **A árvore `/legal/contratos` está idêntica:** nível 1 com

       `DOCUMENTOS 2 · ARQUIVOS 3 · 31 páginas lidas · PARA CONFERIR 13 de 23` e

       `RDP · 2 contratos · R$ 50.000,00/mês`; nível 3 de `?unidade=rdp&categoria=locacao` com

       `Contrato 01/11/2024 · Aditivo 05/05/2025 · 23 páginas · R$ 38.000,00/mês`. **Cole as duas.**

    10. **O banco não mudou:**

```sql

        select papel, principal, count(*) from public.legal_documentos group by 1,2 order by 1;

```

        Espero `aditivo/false/1` e `contrato/true/2`. **Cole.**

    11. `bun run build` e `bun run test` passam — cole o resumo.

    12. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **dois**.

---

## [2026-09-02T16:10:51Z] USUÁRIO · main:user#00000000003321#usr:IZQ7IZSP

Build autocontido — não altere nada além do descrito. Se algo fora da tabela de escopo precisar mudar, PARE e diga; não faça.

# Escopo

| Arquivo | Limite |
|---|---|
| `src/lib/care/invite.functions.ts` | `sendInviteEmail`, `createCareInvite`, `authorizeCareInvite`, `resendCareInvite`. Nada mais no arquivo. |
| migração SQL (banco) | 6 colunas novas em `care_invites` + reescrita de `tg_care_finalize_invite` + 1 função nova `care_authorize_invite_only`. Nada mais. |
| `src/components/care/CareIdentityHeader.tsx` | Só a lista de convites (~1758-1795) e o `onError` do dialog "Novo convite" (~900-940). Não mexa em mais nada deste arquivo. |
| `src/routes/api/public/resend-webhook.ts` | Só acrescentar o casamento com `care_invites`. O caminho do `finance_emails` fica byte a byte igual. |

**NÃO tocar, nome por nome:** `care_accept_invites_for_user` (a função SQL — fica idêntica), `src/lib/shared/inviteEmail.ts`, `src/lib/modules/registry.ts`, `src/lib/finance/email/send.server.ts`, `handle_new_user`, qualquer policy/RLS, qualquer rota, `src/components/app/AppShell.tsx`, `src/router.tsx`, `src/routes/__root.tsx`. Nenhum dado de produção pode ser alterado (nenhum INSERT/UPDATE/DELETE em linha existente).

**Teste:** se precisar de teste novo, o único caminho permitido é `src/lib/care/invite.functions.test.ts`. Qualquer outro arquivo de teste está fora do escopo.

**NÃO publique.** Só build.

# O problema, com o caso real

Convite do Care para `[e-mail redigido]` (João Batista, técnico, Rio das Pedras), hoje 02/09:

```
care_invites  criado 15:22:18.702  →  status 'accepted' em 15:22:19.404   (0,7 segundo depois)
auth.users    criado 15:22:19.408  →  encrypted_password = '' (vazio)
                                      email_confirmed_at = null
                                      last_sign_in_at   = null
care_user_roles: papel 'tecnico' em Rio das Pedras criado 15:22:19.404
```

**Ninguém clicou em nada.** O `generateLink({type:"invite"})` dentro de `sendInviteEmail` **cria a conta em `auth.users`** só para montar a URL. Isso dispara `on_auth_user_created → handle_new_user →` INSERT em `profiles` `→ care_finalize_invite`, que casa por e-mail com o convite `status='sent'`, **cria o papel e marca o convite como aceito**. O convite se consome no ato da criação.

Três consequências medidas:

1. A pessoa aparece na lista de membros como se tivesse aceitado — sem nunca ter confirmado o e-mail nem logado.
2. O botão **Reenviar** fica inutilizável, porque `resendCareInvite` exige `status === 'sent'` e o convite já virou `'accepted'`.
3. Não é caso isolado: `[e-mail redigido]` (hoje 14:33) e `[e-mail redigido]` (10/08) têm exatamente o mesmo carimbo — aceito em menos de 1 segundo, e-mail nunca confirmado, nunca logou. **Desde 10/08 nenhum convite do Care foi aceito por um humano.**

Segundo defeito, independente: **o status `'sent'` mente.** `care_mark_invite_sent` roda ANTES de `sendInviteEmail`. Se o Resend devolver 4xx/5xx, se a `RESEND_API_KEY` sumir ou se a rede cair, o convite fica "enviado" na tela e nenhum e-mail saiu. E o Care **não registra envio em lugar nenhum** — sem `resend_id`, sem erro, sem `sent_at`. Hoje a única forma de saber se um convite saiu foi abrir o painel do Resend na mão. O Finance já faz certo (`finance_emails` com `status`, `resend_id`, `erro` em todos os caminhos); o Care não usa esse caminho.

# O que fazer

## 1. Banco — colunas de registro de envio

```sql
alter table public.care_invites
  add column if not exists sent_at        timestamptz,
  add column if not exists resend_id      text,
  add column if not exists send_error     text,
  add column if not exists status_entrega text,
  add column if not exists entrega_em     timestamptz,
  add column if not exists entrega_motivo text;

create index if not exists care_invites_resend_id_idx on public.care_invites(resend_id);
```

Espelham o `finance_emails` de propósito — mesma semântica, mesmos nomes.

## 2. Banco — matar o auto-aceite no `tg_care_finalize_invite`

Reescreva a função com uma guarda no topo. **Não apague a função nem o trigger** — só acrescente a guarda; o corpo que concede o papel continua igual.

```sql
-- no topo, antes do FOR:
declare u record;
...
select email_confirmed_at, last_sign_in_at, encrypted_password
  into u from auth.users where id = NEW.id;

if u.email_confirmed_at is null
   and u.last_sign_in_at is null
   and coalesce(u.encrypted_password, '') = ''
then
  -- conta criada apenas para gerar o link do convite: ninguém aceitou nada ainda.
  -- O papel entra no login real, via care_accept_invites_for_user.
  return NEW;
end if;
```

**A razão de cada perna da condição** — as três precisam ser verdadeiras ao mesmo tempo:

| Caminho | `encrypted_password` | `email_confirmed_at` | Resultado |
|---|---|---|---|
| `createCareInviteAccount` (e-mail + senha) | preenchido | pode ser null | **concede** (passa pela 1ª perna) |
| Google | vazio | preenchido no ato | **concede** (passa pela 2ª perna) |
| `generateLink({type:"invite"})` — a conta fantasma | vazio | null | **pula** |

Quem pula a guarda não fica sem papel: `care_accept_invites_for_user` já roda no `beforeLoad` do `index.tsx` a cada login e casa por e-mail com convite `'sent'`. É justamente por isso que o convite precisa **continuar** `'sent'` depois de gerar o link — e agora vai continuar.

## 3. Banco — `care_authorize_invite_only`

`care_authorize_invite` grava `status='sent'` junto com a autorização, o que impede autorizar-depois-enviar. Crie ao lado (SECURITY DEFINER, mesmo `search_path`, mesma checagem de permissão da original):

```sql
-- autoriza sem marcar enviado; o 'sent' passa a ser responsabilidade do care_mark_invite_sent
create or replace function public.care_authorize_invite_only(_invite_id uuid)
returns care_invites ...
  update public.care_invites
     set authorized_by = auth.uid(), authorized_at = now()
   where id = _invite_id and status = 'pending_auth'
   returning * into r;
```

**Não apague `care_authorize_invite`.** Ela sai de uso no código, mas fica no banco.

## 4. `sendInviteEmail` — nunca mais lançar, sempre registrar

Assinatura nova: `sendInviteEmail(email, inviteId): Promise<{ ok: boolean; resendId?: string; error?: string }>`. **Ela não lança em nenhum caminho.** Todo caminho grava em `care_invites`:

- sucesso → `sent_at = now()`, `resend_id = <id do Resend>`, `send_error = null`
- falha (generateLink, magiclink, `RESEND_API_KEY` ausente, 4xx/5xx, exceção de rede) → `send_error = <mensagem>`, `sent_at` **intocado**

Duas correções de ordem dentro dela:

- **Cheque a `RESEND_API_KEY` ANTES do `generateLink`.** Hoje a chave é lida depois, então uma chave ausente já criou a conta em `auth.users` e rodou o token do Supabase à toa.
- No fallback magiclink, passe `data: { care_invite_id: inviteId }` junto com o `redirectTo` — hoje esse metadata se perde.

Leia o `id` da resposta do Resend (`(await res.json()).id`) — é ele que fecha o laço com o webhook.

## 5. Ordem: enviar primeiro, marcar depois

Em **`createCareInvite`**: insere `pending_auth` → se `!needsAuth`, chama `sendInviteEmail` → **só se `ok`** chama `care_mark_invite_sent`. Se falhou, o convite fica `pending_auth` com `send_error` preenchido, e a server fn retorna `{ ok: true, email_ok: false, email_error }`.

Em **`authorizeCareInvite`**: troque `care_authorize_invite` por `care_authorize_invite_only` → `sendInviteEmail` → `care_mark_invite_sent` só se `ok`. Mesmo retorno.

Em **`resendCareInvite`**: a trava vira "reenviável = não aceito e não cancelado". Aceite `status === 'sent'` **ou** (`status === 'pending_auth'` e `authorized_by is not null`). Depois de `ok`, chame `care_mark_invite_sent` (no-op se já era `'sent'`).

Nenhuma das três lança por causa de e-mail. Quem decide a cara do erro é a UI.

## 6. UI — a lista de convites para de mentir

No `CareIdentityHeader.tsx`, em cada convite da lista:

- `sent_at` preenchido e sem `send_error` → "enviado às HH:mm"
- `send_error` preenchido e `sent_at` vazio → chip **vermelho** "e-mail não saiu" + o texto do erro + botão **Reenviar** habilitado
- `status_entrega` preenchido → chip "entregue" / "falhou: <motivo>" ao lado

E no dialog "Novo convite": quando a resposta vier com `email_ok: false`, o toast é **de erro** e diz o `email_error` — não o toast verde de sucesso.

## 7. Webhook — fechar o laço do Care

Em `resend-webhook.ts`, depois da tentativa de casar em `finance_emails`: se nenhuma linha casou, tente `care_invites` pelo mesmo `resend_id` e grave `status_entrega` / `entrega_em` / `entrega_motivo` com a mesma semântica já usada no Finance. O caminho do `finance_emails` **não muda**.

# O que não pode mudar

- `care_accept_invites_for_user` — idêntica, caractere por caractere.
- O corpo do `tg_care_finalize_invite` que concede o papel — só ganha a guarda no topo.
- `buildInviteEmail` — assunto, HTML, texto, botão: tudo igual.
- Remetente e `reply_to`: `M4 Care <care@m4gestaofitness.com.br>`, reply para o convidante.
- `finance_emails` e `src/lib/finance/email/send.server.ts` — intocados.
- Nenhuma linha existente de `care_invites`, `care_user_roles`, `profiles` ou `auth.users` pode ser alterada por este build.
- Permissão: quem podia convidar/autorizar continua exatamente igual.

# Aceite

Não escreva que testou o que não deu para testar; prefiro o item em branco com a razão.

1. `bun run build` — exit 0. `bun run test` — nº de testes que passaram, e diga se algum teste existente precisou mudar (se precisou, qual e por quê).
2. Cole a saída de `select column_name from information_schema.columns where table_name='care_invites' order by ordinal_position;` — as 6 colunas novas têm de aparecer.
3. Cole o `pg_get_functiondef` do `tg_care_finalize_invite` novo, com a guarda visível.
4. Cole o bloco de `createCareInvite` que prova que `sendInviteEmail` roda **antes** de `care_mark_invite_sent`.
5. Cole o trecho de `sendInviteEmail` que grava `send_error` no caminho de falha do Resend.
6. **Teste do contrário:** cole o `pg_get_functiondef` de `care_accept_invites_for_user` e confirme que está idêntica à de antes. Cole `select count(*) from care_user_roles;` e `select count(*) from care_invites;` — os dois números têm de ser os mesmos de antes do build.
7. Uma linha por arquivo dizendo o que ele recebeu.
8. `git diff --stat` (sei que vem vazio no sandbox — a conferência de escopo eu faço de fora, pelo `get_diff`).

---

## [2026-09-02T19:23:21Z] USUÁRIO · main:user#00000000003326#usr:TWBHICHD

# O QR que trava na seleção de unidade

1. Escopo: dois arquivos, e cada um só recebe o que sua parte descreve.

   | arquivo                                        | itens      |

   |------------------------------------------------|------------|

   | src/routes/care.equipamentos.tsx               | 3, 4, 5, 6 |

   | src/components/care/CareUnitSelector.tsx       | 7          |

   Nenhum outro arquivo, em nenhuma hipótese. Em particular NÃO altere

   src/components/care/careUnitStore.ts, src/routes/care.m.$code.tsx,

   package.json, nem nada de Finance, Legal ou Supply. Nenhuma tabela, policy,

   RPC, migration ou bucket. Se algo fora destes dois arquivos precisar mudar,

   PARE e diga em vez de fazer.

2. O problema, com o caso real. Escaneando o QR da máquina RDP002 (Cadeira

   Extensora, id 144dd03a-d708-4116-bda5-b60537f685d5, unidade Rio das Pedras

   374810a6-8c97-49e4-9a81-d00dec7764ba) e tocando em "Reportar problema", o app

   navega para /care/equipamentos?mid=…&mcode=RDP002&report=1.

   O efeito de deep-link (linhas 910-943) roda por inteiro e com sucesso:

   resolve a máquina, troca a unidade e abre o ReportProblemDialog. Mas na

   PRIMEIRA VISITA DO DIA o portão de unidade também está de pé, e o

   CareUnitSelector é `fixed inset-0 z-[80]` opaco, enquanto o dialog é z-50.

   Resultado medido na tela: o formulário existe e está correto, escondido atrás

   do seletor.

   Pior: o ReportProblemDialog é um Radix modal, que põe `pointer-events: none`

   no document.body. O seletor está fora do dialog e herda isso. Medido:

   getComputedStyle(document.body).pointerEvents === "none", a linha "Rio das

   Pedras" do seletor também "none", e document.elementFromPoint no centro dela

   NÃO devolve o seletor. O usuário vê "Escolha a unidade", toca, e nada

   acontece — e o toque atravessa para o formulário invisível, marcando

   sintomas. A única saída é recarregar sem os parâmetros.

   A causa: na linha 933 o efeito troca a unidade com

   setOccurrencesUnitId(unit.id), que é globalUnit.setUnit → setCareUnit, o

   setter LEGADO, que grava unitId e deixa chosenAt intacto. O portão depende

   exclusivamente de chosenAt (needsSelection = !chosenToday para admin/GG).

   Quem marca o dia é pickCareUnit, via globalUnit.pickUnit — que o deep-link

   nunca chama.

3. Troque o setter, SÓ na chamada da linha 933.

```tsx

   // era

   setOccurrencesUnitId(unit.id);

   // fica

   globalUnit.pickUnit(unit.id);

```

   NÃO altere a definição de setOccurrencesUnitId na linha 895. Ela é usada em

   outros três lugares — linha 1204 (goOccurrences da home), 1208

   (openMachineFicha) e 1299 (o trocador de unidade dentro da aba Ocorrências) —

   e nesses casos a troca de unidade NÃO é uma escolha do dia. Trocar a

   definição faria toda navegação para Ocorrências satisfazer o portão em

   silêncio. Do mesmo modo, não encoste em setMapUnitId (linha 894).

   A razão de pickUnit aqui: o QR identifica a unidade de forma explícita e

   inequívoca, então ele é uma escolha de unidade tão válida quanto tocar na

   lista.

4. Suprima o portão enquanto houver deep-link pendente. Na condição da linha

   1072, deixe de renderizar o seletor quando a URL trouxer mcode ou mid:

```tsx

   {globalUnit.needsSelection && !searchParams?.mcode && !searchParams?.mid && (

     <CareUnitSelector … />

   )}

```

   Isto é cinto de segurança, não a correção: o efeito das linhas 910-943 só

   roda depois de unitsQ.data e machinesQ.data chegarem, e entre a identidade

   carregar e os dados chegarem o portão já está de pé com chosenAt nulo. Sem

   esta guarda, a armadilha ainda se arma nessa janela.

5. Preserve o report no round-trip do login. Nas linhas 430-441 do beforeLoad,

   mid e mcode entram no qs e no objeto de search; report não — e validateSearch

   (linha 424) já o aceita. Acrescente-o nos dois lugares, do mesmo jeito que os

   outros dois, para que quem escaneia deslogado volte no formulário e não na

   ficha.

6. Inclua o report na chave do mcodeHandledRef. Linha 913,

   `const key = mid ?? mcode;` — passe a compor a chave também com o report (por

   exemplo `${mid ?? mcode}|${searchParams?.report ?? ""}`). Sem isso, navegar

   para a MESMA máquina uma segunda vez com report=1, sem desmontar o

   componente, sai pela guarda da linha 914 e o formulário nunca abre. É o

   caminho "abrir no app" e depois "reportar" a partir da mesma página do QR.

7. Rede de segurança no seletor. Em src/components/care/CareUnitSelector.tsx, a

   div raiz é hoje:

```tsx

   <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#14120f] text-stone-100">

```

   Acrescente `pointer-events-auto` a essa classe. Motivo: se algum caminho

   futuro voltar a renderizar o portão com um Radix modal aberto, o

   `pointer-events: none` que o Radix põe no body deixa de travar o seletor — o

   resultado passa a ser feio (duas coisas empilhadas) em vez de travado (nada

   responde). Não mude mais nada neste arquivo: nem o z-[80], nem as cores, nem

   as linhas, nem o useCareUnitCounts. ANTES de mexer, confira se

   CareUnitSelector é usado em algum outro lugar além de care.equipamentos.tsx e

   me diga o que encontrou.

8. O que não pode mudar — confira antes de entregar.

   - src/components/care/careUnitStore.ts sai IDÊNTICO: setCareUnit,

     pickCareUnit, needsSelection e a regra do chosenAt não mudam.

   - src/routes/care.m.$code.tsx sai idêntico.

   - setOccurrencesUnitId (linha 895) e setMapUnitId (894) saem idênticos, e as

     chamadas das linhas 1204, 1208 e 1299 continuam usando

     setOccurrencesUnitId.

   - O setTab("occurrences") da linha 934 e a escolha entre

     setDeepLinkReportMachineId e setOccFichaMachineId (935-942) continuam como

     estão.

   - Os toast.error de máquina não encontrada (923-930) continuam com o mesmo

     texto e nas mesmas condições.

   - A regra de permissão não muda: pickUnit continua recusando unidade fora de

     allowed e continua sendo no-op quando há "Ver como" ativo.

   - Nada do M4 Finance, Legal ou Supply.

9. Aceite — teste você mesmo e diga o resultado de cada item. NÃO ESCREVA QUE

   TESTOU O QUE NÃO DEU PARA TESTAR; prefiro o item em branco com a razão.

   1. Buscar setOccurrencesUnitId em care.equipamentos.tsx: devem restar 4

      ocorrências (a definição na 895 e as chamadas na 1204, 1208 e 1299). A da

      linha 933 saiu.

   2. Cole as linhas 930-945 depois da mudança.

   3. Cole a condição da linha 1072 depois da mudança.

   4. Cole as linhas 429-443 depois da mudança, mostrando o report preservado

      nos dois lugares.

   5. Cole a linha da nova key do mcodeHandledRef.

   6. Diga onde mais CareUnitSelector é usado, se em algum lugar.

   7. O cenário de tela eu testo — não invente resultado. Reproduzi-lo exige

      zerar localStorage["m4care.unidade.atual"].chosenAt, que você não consegue

      fazer daí. Para os itens de tela, apenas cole o código; eu confiro no

      preview.

   8. TESTE DO CONTRÁRIO, por leitura de código: navegar para a aba Ocorrências

      pela home (goOccurrences) e trocar a unidade dentro da aba NÃO podem

      passar a marcar a escolha do dia. Mostre por que não passam.

   9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste

      existente precisou mudar, PARE e explique antes de entregar.

   10. `git diff --stat` colado: no máximo 2 arquivos, e diga em uma linha o que

       cada um recebeu. Regeneração automática de

       src/integrations/supabase/types.ts não conta e NÃO deve ser revertida.

---

## [2026-09-03T15:38:20Z] USUÁRIO · main:user#00000000003331#usr:VJFI3RU2

# O leitor passa a saber o que está lendo

> ⚠️ **Este é o L69, não o L68.** O L68 continua sendo «as palavras do balão do M4 Finance»

> (`LegalMarcaBotao` / `marcaLegal`) e segue pendente — está escrito assim em três documentos do

> registro, e renumerar faria o registro mentir. **O buraco é de propósito.**

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_worker_extrair_pegar_perfil.sql` | **nova** — a função devolve `perfil` e `tipo` |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhum `types.ts`, nenhum componente, nenhuma tela, nenhum

   pacote.** Se algo além da migration parecer necessário, **pare e diga**. Esta build não muda

   uma linha de interface.

2. **Por que.** `legal_worker_extrair_pegar()` é a função que o leitor chama para pegar a próxima

   cadeia. Hoje ela devolve:

   ```

   TABLE(contrato_id uuid, identificador text, documentos integer, paginas integer)

   ```

   🔴 **Sem `perfil`, o leitor não sabe o que está lendo** — e roda o gabarito de locação em cima de

   uma Notificação de IPTU, devolvendo 8 «não encontrado» que viram 8 pendências falsas. **Medido: o

   `13 de 23` da árvore viraria `21 de 31`.** Sem esta linha nada ramifica, nem que o leitor queira.

---

## 3. 🔴 Duas travas do Postgres que este prompt tem de respeitar

3.1. **`CREATE OR REPLACE FUNCTION` NÃO consegue acrescentar coluna a um `RETURNS TABLE`.** O

Postgres recusa com *cannot change return type of existing function*. **Tem de ser `DROP` e depois

`CREATE`.**

3.2. 🔴 **E o `DROP` apaga as permissões.** Medi a ACL de hoje:

```

postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres

```

⚠️ **`worker_banco` é o usuário do worker na Fly**, e ele **não enxerga uma tabela sequer** — só

executa as funções `legal_worker_*`. **Se o `GRANT` não voltar, a extração para em silêncio:** o

worker não quebra, ele escreve «não consegui consultar a fila de extração» no log e devolve zero.

**Parada silenciosa é o pior desfecho possível.**

3.2.1. 🔴 **`anon` e `authenticated` NÃO têm essa permissão hoje e NÃO podem ganhar.** A fila de

extração não é de usuário de navegador. (Duas outras funções da família têm `anon` — `legal_worker_uso`

e `legal_worker_data_documento`. **Esta não. Não copie a ACL da vizinha.**)

3.3. ⭐ **O worker da Fly NÃO precisa mudar, e isto está medido.** Em `agenda-leitor.js`, linha 120,

ele pede as colunas pelo nome:

```js

const r = await c.query(

  `SELECT contrato_id, identificador, documentos, paginas

     FROM public.legal_worker_extrair_pegar()`);

```

**Coluna nova que ninguém pede não atrapalha ninguém.** A migration pode ir sozinha, hoje, sem

coordenar deploy na Fly. **Não mexa em nada fora do Lovable.**

---

## 4. A migration

4.1. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora — **outra

conversa cria migrations neste mesmo projeto** — e **diga qual número usou**. O último que eu vi

foi o `0017_legal_documento_principal`.

4.2. **O conteúdo, inteiro. Copie o corpo como está** — o resgate de 20 minutos, o

`for update skip locked` e as duas contagens são o que faz a fila funcionar:

```sql

drop function if exists public.legal_worker_extrair_pegar();

create function public.legal_worker_extrair_pegar()

returns table(contrato_id uuid, identificador text, documentos integer, paginas integer,

              perfil text, tipo text)

language plpgsql

security definer

set search_path to 'public'

as $function$

declare c record;

begin

  -- resgate: cadeia que ficou 20 min em 'rodando' volta para a fila

  update public.legal_contratos

     set extracao_status = 'pendente',

         extracao_erro   = 'retomado apos parada do worker'

   where extracao_status = 'rodando'

     and coalesce(extracao_inicio, created_at) < now() - interval '20 minutes';

  select l.id, l.identificador, l.titulo, l.perfil, l.tipo

    into c

    from public.legal_contratos l

   where l.extracao_status = 'pendente'

     and l.status <> 'arquivado'

     and exists (select 1 from public.legal_documentos d where d.contrato_id = l.id)

     and not exists (select 1 from public.legal_documentos d

                      where d.contrato_id = l.id and d.ocr_status <> 'ok')

   order by l.created_at

   for update skip locked

   limit 1;

  if not found then return; end if;

  update public.legal_contratos

     set extracao_status = 'rodando',

         extracao_inicio = now(),

         extracao_erro   = null

   where id = c.id;

  contrato_id   := c.id;

  identificador := coalesce(c.identificador, c.titulo, left(c.id::text, 8));

  perfil        := c.perfil;

  tipo          := c.tipo;

  select count(*)::int into documentos from public.legal_documentos d where d.contrato_id = c.id;

  select count(*)::int into paginas

    from public.legal_paginas p

    join public.legal_documentos d on d.id = p.documento_id

   where d.contrato_id = c.id;

  return next;

end $function$;

revoke all on function public.legal_worker_extrair_pegar() from public;

grant execute on function public.legal_worker_extrair_pegar() to service_role, worker_banco;

```

4.3. ⚠️ **`perfil` e `tipo` viram VARIÁVEIS de saída dentro do corpo** — é por isso que a leitura da

tabela usa `l.perfil` e `l.tipo` **sempre qualificados**, e a devolução usa `c.perfil` / `c.tipo`.

⭐ **O `documentos` já funcionava exatamente assim nesta mesma função** — é o padrão da casa, não

invenção. **Não desqualifique nenhuma referência.**

4.4. **`legal_contratos.perfil` é `text NOT NULL default 'locacao'`** — sempre chega preenchido.

⚠️ **`legal_contratos.tipo` é NULO** quando ninguém classificou; a função devolve `null` e está

correto. **Não invente `coalesce` para `tipo`.**

4.5. 🔴 **Se a ferramenta de migration recusar o `drop function`, PARE e diga.** Não crie função com

outro nome, não crie uma segunda função «v2», não contorne.

---

## O que não pode mudar

5. 🔴 **As outras 12 funções `legal_worker_*` saem byte a byte iguais.** Nenhuma delas é tocada:

   `campo`, `concluir`, `data_documento`, `extrair_concluir`, `faixas`, `faixas_aviso`, `fila`,

   `pagina`, `paginas`, `pegar`, `texto_da_cadeia`, `uso`.

6. 🔴 **As 21 policies saem intactas** — a função não é tabela e não tem RLS.

   **`23f0579add3738e6183b05c91d60b871`.**

7. **Nenhuma tabela muda.** Nenhuma coluna, nenhum índice, nenhum check. `legal_documentos.principal`

   e o `legal_documentos_principal_uq` do L67 ficam onde estão.

8. 🔴 **`legal_worker_extrair_concluir` NÃO muda** — ela recebe `(contrato_id, ok, erro)` e continua

   assim.

9. **Nenhuma linha de dado é alterada.** As duas cadeias continuam `extracao_status = 'ok'`.

---

## Aceite

10. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration**, e a assinatura nova:

       ```sql

       select pg_get_function_result(p.oid)

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname='legal_worker_extrair_pegar';

       ```

       Espero as **seis** colunas, com `perfil text` e `tipo text` no fim. **Cole.**

    2. 🔴 **AS PERMISSÕES VOLTARAM.** Este é o item que importa mais:

       ```sql

       select array_to_string(p.proacl::text[], ' | ')

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname='legal_worker_extrair_pegar';

       ```

       Espero **exatamente** `postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`.

       ⚠️ **Se aparecer `anon` ou `authenticated`, ou se faltar `worker_banco`, DIGA — não conserte

       por conta própria, me avise.**

    3. ⭐ **A função devolve as colunas novas COM DADO, e nada é gravado.** Rode este bloco — ele

       levanta exceção no fim de propósito, então **o `update` e o que a função escreve são

       desfeitos**:

       ```sql

       do $$

       declare r record;

       begin

         update public.legal_contratos set extracao_status = 'pendente'

          where id = '72e1ec95-e9b4-4526-bdf6-11f694ee8b66';

         select * into r from public.legal_worker_extrair_pegar();

         raise exception 'DEVOLVEU perfil=% tipo=% docs=% pags=%',

           r.perfil, r.tipo, r.documentos, r.paginas;

       end $$;

       ```

       Espero a mensagem `DEVOLVEU perfil=locacao tipo=academia docs=2 pags=23`. **Cole a mensagem

       inteira.**

    4. 🔴 **Depois do item 3, confirme que NADA sobrou:**

       ```sql

       select id, perfil, tipo, status, extracao_status, extracao_erro

         from public.legal_contratos order by created_at;

       ```

       Espero as duas linhas com `extracao_status = 'ok'` e `extracao_erro` nulo. **Cole.**

    5. **As outras 12 funções não mudaram:**

       ```sql

       with f as (

         select p.proname, pg_get_function_identity_arguments(p.oid) as args,

                pg_get_functiondef(p.oid) as def

           from pg_proc p join pg_namespace n on n.oid=p.pronamespace

          where n.nspname='public' and p.proname like 'legal_worker%'

       )

       select count(*), md5(string_agg(def, E'\n' order by proname, args))

         from f where proname <> 'legal_worker_extrair_pegar';

       ```

       Espero **12** e **`5e230ea808dc9407c9d1243e2fa9c877`**. ⚠️ **Se o md5 der diferente, alguma

       outra função foi mexida — PARE e diga qual.**

    6. **As 21 policies intactas:**

       ```sql

       select count(*), md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||

              coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))

         from pg_policies where schemaname='public' and tablename like 'legal%';

       ```

       Espero **21** e **`23f0579add3738e6183b05c91d60b871`**. **Cole.**

    7. ⚠️ **Confirme que você NÃO tocou em nenhum arquivo `.ts` ou `.tsx`**, e que a árvore

       `/legal/contratos` e `/finance/cadastros` continuam exatamente como estão. **Não precisa

       abrir a tela — só confirme que não mexeu.**

    8. `bun run build` e `bun run test` passam — cole o resumo.

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **três**: o `.sql`, o `meta/NNNN_snapshot.json` e o

       `meta/_journal.json`.

---

## [2026-09-03T15:55:41Z] USUÁRIO · main:user#00000000003336#usr:4ZKWQCP2

# A função da fila da extração nasceu aberta para `anon` — fechar, e registrar por quê

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_worker_extrair_pegar_fecha_anon.sql` | **nova** — revoga `anon` e `authenticated` |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhum `types.ts`, nenhuma função recriada, nenhuma tela.**

   ⚠️ **NÃO faça `drop`/`create` da função de novo.** O corpo dela está correto. Isto é só permissão.

2. 🔴 **O L69 (`0019`) está certo em tudo, menos na permissão.** Medi depois que rodou:

   - assinatura: `TABLE(contrato_id uuid, identificador text, documentos integer, paginas integer, perfil text, tipo text)` ✅

   - `worker_banco` com EXECUTE ✅ — a extração não morreu

   - as outras 12 funções byte a byte iguais (`5e230ea808dc9407c9d1243e2fa9c877`) ✅

   - as 21 policies intactas (`23f0579add3738e6183b05c91d60b871`) ✅

   - as duas cadeias em `extracao_status = 'ok'`, sem erro ✅

   **Mas a ACL saiu assim:**

   ```

   postgres=X | anon=X | authenticated=X | service_role=X | worker_banco=X

   ```

   **Antes do `0019` era `postgres | service_role | worker_banco`.** 🔴 **`anon` e `authenticated`

   entraram agora. É regressão.**

---

## 3. Por que aconteceu — e a regra que fica

3.1. **O `revoke ... from public` que eu escrevi no `0019` não era suficiente, e o erro é meu.**

Medido no banco:

```sql

select pg_get_userbyid(defaclrole), nspname, array_to_string(defaclacl::text[], ' | ')

  from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace

 where defaclobjtype = 'f';

```

```

public / postgres  → postgres=X | anon=X | authenticated=X | service_role=X

public / supabase_admin → postgres=X | anon=X | authenticated=X | service_role=X

```

3.2. ⭐ **A REGRA, e ela vale para toda função nova deste projeto:** há

`ALTER DEFAULT PRIVILEGES` no schema `public` concedendo `EXECUTE` a **`anon`** e

**`authenticated`**. **Toda função criada em `public` nasce chamável por `anon`.**

🔴 **`revoke from public` NÃO alcança isso** — `anon` e `authenticated` são papéis **nomeados** com

concessão explícita, e `PUBLIC` é outra coisa. **Tem de revogar pelo nome.**

3.3. **Por que importa nesta função em particular:**

- ela é **`SECURITY DEFINER`** — roda como `postgres` e passa por cima de RLS;

- ela **escreve**: marca a cadeia como `extracao_status = 'rodando'`;

- ela **devolve** `identificador`, `perfil` e `tipo` da cadeia;

- a chave `anon` é **pública** — vai no pacote do navegador.

⚠️ **Ou seja:** qualquer pessoa com a chave `anon` pode chamar

`POST /rest/v1/rpc/legal_worker_extrair_pegar` e **tirar da fila do worker** a próxima cadeia,

repetidamente, além de ler o nome dela. **Hoje o estrago é limitado porque as duas cadeias estão

`ok` e não há nada pendente — mas isso muda no primeiro documento que subir.**

---

## 4. A migration

```sql

-- Toda função criada no schema `public` deste projeto nasce com EXECUTE para

-- `anon` e `authenticated`, por ALTER DEFAULT PRIVILEGES do Supabase. Um

-- `revoke from public` não alcança papel nomeado: tem de ser pelo nome.

-- Esta função é SECURITY DEFINER e ESCREVE (marca a cadeia como 'rodando'):

-- a fila da extração não é de usuário de navegador.

revoke execute on function public.legal_worker_extrair_pegar() from anon, authenticated;

```

4.1. ⚠️ **É só isto.** Não recrie a função, não mexa no corpo, não acrescente `grant` nenhum —

`service_role` e `worker_banco` já estão certos e **não podem ser tocados**.

4.2. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora — **outra

conversa cria migrations neste mesmo projeto e já criou o `0018_care_invite_envio_registro`** — e

**diga qual número usou**.

---

## 5. ⏳ O que NÃO conserte agora, mas quero que você me diga

5.1. **Duas outras funções da família já têm `anon` e `authenticated`, de antes deste prompt:**

`legal_worker_data_documento` e `legal_worker_uso`.

5.2. 🔴 **NÃO revogue essas duas.** Pode ser proposital, pode ser o mesmo defeito de nascença — e

`legal_worker_data_documento` **escreve** em `legal_documentos`. **Só rode a consulta abaixo e cole o

resultado**, que eu decido com o Gustavo:

```sql

select p.proname, p.prosecdef as security_definer,

       array_to_string(p.proacl::text[], ' | ') as acl

  from pg_proc p join pg_namespace n on n.oid=p.pronamespace

 where n.nspname='public' and p.proname like 'legal_worker%'

 order by 1;

```

---

## O que não pode mudar

6. 🔴 **O corpo de `legal_worker_extrair_pegar` fica idêntico** — as seis colunas, o resgate de

   20 minutos, o `for update skip locked`, as duas contagens.

7. 🔴 **`service_role` e `worker_banco` continuam com EXECUTE.** ⚠️ **Se qualquer um dos dois sair, o

   worker da Fly para em silêncio.**

8. **As outras 12 funções não são tocadas** — `5e230ea808dc9407c9d1243e2fa9c877`.

9. **As 21 policies não são tocadas** — `23f0579add3738e6183b05c91d60b871`.

10. **Nenhuma tabela, nenhuma coluna, nenhum índice, nenhum dado.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration.**

    2. 🔴 **A ACL agora:**

       ```sql

       select array_to_string(p.proacl::text[], ' | ')

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname='legal_worker_extrair_pegar';

       ```

       Espero **exatamente** `postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`.

       ⚠️ **Se `anon` ou `authenticated` sobrar, ou se `worker_banco` sumir, PARE e diga.**

    3. **A assinatura não mudou:**

       ```sql

       select pg_get_function_result(p.oid)

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname='legal_worker_extrair_pegar';

       ```

       Espero as **seis** colunas, com `perfil text` e `tipo text`. **Cole.**

    4. **A função ainda funciona.** Rode o bloco — ele levanta exceção no fim de propósito, então

       **nada é gravado**:

       ```sql

       do $$

       declare r record;

       begin

         update public.legal_contratos set extracao_status = 'pendente'

          where id = '72e1ec95-e9b4-4526-bdf6-11f694ee8b66';

         select * into r from public.legal_worker_extrair_pegar();

         raise exception 'DEVOLVEU perfil=% tipo=% docs=% pags=%',

           r.perfil, r.tipo, r.documentos, r.paginas;

       end $$;

       ```

       Espero `DEVOLVEU perfil=locacao tipo=academia docs=2 pags=23`. **Cole a mensagem.**

    5. 🔴 **Depois do item 4, confirme que nada sobrou:**

       ```sql

       select id, perfil, tipo, status, extracao_status, extracao_erro

         from public.legal_contratos order by created_at;

       ```

       Espero as duas linhas em `ok` com `extracao_erro` nulo. **Cole.**

    6. **A consulta do item 5.2**, colada inteira. ⚠️ **Sem consertar nada.**

    7. **As outras 12 funções e as 21 policies**, os dois md5 do item 8 e 9. **Cole.**

    8. `bun run build` e `bun run test` passam — cole o resumo.

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **três**: o `.sql` e os dois de `meta/`.

---

## [2026-09-03T16:13:25Z] USUÁRIO · main:user#00000000003341#usr:QKOHIYKA

# As outras duas funções que o navegador pode chamar — e uma delas não pede nada em troca

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_worker_fecha_anon.sql` | **nova** — revoga `anon` e `authenticated` de duas funções |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhum `types.ts`, nenhuma função recriada, nenhum corpo tocado,

   nenhuma tabela, nenhuma policy.** Se algo além disso parecer necessário, **pare e diga**.

2. ✅ **O L69b funcionou** — `legal_worker_extrair_pegar` está em

   `postgres | service_role | worker_banco`. **Não mexa nela.**

3. **Sobraram duas**, de antes, com a mesma porta aberta:

   ```

   legal_worker_data_documento → postgres | anon | authenticated | service_role | worker_banco

   legal_worker_uso            → postgres | anon | authenticated | service_role | worker_banco

   ```

---

## 4. 🔴 Por que isso é real, medido

4.1. **A chave `anon` é pública** — ela vai no pacote do navegador e está no `.env` versionado do

repositório. Tudo que `anon` pode executar está, na prática, aberto para qualquer um.

4.2. 🔴 **`legal_worker_uso` é a grave, e não exige adivinhar nada.** Medi a tabela que ela escreve:

```

legal_ia_uso.contrato_id  →  NULLABLE, FK ON DELETE SET NULL

RLS ligado, mas a função é SECURITY DEFINER — o insert passa por cima

única policy: legal_ia_uso_ler / SELECT   (leitura protegida; a escrita não)

linhas hoje: 2

```

E o corpo dela **não valida nada de propósito** — o comentário diz *«medir nunca pode derrubar o que

se mede: nada aqui levanta exceção por campo faltando»*. Bom princípio para o worker, **péssimo

quando o chamador é o mundo**.

⚠️ **Consequência:** `legal_worker_uso(null, 'x', '{}'::jsonb)` insere. Sem UUID, sem citação, sem

FK a satisfazer. Qualquer pessoa com a chave publishable pode encher `legal_ia_uso` de linhas —

crescimento sem limite, e **envenenamento exatamente da tabela que mede quanto o leitor custa**.

4.3. ⚠️ **`legal_worker_data_documento` é menos exposta, mas não deve estar aberta.** Ela **escreve**

`data_documento` em `legal_documentos` e é `SECURITY DEFINER`. Tem duas travas boas — citação com no

mínimo 12 caracteres úteis, e o trecho **tem de existir** na página citada —, então explorar exige

conhecer um `documento_id` (UUID) e citar texto real do OCR. **Difícil, não impossível.** E as

mensagens de erro distinguem «documento não existe» de «página não existe», o que serve de oráculo

fraco de existência.

4.4. ⭐ **E a prova de que revogar é seguro — esta eu não conseguia dar antes.** Com o repositório

clonado, varri o `src/` inteiro:

```

rg -n '\.rpc\(\s*["'\'']legal_worker' src/     →  nenhuma ocorrência

```

As três funções só aparecem em `src/integrations/supabase/types.ts`, que é **tipo gerado**, não

chamada. **O aplicativo nunca chama nenhuma `legal_worker_*`** — quem chama é o worker da Fly, por

Postgres direto, como `worker_banco`. **Revogar `anon` e `authenticated` não pode quebrar tela

nenhuma.**

---

## 5. A migration

```sql

-- Toda função criada em `public` neste projeto nasce com EXECUTE para `anon` e

-- `authenticated` (ALTER DEFAULT PRIVILEGES do Supabase). Um `revoke from

-- public` não alcança papel nomeado — tem de ser pelo nome.

--

-- Nenhuma função `legal_worker_*` é chamada pelo aplicativo: quem chama é o

-- worker da Fly, por Postgres direto, como `worker_banco`. Conferido com

-- varredura no repositório: zero `.rpc('legal_worker...')` em src/.

revoke execute on function

  public.legal_worker_data_documento(uuid, date, integer, text, text)

  from anon, authenticated;

revoke execute on function

  public.legal_worker_uso(uuid, text, jsonb)

  from anon, authenticated;

```

5.1. ⚠️ **As assinaturas têm de ser exatas** — as duas funções têm parâmetros, e `revoke` sem a

lista de tipos falha se houver sobrecarga. As assinaturas acima foram lidas do banco.

5.2. 🔴 **Não recrie nada, não mexa em corpo, não acrescente `grant`.** `service_role` e

`worker_banco` continuam como estão nas duas. ⚠️ **Se `worker_banco` sair de qualquer uma, o leitor

para de gravar data de documento e de medir custo — em silêncio.**

5.3. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` — **outra conversa cria

migrations neste mesmo projeto** — e **diga qual número usou**.

---

## O que não pode mudar

6. 🔴 **`legal_worker_extrair_pegar` não é tocada** — já está certa desde o L69b.

7. **As outras 10 funções `legal_worker_*` não são tocadas.**

8. **As 21 policies não são tocadas** — `23f0579add3738e6183b05c91d60b871`.

9. **Nenhuma tabela, coluna, índice ou linha de dado.** `legal_ia_uso` continua com as 2 linhas.

10. **Nenhum arquivo de aplicação.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration.**

    2. 🔴 **As treze ACLs, depois:**

       ```sql

       select p.proname, p.prosecdef as definer, array_to_string(p.proacl::text[], ' | ') as acl

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname like 'legal_worker%'

        order by 1;

       ```

       Espero **as treze** em `postgres | service_role | worker_banco`, **nenhuma com `anon` ou

       `authenticated`**. ⚠️ **Se `worker_banco` sumir de alguma, PARE e diga.** **Cole a tabela.**

    3. **As duas funções ainda funcionam para quem deve.** Confirme que o corpo não mudou:

       ```sql

       select proname, md5(pg_get_functiondef(p.oid)) from pg_proc p

         join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public'

          and p.proname in ('legal_worker_data_documento','legal_worker_uso') order by 1;

       ```

       **Cole os dois md5** — eu comparo com o que medi antes.

    4. **Os dados intactos:**

       ```sql

       select (select count(*) from public.legal_ia_uso) as uso,

              (select count(*) from public.legal_documentos) as docs,

              (select count(*) from public.legal_contratos) as cadeias;

       ```

       Espero `2 · 3 · 2`. **Cole.**

    5. ⭐ **A varredura larga — SÓ MEDIR, NÃO CONSERTAR.** Quero saber se existem outras funções

       `SECURITY DEFINER` no schema `public` que o navegador pode chamar:

       ```sql

       select p.proname, pg_get_function_identity_arguments(p.oid) as args

         from pg_proc p join pg_namespace n on n.oid = p.pronamespace

        where n.nspname = 'public' and p.prosecdef

          and has_function_privilege('anon', p.oid, 'EXECUTE')

        order by 1;

       ```

       🔴 **NÃO revogue nada do que aparecer.** Muitas dessas são legítimas — o aplicativo chama

       `legal_minhas_unidades`, `has_role`, `care_*` e outras pelo navegador, e revogar quebraria a

       tela. **Só cole a lista inteira**, que eu cruzo com as chamadas reais do `src/` e decido com o

       Gustavo o que fica.

    6. **As 21 policies:**

       ```sql

       select count(*), md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||

              coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' order by tablename, policyname))

         from pg_policies where schemaname='public' and tablename like 'legal%';

       ```

       Espero **21** e **`23f0579add3738e6183b05c91d60b871`**. **Cole.**

    7. `bun run build` e `bun run test` passam — cole o resumo.

    8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

       **diga que deu vazio**. Espero **três**: o `.sql` e os dois de `meta/`.

---

## [2026-09-03T16:24:15Z] USUÁRIO · main:user#00000000003346#usr:W6FAR7NZ

# O gabarito deixa de morar dentro do prompt do leitor e vira dado

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_gabaritos.sql` | **nova** — a tabela, a trava de RLS, os 8 campos da locação, os 11 do IPTU, e a função que o worker usa para ler |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhum componente.** O `types.ts` pode ser

   regerado sozinho pela ferramenta — isso é esperado e não conta. Se algo além disso parecer

   necessário, **pare e diga**.

2. 🔴 **NADA muda na tela.** O «13 de 23» continua **13 de 23**, e o `conferiveis` continua contando

   o que o leitor produziu. **Fazer a tela ler o gabarito é o prompt seguinte** — e é ele que vai

   mexer no número. **Se você mexer nisso agora, quebra.**

3. **Por quê.** Hoje os 8 campos da locação existem **só dentro do prompt do leitor, na Fly**. Com

   cinco categorias isso vira cinco blocos de texto e **cada categoria nova é um deploy do worker**.

   Pior: 🔴 **o aplicativo não enxerga o gabarito** — a ficha desenha o que veio, nunca o que

   deveria ter vindo. **Campo previsto que não voltou não aparece como ausência; aparece como nada.**

---

## 4. 🔴 A trava que esta migration NÃO pode esquecer

4.1. **Medi os privilégios padrão de TABELA deste projeto:**

```sql

select pg_get_userbyid(defaclrole), array_to_string(defaclacl::text[], ' | ')

  from pg_default_acl d join pg_namespace n on n.oid=d.defaclnamespace

 where defaclobjtype = 'r' and nspname = 'public';

```

```

postgres       → postgres=arwdDxtm | anon=arwdDxtm | authenticated=arwdDxtm | service_role=arwdDxtm

supabase_admin → postgres=arwdDxtm | anon=arwdDxtm | authenticated=arwdDxtm | service_role=arwdDxtm

```

4.2. 🔴 **`arwdDxtm` é tudo:** SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER.

**Toda tabela criada em `public` neste projeto nasce com CRUD completo para `anon`.** E a chave

`anon` é pública — vai no pacote do navegador.

4.3. ⭐ **A única coisa que segura isso é o RLS — e RLS nasce DESLIGADO.** 🔴 **Diferente de uma

função, uma tabela não tem corpo para se defender.** Uma função pode abrir com

`if not has_role(auth.uid(),...) then raise 'forbidden'` — e é assim que este projeto se protege.

**Uma tabela sem RLS não tem esse cinto.**

4.4. ✅ **As 10 tabelas `legal_*` que existem hoje estão TODAS com RLS ligado.** A tabela nova segue

a casa. ⚠️ **Se o `enable row level security` faltar, esta migration cria uma tabela que qualquer

pessoa na internet pode ler, escrever e apagar.**

---

## 5. A tabela

```sql

create table public.legal_gabaritos (

  perfil          text    not null,

  campo           text    not null,

  ordem           integer not null,

  rotulo          text    not null,

  tipo            text    not null,

  obrigatorio     boolean not null default true,

  o_que_procurar  text    not null,

  ativo           boolean not null default true,

  primary key (perfil, campo),

  constraint legal_gabaritos_perfil_ck

    check (perfil = any (array['locacao','franquia','iptu'])),

  constraint legal_gabaritos_tipo_ck

    check (tipo = any (array['texto','numero','data','moeda','percentual']))

);

alter table public.legal_gabaritos enable row level security;

-- Ler: quem usa o M4 Legal. O gabarito é configuração global, não tem unidade —

-- por isso `legal_pode`, e não `legal_pode_unidade` como em `legal_campos`.

create policy legal_gabaritos_ler on public.legal_gabaritos

  for select to authenticated

  using (public.legal_pode(auth.uid()));

```

5.1. ⭐ **Nenhuma policy de INSERT, UPDATE ou DELETE, de propósito.** Com RLS ligado e sem policy,

essas operações são negadas para todo mundo pela API. **Gabarito muda por migration**, que é o que

o torna versionável e auditável — que era metade da razão de existir.

5.2. ⚠️ **`legal_gabaritos_perfil_ck` repete a lista do `legal_contratos_perfil_ck`.** É de

propósito: as duas listas têm de andar juntas, e quando `trabalhista` e `prestador` entrarem, entram

nas duas.

5.3. ⚠️ **`obrigatorio` ainda não é usado por nada.** Ele passa a valer quando a tela desenhar

ausência — próximo prompt. **Não invente uso para ele agora.**

---

## 6. O gabarito da LOCAÇÃO — cópia fiel, nada de melhorias

6.1. 🔴 **Os textos de `o_que_procurar` são cópia literal do array `CAMPOS` do

`leitor-extrai.js`.** ⭐ **É isso que torna este passo seguro:** se o texto mudar, o leitor passa a

procurar outra coisa, e os dois contratos já conferidos deixam de ser prova. **Não reescreva,

não melhore, não corrija acentuação.**

```sql

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values

  ('locacao','aluguel_mensal',   1,'Aluguel mensal',      'moeda', true,'o valor do aluguel mensal, como está impresso'),

  ('locacao','inicio_vigencia',  2,'Início da vigência',  'data',  true,'a data de início da locação'),

  ('locacao','prazo_meses',      3,'Prazo em meses',      'numero',true,'o prazo do contrato em meses'),

  ('locacao','indice_reajuste',  4,'Índice de reajuste',  'texto', true,'o índice de reajuste (IGP-M, IPCA, INPC…)'),

  ('locacao','dia_vencimento',   5,'Dia do vencimento',   'numero',true,'o dia do mês em que o aluguel vence'),

  ('locacao','locador',          6,'Locador',             'texto', true,'quem recebe o aluguel: razão social e CNPJ, ou nome e CPF'),

  ('locacao','imovel_endereco',  7,'Endereço do imóvel',  'texto', true,'o endereço do imóvel locado, com o número'),

  ('locacao','imovel_matricula', 8,'Matrícula do imóvel', 'texto', true,'o número da matrícula do imóvel e o cartório');

```

6.2. ⚠️ **Todos com `obrigatorio = true` porque é o que o leitor faz hoje** — ele procura os oito. Se

algum for opcional na vida real (um contrato sem índice de reajuste, por exemplo), **isso vira um

`update` de uma linha depois**, com documento na mão. **Não decida isso agora.**

---

## 7. O gabarito do IPTU — medido em 4 documentos reais

7.1. **Os cinco que a conciliação precisa, e mais seis de identidade:**

```sql

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values

  ('iptu','exercicio',           1,'Exercício',              'numero', true,

   'o exercício do lançamento, no cabeçalho, em "EXERCÍCIO" — é o ano a que o imposto se refere'),

  ('iptu','total_a_pagar',       2,'Total a pagar',          'moeda',  true,

   'o "TOTAL A PAGAR" do bloco VALOR A PAGAR. ATENÇÃO: não é o "imposto a pagar" do demonstrativo predial — o TOTAL A PAGAR já desconta o valor compensado e soma a atualização monetária'),

  ('iptu','vencimento_primeira', 3,'Vencimento da 1ª',       'data',   true,

   'a "DATA DE VENCIMENTO DA 1ª PRESTAÇÃO"'),

  ('iptu','cadastro_imovel',     4,'Cadastro do imóvel',     'texto',  true,

   'o "CADASTRO DO IMÓVEL" no cabeçalho — o SQL, onze dígitos no formato 999.999.9999-9'),

  ('iptu','notificacao_numero',  5,'Número da notificação',  'texto',  true,

   'o número da notificação de lançamento, o "NL" do cabeçalho — dentro de um mesmo exercício, a de número maior cancela e substitui a anterior'),

  ('iptu','endereco_imovel',     6,'Endereço do imóvel',     'texto',  true,

   'o endereço do imóvel lançado, com o número'),

  ('iptu','contribuinte',        7,'Contribuinte',           'texto',  true,

   'o contribuinte: quem deve o imposto, com nome e CPF ou razão social e CNPJ. Se o documento disser "INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente — é uma resposta, não uma falha'),

  ('iptu','solicitante',         8,'Solicitante',            'texto',  false,

   'o solicitante da 2ª via, no rodapé. NÃO é o contribuinte: quase sempre é outra pessoa, e confundir os dois é erro grave'),

  ('iptu','uso',                 9,'Uso do imóvel',          'texto',  false,

   'o uso do imóvel: comercial, residencial, ou comercial/residencial'),

  ('iptu','area_construida',    10,'Área construída',        'numero', false,

   'a área construída em metros quadrados'),

  ('iptu','area_terreno',       11,'Área do terreno',        'numero', false,

   'a área do terreno em metros quadrados');

```

7.2. ⭐ **O que eu deixei DE FORA de propósito, e por quê.** `base_calculo`, `aliquota`,

`imposto_calculado`, `valor_compensado` e `desconto_acrescimo` servem para **explicar** um número que

assustou — não alimentam o M4 Finance. Cada linha aqui aumenta o denominador de «X de Y» para todo

IPTU que entrar. ⭐ **E acrescentá-los depois é um `insert`, não um deploy** — que é exatamente o

motivo de a tabela existir. **Ficam fora nesta primeira leva.**

7.3. ⚠️ **O que o gabarito do IPTU NÃO promete, e está registrado:**

- **O número de parcelas não está no documento.** A Notificação traz o total e o vencimento da 1ª —

  as 10 parcelas são escolha de pagamento e moram só no Finance.

- **Quem paga à vista até o vencimento tem 3% de desconto**, então o valor pago será menor que o

  TOTAL A PAGAR. **Anotado, não resolvido.**

7.4. 🔴 **Nada de `franquia` nesta migration** — o contrato não chegou, e gabarito não se escreve sem

documento na mão. **Não invente linhas de franquia.**

---

## 8. A função que o worker usa para ler

8.1. ⚠️ **O papel `worker_banco` não enxerga UMA tabela sequer** — ele só executa funções

`legal_worker_*`. Sem esta função, a tabela nasce inútil para quem mais precisa dela.

```sql

create function public.legal_worker_gabarito(_perfil text)

returns table(campo text, ordem integer, rotulo text, tipo text,

              obrigatorio boolean, o_que_procurar text)

language sql

stable

security definer

set search_path to 'public'

as $function$

  select g.campo, g.ordem, g.rotulo, g.tipo, g.obrigatorio, g.o_que_procurar

    from public.legal_gabaritos g

   where g.perfil = _perfil and g.ativo

   order by g.ordem;

$function$;

-- Toda função criada em `public` neste projeto nasce com EXECUTE para `anon` e

-- `authenticated` (ALTER DEFAULT PRIVILEGES). `revoke from public` NÃO alcança

-- papel nomeado: tem de ser pelo nome. O gabarito não é do navegador.

revoke execute on function public.legal_worker_gabarito(text) from anon, authenticated;

grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;

```

8.2. 🔴 **As duas linhas de permissão não são opcionais.** Foi exatamente esquecê-las que abriu a

porta no `0019` e custou dois prompts de conserto. ⚠️ **`revoke` primeiro, `grant` depois.**

8.3. ⚠️ **O worker ainda NÃO chama esta função** — mudar o `leitor-extrai.js` na Fly é o passo

seguinte, e é fora do Lovable. **Não tente.**

---

## O que não pode mudar

9. 🔴 **Nenhuma tela, nenhum componente, nenhuma rota.** `conferiveis`, `pendencias`, o «13 de 23»,

   a árvore e o painel de importar ficam **idênticos**.

10. 🔴 **`legal_campos` não é tocada.** As 16 linhas que existem continuam onde estão. **O gabarito

    é o que se DEVIA procurar; `legal_campos` é o que se ACHOU. São tabelas diferentes.**

11. **As 13 funções `legal_worker_*` existentes não são tocadas** — a nova é a décima quarta.

    ⚠️ **Confira que nenhuma das 13 perdeu `worker_banco`.**

12. **As 21 policies de hoje ficam** — `23f0579add3738e6183b05c91d60b871`. ⚠️ **A nova policy

    (`legal_gabaritos_ler`) faz o total virar 22, e isso é esperado.**

13. **Nenhum dado existente é alterado.** `legal_contratos`, `legal_documentos`, `legal_campos`,

    `legal_faixas` e `legal_ia_uso` saem intactas.

---

## Aceite

14. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration.**

    2. 🔴 **O RLS está LIGADO na tabela nova:**

       ```sql

       select relname, relrowsecurity from pg_class

        where oid = 'public.legal_gabaritos'::regclass;

       ```

       Espero `legal_gabaritos | true`. ⚠️ **Se vier `false`, PARE — a tabela está aberta para a

       internet.**

    3. **As linhas, contadas e conferidas:**

       ```sql

       select perfil, count(*), min(ordem), max(ordem),

              count(*) filter (where obrigatorio) as obrigatorios

         from public.legal_gabaritos group by 1 order by 1;

       ```

       Espero `iptu | 11 | 1 | 11 | 8` e `locacao | 8 | 1 | 8 | 8`. **Cole.**

    4. 🔴 **Os 8 textos da locação são cópia literal.** Cole o resultado:

       ```sql

       select campo, o_que_procurar from public.legal_gabaritos

        where perfil = 'locacao' order by ordem;

       ```

       **Eu comparo palavra por palavra com o array `CAMPOS` do worker.**

    5. ⭐ **A tabela nova NÃO é alcançável pelo navegador sem crachá do Legal.** Confirme as policies:

       ```sql

       select policyname, cmd, roles::text, qual from pg_policies

        where schemaname='public' and tablename='legal_gabaritos';

       ```

       Espero **uma só**, de `SELECT`, para `{authenticated}`, com `legal_pode(auth.uid())`.

       ⚠️ **Se aparecer policy de INSERT/UPDATE/DELETE, PARE e diga.**

    6. 🔴 **A função nova tem a permissão certa, e as 13 velhas não mudaram:**

       ```sql

       select p.proname, array_to_string(p.proacl::text[], ' | ') as acl

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname like 'legal_worker%' order by 1;

       ```

       Espero **14 linhas**, **todas** em `postgres | service_role | worker_banco`, **nenhuma com

       `anon` ou `authenticated`**. **Cole a tabela inteira.**

    7. **A função devolve o gabarito:**

       ```sql

       select * from public.legal_worker_gabarito('iptu');

       select count(*) from public.legal_worker_gabarito('locacao');

       select count(*) from public.legal_worker_gabarito('franquia');

       ```

       Espero 11 linhas ordenadas, depois `8`, depois `0`. **Cole.**

    8. **Nada existente mudou:**

       ```sql

       select (select count(*) from public.legal_campos) as campos,

              (select count(*) from public.legal_faixas) as faixas,

              (select count(*) from public.legal_documentos) as docs,

              (select count(*) from public.legal_contratos) as cadeias;

       ```

       Espero `16 · 7 · 3 · 2`. **Cole.**

    9. **As policies:** espero **22** agora (21 + a nova). **Diga o número.**

    10. 🔴 **A tela está intacta.** Abra `/legal/contratos`: nível 1 com

        `DOCUMENTOS 2 · ARQUIVOS 3 · 31 páginas lidas · PARA CONFERIR 13 de 23`. **Cole a faixa.**

    11. `bun run build` e `bun run test` passam — cole o resumo.

    12. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou quatro** se a

        ferramenta regerar o `types.ts` sozinha — **diga qual dos dois foi.**

---

## [2026-09-03T16:28:30Z] USUÁRIO · main:user#00000000003349#usr:CAZNREKO

Build autocontido — não altere nada além do descrito. Se algo fora da tabela de escopo precisar mudar, PARE e diga; não faça.

# Escopo

| Arquivo | Limite |
|---|---|
| `src/routes/care.convite.tsx` | **NOVO**. Cópia estrutural de `src/routes/legal.convite.tsx`, adaptada ao Care. Nada além disso. |
| `src/lib/care/invite.functions.ts` | Só duas coisas: (a) o bloco de montagem do link dentro de `sendInviteEmail`; (b) uma server fn NOVA `getCareConviteInfo`. **Não** mexa em `createCareInvite`, `authorizeCareInvite`, `resendCareInvite`, `cancelCareInvite`, `denyCareInvite`, `getCareInviteInfo` nem `createCareInviteAccount`. |

**Somente leitura, para copiar o padrão — não edite:** `src/routes/legal.convite.tsx`, `src/lib/auth/conviteToken.ts`, `src/lib/legal/acesso.functions.ts`, `src/lib/finance/users.functions.ts`, `src/lib/care/access.functions.ts`.

**NÃO tocar, nome por nome:** `src/routes/auth.tsx` (ver "compatibilidade" abaixo — é o item mais importante da build), `src/lib/auth/conviteToken.ts`, `src/lib/finance/*`, `src/lib/legal/*`, `src/routes/finance.convite.tsx`, `src/routes/legal.convite.tsx`, `src/components/care/CareIdentityHeader.tsx`, `src/lib/shared/inviteEmail.ts`, `src/lib/modules/registry.ts`, `src/lib/care/access.functions.ts`, `AppShell.tsx`, `router.tsx`, `__root.tsx`.

**Banco: NENHUMA migração.** Esta build não cria, não altera e não apaga função SQL, coluna, policy ou linha. Se você concluir que precisa de SQL, **pare e diga** — não faça.

**Teste:** se precisar de teste novo, o único caminho permitido é `src/lib/care/careConvite.test.ts`. Qualquer outro arquivo de teste está fora do escopo.

**NÃO publique.** Só build.

# O problema, com o caso real

O e-mail de convite do M4 Care, entregue hoje 02/09 às 21:17 e aberto no Gmail, mostra embaixo do botão "Criar meu acesso":

> Se o botão não funcionar, copie e cole este link no navegador:
> `https://umwcyhvhtukgknhrvvee.supabase.co/auth/v1/verify?token=[redigido]…&type=invite&re…`

O Care é o único módulo que ainda usa `properties.action_link`. O Finance e o Legal já foram migrados para `properties.hashed_token` + `montarLinkConvite(...)`, servindo um link no domínio próprio com **um parâmetro só** (`?c=<tipo>.<hash>`).

**Dois defeitos no mesmo link, e o primeiro é o grave:**

1. `/auth/v1/verify` **morre no primeiro GET**. Qualquer varredura que busque a URL — antivírus corporativo, prévia de link do WhatsApp, scanner do provedor — consome o token **antes** da pessoa clicar, e o clique dela dá erro. É exatamente por isso que `legal.convite.tsx` traz o comentário *"A PÁGINA NÃO FAZ NADA AO CARREGAR: robô que abrir não gasta o convite"* e só chama `verifyOtp` dentro do clique do botão.
2. Link para `*.supabase.co` num e-mail assinado por `m4gestaofitness.com.br` é domínio que não bate: sinal de spam e cara de phishing.

# 🔴 Compatibilidade — leia antes de escrever qualquer linha

Existem **links vivos em circulação agora**: seis e-mails entregues hoje para `[e-mail redigido]`, todos apontando para `/auth?care_invite=<uuid>`, e o convite dele está `sent` esperando aceite. **Se `/auth?care_invite=` parar de funcionar, esses seis links morrem e a pessoa fica sem entrar.**

Portanto: **`src/routes/auth.tsx` fica byte a byte igual**, com o `validateSearch` do `care_invite`, o `CareInviteAuth` e as chamadas a `getCareInviteInfo` e `createCareInviteAccount` intactos. Os dois caminhos convivem: o velho para os links já enviados, o novo para os próximos. A remoção do caminho velho é outra build, depois, quando não houver mais link antigo em trânsito.

# O que fazer

## 1. `sendInviteEmail` — parar de usar o `action_link`

Hoje, dentro de `sendInviteEmail(email, inviteId)`:

```ts
const redirectTo = `${origin}/auth?care_invite=${inviteId}`;
// ...
actionLink = genInvite.data?.properties?.action_link ?? null;   // ← a URL crua do Supabase
```

Passa a ser, no mesmo formato do Legal (`gerarLinkDoConvite` em `src/lib/legal/acesso.functions.ts`):

- `redirectTo` = `${origin}/care/convite` (sem `?care_invite=`).
- Ramo `invite` ok → pegar `gen.data.properties.hashed_token` e montar `montarLinkConvite(origin, th, "invite", "/care/convite")`.
- Ramo de erro "already/registered/exists" → fallback `magiclink`, pegar `hashed_token` e montar com `"magiclink"`.
- Se o provedor não devolver `hashed_token`, isso é falha de envio: chame o `gravarFalha(...)` que já existe no arquivo, com a mensagem `"O provedor não devolveu o token do link — convite não enviado."`. **Não lance exceção** — `sendInviteEmail` continua não lançando em caminho nenhum, como ficou na build de hoje.
- **`properties.action_link` não pode sobrar em lugar nenhum do arquivo.**
- Mantenha o `data: { care_invite_id: inviteId }` nas options dos dois `generateLink` — não custa nada e o metadata é útil.

Todo o resto de `sendInviteEmail` fica igual: a checagem da `RESEND_API_KEY` antes do `generateLink`, a montagem do e-mail por `buildInviteEmail`, o POST ao Resend, e a gravação de `sent_at`/`resend_id`/`send_error` na linha do convite.

## 2. `getCareConviteInfo` — ler o convite pela sessão, não pelo id

Server fn nova, no mesmo arquivo, **com `requireSupabaseAuth`** (diferente da `getCareInviteInfo` antiga, que é pública porque a autorização dela era "quem tem o id"):

- Sem parâmetros. Descobre o e-mail da sessão do mesmo jeito que `acceptCareInvites` faz em `src/lib/care/access.functions.ts` (claims, com fallback em `getUserById`).
- Busca em `care_invites` por `lower(email) = lower(<e-mail da sessão>)` e `status = 'sent'`, mais recente primeiro, limite 1.
- Devolve os mesmos campos de exibição que a `getCareInviteInfo` antiga já monta — `display_name`, `role`, `roleLabel`, `unit_names`, `inviter_name`, `isGG` —, reaproveitando os mesmos mapeamentos de rótulo e a mesma busca de unidades/convidante que já existem no arquivo. **Não duplique os mapas de rótulo: extraia ou reutilize o que está lá.**
- Sem convite: devolva `{ valid: false }`, sem lançar.

## 3. `src/routes/care.convite.tsx` — a rota nova

Espelhe `src/routes/legal.convite.tsx`, **incluindo a regra que dá nome à build**:

- `ssr: false`, `validateSearch` aceitando `c`, `th`, `t` (o `lerConviteDaUrl` já trata o par legado).
- `lerConviteDaUrl(search)` + `estadoInicial(leitura)` no `useState`.
- 🔴 **Nada de `verifyOtp` no load.** A troca do hash por sessão acontece **só** dentro do handler do clique, via `resgatar(leitura.token, (args) => supabase.auth.verifyOtp(args))`. Um robô que abrir a página não pode gastar o convite. Mantenha um comentário dizendo isso, como no Legal.
- Depois do `verifyOtp` ok: `window.history.replaceState` para tirar o token da barra (igual ao Legal), depois `acceptCareInvites()` — a server fn que **já existe** em `src/lib/care/access.functions.ts` e chama `care_accept_invites_for_user`. **É ela que cria o papel; não escreva atribuição de papel nesta rota.**
- Com `accepted > 0`: mostrar a confirmação usando `getCareConviteInfo` (papel, unidade, quem convidou) e mandar para `MODULES.care.home ?? "/care"`.
- Com `accepted === 0`: estado de "não há convite pendente para este e-mail", sem erro vermelho de sistema — é o caso do convite já aceito antes.
- Identidade do Care (fundo `#14120f`, laranja `#f0a830`, chave espelhada, "M4 Care · Manutenção") como nas outras telas do módulo. Se houver componente de casca/splash do Care já pronto, use-o em vez de recriar.
- Se o `InviteAccept` (ou equivalente) usado pelo Legal para o ramo `precisaSenha` (`hasSession && !temSenha`) for genérico, **importe-o**. Se for acoplado ao Legal, **pare e diga** — não faça um fork dele nesta build.

# O que não pode mudar

- `src/routes/auth.tsx` — byte a byte igual. É o que mantém os seis links do João vivos.
- `src/lib/auth/conviteToken.ts` — intacto, inclusive o suporte ao par legado `th`+`t`.
- `getCareInviteInfo` e `createCareInviteAccount` — continuam existindo e funcionando como estão.
- `acceptCareInvites` e `care_accept_invites_for_user` — nem uma letra.
- `buildInviteEmail`: assunto, HTML, texto e o rótulo do botão continuam idênticos. **A única coisa que muda no e-mail é para onde o link aponta.**
- Remetente e `reply_to`: `M4 Care <care@m4gestaofitness.com.br>`, reply para o convidante.
- Finance e Legal: nenhum arquivo, nenhuma rota, nenhum comportamento.
- Banco: nenhuma migração, nenhuma linha alterada.

# Aceite

Não escreva que testou o que não deu para testar; prefiro o item em branco com a razão.

1. `bun run build` — exit 0. Typecheck limpo. `bun run test` — nº de testes que passaram, e diga se algum teste existente precisou mudar (qual e por quê).
2. Cole o bloco novo de montagem do link em `sendInviteEmail`, mostrando `hashed_token` e `montarLinkConvite(..., "/care/convite")` nos dois ramos.
3. Rode `grep -n "action_link" src/lib/care/invite.functions.ts` e cole a saída — tem de vir **vazia**.
4. Rode `grep -rn "supabase.co" src/lib/care/ src/lib/shared/inviteEmail.ts` e cole a saída, para provar que nenhuma URL do Supabase entra no corpo do e-mail.
5. Cole o handler do clique de `care.convite.tsx`, com o `verifyOtp` visível **dentro** dele, e diga em uma frase o que a página faz no `useEffect`/load (a resposta certa é: nada que consuma token).
6. **Teste do contrário:** rode `git log --oneline -1 -- src/routes/auth.tsx` e confirme que o último commit desse arquivo **não** é o desta build; cole também `grep -n "care_invite" src/routes/auth.tsx` mostrando que o caminho antigo continua lá.
7. Confirme que não há arquivo novo em `drizzle/migrations/` e que nenhuma linha de banco foi tocada.
8. Uma linha por arquivo dizendo o que ele recebeu.
9. `git diff --stat` (sei que vem vazio no sandbox — a conferência de escopo eu faço de fora, pelo `get_diff`).

# Uma coisa para você me responder, não para consertar

O `generateLink` recebe `redirectTo`. Como o link do e-mail passa a ser o nosso, o `action_link` é ignorado — mas o Supabase pode validar o `redirectTo` contra a lista de URLs permitidas do projeto. Diga se `${origin}/care/convite` precisa ser adicionado nessa lista (o `/legal/convite` já está lá?) ou se a configuração atual usa curinga. **Só me diga; não altere configuração de projeto.**

---

## [2026-09-03T16:33:23Z] USUÁRIO · main:user#00000000003355#usr:3IU4UHSK

# O gabarito deixa de morar dentro do prompt do leitor e vira dado

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_gabaritos.sql` | **nova** — a tabela, a trava de RLS, os 8 campos da locação, os 11 do IPTU, e a função que o worker usa para ler |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhum componente.** O `types.ts` pode ser

   regerado sozinho pela ferramenta — isso é esperado e não conta. Se algo além disso parecer

   necessário, **pare e diga**.

2. 🔴 **NADA muda na tela.** O «13 de 23» continua **13 de 23**, e o `conferiveis` continua contando

   o que o leitor produziu. **Fazer a tela ler o gabarito é o prompt seguinte** — e é ele que vai

   mexer no número. **Se você mexer nisso agora, quebra.**

3. **Por quê.** Hoje os 8 campos da locação existem **só dentro do prompt do leitor, na Fly**. Com

   cinco categorias isso vira cinco blocos de texto e **cada categoria nova é um deploy do worker**.

   Pior: 🔴 **o aplicativo não enxerga o gabarito** — a ficha desenha o que veio, nunca o que

   deveria ter vindo. **Campo previsto que não voltou não aparece como ausência; aparece como nada.**

---

## 4. 🔴 A trava que esta migration NÃO pode esquecer

4.1. **Medi os privilégios padrão de TABELA deste projeto:**

```sql

select pg_get_userbyid(defaclrole), array_to_string(defaclacl::text[], ' | ')

  from pg_default_acl d join pg_namespace n on n.oid=d.defaclnamespace

 where defaclobjtype = 'r' and nspname = 'public';

```

```

postgres       → postgres=arwdDxtm | anon=arwdDxtm | authenticated=arwdDxtm | service_role=arwdDxtm

supabase_admin → postgres=arwdDxtm | anon=arwdDxtm | authenticated=arwdDxtm | service_role=arwdDxtm

```

4.2. 🔴 **`arwdDxtm` é tudo:** SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER.

**Toda tabela criada em `public` neste projeto nasce com CRUD completo para `anon`.** E a chave

`anon` é pública — vai no pacote do navegador.

4.3. ⭐ **A única coisa que segura isso é o RLS — e RLS nasce DESLIGADO.** 🔴 **Diferente de uma

função, uma tabela não tem corpo para se defender.** Uma função pode abrir com

`if not has_role(auth.uid(),...) then raise 'forbidden'` — e é assim que este projeto se protege.

**Uma tabela sem RLS não tem esse cinto.**

4.4. ✅ **As 10 tabelas `legal_*` que existem hoje estão TODAS com RLS ligado.** A tabela nova segue

a casa. ⚠️ **Se o `enable row level security` faltar, esta migration cria uma tabela que qualquer

pessoa na internet pode ler, escrever e apagar.**

---

## 5. A tabela

```sql

create table public.legal_gabaritos (

  perfil          text    not null,

  campo           text    not null,

  ordem           integer not null,

  rotulo          text    not null,

  tipo            text    not null,

  obrigatorio     boolean not null default true,

  o_que_procurar  text    not null,

  ativo           boolean not null default true,

  primary key (perfil, campo),

  constraint legal_gabaritos_perfil_ck

    check (perfil = any (array['locacao','franquia','iptu'])),

  constraint legal_gabaritos_tipo_ck

    check (tipo = any (array['texto','numero','data','moeda','percentual']))

);

alter table public.legal_gabaritos enable row level security;

-- Ler: quem usa o M4 Legal. O gabarito é configuração global, não tem unidade —

-- por isso `legal_pode`, e não `legal_pode_unidade` como em `legal_campos`.

create policy legal_gabaritos_ler on public.legal_gabaritos

  for select to authenticated

  using (public.legal_pode(auth.uid()));

```

5.1. ⭐ **Nenhuma policy de INSERT, UPDATE ou DELETE, de propósito.** Com RLS ligado e sem policy,

essas operações são negadas para todo mundo pela API. **Gabarito muda por migration**, que é o que

o torna versionável e auditável — que era metade da razão de existir.

5.2. ⚠️ **`legal_gabaritos_perfil_ck` repete a lista do `legal_contratos_perfil_ck`.** É de

propósito: as duas listas têm de andar juntas, e quando `trabalhista` e `prestador` entrarem, entram

nas duas.

5.3. ⚠️ **`obrigatorio` ainda não é usado por nada.** Ele passa a valer quando a tela desenhar

ausência — próximo prompt. **Não invente uso para ele agora.**

---

## 6. O gabarito da LOCAÇÃO — cópia fiel, nada de melhorias

6.1. 🔴 **Os textos de `o_que_procurar` são cópia literal do array `CAMPOS` do

`leitor-extrai.js`.** ⭐ **É isso que torna este passo seguro:** se o texto mudar, o leitor passa a

procurar outra coisa, e os dois contratos já conferidos deixam de ser prova. **Não reescreva,

não melhore, não corrija acentuação.**

```sql

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values

  ('locacao','aluguel_mensal',   1,'Aluguel mensal',      'moeda', true,'o valor do aluguel mensal, como está impresso'),

  ('locacao','inicio_vigencia',  2,'Início da vigência',  'data',  true,'a data de início da locação'),

  ('locacao','prazo_meses',      3,'Prazo em meses',      'numero',true,'o prazo do contrato em meses'),

  ('locacao','indice_reajuste',  4,'Índice de reajuste',  'texto', true,'o índice de reajuste (IGP-M, IPCA, INPC…)'),

  ('locacao','dia_vencimento',   5,'Dia do vencimento',   'numero',true,'o dia do mês em que o aluguel vence'),

  ('locacao','locador',          6,'Locador',             'texto', true,'quem recebe o aluguel: razão social e CNPJ, ou nome e CPF'),

  ('locacao','imovel_endereco',  7,'Endereço do imóvel',  'texto', true,'o endereço do imóvel locado, com o número'),

  ('locacao','imovel_matricula', 8,'Matrícula do imóvel', 'texto', true,'o número da matrícula do imóvel e o cartório');

```

6.2. ⚠️ **Todos com `obrigatorio = true` porque é o que o leitor faz hoje** — ele procura os oito. Se

algum for opcional na vida real (um contrato sem índice de reajuste, por exemplo), **isso vira um

`update` de uma linha depois**, com documento na mão. **Não decida isso agora.**

---

## 7. O gabarito do IPTU — medido em 4 documentos reais

7.1. **Os cinco que a conciliação precisa, e mais seis de identidade:**

```sql

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values

  ('iptu','exercicio',           1,'Exercício',              'numero', true,

   'o exercício do lançamento, no cabeçalho, em "EXERCÍCIO" — é o ano a que o imposto se refere'),

  ('iptu','total_a_pagar',       2,'Total a pagar',          'moeda',  true,

   'o "TOTAL A PAGAR" do bloco VALOR A PAGAR. ATENÇÃO: não é o "imposto a pagar" do demonstrativo predial — o TOTAL A PAGAR já desconta o valor compensado e soma a atualização monetária'),

  ('iptu','vencimento_primeira', 3,'Vencimento da 1ª',       'data',   true,

   'a "DATA DE VENCIMENTO DA 1ª PRESTAÇÃO"'),

  ('iptu','cadastro_imovel',     4,'Cadastro do imóvel',     'texto',  true,

   'o "CADASTRO DO IMÓVEL" no cabeçalho — o SQL, onze dígitos no formato 999.999.9999-9'),

  ('iptu','notificacao_numero',  5,'Número da notificação',  'texto',  true,

   'o número da notificação de lançamento, o "NL" do cabeçalho — dentro de um mesmo exercício, a de número maior cancela e substitui a anterior'),

  ('iptu','endereco_imovel',     6,'Endereço do imóvel',     'texto',  true,

   'o endereço do imóvel lançado, com o número'),

  ('iptu','contribuinte',        7,'Contribuinte',           'texto',  true,

   'o contribuinte: quem deve o imposto, com nome e CPF ou razão social e CNPJ. Se o documento disser "INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente — é uma resposta, não uma falha'),

  ('iptu','solicitante',         8,'Solicitante',            'texto',  false,

   'o solicitante da 2ª via, no rodapé. NÃO é o contribuinte: quase sempre é outra pessoa, e confundir os dois é erro grave'),

  ('iptu','uso',                 9,'Uso do imóvel',          'texto',  false,

   'o uso do imóvel: comercial, residencial, ou comercial/residencial'),

  ('iptu','area_construida',    10,'Área construída',        'numero', false,

   'a área construída em metros quadrados'),

  ('iptu','area_terreno',       11,'Área do terreno',        'numero', false,

   'a área do terreno em metros quadrados');

```

7.2. ⭐ **O que eu deixei DE FORA de propósito, e por quê.** `base_calculo`, `aliquota`,

`imposto_calculado`, `valor_compensado` e `desconto_acrescimo` servem para **explicar** um número que

assustou — não alimentam o M4 Finance. Cada linha aqui aumenta o denominador de «X de Y» para todo

IPTU que entrar. ⭐ **E acrescentá-los depois é um `insert`, não um deploy** — que é exatamente o

motivo de a tabela existir. **Ficam fora nesta primeira leva.**

7.3. ⚠️ **O que o gabarito do IPTU NÃO promete, e está registrado:**

- **O número de parcelas não está no documento.** A Notificação traz o total e o vencimento da 1ª —

  as 10 parcelas são escolha de pagamento e moram só no Finance.

- **Quem paga à vista até o vencimento tem 3% de desconto**, então o valor pago será menor que o

  TOTAL A PAGAR. **Anotado, não resolvido.**

7.4. 🔴 **Nada de `franquia` nesta migration** — o contrato não chegou, e gabarito não se escreve sem

documento na mão. **Não invente linhas de franquia.**

---

## 8. A função que o worker usa para ler

8.1. ⚠️ **O papel `worker_banco` não enxerga UMA tabela sequer** — ele só executa funções

`legal_worker_*`. Sem esta função, a tabela nasce inútil para quem mais precisa dela.

```sql

create function public.legal_worker_gabarito(_perfil text)

returns table(campo text, ordem integer, rotulo text, tipo text,

              obrigatorio boolean, o_que_procurar text)

language sql

stable

security definer

set search_path to 'public'

as $function$

  select g.campo, g.ordem, g.rotulo, g.tipo, g.obrigatorio, g.o_que_procurar

    from public.legal_gabaritos g

   where g.perfil = _perfil and g.ativo

   order by g.ordem;

$function$;

-- Toda função criada em `public` neste projeto nasce com EXECUTE para `anon` e

-- `authenticated` (ALTER DEFAULT PRIVILEGES). `revoke from public` NÃO alcança

-- papel nomeado: tem de ser pelo nome. O gabarito não é do navegador.

revoke execute on function public.legal_worker_gabarito(text) from anon, authenticated;

grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;

```

8.2. 🔴 **As duas linhas de permissão não são opcionais.** Foi exatamente esquecê-las que abriu a

porta no `0019` e custou dois prompts de conserto. ⚠️ **`revoke` primeiro, `grant` depois.**

8.3. ⚠️ **O worker ainda NÃO chama esta função** — mudar o `leitor-extrai.js` na Fly é o passo

seguinte, e é fora do Lovable. **Não tente.**

---

## O que não pode mudar

9. 🔴 **Nenhuma tela, nenhum componente, nenhuma rota.** `conferiveis`, `pendencias`, o «13 de 23»,

   a árvore e o painel de importar ficam **idênticos**.

10. 🔴 **`legal_campos` não é tocada.** As 16 linhas que existem continuam onde estão. **O gabarito

    é o que se DEVIA procurar; `legal_campos` é o que se ACHOU. São tabelas diferentes.**

11. **As 13 funções `legal_worker_*` existentes não são tocadas** — a nova é a décima quarta.

    ⚠️ **Confira que nenhuma das 13 perdeu `worker_banco`.**

12. **As 21 policies de hoje ficam** — `23f0579add3738e6183b05c91d60b871`. ⚠️ **A nova policy

    (`legal_gabaritos_ler`) faz o total virar 22, e isso é esperado.**

13. **Nenhum dado existente é alterado.** `legal_contratos`, `legal_documentos`, `legal_campos`,

    `legal_faixas` e `legal_ia_uso` saem intactas.

---

## Aceite

14. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration.**

    2. 🔴 **O RLS está LIGADO na tabela nova:**

       ```sql

       select relname, relrowsecurity from pg_class

        where oid = 'public.legal_gabaritos'::regclass;

       ```

       Espero `legal_gabaritos | true`. ⚠️ **Se vier `false`, PARE — a tabela está aberta para a

       internet.**

    3. **As linhas, contadas e conferidas:**

       ```sql

       select perfil, count(*), min(ordem), max(ordem),

              count(*) filter (where obrigatorio) as obrigatorios

         from public.legal_gabaritos group by 1 order by 1;

       ```

       Espero `iptu | 11 | 1 | 11 | 8` e `locacao | 8 | 1 | 8 | 8`. **Cole.**

    4. 🔴 **Os 8 textos da locação são cópia literal.** Cole o resultado:

       ```sql

       select campo, o_que_procurar from public.legal_gabaritos

        where perfil = 'locacao' order by ordem;

       ```

       **Eu comparo palavra por palavra com o array `CAMPOS` do worker.**

    5. ⭐ **A tabela nova NÃO é alcançável pelo navegador sem crachá do Legal.** Confirme as policies:

       ```sql

       select policyname, cmd, roles::text, qual from pg_policies

        where schemaname='public' and tablename='legal_gabaritos';

       ```

       Espero **uma só**, de `SELECT`, para `{authenticated}`, com `legal_pode(auth.uid())`.

       ⚠️ **Se aparecer policy de INSERT/UPDATE/DELETE, PARE e diga.**

    6. 🔴 **A função nova tem a permissão certa, e as 13 velhas não mudaram:**

       ```sql

       select p.proname, array_to_string(p.proacl::text[], ' | ') as acl

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname like 'legal_worker%' order by 1;

       ```

       Espero **14 linhas**, **todas** em `postgres | service_role | worker_banco`, **nenhuma com

       `anon` ou `authenticated`**. **Cole a tabela inteira.**

    7. **A função devolve o gabarito:**

       ```sql

       select * from public.legal_worker_gabarito('iptu');

       select count(*) from public.legal_worker_gabarito('locacao');

       select count(*) from public.legal_worker_gabarito('franquia');

       ```

       Espero 11 linhas ordenadas, depois `8`, depois `0`. **Cole.**

    8. **Nada existente mudou:**

       ```sql

       select (select count(*) from public.legal_campos) as campos,

              (select count(*) from public.legal_faixas) as faixas,

              (select count(*) from public.legal_documentos) as docs,

              (select count(*) from public.legal_contratos) as cadeias;

       ```

       Espero `16 · 7 · 3 · 2`. **Cole.**

    9. **As policies:** espero **22** agora (21 + a nova). **Diga o número.**

    10. 🔴 **A tela está intacta.** Abra `/legal/contratos`: nível 1 com

        `DOCUMENTOS 2 · ARQUIVOS 3 · 31 páginas lidas · PARA CONFERIR 13 de 23`. **Cole a faixa.**

    11. `bun run build` e `bun run test` passam — cole o resumo.

    12. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou quatro** se a

        ferramenta regerar o `types.ts` sozinha — **diga qual dos dois foi.**

---

## [2026-09-03T17:44:13Z] USUÁRIO · main:user#00000000003359#usr:SOCNE4QJ

# A faixa do número vira dado, para o leitor parar de conhecer campo por nome

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_gabaritos_faixa.sql` | **nova** — duas colunas em `legal_gabaritos` e três linhas preenchidas |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma função nova, nenhuma policy nova, nenhuma

   permissão.** ⚠️ **Coluna nova em tabela que já existe não mexe em ACL nem em RLS** — a

   `legal_gabaritos` já está com RLS ligado e com a policy de leitura. **Não crie nada disso.** Se

   algo além da migration parecer necessário, **pare e diga**.

2. 🔴 **NADA muda na tela.** O «13 de 23» continua 13 de 23. As colunas nascem nulas e **ninguém as

   lê ainda** — quem vai lê-las é o worker da Fly, que é outro passo e fora do Lovable.

---

## 3. Por quê — o pedaço do leitor que o gabarito ainda não cobre

3.1. O leitor tem esta função, e ela conhece **campo por nome**:

```js

function normalizar(campo, valor) {

  switch (campo) {

    case "aluguel_mensal":  return { num: numeroBR(valor), data: null };

    case "inicio_vigencia": return { num: null, data: dataBR(valor) };

    case "prazo_meses":     return { num: inteiro(valor, 1, 600), data: null };

    case "dia_vencimento":  return { num: inteiro(valor, 1, 31),  data: null };

    default:                return { num: null, data: null };

  }

}

```

3.2. ⭐ **A coluna `tipo` já resolve três das quatro linhas:** `moeda` → `numeroBR`, `data` →

`dataBR`, `numero` → `inteiro`, `texto` → nada.

3.3. 🔴 **Mas `prazo_meses` e `dia_vencimento` são os dois `tipo: numero` e têm faixas

diferentes — 1..600 e 1..31.** `tipo` diz **como converter**; não diz **entre que valores**.

⚠️ **Se a faixa ficar em código, toda categoria nova volta a exigir deploy do worker** — que é

exatamente o que a tabela veio eliminar.

3.4. ⭐ **E o encaixe é perfeito, medido no worker:** a assinatura já é

`inteiro(t, min, max)` e ela **ignora `min`/`max` nulos**:

```js

if (min != null && n < min) return null;

if (max != null && n > max) return null;

```

**Duas colunas nulas por padrão caem direto na função que já existe. Nada no conversor muda.**

---

## 4. A migration

```sql

alter table public.legal_gabaritos

  add column if not exists min_num numeric,

  add column if not exists max_num numeric;

comment on column public.legal_gabaritos.min_num is

  'Menor valor aceito, para tipo numero/moeda/percentual. Nulo = sem piso.';

comment on column public.legal_gabaritos.max_num is

  'Maior valor aceito. Nulo = sem teto. O leitor devolve nulo fora da faixa.';

-- As duas faixas da locação vêm do código do leitor, sem mudar nada:

-- `inteiro(valor, 1, 600)` e `inteiro(valor, 1, 31)`.

update public.legal_gabaritos set min_num = 1, max_num = 600

 where perfil = 'locacao' and campo = 'prazo_meses';

update public.legal_gabaritos set min_num = 1, max_num = 31

 where perfil = 'locacao' and campo = 'dia_vencimento';

-- O exercício do IPTU é um ano de quatro dígitos no cabeçalho. A faixa larga

-- serve só para recusar lixo de OCR, não para julgar o documento.

update public.legal_gabaritos set min_num = 2000, max_num = 2100

 where perfil = 'iptu' and campo = 'exercicio';

```

4.1. ⭐ **Só três linhas ganham faixa, e cada uma tem justificativa:** as duas da locação são

**cópia do que o código já faz**, e a do exercício recusa OCR quebrado.

4.2. 🔴 **NÃO invente faixa para o resto.** Em particular:

- **`area_construida` e `area_terreno` ficam NULAS** — eu não tenho medida de qual seria o teto de

  uma academia, e **teto inventado recusa valor legítimo em silêncio**. «Não sei» é melhor.

- **`total_a_pagar` e `aluguel_mensal` ficam NULOS** — são `moeda`, e piso ou teto ali seria palpite.

- **Campo de `tipo` `texto` ou `data` não tem faixa nenhuma.**

4.3. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora — **outra

conversa cria migrations neste mesmo projeto** — e **diga qual número usou**. O último que eu vi foi

o `0023`.

---

## O que não pode mudar

5. 🔴 **Nenhuma linha do gabarito é apagada nem acrescentada.** Continuam **8 na locação** e **11 no

   IPTU**, com os mesmos `campo`, `ordem`, `rotulo`, `tipo`, `obrigatorio` e `o_que_procurar`.

   ⚠️ **Os textos de `o_que_procurar` são cópia literal do array `CAMPOS` do leitor — se qualquer um

   mudar, o leitor passa a procurar outra coisa. Não encoste neles.**

6. 🔴 **`legal_worker_gabarito` não é tocada** — ela devolve colunas escolhidas a dedo, e **acrescentar

   `min_num`/`max_num` ao `RETURNS TABLE` dela seria `DROP` + `CREATE`, com todo o risco de ACL que

   isso trouxe duas vezes hoje.** ⏳ **Isso é o próximo passo, num prompt só dele. Aqui, não.**

7. **Nenhuma outra tabela, nenhuma policy, nenhuma função, nenhum índice.**

8. **As 22 policies `legal%` continuam 22.** **As 14 funções `legal_worker_*` continuam 14, todas em

   `postgres | service_role | worker_banco`.**

---

## Aceite

9. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **Qual número de migration.**

   2. **O gabarito inteiro, com as colunas novas:**

      ```sql

      select perfil, campo, ordem, tipo, obrigatorio, min_num, max_num

        from public.legal_gabaritos order by perfil, ordem;

      ```

      Espero **19 linhas** (8 + 11), com faixa **só** em `locacao/prazo_meses` (1–600),

      `locacao/dia_vencimento` (1–31) e `iptu/exercicio` (2000–2100). **Todo o resto nulo. Cole a

      tabela inteira.**

   3. 🔴 **Nenhum `o_que_procurar` mudou:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo))

        from public.legal_gabaritos;

      ```

      **Cole o md5** — eu comparo com o que medi antes da migration.

   4. **As 14 funções e as 22 policies:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid, 'EXECUTE')) as alcancaveis_por_anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies;

      ```

      Espero `14 · 0 · 22`. **Cole.**

   5. **Nada de dado mudou:**

      ```sql

      select (select count(*) from public.legal_campos) as campos,

             (select count(*) from public.legal_faixas) as faixas,

             (select count(*) from public.legal_documentos) as docs,

             (select count(*) from public.legal_contratos) as cadeias;

      ```

      Espero `16 · 7 · 3 · 2`. **Cole.**

   6. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e 814

      testes**; se vier menos, diga.

   7. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

      **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou quatro** se a

      ferramenta regerar o `types.ts` — **diga qual dos dois foi.**

---

## [2026-09-03T17:58:44Z] USUÁRIO · main:user#00000000003364#usr:TSHGOFC3

# A prosa que o leitor fala com o modelo também vira dado

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_perfis.sql` | **nova** — a tabela `legal_perfis`, RLS, duas linhas e a função de leitura do worker |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela.** O `types.ts` pode ser regerado sozinho pela

   ferramenta — isso é esperado. Se algo além disso parecer necessário, **pare e diga**.

2. 🔴 **NADA muda na tela e NADA muda no leitor.** A tabela nasce e ninguém a lê ainda — quem vai

   lê-la é o worker da Fly, e essa edição é minha, fora do Lovable, depois.

---

## 3. 🔴 O que eu descobri lendo o leitor, e por que a `legal_gabaritos` não basta

3.1. O `CAMPOS` do `leitor-extrai.js` é usado em **dois** lugares, e os dois pegam **só o nome**:

```js

274:  campo: { type: "string", enum: CAMPOS.map((c) => c[0]) },

557:  for (const [nome] of CAMPOS) {

```

⚠️ **As descrições nunca chegam ao modelo.** Ele descobre o que procurar pelo **nome do campo** e

pelas **75 linhas do `INSTRUCAO`**.

3.2. 🔴 **E o `INSTRUCAO` é inteiramente sobre locação:** o preâmbulo diz «contratos de locação não

residencial»; manda achar **a data do fecho antes das assinaturas** — que a Notificação de IPTU

**não tem**; e gasta ~38 linhas com **escalonamento**, que **só a locação tem**.

3.3. ⭐ **Trocar só o `CAMPOS` por uma consulta produziria lixo com cara de leitura:** o modelo

procuraria os 11 campos do IPTU com um prompt mandando achar assinatura e registrar degraus de

aluguel.

3.4. **A `legal_gabaritos` guarda campos. Prosa não cabe nela.** Daí esta tabela.

---

## 4. A tabela

```sql

create table public.legal_perfis (

  perfil        text primary key,

  -- «Você lê X e devolve uma ficha.» — a primeira linha do prompt.

  preambulo     text not null,

  -- Como um papel da cadeia altera outro (aditivo, retificação).

  regra_cadeia  text not null,

  -- Como achar a data DO DOCUMENTO. Muda por categoria e NÃO é um campo:

  -- é regra de leitura. A locação tem fecho; a Notificação de IPTU não tem.

  regra_data    text not null,

  -- Armadilhas próprias da categoria. Nulo = nenhuma.

  avisos        text,

  -- A categoria tem degraus de valor por mês? Só a locação, hoje.

  usa_faixas    boolean not null default false,

  ativo         boolean not null default true,

  constraint legal_perfis_perfil_ck

    check (perfil = any (array['locacao','franquia','iptu']))

);

alter table public.legal_perfis enable row level security;

create policy legal_perfis_ler on public.legal_perfis

  for select to authenticated

  using (public.legal_pode(auth.uid()));

```

4.1. 🔴 **O `enable row level security` não é opcional.** Este projeto tem

`ALTER DEFAULT PRIVILEGES` dando `arwdDxtm` em tabela nova para `anon` e `authenticated`, e a chave

`anon` é pública. **Tabela não tem corpo para se defender; RLS é o único cinto, e nasce desligado.**

4.2. ⭐ **Nenhuma policy de INSERT/UPDATE/DELETE, de propósito** — prosa do leitor muda por

migration, que é o que a torna revisável.

4.3. ⏳ **Sem linha para `franquia`.** Não há gabarito de franquia porque o contrato não chegou, e

prompt não se escreve sem documento na mão. **Não invente.**

---

## 5. 🔴 A linha da LOCAÇÃO é RECORTE LITERAL do `INSTRUCAO` de hoje

5.1. ⭐ **Esta é a trava de segurança de verdade, e desta vez ela trava mesmo:** se os textos forem

byte a byte iguais aos de hoje, o prompt que eu montar depois para locação **tem de sair idêntico ao

atual**, e dá para comparar as duas strings antes de subir qualquer coisa.

⚠️ **Não melhore, não corrija acentuação, não reescreva.** Inclusive as aspas escapadas.

```sql

insert into public.legal_perfis (perfil, preambulo, regra_cadeia, regra_data, avisos, usa_faixas)

values (

  'locacao',

  'Você lê contratos de locação não residencial brasileiros e devolve uma ficha.',

$cadeia$Uma cadeia pode ter contrato e aditivos. O aditivo ALTERA o contrato: quando

os dois falarem do mesmo campo, vale o mais recente, e diga isso em

`observacao`, citando o aditivo.$cadeia$,

$data$A DATA DE CADA DOCUMENTO — a terceira lista, `datas`.

Para CADA documento da cadeia, devolva a data do FECHO: aquela que vem logo

antes das assinaturas, quase sempre com a cidade na frente — "São Paulo, 01 de

novembro de 2024". É ela que diz qual papel é mais novo.

NÃO é a primeira data que você encontrar. Um contrato de locação costuma citar

a transcrição do imóvel, contratos anteriores e o início da vigência ANTES de

chegar ao fecho — e nenhuma dessas é a data do documento. O fecho fica no fim,

e costuma ser a última data do texto.

Não achou o fecho de um documento? Deixe esse documento FORA da lista. Data

ausente é melhor que data errada: com ela a cadeia é ordenada e um aditivo

anterior ao contrato é recusado, então uma data errada aqui estraga a leitura

inteira.$data$,

  null,

  true

);

```

5.2. ⚠️ **O bloco de ESCALONAMENTO (~38 linhas) NÃO entra na tabela.** Ele fica no código do leitor,

ligado pelo `usa_faixas`, porque é longo e é o mesmo para qualquer categoria que tenha degraus.

🔴 **Não copie ele para cá.**

5.3. ⚠️ **As TRÊS REGRAS e o aviso de OCR também ficam no código** — valem para todo documento, de

toda categoria. **Não copie.**

---

## 6. A linha do IPTU

Escrita a partir de `M4/Gabarito_IPTU_2026-09-01.md`, que saiu de quatro documentos reais.

```sql

insert into public.legal_perfis (perfil, preambulo, regra_cadeia, regra_data, avisos, usa_faixas)

values (

  'iptu',

  'Você lê Notificações de Lançamento de IPTU da Prefeitura de São Paulo e devolve uma ficha.',

$cadeia$Uma cadeia pode ter mais de uma Notificação do mesmo exercício, e o número NL

as ordena: a de número MAIOR cancela e substitui a anterior. O próprio documento

diz isso, com a mensagem "RETIFICACAO-CANCELA E SUBSTITUI NR 01". Quando duas

falarem do mesmo campo, vale a de NL maior, e diga isso em `observacao`, citando

a retificação.$cadeia$,

$data$A DATA DE CADA DOCUMENTO — a terceira lista, `datas`.

A Notificação NÃO tem fecho nem assinatura. Não procure "São Paulo, <data>"

antes de assinaturas: isso não existe neste documento.

O que data a Notificação é o EXERCÍCIO, e o fato gerador é sempre 1º de janeiro

dele. Para cada documento, devolva 01/01/<exercício>, com o ano impresso no

cabeçalho em "EXERCÍCIO".

NÃO use a data de emissão do rodapé: ela é a data em que a 2ª via foi tirada,

não a do lançamento, e pode ser meses depois.$data$,

$avisos$DUAS ARMADILHAS DESTE DOCUMENTO.

O "TOTAL A PAGAR" não é o imposto calculado. O demonstrativo predial traz um

"imposto a pagar" maior, e o TOTAL A PAGAR já desconta o valor compensado e soma

a atualização monetária. É o TOTAL A PAGAR que vale.

Contribuinte e Solicitante são pessoas diferentes na maioria dos documentos. O

contribuinte é quem deve o imposto; o solicitante é quem tirou a 2ª via, e

aparece no rodapé. Não troque um pelo outro. E se o contribuinte estiver como

"INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente: é uma

resposta, não uma falha de leitura.$avisos$,

  false

);

```

---

## 7. A função que o worker usa

⚠️ **`worker_banco` não enxerga uma tabela sequer** — só executa funções `legal_worker_*`.

```sql

create function public.legal_worker_perfil(_perfil text)

returns table(preambulo text, regra_cadeia text, regra_data text,

              avisos text, usa_faixas boolean)

language sql

stable

security definer

set search_path to 'public'

as $function$

  select p.preambulo, p.regra_cadeia, p.regra_data, p.avisos, p.usa_faixas

    from public.legal_perfis p

   where p.perfil = _perfil and p.ativo;

$function$;

-- As DUAS metades: `public` é um conceito, `anon` e `authenticated` são papéis

-- NOMEADOS com concessão explícita por ALTER DEFAULT PRIVILEGES. Revogar de um

-- não revoga do outro — errei isso pela metade duas vezes em 03/09.

revoke execute on function public.legal_worker_perfil(text) from public, anon, authenticated;

grant  execute on function public.legal_worker_perfil(text) to service_role, worker_banco;

```

7.1. 🔴 **`revoke` primeiro, `grant` depois.** ⚠️ **Se `worker_banco` não ficar com EXECUTE, o leitor

para em silêncio** quando eu ligar a leitura.

---

## O que não pode mudar

8. 🔴 **`legal_gabaritos` não é tocada** — 19 linhas, 8 locação e 11 IPTU, e o md5 dos

   `o_que_procurar` continua **`12f6c5a31c139104a25b43cdac12f209`**.

9. 🔴 **As 14 funções `legal_worker_*` existentes não são tocadas** — a nova é a décima quinta.

   ⚠️ **Confira que nenhuma perdeu `worker_banco`.**

10. **As 22 policies de hoje ficam.** ⚠️ **A nova (`legal_perfis_ler`) faz virar 23, e isso é

    esperado.**

11. **Nenhum dado existente muda:** `legal_campos 16 · legal_faixas 7 · legal_documentos 3 ·

    legal_contratos 2`.

---

## Aceite

12. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration.**

    2. 🔴 **RLS ligado:**

       ```sql

       select relname, relrowsecurity from pg_class where oid='public.legal_perfis'::regclass;

       ```

       Espero `true`. ⚠️ **Se vier `false`, PARE — a tabela está aberta para a internet.**

    3. **As duas linhas:**

       ```sql

       select perfil, usa_faixas, length(preambulo) as n_pre, length(regra_cadeia) as n_cad,

              length(regra_data) as n_data, coalesce(length(avisos),0) as n_avisos

         from public.legal_perfis order by perfil;

       ```

       Espero `iptu | false | 90 | …` e `locacao | true | 77 | … | 0`. **Cole.**

    4. 🔴 **O texto da locação é recorte literal.** Cole o resultado inteiro:

       ```sql

       select regra_data from public.legal_perfis where perfil = 'locacao';

       ```

       **Eu comparo linha a linha com o `INSTRUCAO` do `leitor-extrai.js`.**

    5. **As policies da tabela nova:**

       ```sql

       select policyname, cmd, roles::text, qual from pg_policies

        where schemaname='public' and tablename='legal_perfis';

       ```

       Espero **uma só**, `SELECT`, `{authenticated}`, `legal_pode(auth.uid())`.

       ⚠️ **Se houver policy de escrita, PARE e diga.**

    6. 🔴 **As quinze funções, e nenhuma alcançável pelo navegador:**

       ```sql

       select p.proname, array_to_string(p.proacl::text[], ' | ') as acl

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname like 'legal_worker%' order by 1;

       ```

       Espero **15 linhas**, **todas** em `postgres | service_role | worker_banco`. **Cole a tabela.**

    7. **A função devolve:**

       ```sql

       select perfil, (select count(*) from public.legal_worker_perfil(perfil)) as linhas

         from (values ('locacao'),('iptu'),('franquia')) v(perfil);

       ```

       Espero `1`, `1`, `0`. **Cole.**

    8. **O gabarito intacto:**

       ```sql

       select count(*), md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo))

         from public.legal_gabaritos;

       ```

       Espero **19** e **`12f6c5a31c139104a25b43cdac12f209`**. **Cole.**

    9. **Dados e policies:** `legal_campos 16 · legal_faixas 7 · legal_documentos 3 ·

       legal_contratos 2`, e **23** policies `legal%`. **Cole.**

    10. `bun run build` e `bun run test` passam. ⚠️ **Espero 75 arquivos e 814 testes** — se vier

        menos, diga.

    11. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der vazio,

        **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou quatro** com o

        `types.ts` regerado — **diga qual dos dois foi.**

---

## [2026-09-03T18:19:55Z] USUÁRIO · main:user#00000000003369#usr:RVCFATJ2

Ative Supabase para este projeto.

---

## [2026-09-03T18:23:13Z] USUÁRIO · main:user#00000000003371#usr:6GVN74ND

por que nao consigo conectar minha conta supabase

---

## [2026-09-03T18:46:11Z] USUÁRIO · main:user#00000000003373#usr:XIT3M44X

# A faixa chega ao leitor: `legal_worker_gabarito` devolve `min_num` e `max_num`

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_worker_gabarito_faixa.sql` | **nova** — `DROP` + `CREATE` de uma função, e a ACL dela recriada |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma tabela, nenhuma coluna, nenhuma

   policy, nenhuma linha de dado.** Se algo além da migration parecer necessário, **pare e

   diga**.

2. 🔴 **NADA muda na tela.** As colunas novas saem numa função que **hoje ninguém chama** —

   o worker da Fly ainda lê os campos do próprio código, e é ele que vai passar a chamar,

   noutro passo, fora do Lovable.

---

## 3. Por quê

3.1. O `legal_gabaritos` ganhou `min_num` e `max_num` na migration anterior, e as três

linhas que precisavam já estão preenchidas: `locacao/prazo_meses` 1–600,

`locacao/dia_vencimento` 1–31, `iptu/exercicio` 2000–2100.

3.2. 🔴 **Mas a função que o worker lê não devolve essas duas colunas**, então a faixa

continua presa no código do leitor:

```js

case "prazo_meses":    return { num: inteiro(valor, 1, 600), data: null };

case "dia_vencimento": return { num: inteiro(valor, 1, 31),  data: null };

```

3.3. ⚠️ **Enquanto isso não mudar, categoria nova continua exigindo deploy do worker** — que

é exatamente o que a tabela veio eliminar.

---

## 4. A migration

4.1. 🔴 **`CREATE OR REPLACE FUNCTION` não consegue mudar o `RETURNS TABLE`.** Tem de ser

`DROP` + `CREATE`. **E o `DROP` apaga a ACL** — por isso ela é recriada logo abaixo, e por

isso as duas linhas do fim não são opcionais.

```sql

drop function if exists public.legal_worker_gabarito(text);

create function public.legal_worker_gabarito(_perfil text)

returns table(campo text, ordem integer, rotulo text, tipo text,

              obrigatorio boolean, o_que_procurar text,

              min_num numeric, max_num numeric)

language sql

stable

security definer

set search_path to 'public'

as $$

  select g.campo, g.ordem, g.rotulo, g.tipo, g.obrigatorio, g.o_que_procurar,

         g.min_num, g.max_num

    from public.legal_gabaritos g

   where g.perfil = _perfil and g.ativo

   order by g.ordem;

$$;

-- SEMPRE as duas metades. Este schema tem ALTER DEFAULT PRIVILEGES concedendo

-- EXECUTE a `anon` e `authenticated` em TODA função nova, e a chave `anon` é

-- pública — vai no pacote do front. `public` é um conceito; `anon` e

-- `authenticated` são papéis NOMEADOS com concessão explícita. Revogar de um

-- NÃO revoga do outro. Isto já foi acertado pela metade duas vezes hoje, em

-- metades diferentes.

revoke execute on function public.legal_worker_gabarito(text) from public, anon, authenticated;

grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;

```

4.2. ⭐ **O corpo é o de hoje com duas colunas a mais no `select` e no `returns table`.**

Nada mais muda: continua `sql`, continua `stable`, continua `security definer`, continua

`set search_path to 'public'`, continua filtrando por `ativo` e ordenando por `ordem`.

4.3. **A ACL depois tem de ficar idêntica à de antes**, que eu medi agora:

`postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`.

4.4. ⚠️ **Migration do Drizzle são TRÊS arquivos** (`.sql`, `meta/NNNN_snapshot.json` e a

entrada no `meta/_journal.json`). **Confira o `_journal.json` na hora — outra conversa cria

migrations neste mesmo projeto** — e **diga qual número usou**. Pelo banco, a última

aplicada é a de índice 26, o que aponta para o arquivo `0025`; então o esperado é `0026`.

**Se o journal disser outra coisa, siga o journal e me diga.**

---

## O que não pode mudar

5. 🔴 **Nenhuma linha de `legal_gabaritos` é tocada.** Continuam **19 linhas ativas** (8 na

   locação, 11 no IPTU), com os mesmos `campo`, `ordem`, `rotulo`, `tipo`, `obrigatorio`,

   `o_que_procurar`, `min_num` e `max_num`.

6. 🔴 **Nenhuma outra função `legal_worker_*` é tocada.** São **15**, e só a

   `legal_worker_gabarito` muda. As outras **14** têm de sair com a definição idêntica.

7. **Nenhuma tabela, nenhuma coluna, nenhuma policy, nenhum índice, nenhum trigger.**

   As policies `legal%` continuam **23**.

8. 🔴 **Nenhuma função `legal_worker_*` pode ficar alcançável por `anon`.** É zero hoje e

   tem de sair zero.

---

## Aceite

9. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **Qual número de migration você usou**, e o que o `_journal.json` dizia antes.

   2. **A função nova, inteira:**

      ```sql

      select pg_get_functiondef(p.oid)

        from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname='legal_worker_gabarito';

      ```

      **Cole.**

   3. 🔴 **A ACL dela:**

      ```sql

      select coalesce(array_to_string(p.proacl, ' | '), 'SEM ACL — ERRADO') as acl

        from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname='legal_worker_gabarito';

      ```

      Espero exatamente `postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`.

      **Cole.** ⚠️ **Se aparecer `anon` ou `authenticated` aí, a migration está errada e o

      banco está aberto para o navegador.**

   4. **Contagem e porta fechada:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid, 'EXECUTE')) as alcancaveis_por_anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies;

      ```

      Espero `15 · 0 · 23`. **Cole.**

   5. 🔴 **As outras 14 funções não mudaram:**

      ```sql

      select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))

        from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname like 'legal_worker%'

         and p.proname <> 'legal_worker_gabarito';

      ```

      Espero **`eab11d8a48d8757c8fcc19cd76e2bee2`**. **Cole.**

   6. 🔴 **O gabarito não mudou, nem o texto nem a faixa:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,

             md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||coalesce(max_num::text,'~'),

                            E'\n' order by perfil, campo)) as faixa,

             count(*) as linhas

        from public.legal_gabaritos;

      ```

      Espero **`12f6c5a31c139104a25b43cdac12f209`**, **`f9296bf44738fc88fbe05ce619cbbe0a`**

      e **19**. **Cole os três.**

   7. **A função responde certo para as duas categorias:**

      ```sql

      select 'locacao' as perfil, campo, ordem, tipo, obrigatorio, min_num, max_num

        from public.legal_worker_gabarito('locacao')

      union all

      select 'iptu', campo, ordem, tipo, obrigatorio, min_num, max_num

        from public.legal_worker_gabarito('iptu')

      order by 1, 3;

      ```

      Espero **19 linhas** (8 + 11), com faixa **só** em `locacao/prazo_meses` (1–600),

      `locacao/dia_vencimento` (1–31) e `iptu/exercicio` (2000–2100), e **tudo o mais nulo**.

      **Cole a tabela inteira.**

   8. **As policies não mudaram:**

      ```sql

      select md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||coalesce(qual,'')||'|'||

                            coalesce(with_check,''), E'\n' order by tablename, policyname))

        from pg_policies where schemaname='public' and tablename like 'legal%';

      ```

      Espero **`c3cfb4422bf0c14078214d8d9ab68964`**. **Cole.**

   9. **Nada de dado mudou:**

      ```sql

      select (select count(*) from public.legal_campos) as campos,

             (select count(*) from public.legal_faixas) as faixas,

             (select count(*) from public.legal_documentos) as docs,

             (select count(*) from public.legal_contratos) as cadeias;

      ```

      Espero `16 · 7 · 3 · 2`. **Cole.**

  10. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e

      814 testes**; se vier menos, **diga**, porque quer dizer que algum arquivo não foi

      coletado.

  11. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

      vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou

      quatro** se a ferramenta regerar o `types.ts` — **diga qual dos dois foi.**

---

## [2026-09-03T19:22:32Z] USUÁRIO · main:user#00000000003378#usr:KYK7OZTX

# A área do IPTU deixa de sair `1`: o tipo `decimal` entra no gabarito

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_gabaritos_decimal.sql` | **nova** — o CHECK do `tipo` ganha `decimal`, e duas linhas do IPTU passam a usá-lo |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma função, nenhuma policy, nenhuma

   permissão, nenhuma coluna nova.** ⚠️ **Trocar CHECK de tabela não mexe em ACL nem em

   RLS** — a `legal_gabaritos` já está com RLS ligado e com a policy de leitura. **Não crie

   nada disso.** Se algo além da migration parecer necessário, **pare e diga**.

2. 🔴 **NADA muda na tela.** O `tipo` do gabarito não é lido por nenhum componente — medi:

   a tela puxa só `perfil, campo` da `legal_gabaritos`, para o denominador do «X de Y».

   Quem lê `tipo` é só o worker da Fly, que é outro passo e fora do Lovable.

---

## 3. Por quê — um número errado com cara de número certo

3.1. `area_construida` e `area_terreno` estão como **`tipo: numero`**. O worker converte

`numero` com esta função:

```js

function inteiro(t, min, max) {

  const m = String(t || "").match(/\d+/);   // <- a PRIMEIRA corrida de dígitos

  ...

}

```

3.2. 🔴 **Resultado medido:**

```

inteiro("1.234,50 m²")  ->  1

```

Uma área de 1.234,50 m² vira **1**.

3.3. 🔴 **E ele não falha alto.** Grava `1`, a tela mostra «1 m²», e a leitura parece

certa. **Número errado com aparência de número certo é pior que «não sei».**

3.4. ⚠️ **Está latente, não no ar:** nenhuma Notificação de IPTU foi lida ainda — as duas

cadeias existentes são de locação. **A primeira leitura de IPTU produziria isso.** Por isso

esta migration vem antes do deploy do worker, e não depois.

3.5. ⭐ **`moeda` não tem o problema** — `total_a_pagar` usa `numeroBR` e devolve 4689 para

"R$ 4.689,00". O buraco é só do `numero`, que é inteiro por construção e está certo assim

para `prazo_meses`, `dia_vencimento` e `exercicio`.

---

## 4. A migration

4.1. 🔴 **Existe um CHECK no `tipo`, e ele precisa mudar primeiro.** Hoje é

`texto, numero, data, moeda, percentual`. Sem tocar nele, o `update` é recusado.

```sql

-- O CHECK atual não conhece `decimal`. Trocar constraint é DROP + ADD; não há

-- ALTER CONSTRAINT para CHECK no Postgres.

alter table public.legal_gabaritos

  drop constraint if exists legal_gabaritos_tipo_ck;

alter table public.legal_gabaritos

  add constraint legal_gabaritos_tipo_ck

  check (tipo = any (array['texto','numero','data','moeda','percentual','decimal']));

comment on column public.legal_gabaritos.tipo is

  'Como o leitor converte o valor impresso. texto = não converte; numero = inteiro, '

  'com min_num/max_num; decimal = número com casas (área, medida); moeda = valor em '

  'reais; percentual = número com casas, do que está impresso; data = dd/mm/aaaa.';

-- As duas áreas do IPTU. São medidas com casas decimais, e `numero` as trunca

-- na primeira corrida de dígitos: "1.234,50 m²" viraria 1.

update public.legal_gabaritos set tipo = 'decimal'

 where perfil = 'iptu' and campo in ('area_construida', 'area_terreno');

```

4.2. 🔴 **NÃO mude mais nenhum `tipo`.** Em particular:

- **`exercicio` continua `numero`** — é um ano de quatro dígitos, inteiro por natureza, e

  a faixa 2000–2100 já o protege.

- **`prazo_meses` e `dia_vencimento` continuam `numero`** — são inteiros, e trocar a

  conversão deles mexeria em duas leituras que já estão conferidas e no ar.

- **`total_a_pagar` e `aluguel_mensal` continuam `moeda`.**

4.3. **Nenhuma linha é acrescentada nem apagada**, e `min_num`/`max_num` das duas áreas

**continuam nulos**: eu não tenho medida de qual seria o teto da área de uma academia, e

**teto inventado recusa valor legítimo em silêncio**.

4.4. ⚠️ **Migration do Drizzle são TRÊS arquivos** (`.sql`, `meta/NNNN_snapshot.json` e a

entrada no `meta/_journal.json`). **Confira o `_journal.json` na hora — outra conversa cria

migrations neste mesmo projeto** — e **diga qual número usou**. Pelo banco, a última

aplicada é a de índice 27, o que aponta para o arquivo `0026`; o esperado é `0027`.

**Se o journal disser outra coisa, siga o journal e me diga.**

---

## O que não pode mudar

5. 🔴 **O texto do gabarito não é tocado.** `o_que_procurar` de nenhuma das 19 linhas muda.

6. 🔴 **As faixas não são tocadas.** Continuam três: `locacao/prazo_meses` 1–600,

   `locacao/dia_vencimento` 1–31, `iptu/exercicio` 2000–2100, e todo o resto nulo.

7. 🔴 **Nenhuma função é tocada.** As 15 `legal_worker_*` continuam 15, com as definições

   idênticas, e **nenhuma alcançável por `anon`**.

8. **Nenhuma policy, nenhum índice, nenhuma coluna, nenhuma tabela.** As policies `legal%`

   continuam **23**.

---

## Aceite

9. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **Qual número de migration você usou**, e o que o `_journal.json` dizia antes.

   2. **O CHECK novo:**

      ```sql

      select pg_get_constraintdef(oid)

        from pg_constraint

       where conrelid = 'public.legal_gabaritos'::regclass

         and conname = 'legal_gabaritos_tipo_ck';

      ```

      Espero os **seis** valores, com `decimal` incluído. **Cole.**

   3. **Os tipos, todos:**

      ```sql

      select tipo, count(*) as quantos,

             string_agg(perfil||'.'||campo, ', ' order by perfil, ordem) as campos

        from public.legal_gabaritos group by tipo order by tipo;

      ```

      Espero **`data` 2 · `decimal` 2 · `moeda` 2 · `numero` 3 · `texto` 10**, e o `decimal`

      tem de ser **exatamente** `iptu.area_construida` e `iptu.area_terreno`. **Cole a

      tabela inteira.**

   4. 🔴 **O texto e as faixas NÃO mudaram:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,

             md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||coalesce(max_num::text,'~'),

                            E'\n' order by perfil, campo)) as faixa,

             count(*) as linhas

        from public.legal_gabaritos;

      ```

      Espero **`12f6c5a31c139104a25b43cdac12f209`**, **`f9296bf44738fc88fbe05ce619cbbe0a`**

      e **19**. **Cole os três.** ⚠️ **Se algum md5 vier diferente, alguma coisa a mais foi

      mexida — pare e diga.**

   5. **O `tipo` mudou, e só nas duas:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||tipo, E'\n' order by perfil, campo))

        from public.legal_gabaritos;

      ```

      Antes era `67035f556d0ebf08e668ccaeca57eec3`. **Espero um valor DIFERENTE** — este é o

      único md5 que deve mudar. **Cole.**

   6. **A função do worker devolve o tipo novo:**

      ```sql

      select campo, tipo, obrigatorio, min_num, max_num

        from public.legal_worker_gabarito('iptu') order by ordem;

      ```

      Espero **11 linhas**, com `area_construida` e `area_terreno` como **`decimal`** e faixa

      nula nas duas. **Cole.**

   7. **Funções e policies não mudaram:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid, 'EXECUTE')) as alcancaveis_por_anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies,

             (select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))

                from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as md5_funcoes;

      ```

      Espero `15 · 0 · 23` e o md5 **`5a82b3d8fcb17ad2f5e29f43eb553268`**. **Cole.**

   8. **Nada de dado mudou:**

      ```sql

      select (select count(*) from public.legal_campos) as campos,

             (select count(*) from public.legal_faixas) as faixas,

             (select count(*) from public.legal_documentos) as docs,

             (select count(*) from public.legal_contratos) as cadeias;

      ```

      Espero `16 · 7 · 3 · 2`. **Cole.**

   9. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e

      814 testes**; se vier menos, **diga**.

  10. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

      vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`), **ou

      quatro** se a ferramenta regerar o `types.ts` — **diga qual dos dois foi.**

---

## [2026-09-04T15:24:56Z] USUÁRIO · main:user#00000000003383#usr:DPYUPNLJ

# A categoria «Locação» passa a se chamar «Imóvel»

1. **Escopo.** **UMA linha, em UM arquivo. Nada mais.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/upload.ts` | o `label` da categoria `locacao`, dentro do `PERFIL_FICHA` |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhum componente,

   nenhuma rota, nenhum teste novo.** Se algo além dessa linha parecer necessário,

   **pare e diga**.

2. **A troca:**

   ```diff

   - locacao: { label: "Locação", usaPosicao: true, usaTipo: true, kindDoFinance: "locacao", ...

   + locacao: { label: "Imóvel",  usaPosicao: true, usaTipo: true, kindDoFinance: "locacao", ...

   ```

   **Só o texto entre aspas.** O resto da linha fica idêntico.

---

## 3. O que NÃO muda, e é a maior parte

3.1. 🔴 **A chave do perfil continua `locacao`.** Ela está no `CHECK` de duas tabelas

(`legal_contratos_perfil_ck` e `legal_gabaritos_perfil_ck`), na URL

(`?categoria=locacao`), no gabarito, no `legal_perfis` e nas duas cadeias que existem.

**Trocar a chave seria migration; trocar o rótulo não é.** Aqui só o rótulo muda.

3.2. 🔴 **O `substantivo` continua `{ um: "contrato", muitos: "contratos" }`.** É ele que

escreve «2 contratos» embaixo do nome da pasta e «nenhum contrato guardado» quando ela

está vazia. **Sob uma pasta chamada «Imóvel», «2 contratos» continua dizendo a verdade —

é o que está guardado lá dentro.** ⏳ Se for para virar «2 imóveis», é outra decisão e

outro pedido; **não mude agora.**

3.3. **`usaPosicao`, `usaTipo`, `kindDoFinance`, `papeis` e `papelPrincipal` não mudam.**

3.4. **As categorias `franquia` e `iptu` não são tocadas.**

---

## Aceite

4. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **O arquivo tocado.** Espero **um**. ⚠️ **O `git diff` de dentro do sandbox volta

      vazio** — se der vazio, **diga que deu vazio**.

   2. **A linha inteira, como ficou.** Cole.

   3. **A chave não mudou:**

      ```

      grep -n "locacao:" src/lib/legal/upload.ts

      ```

      Espero que a chave do objeto continue `locacao`. **Cole.**

   4. `bun run build` exit 0 e `bun run test` passam — cole o resumo. ⚠️ **Espero 75

      arquivos e 814 testes.** Se vier outro número, **diga qual**, porque nenhum teste

      devia depender desse rótulo — e se algum depender, **diga qual é** antes de mexer

      nele.

   5. ⚠️ **Confirme que a URL `?categoria=locacao` continua funcionando** — o rótulo é de

      tela, o parâmetro é a chave.

---

## [2026-09-04T15:28:03Z] USUÁRIO · main:user#00000000003387#usr:XMU7VOGX

# A marca do M4 Legal para de dizer «contrato» para quem tem um IPTU

1. **Escopo.** **DOIS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/upload.ts` | 9 textos dentro de `marcaLegal` |

   | `src/components/legal/LegalMarcaBotao.tsx` | 5 textos, e um comentário |

   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** um teste |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma permissão,

   nenhum campo novo em tipo nenhum, nenhum `if (perfil)`.** Se algo além disso parecer

   necessário, **pare e diga**.

2. 🔴 **Nenhuma lógica muda.** `marcaLegal` continua recebendo o mesmo `EstadoContrato`,

   decidindo pelos mesmos `status` e devolvendo os mesmos campos. **Só as palavras mudam.**

---

## 3. Por quê

3.1. O M4 Legal guarda **duas categorias** hoje — `locacao` e `iptu` — e vai guardar

`franquia`. **A marca no cartão do Finance fala como se todas fosseam contrato de locação.**

Com uma Notificação de IPTU cadastrada, o cartão diz «Sem contrato no M4 Legal», «Lendo o

contrato», «Conciliado com o contrato».

3.2. 🔴 **E o botão diz «Adicionar aditivo ou anexo».** `aditivo` e `anexo` são os papéis da

**locação**; os do IPTU são `notificacao`, `boleto`, `comprovante`, `anexo`. **Aditivo não

existe em IPTU.**

3.3. ⭐ **A saída NÃO é template por categoria, e a razão está escrita no `CLAUDE.md` §3:**

> *onde o texto pode ser neutro, neutro ganha. Em português o gênero muda com a palavra

> («o contrato lido», «a notificação lida»); template por categoria carrega concordância, e

> concordância errada é pior que texto genérico.*

**«o contrato guardado» e «a notificação guardada» não são a mesma frase com uma palavra

trocada** — mudam artigo e particípio. Um template por categoria teria de carregar a

concordância inteira, e é aí que ele erra em silêncio.

3.4. ⭐ **Por isso não entra campo novo no `PERFIL_FICHA` nem no `EstadoContrato`.** A

palavra neutra resolve os catorze casos, e a categoria continua não sendo assunto da marca.

3.5. **A palavra é «documento», e não «papel».** Duas razões: a contagem que já aparece no

balão diz «2 documentos», e a tabela é `legal_documentos`; e **`papel` já significa outra

coisa neste sistema** — `legal_documentos.papel` é o PAPEL do documento na cadeia

(`contrato`, `aditivo`, `notificacao`…). Usar «papel» na prosa ao lado disso é palavra

emprestada, e §6.2.1 diz o que dá nisso.

---

## 4. As trocas em `src/lib/legal/upload.ts`, dentro de `marcaLegal`

**Nove, e só o texto entre aspas muda:**

| de | para |

|---|---|

| `titulo: "Sem contrato no M4 Legal"` | `titulo: "Sem documento no M4 Legal"` |

| `frase: "Este cadastro ainda não tem contrato guardado."` | `frase: "Este cadastro ainda não tem documento guardado."` |

| `titulo: "Lendo o contrato"` | `titulo: "Lendo o documento"` |

| `frase: "Os campos foram conferidos contra o contrato. Ainda não foi comparado com este cadastro."` | `frase: "Os campos foram conferidos contra o documento. Ainda não foi comparado com este cadastro."` |

| `frase: e.ocrErro ?? "A leitura do contrato falhou."` | `frase: e.ocrErro ?? "A leitura falhou."` |

| `titulo: "Contrato arquivado no M4 Legal"` | `titulo: "Arquivado no M4 Legal"` |

| `titulo: "Falta responder quando este contrato paga"` | `titulo: "Falta responder quando este documento paga"` |

| `frase: "Ninguém respondeu em que mês este contrato paga. Sem isso, as datas não podem ser comparadas com o cadastro."` | `frase: "Ninguém respondeu em que mês este documento paga. Sem isso, as datas não podem ser comparadas com o cadastro."` |

| `frase: v.divergencias[0] ?? "O cadastro não bate com o contrato."` | `frase: v.divergencias[0] ?? "O cadastro não bate com o documento."` |

| `titulo: "Conciliado com o contrato"` | `titulo: "Conciliado com o documento"` |

4.1. ⚠️ **`frase: "O cadastro bate com o papel."` NÃO muda.** Ela já é neutra, e a imagem

é boa. Fica anotado que «papel» aparece ali com outro sentido; **não é para trocar agora.**

---

## 5. As trocas em `src/components/legal/LegalMarcaBotao.tsx`

| de | para |

|---|---|

| `? "Contrato" // desabilitada abaixo` | `? "Documento" // desabilitada abaixo` |

| `: "Importar contrato"` **(as duas ocorrências)** | `: "Importar documento"` |

| `? "Enviar o contrato principal"` | `? "Enviar o documento principal"` |

| `: "Adicionar aditivo ou anexo"` | `: "Adicionar documento"` |

5.1. 🔴 **`"Adicionar aditivo ou anexo"` é a mais importante das catorze.** As outras dizem

uma palavra imprecisa; **esta oferece uma ação que não existe na categoria.**

5.2. E o comentário da linha 33, que hoje diz `nada pode dizer "sem contrato"`, passa a

dizer `nada pode dizer "sem documento"` — senão ele descreve um texto que não existe mais.

5.3. ⚠️ **O `titulo: "Contrato"` do estado `carregando`** (linha ~35 de `LegalMarcaBotao`,

no objeto `m`) também vira `"Documento"`. **São dois lugares diferentes com a mesma

palavra** — o `titulo` do objeto neutro e o `rotuloB`. **Troque os dois.**

---

## 6. O teste — e ele é a parte que falta hoje

6.1. 🔴 **Nenhum teste de hoje toca nenhuma das catorze frases.** O `describe("marcaLegal")`

afirma três títulos, e nenhum deles contém «contrato». **Então «814 testes passaram» não

prova nada sobre esta mudança**, e é exatamente o defeito que o `CLAUDE.md` §1 manda evitar.

6.2. **Acrescente ao `describe("marcaLegal")` de `src/lib/legal/__tests__/legalPuro.test.ts`

um teste que varre TODOS os estados possíveis** e afirma que nenhum título e nenhuma frase

contém a palavra «contrato»:

```ts

it("nenhum texto da marca diz «contrato» — a categoria pode ser IPTU", () => {

  const estados: (EstadoContrato | null)[] = [

    null,

    { contratoId: "c", status: "recebido",  paginasLidas: 0, paginasTotal: null, ocrErro: null },

    { contratoId: "c", status: "lendo",     paginasLidas: 1, paginasTotal: 9,    ocrErro: null },

    { contratoId: "c", status: "lido",      paginasLidas: 9, paginasTotal: 9,    ocrErro: null },

    { contratoId: "c", status: "erro",      paginasLidas: 0, paginasTotal: null, ocrErro: null },

    { contratoId: "c", status: "arquivado", paginasLidas: 9, paginasTotal: 9,    ocrErro: null },

    { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9,    ocrErro: null },

    // conferido + veredito: cobre semRegime, divergência e conciliado

    { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,

      veredito: { resumo: { confere: 1, diverge: 0, comparaveis: 1 }, divergencias: [], semRegime: true } },

    { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,

      veredito: { resumo: { confere: 0, diverge: 1, comparaveis: 1 }, divergencias: ["aluguel"], semRegime: false } },

    { contratoId: "c", status: "conferido", paginasLidas: 9, paginasTotal: 9, ocrErro: null,

      veredito: { resumo: { confere: 1, diverge: 0, comparaveis: 1 }, divergencias: [], semRegime: false } },

  ];

  for (const e of estados) {

    const m = marcaLegal(e);

    expect(`${m.titulo} ${m.frase}`).not.toMatch(/contrato/i);

  }

});

```

6.3. ⚠️ **Se o tipo `EstadoContrato` exigir campos que eu não pus acima, complete-os — mas

NÃO mude o tipo.** E se algum estado que eu listei não existir, **diga qual e siga com os

que existem**, em vez de inventar.

6.4. ⚠️ **Este teste tem de FALHAR antes da troca e passar depois.** Se ele passar antes,

alguma coisa está errada no teste — **diga.**

---

## O que não pode mudar

7. 🔴 **Nenhuma lógica de `marcaLegal`.** Mesmos `status`, mesmos ramos, mesmos

   `opacidade`, `badge`, `badgeTexto`, `acao`, `placar`, `divergencias`.

8. 🔴 **Os três títulos que os testes de hoje já afirmam continuam letra por letra:**

   `"Degraus não lidos — não dá para conciliar"`, `"Não concilia · 1 divergência"`,

   `"Lido, ainda não conferido"`.

9. **`PERFIL_FICHA`, `EstadoContrato`, `contagemDaCategoria` e `MarcaLegal` não ganham nem

   perdem campo.**

10. **Nenhum arquivo do Finance, do Care ou do worker.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **três**. ⚠️ **O `git diff` de dentro do sandbox

       volta vazio** — se der vazio, **diga que deu vazio**.

    2. **A varredura, no código:**

       ```

       grep -rn "contrato" src/lib/legal/upload.ts src/components/legal/LegalMarcaBotao.tsx

       ```

       **Cole o resultado.** Espero que sobrem **só** ocorrências que NÃO são texto de tela:

       `contratoId`, `EstadoContrato`, `legal_contratos`, `PerfilContrato`, o

       `substantivo: { um: "contrato" }` do `PERFIL_FICHA` (que é dado da categoria e fica),

       nomes de tipo e comentários que falem da categoria locação. ⚠️ **Se sobrar alguma

       string entre aspas que vá para a tela, diga qual e por quê.**

    3. **O teste novo falhava antes?** Rode-o contra o código velho se conseguir, ou

       explique por que não deu. **Não diga «deve falhar».**

    4. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 815 testes** (814 mais o

       novo). Se vier outro número, **diga qual.**

    5. `bun run build` exit 0 — cole.

    6. ⚠️ **Confirme que nenhum título que os testes já afirmavam mudou** — os três do

       item 8.

---

## [2026-09-04T15:48:55Z] USUÁRIO · main:user#00000000003393#usr:B6LLAPTB

# O balão diz o nome do papel principal da categoria certa

1. **Escopo.** **TRÊS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/upload.ts` | `EstadoContrato` ganha `perfil?`; **nova** função pura `avisoSemPrincipal` |
   | `src/lib/legal/contratos.functions.ts` | o `select` e o objeto de `listEstadoPorExtra` passam a levar `perfil` |
   | `src/components/legal/LegalMarcaBotao.tsx` | as duas frases do bloco `semContratoPrincipal` |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** três testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma permissão.**
   Se algo além disso parecer necessário, **pare e diga**.

---

## 2. Por quê — duas frases que o L68 não pegou

2.1. O L68 tirou «contrato» de catorze textos. **Estas duas ficaram**, e eu não as tinha
mapeado porque li o arquivo aos pedaços:

```tsx
{est?.semContratoPrincipal && (
  <>
    

Cadeia sem o contrato principal — só aditivo ou anexo.


    

No painel de envio, marque o arquivo como Contrato no seletor de papel.


  
)}
```

2.2. 🔴 **Elas mentem para o IPTU.** `aditivo` e `anexo` são papéis da **locação**; os do IPTU
são `notificacao`, `boleto`, `comprovante`, `anexo`. E o principal do IPTU é a **Notificação**,
não o Contrato. É a irmã gêmea do «Adicionar aditivo ou anexo», que o L68 corrigiu.

2.3. ⭐ **Mas aqui neutralizar não serve, e a razão importa.** As catorze do L68 **descrevem
estado** — «Lendo o documento», «Arquivado no M4 Legal» —, e para descrever a palavra
genérica basta. **Estas duas são INSTRUÇÃO**: aparecem porque falta algo, e o único trabalho
delas é dizer o que fazer. «Marque com o papel principal» obriga a pessoa a abrir o seletor
para descobrir qual é — **a frase falha naquilo para que existe.**

2.4. ⭐ **O dado já existe:** `PERFIL_FICHA[perfil].papelPrincipal` é `"contrato"` na locação
e `"notificacao"` no IPTU; `PAPEL_LABEL` traduz para «Contrato» e «Notificação». **Nada é
inventado nem duplicado** — é a convenção do projeto: *se muda por categoria, é campo na
ficha da categoria.*

---

## 3. `src/lib/legal/upload.ts`

3.1. **`EstadoContrato` ganha um campo, e ele é OPCIONAL:**

```ts
  /**
   * A categoria da cadeia. Opcional de propósito: `marcaLegal` não precisa dela,
   * e os testes que já existem montam `EstadoContrato` sem ela. Quem precisa é a
   * tela, para nomear o papel principal da categoria certa.
   */
  perfil?: PerfilContrato;
```

⚠️ **`PerfilContrato` é declarado neste mesmo arquivo — não acrescente import.**

3.2. **Nova função pura, no fim do arquivo, junto das outras:**

```ts
/**
 * As duas frases do balão quando a cadeia está sem o documento principal.
 *
 * Função pura para poder ser testada — o componente só imprime o que ela devolve.
 * É o mesmo caminho do `contagem.ts`: a regra sai do JSX e ganha teste.
 *
 * Sem `perfil`, cai no texto neutro. 🔴 Genérico é pior que específico, mas é
 * MUITO melhor que mentiroso: dizer «Contrato» para um IPTU manda a pessoa
 * procurar um papel que não existe naquele seletor.
 *
 * A frase não leva artigo antes do nome do papel — «o Contrato» e «a Notificação»
 * mudam o artigo, e template com concordância erra em silêncio. É a mesma forma
 * que `mensagemSePrincipalDuplicado` já usa.
 */
export function avisoSemPrincipal(perfil: PerfilContrato | undefined): {
  aviso: string;
  /** O rótulo do papel principal, ou `null` quando a categoria não veio. */
  papel: string | null;
} {
  const ficha = perfil ? PERFIL_FICHA[perfil] : null;
  if (!ficha) {
    return { aviso: "Falta o documento principal desta cadeia.", papel: null };
  }
  const papel = PAPEL_LABEL[ficha.papelPrincipal];
  return { aviso: `Falta o principal desta cadeia: ${papel}.`, papel };
}
```

---

## 4. `src/lib/legal/contratos.functions.ts` — duas linhas

4.1. Em `listEstadoPorExtra`, o `select` da função `buscar` (por volta da linha 22):

```diff
-        .select("id, extra_id, status, ficha, regime_pagamento, faixas_aviso")
+        .select("id, extra_id, status, ficha, regime_pagamento, faixas_aviso, perfil")
```

4.2. No objeto montado (por volta da linha 102), **acrescente uma linha**:

```diff
         semContratoPrincipal: temPendenciaSemPrincipal((c as { ficha?: unknown }).ficha),
         faixasAviso: (c as { faixas_aviso?: string | null }).faixas_aviso ?? null,
+        perfil: (c as { perfil?: string }).perfil as PerfilContrato | undefined,
       };
```

⚠️ **`PerfilContrato` já está importado neste arquivo** (linha 4). Não duplique o import.

🔴 **Nenhuma outra linha desta função muda.** O `escolherCadeiaPorExtra`, o veredito, os
degraus e as três consultas em lote ficam idênticos.

---

## 5. `src/components/legal/LegalMarcaBotao.tsx` — as duas frases

5.1. **O import ganha três nomes:**

```diff
-import { marcaLegal, type EstadoContrato } from "@/lib/legal/upload";
+import { marcaLegal, avisoSemPrincipal, type EstadoContrato } from "@/lib/legal/upload";
```

5.2. **O bloco inteiro vira:**

```tsx
{est?.semContratoPrincipal && (() => {
  const av = avisoSemPrincipal(est.perfil);
  return (
    <>
      

{av.aviso}


      


        No painel de envio, marque o arquivo{" "}
        {av.papel ? <>como {av.papel} : "com o papel principal"}{" "}
        no seletor de papel.
      


    
  );
})()}
```

5.3. **O resultado na tela, por categoria:**

| categoria | primeira linha | segunda linha |
|---|---|---|
| Locação | Falta o principal desta cadeia: **Contrato**. | …marque o arquivo como **Contrato** no seletor de papel. |
| IPTU | Falta o principal desta cadeia: **Notificação**. | …marque o arquivo como **Notificação** no seletor de papel. |
| Franquia | Falta o principal desta cadeia: **Contrato**. | …marque o arquivo como **Contrato** no seletor de papel. |
| *(sem `perfil`)* | Falta o documento principal desta cadeia. | …marque o arquivo com o papel principal no seletor de papel. |

---

## 6. Os testes — três, no `legalPuro.test.ts`

```ts
describe("avisoSemPrincipal", () => {
  it("nomeia o papel principal de cada categoria", () => {
    expect(avisoSemPrincipal("locacao").papel).toBe("Contrato");
    expect(avisoSemPrincipal("iptu").papel).toBe("Notificação");
    expect(avisoSemPrincipal("franquia").papel).toBe("Contrato");
  });

  it("sem categoria cai no neutro, e o neutro não nomeia papel nenhum", () => {
    const a = avisoSemPrincipal(undefined);
    expect(a.papel).toBeNull();
    expect(a.aviso).not.toMatch(/contrato|notifica|aditivo|boleto/i);
  });

  // O arame de tropeço: o aviso de uma categoria não pode carregar a palavra de outra.
  it("o aviso do IPTU não diz «contrato» nem «aditivo»", () => {
    expect(avisoSemPrincipal("iptu").aviso).not.toMatch(/contrato|aditivo/i);
  });
});
```

6.1. ⚠️ **Acrescente `avisoSemPrincipal` ao import de `"../upload"`** que já existe no topo do
arquivo de teste.

---

## O que não pode mudar

7. 🔴 **`perfil` é OPCIONAL.** Se virar obrigatório, todos os testes que hoje montam um
   `EstadoContrato` sem ele quebram. **Não os altere para acomodar um campo obrigatório** —
   o campo é que nasce opcional.
8. 🔴 **`marcaLegal` não é tocada.** Ela não lê `perfil` e não deve passar a ler: as catorze
   frases dela ficam neutras, e é assim que tem de ser — elas descrevem estado.
9. **O teste que o L68 acrescentou** («nenhum texto da marca diz «contrato»») continua
   passando sem alteração.
10. **Nenhum arquivo do Finance, do Care ou do worker.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **quatro**. ⚠️ **O `git diff` de dentro do sandbox
       volta vazio** — se der vazio, **diga que deu vazio**.

    2. **A função nova, inteira.** Cole `avisoSemPrincipal` como ficou.

    3. **O bloco do componente, inteiro.** Cole o `{est?.semContratoPrincipal && …}`.

    4. 🔴 **A varredura, no código:**
       ```
       grep -rn "aditivo\|Contrato\|contrato" src/components/legal/LegalMarcaBotao.tsx
       ```
       **Cole o resultado.** ⚠️ **Não pode sobrar nenhuma string de tela** com «contrato» ou
       «aditivo». O que PODE sobrar: `EstadoContrato` (tipo), `contratoId`,
       `/legal/contratos/$contratoId` (rota), `semContratoPrincipal` (campo), e comentários.
       **Se sobrar alguma entre aspas que vá para a tela, diga qual.**

    5. **`perfil` chega mesmo do banco:**
       ```
       grep -n "perfil" src/lib/legal/contratos.functions.ts | head -20
       ```
       **Cole.** Espero ver o `perfil` no `select` de `listEstadoPorExtra` **e** no objeto
       montado.

    6. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 818 testes** (815 mais os
       três novos). Se vier outro número, **diga qual.**

    7. `bun run build` exit 0 — cole.

    8. ⚠️ **Confirme que o teste do L68 continua passando sem alteração** — o «nenhum texto
       da marca diz «contrato»». **Se você precisou mexer nele, pare e diga por quê.**

---

## [2026-09-04T16:03:49Z] USUÁRIO · main:user#00000000003398#usr:N4FIUPFB

# O campo válido passa a vir do gabarito, e não de uma lista no CHECK

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `drizzle/migrations/00NN_legal_campos_campo_do_gabarito.sql` | **nova** — derruba um CHECK e põe a validação dentro de `legal_worker_campo` |

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma tabela nova, nenhuma coluna nova,

   nenhuma policy, nenhuma permissão nova.** Se algo além da migration parecer necessário,

   **pare e diga**.

---

## 2. Por quê — o IPTU foi lido e o banco recusou a ficha

2.1. Hoje, 04/09 às 15:59, a primeira Notificação de IPTU foi lida. **O leitor funcionou**:

o OCR passou, a extração rodou 27 segundos, o modelo devolveu a ficha com os 11 campos. 🔴 **E

o banco recusou na hora de gravar o primeiro:**

```

new row for relation "legal_campos" violates check constraint "legal_campos_campo_ck"

```

2.2. **O CHECK lista os oito campos da locação:**

```sql

CHECK (campo = ANY (ARRAY['aluguel_mensal','inicio_vigencia','prazo_meses','indice_reajuste',

                          'dia_vencimento','locador','imovel_endereco','imovel_matricula']))

```

**Os onze do IPTU não estão nele.** A cadeia ficou com `extracao_status = 'erro'` e **zero

campos gravados**.

2.3. 🔴 **Acrescentar os onze nomes ao CHECK seria a correção errada.** Toda categoria nova

voltaria a exigir uma migration aqui — e foi exatamente isso que a corrente L69→L74 eliminou

do leitor. **A lista dos campos válidos já existe, e é o `legal_gabaritos`.**

2.4. ⭐ **E validar pelo gabarito é MAIS rigoroso que o CHECK, não menos:** o CHECK aceitaria

`aluguel_mensal` numa cadeia de IPTU. O gabarito não aceita — ele sabe que campo pertence a

que categoria.

---

## 3. A migration

```sql

-- O CHECK conhecia oito nomes, todos de locação. A lista de campos válidos é o

-- `legal_gabaritos`, e um CHECK não pode consultar outra tabela — então a

-- validação desce para a função que já é a única porta de escrita.

alter table public.legal_campos

  drop constraint if exists legal_campos_campo_ck;

```

3.1. **E `legal_worker_campo` ganha a guarda, no começo do corpo**, logo depois do `declare`

e **antes** de qualquer outra coisa:

```sql

  -- O campo tem de estar no gabarito ATIVO da categoria DESTA cadeia. Substitui

  -- o antigo `legal_campos_campo_ck`, que listava oito nomes de locação e

  -- recusava os onze do IPTU. Isto é mais estrito que o CHECK era: ele aceitaria

  -- `aluguel_mensal` numa cadeia de IPTU; o gabarito não aceita.

  if not exists (

    select 1

      from public.legal_contratos c

      join public.legal_gabaritos g on g.perfil = c.perfil and g.ativo

     where c.id = _contrato_id and g.campo = _campo

  ) then

    raise exception 'campo "%" nao existe no gabarito da categoria desta cadeia', _campo;

  end if;

```

3.2. 🔴 **Use `CREATE OR REPLACE FUNCTION` e cole o corpo INTEIRO da função atual com essa

guarda acrescentada.** A assinatura **não muda** (mesmos 12 parâmetros, mesmos tipos, mesma

ordem), então `CREATE OR REPLACE` basta e **a ACL é preservada** — não há `DROP`.

3.3. ⚠️ **Confira a ACL depois mesmo assim** (item 4 do aceite). Ela tem de continuar

`postgres | service_role | worker_banco`.

3.4. 🔴 **Nada mais do corpo de `legal_worker_campo` muda.** Em particular, ficam idênticos:

- a checagem de que o documento pertence à cadeia;

- o `alvo` com `regexp_replace` e o mínimo de 12 caracteres úteis;

- 🔴 **a REGRA 2** — o trecho tem de existir na página citada;

- ⭐ **e o bloco `igual` de 31/08**, que preserva `conferido_em`, `conferido_por` e

  `valor_confirmado` quando a releitura devolve exatamente o mesmo. **Esse bloco é o que

  impede uma releitura de custar as conferências; não encoste nele.**

3.5. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora —

**outra conversa cria migrations neste mesmo projeto** — e **diga qual número usou.** Pelo

banco, a última aplicada é a de índice 28, o que aponta para o arquivo `0027`; o esperado é

`0028`.

---

## O que não pode mudar

4. 🔴 **`legal_faixas_campo_ck` NÃO é tocado.** Ele diz `campo = 'aluguel_mensal'`, e hoje

   isso está certo: só a locação usa faixas, e o IPTU tem `usa_faixas = false`. ⏳ Fica para

   quando existir categoria com escalonamento de outro campo.

5. 🔴 **Os outros CHECKs de `legal_campos` ficam:** `legal_campos_citacao_ck`,

   `legal_campos_valor_ck` e `legal_campos_confianca_ck`. **Só o `_campo_ck` sai.**

6. **Nenhuma linha de dado é apagada nem alterada.** As duas cadeias de locação continuam

   com 8 campos cada.

7. **Nenhuma outra função, nenhuma policy.** As `legal_worker_*` continuam **15**, e

   **nenhuma alcançável por `anon`**.

---

## Aceite

8. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **Qual número de migration**, e o que o `_journal.json` dizia antes.

   2. **O CHECK sumiu:**

      ```sql

      select conname from pg_constraint

       where conrelid='public.legal_campos'::regclass and contype='c' order by conname;

      ```

      Espero **três**: `legal_campos_citacao_ck`, `legal_campos_confianca_ck`,

      `legal_campos_valor_ck`. **Sem o `_campo_ck`. Cole.**

   3. **A função nova, inteira.** Cole o `pg_get_functiondef` de `legal_worker_campo`.

      ⚠️ Vou conferir que a REGRA 2 e o bloco `igual` continuam lá, palavra por palavra.

   4. 🔴 **A ACL dela:**

      ```sql

      select coalesce(array_to_string(p.proacl,' | '),'SEM ACL — ERRADO')

        from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname='legal_worker_campo';

      ```

      Espero `postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`. **Cole.**

   5. **A guarda funciona nos dois sentidos** — rode os dois e cole:

      ```sql

      -- deve dar TRUE: campo do IPTU existe no gabarito do IPTU

      select exists (select 1 from public.legal_gabaritos

                      where perfil='iptu' and campo='cadastro_imovel' and ativo) as iptu_ok;

      -- deve dar FALSE: campo de locação NÃO existe no gabarito do IPTU

      select exists (select 1 from public.legal_gabaritos

                      where perfil='iptu' and campo='aluguel_mensal' and ativo) as locacao_no_iptu;

      ```

      Espero `true` e `false`.

   6. **Nada mudou no resto:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid,'EXECUTE')) as alcancaveis_por_anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies,

             (select count(*) from public.legal_campos) as campos,

             (select count(*) from public.legal_gabaritos) as gabarito;

      ```

      Espero `15 · 0 · 23 · 16 · 19`. **Cole.**

   7. 🔴 **As outras 14 funções não mudaram:**

      ```sql

      select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))

        from pg_proc p join pg_namespace n on n.oid=p.pronamespace

       where n.nspname='public' and p.proname like 'legal_worker%'

         and p.proname <> 'legal_worker_campo';

      ```

      **Cole o md5** — eu comparo com o que medi antes.

   8. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e 818

      testes**; se vier outro número, **diga qual.**

   9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

      vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`).

---

## [2026-09-04T16:44:02Z] USUÁRIO · main:user#00000000003403#usr:ARAXIKBD

Ative Supabase para este projeto.

---

## [2026-09-04T16:48:16Z] USUÁRIO · main:user#00000000003405#usr:MUI6PNJW

# O IPTU: a armadilha é o IMPOSTO CALCULADO, não o «imposto a pagar»

1. **Escopo. UMA migration, com três `update` de texto. Nenhum arquivo de aplicação.**

   Arquivo novo: `drizzle/migrations/00NN_legal_iptu_texto_do_imposto.sql`

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma função, nenhuma tabela, nenhuma

   coluna, nenhuma policy, nenhuma permissão.** ⚠️ **Nenhuma linha é acrescentada nem

   apagada** — só o texto de três células muda. Se algo além disso parecer necessário,

   **pare e diga**.

2. **Por quê.** A conta impressa na Notificação é:

   ```

   IMPOSTO CALCULADO                122.953,84

   DEDUÇÕES/ACRÉSCIMOS               −4.378,14

                                   ───────────

   IMPOSTO A PAGAR (D) — predial    118.575,70

   IMPOSTO A PAGAR (E) — territorial      0,00

   TOTAL DOS IMPOSTOS (D)+(E)       118.575,70

    − VALOR COMPENSADO                    0,00

    + ATUALIZAÇÃO MONETÁRIA               0,00

                                   ───────────

   TOTAL A PAGAR                    118.575,70

   ```

   O `o_que_procurar` de hoje diz «ATENÇÃO: não é o "imposto a pagar" do demonstrativo

   predial». 🔴 **Mas o IMPOSTO A PAGAR do demonstrativo É 118.575,70** — o mesmo número.

   **O que difere é o "IMPOSTO CALCULADO"**, que vem antes das deduções/acréscimos. O

   `avisos` do `legal_perfis` repete a mesma confusão.

   ⚠️ **Nota honesta, para não induzir a erro:** na leitura de hoje o modelo **não** recusou

   o valor por causa desse texto — **o OCR não entregou número nenhum daquele bloco**, e ele

   devolveu «não encontrado» com a justificativa certa. **Este prompt conserta um texto

   errado; ele não conserta a leitura de hoje.**

   ⚠️ **E por que o texto enganou:** neste documento o valor compensado e a atualização são

   **zero**, então (D) e o TOTAL A PAGAR coincidem. **Num IPTU com valor compensado eles

   divergem** — e aí a escolha do TOTAL A PAGAR continua sendo a certa. O texto estava

   errado; o campo, não.

3. **A migration.**

```sql

-- 1) A armadilha do valor: o que difere é o IMPOSTO CALCULADO, não o

--    «imposto a pagar».

update public.legal_gabaritos

   set o_que_procurar =

     'o "TOTAL A PAGAR" do bloco VALOR A PAGAR, no fim do documento. '

     'ATENÇÃO: não é o "IMPOSTO CALCULADO" do demonstrativo, que vem antes das '

     'deduções/acréscimos e é maior. O TOTAL A PAGAR é o total dos impostos '

     'menos o valor compensado mais a atualização monetária — e é ele que vale.'

 where perfil = 'iptu' and campo = 'total_a_pagar';

-- 2) O mesmo conserto no aviso da categoria, que repetia a confusão.

update public.legal_perfis

   set avisos =

     E'DUAS ARMADILHAS DESTE DOCUMENTO.\n'

     E'O "TOTAL A PAGAR" não é o "IMPOSTO CALCULADO". O demonstrativo traz o imposto\n'

     E'calculado ANTES das deduções e acréscimos, e ele é maior. O TOTAL A PAGAR, no\n'

     E'bloco VALOR A PAGAR, já desconta o valor compensado e soma a atualização\n'

     E'monetária. É o TOTAL A PAGAR que vale.\n'

     E'Contribuinte e Solicitante são pessoas diferentes na maioria dos documentos. O\n'

     E'contribuinte é quem deve o imposto; o solicitante é quem tirou a 2ª via, e\n'

     E'aparece no rodapé. Não troque um pelo outro. E se o contribuinte estiver como\n'

     E'"INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente: é uma\n'

     E'resposta, não uma falha de leitura.'

 where perfil = 'iptu';

-- 3) A área do terreno não tinha rótulo que existisse no documento. O bloco

--    «Dados cadastrais do terreno» traz TRÊS números — área incorporada, área

--    não incorporada e área total — e nenhum se chama «área do terreno».

update public.legal_gabaritos

   set o_que_procurar =

     'a "Área total (m²)" do bloco "Dados cadastrais do terreno". '

     'ATENÇÃO: o bloco traz também "Área incorporada" e "Área não incorporada"; '

     'é a ÁREA TOTAL que vale.'

 where perfil = 'iptu' and campo = 'area_terreno';

```

   3.1. 🔴 **`area_construida` NÃO muda.** O texto atual — «a área construída em metros

   quadrados» — casa com o rótulo «Área construída (m²)» que existe no documento.

   3.2. ⚠️ **Migration do Drizzle são TRÊS arquivos.** Confira o `_journal.json` na hora —

   **outra conversa cria migrations neste mesmo projeto** — e **diga qual número usou.** A

   última aplicada é a de índice 29, o que aponta para o arquivo `0028`; o esperado é `0029`.

## O que não pode mudar

4. 🔴 **Nenhuma linha é acrescentada nem apagada.** `legal_gabaritos` continua com **19**

   linhas e `legal_perfis` com **2**.

5. 🔴 **Só `iptu/total_a_pagar` e `iptu/area_terreno` mudam de texto.** Os 8 da locação e os

   outros 9 do IPTU ficam letra por letra.

6. 🔴 **Do `legal_perfis` do IPTU, só o `avisos` muda.** `preambulo`, `regra_cadeia`,

   `regra_data` e `usa_faixas` ficam idênticos. **E o `legal_perfis` da locação não é tocado.**

7. **Nenhum `tipo`, nenhum `min_num`, nenhum `max_num`, nenhuma `ordem`, nenhum `rotulo`.**

8. **Nenhuma função, nenhuma policy.**

## Aceite

9. Diga o resultado de cada item. **Não diga «adequado» nem «deve funcionar».**

   1. **Qual número de migration**, e o que o `_journal.json` dizia antes.

   2. **Os três textos:**

      ```sql

      select campo, o_que_procurar from public.legal_gabaritos

       where perfil='iptu' and campo in ('total_a_pagar','area_terreno','area_construida')

       order by campo;

      ```

      ⚠️ Espero ver **`area_construida` INALTERADA**. **Cole os três.**

   3. **O aviso novo, inteiro:**

      ```sql

      select avisos from public.legal_perfis where perfil='iptu';

      ```

      **Cole.**

   4. 🔴 **Nada além disso mudou no gabarito:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,

             md5(string_agg(perfil||'|'||campo||'|'||tipo, E'\n' order by perfil, campo)) as tipos,

             md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||

                            coalesce(max_num::text,'~'), E'\n' order by perfil, campo)) as faixa,

             count(*) as linhas

        from public.legal_gabaritos;

      ```

      - **`texto` TEM de mudar.** Era `12f6c5a31c139104a25b43cdac12f209`. **Cole o novo.**

      - 🔴 **`tipos` TEM de continuar `7c84a4e787f79d903cbd9a90bb95f6e0`.**

      - 🔴 **`faixa` TEM de continuar `f9296bf44738fc88fbe05ce619cbbe0a`.**

      - **`linhas` = 19.**

      ⚠️ **Se `tipos` ou `faixa` mudarem, alguma coisa a mais foi mexida — pare e diga.**

   5. 🔴 **O `legal_perfis` da locação não foi tocado:**

      ```sql

      select md5(coalesce(preambulo,'')||'|'||coalesce(regra_cadeia,'')||'|'||

                 coalesce(regra_data,'')||'|'||coalesce(avisos,'')||'|'||usa_faixas)

        from public.legal_perfis where perfil='locacao';

      ```

      **Cole.**

   6. **A função do worker devolve o texto novo:**

      ```sql

      select campo, tipo, min_num, max_num, o_que_procurar

        from public.legal_worker_gabarito('iptu') where campo in ('total_a_pagar','area_terreno');

      ```

      **Cole.**

   7. **Nada mais mudou:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid,'EXECUTE')) as anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies,

             (select count(*) from public.legal_perfis) as perfis,

             (select count(*) from public.legal_campos) as campos;

      ```

      Espero `15 · 0 · 23 · 2 · 16`. **Cole.**

   8. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e 818

      testes**; se vier outro número, **diga qual.**

   9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

      vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`).

---

## [2026-09-04T17:00:13Z] USUÁRIO · main:user#00000000003410#usr:WNB7DYMQ

# A migration que faltou: o texto do IPTU volta a ter história em arquivo

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   Arquivo novo: `drizzle/migrations/0029_legal_iptu_texto_do_imposto.sql`

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma função, nenhuma tabela, nenhuma

   coluna, nenhuma policy, nenhuma permissão.** Se algo além da migration parecer necessário,

   **pare e diga**.

2. 🔴 **ESTA MIGRATION NÃO PODE MUDAR NADA NO BANCO. É esse o ponto.**

---

## 3. Por quê

3.1. O prompt anterior pediu uma migration com três `update` de texto. **Os `update` foram

aplicados direto no banco e a migration não foi criada.** O `_journal.json` termina em

`0028_legal_campos_campo_do_gabarito`; não existe `0029`.

3.2. ⚠️ **Provavelmente porque `update` é DADO, não estrutura** — o `drizzle-kit` gera

migration comparando esquemas, e mudança de dado não aparece nesse diff.

3.3. 🔴 **Mas o precedente contra isso está neste projeto:** as migrations `0022`, `0024`,

`0025` e **`0027`** carregam dado. O `0027` é literalmente um `update` do gabarito, e virou

arquivo. **Já foi feito quatro vezes.**

3.4. 🔴 **A consequência, e ela é concreta:** esses três textos vão **dentro do prompt** que

o leitor manda ao modelo. **Se o banco for reconstruído a partir das migrations, eles voltam

ao valor errado** — e o leitor volta a receber a instrução que manda recusar o número certo.

Ninguém notaria até uma ficha sair errada.

3.5. ⭐ **O conserto é escrever a migration que faltou, com os MESMOS `update`.** Eles são

idempotentes: rodar de novo grava exatamente o mesmo texto. **O banco não muda; o journal

volta a contar a história inteira.**

---

## 4. A migration — `0029_legal_iptu_texto_do_imposto.sql`

```sql

-- 04/09/2026 — Esta migration REAPLICA um texto que já está no banco.

--

-- Os três `update` abaixo foram rodados direto, fora de migration, e o

-- `_journal.json` ficou sem eles. Como são idempotentes, reaplicá-los não muda

-- nada — e é justamente isso que os traz de volta para a história em arquivo.

--

-- 🔴 Se algum md5 do aceite mudar depois desta migration, o texto foi digitado

-- diferente do que está no banco. NÃO é para "corrigir" o banco: é para

-- corrigir a migration até ela reproduzir o texto que já existe.

update public.legal_gabaritos

   set o_que_procurar =

     'o "TOTAL A PAGAR" do bloco VALOR A PAGAR, no fim do documento. '

     'ATENÇÃO: não é o "IMPOSTO CALCULADO" do demonstrativo, que vem antes das '

     'deduções/acréscimos e é maior. O TOTAL A PAGAR é o total dos impostos '

     'menos o valor compensado mais a atualização monetária — e é ele que vale.'

 where perfil = 'iptu' and campo = 'total_a_pagar';

update public.legal_perfis

   set avisos =

     E'DUAS ARMADILHAS DESTE DOCUMENTO.\n'

     E'O "TOTAL A PAGAR" não é o "IMPOSTO CALCULADO". O demonstrativo traz o imposto\n'

     E'calculado ANTES das deduções e acréscimos, e ele é maior. O TOTAL A PAGAR, no\n'

     E'bloco VALOR A PAGAR, já desconta o valor compensado e soma a atualização\n'

     E'monetária. É o TOTAL A PAGAR que vale.\n'

     E'Contribuinte e Solicitante são pessoas diferentes na maioria dos documentos. O\n'

     E'contribuinte é quem deve o imposto; o solicitante é quem tirou a 2ª via, e\n'

     E'aparece no rodapé. Não troque um pelo outro. E se o contribuinte estiver como\n'

     E'"INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente: é uma\n'

     E'resposta, não uma falha de leitura.'

 where perfil = 'iptu';

update public.legal_gabaritos

   set o_que_procurar =

     'a "Área total (m²)" do bloco "Dados cadastrais do terreno". '

     'ATENÇÃO: o bloco traz também "Área incorporada" e "Área não incorporada"; '

     'é a ÁREA TOTAL que vale.'

 where perfil = 'iptu' and campo = 'area_terreno';

```

4.1. ⚠️ **Migration do Drizzle são TRÊS arquivos** — o `.sql`, o `meta/0029_snapshot.json` e

a entrada no `meta/_journal.json`. **Snapshot com `"tables": {}` é legítimo neste projeto**,

e aqui é o esperado: nenhuma estrutura muda.

4.2. ⚠️ **Confira o `_journal.json` na hora** — outra conversa cria migrations neste mesmo

projeto. Se a última já não for a `0028`, **use o número seguinte e diga qual foi.**

---

## Aceite — e ele é ao contrário do de sempre

5. 🔴 **Aqui, «nada mudou» é o resultado CERTO.** Diga o resultado de cada item, e **não diga

   «deve funcionar»**.

   1. **A entrada nova no `_journal.json`.** Cole as duas últimas entradas do arquivo.

      Espero ver a `0028` e a `0029` novas.

   2. **A migration foi registrada no banco:**

      ```sql

      select max(id) as aplicadas from drizzle.__drizzle_migrations;

      ```

      Espero **30**. ⚠️ Antes desta migration eram **29**. **Cole.**

   3. 🔴 **O TEXTO NÃO MUDOU — este é o item que importa:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||o_que_procurar, E'\n' order by perfil, campo)) as texto,

             (select md5(coalesce(avisos,'')) from public.legal_perfis where perfil='iptu') as avisos_iptu,

             count(*) as linhas

        from public.legal_gabaritos;

      ```

      - **`texto` TEM de continuar `a16087b5542d5aa2e1f61f0ae13c7262`.**

      - **`avisos_iptu` TEM de continuar `a4f5af821f084ad0c34b17def5523b0d`.**

      - **`linhas` = 19.**

      🔴 **Se qualquer um dos dois md5 mudar, o texto da migration foi digitado diferente do

      que está no banco. NÃO ajuste o banco — ajuste a migration até os md5 baterem, e me

      diga o que estava diferente.**

   4. **Nada mais se moveu:**

      ```sql

      select md5(string_agg(perfil||'|'||campo||'|'||tipo, E'\n' order by perfil, campo)) as tipos,

             md5(string_agg(perfil||'|'||campo||'|'||coalesce(min_num::text,'~')||'|'||

                            coalesce(max_num::text,'~'), E'\n' order by perfil, campo)) as faixa

        from public.legal_gabaritos;

      ```

      Espero `7c84a4e787f79d903cbd9a90bb95f6e0` e `f9296bf44738fc88fbe05ce619cbbe0a`. **Cole.**

   5. **O `legal_perfis` da locação intacto:**

      ```sql

      select md5(coalesce(preambulo,'')||'|'||coalesce(regra_cadeia,'')||'|'||

                 coalesce(regra_data,'')||'|'||coalesce(avisos,'')||'|'||usa_faixas)

        from public.legal_perfis where perfil='locacao';

      ```

      Espero **`6d8bab1d096909b940864baf30ed3df0`**. **Cole.**

   6. **Funções e policies:**

      ```sql

      select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

             (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

               where n.nspname='public' and p.proname like 'legal_worker%'

                 and has_function_privilege('anon', p.oid,'EXECUTE')) as anon,

             (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies;

      ```

      Espero `15 · 0 · 23`. **Cole.**

   7. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e 818

      testes**; se vier outro número, **diga qual.**

   8. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

      vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`).

---

## [2026-09-04T17:39:59Z] USUÁRIO · main:user#00000000003416#usr:5C6EQAOG

# Reler um documento volta a refazer a ficha

1. **Escopo.** **UMA migration. Nenhum arquivo de aplicação.**

   Arquivo novo: `drizzle/migrations/0030_legal_reler_volta_para_a_fila.sql`

   🔴 **Nenhum `.ts`, nenhum `.tsx`, nenhuma tela, nenhuma tabela, nenhuma coluna, nenhuma

   policy, nenhuma permissão.** Uma única função de banco muda —

   `public.legal_worker_concluir` — e ela ganha **um bloco `if`**, nada mais. Se algo além

   disso parecer necessário, **pare e diga**.

2. 🔴 **ESTA MIGRATION NÃO PODE MUDAR NENHUM DADO.** As três cadeias continuam com

   `extracao_status = 'ok'` depois dela. O que muda é o que acontece na **próxima** leitura.

---

## 3. Por quê — medido hoje, duas vezes

3.1. A Notificação de IPTU foi reenviada para leitura às **17:28:35** e o OCR gravou texto

novo. **A extração não rodou.** `extracao_status` continuou `'ok'` das **17:23:01**, e a ficha

na tela era a da leitura anterior — derivada de um texto **que não existe mais**.

3.2. 🔴 **E não é o caso do IPTU: nada no sistema devolve uma cadeia para a fila da extração.**

Varrido o `src/` inteiro, `extracao_status` só aparece no `types.ts` gerado. Quem escreve nele

é só o banco:

| quem | o que faz |

|---|---|

| o `default` da coluna | `'pendente'` — **na criação da cadeia, e só ali** |

| `legal_worker_extrair_pegar` | `pendente` → `rodando`, e o resgate dos 20 minutos |

| `legal_worker_extrair_concluir` | `rodando` → `ok` / `erro` |

**Uma cadeia extrai uma vez na vida.** Depois disso `'ok'` é definitivo, e melhorar o leitor

não alcança nada que já foi lido. **Hoje isso custou dois `update` rodados à mão** — e cada um

deles é uma escrita direta no banco, fora de migration, feita por uma pessoa num editor de SQL.

3.3. ⭐ **A regra que resolve, e ela é de uma linha:** *se o TEXTO mudou, a ficha derivada dele

está velha.* Portanto a volta para a fila mora **onde o texto muda** — no fim do OCR —, e não

em quem pediu a releitura. Qualquer caminho que refaça o OCR passa por

`legal_worker_concluir`: o botão de reenviar de hoje, e também o «acrescentar documento a uma

cadeia existente» que ainda não existe.

3.4. ⭐ **Isto só é seguro por causa do bloco `igual` de 31/08.** Ele preserva `conferido_em`,

`conferido_por` e `valor_confirmado` quando a releitura devolve exatamente os mesmos sete

campos. **Sem ele, refazer a extração automaticamente custaria as conferências** — era o que

travava tudo antes de 31/08. Com ele, refazer é barato.

3.5. ⚠️ **A consequência que você precisa saber antes de aprovar:** as duas cadeias de locação

estão `conferido`, com 8 campos conferidos cada. **Na próxima vez que um documento delas for

relido, a extração vai rodar de novo** — e todo campo que voltar com valor diferente **perde a

conferência**. Isso está certo: valor diferente significa conferência velha. Mas é mudança de

comportamento, e é de propósito.

---

## 4. A migration — `0030_legal_reler_volta_para_a_fila.sql`

4.1. 🔴 **Use `CREATE OR REPLACE FUNCTION` e cole o corpo INTEIRO da função atual com o bloco

novo acrescentado.** A assinatura **não muda** (`_documento_id uuid, _ok boolean, _erro text`,

`returns void`), então `CREATE OR REPLACE` basta e **a ACL é preservada** — não há `DROP`.

4.2. **O bloco novo entra no FIM do corpo, depois do `update public.legal_contratos c set

status = …`, como última coisa antes do `end`:**

```sql

  -- ⭐ 04/09/2026 — O TEXTO MUDOU, ENTÃO A FICHA DERIVADA DELE ESTÁ VELHA.

  --

  -- Até hoje, reler um documento refazia o OCR e NÃO refazia a extração:

  -- `extracao_status` ficava 'ok' da leitura anterior e a cadeia nunca mais

  -- voltava para a fila. Medido em 04/09 na cadeia do IPTU — OCR novo às

  -- 17:28:35, extração parada em 17:23:01, ficha na tela derivada de um texto

  -- que já não existia. Saiu de lá com um `update` à mão, o segundo do dia.

  --

  -- Mora AQUI, e não em quem chamou, porque aqui é onde o texto muda. Todo

  -- caminho que refaz o OCR passa por esta função.

  --

  -- TRÊS TRAVAS, e cada uma tem motivo:

  --   · só quando `_ok` — leitura que falhou não mexe na ficha que existe;

  --   · só quando NENHUM documento da cadeia está pendente ou rodando — numa

  --     cadeia de três, a fila só abre depois que o último terminar, senão a

  --     extração leria texto pela metade;

  --   · só quando NENHUM está em erro — aí o texto está incompleto e a ficha

  --     anterior continua sendo a válida.

  --

  -- As três cabem em `ocr_status <> 'ok'`, que é EXATAMENTE o predicado que

  -- `legal_worker_extrair_pegar` usa para escolher a cadeia. A simetria com

  -- quem consome a fila é o argumento: quem enfileira e quem desenfileira

  -- passam a concordar sobre o que é uma cadeia pronta.

  if _ok then

    update public.legal_contratos c

       set extracao_status = 'pendente',

           extracao_erro   = null,

           extracao_inicio = null,

           extracao_fim    = null

     where c.id = _contrato

       and not exists (select 1 from public.legal_documentos d

                        where d.contrato_id = c.id

                          and d.ocr_status <> 'ok');

  end if;

```

4.3. 🔴 **Nada mais do corpo de `legal_worker_concluir` muda.** Ficam idênticos, palavra por

palavra:

- o `update public.legal_documentos` que grava `ocr_status`, `ocr_erro`, `ocr_fim` e

  `ocr_heartbeat`;

- ⭐ **o `delete` da sobra de páginas**, com as duas travas comentadas (`só quando _ok` e

  `paginas` nulo não apaga nada);

- o `if _contrato is null then return; end if;`;

- o `update public.legal_contratos c set status = …`, **com o `where` dele intacto.**

4.4. ⚠️ **Migration do Drizzle são TRÊS arquivos** — o `.sql`, o `meta/0030_snapshot.json` e a

entrada no `meta/_journal.json`. **Snapshot com `"tables": {}` é legítimo neste projeto.**

4.5. ⚠️ **Confira o `_journal.json` na hora** — outra conversa cria migrations neste mesmo

projeto. Pelo banco, a última aplicada é a de índice **30**, o que aponta para o arquivo

`0029`; o esperado é `0030`. **Se a última já não for a `0029`, use o número seguinte e diga

qual foi.**

---

## O que não pode mudar

5. 🔴 **Nenhuma outra função.** As `legal_worker_*` continuam **15**, e só a `_concluir` muda.

6. 🔴 **`legal_worker_extrair_pegar` NÃO é tocada.** Ela já tem o predicado certo; o conserto é

   fazer o outro lado concordar com ela.

7. 🔴 **Nenhum dado.** As três cadeias continuam em `extracao_status = 'ok'` **depois** da

   migration. ⚠️ **Se alguma virar `'pendente'` só de aplicar o arquivo, alguma coisa a mais

   foi escrita — pare e diga.**

8. **Nenhuma policy, nenhuma permissão, nenhuma coluna, nenhum `default`.**

9. **Nenhum arquivo de aplicação.** Em particular, **`reenviarParaLeitura` não é tocada**: dois

   lugares escrevendo a mesma regra é a regra em dois lugares.

---

## Aceite

10. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Qual número de migration**, e o que o `_journal.json` dizia antes.

    2. **A função nova, inteira.** Cole o `pg_get_functiondef` de `legal_worker_concluir`.

       ⚠️ Vou conferir palavra por palavra que o `delete` da sobra e o `update` do `status`

       continuam lá.

    3. 🔴 **A ACL dela:**

       ```sql

       select coalesce(array_to_string(p.proacl,' | '),'SEM ACL — ERRADO')

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname='legal_worker_concluir';

       ```

       Espero **`postgres=X/postgres | service_role=X/postgres | worker_banco=X/postgres`**.

       **Cole.**

    4. 🔴 **As outras 14 funções não mudaram:**

       ```sql

       select md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname)) as sem_concluir,

              count(*) as quantas

         from pg_proc p join pg_namespace n on n.oid=p.pronamespace

        where n.nspname='public' and p.proname like 'legal_worker%'

          and p.proname <> 'legal_worker_concluir';

       ```

       Espero **14** e **`ca7cf199073557df19e2f3faba158203`**. **Cole.**

    5. 🔴 **Nenhum dado se moveu:**

       ```sql

       select coalesce(identificador, titulo, left(id::text,8)) as cadeia,

              perfil, status, extracao_status

         from public.legal_contratos order by created_at;

       ```

       Espero as três cadeias — ACADEMIA/locacao/conferido, ESTACIONAMENTO/locacao/conferido,

       ACADEMIA/iptu/lido — **as três com `extracao_status = 'ok'`. Cole.**

    6. **A migration foi registrada:**

       ```sql

       select max(id) as aplicadas from drizzle.__drizzle_migrations;

       ```

       Espero **31**. ⚠️ Antes desta migration eram **30**. **Cole.**

    7. **Nada mais mudou:**

       ```sql

       select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

                where n.nspname='public' and p.proname like 'legal_worker%') as funcoes,

              (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

                where n.nspname='public' and p.proname like 'legal_worker%'

                  and has_function_privilege('anon', p.oid,'EXECUTE')) as anon,

              (select count(*) from pg_policies where schemaname='public' and tablename like 'legal%') as policies,

              (select count(*) from public.legal_campos) as campos,

              (select count(*) from public.legal_gabaritos) as gabarito;

       ```

       Espero `15 · 0 · 23 · 27 · 19`. **Cole.**

    8. `bun run build` e `bun run test` passam — cole o resumo. ⚠️ **Espero 75 arquivos e 818

       testes**; se vier outro número, **diga qual.**

    9. Os arquivos tocados. ⚠️ **O `git diff` de dentro do sandbox volta vazio** — se der

       vazio, **diga que deu vazio**. Espero **três** (o `.sql` e os dois de `meta/`).

---

## [2026-09-04T18:03:53Z] USUÁRIO · main:user#00000000003421#usr:YPEJWVCW

# O painel de envio deixa de conhecer «cadastro» e passa a conhecer «destino»

1. **Escopo.** **DOIS arquivos de aplicação. Nenhuma migration, nenhuma tela nova, nenhum
   comportamento novo.**

   | arquivo | o que muda |
   |---|---|
   | `src/components/legal/ImportarContratoPanel.tsx` | a prop `cadastro: CadastroResumo` vira `destino: DestinoDaCadeia`; os 12 usos de `cadastro.` passam a ler o destino |
   | `src/routes/_authenticated/finance/cadastros.tsx` | os **dois** pontos que montam o objeto passam a montar o destino |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma permissão,
   nenhum arquivo do Care, nenhum arquivo do worker.** Se algo além disso parecer necessário,
   **pare e diga**.

2. 🔴 **ESTE PROMPT NÃO PODE MUDAR NADA NA TELA. É esse o ponto.** As duas telas do Finance
   que abrem o painel têm de continuar idênticas — mesmo cabeçalho, mesmas regras, mesmo
   envio. **É uma troca de contrato de dados, não de comportamento.**

---

## 3. Por quê

3.1. Hoje o painel é a **única porta de entrada de documento do M4 Legal**, e ele é usado num
arquivo só: `finance/cadastros.tsx`, em dois pontos (a locação e o IPTU). **As quatro telas do
M4 Legal são somente-leitura** — não há caminho para criar cadeia nem para juntar documento a
uma cadeia que já existe.

3.2. 🔴 **E o painel não consegue abrir do lado do Legal, porque ele foi escrito em cima de um
cadastro do Finance:** a prop se chama `cadastro`, o `extraId` é obrigatório, e a **categoria é
deduzida** de `perfilDoKind(cadastro.kind)`. Uma cadeia sem cadastro — franquia, imóvel
próprio, unidade sem lançamento no Finance — **não tem `extraId` e não tem `kind`**.

3.3. ⭐ **A boa notícia, medida: `legal_contratos.extra_id` já é `nullable`**, e a FK é
`ON DELETE SET NULL`. **O banco já aceita cadeia sem cadastro. O buraco é de tela.**

3.4. ⭐ **A convenção do projeto diz qual é o conserto**, e não é `if (temCadastro)` espalhado
por 607 linhas:

> *Se muda por módulo, é campo no `registry.ts`. Se muda por categoria, é campo na ficha da
> categoria — nunca `if` dentro do componente.*

Aqui o que muda é **de onde vem a cadeia**. Então vira **campo no destino**: quem chama o
painel entrega tudo o que ele precisa, e o painel para de saber o que é um cadastro do Finance.

3.5. **Medido: `cadastro.` é lido em 12 lugares, e eles caem em três grupos.**

| onde | o que lê | com cadastro | sem cadastro |
|---|---|---|---|
| 71 | `perfilDoKind(cadastro.kind)` | deduz do `kind` | **vem escolhido** |
| 94 · 106 · 130 · 188 · 216 | `extraId`, para achar a cadeia viva e o crachá de estado | busca | **não há o que buscar** |
| 98 · 194 · 211 | `unitId` e o nome da unidade | da unidade | igual |
| 195 | `extra_id` do `insert` | o id | **`null`** |
| 201 | `titulo` | o `label` do cadastro | **digitado** |
| 443 · 445 | o cabeçalho do painel | descrição · unidade · vigência · valor | **sem vigência nem valor** |

🔴 **Este prompt só faz a troca de contrato.** A porta no Legal, o `extraId: null` de verdade e
a escolha da categoria vêm no prompt seguinte. **Aqui nada passa a ser possível — só passa a
ser possível DEPOIS.**

---

## 4. `src/lib/legal/upload.ts` — o tipo novo

4.1. ⚠️ **`CadastroResumo` mora hoje dentro do `ImportarContratoPanel.tsx`** (linha ~32).
**Deixe o tipo novo no mesmo lugar**, exportado do mesmo arquivo. **Não mova nada para o
`upload.ts`** — mover tipo é diff que não se lê.

4.2. **`CadastroResumo` some e nasce `DestinoDaCadeia`:**

```ts
/**
 * Para onde o documento vai — tudo o que o painel precisa saber, e nada além.
 *
 * Antes isto se chamava `CadastroResumo` e era, literalmente, um cadastro do
 * Finance: `extraId` obrigatório e a categoria deduzida do `kind`. Isso deixava
 * o painel incapaz de abrir do lado do M4 Legal, onde a cadeia pode não ter
 * cadastro nenhum — franquia, imóvel próprio, unidade sem lançamento.
 *
 * ⭐ A regra do projeto: o que muda entre os dois lados vira CAMPO, não `if`
 * dentro do componente.
 */
export interface DestinoDaCadeia {
  /** A unidade. Existe dos dois lados — do Finance vem do cadastro, do Legal vem da URL. */
  unitId: string;
  /** O nome da unidade, para o cabeçalho e para as mensagens de erro. */
  unidade: string;
  /**
   * A categoria da cadeia. `null` quando quem chamou não soube dizer — hoje é
   * o caso do `kind` do Finance que não casa com nenhuma categoria. O painel
   * já sabe se defender disso e continua se defendendo do mesmo jeito.
   */
  perfil: PerfilContrato | null;
  /**
   * O cadastro do Finance, quando existe. 🔴 `null` numa cadeia avulsa — e é
   * este `null` que desliga a busca da cadeia viva e o crachá de estado, porque
   * os dois são indexados por `extra_id` e sem ele não há o que procurar.
   * ⚠️ «Não tem cadastro» é diferente de «não achei o cadastro»: o primeiro é
   * `null` aqui; o segundo seria uma falha, e falha não vira `null`.
   */
  extraId: string | null;
  /** O título da cadeia. Do Finance é o `label` do cadastro. */
  titulo: string;
  /** A segunda linha do cabeçalho. Vazia quando não há cadastro para resumir. */
  vigencia: string;
  /** A terceira. Vazia pelo mesmo motivo. */
  valor: string;
}
```

4.3. ⚠️ **`PerfilContrato` já está importado no painel** (linha 16, no bloco de
`@/lib/legal/upload`). Não duplique o import.

---

## 5. `ImportarContratoPanel.tsx` — a troca, linha a linha

5.1. **A assinatura:**

```diff
 export function ImportarContratoPanel({
-  cadastro, onClose, onEnviado,
+  destino, onClose, onEnviado,
 }: {
-  cadastro: CadastroResumo;
+  destino: DestinoDaCadeia;
   onClose: () => void;
   onEnviado: () => void;
 }) {
```

5.2. **Linha 71 — a categoria para de ser deduzida aqui:**

```diff
-  const perfil = perfilDoKind(cadastro.kind);
+  // A categoria vem pronta de quem chamou: o Finance deduz do `kind`, o Legal
+  // pergunta. O painel não decide mais isso.
+  const perfil = destino.perfil;
```

🔴 **O `ficha` e o `fichaPapeis` das linhas 72–76 NÃO mudam**, nem o comentário deles. A guarda
de categoria nula fica exatamente como está.

⚠️ **Se `perfilDoKind` ficar sem uso neste arquivo, tire do import** — mas **só dele**; a
função continua existindo em `upload.ts` e continua sendo usada pelo Finance.

5.3. **As cinco leituras de `extraId` — 94, 106, 130, 188, 216.** Troque `cadastro.extraId`
por `destino.extraId` **sem mudar mais nada**. 🔴 **NÃO acrescente guarda de `null` neste
prompt.** Hoje o valor nunca é nulo; a guarda entra junto com quem produz nulo, no prompt
seguinte, e entra medida.

5.4. **As outras: 98 → `destino.unitId`; 194 → `destino.unitId`; 195 → `destino.extraId`;
201 → `destino.titulo`; 211 → `destino.unidade`.**

⚠️ **Repare que 201 muda de nome de campo**, não só de objeto: era `cadastro.descricao`, vira
`destino.titulo`. **É o mesmo valor** — o `label` do cadastro —, com o nome do que ele de fato
é na tabela (`legal_contratos.titulo`).

5.5. **O cabeçalho, linhas 443–445:**

```diff
-        

{cadastro.descricao}


+        

{destino.titulo}


           …
-          {cadastro.unidade} · {cadastro.vigencia} · {cadastro.valor}
+          {destino.unidade} · {destino.vigencia} · {destino.valor}
```

⚠️ **Deixe a linha exatamente assim, com os dois « · » fixos.** Ela só recebe vazio no prompt
seguinte, e é lá que a junção passa a ser feita com cuidado. **Aqui nada fica vazio.**

---

## 6. `finance/cadastros.tsx` — os dois pontos

6.1. **Primeiro (locação, ~linha 313):**

```diff
          u.id === importFor.unit_id)?.name ?? importFor.unit_id,
             vigencia: …            // igual, letra por letra
             valor: …               // igual, letra por letra
           }}
```

6.2. **Segundo (IPTU, ~linha 1739):** a mesma troca — `cadastro={{` → `destino={{`,
`kind:` → `perfil: perfilDoKind(importFor.kind)`, `descricao:` → `titulo:`. **`unidade`,
`vigencia` e `valor` ficam idênticos**, com o `ano`, o `n` e a `parcela` calculados antes,
exatamente como estão.

6.3. ⚠️ **`perfilDoKind` precisa estar importado neste arquivo.** Se ainda não estiver,
acrescente ao import que já existe de `@/lib/legal/upload`; **não crie import novo.**

---

## O que não pode mudar

7. 🔴 **Nenhuma regra de envio.** `podeEnviar`, `podeEnviarArquivo`, `recusaDoArquivo`,
   `sha256Hex`, a lista de duplicados, a ordem, o `papelPadrao`, o `proximaOrdem`, o
   `gravarPendencia`, a limpeza que apaga a cadeia quando o envio falha — **tudo idêntico.**
8. 🔴 **`buscarOuCriarContrato` muda só de nome de objeto.** O `insert`, o
   `mensagemSePosicaoDuplicada`, o `ehViolacaoUnica` e a segunda busca depois do conflito
   ficam palavra por palavra.
9. 🔴 **Nenhum arquivo de `src/routes/_authenticated/legal/`.** A porta é o prompt seguinte.
10. **Nenhuma função de `src/lib/legal/upload.ts` muda.** Só se acrescenta o tipo — e ele nem
    mora lá.
11. **Nenhum teste é alterado para caber.** ⚠️ Se algum teste montar um `CadastroResumo`,
    **pare e me diga qual** antes de mexer nele.

---

## Aceite

12. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **dois**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. **A interface nova, inteira.** Cole `DestinoDaCadeia` como ficou.

    3. 🔴 **`CadastroResumo` não existe mais em lugar nenhum:**
       ```
       grep -rn "CadastroResumo" src/
       ```
       **Espero ZERO linhas. Cole o resultado** (mesmo vazio).

    4. 🔴 **`cadastro.` não existe mais no painel:**
       ```
       grep -n "cadastro" src/components/legal/ImportarContratoPanel.tsx
       ```
       ⚠️ Espero **nenhuma** ocorrência que leia a prop. **Se sobrar alguma — em comentário,
       em texto de tela, no que for — cole a linha e diga o que é.**

    5. **Os dois pontos do Finance:**
       ```
       grep -n "ImportarContratoPanel\|destino={{" src/routes/_authenticated/finance/cadastros.tsx
       ```
       **Cole.** Espero o import, **dois** `destino={{` e nenhum `cadastro={{`.

    6. 🔴 **A categoria continua saindo do `kind` no Finance:**
       ```
       grep -n "perfilDoKind" src/
       ```
       **Cole.** ⚠️ Espero ver `perfilDoKind` **no `cadastros.tsx`** e **não** mais no painel.
       Se ele sumir dos dois, a categoria parou de ser calculada e o painel vai abrir sem
       categoria — **pare e diga.**

    7. **`bun run test`** — cole o resumo. ⚠️ **Espero 75 arquivos e 818 testes, todos
       passando.** Se vier outro número, **diga qual**. 🔴 **E se algum teste precisou ser
       alterado, diga qual e por quê** — este prompt não deveria exigir nenhum.

    8. **`bun run build`** exit 0 — cole.

    9. 🔴 **A prova de que nada mudou na tela.** Descreva, em uma frase cada, o que a pessoa
       vê ao abrir o painel a partir de:
       - um cadastro de **locação** no `finance/cadastros`;
       - um cadastro de **IPTU**.

       ⚠️ **Espero «exatamente o mesmo de antes» nos dois.** Se alguma linha do cabeçalho
       ficou vazia, ou alguma regra passou a se comportar diferente, **isso é um defeito deste
       prompt — pare e diga.**

---

## [2026-09-04T18:13:48Z] USUÁRIO · main:user#00000000003426#usr:7IHW3CX3

# A porta do M4 Legal: a árvore abre o que está vazio, e dá para criar cadeia sem cadastro

1. **Escopo.** **QUATRO arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/contagem.ts` | **nova** `somaValoresMensais` — a soma para de ser envenenada por cadeia sem cadastro |
   | `src/lib/legal/upload.ts` | `FichaCategoria` ganha `esperaUmaPorUnidade`; **nova** `avisoDeDuplicata` |
   | `src/components/legal/ImportarContratoPanel.tsx` | aceita `extraId: null`; ganha o campo **Título**; duas frases que ainda dizem «contrato» |
   | `src/routes/_authenticated/legal/contratos.tsx` | os **três** `undefined` que fecham nó vazio; o botão **Adicionar**; o diálogo |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma permissão, nenhum
   arquivo do Finance, do Care ou do worker.** Se algo além disso parecer necessário, **pare e
   diga**.

   ⚠️ **Depende do L80** (`destino: DestinoDaCadeia` no lugar de `cadastro: CadastroResumo`).
   **Se o painel ainda estiver com `cadastro`, pare e diga** — não faça os dois de uma vez.

---

## 2. Por quê — a porta que falta são três `undefined`

2.1. **Medido no banco, agora:**

| unidade | cadeias | cadastros (`extras`) | papéis no M4 Legal |
|---|---|---|---|
| **Aricanduva (`ari`)** | **0** | **0** | 1 |
| Rio das Pedras (`rdp`) | 3 | 59 | 1 |
| **Taipas (`tai`)** | **0** | **0** | 1 |

**Aricanduva e Taipas aparecem na árvore e não abrem.** E não há caminho nenhum, em tela
nenhuma do M4 Legal, para criar uma cadeia.

2.2. 🔴 **Medido no código: a árvore fecha exatamente o nó vazio.**

```tsx
// nível 1 — unidades
para={linhas.length === 0 ? undefined : { unidade: u.id }}
// nível 2 — categorias
para={linhas.length === 0 ? undefined : { unidade: unidade!, categoria: p }}
// nível 3 — cadeias


Nenhum contrato enviado.


```

⭐ **É onde não há nada que se precisa criar algo.** Os três `undefined` foram escritos quando
não existia porta nenhuma — aí fechar o vazio era honesto. **Com porta, é o contrário.**

2.3. ⭐ **E o nível 3 já tem tudo o que a porta precisa:** a URL é
`/legal/contratos?unidade=ari&categoria=iptu`. **Unidade e categoria já estão escolhidas — o
botão não precisa perguntar nada disso.**

2.4. ⭐ **O banco já aceita:** `legal_contratos.extra_id` é `nullable`, a FK é
`ON DELETE SET NULL`, e `listContratos` **não** derruba cadeia sem cadastro — ela busca
`extras` só para os ids não nulos. **O `identificador` já cai para `c.titulo` quando não há
cadastro.** Nada disso precisa mudar.

---

## 3. 🔴 O defeito que este prompt tem de consertar ANTES de criar a primeira cadeia avulsa

3.1. **A linha da cadeia (nível 3) já distingue as três situações** — alguém pensou nisso:

```ts
// Duas ausências diferentes, e a tela não pode confundi-las.
if (r.valorMensal !== null) partes.push(`${moeda(r.valorMensal)}/mês`);
else if (r.extraId) partes.push("valor não sei");
else partes.push("sem cadastro ligado");
```

3.2. 🔴 **Mas a SOMA não foi consertada junto:**

```ts
function somaValores(linhas: LinhaContrato[]): number | null {
  let total = 0;
  for (const l of linhas) {
    if (l.valorMensal === null) return null;   // ← aqui
    total += l.valorMensal;
  }
  return total;
}
```

**A primeira cadeia avulsa faz o total da unidade inteira virar «valor não sei»** — nos três
níveis, inclusive no consolidado. E não porque não se sabe: **porque não há.**

3.3. ⭐ **É a regra do projeto na forma invertida.** «Não sei» ≠ «não há» — e o inverso também
vale: **«não tem» não é «não sei»**, e não pode apagar um total que está inteiro.

3.4. ⚠️ **É exatamente a pergunta que o CLAUDE.md manda fazer:** *depois de mexer em algo, não
pergunte «esta ficou certa?» — pergunte «quantas outras têm a mesma forma?»*. A linha foi
consertada; a soma tem a mesma forma e ficou.

---

## 4. `src/lib/legal/contagem.ts` — a soma sai do JSX e ganha teste

```ts
/** O que a soma de valores precisa saber de cada cadeia. */
export interface ValorDaCadeia {
  /** `null` quando a cadeia não tem cadastro do Finance ligado. */
  extraId: string | null;
  /** O aluguel mensal do cadastro. `null` = não consegui saber. */
  valorMensal: number | null;
}

/**
 * A soma dos valores mensais de um grupo de cadeias.
 *
 * DUAS AUSÊNCIAS, E ELAS NÃO SÃO A MESMA:
 *   · cadeia SEM cadastro (`extraId === null`) não tem valor mensal porque não
 *     há de onde tirar um — ela sai da conta e NÃO envenena o total;
 *   · cadeia COM cadastro e `valorMensal === null` é «não consegui saber», e aí
 *     o total inteiro é `null`: meia soma é soma errada.
 *
 * 🔴 Antes desta função o primeiro caso caía no segundo, e a primeira cadeia
 * avulsa faria o total da unidade virar «valor não sei» sem nada estar errado.
 */
export function somaValoresMensais(linhas: readonly ValorDaCadeia[]): number | null {
  let total = 0;
  for (const l of linhas) {
    if (l.extraId === null) continue;
    if (l.valorMensal === null) return null;
    total += l.valorMensal;
  }
  return total;
}
```

4.1. ⚠️ **`somaPendencias` e `somaConferiveis` NÃO mudam.** Pendência e conferível não vêm do
cadastro — uma cadeia avulsa tem os dois normalmente. **Só o valor depende do cadastro.**

---

## 5. `src/lib/legal/upload.ts` — o aviso vira dado, não `if`

5.1. **`FichaCategoria` ganha um campo:**

```ts
  /**
   * Quando uma unidade normalmente tem só UMA cadeia desta categoria. Não é
   * trava — é aviso: a tela diz que já existe e deixa criar assim mesmo.
   *
   * · locação → `false`: a unidade tem primário, secundário e quantos «extra»
   *   precisar, e o índice `(unit_id, perfil, posicao)` já recusa dois
   *   primários. Avisar aqui seria ruído.
   * · franquia → `true`: uma unidade opera sob um contrato de franquia.
   * · IPTU → `false`: um por exercício, e vários por unidade é o normal.
   */
  esperaUmaPorUnidade: boolean;
```

5.2. **`PERFIL_FICHA` ganha o campo nas três:** `locacao: false`, `franquia: **true**`,
`iptu: false`. 🔴 **Nenhum outro campo das três fichas muda.**

5.3. **Função pura nova, no fim do arquivo, junto das outras:**

```ts
/**
 * O aviso de que a unidade já tem cadeia desta categoria — ou `null` quando não
 * há nada a dizer.
 *
 * Função pura para poder ser testada: a tela só imprime o que ela devolve. E é
 * a ficha da categoria que decide, não um `if (perfil === "franquia")` — do
 * mesmo jeito que `usaPosicao` e `usaTipo` já decidem o resto.
 *
 * 🔴 Aviso, nunca trava: o sistema não sabe quantos contratos de franquia uma
 * unidade pode legitimamente ter. Ele mostra o que existe; quem decide é quem
 * está criando.
 */
export function avisoDeDuplicata(perfil: PerfilContrato, quantasJaExistem: number): string | null {
  if (!PERFIL_FICHA[perfil].esperaUmaPorUnidade) return null;
  if (quantasJaExistem <= 0) return null;
  return `Esta unidade já tem ${contagemDaCategoria(perfil, quantasJaExistem)} nesta categoria. `
       + `Criar outra é permitido — confira se é isso mesmo.`;
}
```

⚠️ **`contagemDaCategoria` já existe neste arquivo.** Não duplique.

---

## 6. `ImportarContratoPanel.tsx`

6.1. **Uma constante nomeada, logo depois do `const perfil = destino.perfil;`:**

```ts
  /**
   * A cadeia não tem cadastro do Finance. Não é um modo do painel — é a
   * leitura de um campo que o L80 já criou como `string | null`. Tudo que muda
   * abaixo muda por causa DESTE valor, e está escrito aqui em cima para poder
   * ser lido de uma vez.
   */
  const semCadastro = destino.extraId === null;
```

6.2. **O `useEffect` (linha ~91) não busca o que não existe:**

```ts
    (async () => {
      // Sem cadastro não há cadeia viva a encontrar nem crachá de estado: os
      // dois são indexados por `extra_id`. Toda cadeia avulsa nasce nova.
      if (semCadastro) {
        return { vivo: false, principal: false, docs: [] as Array<{ papel: string; sha256: string | null; principal: boolean }>, estado: null };
      }
      const cadeia = await buscarCadeiaVivaPorExtra(supabase, destino.extraId!);
      …                       // o resto IGUAL, letra por letra
    })()
```

⚠️ **Acrescente `semCadastro` ao array de dependências** do `useEffect`, junto de
`destino.extraId` e `destino.unitId`.

6.3. **`buscarOuCriarContrato` (linha ~187):**

```diff
   async function buscarOuCriarContrato(): Promise<{ id: string; criadoAgora: boolean }> {
-    const existente = await buscarCadeiaVivaPorExtra(supabase, cadastro.extraId);
-    if (existente?.id) return { id: existente.id, criadoAgora: false };
+    // Cadeia avulsa nunca reaproveita: não há `extra_id` por onde procurar.
+    if (!semCadastro) {
+      const existente = await buscarCadeiaVivaPorExtra(supabase, destino.extraId!);
+      if (existente?.id) return { id: existente.id, criadoAgora: false };
+    }
```

E no `insert`, `titulo: destino.titulo` vira `titulo: semCadastro ? titulo.trim() : destino.titulo`.

⚠️ **A recuperação depois do conflito único também:** o segundo
`buscarCadeiaVivaPorExtra` (linha ~216) só roda `if (!semCadastro)`; **sem cadastro, o erro
sobe como está** — não há segunda cadeia a encontrar.

🔴 **`mensagemSePosicaoDuplicada` e `ehViolacaoUnica` continuam idênticos.**

6.4. **O campo Título — estado novo, junto dos outros (linha ~64):**

```ts
  const [titulo, setTitulo] = useState("");
```
E ele é zerado no mesmo lugar em que `posicao`, `tipo` e `descricao` são zerados no `useEffect`.

6.5. **O campo na tela, DENTRO do bloco `perguntaClassificacao`, como primeiro item do grid:**

```tsx
          {semCadastro && (
            
              Título
               setTitulo(ev.target.value)}
                placeholder="como esta cadeia se chama"
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
              />
            
          )}
```

⚠️ **A condição da linha 456 tem de passar a incluir o título**, senão numa categoria que não
usa posição nem tipo (a franquia) o grid inteiro não aparece:

```diff
-      {perguntaClassificacao && (ficha!.usaPosicao || ficha!.usaTipo) && (
+      {perguntaClassificacao && (semCadastro || ficha!.usaPosicao || ficha!.usaTipo) && (
```

6.6. **A trava de envio (linha ~405):**

```diff
+  const faltaTitulo = perguntaClassificacao && semCadastro && titulo.trim().length < 3;
-  const fichaIncompleta = faltaPosicao || faltaTipo || faltaDescricao;
+  const fichaIncompleta = faltaTitulo || faltaPosicao || faltaTipo || faltaDescricao;
```

⚠️ **Se houver mensagem que enumera o que falta, o título entra nela na mesma ordem.** Cole a
mensagem como ficou.

6.7. **O cabeçalho (linhas ~443–446) — os « · » só aparecem quando há o que separar:**

```tsx
      


        

{semCadastro ? (titulo.trim() || "Cadeia nova") : destino.titulo}


        


          {destino.unidade}
          {destino.vigencia && <> · {destino.vigencia}}
          {destino.valor && <> · {destino.valor}}
          {ficha && <> · {ficha.label}}
        


      


```

🔴 **Sem isto a linha sai «Aricanduva ·  · »** numa cadeia avulsa.

6.8. 🔴 **As duas frases que ainda dizem «contrato»** — o L68 não as pegou, e elas mentem para
o IPTU do mesmo jeito que as outras mentiam:

| linha | era | fica |
|---|---|---|
| ~436 | `Importar contrato · via M4 Legal` | **`Enviar documento · via M4 Legal`** |
| 122 | `Falha ao conferir contrato existente` (as duas ocorrências, com e sem `: ${e.message}`) | **`Falha ao conferir a cadeia existente`** |

⭐ **Neutro ganha aqui**, e a razão é a do L68b: estas duas **descrevem estado**, não instruem.
Quem instrui — «marque o arquivo como Notificação» — é que precisa nomear o papel.

---

## 7. `routes/_authenticated/legal/contratos.tsx`

7.1. **Os três `undefined` saem:**

```diff
   // nível 1
-  para={linhas.length === 0 ? undefined : { unidade: u.id }}
+  // Unidade vazia ABRE: é lá dentro que fica a porta de criar. Fechar o nó
+  // vazio fazia sentido quando não havia porta nenhuma.
+  para={{ unidade: u.id }}

   // nível 2
-  para={linhas.length === 0 ? undefined : { unidade: unidade!, categoria: p }}
+  para={{ unidade: unidade!, categoria: p }}
```

⚠️ **`pendencias={linhas.length === 0 ? 0 : …}` NÃO muda** nos dois níveis.

⚠️ **E conserte o comentário de cima do nível 2:** ele diz *«Sempre as duas categorias»* e
**são três**.

7.2. **O texto do nível 3 vazio:**

```diff
-          

Nenhum contrato enviado.


+          


+            Nenhum {PERFIL_FICHA[categoria!].substantivo.um} guardado nesta unidade.
+          


```

⚠️ **É a mesma forma que o nível 2 já usa** (`nenhum ${…substantivo.um} guardado`). ⏳ Fica
uma dívida conhecida nos dois: **«Nenhum» é masculino**, e uma categoria futura com
substantivo feminino vai concordar errado. **Não conserte agora** — quando existir a primeira,
o gênero vira campo da ficha.

7.3. **`Cabecalho` ganha uma ação opcional:**

```diff
-function Cabecalho({ titulo, abaixo }: { titulo: string; abaixo?: React.ReactNode }) {
+function Cabecalho({ titulo, abaixo, acao }: { titulo: string; abaixo?: React.ReactNode; acao?: React.ReactNode }) {
   return (
-    


+    


       
-      


+      


         …
       


+      {acao}
     


   );
 }
```

7.4. **O botão, só no nível 3:**

```tsx
        acao={
           setCriando(true)}
            className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-white"
            style={{ background: LEGAL_AZUL }}
          >
            {/* «Adicionar X» e não «Novo X»: «novo» concorda em gênero e a
                próxima categoria pode ser feminina. «Adicionar» não concorda
                com nada — é a mesma escolha do `mensagemSePrincipalDuplicado`. */}
            Adicionar {PERFIL_FICHA[categoria!].substantivo.um}
          
        }
```

7.5. **O diálogo, no fim do nível 3** — mesmo padrão do `finance/cadastros.tsx`:

```tsx
       { if (!v) setCriando(false); }}>
        
          
            Adicionar {PERFIL_FICHA[categoria!].substantivo.um} — {nomeDaUnidade(unidade!)}
          
          
            Envie os arquivos desta cadeia para leitura no M4 Legal.
          
          {aviso && (
            


              {aviso}
            


          )}
           setCriando(false)}
            onEnviado={() => {
              setCriando(false);
              qc.invalidateQueries({ queryKey: ["legalContratos"] });
            }}
          />
        
      
```

com, antes do `return` do nível 3:

```ts
  const aviso = avisoDeDuplicata(categoria!, linhas.length);
```

7.6. **`const [criando, setCriando] = useState(false);`** junto dos outros estados de
`ContratosPage`, e o import de `Dialog, DialogContent, DialogDescription, DialogTitle` de
`@/components/ui/dialog`, mais `ImportarContratoPanel` e `avisoDeDuplicata`.

7.7. **`somaValores` vai embora e vira a função de `contagem.ts`:** apague a função local e
troque as três chamadas por `somaValoresMensais(linhas)`. ⚠️ **`somaPendencias` e
`somaConferiveis` ficam onde estão.**

---

## 8. Os testes

```ts
describe("somaValoresMensais", () => {
  it("soma o que tem cadastro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: 50 }])).toBe(150);
  });
  it("cadeia SEM cadastro sai da conta e não apaga o total", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: null, valorMensal: null }])).toBe(100);
  });
  it("cadastro com valor desconhecido apaga o total inteiro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: null }])).toBeNull();
  });
  it("só avulsas dá zero, não null", () => {
    expect(somaValoresMensais([{ extraId: null, valorMensal: null }])).toBe(0);
  });
});

describe("avisoDeDuplicata", () => {
  it("avisa na franquia quando já existe", () => {
    expect(avisoDeDuplicata("franquia", 1)).toMatch(/já tem/);
  });
  it("não avisa na franquia quando não existe nenhuma", () => {
    expect(avisoDeDuplicata("franquia", 0)).toBeNull();
  });
  it("nunca avisa em locação nem em IPTU", () => {
    expect(avisoDeDuplicata("locacao", 3)).toBeNull();
    expect(avisoDeDuplicata("iptu", 3)).toBeNull();
  });
});
```

⚠️ **Acrescente os dois nomes aos imports que já existem** no arquivo de teste. Se
`contagem.ts` ainda não é importado lá, use o caminho relativo no mesmo padrão dos outros.

---

## O que não pode mudar

9. 🔴 **`legal_contratos.extra_id` continua nullable e nenhuma migration é criada.**
10. 🔴 **Nenhuma trava nova.** A franquia continua podendo ter várias por unidade — **é aviso,
    não impedimento.** Se você sentir vontade de acrescentar índice único, **pare e diga.**
11. 🔴 **As duas telas do Finance não mudam.** Elas continuam passando `extraId` preenchido, e
    o painel se comporta ali exatamente como antes: **sem campo Título, com a vigência e o
    valor no cabeçalho, procurando a cadeia viva.**
12. 🔴 **`listContratos`, `listEstadoPorExtra` e qualquer arquivo de `src/lib/legal/*.functions.ts`
    NÃO são tocados.** Eles já lidam com `extra_id` nulo.
13. **`marcaLegal` e `avisoSemPrincipal` não mudam.**
14. **Nenhum teste é alterado para caber.** ⚠️ Se algum quebrar, **pare e diga qual.**

---

## Aceite

15. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **cinco**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. **As duas funções puras, inteiras.** Cole `somaValoresMensais` e `avisoDeDuplicata`.

    3. 🔴 **`somaValores` local não existe mais:**
       ```
       grep -n "somaValores\|somaValoresMensais\|somaPendencias\|somaConferiveis" src/routes/_authenticated/legal/contratos.tsx
       ```
       **Cole.** Espero **três** chamadas a `somaValoresMensais`, **nenhuma** definição local
       dela, e `somaPendencias`/`somaConferiveis` **intactas**.

    4. 🔴 **Nenhum nó da árvore fecha mais:**
       ```
       grep -n "para={" src/routes/_authenticated/legal/contratos.tsx
       ```
       **Cole.** ⚠️ **Não pode sobrar nenhum `? undefined :`.**

    5. **As três fichas com o campo novo:**
       ```
       grep -n "esperaUmaPorUnidade" src/lib/legal/upload.ts
       ```
       **Cole.** Espero **quatro** linhas: a do tipo e as três das fichas — `locacao: false`,
       `franquia: true`, `iptu: false`.

    6. 🔴 **As duas frases consertadas:**
       ```
       grep -n "contrato\|Contrato" src/components/legal/ImportarContratoPanel.tsx
       ```
       **Cole o resultado.** ⚠️ **Não pode sobrar nenhuma string de tela** com «contrato». O
       que PODE sobrar: `EstadoContrato`, `PosicaoContrato`, `PerfilContrato`, `contrato_id`,
       `legal_contratos`, `contratoId`, `temContratoVivo`, `buscarOuCriarContrato`,
       `sem_contrato_principal` e comentários. **Se sobrar alguma entre aspas que vá para a
       tela, diga qual.**

    7. **O bloco do cabeçalho do painel, inteiro.** Cole o `

` como ficou. ⚠️ Vou conferir que **não há « · » fixo**.

    8. **O diálogo e o botão, inteiros.** Cole os dois.

    9. **`bun run test`** — cole o resumo. ⚠️ **Espero 75 arquivos e 825 testes** (818 mais os
       sete novos). Se vier outro número, **diga qual**.

    10. **`bun run build`** exit 0 — cole.

    11. 🔴 **A prova de que o Finance não mudou.** Em uma frase cada: o que a pessoa vê ao
        abrir o painel a partir de um cadastro de **locação** e de um de **IPTU** no
        `finance/cadastros`. ⚠️ **Espero «o mesmo de antes» nos dois, e SEM campo Título.**

    12. **O caminho novo, descrito em três linhas:** o que acontece ao abrir
        `/legal/contratos`, clicar em **Aricanduva** (que tem zero cadeias), clicar em
        **IPTU** (que tem zero) e apertar **Adicionar IPTU**. ⚠️ **Se em algum desses três
        cliques a tela não abrir, é defeito deste prompt — diga em qual.**

---

## [2026-09-04T18:21:23Z] USUÁRIO · main:user#00000000003432#usr:CIMKLLLN

# O diálogo da porta: rolagem, um X só, e um cabeçalho só



1. **Escopo.** **UM arquivo, UM bloco JSX.**



   `src/routes/_authenticated/legal/contratos.tsx` — **só o `<Dialog>` do nível 3**, que o L81

   acabou de criar. **Quatro linhas.**



   🔴 **Nenhuma migration, nenhuma função, nenhum outro componente, nenhum outro arquivo.**

   **Nada do `ImportarContratoPanel`, nada do `upload.ts`, nada do `contagem.ts`, nada do

   Finance.** Se algo além do bloco `<Dialog>` parecer necessário, **pare e diga**.



2. 🔴 **NENHUM comportamento muda. Só a moldura do diálogo.**



---



## 3. Por quê — medido no `src/components/ui/dialog.tsx`



3.1. O L81 escreveu:



```tsx

<DialogContent className="max-w-2xl">

  <DialogTitle>Adicionar contrato — Aricanduva</DialogTitle>

  <DialogDescription>Envie os arquivos desta cadeia para leitura no M4 Legal.</DialogDescription>

```



3.2. 🔴 **`DialogContent` não tem `max-h` nem `overflow-y-auto` por padrão.** Conferido no

componente. O painel é alto — cabeçalho, formulário, área de soltar, lista de arquivos, botão

de enviar. **Numa tela baixa o diálogo transborda e não há como rolar até o botão de enviar.**

A porta abre e não dá para atravessar.



3.3. 🔴 **`DialogContent` já renderiza o seu próprio X:**



```tsx

<DialogPrimitive.Close className="absolute right-4 top-4 …">

```



**E o painel tem o dele**, no canto do próprio cabeçalho. **São dois X, um em cima do outro.**



3.4. 🔴 **`DialogTitle` e `DialogDescription` visíveis duplicam o cabeçalho do painel**, que já

diz «Enviar documento · via M4 Legal» e logo abaixo mostra o título e a unidade. **Dois

cabeçalhos empilhados dizendo a mesma coisa.**



3.5. ⭐ **O diálogo que o Finance usa já resolve os três**, e é dele que a linha tem de sair —

`finance/cadastros.tsx`, os dois pontos que abrem o mesmo painel:



```tsx

<DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden">

  <DialogTitle className="sr-only">…</DialogTitle>

  <DialogDescription className="sr-only">…</DialogDescription>

```



⚠️ **`sr-only` não apaga: mantém o título e a descrição para leitor de tela**, que é o que o

Radix exige, e tira da vista. **O painel é que fala com quem enxerga.**



---



## 4. A correção — quatro linhas



```diff

-        <DialogContent className="max-w-2xl">

-          <DialogTitle>

+        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden">

+          <DialogTitle className="sr-only">

             Adicionar {PERFIL_FICHA[categoria!].substantivo.um} — {nomeDaUnidade(unidade!)}

           </DialogTitle>

-          <DialogDescription>

+          <DialogDescription className="sr-only">

             Envie os arquivos desta cadeia para leitura no M4 Legal.

           </DialogDescription>

```



4.1. 🔴 **O TEXTO do título e da descrição não muda** — só a classe. Eles continuam existindo,

e continuam sendo lidos por leitor de tela.



4.2. 🔴 **O `{aviso && …}`, o `<ImportarContratoPanel …>`, o `destino`, o `onClose` e o

`onEnviado` NÃO mudam.** Nem uma vírgula.



---



## O que não pode mudar



5. **Nenhuma outra linha do arquivo.** Nem o botão «Adicionar», nem o `Cabecalho`, nem os três

   `para={{…}}`, nem o texto do nível 3 vazio, nem as chamadas a `somaValoresMensais`.

6. 🔴 **Nenhum outro arquivo.** Em particular **o `finance/cadastros.tsx` não é tocado** — ele

   já está certo, e é dele que a linha foi copiada.

7. **Nenhum teste.** Este prompt não muda nada testável. ⚠️ **Se algum teste quebrar, pare e

   diga qual** — seria sinal de que algo além do diálogo foi mexido.



---



## Aceite



8. Diga o resultado de cada item. **Não diga «deve funcionar».**



   1. **Os arquivos tocados.** Espero **um**. ⚠️ **O `git diff` de dentro do sandbox volta

      vazio** — se der vazio, **diga que deu vazio**.



   2. **O bloco `<Dialog>` inteiro, como ficou.** Cole.



   3. **As duas molduras são iguais:**

      ```

      grep -n "DialogContent className" src/routes/_authenticated/legal/contratos.tsx src/routes/_authenticated/finance/cadastros.tsx

      ```

      **Cole.** ⚠️ Espero **três** linhas — uma do Legal e duas do Finance — **com a mesma

      classe**.



   4. **`sr-only` nos dois:**

      ```

      grep -n "DialogTitle\|DialogDescription" src/routes/_authenticated/legal/contratos.tsx

      ```

      **Cole.** Espero ver `className="sr-only"` nos dois.



   5. `bun run build` exit 0 e `bun run test` — cole os dois resumos. ⚠️ **Diga quantos

      arquivos e quantos testes**, mesmo que o número esteja igual ao de antes.



   6. **Em duas frases:** o que a pessoa vê ao abrir `/legal/contratos?unidade=ari&categoria=iptu`

      e apertar **Adicionar IPTU** — quantos **X** aparecem, e quantos **cabeçalhos**.

      ⚠️ **Espero um de cada.**

---

## [2026-09-04T18:38:22Z] USUÁRIO · main:user#00000000003437#usr:Z77KHYGE

# A conciliação passa a enxergar o IPTU — e a tela para de dizer «não guarda» quando é «não sei»

1. **Escopo.** **TRÊS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/comparacao.ts` | `CadastroDoExtra` ganha três campos do `meta`; `SEM_CONTRAPARTE` ganha oito nomes; **três comparações novas**; **nova** `CAMPOS_COMPARADOS`; **nova** `diaDaData` |

   | `src/lib/legal/contratos.functions.ts` | os **dois** pontos que montam o cadastro passam a ler `meta.ano`, `meta.totalValue` e `meta.dueDay` |

   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** testes, incluindo um arame de tropeço |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma coluna, nenhum

   componente, nenhuma rota, nenhum arquivo do Finance, do Care ou do worker.** Se algo além

   disso parecer necessário, **pare e diga**.

2. 🔴 **Nenhum dado é escrito. Nenhuma conferência é tocada.** Isto só ensina a comparação a

   enxergar o que já está nas duas pontas.

---

## 3. Por quê — medido em PRODUÇÃO, agora

3.1. A ficha do IPTU da RDP está no ar, com os 11 campos lidos. **Nos onze cartões a tela diz:**

> *o cadastro do Finance não guarda esse dado*

3.2. 🔴 **Para três deles isso é FALSO.** O cadastro (`extras` `8753a932-94a1-4cfe-b7c8-591906e6c205`)

guarda, medido agora:

```json

{"ano": 2026, "dueDay": 20, "modo": "parcelada", "totalValue": 118575.7, "identificacao": "ACADEMIA"}

```

| o Legal leu | o cadastro guarda | bate? |

|---|---|---|

| `exercicio` = **2026** | `meta.ano` = **2026** | ✅ |

| `total_a_pagar` = **118.575,70** | `meta.totalValue` = **118575.7** | ✅ |

| `vencimento_primeira` = **22/02/2026** | `meta.dueDay` = **20** | 🔴 **DIVERGE** |

3.3. 🔴 **E a divergência do vencimento está escondida atrás da frase errada.** O cadastro diz

que vence **dia 20**; a Notificação diz **22/02/2026**. **É uma divergência de verdade, num

campo de dinheiro, e a tela informa que não há o que comparar.**

3.4. **A causa, medida no código:** `compararCampo` conhece **três** campos —

`aluguel_mensal`, `inicio_vigencia`, `prazo_meses` — todos de locação. **Todo o resto cai no

`return { tipo: "sem_contraparte" }` do fim da função**, e é esse `return` que vira a frase.

E `CadastroDoExtra` **não carrega `meta`**: a comparação literalmente não tem como ver o IPTU.

3.5. ⭐⭐ **É a regra central deste projeto, na forma mais pura, e em produção:**

**«não sei» ≠ «não há».** A tela afirma uma ausência quando a verdade é *«ninguém me ensinou

este campo»*. **Onze vezes, e uma delas esconde dinheiro.**

3.6. ⭐ **Contando os dois lados, o buraco é só do IPTU:**

| categoria | campos no gabarito | comparados | declarados sem contraparte | **órfãos** |

|---|---|---|---|---|

| locação | 8 | 3 | 5 | **0** ✅ |

| IPTU | 11 | 0 | 0 | **11** 🔴 |

---

## 4. `comparacao.ts`

### 4.1. `CadastroDoExtra` ganha três campos — **opcionais, e de propósito**

```ts

export interface CadastroDoExtra {

  monthlyValue: number | null;

  startYear: number | null;

  startMonth: number | null;

  endYear: number | null;

  endMonth: number | null;

  faixas: number;

  /**

   * O que o cadastro do IPTU guarda em `extras.meta`. OPCIONAIS porque um

   * cadastro de locação não tem nenhum dos três — e obrigar todo lugar a

   * escrever `ano: null` seria ruído.

   *

   * ⚠️ O preço de serem opcionais: se um dia alguém montar o cadastro e

   * esquecer de ler o `meta`, a comparação não quebra — ela devolve

   * `sem_valor`. ⭐ E isso é o modo de falhar CERTO: `sem_valor` diz «não

   * sei», que é a verdade. O que não pode voltar é `sem_contraparte`, que

   * afirma «não há».

   */

  /** `meta.ano` — o exercício do IPTU. */

  ano?: number | null;

  /** `meta.totalValue` — o total do exercício, não a parcela. */

  totalValue?: number | null;

  /** `meta.dueDay` — só o DIA do vencimento. O cadastro não guarda a data. */

  dueDay?: number | null;

}

```

### 4.2. `SEM_CONTRAPARTE` ganha os oito do IPTU que de fato não têm casa

```ts

/**

 * Campos lidos que o cadastro do Finance não tem onde guardar — e aqui isso é

 * uma AFIRMAÇÃO, não um esquecimento.

 *

 * ⭐ A regra que separa o que vai e o que fica: *o Legal guarda o que o papel

 * diz; o Finance guarda o que vira dinheiro.* Cadastro do imóvel, endereço,

 * contribuinte, solicitante, uso e as duas áreas são identidade e

 * característica do imóvel — o Finance existe para DRE, fluxo de caixa e

 * conciliação bancária, e não precisa saber a área construída.

 */

export const SEM_CONTRAPARTE = new Set<string>([

  // locação

  "indice_reajuste",

  "dia_vencimento",

  "locador",

  "imovel_endereco",

  "imovel_matricula",

  // IPTU — identidade e característica do imóvel, não dinheiro

  "cadastro_imovel",

  "notificacao_numero",

  "endereco_imovel",

  "contribuinte",

  "solicitante",

  "uso",

  "area_construida",

  "area_terreno",

]);

/**

 * Os campos que `compararCampo` sabe confrontar com o cadastro.

 *

 * 🔴 Existe para o arame de tropeço do teste: TODO campo do gabarito tem de

 * estar OU aqui OU no `SEM_CONTRAPARTE`. Cair no fim de `compararCampo` é

 * «ninguém me ensinou este campo» — e a tela transforma isso em «o cadastro

 * não guarda esse dado», que é uma afirmação falsa.

 */

export const CAMPOS_COMPARADOS = new Set<string>([

  "aluguel_mensal", "inicio_vigencia", "prazo_meses",

  "exercicio", "total_a_pagar", "vencimento_primeira",

]);

```

⏳ **`notificacao_numero` fica fora da comparação por enquanto, e é dívida declarada:** ele é

de dinheiro (dentro de um exercício, o NL maior cancela o anterior), mas **o cadastro não tem

onde guardá-lo**. É o P7 do desenho.

### 4.3. `diaDaData`, junto de `mesDaData`

```ts

/** O DIA do mês de uma coluna de data. Existe porque o cadastro do IPTU

 *  guarda só o dia do vencimento, nunca a data inteira. */

export function diaDaData(iso: string): number | null {

  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(d.getTime())) return null;

  return d.getUTCDate();

}

```

### 4.4. As três comparações — **depois do `prazo_meses`, antes do `return` do fim**

```ts

  if (campo.campo === "exercicio") {

    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };

    if (cadastro.ano == null) return { tipo: "sem_valor" };

    const noCadastro = String(cadastro.ano);

    return cadastro.ano === campo.valorNum

      ? { tipo: "confere", noCadastro, ...marca }

      : { tipo: "diverge", noCadastro, noContrato: String(campo.valorNum), ...marca };

  }

  if (campo.campo === "total_a_pagar") {

    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };

    if (cadastro.totalValue == null) return { tipo: "sem_valor" };

    const noCadastro = moeda(cadastro.totalValue);

    // Comparado em CENTAVOS. `0.1 + 0.2 !== 0.3` em ponto flutuante, e um total

    // de IPTU vem de soma de parcelas — 118575.7 pode chegar como

    // 118575.69999999999 por caminhos diferentes e acusar divergência que não

    // existe. ⏳ `aluguel_mensal` ainda compara com `===` direto; é dívida

    // conhecida, e NÃO é para consertar neste prompt.

    const cent = (v: number) => Math.round(v * 100);

    return cent(cadastro.totalValue) === cent(campo.valorNum)

      ? { tipo: "confere", noCadastro, ...marca }

      : { tipo: "diverge", noCadastro, noContrato: moeda(campo.valorNum), ...marca };

  }

  if (campo.campo === "vencimento_primeira") {

    if (campo.naoEncontrado || !campo.valorData) return { tipo: "sem_valor" };

    if (cadastro.dueDay == null) return { tipo: "sem_valor" };

    const dia = diaDaData(campo.valorData);

    if (dia == null) return { tipo: "sem_valor" };

    // 🔴 MEIA COMPARAÇÃO, E A LINHA DIZ ISSO. O cadastro guarda `dueDay`, que é

    // só o dia do mês, e assume que toda parcela vence no mesmo dia. A

    // Notificação dá a data inteira da 1ª prestação. Dá para confrontar o dia —

    // e é o dia que já está divergindo. ⏳ Guardar a data no cadastro é o P7 do

    // desenho; até lá, comparar o dia e DIZER que é só o dia.

    const noCadastro = `dia ${cadastro.dueDay}`;

    const explicacao =

      "o cadastro guarda só o dia do vencimento; a Notificação dá a data inteira. " +

      "A comparação é do dia.";

    return cadastro.dueDay === dia

      ? { tipo: "confere", noCadastro, explicacao, ...marca }

      : { tipo: "diverge", noCadastro, noContrato: `dia ${dia}`, explicacao, ...marca };

  }

```

🔴 **O `return { tipo: "sem_contraparte" }` do fim FICA**, e ganha comentário:

```ts

  // ⚠️ Chegar aqui é «ninguém me ensinou este campo», e a tela vai imprimir

  // «o cadastro do Finance não guarda esse dado» — uma afirmação que pode ser

  // falsa. Foi exatamente o que aconteceu com os onze campos do IPTU até

  // 04/09/2026. O teste `todo campo do gabarito tem contraparte declarada`

  // existe para que ninguém chegue aqui por esquecimento.

  return { tipo: "sem_contraparte" };

```

---

## 5. `contratos.functions.ts` — os dois pontos que montam o cadastro

5.1. **Por volta da linha 126** (`listContratos`), o objeto `cadastro`:

```diff

+      const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown } | null) ?? {};

       const cadastro = {

         monthlyValue: x.monthly_value == null ? null : Number(x.monthly_value),

         …

         faixas: steps.length,

+        ano: typeof meta.ano === "number" ? meta.ano : null,

+        totalValue: typeof meta.totalValue === "number" ? meta.totalValue : null,

+        dueDay: typeof meta.dueDay === "number" ? meta.dueDay : null,

       };

```

5.2. **Por volta da linha 819** (`fichaDoContrato`), o mesmo dentro do `if (x)`:

```diff

       if (x) {

         const steps = (x.meta as { steps?: unknown } | null)?.steps;

+        const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown } | null) ?? {};

         cadastro = {

           …

           steps: lerSteps(steps),

+          ano: typeof meta.ano === "number" ? meta.ano : null,

+          totalValue: typeof meta.totalValue === "number" ? meta.totalValue : null,

+          dueDay: typeof meta.dueDay === "number" ? meta.dueDay : null,

         };

       }

```

⚠️ **`typeof === "number"` e não `Number(...)`:** `meta` é JSON solto. `Number(undefined)` é

`NaN`, e `NaN` comparado dá sempre falso — **divergência inventada**. **Ausente tem de virar

`null`, que a comparação lê como «não sei».**

🔴 **Nenhuma outra linha destes dois arquivos muda.**

---

## 6. Os testes

```ts

const CAD_IPTU = {

  monthlyValue: 11857.57, startYear: 2026, startMonth: 0, endYear: null, endMonth: null,

  faixas: 0, ano: 2026, totalValue: 118575.7, dueDay: 20,

};

const campo = (c: string, extra: Record<string, unknown>) => ({ campo: c, ...extra });

describe("comparação do IPTU", () => {

  it("exercício que bate confere", () => {

    expect(compararCampo(campo("exercicio", { valorNum: 2026 }), CAD_IPTU).tipo).toBe("confere");

  });

  it("exercício diferente diverge", () => {

    expect(compararCampo(campo("exercicio", { valorNum: 2025 }), CAD_IPTU).tipo).toBe("diverge");

  });

  it("total a pagar compara em centavos", () => {

    expect(compararCampo(campo("total_a_pagar", { valorNum: 118575.7 }), CAD_IPTU).tipo).toBe("confere");

    expect(compararCampo(campo("total_a_pagar", { valorNum: 122953.84 }), CAD_IPTU).tipo).toBe("diverge");

  });

  // 🔴 O caso real de 04/09: cadastro diz dia 20, a Notificação diz 22/02/2026.

  it("vencimento: o dia do cadastro contra o dia da notificação", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), CAD_IPTU);

    expect(v.tipo).toBe("diverge");

    expect(v).toMatchObject({ noCadastro: "dia 20", noContrato: "dia 22" });

  });

  it("mesmo dia confere, e a linha continua avisando que é só o dia", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-20" }), CAD_IPTU);

    expect(v.tipo).toBe("confere");

    expect((v as { explicacao?: string }).explicacao).toMatch(/só o dia/);

  });

  it("cadastro sem o dado é «não sei», nunca «não há»", () => {

    const semMeta = { ...CAD_IPTU, ano: null, totalValue: null, dueDay: null };

    expect(compararCampo(campo("exercicio", { valorNum: 2026 }), semMeta).tipo).toBe("sem_valor");

    expect(compararCampo(campo("total_a_pagar", { valorNum: 1 }), semMeta).tipo).toBe("sem_valor");

    expect(compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), semMeta).tipo).toBe("sem_valor");

  });

  it("os oito de identidade do imóvel são sem contraparte, declarados", () => {

    for (const c of ["cadastro_imovel","notificacao_numero","endereco_imovel","contribuinte",

                     "solicitante","uso","area_construida","area_terreno"]) {

      expect(compararCampo(campo(c, { valorTexto: "x" }), CAD_IPTU).tipo).toBe("sem_contraparte");

    }

  });

});

// 🔴 ARAME DE TROPEÇO. Campo do gabarito que não esteja nem comparado nem

// declarado sem contraparte cai no fim de `compararCampo`, e a tela imprime

// «o cadastro do Finance não guarda esse dado» — que pode ser mentira. Foi

// assim que os onze do IPTU ficaram escondidos até 04/09/2026.

// ⚠️ Esta lista sai de `legal_gabaritos` em 04/09/2026, com 19 campos. Quando

// uma categoria nova entrar, ela cresce — e é isso que faz o teste servir.

describe("todo campo do gabarito tem contraparte declarada", () => {

  const GABARITO_04_09_2026 = [

    "aluguel_mensal","inicio_vigencia","prazo_meses","indice_reajuste",

    "dia_vencimento","locador","imovel_endereco","imovel_matricula",

    "exercicio","total_a_pagar","vencimento_primeira","cadastro_imovel",

    "notificacao_numero","endereco_imovel","contribuinte","solicitante",

    "uso","area_construida","area_terreno",

  ];

  it("nenhum campo órfão", () => {

    const orfaos = GABARITO_04_09_2026.filter(

      (c) => !CAMPOS_COMPARADOS.has(c) && !SEM_CONTRAPARTE.has(c),

    );

    expect(orfaos).toEqual([]);

  });

  it("a lista tem os 19 do gabarito", () => {

    expect(GABARITO_04_09_2026).toHaveLength(19);

  });

});

```

⚠️ **Acrescente `CAMPOS_COMPARADOS` e `SEM_CONTRAPARTE` ao import de `"../comparacao"`** que

já existe no arquivo de teste.

---

## O que não pode mudar

7. 🔴 **As três comparações de locação ficam letra por letra** — `aluguel_mensal` (com o

   `degrauNoInicio`), `inicio_vigencia` (com o regime e a ressalva) e `prazo_meses`.

8. 🔴 **Os cinco nomes de locação continuam no `SEM_CONTRAPARTE`**, na mesma ordem.

9. 🔴 **`resumoComparacao`, `prazoDoCadastro`, `ym`, `deYm`, `mesDaData`, `rotuloMes`, `moeda`

   e `corrigido` não mudam.**

10. **Nenhum tipo de `Veredito` novo.** Os seis que existem bastam.

11. **Nenhum dado é escrito, nenhuma conferência é zerada.**

12. **Nenhum teste existente é alterado.** ⚠️ Se algum quebrar, **pare e diga qual** — os três

    campos novos do `CadastroDoExtra` são opcionais justamente para que nenhum quebre.

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **três**. ⚠️ **O `git diff` de dentro do sandbox volta

       vazio** — se der vazio, **diga que deu vazio**.

    2. **As três comparações novas, inteiras.** Cole.

    3. **`SEM_CONTRAPARTE` e `CAMPOS_COMPARADOS`, inteiros.** Cole. Espero **13** e **6**.

    4. **Os dois pontos do `contratos.functions.ts`:**

       ```

       grep -n "totalValue\|dueDay\|meta.ano\|ano:" src/lib/legal/contratos.functions.ts

       ```

       **Cole.** ⚠️ Espero os três campos em **dois** lugares.

    5. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 834 testes** (825 + 9). Se

       vier outro número, **diga qual.**

    6. `bun run build` exit 0 — cole.

    7. 🔴 **O que a ficha do IPTU da RDP passa a mostrar.** Abra

       `/legal/contratos/9a64bd84-4223-4413-94db-bb6288e90047` no preview e diga, para cada um

       dos três, o que aparece no lugar de «o cadastro do Finance não guarda esse dado»:

       - `exercicio` — espero **confere · 2026**

       - `total_a_pagar` — espero **confere · R$ 118.575,70**

       - `vencimento_primeira` — 🔴 espero **DIVERGE · cadastro dia 20 · notificação dia 22**

       ⚠️ **Se os três continuarem dizendo «não guarda», a ligação do `meta` não chegou —

       pare e diga.**

    8. 🔴 **A locação não mudou.** Abra

       `/legal/contratos/72e1ec95-e9b4-4526-bdf6-11f694ee8b66` e diga o placar do **Cadastro**

       no cabeçalho. ⚠️ **Tem de ser o mesmo de antes.** Se mudou, alguma comparação de

       locação foi mexida — **pare e diga.**

---

## [2026-09-04T18:45:33Z] USUÁRIO · main:user#00000000003444#usr:NWLDFREZ

# O teste que congelou a lista errada

1. **Escopo.** **UM arquivo de teste. UM `describe`.**

   `src/lib/legal/__tests__/comparacao.test.ts` — **só o `it("os cinco campos sem contraparte")`**,

   por volta da linha 75.

   🔴 **Nenhum arquivo de aplicação, nenhuma migration, nenhuma função, nenhum outro teste.**

   **Nada do `comparacao.ts`, nada do `contratos.functions.ts`, nada do `legalPuro.test.ts`.**

   Se algo além desse `it` parecer necessário, **pare e diga**.

2. 🔴 **Nenhum comportamento muda. É teste corrigindo teste.**

---

## 3. Por quê — o teste estava certo e afirmava a coisa errada

3.1. O `it` de hoje:

```ts

  it("os cinco campos sem contraparte", () => {

    expect([...SEM_CONTRAPARTE].sort()).toEqual(

      ["dia_vencimento", "imovel_endereco", "imovel_matricula", "indice_reajuste", "locador"],

    );

    for (const campo of SEM_CONTRAPARTE) {

      expect(compararCampo({ campo, valorNum: 1, valorData: null }, ACADEMIA).tipo).toBe("sem_contraparte");

    }

  });

```

3.2. **Ele tem DUAS afirmações, e só uma quebrou.** O `for` continua passando: os treze do

conjunto novo devolvem `sem_contraparte`, como devem. **Quem quebrou foi o `toEqual` da lista

congelada.** Não é regressão — é o teste dizendo «esta lista tem cinco nomes» quando ela passou

a ter treze de propósito.

3.3. ⭐⭐ **E aqui está a lição, que vale mais que o conserto: este teste NÃO teria pegado o

buraco do IPTU.** Quando a categoria IPTU entrou, `SEM_CONTRAPARTE` **não mudou** — e era

exatamente esse o defeito. **O teste ficou verde enquanto onze campos caíam no fim de

`compararCampo` e a tela dizia «o cadastro do Finance não guarda esse dado» para três campos

que o cadastro guarda.**

⭐ **Ele congelava o CONJUNTO. O que precisava estar congelada era a COBERTURA** — e é isso que

o arame de tropeço novo (`todo campo do gabarito tem contraparte declarada`) faz.

3.4. ⭐ **Mesmo assim a lista congelada continua valendo, e não é para apagar.** Ela pega o

caso oposto: alguém acrescentar ou tirar um nome do conjunto **em silêncio**. Os dois testes

respondem perguntas diferentes:

| teste | pergunta | quando dispara |

|---|---|---|

| a lista congelada | *o conjunto é exatamente este?* | alguém mexeu no conjunto sem dizer |

| o arame de tropeço | *todo campo tem casa?* | uma categoria nova chegou e ninguém a ensinou |

---

## 4. O `it` como fica

```ts

  /**

   * A lista é congelada DE PROPÓSITO: acrescentar um campo aqui é dizer «o

   * Finance não guarda isto», e essa é uma decisão que merece uma segunda

   * leitura. Quando ela crescer legitimamente, atualize a lista — e leia o

   * nome novo antes de atualizar.

   *

   * ⚠️ Este teste NÃO pega campo esquecido. Quando a categoria IPTU entrou,

   * `SEM_CONTRAPARTE` não mudou — e era esse o defeito: onze campos caíam no

   * fim de `compararCampo` e a tela afirmava uma ausência falsa. Quem pega

   * isso é o `todo campo do gabarito tem contraparte declarada`, no

   * `legalPuro.test.ts`. Os dois são necessários.

   */

  it("os treze campos sem contraparte", () => {

    expect([...SEM_CONTRAPARTE].sort()).toEqual([

      "area_construida",

      "area_terreno",

      "cadastro_imovel",

      "contribuinte",

      "dia_vencimento",

      "endereco_imovel",

      "imovel_endereco",

      "imovel_matricula",

      "indice_reajuste",

      "locador",

      "notificacao_numero",

      "solicitante",

      "uso",

    ]);

    for (const campo of SEM_CONTRAPARTE) {

      expect(compararCampo({ campo, valorNum: 1, valorData: null }, ACADEMIA).tipo).toBe("sem_contraparte");

    }

  });

  // Invariante que nenhum dos dois testes cobria: um campo não pode estar nos

  // DOIS conjuntos. Se estivesse, `compararCampo` cairia no `SEM_CONTRAPARTE`

  // logo na primeira linha e a comparação escrita para ele nunca rodaria — e o

  // sintoma seria de novo uma tela dizendo «não guarda» sobre um dado guardado.

  it("nenhum campo está comparado E declarado sem contraparte", () => {

    const nos_dois = [...CAMPOS_COMPARADOS].filter((c) => SEM_CONTRAPARTE.has(c));

    expect(nos_dois).toEqual([]);

  });

```

4.1. ⚠️ **`CAMPOS_COMPARADOS` precisa entrar no import** que já existe no topo do arquivo, junto

de `SEM_CONTRAPARTE`. **Não crie import novo.**

4.2. 🔴 **O `for` interno não muda uma vírgula.** Ele é a metade que continuou passando, e é a

que prova que o conjunto e a função concordam.

---

## O que não pode mudar

5. 🔴 **`comparacao.ts` não é tocado.** Nem o conjunto, nem as comparações, nem o `return` do

   fim. O código do L83 está certo; era o teste que estava velho.

6. 🔴 **Nenhum outro `it` deste arquivo.** «fim de vigência nulo é cadastro_sem_fim», «campo

   não encontrado é sem_valor», «cadeia sem cadastro ligado é sem_cadastro», «centavo diferente

   diverge» — todos ficam letra por letra.

7. 🔴 **Os nove testes novos do `legalPuro.test.ts` não são tocados.**

8. **Nenhum arquivo de aplicação.**

---

## Aceite

9. Diga o resultado de cada item. **Não diga «deve funcionar».**

   1. **Os arquivos tocados.** Espero **um**. ⚠️ **O `git diff` de dentro do sandbox volta

      vazio** — se der vazio, **diga que deu vazio**.

   2. **O `describe("casos de borda")` inteiro, como ficou.** Cole.

   3. **`bun run test`** — cole o resumo. ⚠️ **Espero 75 arquivos e 835 testes, TODOS

      passando** (834 mais o da disjunção). Se vier outro número, ou se algum ainda falhar,

      **diga qual.**

   4. `bun run build` exit 0 — cole.

   5. 🔴 **Agora sim, as duas conferências de tela que ficaram do L83.**

      **a) A ficha do IPTU da RDP** — `/legal/contratos/9a64bd84-4223-4413-94db-bb6288e90047`.

      Diga o que aparece nestes três, no lugar de «o cadastro do Finance não guarda esse dado»:

      - `exercicio` — espero **confere · 2026**

      - `total_a_pagar` — espero **confere · R$ 118.575,70**

      - `vencimento_primeira` — 🔴 espero **DIVERGE · dia 20 no cadastro · dia 22 na notificação**,

        com a explicação de que a comparação é só do dia

      ⚠️ **Se os três continuarem dizendo «não guarda», a ligação do `meta` não chegou até a

      tela — pare e diga.**

      **b) A locação não mudou** — `/legal/contratos/72e1ec95-e9b4-4526-bdf6-11f694ee8b66`.

      Diga o placar do **Cadastro** no cabeçalho. ⚠️ **Tem de ser o mesmo de antes.**

      ⚠️ **Se você não conseguir abrir as telas** (autenticação, o que for), **diga que não

      conseguiu** — não descreva o que acha que apareceria.

---

## [2026-09-04T18:58:09Z] USUÁRIO · main:user#00000000003449#usr:3TLK6JV6

# A ficha para de conhecer campo por nome — o rótulo e a ordem vêm do gabarito

1. **Escopo.** **QUATRO arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/ficha.ts` | **apaga** `CAMPO_LABEL`, `CAMPO_ORDEM` e `CampoLegal`; `rotuloCampo` e `ordenarCampos` passam a receber o gabarito |

   | `src/lib/legal/veredito.ts` | `EntradaVeredito` ganha `rotulos?`, repassado ao `rotuloCampo` |

   | `src/lib/legal/contratos.functions.ts` | **só o `fichaDoContrato`**: lê `perfil` e o gabarito da categoria, e devolve os dois |

   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | monta os dois mapas e passa |

   | `src/lib/legal/__tests__/legalPuro.test.ts` | duas asserções mudam (item 8) e outras são acrescentadas |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma coluna, nenhum

   arquivo do Finance, do Care ou do worker.** 🔴 **E `listContratos` NÃO é tocado.** Se algo

   além disso parecer necessário, **pare e diga**.

---

## 2. Por quê — medido na tela, agora

2.1. 🔴 **Na ficha do IPTU a pessoa vê o nome da coluna do banco.** Lido do DOM do preview:

```

AREA_CONSTRUIDA · AREA_TERRENO · CADASTRO_IMOVEL · TOTAL_A_PAGAR · VENCIMENTO_PRIMEIRA · …

```

Na ficha da locação, no mesmo lugar, aparece **ALUGUEL MENSAL**. A diferença é

`CAMPO_LABEL`, em `ficha.ts`: **ele tem os oito nomes da locação e mais nenhum**, e

`rotuloCampo` cai para o nome cru.

2.2. ⭐⭐ **E os rótulos bons já existem, no banco, prontos** — `legal_gabaritos.rotulo`, os

**19**, a mesma tabela que o leitor já lê desde o L73:

| campo | `legal_gabaritos.rotulo` |

|---|---|

| `total_a_pagar` | **Total a pagar** |

| `vencimento_primeira` | **Vencimento da 1ª** |

| `area_terreno` | **Área do terreno** |

| `cadastro_imovel` | **Cadastro do imóvel** |

2.3. 🔴 **E as duas fontes JÁ DIVERGIRAM.** Medido, campo a campo, entre o `CAMPO_LABEL` do

código e o `rotulo` do banco:

| campo | no código | no banco |

|---|---|---|

| `prazo_meses` | «Prazo» | **«Prazo em meses»** |

| `dia_vencimento` | «Dia de vencimento» | **«Dia do vencimento»** |

| `imovel_matricula` | «Matrícula» | **«Matrícula do imóvel»** |

⭐ É a regra que o próprio desenho de hoje escreveu: *onde os dois guardam a mesma coisa, uma

delas é cópia — **e cópia diverge**.* Aqui já divergiu em três de oito, sem ninguém notar.

2.4. ⭐ **É o mesmo movimento que o leitor já fez** (L73 → L76: *«o leitor parou de conhecer

campo por nome»*), agora na tela. **A ordem também:** `CAMPO_ORDEM` é uma lista de oito nomes

de locação em código, e `legal_gabaritos.ordem` já diz a ordem de cada categoria.

---

## 3. `src/lib/legal/ficha.ts`

3.1. 🔴 **Apague `CampoLegal`, `CAMPO_ORDEM` e `CAMPO_LABEL`.** Os três existem só para

sustentar as duas funções abaixo, e o gabarito os substitui.

⚠️ **NÃO confunda com o `CAMPO_LABEL` de `src/lib/tools/patioFiltro.ts`** — é outro módulo,

outro assunto, **e não é tocado.**

3.2. **As duas funções:**

```ts

/**

 * O rótulo do campo, para a tela.

 *

 * Sai do GABARITO da categoria (`legal_gabaritos.rotulo`) — a mesma tabela que

 * o leitor lê desde o L73. Antes era um `Record` em código com os oito nomes

 * da locação, e o resultado era a ficha do IPTU mostrando `TOTAL_A_PAGAR` à

 * pessoa que ia conferir.

 *

 * 🔴 As duas fontes já tinham divergido em três de oito rótulos — «Prazo» vs

 * «Prazo em meses», «Dia de vencimento» vs «Dia do vencimento», «Matrícula» vs

 * «Matrícula do imóvel». Uma delas era cópia, e cópia diverge.

 *

 * ⭐ Sem gabarito devolve o NOME DO CAMPO. É feio, e é honesto: a tela mostra

 * o que sabe em vez de inventar um rótulo bonito.

 */

export function rotuloCampo(campo: string, rotulos?: ReadonlyMap<string, string>): string {

  return rotulos?.get(campo) ?? campo;

}

/**

 * Ordena pela ORDEM do gabarito da categoria. Campo fora do gabarito cai no

 * fim, em ordem alfabética — igual ao que a versão anterior fazia com campo

 * desconhecido.

 */

export function ordenarCampos<T extends { campo: string }>(

  campos: readonly T[],

  ordem?: ReadonlyMap<string, number>,

): T[] {

  const pos = (c: string) => ordem?.get(c) ?? Number.MAX_SAFE_INTEGER;

  return [...campos].sort((a, b) => pos(a.campo) - pos(b.campo) || a.campo.localeCompare(b.campo));

}

```

3.3. 🔴 **Nada mais de `ficha.ts` muda.** `CampoFicha`, `temCitacao`, `alvosDoLote`,

`andamentoConferencia`, `classeConfianca`, `procedencia`, `rotuloBotaoLote`,

`textoExtraidoEm`, `urlComPagina`, `valorExibido` — todos ficam.

---

## 4. `src/lib/legal/veredito.ts` — duas linhas

4.1. **`EntradaVeredito` ganha um campo opcional:**

```ts

  /**

   * Rótulo por campo, do gabarito da categoria. Opcional: quem só conta

   * divergências não precisa nomear nenhuma, e sem ele a frase usa o nome do

   * campo.

   */

  rotulos?: ReadonlyMap<string, string>;

```

4.2. **A linha 145 passa a repassar:**

```diff

-      `${rotuloCampo(c.campo)}: o contrato diz ${v.noContrato}, o cadastro tem ${v.noCadastro}`,

+      `${rotuloCampo(c.campo, e.rotulos)}: o contrato diz ${v.noContrato}, o cadastro tem ${v.noCadastro}`,

```

🔴 **Nada mais de `veredito.ts` muda.**

---

## 5. `contratos.functions.ts` — **só o `fichaDoContrato`**

5.1. **O `select` de `legal_contratos` ganha `perfil`:**

```diff

-        "id, unit_id, extra_id, identificador, titulo, status, faixas_aviso, regime_pagamento, regime_definido_em, regime_definido_por",

+        "id, unit_id, extra_id, identificador, titulo, status, perfil, faixas_aviso, regime_pagamento, regime_definido_em, regime_definido_por",

```

5.2. **Uma consulta nova, DENTRO do `Promise.all` que já existe**, junto de `docs`, `campos` e

`faixasRows` — nunca uma quarta ida ao banco em série:

```ts

      context.supabase

        .from("legal_gabaritos")

        .select("campo, rotulo, ordem")

        .eq("perfil", (c as { perfil: string }).perfil)

        .eq("ativo", true),

```

⚠️ **O `perfil` vem do `c`, que já foi lido antes do `Promise.all`.** Não faça outra consulta

para descobri-lo.

5.3. 🔴 **O erro desta consulta É LIDO, e falha NÃO vira lista vazia:**

```ts

    // 🔴 Consulta que falha não vira `[]`. Gabarito vazio e gabarito que não

    // consegui ler são coisas diferentes: com `[]` a tela mostraria o nome cru

    // do campo como se o gabarito não tivesse rótulo, quando na verdade eu não

    // sei. Com `null` ela mostra o nome cru também — mas por «não sei», e o

    // resto do sistema pode passar a distinguir os dois sem mudar de contrato.

    const gabarito = gabaritoRes.error

      ? null

      : (gabaritoRes.data ?? []).map((g) => ({

          campo: g.campo as string,

          rotulo: (g.rotulo as string | null) ?? (g.campo as string),

          ordem: (g.ordem as number | null) ?? Number.MAX_SAFE_INTEGER,

        }));

```

5.4. **O objeto devolvido ganha os dois:**

```ts

      perfil: (c as { perfil: string }).perfil,

      gabarito,   // Array<{campo, rotulo, ordem}> | null

```

⚠️ **Acrescente os dois ao tipo `FichaDaCadeia`** (o mesmo lugar onde o L83 precisou

acrescentar `ano`/`totalValue`/`dueDay`).

🔴 **Nenhuma outra linha de `contratos.functions.ts` muda. `listContratos` fica intacto** — ele

só conta divergências, não nomeia nenhuma.

---

## 6. `contratos_.$contratoId.tsx`

6.1. **Dois mapas, montados uma vez, perto do `const campos = ordenarCampos(...)` (linha ~475):**

```tsx

  // Do gabarito da categoria, e de mais lugar nenhum. `null` = não consegui ler

  // o gabarito; os mapas ficam vazios e a tela mostra o nome do campo.

  const rotulos = useMemo(

    () => new Map((data?.gabarito ?? []).map((g) => [g.campo, g.rotulo])),

    [data?.gabarito],

  );

  const ordemDoGabarito = useMemo(

    () => new Map((data?.gabarito ?? []).map((g) => [g.campo, g.ordem])),

    [data?.gabarito],

  );

```

⚠️ **`useMemo` já está importado neste arquivo?** Se não estiver, acrescente ao import de

`react` que já existe — **não crie import novo.** Se preferir, pode montar sem `useMemo`; o que

não pode é montar dentro do `map` dos cartões.

6.2. **As duas chamadas passam os mapas:**

```diff

-  const campos = ordenarCampos(data.campos) as CampoFicha[];

+  const campos = ordenarCampos(data.campos, ordemDoGabarito) as CampoFicha[];

```

```diff

-                  <div className="…">{rotuloCampo(c.campo)}</div>

+                  <div className="…">{rotuloCampo(c.campo, rotulos)}</div>

```

6.3. **O `vereditoDoContrato` da linha ~507 passa `rotulos`:**

```diff

   const vd = vereditoDoContrato({

+    rotulos,

     …

   });

```

🔴 **Nenhuma outra linha desta tela muda.**

---

## 7. Os testes que mudam — e por que NÃO é «alterar teste para caber»

7.1. **Duas asserções afirmam a fonte que está sendo removida.** Elas não descrevem

comportamento errado — descrevem o `Record` que deixou de existir:

```diff

-    expect(CAMPO_ORDEM.length).toBe(8);

-    expect(rotuloCampo("dia_vencimento")).toBe("Dia de vencimento");

+    // O rótulo agora vem do gabarito. Sem ele, o nome do campo — de propósito.

+    expect(rotuloCampo("dia_vencimento")).toBe("dia_vencimento");

+    expect(rotuloCampo("dia_vencimento", new Map([["dia_vencimento", "Dia do vencimento"]])))

+      .toBe("Dia do vencimento");

```

⚠️ **Tire `CAMPO_ORDEM` do import do arquivo de teste.**

7.2. **O `ordenarCampos` do mesmo `it` (linha ~357) passa a receber a ordem:**

```ts

    const ordem = new Map([["aluguel_mensal", 1], ["prazo_meses", 3], ["imovel_matricula", 8]]);

    expect(ordenarCampos(fora, ordem).map((c) => c.campo)).toEqual(

      ["aluguel_mensal", "prazo_meses", "imovel_matricula"],

    );

```

7.3. **Acrescente dois testes:**

```ts

  it("sem gabarito, a ordem é alfabética e nada explode", () => {

    const fora = [{ campo: "zeta" }, { campo: "alfa" }];

    expect(ordenarCampos(fora).map((c) => c.campo)).toEqual(["alfa", "zeta"]);

  });

  it("campo fora do gabarito vai para o fim", () => {

    const ordem = new Map([["b", 1]]);

    expect(ordenarCampos([{ campo: "a" }, { campo: "b" }], ordem).map((c) => c.campo))

      .toEqual(["b", "a"]);

  });

```

7.4. 🔴 **Nenhum outro teste é alterado.** ⚠️ Se algum quebrar, **pare e diga qual** — em

particular o da linha ~130, que usa a string «Aluguel mensal» como **entrada**, não como

resultado, e não deveria ser afetado.

---

## O que não pode mudar

8. 🔴 **`listContratos` intacto** — nenhuma consulta nova, nenhum campo novo.

9. 🔴 **Nenhuma migration.** `legal_gabaritos` já tem `rotulo` e `ordem` nas 19 linhas.

10. 🔴 **Nenhum outro texto de tela.** ⏳ O `AVISO_LIMITES` («esta comparação olha quatro

    coisas…») **continua errado no IPTU e NÃO é para consertar aqui** — é o prompt seguinte, e

    ele depende deste.

11. **Nenhuma comparação, nenhum veredito, nenhum cálculo.** Só rótulo e ordem.

---

## Aceite

12. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **cinco**. ⚠️ **O `git diff` de dentro do sandbox volta

       vazio** — se der vazio, **diga que deu vazio**.

    2. **As duas funções de `ficha.ts`, inteiras.** Cole.

    3. 🔴 **Os três nomes sumiram:**

       ```

       grep -rn "CAMPO_ORDEM\|CampoLegal" src/

       grep -rn "CAMPO_LABEL" src/lib/legal/ src/routes/_authenticated/legal/

       ```

       **Cole os dois.** ⚠️ Espero **zero** linhas em ambos. (O `CAMPO_LABEL` de

       `src/lib/tools/patioFiltro.ts` continua existindo e **não** aparece nesta segunda busca.)

    4. **A consulta nova e o tratamento do erro.** Cole o trecho do `Promise.all` e o

       `const gabarito = …`. ⚠️ Vou conferir que **erro vira `null`, não `[]`**.

    5. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 837 testes** (835 mais os

       dois novos), **todos passando**. Se vier outro número, **diga qual.**

    6. `bun run build` exit 0 — cole.

    7. 🔴 **A ficha do IPTU no preview** — `/legal/contratos/9a64bd84-4223-4413-94db-bb6288e90047`.

       **Cole os onze rótulos, na ordem em que aparecem.** Espero, do gabarito:

       Exercício · Total a pagar · Vencimento da 1ª · Cadastro do imóvel · Número da

       notificação · Endereço do imóvel · Contribuinte · Solicitante · Uso do imóvel · Área

       construída · Área do terreno.

       ⚠️ **Se aparecer `TOTAL_A_PAGAR` ou qualquer nome com underscore, o gabarito não chegou

       à tela — pare e diga.**

    8. 🔴 **A ficha da locação** — `/legal/contratos/72e1ec95-e9b4-4526-bdf6-11f694ee8b66`.

       **Cole os oito rótulos, na ordem.** ⚠️ Espero **«Prazo em meses»**, **«Dia do

       vencimento»** e **«Matrícula do imóvel»** — os três que o código escrevia diferente. E o

       placar do **Cadastro** tem de continuar **«4 de 4 conferem»**.

    9. ⚠️ **Se você não conseguir abrir as telas** (sem sessão, o que for), **diga que não

       conseguiu** — não descreva o que acha que apareceria. Nesse caso cole, em vez disso, o

       resultado de `select campo, rotulo, ordem from legal_gabaritos where perfil='iptu'

       order by ordem`.

---

## [2026-09-04T19:13:33Z] USUÁRIO · main:user#00000000003457#usr:M6R37IKV

# O aviso que descreve a comparação errada

1. **Escopo.** **DOIS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/comparacao.ts` | **apaga** `AVISO_LIMITES`; **nova** `avisoDeLimites`, pura; **nova** `listarPT`, pura |
   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | o `

` da linha ~773 passa a imprimir o que a função devolve |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta nova,
   nenhum outro texto de tela, nenhum arquivo do Finance, do Care ou do worker.** Se algo além
   disso parecer necessário, **pare e diga**.

   ⚠️ **Depende do L85** — a função lê `data.gabarito`, que o L85 criou. **Se `fichaDoContrato`
   ainda não devolver `gabarito`, pare e diga.**

---

## 2. Por quê — lido na tela, nas duas fichas

2.1. Abaixo do placar do Cadastro, **nas DUAS fichas**, aparece esta frase fixa:

> *«Esta comparação olha quatro coisas: **o valor mensal, o mês de início, a quantidade de
> meses e os degraus de valor** — carência, escalonamento, desconto temporário. Ela não olha o
> reajuste por índice, nem cadeia de aditivos com vigências que se sobrepõem.»*

`comparacao.ts`, `AVISO_LIMITES`, impressa num lugar só.

2.2. 🔴 **Na ficha do IPTU ela está errada em todas as cláusulas.** Ali a comparação olha
**Exercício, Total a pagar e Vencimento da 1ª** — **nenhuma das quatro que a frase nomeia.** E
carência, escalonamento e aditivo não existem em IPTU.

2.3. ⭐⭐ **E isto é pior que as catorze frases do L68.** Aquelas **descreviam estado** — «Lendo
o documento», «Arquivado no M4 Legal» — e neutralizar bastava. **Esta descreve o que a
comparação FAZ.** Logo acima dela, na mesma tela, está escrito **«1 de 3 divergem»** e o cartão
do vencimento diz **dia 20 × dia 22**. **Quem lê a frase conclui que a divergência que está
vendo nem está coberta pela comparação.** É texto que desmente a própria tela.

2.4. ⭐ **O conserto é a convenção do projeto, e agora ela é barata:** o L85 trouxe o gabarito
com os rótulos para dentro da ficha, e o L83 criou `CAMPOS_COMPARADOS`. **A frase sai do
cruzamento dos dois** — o que esta comparação de fato olha, nesta categoria. **Dado, não
`if (perfil)`.**

---

## 3. `comparacao.ts`

3.1. 🔴 **Apague `AVISO_LIMITES`.** ⚠️ **`avisoFaixas`, logo abaixo dele, NÃO é tocado.**

3.2. **Duas funções novas, no lugar dele:**

```ts
/**
 * «A, B e C» — a enumeração como se escreve em português. Existe separada para
 * ter teste próprio: é ela que erra silenciosamente com um item só.
 */
export function listarPT(itens: readonly string[]): string {
  if (itens.length === 0) return "";
  if (itens.length === 1) return itens[0]!;
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * O que esta comparação olha, NA CATEGORIA DESTA CADEIA.
 *
 * 🔴 Antes era uma frase fixa que descrevia a comparação da locação — «o valor
 * mensal, o mês de início, a quantidade de meses e os degraus» — e era impressa
 * também na ficha do IPTU, onde NENHUMA das quatro é comparada. Pior que texto
 * genérico: texto que descreve errado o que a tela está mostrando. Com o placar
 * dizendo «1 de 3 divergem» logo acima, quem lia concluía que a divergência à
 * vista não estava coberta.
 *
 * ⭐ Agora sai do cruzamento de duas coisas que já existem: o gabarito da
 * categoria (rótulo e ordem, do banco) e `CAMPOS_COMPARADOS` (o que
 * `compararCampo` sabe confrontar). Categoria nova entra sem tocar aqui.
 *
 * ⚠️ Sem gabarito a função NÃO chuta uma lista: diz que não sabe. Uma frase
 * vaga é ruim; uma frase errada sobre o que a tela está afirmando é pior.
 */
export function avisoDeLimites(entrada: {
  /** O gabarito da categoria. `null` = não consegui ler. */
  gabarito: ReadonlyArray<{ campo: string; rotulo: string }> | null;
  /** A cadeia tem degraus de valor — lidos do documento ou lançados no cadastro. */
  temDegraus: boolean;
  /** Quantos documentos a cadeia tem. */
  documentos: number;
}): string {
  if (!entrada.gabarito) {
    return "Não consegui ler o gabarito desta categoria, então não sei dizer o que esta comparação olha.";
  }
  const olhados = entrada.gabarito.filter((g) => CAMPOS_COMPARADOS.has(g.campo));
  const fora = entrada.gabarito.length - olhados.length;
  const degraus = entrada.temDegraus ? " — e os degraus de valor" : "";

  const partes: string[] = [
    olhados.length === 0
      ? `Esta comparação não olha nenhum campo desta categoria${degraus || ""}.`
      : `Esta comparação olha ${listarPT(olhados.map((g) => g.rotulo))}${degraus}.`,
  ];
  if (fora > 0) {
    partes.push(
      fora === 1
        ? "Não olha o outro campo lido, que o cadastro do Finance não guarda."
        : `Não olha os outros ${fora} campos lidos, que o cadastro do Finance não guarda.`,
    );
  }
  // ⭐ Vocabulário neutro de propósito: «aditivo» é palavra de locação, e a
  // sobreposição existe em IPTU também — uma NL 02 cancela e substitui a NL 01
  // do mesmo exercício. Só aparece quando a cadeia tem mais de um documento,
  // porque com um só não há o que se sobrepor.
  if (entrada.documentos > 1) {
    partes.push("E não olha documentos com vigências que se sobrepõem.");
  }
  return partes.join(" ");
}
```

3.3. **O que sai na tela, medido pelos dados de hoje:**

| cadeia | frase |
|---|---|
| **Locação ACADEMIA** (3 olhados, 5 fora, com degraus, 2 documentos) | «Esta comparação olha Aluguel mensal, Início da vigência e Prazo em meses — e os degraus de valor. Não olha os outros 5 campos lidos, que o cadastro do Finance não guarda. E não olha documentos com vigências que se sobrepõem.» |
| **IPTU da RDP** (3 olhados, 8 fora, sem degraus, 1 documento) | «Esta comparação olha Exercício, Total a pagar e Vencimento da 1ª. Não olha os outros 8 campos lidos, que o cadastro do Finance não guarda.» |

3.4. 🔴 **`CAMPOS_COMPARADOS` e `SEM_CONTRAPARTE` não mudam.** Nem as comparações, nem o
`return` do fim, nem `resumoComparacao`, nem `placarCadastro`, nem `avisoFaixas`.

---

## 4. A tela — o `

` da linha ~773

```diff
       


-        {AVISO_LIMITES}
+        {avisoDeLimites({
+          gabarito: data.gabarito,
+          // Degraus dos DOIS lados: o contrato pode escalonar sem o cadastro
+          // saber, e o cadastro pode ter `meta.steps` sem o contrato ter sido
+          // lido ainda. A comparação roda se qualquer um dos dois tiver.
+          temDegraus: degraus.length > 0 || (cadastro?.faixas ?? 0) > 0,
+          documentos: data.contrato.documentos,
+        })}
       


```

4.1. ⚠️ **Troque `AVISO_LIMITES` por `avisoDeLimites` no import** de `@/lib/legal/comparacao`
que já existe. **Não crie import novo.**

4.2. ⚠️ **`degraus` e `cadastro` já existem no escopo** — `const degraus = data.faixas …` por
volta da linha 493 e o `cadastro` logo acima. **Não redeclare nenhum dos dois.**

4.3. 🔴 **Nenhuma outra linha desta tela muda.**

---

## 5. Os testes

```ts
const GAB_LOCACAO = [
  { campo: "aluguel_mensal", rotulo: "Aluguel mensal" },
  { campo: "inicio_vigencia", rotulo: "Início da vigência" },
  { campo: "prazo_meses", rotulo: "Prazo em meses" },
  { campo: "indice_reajuste", rotulo: "Índice de reajuste" },
  { campo: "dia_vencimento", rotulo: "Dia do vencimento" },
  { campo: "locador", rotulo: "Locador" },
  { campo: "imovel_endereco", rotulo: "Endereço do imóvel" },
  { campo: "imovel_matricula", rotulo: "Matrícula do imóvel" },
];
const GAB_IPTU = [
  { campo: "exercicio", rotulo: "Exercício" },
  { campo: "total_a_pagar", rotulo: "Total a pagar" },
  { campo: "vencimento_primeira", rotulo: "Vencimento da 1ª" },
  { campo: "cadastro_imovel", rotulo: "Cadastro do imóvel" },
  { campo: "notificacao_numero", rotulo: "Número da notificação" },
  { campo: "endereco_imovel", rotulo: "Endereço do imóvel" },
  { campo: "contribuinte", rotulo: "Contribuinte" },
  { campo: "solicitante", rotulo: "Solicitante" },
  { campo: "uso", rotulo: "Uso do imóvel" },
  { campo: "area_construida", rotulo: "Área construída" },
  { campo: "area_terreno", rotulo: "Área do terreno" },
];

describe("listarPT", () => {
  it("um, dois e três itens", () => {
    expect(listarPT([])).toBe("");
    expect(listarPT(["A"])).toBe("A");
    expect(listarPT(["A", "B"])).toBe("A e B");
    expect(listarPT(["A", "B", "C"])).toBe("A, B e C");
  });
});

describe("avisoDeLimites", () => {
  it("na locação nomeia os três e conta os cinco de fora", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2 });
    expect(s).toContain("Aluguel mensal, Início da vigência e Prazo em meses");
    expect(s).toContain("e os degraus de valor");
    expect(s).toContain("os outros 5 campos lidos");
    expect(s).toContain("vigências que se sobrepõem");
  });

  // 🔴 O defeito de 04/09: a frase da locação impressa na ficha do IPTU.
  it("no IPTU não fala de aluguel, carência nem aditivo", () => {
    const s = avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1 });
    expect(s).toContain("Exercício, Total a pagar e Vencimento da 1ª");
    expect(s).toContain("os outros 8 campos lidos");
    expect(s).not.toMatch(/aluguel|carência|escalonamento|aditivo|mês de início|degraus/i);
  });

  it("cadeia de um documento não fala de sobreposição", () => {
    expect(avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1 }))
      .not.toContain("se sobrepõem");
  });

  it("um campo de fora vai no singular", () => {
    const gab = [
      { campo: "exercicio", rotulo: "Exercício" },
      { campo: "uso", rotulo: "Uso do imóvel" },
    ];
    expect(avisoDeLimites({ gabarito: gab, temDegraus: false, documentos: 1 }))
      .toContain("o outro campo lido");
  });

  it("categoria sem nenhum campo comparado não inventa lista", () => {
    const gab = [{ campo: "uso", rotulo: "Uso do imóvel" }];
    const s = avisoDeLimites({ gabarito: gab, temDegraus: false, documentos: 1 });
    expect(s).toContain("não olha nenhum campo desta categoria");
  });

  // ⭐ «Não sei» tem de sair como «não sei», nunca como uma lista chutada.
  it("sem gabarito, diz que não sabe", () => {
    const s = avisoDeLimites({ gabarito: null, temDegraus: true, documentos: 3 });
    expect(s).toMatch(/não sei dizer/i);
    expect(s).not.toMatch(/olha [A-ZÁ]/);
  });
});
```

5.1. ⚠️ **Acrescente `avisoDeLimites` e `listarPT` ao import de `"../comparacao"`** que já
existe no arquivo de teste.

---

## O que não pode mudar

6. 🔴 **`CAMPOS_COMPARADOS`, `SEM_CONTRAPARTE` e as seis comparações ficam letra por letra.**
7. 🔴 **Nenhuma consulta nova.** Tudo o que a função precisa já está na tela desde o L85.
8. **`avisoFaixas`, `placarCadastro`, `resumoComparacao` e `avisoFaixasNaoAncoradas` ficam.**
9. **Nenhum teste existente é alterado.** ⚠️ Se algum quebrar, **pare e diga qual.**
10. ⏳ **NÃO conserte o `c.campo === "aluguel_mensal"` da linha ~883** — é outro nome de campo
    cravado na tela, e é dívida conhecida para outro prompt.

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **três**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. **As duas funções novas, inteiras.** Cole.

    3. 🔴 **`AVISO_LIMITES` não existe mais:**
       ```
       grep -rn "AVISO_LIMITES" src/
       ```
       **Espero ZERO linhas. Cole o resultado** (mesmo vazio).

    4. **O `

` da tela, inteiro, como ficou.** Cole.

    5. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 843 testes** (837 mais os
       seis novos), **todos passando**. Se vier outro número, **diga qual.**

    6. `bun run build` exit 0 — cole.

    7. 🔴 **A frase que sai em cada uma das duas fichas.** Rode isto e cole a saída:
       ```ts
       // um script curto, com os gabaritos reais do banco
       avisoDeLimites({ gabarito: , temDegraus: true,  documentos: 2 })
       avisoDeLimites({ gabarito: ,    temDegraus: false, documentos: 1 })
       ```
       ⚠️ **Na frase do IPTU não pode aparecer «aluguel», «carência», «escalonamento»,
       «aditivo» nem «degraus».** Se aparecer, **pare e diga.**

    8. ⚠️ **Se você conseguir abrir as telas do preview**, cole a frase como aparece nas duas.
       **Se não conseguir, diga que não conseguiu** — não descreva tela que você não viu.

---

## [2026-09-04T19:28:17Z] USUÁRIO · main:user#00000000003462#usr:UHUR4F64

# A porta só sabia começar cadeia — agora sabe continuar

1. **Escopo.** **TRÊS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/upload.ts` | **nova** `caminhoDaCadeia`, pura |
   | `src/components/legal/ImportarContratoPanel.tsx` | `DestinoDaCadeia` ganha `contratoId?`; o `useEffect` e o `buscarOuCriarContrato` ganham o terceiro caminho |
   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | botão **Adicionar documento** e o diálogo |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta nova em
   `contratos.functions.ts`, nenhum arquivo do Finance, do Care ou do worker.** Se algo além
   disso parecer necessário, **pare e diga**.

---

## 2. Por quê — o buraco que a própria porta abriu

2.1. **Medido no banco, agora.** A única cadeia sem cadastro do sistema:

```
cadeia  unidade  perfil  extra_id  documentos
IPTU    ari      iptu    NULL      1 · notificacao · "Av Rio das Pedras - 1793 IPTU (notificação).pdf"
```

2.2. 🔴 **Essa cadeia nunca poderá receber o boleto nem o comprovante.** A ficha da categoria
IPTU aceita quatro papéis — `notificacao`, `boleto`, `comprovante`, `anexo` — e **só o primeiro
consegue entrar**. Motivo, no código:

```ts
  async function buscarOuCriarContrato(): Promise<{ id: string; criadoAgora: boolean }> {
    // Cadeia avulsa nunca reaproveita: não há `extra_id` por onde procurar.
    if (!semCadastro) { … }
    const { data: contrato, error } = await supabase.from("legal_contratos").insert({ … })
```

**Sem `extra_id` o painel sempre INSERE.** Apertar «Adicionar IPTU» de novo em `ari` cria uma
**segunda cadeia**, não acrescenta à primeira. E `avisoDeDuplicata` não avisa, porque o IPTU tem
`esperaUmaPorUnidade: false` — o que está certo entre exercícios diferentes e é justamente o que
não ajuda aqui.

2.3. ⭐ **A porta que o L81 abriu sabe COMEÇAR uma cadeia e não sabe CONTINUAR.** Pelo lado do
Finance dá para continuar — o painel acha a cadeia viva pelo `extra_id`. Pelo lado do Legal,
não. **Falta o outro lado da mesma porta.**

2.4. ⭐ **E o lugar de continuar é a tela da própria cadeia**, onde o `contratoId` já está na
URL: não há o que perguntar sobre unidade, categoria, posição, tipo ou título — **a cadeia já
respondeu tudo isso.**

2.5. ✅ **Conferido antes de propor: o rollback já é seguro.** Os dois `delete` de
`legal_contratos` no `enviar()` são guardados por `contratoCriadoAgora`:

```ts
        if (contratoCriadoAgora && contratoId) {
          const del = await supabase.from("legal_contratos").delete().eq("id", contratoId);
```

**Cadeia recebida pronta tem `criadoAgora: false` e nunca é apagada.** 🔴 **Essa guarda é o que
torna este prompt seguro — não encoste nela.**

---

## 3. `src/lib/legal/upload.ts` — a regra sai do componente

```ts
/** Como o painel encontra a cadeia onde vai gravar. */
export type CaminhoDaCadeia = "dada" | "por-cadastro" | "nova";

/**
 * Os três caminhos, em ordem de precedência:
 *
 *  · `dada` — quem chamou já sabe qual é a cadeia (a tela da ficha sabe: o id
 *    está na URL). Não procura e NÃO CRIA.
 *  · `por-cadastro` — há `extra_id`: procura a cadeia viva daquele cadastro e
 *    cria se não houver. É o caminho do M4 Finance desde sempre.
 *  · `nova` — sem cadeia dada e sem cadastro: só resta criar. É a porta do M4
 *    Legal, aberta no L81.
 *
 * 🔴 Existe como função pura porque a precedência é a regra inteira, e ela
 * estava implícita num `if` dentro de 640 linhas de componente. Sem o primeiro
 * caminho, a cadeia avulsa criada pela porta nunca podia receber um segundo
 * documento: o painel sempre inseria outra cadeia.
 */
export function caminhoDaCadeia(destino: {
  contratoId?: string | null;
  extraId: string | null;
}): CaminhoDaCadeia {
  if (destino.contratoId) return "dada";
  if (destino.extraId) return "por-cadastro";
  return "nova";
}
```

🔴 **Nada mais de `upload.ts` muda.**

---

## 4. `ImportarContratoPanel.tsx`

### 4.1. O campo novo em `DestinoDaCadeia`

```ts
  /**
   * A cadeia onde gravar, quando quem chamou já sabe qual é — a tela da ficha
   * sabe, porque o id está na URL. Com ele o painel NÃO procura e NÃO cria:
   * acrescenta documento à cadeia que recebeu.
   *
   * 🔴 É o que faltava para uma cadeia avulsa poder receber um segundo
   * documento. Sem `extra_id` o painel sempre inseria outra cadeia.
   */
  contratoId?: string | null;
```

### 4.2. Uma constante nomeada, junto do `semCadastro`

```ts
  /** Qual dos três caminhos este painel vai usar para achar a cadeia. */
  const caminho = caminhoDaCadeia(destino);
```

⚠️ **Acrescente `caminhoDaCadeia` ao import de `@/lib/legal/upload`** que já existe.
🔴 **`semCadastro` continua existindo e não muda** — ele responde outra pergunta (se há
cadastro para resumir no cabeçalho e para o campo Título).

### 4.3. O `useEffect` ganha o primeiro caminho, **antes** do `if (semCadastro)`

```ts
    (async () => {
      // A cadeia veio pronta: não há o que procurar. Carrega os documentos dela
      // para o hash de duplicata e para o papel padrão, e `vivo: true` faz o
      // painel parar de perguntar classificação — a cadeia já foi classificada
      // quando nasceu.
      // ⚠️ `estado: null` de propósito: o crachá de estado é indexado por
      // `extra_id`, e uma cadeia avulsa não tem nenhum.
      if (caminho === "dada") {
        const docsRes = await supabase
          .from("legal_documentos")
          .select("papel, sha256, principal")
          .eq("contrato_id", destino.contratoId!);
        if (docsRes.error) throw new Error(docsRes.error.message);
        const docs = (docsRes.data ?? []) as Array<{ papel: string; sha256: string | null; principal: boolean }>;
        return { vivo: true, principal: docs.some((d) => d.principal), docs, estado: null };
      }
      // Sem cadastro não há cadeia viva a encontrar nem crachá de estado: os
      // dois são indexados por `extra_id`. Toda cadeia avulsa nasce nova.
      if (semCadastro) { … }          // IGUAL, letra por letra
      …
```

⚠️ **Acrescente `destino.contratoId` e `caminho` ao array de dependências**, junto de
`destino.extraId`, `destino.unitId` e `semCadastro`.

### 4.4. `buscarOuCriarContrato` — o terceiro caminho é o primeiro a ser testado

```diff
   async function buscarOuCriarContrato(): Promise<{ id: string; criadoAgora: boolean }> {
+    // 🔴 `criadoAgora: false` é o que impede o rollback de apagar uma cadeia
+    // que já existia. Os dois `delete` do `enviar()` só rodam quando este
+    // valor é `true`.
+    if (caminho === "dada") return { id: destino.contratoId!, criadoAgora: false };
+
     // Cadeia avulsa nunca reaproveita: não há `extra_id` por onde procurar.
     if (!semCadastro) {
```

🔴 **Nada mais desta função muda** — o `insert`, o `mensagemSePosicaoDuplicada`, o
`ehViolacaoUnica` e a segunda busca ficam palavra por palavra.

### 4.5. 🔴 O que NÃO precisa de mudança nenhuma, e é bom saber por quê

- **`perguntaClassificacao`** já é `!!ficha && !temContratoVivo && !conferindoCadeia`. Com
  `vivo: true` ela fica **falsa**, e com isso **somem sozinhos** o Título, a Posição, o Tipo e
  a Descrição — junto com `faltaTitulo`, `faltaPosicao`, `faltaTipo` e `faltaDescricao`.
  ⭐ **Não acrescente nenhum `if` novo na renderização.**
- **`papelPadrao(n, temContratoVivo, fichaPapeis)`** já passa a sugerir o papel acompanhante.
- **`textoAreaSoltar(temContratoVivo)`** já muda o texto da área de soltar.
- **`shasDaCadeia`** já é preenchido com os hashes que a função devolve — agora os da cadeia
  dada, e a duplicata continua sendo pega.
- **O cabeçalho** mostra `destino.titulo`, porque `semCadastro` é irrelevante ali… ⚠️ **NÃO.**
  Leia com atenção: hoje a linha é
  `{semCadastro ? (titulo.trim() || "Cadeia nova") : destino.titulo}`. Numa cadeia avulsa dada,
  `semCadastro` é **true** e o campo `titulo` está **vazio** — sairia **«Cadeia nova»** numa
  cadeia que não é nova. **Troque por:**

```diff
-        

{semCadastro ? (titulo.trim() || "Cadeia nova") : destino.titulo}


+        {/* «Cadeia nova» só faz sentido enquanto ela ainda não existe. Numa
+            cadeia dada o nome vem pronto de quem chamou. */}
+        


+          {caminho === "nova" ? (titulo.trim() || "Cadeia nova") : destino.titulo}
+        


```

---

## 5. `contratos_.$contratoId.tsx` — o botão e o diálogo

5.1. **A linha do «voltar» vira uma linha com duas pontas:**

```diff
-      
-         Contratos
-      
+      


+        
+           Contratos
+        
+         setAdicionando(true)}
+          className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-white"
+          style={{ background: LEGAL_AZUL }}
+        >
+          Adicionar documento
+        
+      


```

⚠️ **«Adicionar documento», neutro de propósito** — aqui cabe qualquer papel da categoria
(aditivo, anexo, boleto, comprovante), não só o principal. **Não use o substantivo da
categoria neste botão.**

5.2. **O estado e o diálogo:**

```tsx
  const [adicionando, setAdicionando] = useState(false);
```

```tsx
       { if (!v) setAdicionando(false); }}>
        
          
            Adicionar documento — {data.contrato.identificador}
          
          
            Envie mais um documento para esta cadeia.
          
           setAdicionando(false)}
            onEnviado={() => { setAdicionando(false); atualizar(); }}
          />
        
      
```

⚠️ **A moldura do `DialogContent` é a mesma do L82** — `max-h-[85vh] overflow-y-auto` e o
`[&>button.absolute]:hidden`, senão o painel não rola e aparecem dois X.

5.3. ⚠️ **Imports:** `Dialog, DialogContent, DialogDescription, DialogTitle` de
`@/components/ui/dialog`; `ImportarContratoPanel`; `ehPerfil` de `@/lib/legal/upload`.
**Acrescente aos imports que já existem quando houver; não duplique nenhum.**

5.4. ⚠️ **`unidade` e `atualizar` já existem no escopo desta tela.** **Não redeclare.** Se o
nome de algum deles for outro, **use o que existe e diga qual foi.**

5.5. 🔴 **Nenhuma outra linha desta tela muda.** Nem o cabeçalho com Andamento/Cadastro, nem o
`avisoDeLimites`, nem os cartões, nem o botão de lote.

---

## 6. Os testes

```ts
describe("caminhoDaCadeia", () => {
  it("cadeia dada ganha de tudo", () => {
    expect(caminhoDaCadeia({ contratoId: "c1", extraId: "e1" })).toBe("dada");
    expect(caminhoDaCadeia({ contratoId: "c1", extraId: null })).toBe("dada");
  });
  it("sem cadeia dada, o cadastro manda", () => {
    expect(caminhoDaCadeia({ extraId: "e1" })).toBe("por-cadastro");
    expect(caminhoDaCadeia({ contratoId: null, extraId: "e1" })).toBe("por-cadastro");
  });
  // 🔴 O caso da porta do L81: sem os dois, só resta criar.
  it("sem cadeia e sem cadastro, cria", () => {
    expect(caminhoDaCadeia({ extraId: null })).toBe("nova");
    expect(caminhoDaCadeia({ contratoId: null, extraId: null })).toBe("nova");
  });
});
```

⚠️ **Acrescente `caminhoDaCadeia` ao import de `"../upload"`** que já existe no arquivo.

---

## O que não pode mudar

7. 🔴 **A guarda `contratoCriadoAgora` nos dois `delete` do `enviar()`.** É ela que impede o
   rollback de apagar uma cadeia que já existia. **Se você mexer nela, o defeito é apagar dado
   do Gustavo.**
8. 🔴 **Nenhum `if` novo na renderização do painel.** `perguntaClassificacao` já resolve.
9. 🔴 **Nada em `contratos.functions.ts`.** Nenhuma consulta nova do lado do servidor.
10. **As duas telas do Finance não mudam** — elas não passam `contratoId`, e o campo é opcional.
11. **A porta do nível 3** (`Adicionar {substantivo}` em `/legal/contratos`) **não muda** — ela
    continua criando cadeia nova, que é o trabalho dela.
12. **Nenhum teste existente é alterado.** ⚠️ Se algum quebrar, **pare e diga qual.**

---

## Aceite

13. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **quatro**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. **`caminhoDaCadeia`, inteira.** Cole.

    3. **O `buscarOuCriarContrato` inteiro, como ficou.** Cole. ⚠️ Vou conferir que a linha
       nova é a **primeira** da função e que nada mais mudou.

    4. 🔴 **A guarda do rollback continua lá:**
       ```
       grep -n "contratoCriadoAgora" src/components/legal/ImportarContratoPanel.tsx
       ```
       **Cole.** Espero **quatro** linhas: a declaração, a atribuição e os **dois** `if`.

    5. **O bloco do `useEffect` com o caminho «dada», inteiro.** Cole.

    6. **A linha do título no cabeçalho do painel.** Cole. ⚠️ Espero
       `caminho === "nova"`, **não** `semCadastro`.

    7. **O botão e o diálogo, inteiros.** Cole os dois.

    8. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 847 testes** (844 mais os três
       novos), **todos passando**. 🔴 **Se o total não bater exatamente, NÃO explique a
       diferença: rode `grep -rc "  it(" src/**/*.test.ts` e me diga a contagem.** Um número de
       aceite que não fecha é um número para medir, nunca para arredondar.

    9. `bun run build` exit 0 — cole.

    10. **O caminho novo, descrito em três linhas:** abrir
        `/legal/contratos/4538519e-a0db-4ab2-8e42-e6ef07a743c4` — a cadeia de IPTU da Aricanduva,
        sem cadastro, com 1 documento — e apertar **Adicionar documento**.
        ⚠️ **Espero: o painel abre SEM os campos Título, Posição e Tipo**, com o cabeçalho
        dizendo «IPTU», e o seletor de papel oferecendo Notificação, Boleto, Comprovante e
        Anexo. **Se aparecer «Cadeia nova» ou algum campo de classificação, é defeito deste
        prompt — pare e diga.**
        ⚠️ **Se você não conseguir abrir a tela, diga que não conseguiu** — não descreva tela
        que não viu.

---

## [2026-09-04T23:40:31Z] USUÁRIO · main:user#00000000003467#usr:BKJZQWHS

eu queria colocar o projeto no meu proprio supabase, tem como?

---

## [2026-09-04T23:54:17Z] USUÁRIO · main:user#00000000003473#usr:RM7IMOP7

# A pergunta que falta antes de reenviar para leitura

1. **Escopo.** **DOIS arquivos de aplicação e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/contagem.ts` | **novas** `conferidosDaCadeia` e `avisoDeReleitura`, puras |
   | `src/routes/_authenticated/legal/contratos.tsx` | `DocumentosDaCadeia` recebe `conferidos`; o `reler` pergunta antes |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta nova,
   nenhum componente novo, nenhum arquivo do Finance, do Care ou do worker.** Se algo além disso
   parecer necessário, **pare e diga**.

---

## 2. Por quê — um risco que este projeto criou em 04/09

2.1. **Até o L79, reenviar um documento refazia só o OCR.** A ficha ficava intacta, porque uma
cadeia extraía **uma vez na vida**.

2.2. 🔴 **O L79 mudou isso de propósito:** `legal_worker_concluir` devolve a cadeia para a fila da
**extração** quando o OCR termina. Foi o conserto certo — sem ele, melhorar o leitor não alcançava
nada já lido. **Mas ele pôs conferência em jogo num botão que antes era inofensivo.**

2.3. ⭐ **O que segura é o bloco `igual` de 31/08**, em `legal_worker_campo`: ele preserva
`conferido_em`, `conferido_por` e `valor_confirmado` quando a releitura devolve **exatamente** os
mesmos sete campos. **Campo que voltar diferente perde a conferência** — e isso está certo, porque
valor diferente é conferência velha.

2.4. 🔴 **O que falta é avisar.** Hoje o botão «Reenviar para leitura» dispara direto. **Medido no
banco:** o ESTACIONAMENTO tem **6** campos conferidos e a ACADEMIA tem **1**. Quem clicar não sabe
que está apostando isso.

2.5. ⭐ **O botão de apagar, na MESMA lista, já pergunta:**

```ts
  async function apagar(id: string, nome: string) {
    if (!confirm(`Remover «${nome}» desta cadeia? O arquivo e o texto lido são apagados.`)) return;
```

**Use a mesma forma** — `confirm` nativo, sem componente novo. O que muda é só o texto, e ele sai
de uma função pura para poder ter teste.

---

## 3. `src/lib/legal/contagem.ts`

```ts
/** O que a contagem de conferências precisa saber de uma linha da árvore. */
export interface ConferenciasDaLinha {
  /** Quantos itens dá para conferir. `null` = não consegui saber. */
  conferiveis: number | null;
  /** Quantos ainda faltam. `null` = não consegui saber. */
  pendencias: number | null;
}

/**
 * Quantos itens desta cadeia alguém JÁ atestou.
 *
 * Sai da diferença entre o que dá para conferir e o que falta — os dois já
 * chegam na linha da árvore, então não há consulta nova.
 *
 * 🔴 `null` em qualquer um dos dois devolve `null`, nunca zero. Zero diria
 * «não há nada em jogo», e essa é justamente a afirmação perigosa aqui:
 * quem lê decide clicar com base nela.
 */
export function conferidosDaCadeia(l: ConferenciasDaLinha): number | null {
  if (l.conferiveis === null || l.pendencias === null) return null;
  return Math.max(0, l.conferiveis - l.pendencias);
}

/**
 * O que perguntar antes de reenviar um documento para leitura — ou `null`
 * quando não há conferência em jogo e a pergunta seria só atrito.
 *
 * 🔴 Existe por causa do L79. Até 04/09, reler refazia só o OCR e a ficha
 * ficava intacta. Desde o L79, terminar o OCR devolve a cadeia para a fila da
 * EXTRAÇÃO — e o bloco `igual` de `legal_worker_campo` só preserva a
 * conferência quando o campo volta EXATAMENTE igual. **O botão passou a
 * apostar trabalho de gente, e não avisava.**
 *
 * ⚠️ Com `null` a pergunta aparece do mesmo jeito, dizendo que não sabe.
 * Calar porque não se sabe é o mesmo defeito de afirmar que não há.
 */
export function avisoDeReleitura(conferidos: number | null): string | null {
  if (conferidos === null) {
    return "Não consegui saber quantos itens desta cadeia já foram conferidos. "
      + "Reenviar refaz a leitura E a ficha: item cujo valor voltar diferente perde a "
      + "conferência. Continuar?";
  }
  if (conferidos <= 0) return null;
  const n = conferidos === 1 ? "1 item conferido" : `${conferidos} itens conferidos`;
  return `Esta cadeia tem ${n}. Reenviar refaz a leitura E a ficha: item cujo valor voltar `
    + "diferente PERDE a conferência, e quem atestou terá de atestar de novo. Item que voltar "
    + "igual mantém. Continuar?";
}
```

3.1. ⚠️ **«item», e não «campo»** — o que se perde inclui as **faixas** de escalonamento, que
também têm `conferido_em`. `conferiveis` e `pendencias` já contam as duas coisas juntas.

3.2. 🔴 **`contarConferiveis` e `somaValoresMensais` não mudam.**

---

## 4. `contratos.tsx`

4.1. **A assinatura do componente:**

```diff
-function DocumentosDaCadeia({ contratoId }: { contratoId: string }) {
+function DocumentosDaCadeia({
+  contratoId,
+  /** Quantos itens da cadeia já foram atestados. `null` = não consegui saber. */
+  conferidos,
+}: { contratoId: string; conferidos: number | null }) {
```

4.2. **O `reler` pergunta antes:**

```diff
   async function reler(id: string) {
+    // Mesma forma do `apagar` logo acima: `confirm` nativo, sem componente
+    // novo. `null` do aviso significa que não há conferência em jogo — e aí
+    // a pergunta seria só atrito.
+    const aviso = avisoDeReleitura(conferidos);
+    if (aviso && !confirm(aviso)) return;
     setReenviando(id);
     try {
```

🔴 **Nada mais de `reler` muda** — o `setReenviando`, o `toast.success`, o `atualizar()` e o
`finally` ficam idênticos.

4.3. **Quem chama passa a contagem** (por volta da linha 779):

```diff
-                  <DocumentosDaCadeia contratoId={r.id} />
+                  <DocumentosDaCadeia contratoId={r.id} conferidos={conferidosDaCadeia(r)} />
```

⚠️ **`r` é a `LinhaContrato` do nível 3 e já tem `conferiveis` e `pendencias`.** Nenhuma consulta
nova.

4.4. ⚠️ **Acrescente `conferidosDaCadeia` e `avisoDeReleitura` ao import de
`@/lib/legal/contagem`** que já existe (o `somaValoresMensais` veio de lá). **Não crie import
novo.**

4.5. 🔴 **Nenhuma outra linha desta tela muda.** Nem o `apagar`, nem o `confirmarDevolucao`, nem o
botão, nem a árvore, nem o diálogo de adicionar.

---

## 5. Os testes

```ts
describe("conferidosDaCadeia", () => {
  it("conferidos é o que dá para conferir menos o que falta", () => {
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: 2 })).toBe(6);
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: 8 })).toBe(0);
  });
  // 🔴 «não sei» não pode virar zero: zero diria «não há nada em jogo».
  it("qualquer null devolve null, nunca zero", () => {
    expect(conferidosDaCadeia({ conferiveis: null, pendencias: 2 })).toBeNull();
    expect(conferidosDaCadeia({ conferiveis: 8, pendencias: null })).toBeNull();
  });
});

describe("avisoDeReleitura", () => {
  it("sem nada conferido não pergunta nada", () => {
    expect(avisoDeReleitura(0)).toBeNull();
  });
  it("com conferências, diz quantas e o que se perde", () => {
    const s = avisoDeReleitura(6)!;
    expect(s).toContain("6 itens conferidos");
    expect(s).toMatch(/PERDE a conferência/);
    expect(s).toMatch(/voltar igual mantém/);
  });
  it("uma só vai no singular", () => {
    expect(avisoDeReleitura(1)).toContain("1 item conferido");
  });
  // ⚠️ Calar porque não se sabe é o mesmo defeito de afirmar que não há.
  it("sem saber, pergunta assim mesmo e diz que não sabe", () => {
    const s = avisoDeReleitura(null)!;
    expect(s).toMatch(/não consegui saber/i);
    expect(s).toMatch(/Continuar\?$/);
  });
});
```

5.1. ⚠️ **Acrescente os dois nomes ao import de `"../contagem"`** que já existe no arquivo de
teste.

---

## O que não pode mudar

6. 🔴 **Nenhuma função de banco.** O `legal_worker_concluir` e o bloco `igual` de
   `legal_worker_campo` ficam como estão — **o aviso não muda o comportamento, só torna a aposta
   visível.**
7. 🔴 **`reenviarParaLeitura` (o server fn) não é tocado.** A pergunta é de tela.
8. **`apagar` continua com o `confirm` dele, palavra por palavra.**
9. **Nenhum componente de diálogo novo.** O `confirm` nativo é o que a lista já usa.
10. **Nenhum teste existente é alterado.** ⚠️ Se algum quebrar, **pare e diga qual.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **três**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. **As duas funções novas, inteiras.** Cole.

    3. **O `reler` inteiro, como ficou.** Cole. ⚠️ Vou conferir que o `confirm` é a **primeira**
       coisa e que o resto está palavra por palavra.

    4. **A linha do `<DocumentosDaCadeia …>`.** Cole.

    5. **As três frases que a função produz.** Rode e cole:
       ```ts
       avisoDeReleitura(6)     // ESTACIONAMENTO
       avisoDeReleitura(1)     // ACADEMIA
       avisoDeReleitura(0)     // deve ser null
       avisoDeReleitura(null)  // deve perguntar assim mesmo
       ```

    6. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 852 testes** (847 mais os cinco
       novos), **todos passando**. 🔴 **Se o total não bater exatamente, NÃO explique a
       diferença: rode `grep -rc "  it(" src/**/*.test.ts` e me diga a contagem.**

    7. `bun run build` exit 0 — cole.

    8. **Em duas frases:** o que acontece ao abrir `/legal/contratos?unidade=rdp&categoria=locacao`,
       expandir a cadeia **ESTACIONAMENTO** e apertar **Reenviar para leitura**.
       ⚠️ **Espero a pergunta dizendo «6 itens conferidos», e o botão NÃO fazer nada se a pessoa
       cancelar.** E na cadeia de **IPTU da Aricanduva**, que tem zero conferido, **nenhuma
       pergunta**.
       ⚠️ **Se você não conseguir abrir a tela, diga que não conseguiu** — não descreva tela que
       não viu.

---

## [2026-09-05T00:21:04Z] USUÁRIO · main:user#00000000003478#usr:ZIAID75A

# «Nada a somar» não é «o total é zero» — e o padding duplo dos diálogos

1. **Escopo.** **DUAS partes independentes. TRÊS arquivos de aplicação e UM de teste. Nenhuma
   migration.**

   | parte | arquivo | o que muda |
   |---|---|---|
   | **1** | `src/routes/_authenticated/finance/cadastros.tsx` | `p-0` em **dois** `DialogContent` |
   | **1** | `src/routes/_authenticated/legal/contratos.tsx` | `p-0` em **um** `DialogContent` |
   | **2** | `src/lib/legal/contagem.ts` | `somaValoresMensais` passa a devolver **três estados**; **nova** `textoDaSoma` |
   | **2** | `src/routes/_authenticated/legal/contratos.tsx` | os níveis 1 e 2 imprimem o que a função devolve |
   | **2** | `src/lib/legal/__tests__/legalPuro.test.ts` | quatro testes reescritos, três acrescentados |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta nova,
   nenhum componente novo, nenhum arquivo do Care ou do worker.** Se algo além disso parecer
   necessário, **pare e diga**.

---

# PARTE 1 — o padding duplo

## 2. Por quê — medido

2.1. `DialogContent`, em `src/components/ui/dialog.tsx`, tem **`p-6`** entre as classes base.
O `ImportarContratoPanel` é `rounded-xl border border-border bg-card **p-4**`. **São 24 px do
diálogo mais 16 px do painel, e uma borda arredondada flutuando dentro de uma caixa.**

2.2. **Dos quatro diálogos que abrem esse painel, só UM tem `p-0`** — o de «Adicionar
documento», na ficha da cadeia. Os outros três ficaram com o padding duplo.

2.3. ⚠️ **O `p-0` entrou sem ser declarado no relatório**, e por isso virou pendência. **Medido,
ele está certo** — quem está fora do padrão são os outros três.

## 3. A correção — três linhas

```diff
 // src/routes/_authenticated/finance/cadastros.tsx, ~306 (o atributo está em linha própria)
         <DialogContent
-          className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden"
+          className="max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden"
         >
```

```diff
 // src/routes/_authenticated/finance/cadastros.tsx, ~1729
-        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden">
+        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden">
```

```diff
 // src/routes/_authenticated/legal/contratos.tsx, ~788
-        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto [&>button.absolute]:hidden">
+        <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto p-0 [&>button.absolute]:hidden">
```

3.1. 🔴 **O de `contratos_.$contratoId.tsx` (~746) já tem `p-0` e NÃO é tocado.**
3.2. 🔴 **Nenhum outro `DialogContent` do projeto é tocado** — só estes três, que abrem o painel
de envio. Se houver outros diálogos na aplicação, **deixe-os como estão**.

---

# PARTE 2 — «nada a somar» não é «o total é zero»

## 4. Por quê — o defeito que eu mesmo plantei

4.1. `somaValoresMensais` devolve **`0`** quando nenhuma linha contribuiu, e a árvore imprime
**«R$ 0,00/mês»**. **A Aricanduva tem exatamente uma cadeia, e ela é avulsa** — sem cadastro do
Finance, portanto sem valor mensal. **A linha dela vai ler `ARI · 1 IPTU · R$ 0,00/mês`.**

4.2. 🔴 **«Nada a somar» virou «o total é zero»**, que é uma afirmação, e é falsa: aquela unidade
não tem valor mensal zero, ela **não tem valor mensal**.

4.3. ⚠️ **É a mesma família do defeito que o próprio `somaValoresMensais` foi criado para
consertar**, um nível acima — e o teste `«só avulsas dá zero, não null»` **congelou o
comportamento errado**. Foi escrito junto com a função.

4.4. ⭐ **Três situações, três valores.** `number | null` só tem dois, e é por isso que uma delas
teve de se disfarçar de outra.

## 5. `src/lib/legal/contagem.ts`

```ts
/**
 * O resultado da soma de valores mensais de um grupo de cadeias.
 *
 * TRÊS situações, e é por isso que não é `number | null`:
 *   · `valor`        — somei, e este é o total;
 *   · `nao_sei`      — uma cadeia COM cadastro não me deixou saber o valor,
 *                      e meia soma é soma errada;
 *   · `nada_a_somar` — nenhuma cadeia do grupo tem cadastro, então não há
 *                      valor mensal em lugar nenhum.
 *
 * 🔴 A terceira existia disfarçada de `0`, e a tela imprimia «R$ 0,00/mês»
 * numa unidade que simplesmente não tem valor mensal. Duas situações num tipo
 * de dois valores obrigam uma a mentir.
 */
export type SomaMensal =
  | { tipo: "valor"; total: number }
  | { tipo: "nao_sei" }
  | { tipo: "nada_a_somar" };

export function somaValoresMensais(linhas: readonly ValorDaCadeia[]): SomaMensal {
  let total = 0;
  let contaram = 0;
  for (const l of linhas) {
    // Cadeia avulsa não tem cadastro, então não tem valor mensal — e «não tem»
    // não é «não sei». Ela não entra na soma e não a envenena.
    if (l.extraId === null) continue;
    if (l.valorMensal === null) return { tipo: "nao_sei" };
    total += l.valorMensal;
    contaram += 1;
  }
  return contaram === 0 ? { tipo: "nada_a_somar" } : { tipo: "valor", total };
}

/**
 * O texto do valor mensal para a legenda da árvore — ou `null` quando não há
 * nada a dizer.
 *
 * ⭐ `null` significa OMITIR o pedaço, não imprimir zero. Calar sobre o que não
 * existe é honesto; imprimir «R$ 0,00/mês» é afirmar.
 */
export function textoDaSoma(s: SomaMensal): string | null {
  if (s.tipo === "nada_a_somar") return null;
  if (s.tipo === "nao_sei") return "valor não sei";
  return `${moeda(s.total)}/mês`;
}
```

5.1. ⚠️ **`moeda` vem de `./comparacao`.** Acrescente o import no topo de `contagem.ts`.
**`comparacao.ts` não importa `contagem.ts`, então não há ciclo** — confira mesmo assim e diga.

5.2. 🔴 **`contarConferiveis`, `conferidosDaCadeia` e `avisoDeReleitura` não mudam.**

## 6. `contratos.tsx` — os dois lugares que imprimem

6.1. **Nível 1** (~587 e ~601). O `detalhe` já é um array com `join(" · ")`; basta **não pôr o
pedaço quando ele é nulo**:

```diff
-                          soma === null ? "valor não sei" : `${moeda(soma)}/mês`,
-                        ].join(" · ")
+                          textoDaSoma(soma),
+                        ].filter((x): x is string => x !== null).join(" · ")
```

6.2. **Nível 2** (~657 e ~666). Hoje é um template string; **vire array**, pela mesma razão:

```diff
                   linhas.length === 0
                     ? `nenhum ${PERFIL_FICHA[p].substantivo.um} guardado`
-                    : `${contagemDaCategoria(p, linhas.length)} · ${soma === null ? "valor não sei" : `${moeda(soma)}/mês`}`
+                    : [contagemDaCategoria(p, linhas.length), textoDaSoma(soma)]
+                        .filter((x): x is string => x !== null)
+                        .join(" · ")
```

6.3. ⚠️ **Acrescente `textoDaSoma` ao import de `@/lib/legal/contagem`** que já existe.
⚠️ **Se `moeda` ficar sem uso neste arquivo, tire do import** — mas **só se ficar mesmo**;
confira antes com `grep -n "moeda(" src/routes/_authenticated/legal/contratos.tsx`.

6.4. 🔴 **Nada mais desta tela muda.** Nem `somaPendencias`, nem `somaConferiveis`, nem o
`FaixaResumo`, nem o texto «nada guardado», nem o `pendencias={…}`.

## 7. Os testes

7.1. **Os QUATRO `it` de `describe("somaValoresMensais")` são reescritos** — eles afirmam o
contrato antigo, que é justamente o que está mudando. **Não é «alterar teste para caber».**

```ts
describe("somaValoresMensais", () => {
  it("soma o que tem cadastro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: 50 }]))
      .toEqual({ tipo: "valor", total: 150 });
  });
  it("cadeia SEM cadastro sai da conta e não apaga o total", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: null, valorMensal: null }]))
      .toEqual({ tipo: "valor", total: 100 });
  });
  it("cadastro com valor desconhecido apaga o total inteiro", () => {
    expect(somaValoresMensais([{ extraId: "a", valorMensal: 100 }, { extraId: "b", valorMensal: null }]))
      .toEqual({ tipo: "nao_sei" });
  });
  // 🔴 O caso da Aricanduva, e o que este prompt conserta: antes isto devolvia
  // `0` e a tela imprimia «R$ 0,00/mês» numa unidade sem valor mensal nenhum.
  it("só avulsas é NADA A SOMAR, não zero", () => {
    expect(somaValoresMensais([{ extraId: null, valorMensal: null }]))
      .toEqual({ tipo: "nada_a_somar" });
  });
});

describe("textoDaSoma", () => {
  it("com valor, imprime o total por mês", () => {
    expect(textoDaSoma({ tipo: "valor", total: 38000 })).toMatch(/38\.000,00\/mês$/);
  });
  it("sem saber, diz que não sabe", () => {
    expect(textoDaSoma({ tipo: "nao_sei" })).toBe("valor não sei");
  });
  // ⭐ `null` = a legenda OMITE o pedaço. Nunca «R$ 0,00».
  it("nada a somar não vira texto nenhum", () => {
    expect(textoDaSoma({ tipo: "nada_a_somar" })).toBeNull();
  });
});
```

---

## O que não pode mudar

8. 🔴 **`somaPendencias` e `somaConferiveis` continuam `number | null`.** Pendência e conferível
   não dependem do cadastro: uma cadeia avulsa tem os dois normalmente, e ali `0` é um zero de
   verdade.
9. 🔴 **O texto «nada guardado» (nível 1) e «nenhum X guardado» (nível 2) ficam** — eles cobrem
   o caso de **zero cadeias**, que é outro.
10. 🔴 **O `DialogContent` da ficha da cadeia (~746) já tem `p-0` e não é tocado.**
11. **Nenhum outro teste é alterado.** ⚠️ Se algum quebrar além dos quatro nomeados, **pare e
    diga qual.**

---

## Aceite

12. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **quatro**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio**.

    2. 🔴 **Os quatro diálogos do painel, iguais:**
       ```
       grep -rn "max-h-\[85vh\]" src/routes/_authenticated/
       ```
       **Cole.** ⚠️ Espero **quatro** linhas, **todas com `p-0`**.

    3. **`SomaMensal`, `somaValoresMensais` e `textoDaSoma`, inteiras.** Cole.

    4. **Os dois `detalhe` da árvore, inteiros.** Cole os dois blocos.

    5. 🔴 **A legenda da Aricanduva, calculada.** Rode e cole:
       ```ts
       textoDaSoma(somaValoresMensais([{ extraId: null, valorMensal: null }]))
       ```
       ⚠️ **Espero `null`** — e, portanto, a linha da unidade lendo **`ARI · 1 IPTU`**, sem
       nenhum pedaço de valor. **Se sair «R$ 0,00/mês», o conserto não pegou.**

    6. `bun run test` — cole o resumo. ⚠️ **Espero 75 arquivos e 856 testes** (853 mais os
       **três** de `textoDaSoma`; os quatro de `somaValoresMensais` foram reescritos, não
       acrescentados), **todos passando**. 🔴 **Se o total não bater exatamente, NÃO explique a
       diferença: rode `grep -rc "  it(" src/**/*.test.ts` e me diga a contagem.**

    7. `bun run build` exit 0 — cole.

    8. ⚠️ **Se você conseguir abrir o preview**, diga o que a linha da unidade **Aricanduva**
       mostra em `/legal/contratos`. **Se não conseguir, diga que não conseguiu** — não descreva
       tela que não viu.

---

## [2026-09-05T00:58:24Z] USUÁRIO · main:user#00000000003483#usr:GH4Q4URL

Hi. We're moving the backend of our project GYM FINANCE (1c2e762b-63f1-4805-8381-182789c1c1cb) from Lovable Cloud to our own Supabase project. We've already used the official Export project data and restored the dump into our Supabase successfully — 82 tables, 111,667 rows, 159 RLS policies, all verified. One thing we can't answer from the docs:

Does "Already have a Supabase project? Connect it here" appear only AFTER Remove Lovable Cloud has been executed, or can a Cloud-backed project be connected to an external Supabase project BEFORE removing Cloud?

Remove Lovable Cloud is irreversible, so if connecting is only possible afterwards there is a window with no backend at all. The app is in daily production use by 16 people across 3 gym locations, and we need to know how long that window lasts in order to schedule the cutover.

---

## [2026-09-05T01:06:02Z] USUÁRIO · main:user#00000000003485#usr:6TRX6AO4

Ative Supabase para este projeto.

---

## [2026-09-05T01:07:06Z] USUÁRIO · main:user#00000000003487#usr:GV2UWUSA

Ative Supabase para este projeto.

---

## [2026-09-05T01:07:24Z] USUÁRIO · main:user#00000000003489#usr:XWQZFR5I

# «1 documentos · 1 páginas» — a concordância que a árvore acerta e a ficha não

1. **Escopo.** **SEIS arquivos de aplicação, UM arquivo novo e UM de teste. Nenhuma migration.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/plural.ts` | **NOVO** — `plural` e `contar`, puras, sem nenhum import |
   | `src/lib/legal/comparacao.ts` | 2 textos de `prazo_meses` |
   | `src/lib/legal/escalonamento.ts` | 1 texto em `frasesDoVeredito` |
   | `src/lib/legal/upload.ts` | 4 textos em `marcaLegal` e `blocoEstadoCadeia` |
   | `src/components/legal/LegalMarcaBotao.tsx` | 2 textos nas etapas do balão |
   | `src/routes/_authenticated/legal/contratos.tsx` | 1 texto em `legendaDoContrato` |
   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | 3 textos |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **acrescenta** 7 testes |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta, nenhum
   componente novo, nenhum arquivo do Finance, do Care ou do worker.** Se algo além disso parecer
   necessário, **pare e diga**.

---

## 2. Por quê — medido na tela, em produção, em 05/09

2.1. **A ficha do contrato imprime o substantivo sempre no plural.** Medido nas três cadeias que
existem hoje:

- `Aricanduva · **1 documentos · 1 páginas**`
- `Rio das Pedras · ACADEMIA · **1 documentos · 1 páginas**`
- `Rio das Pedras · ESTACIONAMENTO · **1 documentos** · 8 páginas`

2.2. ⭐ **E a árvore, a um clique de distância, acerta**: `legendaDoContrato` tem
`r.paginasLidas === 1 ? "página" : "páginas"`, a faixa de resumo tem `"página lida" : "páginas
lidas"`, e a lista de unidades tem `"unidade" : "unidades"`. **Não falta convenção — o repositório
tem cerca de quarenta ternários desses. Falta aplicá-la em doze lugares.**

2.3. 🔴 **A pergunta que vale mais que a linha:** depois de achar uma, não se pergunta «esta ficou
certa?» — pergunta-se **«quantas outras têm a mesma forma?»**. Perguntei, li os seis arquivos
inteiros, e são **doze lugares**. Dois deles estão na MESMA função ou no MESMO bloco de um lugar
que já acerta — é assim que esse defeito se esconde.

2.4. ⚠️ **O que NÃO está quebrado, e não é para mexer:** `rotuloBotaoLote` (`ficha.ts`) e o
`fora === 1` de `avisoDeLimites` (`comparacao.ts`) **já tratam o singular**, com a guarda na linha
imediatamente anterior. **Não toque nos dois.**

---

## 3. `src/lib/legal/plural.ts` — arquivo novo

```ts
// A concordância de número, em um lugar só. Sem NENHUM import: este arquivo é
// folha do grafo de propósito, porque `comparacao.ts` precisa dele e quase todo
// o resto do M4 Legal importa `comparacao.ts` — um import aqui fecharia ciclo.

/**
 * A palavra que concorda com `n`. Em português só o UM é singular: zero é
 * plural («0 documentos»), e é por isso que a regra não é `n > 1`.
 *
 * ⚠️ É exatamente a mesma regra dos ~40 ternários `=== 1 ? … : …` que já
 * existem no repositório. Não é uma convenção nova — é a que já está lá,
 * agora com um nome e um teste.
 */
export function plural(n: number, um: string, muitos: string): string {
  return n === 1 ? um : muitos;
}

/**
 * `1 documento` · `2 documentos` · `0 documentos` — o número junto da palavra.
 *
 * Existe separado de `plural` porque em dois lugares o número está dentro de um
 * `<span className="font-mono">` e a palavra fica fora dele: lá só a palavra
 * pode vir daqui.
 */
export function contar(n: number, um: string, muitos: string): string {
  return `${n} ${plural(n, um, muitos)}`;
}
```

3.1. 🔴 **Nenhum import neste arquivo. Nem `moeda`, nem tipo, nem nada.** É o que o mantém
importável por `comparacao.ts` sem ciclo.

3.2. ⏳ **Os ~40 ternários do Finance e do Care ficam como estão.** É dívida declarada, não
esquecimento: trocá-los é outro prompt, com outro raio de alcance.

---

## 4. Os doze lugares

⚠️ **Em todos, o texto para `n ≠ 1` tem de sair IDÊNTICO ao de hoje.** O que muda é só o caso do
um.

### 4.1 `comparacao.ts` — `compararCampo`, ramo `prazo_meses`

```diff
     const derivado = prazoDoCadastro(cadastro);
     if (derivado == null) return { tipo: "cadastro_sem_fim" };
-    const noCadastro = `${derivado} meses`;
+    const noCadastro = contar(derivado, "mês", "meses");
     return derivado === campo.valorNum
       ? { tipo: "confere", noCadastro, ...marca }
-      : { tipo: "diverge", noCadastro, noContrato: `${campo.valorNum} meses`, ...marca };
+      : { tipo: "diverge", noCadastro, noContrato: contar(campo.valorNum, "mês", "meses"), ...marca };
```

Import novo no topo: `import { contar } from "./plural";`

### 4.2 `escalonamento.ts` — `frasesDoVeredito`, ramo `confere`

```diff
   if (v.tipo === "confere") {
-    return { principal: `no cadastro: ${v.degraus} degraus · confere`, detalhes: [] };
+    return { principal: `no cadastro: ${contar(v.degraus, "degrau", "degraus")} · confere`, detalhes: [] };
   }
```

⭐ **O ramo `diverge` da MESMA função já acerta** (`v.noCadastro.length === 1 ? "degrau" :
"degraus"` e `quantos === 1 ? …`). **Não mexa nele.** É a prova de que o defeito mora em um ramo,
não no arquivo.

Import novo: `import { contar } from "./plural";`

### 4.3 `upload.ts` — quatro textos

```diff
   const n = e.documentos ?? 0;
-  const docs = `${n} ${n === 1 ? "documento" : "documentos"}`;
-  const docsComPaginas = e.paginasTotal != null ? `${docs} · ${e.paginasTotal} páginas` : docs;
+  const docs = contar(n, "documento", "documentos");
+  const docsComPaginas =
+    e.paginasTotal != null ? `${docs} · ${contar(e.paginasTotal, "página", "páginas")}` : docs;
```

```diff
       case "lendo":
         return {
           titulo: "Lendo o documento",
           frase: "As páginas estão sendo lidas agora.",
-          numeros: e.paginasTotal != null ? `${e.paginasLidas} de ${e.paginasTotal} páginas` : docs,
+          numeros: e.paginasTotal != null
+            ? `${e.paginasLidas} de ${contar(e.paginasTotal, "página", "páginas")}`
+            : docs,
```

```diff
 export function blocoEstadoCadeia(…): BlocoEstadoCadeia | null {
   if (!e) return null;
-  const docs = `${documentos} ${documentos === 1 ? "documento" : "documentos"}`;
+  const docs = contar(documentos, "documento", "documentos");
   switch (e.status) {
     case "lido":
     case "conferido":
       return {
         titulo: "Já tem documento lido",
-        detalhe: e.paginasTotal != null ? `${docs}, ${e.paginasTotal} páginas` : docs,
+        detalhe: e.paginasTotal != null
+          ? `${docs}, ${contar(e.paginasTotal, "página", "páginas")}`
+          : docs,
         comLink: true,
       };
     case "lendo":
       return {
         titulo: "Lendo os documentos",
-        detalhe: e.paginasTotal != null ? `${e.paginasLidas} de ${e.paginasTotal} páginas` : docs,
+        detalhe: e.paginasTotal != null
+          ? `${e.paginasLidas} de ${contar(e.paginasTotal, "página", "páginas")}`
+          : docs,
         comLink: false,
       };
```

⚠️ **As duas linhas de `docs` já estavam certas** — passam a usar `contar` só para não deixar duas
convenções na mesma expressão. **O texto que elas produzem não muda em nenhum caso.**

Import novo: `import { contar } from "./plural";`

### 4.4 `LegalMarcaBotao.tsx` — as duas etapas

```diff
-                <Etapa feita titulo="Enviado" detalhe={`${docs} ${docs === 1 ? "documento" : "documentos"}${est.paginasTotal != null ? ` · ${est.paginasTotal} páginas` : ""}`} />
-                <Etapa feita={lido} titulo="Lido" detalhe={lido ? null : `${est.paginasLidas} páginas lidas até agora`} />
+                <Etapa
+                  feita
+                  titulo="Enviado"
+                  detalhe={
+                    contar(docs, "documento", "documentos") +
+                    (est.paginasTotal != null ? ` · ${contar(est.paginasTotal, "página", "páginas")}` : "")
+                  }
+                />
+                <Etapa
+                  feita={lido}
+                  titulo="Lido"
+                  detalhe={lido ? null : `${contar(est.paginasLidas, "página lida", "páginas lidas")} até agora`}
+                />
```

⚠️ **Repare no que estava escondido:** a MESMA linha já tratava «documento/documentos» e **não**
tratava «páginas». Guarda certa e guarda faltando na mesma expressão.

Import novo: `import { contar } from "@/lib/legal/plural";`

### 4.5 `contratos.tsx` — `legendaDoContrato`

```diff
-  if (docs.length > 3) partes.push(`+${docs.length - 3} documentos`);
+  if (docs.length > 3) partes.push(`+${contar(docs.length - 3, "documento", "documentos")}`);
```

Import novo: `import { contar } from "@/lib/legal/plural";`

🔴 **Nenhuma outra linha desta tela muda.** As três guardas que ela já tem (`"página" :
"páginas"`, `"página lida" : "páginas lidas"`, `"unidade" : "unidades"`) **ficam como estão** —
convertê-las é dívida declarada no 3.2.

### 4.6 `contratos_.$contratoId.tsx` — o cabeçalho e o diálogo

**O cabeçalho, que é o defeito visível na tela:**

```diff
-              <span className="font-mono">{data.contrato.documentos}</span> documentos ·{" "}
-              <span className="font-mono">{data.contrato.paginas}</span> páginas
+              <span className="font-mono">{data.contrato.documentos}</span>{" "}
+              {plural(data.contrato.documentos, "documento", "documentos")} ·{" "}
+              <span className="font-mono">{data.contrato.paginas}</span>{" "}
+              {plural(data.contrato.paginas, "página", "páginas")}
```

⭐ Aqui é `plural`, não `contar`: **o número está dentro do `font-mono` e a palavra fica fora.**
O `font-mono` no número e o espaço entre os dois têm de continuar existindo.

**E o texto do diálogo de correção:**

```diff
-              {proposta.meses == null ? "todos os meses da vigência, que é aberta" : `${proposta.meses} meses`}.
+              {proposta.meses == null
+                ? "todos os meses da vigência, que é aberta"
+                : contar(proposta.meses, "mês", "meses")}.
```

Import novo: `import { contar, plural } from "@/lib/legal/plural";`

🔴 **`— a vigência é aberta e eu parei de somar depois de {TETO_MESES_DRE} meses` NÃO muda:**
`TETO_MESES_DRE` é a constante 120 e nunca vale 1.

---

## 5. Os testes — sete `it(`, no `legalPuro.test.ts` que já existe

```ts
describe("plural e contar", () => {
  // Em português só o UM é singular. `n > 1` daria «0 documento».
  it("um é singular; zero e mais de um são plural", () => {
    expect(plural(1, "documento", "documentos")).toBe("documento");
    expect(plural(0, "documento", "documentos")).toBe("documentos");
    expect(plural(2, "documento", "documentos")).toBe("documentos");
  });
  it("contar junta o número à palavra", () => {
    expect(contar(1, "página", "páginas")).toBe("1 página");
    expect(contar(8, "página", "páginas")).toBe("8 páginas");
    expect(contar(0, "página", "páginas")).toBe("0 páginas");
  });
});

describe("concordância nos textos do M4 Legal", () => {
  it("um degrau que confere não diz «1 degraus»", () => {
    const f = frasesDoVeredito({ tipo: "confere", degraus: 1 })!;
    expect(f.principal).toBe("no cadastro: 1 degrau · confere");
  });
  it("um mês de prazo não diz «1 meses»", () => {
    const v = compararCampo(
      { campo: "prazo_meses", valorNum: 1 },
      { monthlyValue: null, startYear: 2026, startMonth: 0, endYear: 2026, endMonth: 0, faixas: 0 },
    );
    expect(v.tipo).toBe("confere");
    expect((v as { noCadastro: string }).noCadastro).toBe("1 mês");
  });
  it("uma página não diz «1 páginas» no bloco de estado", () => {
    const b = blocoEstadoCadeia(
      { contratoId: "c", status: "lido", paginasLidas: 1, paginasTotal: 1, ocrErro: null },
      1,
    )!;
    expect(b.detalhe).toBe("1 documento, 1 página");
  });
  it("uma página não diz «1 páginas» na marca", () => {
    const m = marcaLegal({
      contratoId: "c", status: "lido", paginasLidas: 1, paginasTotal: 1,
      ocrErro: null, documentos: 1,
    });
    expect(m.numeros).toBe("1 documento · 1 página");
  });
  // 🔴 O caso do um é o que muda; o resto tem de sair PALAVRA POR PALAVRA igual.
  it("os textos com mais de um continuam idênticos", () => {
    const m = marcaLegal({
      contratoId: "c", status: "lido", paginasLidas: 8, paginasTotal: 8,
      ocrErro: null, documentos: 2,
    });
    expect(m.numeros).toBe("2 documentos · 8 páginas");
    const f = frasesDoVeredito({ tipo: "confere", degraus: 3 })!;
    expect(f.principal).toBe("no cadastro: 3 degraus · confere");
  });
});
```

5.1. ⚠️ **Acrescente `plural` e `contar` ao arquivo de teste** com um import novo de
`"../plural"`. `frasesDoVeredito`, `compararCampo`, `blocoEstadoCadeia` e `marcaLegal` **já são
importados lá** — não crie import novo para eles.

5.2. ⚠️ **Se algum dos quatro não estiver importado no arquivo de teste, ACRESCENTE ao import que
já existe daquele módulo, e diga no aceite quais você acrescentou.**

---

## O que não pode mudar

6. 🔴 **`rotuloBotaoLote` em `ficha.ts` e o `fora === 1` de `avisoDeLimites` em `comparacao.ts`
   ficam intocados.** Os dois já tratam o singular.
7. 🔴 **Nenhum ternário de plural fora do M4 Legal.** Finance e Care não entram.
8. 🔴 **O ramo `diverge` de `frasesDoVeredito` não muda** — já acerta nas duas palavras.
9. 🔴 **`plural.ts` não importa nada.** Se você precisar importar algo lá, **pare e diga.**
10. **Nenhum teste existente é alterado.** ⚠️ Se algum quebrar, **pare e diga qual, e com que
    string ele quebrou.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **oito** (sete mudados + `plural.ts` novo). ⚠️ **O
       `git diff` de dentro do sandbox volta vazio** — se der vazio, **diga que deu vazio.**

    2. **`plural.ts` inteiro.** Cole. ⚠️ Vou conferir que a primeira linha de código é `export`, e
       que **não há nenhum `import` no arquivo.**

    3. **As doze substituições.** Cole **a linha nova de cada uma**, na ordem do §4.

    4. **O cabeçalho da ficha, o bloco inteiro.** Cole as quatro linhas do §4.6, como ficaram.
       ⚠️ Vou conferir que o `font-mono` continua em volta **do número e só dele.**

    5. **Rode e cole a saída destas seis expressões:**
       ```ts
       marcaLegal({ contratoId:"c", status:"lido", paginasLidas:1, paginasTotal:1, ocrErro:null, documentos:1 }).numeros
       marcaLegal({ contratoId:"c", status:"lido", paginasLidas:8, paginasTotal:8, ocrErro:null, documentos:2 }).numeros
       blocoEstadoCadeia({ contratoId:"c", status:"lido", paginasLidas:1, paginasTotal:1, ocrErro:null }, 1).detalhe
       frasesDoVeredito({ tipo:"confere", degraus:1 }).principal
       frasesDoVeredito({ tipo:"confere", degraus:3 }).principal
       contar(0, "página", "páginas")
       ```
       ⚠️ Espero, nesta ordem: `1 documento · 1 página` · `2 documentos · 8 páginas` ·
       `1 documento, 1 página` · `no cadastro: 1 degrau · confere` ·
       `no cadastro: 3 degraus · confere` · `0 páginas`.

    6. `bun run test` — cole o resumo. **A suíte tinha 856 testes depois do L89, em 75 arquivos.
       Este prompt acrescenta 7 `it(` e nenhum arquivo. Espero 75 arquivos e 863 testes**, todos
       passando.
       🔴 **Se o total não bater, NÃO explique a diferença e NÃO tente adivinhar de onde ela vem.
       Cole os NOMES dos testes novos exatamente como o vitest os imprimiu** — a mesma régua que
       produziu o total. Um número de `grep` não serve para explicar um número de `vitest`: são
       grandezas diferentes, e o repositório tem testes gerados em laço.

    7. `tsc --noEmit` e `bun run build` — cole os dois, exit code incluído.
       ⚠️ **Se o `tsc` reclamar de ciclo de import, pare e diga** — é o risco que o §3.1 tenta
       evitar.

    8. **Em duas frases:** o que aparece no cabeçalho de
       `/legal/contratos/4538519e-a0db-4ab2-8e42-e6ef07a743c4`.
       ⚠️ **Espero «Aricanduva · 1 documento · 1 página».**
       ⚠️ **Se você não conseguir abrir a tela, diga que não conseguiu** — não descreva tela que
       não viu.

---

## [2026-09-05T01:37:43Z] USUÁRIO · main:user#00000000003496#usr:C3MVJJ6V

# A data inteira e o NL — o cadastro do IPTU para de guardar meia informação

1. **Escopo.** **QUATRO arquivos de aplicação e UM de teste. 🔴 NENHUMA MIGRATION.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/finance/meta.ts` | `META_IPTU` ganha **duas** chaves |

   | `src/lib/legal/comparacao.ts` | `CadastroDoExtra` ganha 2 campos · `dataPT` e `numeroDaNotificacao` **novas** · `vencimento_primeira` reescrito · `notificacao_numero` sai de `SEM_CONTRAPARTE` e entra em `CAMPOS_COMPARADOS` com comparação própria |

   | `src/lib/legal/contratos.functions.ts` | os **dois** lugares que leem `meta`, e o tipo da ficha |

   | `src/routes/_authenticated/finance/cadastros.tsx` | o formulário do IPTU ganha **data** e **NL** |

   | `src/lib/legal/__tests__/legalPuro.test.ts` | **9 testes novos** e **3 existentes mudam** |

   🔴 **Medido: `extras.meta` é `jsonb`.** Chave nova em `jsonb` não precisa de DDL. **Não crie

   migration, não mexa em policy, não mexa em função de banco.** Se algo além disso parecer

   necessário, **pare e diga**.

   🔴 **E NÃO PREENCHA DADO NENHUM.** As duas linhas de `extras` com `kind='iptu'` (medidas:

   ambas de `rdp` — ESTACIONAMENTO com `dueDay: 15` e ACADEMIA com `dueDay: 20`) **ficam como

   estão**. Nenhum campo do IPTU está conferido em cadeia nenhuma, e pôr no Finance número que

   ninguém atestou é contra a regra do projeto. **Quem preenche é pessoa, na tela.**

---

## 2. Por quê — medido em 05/09

2.1. **A tela confessa a meia comparação hoje, com estas palavras:**

> VENCIMENTO DA 1ª · no cadastro: **dia 20** · diverge — o cadastro deveria marcar dia 22 ·

> *o cadastro guarda só o dia do vencimento; a Notificação dá a data inteira. A comparação é do dia.*

⭐ **Guardar o dia em vez da data foi a escolha que criou essa confissão.** `meta.dueDay: 20`

assume que toda parcela vence no mesmo dia do mês; a Notificação dá **22/02/2026**.

2.2. 🔴 **E o NL é campo de DINHEIRO, não de identidade.** Dentro de um mesmo exercício, **a

Notificação de número maior cancela e substitui a anterior** — então é o NL que diz **qual valor

vale**. Está no próprio documento da Aricanduva, lido pelo worker:

*«RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25»*. **Sem o NL, o Finance não sabe se o cadastro

está apoiado na Notificação vigente ou numa que foi cancelada.**

2.3. ⚠️ **Hoje `notificacao_numero` está em `SEM_CONTRAPARTE`**, e a ficha imprime «o cadastro do

Finance não guarda esse dado» — **uma afirmação que este prompt torna falsa.** É exatamente o

defeito que o §2.2 do `CLAUDE.md` descreve.

2.4. **O que a cadeia de RDP já lê, medido:** `notificacao_numero = "01"` e

`vencimento_primeira = 2026-02-22`. **Nenhum dos dois conferido.**

---

## 3. `src/lib/finance/meta.ts`

```diff

-export const META_IPTU = ["modo", "ano", "identificacao", "dueDay", "totalValue"] as const;

+export const META_IPTU = ["modo", "ano", "identificacao", "dueDay", "dueDate", "nl", "totalValue"] as const;

```

3.1. 🔴 **`META_AVULSA` NÃO muda.** Ela também tem `dueDay`, e é de outro formulário

(`AddExtraDialog`). **Não encoste nela.**

---

## 4. `src/lib/legal/comparacao.ts`

### 4.1 Duas funções novas, puras

```ts

/** `2026-02-22` → `22/02/2026`. Sem `new Date`: fuso não entra nesta fronteira. */

export function dataPT(iso: string): string {

  const [a, m, d] = iso.slice(0, 10).split("-");

  return `${d}/${m}/${a}`;

}

/**

 * O número da Notificação, normalizado para comparar: «01», «1» e « 1 » são o

 * mesmo número. `null` quando não dá para ler um número — e aí não se compara.

 *

 * ⚠️ Normaliza para COMPARAR; para MOSTRAR, use o texto como está escrito.

 */

export function numeroDaNotificacao(v: string | null | undefined): number | null {

  const m = (v ?? "").trim().match(/^0*(\d+)$/);

  return m ? Number(m[1]) : null;

}

```

⏳ **Dívida declarada:** `dataDoPapel`, em `legal/contratos.tsx`, faz a mesma coisa. **Não a

troque neste prompt** — unificar é outro prompt.

### 4.2 `CadastroDoExtra` ganha dois campos

```diff

   /** `meta.dueDay` — só o DIA do vencimento. O cadastro não guarda a data. */

   dueDay?: number | null;

+  /**

+   * `meta.dueDate` — a data INTEIRA do vencimento da 1ª parcela, `AAAA-MM-DD`.

+   * ⭐ Quando existe, MANDA sobre o `dueDay`. Os cadastros antigos não a têm, e

+   * é por isso que a comparação do dia continua existindo abaixo dela.

+   */

+  dueDate?: string | null;

+  /**

+   * `meta.nl` — o número da Notificação em que este cadastro se apoia, como

+   * está escrito no papel. É de DINHEIRO: dentro do exercício, a de número

+   * maior cancela e substitui a anterior.

+   */

+  nl?: string | null;

```

### 4.3 As duas listas

```diff

 export const SEM_CONTRAPARTE = new Set<string>([

   …

   "cadastro_imovel",

-  "notificacao_numero",

   "endereco_imovel",

```

```diff

 export const CAMPOS_COMPARADOS = new Set<string>([

   "aluguel_mensal", "inicio_vigencia", "prazo_meses",

-  "exercicio", "total_a_pagar", "vencimento_primeira",

+  "exercicio", "total_a_pagar", "vencimento_primeira", "notificacao_numero",

 ]);

```

⚠️ **Acrescente no comentário do `SEM_CONTRAPARTE` que o NL saiu de lá em 05/09 porque é de

dinheiro, não de identidade** — senão quem ler a lista vai achar que foi esquecimento.

### 4.4 `vencimento_primeira` — a data manda, o dia sobrevive

**Substitua o ramo inteiro por:**

```ts

  if (campo.campo === "vencimento_primeira") {

    if (campo.naoEncontrado || !campo.valorData) return { tipo: "sem_valor" };

    const iso = campo.valorData.slice(0, 10);

    // ⭐ A data INTEIRA manda quando o cadastro a tem.

    if (cadastro.dueDate) {

      const noCadastro = dataPT(cadastro.dueDate);

      return cadastro.dueDate.slice(0, 10) === iso

        ? { tipo: "confere", noCadastro, ...marca }

        : { tipo: "diverge", noCadastro, noContrato: dataPT(iso), ...marca };

    }

    // 🔴 E a meia comparação CONTINUA existindo para o cadastro que ainda só

    // tem o dia. Trocá-la por «não sei» seria perder informação verdadeira:

    // dia 20 contra dia 22 é divergência real, e é a que está na tela hoje.

    if (cadastro.dueDay == null) return { tipo: "sem_valor" };

    const dia = diaDaData(iso);

    if (dia == null) return { tipo: "sem_valor" };

    const noCadastro = `dia ${cadastro.dueDay}`;

    const explicacao =

      "este cadastro ainda guarda só o dia do vencimento; a Notificação dá a data inteira. "

      + "A comparação é do dia.";

    return cadastro.dueDay === dia

      ? { tipo: "confere", noCadastro, explicacao, ...marca }

      : { tipo: "diverge", noCadastro, noContrato: `dia ${dia}`, explicacao, ...marca };

  }

```

⚠️ **A palavra «ainda» na explicação é de propósito:** ela deixou de ser um limite do sistema e

passou a ser um estado deste cadastro.

### 4.5 `notificacao_numero` — a comparação nova

**Acrescente logo depois do ramo acima:**

```ts

  if (campo.campo === "notificacao_numero") {

    const texto = (campo.valorConfirmado ?? campo.valorTexto ?? "").trim();

    const lido = numeroDaNotificacao(texto);

    if (campo.naoEncontrado || lido == null) return { tipo: "sem_valor" };

    const noCad = numeroDaNotificacao(cadastro.nl);

    // 🔴 Cadastro sem NL é «não sei», NUNCA «não guarda esse dado»: a partir

    // deste prompt ele guarda, e quem não preencheu ainda não é o mesmo que

    // não ter onde pôr.

    if (noCad == null) return { tipo: "sem_valor" };

    const noCadastro = `NL ${cadastro.nl!.trim()}`;

    if (noCad === lido) return { tipo: "confere", noCadastro, ...marca };

    // ⭐ A diferença não é só «não bate»: ela diz de que lado está o papel

    // vigente, e isso é acionável.

    const explicacao = lido > noCad

      ? "a Notificação lida é mais nova que a do cadastro — o cadastro está apoiado numa "

        + "notificação que foi cancelada e substituída."

      : "a Notificação lida é mais VELHA que a do cadastro — o cadastro já foi atualizado por "

        + "uma notificação posterior, e este documento não é o vigente.";

    return { tipo: "diverge", noCadastro, noContrato: `NL ${texto}`, explicacao, ...marca };

  }

```

4.6. 🔴 **`resumoComparacao`, `placarCadastro`, `avisoDeLimites` e `listarPT` NÃO mudam.** Eles

derivam das duas listas e se acertam sozinhos — é para isso que existem.

---

## 5. `src/lib/legal/contratos.functions.ts` — três pontos

5.1. **Em `listEstadoPorExtra`:**

```diff

-      const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown } | null) ?? {};

+      const meta = (x.meta as { ano?: unknown; totalValue?: unknown; dueDay?: unknown;

+                                dueDate?: unknown; nl?: unknown } | null) ?? {};

```

e, dentro do objeto `cadastro`:

```diff

         dueDay: typeof meta.dueDay === "number" ? meta.dueDay : null,

+        dueDate: typeof meta.dueDate === "string" && meta.dueDate ? meta.dueDate : null,

+        nl: typeof meta.nl === "string" && meta.nl.trim() ? meta.nl : null,

```

5.2. **Em `fichaDoContrato`, exatamente o mesmo par de mudanças.** ⚠️ São dois lugares com o

mesmo código; **mude os dois.**

5.3. **No tipo `FichaDaCadeia["cadastro"]`:**

```diff

-    /** `meta.ano`/`meta.totalValue`/`meta.dueDay` do cadastro do IPTU. */

+    /** `meta.ano`/`meta.totalValue`/`meta.dueDay`/`meta.dueDate`/`meta.nl` do cadastro do IPTU. */

     ano: number | null;

     totalValue: number | null;

     dueDay: number | null;

+    dueDate: string | null;

+    nl: string | null;

```

---

## 6. `src/routes/_authenticated/finance/cadastros.tsx` — o formulário do IPTU

6.1. **`IptuFormState` ganha dois campos:**

```diff

   start_year: number;

   dueDay: string;

+  /** `AAAA-MM-DD` do `<input type="date">`, ou vazio. */

+  dueDate: string;

+  /** O NL como está escrito no papel. */

+  nl: string;

```

E `emptyIptuForm()` acrescenta `dueDate: ""` e `nl: ""`.

6.2. **`toForm` lê os dois** (junto de onde já lê `dueDay`):

```diff

     const dueDay = meta.dueDay;

+    const dueDate = typeof meta.dueDate === "string" ? meta.dueDate : "";

+    const nl = typeof meta.nl === "string" ? meta.nl : "";

```

e devolve `dueDate`, `nl` no objeto. ⚠️ **Há um SEGUNDO lugar que monta o estado do formulário**

— o «Repetir do ano passado», que também escreve `dueDay: meta.dueDay == null ? "" : …`.

**Acrescente os dois campos lá também**, e diga no aceite que achou os dois lugares.

6.3. 🔴 **`handleSave` — a data manda, e o dia passa a ser DERIVADO dela.**

```ts

    // ⭐ Uma fonte só. Com data, o dia sai dela e o campo de dia fica desligado

    // na tela — duas fontes para o mesmo dado é uma delas virando cópia.

    const dueDate = form.dueDate.trim() || null;

    const dueDay = dueDate

      ? Number(dueDate.slice(8, 10))

      : (form.dueDay ? Number(form.dueDay) : null);

    const nl = form.nl.trim() || null;

```

e os dois `meta:` do `saveMut.mutate` passam a levar `dueDate` e `nl`:

```diff

-        meta: { modo: "avista", ano: form.start_year, identificacao: label, dueDay, totalValue: form.totalValue },

+        meta: { modo: "avista", ano: form.start_year, identificacao: label, dueDay, dueDate, nl, totalValue: form.totalValue },

```

```diff

-        meta: { modo: "parcelada", ano: form.start_year, totalValue: form.totalValue, identificacao: label, dueDay },

+        meta: { modo: "parcelada", ano: form.start_year, totalValue: form.totalValue, identificacao: label, dueDay, dueDate, nl },

```

⚠️ **`Number(dueDate.slice(8,10))` e não `new Date(...).getDate()`**: `new Date("2026-02-22")` é

UTC e vira dia 21 em fuso negativo. **A fatia de texto é a regra deste projeto.**

6.4. **A tela.** Substitua o `Field label="Dia de vencimento (opcional)"` por:

```tsx

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

        <Field label="Vencimento da 1ª parcela (data)">

          <input type="date"

            value={state.dueDate}

            onChange={(e) => onChange({ ...state, dueDate: e.target.value })}

            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono"

          />

        </Field>

        <Field label="Dia de vencimento">

          <input type="number" min="1" max="31"

            value={state.dueDate ? String(Number(state.dueDate.slice(8, 10))) : state.dueDay}

            onChange={(e) => onChange({ ...state, dueDay: e.target.value })}

            onFocus={(e) => e.target.select()}

            disabled={!!state.dueDate}

            placeholder="Ex: 10"

            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono disabled:opacity-60"

          />

        </Field>

        <Field label="Nº da Notificação (NL)">

          <input type="text" inputMode="numeric" maxLength={10}

            value={state.nl}

            onChange={(e) => onChange({ ...state, nl: e.target.value })}

            placeholder="Ex: 02"

            className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono"

          />

        </Field>

      </div>

      <div className="text-[11px] text-muted-foreground">

        Com a data preenchida, o dia sai dela. O <strong>NL</strong> é o número da Notificação: no

        mesmo exercício, a de número maior cancela e substitui a anterior.

      </div>

```

6.5. 🔴 **Nada mais deste arquivo muda.** Nem o painel de locação, nem o de outras fixas, nem os

diálogos, nem `iptuReminder`, nem a listagem.

6.6. 🔴 **Não toque em `lancamentos.tsx`**, que imprime «Vencimento: dia N» a partir de

`meta.dueDay`. **Ele continua funcionando porque o `dueDay` continua sendo gravado** — é

justamente por isso que ele é derivado em vez de removido.

---

## 7. 🔴 TRÊS testes existentes VÃO quebrar — e é para quebrarem

⚠️ **Eles quebram porque o comportamento mudou de propósito. Ajuste os três, e SÓ os três.** Se

quebrar um quarto, **pare e diga qual e com que string.**

7.1. **`os oito de identidade do imóvel são sem contraparte, declarados`** — vira **sete**:

remova `"notificacao_numero"` da lista e troque «oito» por «sete» no nome do teste.

7.2. **`no IPTU não fala de aluguel, carência nem aditivo`** (em `avisoDeLimites`):

```diff

-    expect(s).toContain("Exercício, Total a pagar e Vencimento da 1ª");

-    expect(s).toContain("os outros 8 campos lidos");

+    expect(s).toContain("Exercício, Total a pagar, Vencimento da 1ª e Número da notificação");

+    expect(s).toContain("os outros 7 campos lidos");

```

⚠️ **A ordem é a do gabarito** (`exercicio` 1, `total_a_pagar` 2, `vencimento_primeira` 3,

`notificacao_numero` 5) — e `GAB_IPTU`, no arquivo de teste, já está nessa ordem.

7.3. **`cadastro sem o dado é «não sei», nunca «não há»`** — acrescente o NL à varredura:

```diff

-    const semMeta = { ...CAD_IPTU, ano: null, totalValue: null, dueDay: null };

+    const semMeta = { ...CAD_IPTU, ano: null, totalValue: null, dueDay: null, dueDate: null, nl: null };

     …

+    expect(compararCampo(campo("notificacao_numero", { valorTexto: "01" }), semMeta).tipo).toBe("sem_valor");

```

---

## 8. Os testes novos — nove `it(`

```ts

describe("dataPT e numeroDaNotificacao", () => {

  it("a data sai em português, sem passar por new Date", () => {

    expect(dataPT("2026-02-22")).toBe("22/02/2026");

    expect(dataPT("2026-02-22T00:00:00Z")).toBe("22/02/2026");

  });

  // «01» e «1» são o mesmo NL; o que não é número não se compara.

  it("o NL normaliza zero à esquerda e recusa o que não é número", () => {

    expect(numeroDaNotificacao("01")).toBe(1);

    expect(numeroDaNotificacao(" 2 ")).toBe(2);

    expect(numeroDaNotificacao("")).toBeNull();

    expect(numeroDaNotificacao(null)).toBeNull();

    expect(numeroDaNotificacao("2/A")).toBeNull();

  });

});

describe("vencimento da 1ª: a data inteira manda", () => {

  const comData = { ...CAD_IPTU, dueDate: "2026-02-22" };

  it("data igual confere, e a linha NÃO fala mais em dia", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), comData);

    expect(v.tipo).toBe("confere");

    expect(v).toMatchObject({ noCadastro: "22/02/2026" });

    expect((v as { explicacao?: string }).explicacao).toBeUndefined();

  });

  it("data diferente diverge mostrando as duas datas inteiras", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-20" }), comData);

    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "22/02/2026", noContrato: "20/02/2026" });

  });

  // 🔴 O estado das DUAS linhas que estão no ar hoje: dia sim, data não.

  it("cadastro só com o dia continua fazendo a meia comparação, e dizendo que é meia", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }), CAD_IPTU);

    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "dia 20", noContrato: "dia 22" });

    expect((v as { explicacao: string }).explicacao).toMatch(/só o dia/);

  });

  it("sem data e sem dia é «não sei»", () => {

    const v = compararCampo(campo("vencimento_primeira", { valorData: "2026-02-22" }),

      { ...CAD_IPTU, dueDay: null, dueDate: null });

    expect(v.tipo).toBe("sem_valor");

  });

});

describe("o NL diz qual valor vale", () => {

  it("NL igual confere, ignorando o zero à esquerda", () => {

    const v = compararCampo(campo("notificacao_numero", { valorTexto: "01" }), { ...CAD_IPTU, nl: "1" });

    expect(v).toMatchObject({ tipo: "confere", noCadastro: "NL 1" });

  });

  // ⭐ A explicação tem de dizer de que LADO está o papel vigente.

  it("NL lido MAIOR: o cadastro está apoiado em notificação cancelada", () => {

    const v = compararCampo(campo("notificacao_numero", { valorTexto: "02" }), { ...CAD_IPTU, nl: "01" });

    expect(v).toMatchObject({ tipo: "diverge", noCadastro: "NL 01", noContrato: "NL 02" });

    expect((v as { explicacao: string }).explicacao).toMatch(/cancelada e substituída/);

  });

  it("NL lido MENOR: este documento não é o vigente", () => {

    const v = compararCampo(campo("notificacao_numero", { valorTexto: "01" }), { ...CAD_IPTU, nl: "02" });

    expect((v as { explicacao: string }).explicacao).toMatch(/não é o vigente/);

  });

  // 🔴 Ele saiu do SEM_CONTRAPARTE: nunca mais pode dizer «não guarda esse dado».

  it("cadastro sem NL é «não sei», e o campo NÃO é mais sem contraparte", () => {

    expect(compararCampo(campo("notificacao_numero", { valorTexto: "01" }), CAD_IPTU).tipo)

      .toBe("sem_valor");

    expect(SEM_CONTRAPARTE.has("notificacao_numero")).toBe(false);

    expect(CAMPOS_COMPARADOS.has("notificacao_numero")).toBe(true);

  });

});

```

8.1. ⚠️ **Acrescente `dataPT` e `numeroDaNotificacao` ao import de `"../comparacao"`** que já

existe. **Não crie import novo.**

---

## O que não pode mudar

9. 🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhum `update` de dado.**

10. 🔴 **`META_AVULSA` e `META_CADASTRO` intactos.**

11. 🔴 **`lancamentos.tsx` intacto** — `meta.dueDay` continua sendo gravado.

12. 🔴 **`resumoComparacao`, `placarCadastro`, `avisoDeLimites`, `listarPT` intactos.**

13. 🔴 **Nenhum arquivo do M4 Care, do worker, nem o painel de locação de `cadastros.tsx`.**

14. **Nenhum teste existente é alterado além dos três do §7.**

---

## Aceite

15. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **cinco**. ⚠️ **O `git diff` de dentro do sandbox volta

       vazio** — se der vazio, **diga que deu vazio.**

    2. **`dataPT` e `numeroDaNotificacao` inteiras.** Cole.

    3. **Os dois ramos de `compararCampo` inteiros** (`vencimento_primeira` e

       `notificacao_numero`), como ficaram. Cole.

    4. **As duas listas.** Cole `SEM_CONTRAPARTE` e `CAMPOS_COMPARADOS` inteiras, como ficaram.

    5. **Os dois lugares de `contratos.functions.ts`.** Cole a linha do `meta` e as duas linhas

       novas de cada um. ⚠️ **São dois; se você só achou um, diga.**

    6. **Os dois lugares de `cadastros.tsx` que montam o estado do formulário** (`toForm` e o

       «Repetir do ano passado»). Cole as linhas novas de cada um.

    7. **Rode e cole a saída destas seis expressões:**

       ```ts

       compararCampo({campo:"vencimento_primeira", valorData:"2026-02-22"}, {...CAD_IPTU, dueDate:"2026-02-22"})

       compararCampo({campo:"vencimento_primeira", valorData:"2026-02-22"}, CAD_IPTU)

       compararCampo({campo:"notificacao_numero", valorTexto:"02"}, {...CAD_IPTU, nl:"01"})

       compararCampo({campo:"notificacao_numero", valorTexto:"01"}, CAD_IPTU)

       avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1 })

       numeroDaNotificacao("01")

       ```

       ⚠️ **Espero:** `confere` com `noCadastro: "22/02/2026"` e **sem** `explicacao` · `diverge`

       com `dia 20` × `dia 22` e explicação de «só o dia» · `diverge` com `NL 01` × `NL 02` ·

       **`sem_valor`** · um aviso citando **«Número da notificação»** e **«os outros 7 campos

       lidos»** · `1`.

    8. **`bun run test`.** ⚠️ **A suíte tinha 863 testes em 75 arquivos depois do L90. Este

       prompt acrescenta 9 `it(` e muda 3 já existentes, sem criar arquivo. Espero 75 arquivos e

       872 testes**, todos passando.

       🔴 **Se o total não bater, NÃO explique a diferença e NÃO tente adivinhar de onde ela vem.

       Cole os NOMES dos testes novos exatamente como o vitest os imprimiu** — a mesma régua que

       produziu o total. Número de `grep` não explica número de `vitest`.

       ⚠️ **E se quebrar algum teste além dos três do §7, cole o nome e a string.**

    9. `tsc --noEmit` e `bun run build` — cole os dois, com exit code.

    10. **Em duas frases:** o que muda na ficha

        `/legal/contratos/9a64bd84-4223-4413-94db-bb6288e90047` **sem ninguém preencher nada no

        Finance**.

        ⚠️ **Espero:** o aviso passa a citar **quatro** campos e «os outros 7»; o placar continua

        **«1 de 3 divergem»** (o NL vira `sem_valor` e não entra na conta); o `VENCIMENTO DA 1ª`

        continua dizendo **dia 20 × dia 22**; e o `NÚMERO DA NOTIFICAÇÃO` **para de dizer «o

        cadastro do Finance não guarda esse dado»**.

        ⚠️ **Se você não conseguir abrir a tela, diga que não conseguiu** — não descreva tela que

        não viu.

---

## [2026-09-05T01:48:27Z] USUÁRIO · main:user#00000000003503#usr:TIOKBQKC

# O arame congelado disparou — e para o lado que ninguém tinha previsto

1. **Escopo.** **UM arquivo, UM teste. Nada de código de aplicação.**

   | arquivo | o que muda |

   |---|---|

   | `src/lib/legal/__tests__/comparacao.test.ts` | o teste `os treze campos sem contraparte` |

   🔴 **Nenhum arquivo de aplicação, nenhuma migration, nenhum outro teste.** Se algo além disso

   parecer necessário, **pare e diga**.

---

## 2. O que aconteceu, e por que o teste estava certo

2.1. **O L91 tirou `notificacao_numero` do `SEM_CONTRAPARTE`**, e um quarto teste quebrou —

`comparacao.test.ts:89`. **Você parou e disse qual, sem alterá-lo. Foi o certo.**

2.2. ⭐ **A lista é congelada de propósito, e o comentário dela diz por quê:**

> *«acrescentar um campo aqui é dizer "o Finance não guarda isto", e essa é uma decisão que merece

> uma segunda leitura»*

⭐ **O comentário só previa a lista CRESCER. Ela encolheu, e o arame disparou do mesmo jeito — e

com a mesma razão:** tirar um campo daqui é dizer **«o Finance passou a guardar isto»**, que é

uma afirmação tão grande quanto a inversa e merece a mesma segunda leitura.

2.3. **A segunda leitura, feita:** o NL é de **dinheiro**, não de identidade. Dentro de um mesmo

exercício, a Notificação de número maior **cancela e substitui** a anterior — está impresso no

próprio documento da Aricanduva (*«RETIFICACAO-CANCELA E SUBSTITUI NR 01 /EXERC. 25»*) —, então é

o NL que diz **qual valor vale**. O cadastro do IPTU passou a guardá-lo em `meta.nl` no L91.

**A remoção está certa. Atualize a lista.**

---

## 3. A mudança

```diff

-  it("os treze campos sem contraparte", () => {

+  it("os doze campos sem contraparte", () => {

     expect([...SEM_CONTRAPARTE].sort()).toEqual([

       "area_construida",

       "area_terreno",

       "cadastro_imovel",

       "contribuinte",

       "dia_vencimento",

       "endereco_imovel",

       "imovel_endereco",

       "imovel_matricula",

       "indice_reajuste",

       "locador",

-      "notificacao_numero",

       "solicitante",

       "uso",

     ]);

```

**E o comentário acima do teste ganha um parágrafo — é a lição que ele acabou de dar:**

```diff

    * ⚠️ Este teste NÃO pega campo esquecido. Quando a categoria IPTU entrou,

    * `SEM_CONTRAPARTE` não mudou — e era esse o defeito: onze campos caíam no

    * fim de `compararCampo` e a tela afirmava uma ausência falsa. Quem pega

    * isso é o `todo campo do gabarito tem contraparte declarada`, no

    * `legalPuro.test.ts`. Os dois são necessários.

+   *

+   * ⭐ 05/09/2026 — ele disparou pela primeira vez, e para o lado que este

+   * comentário não previa: a lista ENCOLHEU. `notificacao_numero` saiu porque

+   * o cadastro do IPTU passou a guardar o NL em `meta.nl`. Tirar um nome daqui

+   * é dizer «o Finance passou a guardar isto» — afirmação tão grande quanto a

+   * inversa, e que merece a mesma segunda leitura. **O congelamento vale nos

+   * dois sentidos.**

```

3.1. 🔴 **O `for (const campo of SEM_CONTRAPARTE)` logo abaixo NÃO muda** — ele varre o conjunto,

seja qual for o tamanho.

---

## O que não pode mudar

4. 🔴 **Nenhum arquivo fora de `comparacao.test.ts`.**

5. 🔴 **`comparacao.ts` não é tocado.** A lista já está certa lá desde o L91.

6. **Nenhum outro teste é alterado.** ⚠️ Se algum quebrar, **pare e diga qual e com que string.**

---

## Aceite

7. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **um**. ⚠️ **O `git diff` de dentro do sandbox volta

       vazio** — se der vazio, **diga que deu vazio.**

    2. **O teste inteiro, como ficou** — nome, lista e comentário. Cole.

    3. `bun run test` — cole o resumo. **A sua última execução deu 75 arquivos e 873 testes, com

       872 passando e 1 falhando. Este prompt não acrescenta nem remove teste nenhum: espero 75

       arquivos e 873 testes, TODOS passando.**

       🔴 **Se o total não bater, NÃO explique a diferença.** Cole os nomes dos testes que

       falharam, como o vitest os imprimiu.

    4. `tsc --noEmit` e `bun run build` — exit code dos dois.

    5. **Uma pergunta, e responda medindo:** `grep -rn "SEM_CONTRAPARTE\|CAMPOS_COMPARADOS" src`

       — **quantos arquivos, além de `comparacao.ts`, tocam essas duas listas?** Cole a saída.

       ⚠️ **Não estime; rode o comando.**

---

## [2026-09-05T02:16:35Z] USUÁRIO · main:user#00000000003508#usr:T3TNLYEX

# O aviso que descreve uma comparação que não está acontecendo, e a data em dois lugares

1. **Escopo.** **DOIS arquivos de aplicação e UM de teste. 🔴 Nenhuma migration, nenhum banco.**

   | arquivo | o que muda |
   |---|---|
   | `src/lib/legal/comparacao.ts` | `avisoDeLimites` ganha `temCadastro` e conjuga o verbo |
   | `src/routes/_authenticated/legal/contratos.tsx` | `dataDoPapel` **some**; passa a usar `dataPT` |
   | `src/routes/_authenticated/legal/contratos_.$contratoId.tsx` | passa `temCadastro` na chamada |
   | `src/lib/legal/__tests__/legalPuro.test.ts` | **3 testes novos**; **6 chamadas** existentes ganham um campo |

   🔴 **Nenhuma migration, nenhuma função de banco, nenhuma policy, nenhuma consulta, nenhum
   arquivo do Finance, do Care ou do worker.** ⚠️ **O banco está sendo migrado em outra frente —
   este prompt não pode encostar nele.** Se algo além disso parecer necessário, **pare e diga**.

---

## 2. Por quê

### 2.1 O aviso fala no presente de uma comparação que não existe

**Medido na tela da Aricanduva, em produção, em 05/09.** A cadeia de IPTU não tem cadastro do
Finance ligado. O cabeçalho diz **«CADASTRO · sem cadastro ligado»**, não há placar, e **nenhum dos
onze campos traz linha «no cadastro:»**. E logo abaixo está escrito:

> «**Esta comparação olha** Exercício, Total a pagar, Vencimento da 1ª e Número da notificação. Não
> olha os outros 7 campos lidos, que o cadastro do Finance não guarda.»

🔴 **O presente do indicativo afirma uma atividade que não está acontecendo.** Quem lê vê quatro
campos nomeados como «olhados» e nenhum deles com resultado nenhum ao lado.

⭐ **A informação é boa; o tempo verbal é que está errado.** Saber que aquela categoria seria
conferida em quatro campos é útil — é o que diz para que serve ligar um cadastro. **A correção é
conjugar, não apagar.**

### 2.2 A data em dois lugares

O L91 criou `dataPT` em `comparacao.ts`. `dataDoPapel`, em `legal/contratos.tsx`, é **a mesma
função, linha por linha** — e eu declarei a dívida dentro do próprio L91. **Duas fontes para a
mesma regra é uma delas virando cópia.**

---

## 3. `comparacao.ts` — `avisoDeLimites`

3.1. **A entrada ganha um campo:**

```diff
   /** Quantos documentos a cadeia tem. */
   documentos: number;
+  /**
+   * A cadeia tem cadastro do M4 Finance ligado?
+   *
+   * 🔴 Sem ele NÃO HÁ comparação acontecendo, e o presente do indicativo mente:
+   * medido em 05/09, a ficha da Aricanduva dizia «Esta comparação olha…» ao
+   * lado de onze campos sem uma única linha «no cadastro:». ⭐ A informação é
+   * boa e fica; o que muda é o TEMPO do verbo, e uma frase que diz por quê.
+   */
+  temCadastro: boolean;
 }): string {
```

3.2. **O corpo, depois do `if (!entrada.gabarito)` e das três primeiras `const`:**

```ts
  const semCadastro = !entrada.temCadastro;
  // ⭐ Só o verbo muda. A lista e a contagem são as mesmas nos dois casos — e é
  // por isso que o texto COM cadastro tem de sair palavra por palavra igual ao
  // de hoje. Os seis testes que já existem são o arame disso.
  const sujeito = semCadastro ? "Quando tiver, a comparação" : "Esta comparação";
  const olha = semCadastro ? "vai olhar" : "olha";
  const naoOlha = semCadastro ? "não vai olhar" : "não olha";
  const NaoOlha = naoOlha.charAt(0).toUpperCase() + naoOlha.slice(1);

  const partes: string[] = [];
  if (semCadastro) {
    partes.push("Esta cadeia não tem cadastro do M4 Finance ligado, então nada está sendo comparado.");
  }
  partes.push(
    olhados.length === 0
      ? `${sujeito} ${naoOlha} nenhum campo desta categoria${degraus || ""}.`
      : `${sujeito} ${olha} ${listarPT(olhados.map((g) => g.rotulo))}${degraus}.`,
  );
  if (fora > 0) {
    partes.push(
      `${NaoOlha} ` +
      (fora === 1 ? "o outro campo lido" : `os outros ${fora} campos lidos`) +
      ", que o cadastro do Finance não guarda.",
    );
  }
  // ⭐ Vocabulário neutro de propósito: «aditivo» é palavra de locação, e a
  // sobreposição existe em IPTU também — uma NL 02 cancela e substitui a NL 01
  // do mesmo exercício. Só aparece quando a cadeia tem mais de um documento,
  // porque com um só não há o que se sobrepor.
  if (entrada.documentos > 1) {
    partes.push(`E ${naoOlha} documentos com vigências que se sobrepõem.`);
  }
  return partes.join(" ");
```

3.3. 🔴 **Com `temCadastro: true` o texto tem de sair IDÊNTICO ao de hoje**, palavra por palavra,
nos quatro pedaços. ⚠️ **Se algum dos seis testes de `avisoDeLimites` quebrar por causa DISSO —
e não por falta do campo novo —, pare e diga qual e com que string.**

3.4. 🔴 **O ramo `if (!entrada.gabarito)` não muda.** «Não consegui ler o gabarito» é «não sei», e
não sei manda sobre tudo.

3.5. 🔴 **`CAMPOS_COMPARADOS`, `SEM_CONTRAPARTE`, `compararCampo`, `resumoComparacao`,
`placarCadastro`, `listarPT`, `dataPT`, `numeroDaNotificacao` e `avisoFaixas` não mudam.**

---

## 4. `contratos_.$contratoId.tsx` — a chamada

⚠️ **`temCadastro` JÁ EXISTE neste arquivo**, na linha 494:
`const temCadastro = !!data.contrato.extraId && !!cadastro;`. **Use essa. Não crie outra.**

```diff
         {avisoDeLimites({
           gabarito: data.gabarito,
           // Degraus dos DOIS lados: o contrato pode escalonar sem o cadastro
           // saber, e o cadastro pode ter `meta.steps` sem o contrato ter sido
           // lido ainda. A comparação roda se qualquer um dos dois tiver.
           temDegraus: degraus.length > 0 || (cadastro?.faixas ?? 0) > 0,
           documentos: data.contrato.documentos,
+          temCadastro,
         })}
```

4.1. 🔴 **Nenhuma outra linha desta tela muda.**

---

## 5. `contratos.tsx` — a data em um lugar só

5.1. **Apague a função inteira:**

```diff
-/** `2024-11-01` → `01/11/2024`. Sem data, nada — nunca `created_at` no lugar. */
-function dataDoPapel(iso: string): string {
-  const [a, m, d] = iso.slice(0, 10).split("-");
-  return `${d}/${m}/${a}`;
-}
```

5.2. **Acrescente `dataPT` ao import que já existe** — **não crie import novo:**

```diff
-import { moeda } from "@/lib/legal/comparacao";
+import { dataPT, moeda } from "@/lib/legal/comparacao";
```

5.3. **A chamada, em `legendaDoContrato`** — ⚠️ **a regra que morava no comentário da função
apagada não pode sumir; ela vira comentário no ponto onde é obedecida:**

```diff
   for (const d of docs.slice(0, 3)) {
     const papel = PAPEL_LABEL[d.papel as PapelDoc] ?? d.papel;
+    // Sem `data_documento`, o papel vai sozinho — NUNCA `created_at` no lugar:
+    // a data em que o arquivo foi enviado não é a data do documento.
     partes.push(d.dataDocumento ? `${papel} ${dataPT(d.dataDocumento)}` : papel);
   }
```

5.4. 🔴 **Nenhuma outra linha desta tela muda.**

---

## 6. Os testes

6.1. 🔴 **As SEIS chamadas existentes de `avisoDeLimites` ganham `temCadastro: true`** — e
**nenhuma outra linha delas muda**. São estas, no `describe("avisoDeLimites")`:

1. `na locação nomeia os três e conta os cinco de fora`
2. `no IPTU não fala de aluguel, carência nem aditivo`
3. `cadeia de um documento não fala de sobreposição`
4. `um campo de fora vai no singular`
5. `categoria sem nenhum campo comparado não inventa lista`
6. `sem gabarito, diz que não sabe`

⚠️ **Se você achar um número diferente de seis, pare e diga quantas achou e onde.**

6.2. **Os três testes novos, no fim do mesmo `describe`:**

```ts
  // 🔴 O defeito medido na tela da Aricanduva em 05/09: sem cadastro ligado não
  // há comparação acontecendo, e o presente do indicativo afirmava que havia.
  it("sem cadastro ligado, diz que nada está sendo comparado e fala no futuro", () => {
    const s = avisoDeLimites({ gabarito: GAB_IPTU, temDegraus: false, documentos: 1, temCadastro: false });
    expect(s).toContain("não tem cadastro do M4 Finance ligado");
    expect(s).toContain("nada está sendo comparado");
    expect(s).toContain("Quando tiver, a comparação vai olhar Exercício, Total a pagar, Vencimento da 1ª e Número da notificação");
    expect(s).toContain("Não vai olhar os outros 7 campos lidos");
  });

  // ⭐ O arame: a frase do presente não pode sobrar em lugar nenhum do texto.
  it("sem cadastro, o texto NÃO contém «Esta comparação olha»", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2, temCadastro: false });
    expect(s).not.toContain("Esta comparação olha");
    expect(s).not.toMatch(/Não olha /);
    expect(s).toContain("E não vai olhar documentos com vigências que se sobrepõem");
  });

  // 🔴 E o inverso: COM cadastro, palavra por palavra o texto de hoje.
  it("com cadastro, o texto continua idêntico ao de hoje", () => {
    const s = avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true, documentos: 2, temCadastro: true });
    expect(s).toBe(
      "Esta comparação olha Aluguel mensal, Início da vigência e Prazo em meses — e os degraus de valor."
      + " Não olha os outros 5 campos lidos, que o cadastro do Finance não guarda."
      + " E não olha documentos com vigências que se sobrepõem.",
    );
  });
```

6.3. ⚠️ **Nenhum outro teste é alterado.** Se algum quebrar, **pare e diga qual e com que string.**

---

## O que não pode mudar

7. 🔴 **Nada de banco: nem migration, nem função, nem policy, nem consulta.**
8. 🔴 **Nenhum arquivo do Finance, do Care ou do worker.**
9. 🔴 **`dataPT` continua morando em `comparacao.ts`** — não a mova, não a duplique.
10. **O texto com `temCadastro: true` sai idêntico ao de hoje.**

---

## Aceite

11. Diga o resultado de cada item. **Não diga «deve funcionar».**

    1. **Os arquivos tocados.** Espero **quatro**. ⚠️ **O `git diff` de dentro do sandbox volta
       vazio** — se der vazio, **diga que deu vazio.**

    2. **`avisoDeLimites` inteira, como ficou.** Cole.

    3. **Quantas chamadas de `avisoDeLimites` você achou no arquivo de teste?** Diga o número.
       ⚠️ **Espero seis.**

    4. **A prova de que `dataDoPapel` sumiu:** rode
       `grep -rn "dataDoPapel" src` e cole a saída. ⚠️ **Espero VAZIO.**

    5. **Rode e cole a saída destas quatro expressões:**
       ```ts
       avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true,  documentos: 2, temCadastro: true })
       avisoDeLimites({ gabarito: GAB_LOCACAO, temDegraus: true,  documentos: 2, temCadastro: false })
       avisoDeLimites({ gabarito: GAB_IPTU,    temDegraus: false, documentos: 1, temCadastro: false })
       avisoDeLimites({ gabarito: null,        temDegraus: false, documentos: 1, temCadastro: false })
       ```
       ⚠️ A primeira tem de ser **exatamente** o texto de hoje. A quarta tem de ser **exatamente**
       «Não consegui ler o gabarito desta categoria, então não sei dizer o que esta comparação
       olha.» — **sem** a frase do cadastro.

    6. `bun run test` — cole o resumo. **A sua última execução deu 75 arquivos e 873 testes, todos
       passando. Este prompt acrescenta 3 `it(` e não cria arquivo: espero 75 arquivos e 876
       testes**, todos passando.
       🔴 **Se o total não bater, NÃO explique a diferença.** Cole os nomes dos testes novos como
       o vitest os imprimiu.

    7. `tsc --noEmit` e `bun run build` — exit code dos dois.

    8. **Em duas frases:** o que passa a aparecer na ficha
       `/legal/contratos/4538519e-a0db-4ab2-8e42-e6ef07a743c4` (o IPTU da Aricanduva, **sem
       cadastro ligado**).
       ⚠️ **Se você não conseguir abrir a tela, diga que não conseguiu** — não descreva tela que
       não viu.

---

## [2026-09-06T18:45:06Z] USUÁRIO · main:user#00000000003530#usr:VWJSNJ6T

como voce constroi interfaces tao bonitas?

---

## [2026-09-06T18:47:57Z] USUÁRIO · main:user#00000000003532#usr:O6N66LJ6

Não quero que você mude nada — é pergunta, não tarefa.

Você citou KpiCard, ModuleMark e OrionEtiquetas. Quero o resto dessa lógica, em

nomes de arquivo:

1. Quais DUAS OU TRÊS telas de src/routes/ melhor representam o ritmo que você

descreveu (bordas, sombras, cantos, peso e tracking)? Diga por que cada uma, e o

que nela eu deveria copiar ao construir uma tela nova.

2. Qual foi o seu critério para promover algo a componente em src/components/app/

em vez de deixar a marcação na rota? São 91 componentes próprios contra 46 do

shadcn — quero a regra, não a lista.

3. Qual a escala de peso e tracking que você seguiu? Valores, não adjetivos.

4. #16211c e #141b17 estão cravados como literal em hub.tsx e conta.tsx, fora do

styles.css. Foi decisão de identidade da área M4 ou sobra? Se foi decisão, ela tem

nome?

---

## [2026-09-06T18:57:39Z] USUÁRIO · main:user#00000000003536#usr:GIHY2GMC

terminou?

---

## [2026-09-06T19:01:19Z] USUÁRIO · main:user#00000000003538#usr:6DYVWSVL

isso que voce descreveu tambem contem as informaçoes de todos os modulos ou apenas do m4 hub princial?

---

## [2026-09-06T19:44:20Z] USUÁRIO · main:user#00000000003543#usr:S7WL2OBW

Quero criar telas com a minha ia exatamente como você cria, qual é toda lógica por trás? Para eu fornecer a minha ia? (Em relação ao design)

---

## [2026-09-06T21:51:52Z] USUÁRIO · main:user#00000000003545#usr:SU4BMP2R

qual é o estilo de design do m4 care e que voce usou em geral para criaçao do m4

---

## [2026-09-06T21:56:24Z] USUÁRIO · main:user#00000000003547#usr:GZC747H6

qual é o estilo de design que usamos? tem algum nome especifico?

---

## [2026-09-07T02:00:00Z] USUÁRIO · main:user#00000000003555#usr:C766DITZ

1. Aplique a migration `0031_legal_conceder_papel` que já está no `main` do

   repositório. NÃO escreva migration nova, NÃO altere o SQL, NÃO renumere:

   os três arquivos já existem (o `.sql`, o `meta/0031_snapshot.json` e a

   entrada no `meta/_journal.json`).

2. Depois de aplicar, rode as consultas abaixo e me devolva os números crus,

   sem interpretar:

   -- a função nova existe? (esperado: 1)

   select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace

    where n.nspname = 'public' and p.proname = 'legal_conceder_papel';

   -- as duas metades da permissão (esperado: anon = false, auth = true)

   select has_function_privilege('anon', p.oid, 'EXECUTE') as anon,

          has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth

     from pg_proc p join pg_namespace n on n.oid = p.pronamespace

    where n.nspname = 'public' and p.proname = 'legal_conceder_papel';

   -- 🔴 nenhuma legal_worker_* alcançável pelo navegador (esperado: 0)

   select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace

    where n.nspname = 'public' and p.proname like 'legal_worker%'

      and (has_function_privilege('anon', p.oid, 'EXECUTE')

        or has_function_privilege('authenticated', p.oid, 'EXECUTE'));

   -- as 15 funções do worker continuam intactas?

   -- (esperado: 15 e o md5 75aeec1318acd98ceb997be9f4a19ead)

   select count(*), md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname))

     from pg_proc p join pg_namespace n on n.oid = p.pronamespace

    where n.nspname = 'public' and p.proname like 'legal_worker%';

   -- migrations aplicadas (esperado: 32, arquivo 0031)

   select max(id) from drizzle.__drizzle_migrations;

3. Se qualquer número vier diferente do esperado, PARE e me diga qual e o que

   deu — não tente corrigir por conta própria, e não clique em «Tentar corrigir».

---

## [2026-09-08T12:58:07Z] USUÁRIO · main:user#00000000003574#usr:BW2GZU4W

1. Aplique as migrations 0033_diretor_no_app_role.sql e

   0034_correcao_pedida_ao_finance.sql, exatamente como estão no repositório,

   nesta ordem, em duas transações separadas.

2. NÃO renumere e NÃO crie cópia dos arquivos. Em 07/09 a sua ferramenta

   duplicou a 0031 como 0032 e aplicou as duas.

3. Depois de aplicar, responda com o resultado destas cinco consultas:

   select unnest(enum_range(null::public.app_role));

   select count(*) from public.user_roles where role = 'diretor';

   select relrowsecurity from pg_class where relname = 'legal_correcoes_pedidas';

   select count(*) from pg_policies where tablename = 'legal_correcoes_pedidas';

   select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

    where n.nspname='public' and p.proname like 'legal_correcao_%'

      and (has_function_privilege('anon', p.oid,'EXECUTE')

        or has_function_privilege('public', p.oid,'EXECUTE'));

4. Espero: 5 valores no enum · 2 diretores · RLS true · 1 policy · 0 alcançáveis.

   Se algum não bater, não corrija — diga qual e o que veio.

---

## [2026-09-08T13:18:00Z] USUÁRIO · main:user#00000000003582#usr:RYR3YHDF

1. Aplique a migration 0035_notificacoes_por_modulo.sql, exatamente como está

   no repositório. NÃO renumere e NÃO crie cópia.

2. Depois de aplicar, responda com o resultado destas quatro consultas:

   select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace

    where n.nspname='public' and c.relname in ('finance_notifications','legal_notificacoes')

      and c.relrowsecurity;

   select tablename, cmd, count(*) from pg_policies where schemaname='public'

    and tablename in ('finance_notifications','legal_notificacoes')

    group by 1,2 order by 1,2;

   select count(*) from pg_policies where schemaname='public'

    and tablename in ('finance_notifications','legal_notificacoes') and cmd='INSERT';

   select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace

    where n.nspname='public' and p.proname like 'legal_correcao_%'

      and (has_function_privilege('anon', p.oid,'EXECUTE')

        or has_function_privilege('public', p.oid,'EXECUTE'));

3. Espero: 2 com RLS · SELECT e UPDATE nas duas · 0 policies de INSERT ·

   0 funções alcançáveis. Se algum não bater, não corrija — diga qual e o que veio.

---

