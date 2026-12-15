---
tipo: referencia
area: legal
---

# M4 Legal — plano para abrir o módulo de verdade

**31/08/2026.** Escrito antes de tocar em qualquer arquivo, a pedido do Gustavo.
Nada foi implementado. Este documento é o desenho e a lista de decisões.

> ### As três decisões do Gustavo, 31/08
>
> 1. **"Legal é um MÓDULO, assim como Finance e Care."** Não é uma aba. Vale a
>    `CONVENCAO_modulos.md` inteira: login próprio, usuários próprios, convite,
>    logo, app instalável, e-mail próprio.
> 2. **Papéis: "apenas adm por enquanto."** Um papel só no M4 Legal — `admin`.
>    A tabela e o enum nascem prontos para crescer; a lista de hoje tem um item.
> 3. **Primário / Secundário / Extra:** são **contratos separados**, um por posição,
>    dentro da categoria **Locação**, depois de escolher a unidade. Detalhado na §6.

> **O pedido, como veio:** *"o aditivo de contrato tem que ser ajustado para entrar
> apenas após o contrato original, então precisamos de uma mudança geral no /LEGAL/,
> onde precisaremos estruturar o módulo em si por academia assim como é feito no
> /care/ (…) nos baseando em toda estrutura de módulos que temos no care. /login/,
> usuários e convites, fluxo de abrir o módulo e cair em uma seleção de unidades,
> clicar no topo e ter as opções próprias para o legal, com troca de unidade, meu
> perfil, ver como, sair da conta. E-mail personalizado para todos os tipos de
> situações. (e o mais importante, antes de criar isso, criar primeiro a identidade
> visual do módulo para ser carregado em toda criação do módulo)"*

---

## Resumo em cinco linhas

1. **A identidade visual já foi decidida** por ele em 25/08 e já está em código
   (`src/lib/legal/marca.ts`). O que falta não é decisão, é **material**: o Legal tem
   **1** arquivo de imagem; o Care tem **18**.
2. **O Legal hoje não é uma aba do app — é uma aba do Finance.** As seis policies do
   banco exigem papel de **admin do Finance**, e a rota exige **login do Finance**.
3. **A unidade já existe no dado** (`legal_contratos.unit_id`, `text NOT NULL`). Falta
   a **tela** que a escolhe, não a coluna.
4. **O Care não é um modelo limpo para copiar.** Ele tem tabela de unidades própria
   (`care_units`) que o Legal **não** deve usar, e a paleta dele já diverge de si mesma
   dentro do próprio `registry.ts`.
5. **Primário/Secundário/Extra ficou decidido** e é barato: são contratos separados,
   um por posição. O esquema continua um-para-um. §6.

---

## 1. A descoberta que muda a ordem: o Legal é uma aba do Finance

Isto não estava no pedido e é o item mais pesado da lista. Medido hoje, no código e no
banco.

### 1.1 A rota

As duas telas do Legal (`src/routes/_authenticated/legal/contratos.tsx` e
`contratos_.$contratoId.tsx`) moram **dentro** de `_authenticated`. O
`_authenticated/route.tsx`:

- sem sessão → `redirect({ to: "/finance/login" })`;
- sem papel do Finance (`admin` / `manager` / `socio_investidor` / `viewer`) →
  `redirect({ to: "/care" })`.

Ou seja: **quem tem acesso só ao Legal não consegue chegar ao Legal.** Ele é jogado para
o Care. E quem chega ao Legal chegou porque é admin do Finance.

### 1.2 O banco

As seis tabelas do Legal têm RLS ligada e **uma policy só**, idêntica em todas:

```sql
-- legal_campos, legal_contratos, legal_correcoes,
-- legal_documentos, legal_faixas, legal_paginas
USING (is_approved(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role))
```

E as duas funções que ela chama:

| função | o que lê |
|---|---|
| `has_role(uid, 'admin')` | `public.user_roles` — a tabela de papéis **do Finance** |
| `is_approved(uid)` | `profiles.status` — o status **global** da conta |

**As duas coisas que a `CONVENCAO_modulos.md` já apontou como erradas** ("`profiles.status`
é global: suspender alguém pelo Finance tira o acesso dela ao Care também") são
exatamente as duas de que o Legal depende hoje.

### 1.2.1 O Care também não é módulo puro — e isso é útil saber

```sql
-- care_is_admin_or_gg
SELECT care_actor_ativo(_uid) AND (
  has_role(_uid, 'admin'::app_role)          -- ← o admin do FINANCE
  OR EXISTS(SELECT 1 FROM care_user_roles WHERE user_id=_uid AND role='gerente_geral')
)
```

O Care, que é o modelo a copiar, **mantém uma porta dos fundos para o admin do
Finance no topo da própria hierarquia**. Não é descuido: é o que impede alguém de
ficar trancado fora do próprio sistema quando a tabela de papéis do módulo está
vazia ou errada.

**O Legal deve fazer o mesmo, com uma diferença: essa porta fica em UMA função
nomeada** (`legal_pode(uid)`), escrita para ser apagada num dia — não espalhada
por seis policies. Enquanto `legal_user_roles` tiver zero linha, a porta é a única
coisa que abre o módulo.

### 1.3 A consequência para o plano

> **Construir `/legal/login` sem reescrever as seis policies produz uma fachada.**
> A pessoa entraria por uma porta com a balança azul e receberia zero linha de todas as
> tabelas, porque a policy continuaria perguntando se ela é admin do Finance.

Por isso a tela de login **não pode ser o primeiro degrau visível**. Ela é a última
peça de um degrau que começa no banco.

---

## 2. A identidade: decidida, não aplicada

### 2.1 O que já existe

A decisão está em `M4/M4_Legal_Identidade_Visual.md` (25/08, dele) e **já virou código**:

```ts
// src/lib/legal/marca.ts
export const LEGAL_AZUL = "#468ADD";
export const LEGAL_QUADRADO_BG = "#1A2130";
export const LEGAL_QUADRADO_BORDA = "#27466F";
export const LEGAL_NOME = "M4 Legal";   // nunca só "Legal"
export const LEGAL_TRACO = 1.9;         // balança lucide `Scale`
```

Com a trava registrada: `#468ADD` sobre `#1A2130` dá **4,55:1**, apenas **0,05** acima
do mínimo AA. **Clarear o quadrado derruba o símbolo abaixo de AA.** O fundo é parte da
marca, não detalhe de superfície.

O `registry.ts` do Legal também já tem `color`, `subtitle`, `iconSvg`, `themeColor`,
`headTitle`, `appleTitle`, `pathPrefix`, `home`, `ssrHeadRewrite: true` e — o que eu não
esperava — a ficha **`brand` completa**, com quinze cores.

### 2.2 O que falta

**Oito campos nulos** na ficha do Legal em `src/lib/modules/registry.ts`:

`loginPath` · `invitePath` · `appleIcon` · `manifest` · `splashPrefix` · `rolesTable` ·
`mailFrom` · `mail`

**E o material.** Contado hoje em `public/`:

| | Care | Finance | **Legal** |
|---|---|---|---|
| ícone SVG | 1 | 1 | **1** |
| PNG 180/192/512/maskable | 4 | 4 | **0** |
| PNG de e-mail | 1 | 0 | **0** |
| splashes do iPhone | 10 | 10 | **0** |
| `manifest-<modulo>.webmanifest` | 1 | 1 | **0** |
| `scripts/build-<modulo>-icons.mjs` | 1 | 2 | **0** |
| **total** | **18** | **18** | **1** |

O único arquivo do Legal é `public/icons/legal.svg`.

### 2.3 A divergência que ainda não aconteceu — e a que já aconteceu

**A que ainda não aconteceu.** Três valores estão escritos **duas vezes**: em
`marca.ts` e em `registry.ts → legal.brand` (`accent: "#468ADD"`,
`iconBorder: "#27466F"`, `panelBg: "#1A2130"`). Hoje concordam. **Nada garante que
continuem concordando** — e como o contraste tem 0,05 de folga, uma divergência aqui
não aparece como "cor errada", aparece como "a balança sumiu no favicon" seis meses
depois, sem ninguém ligar uma coisa na outra.

**A que já aconteceu — no Care, no mesmo arquivo.** `registry.care.color` é `#f5a623`;
`registry.care.mail.accent` e `registry.care.brand.accent` são `#f0a830`. **Dois âmbares
diferentes na mesma ficha.** E `const CARE = "#f0a830"` ainda está escrito à mão dentro
de telas do Care, que não têm um `marca.ts`.

> **Regra que este plano adota:** o Legal tem `marca.ts` e o Care não — nessa peça o
> Legal já está melhor. Então **`registry.ts` importa de `marca.ts`**, e não o
> contrário. Nenhuma tela do Legal escreve `#468ADD` à mão. Nunca.

Isso é a mesma regra da convenção ("se uma coisa muda por módulo, ela é um campo em
`registry.ts` — nunca um `if (care)` dentro de um componente"), com um andar a mais: a
**fonte** do campo do registry é o `marca.ts` do módulo.

---

## 3. O que "espelhar o /care/" significa, item por item

Inventário completo do que o Care tem e o Legal não tem. Medido, não estimado.

### 3.1 Rotas

| Care | Finance | Legal hoje |
|---|---|---|
| `care.login.tsx` | `finance.login.tsx` | — |
| `care.index.tsx` | `finance.index.tsx` | — |
| `care.solicitar-acesso.tsx` | `finance.convite.tsx` | — |
| — | `finance.reset-password.tsx` | — |
| `care.equipamentos`, `care.estrutura`, `care.m.$code` | `_authenticated/finance/*` (21 telas) | `_authenticated/legal/contratos.tsx` + `contratos_.$contratoId.tsx` |
| (seletor dentro do `CareIdentityHeader`) | `_authenticated/finance/selecionar-unidade.tsx` | — |
| (tela de usuários dentro do Care) | `_authenticated/finance/usuarios.tsx` | — |
| — | `_authenticated/finance/perfil.tsx` | — |

**Nota de precisão:** o Care põe as telas *fora* de `_authenticated` (rotas achatadas
`care.*`); o Finance põe *dentro*. As duas formas existem e as duas funcionam. **O que
importa não é achatar as rotas do Legal — é elas pararem de passar pelo guarda do
Finance.** Enquanto estiverem sob o `_authenticated` atual, herdam o `/finance/login`
e o chute para `/care`.

### 3.2 Banco

| Care | Legal hoje |
|---|---|
| `care_user_roles` (papel + unidade + área) | — |
| `care_invites` (15 colunas, com autorização em dois passos) | — |
| `care_access_requests` (pedido de acesso) | — |
| `care_units` | usa `units` do Finance ✔ |
| enum `care_role` | — |
| policies próprias por papel/unidade | uma policy: `admin` do Finance |

⚠️ **A armadilha:** o Care tem **tabela de unidades própria** (`care_units`, id `uuid`).
O Finance usa `units` (id `text`: `rdp`, `ari`, `tai`). E
**`legal_contratos.unit_id` é `text NOT NULL`** — o Legal já está ancorado nas unidades
do **Finance**. Copiar `careUnitStore.ts` sem trocar a tabela aponta o seletor do Legal
para o lugar errado.

**Nota:** `legal_contratos.unit_id` não tem chave estrangeira para `units`. Vale
acrescentar quando o degrau do banco for mexido.

### 3.3 RPCs — a família de acesso do Care

Dezessete funções, que precisam de equivalente ou de decisão explícita de "não precisa":

`care_has_role` · `care_can_access_unit` · `care_can_manage_unit` · `care_can_create_role` ·
`care_role_rank` · `care_role_needs_authorization` · `care_is_admin_or_gg` ·
`care_is_gestao` · `care_is_membro` · `care_actor_ativo` · `care_authorize_invite` ·
`care_deny_invite` · `care_cancel_invite` · `care_mark_invite_sent` ·
`care_accept_invites_for_user` · `care_email_has_account` · `tg_care_finalize_invite`

O Legal hoje tem **treze** funções, e **todas são do worker** (`legal_worker_*` +
`legal_justificativa_ok`). **Nenhuma é de acesso.**

### 3.4 Telas e biblioteca

| Care | Legal hoje |
|---|---|
| `CareIdentityHeader.tsx` (~1.900 linhas, compartilhado com ninguém) | — |
| `CareUnitSelector.tsx` | — |
| `CareLockScreen.tsx` | — |
| `CareViewAsControls.tsx` + `viewAsStore.ts` ("ver como") | — |
| `careUnitStore.ts`, `useCareIdentity.ts` | — |
| `lib/care/access.functions.ts`, `accessRequests.ts`, `invite.functions.ts` | — |
| — | `LegalMark.tsx`, `LegalMarcaBotao.tsx`, `ImportarContratoPanel.tsx`, `marca.ts` |

⚠️ **O `CareIdentityHeader` não deve ser copiado.** São ~1.900 linhas escritas para um
módulo só. Copiá-lo cria o quarto caso do erro que a convenção nomeia ("tela copiada em
vez de compartilhada, e as cópias divergindo"). O caminho é **extrair um cabeçalho
compartilhado** que leia a ficha do módulo no registry — e essa extração paga o Care, o
Finance e o Human junto.

### 3.5 E-mail

O construtor **já é compartilhado**: `src/lib/shared/inviteEmail.ts` lê
`ModuleMailTheme` do registry. O Legal precisa preencher `mail` (28 campos: remetente,
logo, fonte, sete fundos, bordas, acento, textos, `explain`, `scopeWording`,
`subjectPrefix`) e ter chave própria no Resend — **o Finance ainda usa a do Care**, e a
convenção já registra isso como pendência. **O Legal não deve nascer com o mesmo
problema.**

---

## 4. A ordem que eu proponho

Ela **não** é a ordem do pedido dele, e a razão está no §1: a identidade sozinha não
destrava nada, e a tela de login sem o banco é fachada.

### Degrau 0 — o aditivo depois do contrato *(pequeno, independente, entrega valor hoje)*

Detalhado na §5. **Metade já existe.** Não depende de nada dos outros degraus.

### Degrau 1 — fechar a identidade *(material, não decisão)*

- `scripts/build-legal-icons.mjs` gerando 180/192/512/maskable a partir de `legal.svg`
- `public/manifest-legal.webmanifest` com `start_url` e `scope` em `/legal`
- dez splashes do iPhone
- PNG do e-mail
- preencher `appleIcon`, `manifest`, `splashPrefix` no registry
- **e a regra da §2.3:** `registry.legal.brand` passa a importar de `marca.ts`

**Custo:** baixo. **Destrava:** o app instalável e a barra de status certa. Pode rodar em
paralelo com o Degrau 2 — não se cruzam.

### Degrau 2 — papéis, convites e acesso *(é ele que abre o módulo)*

**Decidido em 31/08: apenas `admin` por enquanto.** Isso encolhe o degrau bastante —
some a hierarquia de papéis, some a autorização em dois passos do Care
(`requires_authorization`, `care_can_create_role`, `care_role_rank`,
`care_role_needs_authorization`, `care_authorize_invite`, `care_deny_invite`), e a
família de dezessete funções da §3.3 cai para umas cinco.

```sql
create type legal_role as enum ('admin');   -- ALTER TYPE ... ADD VALUE quando crescer

create table legal_user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role legal_role not null,
  unit_id text,          -- null = todas as unidades. A coluna nasce hoje porque
                         -- acrescentá-la depois obriga a reescrever as policies.
  created_at timestamptz not null default now(),
  created_by uuid
);
```

- `legal_invites` — convite por e-mail + link copiável, sem o passo de autorização
- `legal_access_requests` — **provavelmente não precisa hoje.** No Care ele existe porque
  um técnico bipa o QR de uma máquina e pede acesso na hora. No Legal não há esse
  caminho: quem entra, entra por convite. **Fica de fora até alguém precisar.**
- **reescrever as seis policies** para `legal_pode(auth.uid())` — a função única da
  §1.2.1, que hoje responde "é admin do Legal **ou** admin do Finance"

⚠️ **Este é o degrau perigoso.** Trocar a policy errado tranca o Gustavo fora dos
próprios contratos — e como `legal_user_roles` nasce **vazia**, uma policy que só
pergunte pelo papel do Legal tranca **todo mundo, inclusive ele**, no instante em que
subir. Regra, em três tempos:

1. `legal_pode()` criada com a porta do Finance dentro, e a policy nova **ao lado** da
   antiga;
2. a primeira linha de `legal_user_roles` inserida (ele, admin) e conferida em tela;
3. só então a policy antiga sai.

**Nunca as três no mesmo passo.**

### Degrau 3 — as telas

- `/legal/login` (com `brand`, que já existe)
- `/legal` → seleção de unidade
- cabeçalho de identidade **compartilhado** (§3.4), com troca de unidade, meu perfil,
  ver como, sair
- `/legal/usuarios`, `/legal/convite`
- **tirar as rotas do Legal de baixo do guarda do Finance**

### Degrau 4 — contratos por unidade, por categoria e por posição

- filtro por unidade na lista (o dado já está em `unit_id`)
- categoria de contrato: **a coluna `perfil` já existe** e hoje vale `locacao` nas duas
  cadeias
- as três posições dentro de Locação, detalhadas na §6

---

## 5. Degrau 0 — "o aditivo só depois do contrato"

### 5.1 O que já existe

| trava | onde | o que garante |
|---|---|---|
| `podeEnviar(papeis)` | `upload.ts` | uma remessa nova só sai com pelo menos um arquivo marcado **Contrato** |
| `papelPadrao(i, temContratoVivo)` | `upload.ts` | cadeia nova: o primeiro é Contrato, o resto Aditivo. Cadeia existente: tudo é Aditivo |
| `legal_documentos_principal_uq` | banco (índice único parcial) | **um** `papel='contrato'` por cadeia |
| `decidirDepoisDaRemocao` → `semContratoPrincipal` | `upload.ts` | apagar o contrato de uma cadeia que ainda tem aditivos marca a pendência |
| `mensagemSeContratoPrincipalDuplicado` | `upload.ts` | erro em português quando o segundo contrato é recusado |

### 5.2 O que falta — e é mais fundo do que "ordem de upload"

**A cadeia é entregue ao leitor em ordem de chegada, não em ordem de documento.**

```sql
-- legal_worker_texto_da_cadeia
order by d.ordem, p.pagina
```

E `ordem` vem de `proximaOrdemDe` = `max(ordem) + 1`. Puro carimbo de chegada.

Consequências, todas silenciosas:

1. **Um aditivo enviado antes do contrato fica na frente dele** no texto que o modelo lê.
   Nada impede: basta trocar o papel no seletor, ou enviar o aditivo primeiro numa cadeia
   que já existe por outro caminho.
2. **Dois aditivos ficam na ordem em que subiram**, não na ordem das datas deles. Com dois
   aditivos que mexem na mesma cláusula, quem manda é quem foi arrastado por último —
   e não quem é mais recente no papel.
3. **Nada exige que o aditivo seja posterior ao contrato.** Um aditivo datado antes entra
   sem um pio.

**É exatamente o caso da ACADEMIA:** o aditivo concedeu um escalonamento no lugar de
mais um mês de carência, e a data dele é o que decide qual cláusula vale. Hoje o sistema
não sabe qual documento é mais novo — só sabe qual chegou depois.

### 5.2.1 Não é hipótese: já está errado na cadeia conferida

Medido no banco em 31/08:

| cadeia | documento | papel | **ordem** | páginas | data do fecho |
|---|---|---|---|---|---|
| ACADEMIA | `Aditivo - RDP.pdf` | aditivo | **1** | 5 | São Paulo, **05 de maio de 2025** |
| ACADEMIA | `Contrato Locacao - RDP.pdf` | contrato | **2** | 18 | São Paulo, **01 de novembro de 2024** |

> **O aditivo é `ordem 1` e o contrato é `ordem 2`.** A cadeia que produziu
> "4 de 4 conferem" foi entregue ao modelo **de trás para a frente**: cinco páginas de
> aditivo de maio/2025, depois dezoito páginas de contrato de novembro/2024.

A cronologia real está certa (o aditivo **é** posterior). O que está errado é a ordem em
que o leitor recebe o texto — e é a única cadeia com dois documentos que existe hoje.

### 5.2.2 Onde a data mora, medido

A data do documento **não é a primeira data do texto**. Medida página a página nos dois
documentos da ACADEMIA:

| documento | o que uma busca ingênua acharia | o que é a data do documento |
|---|---|---|
| contrato (18 pág.) | pág. 1: *"8 de agosto de 1961"* — transcrição do imóvel | pág. **17**: **"São Paulo, 01 de novembro de 2024"** |
| | pág. 2: `11/11/2024` — início da carência | |
| | pág. 6: `22/02/2025` · pág. 15: *"09 de dezembro de 2009"* | |
| aditivo (5 pág.) | pág. 1: `01/11/2024` — referência ao contrato original | pág. **3**: **"São Paulo, 05 de maio de 2025"** |

**"Primeira data do documento" devolveria 1961.** O sinal que funciona é o **fecho** —
`São Paulo, <data>`, logo antes das assinaturas. Ele apareceu **uma vez em cada
documento**, e certo nos dois.

**Consequência para o Degrau 0:** o leitor é ensinado a extrair *a data do fecho*, com
página e trecho como qualquer outro campo (regra D4). Não é `regex` no worker; é campo
citado, sujeito às mesmas travas.

### 5.3 O que o Degrau 0 faz

- **`legal_documentos.data_documento date`** — a data do próprio papel, lida pelo leitor
  **com citação** (regra D4: sem citação, não grava)
- a cadeia passa a ser ordenada por **`papel` (contrato primeiro) → `data_documento` →
  `ordem`**, com `ordem` só como desempate
- **recusar** aditivo com `data_documento` anterior à do contrato, com frase em português
  que diz qual é qual
- fechar o caso da cadeia nascida só com aditivo (hoje `podeEnviar` cobre a remessa nova;
  falta a cadeia que perde o contrato e recebe aditivo novo depois)

**Não depende de nenhum outro degrau.** Toca `upload.ts`, uma função do banco e uma
coluna nova.

---

## 6. Primário / Secundário / Extra — decidido em 31/08

> *"Dentro do campo de locação, em categorias de contrato, após selecionar a unidade
> teremos a locação primária, que sempre será para a academia caso o imóvel não seja
> próprio. Então teremos **primário** (selecionar / academia (padrão) / estacionamento /
> outro (descreva)) e **secundário** (selecionar / estacionamento (padrão) / outro
> (escrever)). E ter uma opção para um **campo extra** de locação também por descrição,
> onde também é possível anexar os contratos."*

**São contratos separados, um por posição.** O esquema continua **um-para-um**: cada
posição tem a sua própria cadeia, os seus próprios documentos e o seu próprio cadastro
no Finance. Nada da conciliação muda. É o caminho de horas, não o de semanas.

### 6.1 A caminhada na tela

```
unidade (rdp · ari · tai)
  └── categoria de contrato  →  Locação   (outras categorias virão depois)
        ├── Primário    · academia (padrão) | estacionamento | outro (descreva)
        ├── Secundário  · estacionamento (padrão) | outro (descreva)     [opcional]
        └── Extra       · só descrição                                   [opcional]
```

Cada posição abre a mesma coisa que a locação abre hoje: anexar contrato, aditivo e
anexo; ler; conferir; conciliar com o Finance.

### 6.2 A separação que o desenho exige

> **Posição ≠ tipo.** Ele disse explicitamente que o **primário** pode ser
> *estacionamento*. Então "qual a posição na hierarquia" e "o que é o imóvel" são
> **duas colunas**, não uma.

A regra por trás disso, na frase dele: *"a locação primária sempre será para a academia
**caso o imóvel não seja próprio**"*. Onde o prédio da academia é próprio e só o
estacionamento é alugado, o primário **é** o estacionamento. O padrão da tela é
academia; o padrão não é a regra.

```sql
alter table legal_contratos
  add column posicao   text,   -- primario | secundario | extra
  add column tipo      text,   -- academia | estacionamento | outro
  add column descricao text;   -- obrigatória quando tipo = 'outro'

-- "outro" sem descrição é uma linha que ninguém consegue ler depois
check (tipo <> 'outro' or length(btrim(descricao)) >= 3)

-- um primário e um secundário vivos por unidade e categoria; extras à vontade
create unique index legal_contratos_posicao_uq
  on legal_contratos (unit_id, perfil, posicao)
  where posicao in ('primario','secundario') and status <> 'arquivado';
```

**Por que extras sem limite:** ele disse "um campo extra", no singular, mas "outro
(descreva)" é a categoria que sempre multiplica — depósito, sala, antena, um segundo
estacionamento. Um é caso particular de N, e N não custa nada a mais aqui: basta a
unicidade não alcançar `extra`. Se ele quiser travar em um só, é uma linha.

### 6.3 O que isso deixa em aberto — e é pequeno

A posição **Extra** pode não ter cadastro no Finance (um contrato de depósito que não
virou linha do DRE). `legal_contratos.extra_id` **já é nulo permitido**, então a cadeia
existe, é lida e é conferida — só não tem com o que conciliar. A ficha precisa dizer
isso em vez de mostrar placar vazio. **É acabamento de tela, não esquema.**

### 6.4 O que o banco já garantia, e continua garantindo

```sql
-- um contrato vivo por cadastro, garantido por índice único
CREATE UNIQUE INDEX legal_contratos_extra_vivo_uq
  ON legal_contratos (extra_id)
  WHERE extra_id IS NOT NULL AND status <> 'arquivado';
```

`legal_contratos.extra_id` → `extras.id`. **Uma cadeia ↔ um cadastro**, e o índice
impede o resto. A decisão de 31/08 **mantém** essa garantia — é justamente por ela ficar
de pé que o custo é baixo.

E é o que o Rio das Pedras já mostra hoje: **duas cadeias, dois contratos, dois
cadastros** (ACADEMIA e ESTACIONAMENTO). A estrutura nova dá nome ao que já existe —
`primario/academia` e `secundario/estacionamento` — em vez de refazê-lo.

### 6.5 O que a decisão evitou

A outra leitura possível era um contrato só cobrindo os dois cadastros. Ela exigiria
tabela de ligação um-para-muitos, a saída do `extra_vivo_uq`, e reescrita de
`veredito.ts`, `comparacao.ts`, `correcao.server.ts` e `LegalMarcaBotao.tsx` — que hoje
comparam **um** contrato com **um** cadastro e passariam a ter de dizer qual valor vale
para qual. Os 8 campos conferidos da ACADEMIA e os 3 degraus do ESTACIONAMENTO seriam
reinterpretados. **Era o item mais caro deste documento inteiro, e ele saiu da lista.**

---

## 7. As travas que valem em todos os degraus

- **As três regras do leitor (D4):** todo campo carrega citação; sem citação, não grava;
  **o modelo só lê o que está impresso — quem calcula é o código determinístico.**
- **Mês é 0-indexed em todo o M4** (janeiro = 0). Fronteira entre coluna-mês e coluna-data
  (`YYYY-MM-DD`) convertida por fatia de string — **nunca `new Date(s)`**.
- **A vigência de um cadastro marca os meses do PAGAMENTO**, não os da ocupação
  (22/08, reafirmada em 26/08).
- **O fundo do quadrado do ícone é parte da marca.** 0,05 de folga sobre o mínimo AA.
- **Nada de `if (modulo)` em componente** — campo no registry, com a fonte em `marca.ts`.
- **Nenhum degrau publica em produção sem ele mandar, no momento.**
- **Policy nova ao lado da antiga**, testada, antes de a antiga sair.

---

## 8. O que este documento **não** faz

Nada foi implementado. Nenhuma tabela, coluna, policy, rota ou arquivo foi criado ou
alterado para escrever este plano — só leitura do código e do banco.

**As três perguntas que estavam abertas foram respondidas em 31/08** (módulo inteiro ·
só `admin` · posições separadas). Nada mais está travando o desenho.

Fica **uma** dúvida pequena, que não bloqueia nada e pode ser respondida quando a tela
existir: **quantos "extras" por unidade?** Este plano assume vários (§6.2); travar em um
é uma linha de índice.

**A ordem que eu executo, salvo ele dizer outra:**

| | degrau | depende de | tamanho |
|---|---|---|---|
| 1º | **Degrau 0** — a data do documento na cadeia | nada | pequeno |
| 2º | **Degrau 1** — material da identidade | nada | pequeno |
| 3º | **Degrau 2** — `legal_user_roles`, `legal_pode()`, as seis policies | nada | médio, **perigoso** |
| 4º | **Degrau 3** — `/legal/login`, seleção de unidade, cabeçalho compartilhado | Degrau 2 | grande |
| 5º | **Degrau 4** — unidade · categoria · posição | Degraus 2 e 3 | médio |

Os Degraus 0 e 1 não se cruzam com nada e podem ir juntos.

**Nenhum degrau publica em produção sem ele mandar, no momento.**

