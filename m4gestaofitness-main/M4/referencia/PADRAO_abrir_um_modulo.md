---
tipo: referencia
area: metodo
---

# Padrão de criação de módulo M4 — documento vivo

**Nascido em 31/08/2026**, durante a abertura do **M4 Legal**, destilado do que o Care e o
Finance já ensinaram e do que o Legal está ensinando agora.

> **Este documento é para ser atualizado.** Cada módulo novo acrescenta o que aprendeu e
> corrige o que estava errado aqui. Quem abrir o **Human** ou o **Supply** começa por ele.

**Ele não substitui a `CONVENCAO_modulos.md`.** Aquela diz **o que** todo módulo tem que ter —
os sete itens, decididos em 11/08. Esta diz **como** e **em que ordem** se constrói, e o que já
custou caro.

---

## 1. A regra que governa tudo

> **Se uma coisa muda por módulo, ela é um campo em `src/lib/modules/registry.ts` — nunca um
> `if (modulo)` dentro de um componente.**

Isso é da convenção de 11/08. O Legal acrescentou **um andar**:

> **A fonte do campo do registry é o `marca.ts` do módulo.**

Sem esse andar, a cor existe em dois lugares e as cópias divergem. Não é hipótese: no
`registry.ts` de hoje, `MODULES.care.color` é `#f5a623` e `care.mail.accent` é `#f0a830`.
**Dois âmbares na mesma ficha, do mesmo módulo.**

---

## 2. Antes de escrever qualquer coisa: descobrir o que já é genérico

Foi a maior economia do Degrau 1 do Legal, e quase passou batido. O M4 Legal estava sem app
instalável, sem ícone, sem splash e sem e-mail — e a razão **não era falta de código**. Era
**três campos `null`** na ficha.

**Medido em 31/08, já genérico e pronto para qualquer módulo:**

| peça | o que ela já faz sozinha |
|---|---|
| `src/server.ts` | `<title>`, `apple-mobile-web-app-title`, `og:title`, `theme-color`, `apple-touch-icon`, `manifest` e os **dez** `apple-touch-startup-image` — tudo lido da ficha |
| `src/lib/shared/inviteEmail.ts` | o e-mail de convite **inteiro** — moldura, cabeçalho, corpo, botão, link de socorro, rodapé — a partir de `ModuleMailTheme` |
| `src/lib/modules/registry.ts` | a ficha: `ModuleDef`, `ModuleBrand`, `ModuleMailTheme`, `moduleForPath`, `IOS_SPLASH_SIZES` |

**A regra que sai disso:**

> **Antes de construir, procure a peça genérica. Se ela existir, o trabalho é preencher ficha e
> gerar arquivo — não escrever código.**

E o contrário também: **o que não é genérico e deveria ser** precisa ser nomeado antes de
alguém copiar.

| peça | estado, medido em 31/08 |
|---|---|
| o cabeçalho do módulo | **não compartilhado e ainda partido em dois**: o `CareIdentityHeader.tsx` (1.897 linhas) devolve só o grupo da direita; a barra em si — fundo, marca, unidade, sino — está escrita dentro de `care/equipamentos.tsx` |
| a paleta do Care | duplicada em telas (`const CARE = "#f0a830"`) e já divergente do registry |
| o assistente de IA | 29 arquivos em `src/lib/finance/ia/` + 5 componentes, escrito para um módulo |

---

## 3. A ordem dos degraus, e a razão de cada precedência

```
0 · a dívida pequena e independente do domínio
1 · identidade            ← toda tela carrega
2 · papéis, acesso, policies ← sem isso, a tela nova é fachada
3 · telas                 ← prototipar antes de construir
4 · o domínio do módulo
```

**Por que a identidade vem primeiro.** Toda tela carrega. Sem ela, cada tela nova inventa a
sua, e depois divergem. Foi a intuição do Gustavo em 31/08 e ela está certa.

**Por que o acesso vem antes das telas.** Um `/modulo/login` construído antes das policies é
**fachada**: a pessoa entra pela porta com a marca certa e recebe zero linha de todas as
tabelas, porque a policy continua perguntando por outra coisa. Medido no Legal: as seis
policies perguntavam `has_role(auth.uid(), 'admin'::app_role)` — o papel do **Finance**.

**Por que o Degrau 0 existe.** Quase sempre há uma dívida do domínio que é pequena,
independente de tudo e entrega valor sozinha. No Legal foi a data do documento na cadeia.
Fazê-la primeiro dá um resultado antes do trabalho grande começar.

---

## 4. Degrau 1 — identidade

**Decidir olhando, não lendo.** Precedente que funcionou duas vezes: a identidade do Legal foi
decidida em cima de um simulador (25/08) e o padrão visual do Orion em cima de um mockup
aprovado (12/08). **O documento vem depois, registrando o que foi aprovado.**

**A ordem dentro do degrau:**

1. `src/lib/<modulo>/marca.ts` — cor, fundo, borda, nome, traço. **A fonte.**
2. `registry.ts` **importa** de lá (§1).
3. O material, por script — nunca à mão:
   - `scripts/build-<modulo>-icons.mjs` → 180, 192, 512, maskable-512, logo do e-mail (88px)
   - `scripts/build-<modulo>-splash.mjs` → os 10 tamanhos de `IOS_SPLASH_SIZES`
   - os 4 fundos sólidos do e-mail, se o e-mail for escuro (§4.2)
   - `public/manifest-<modulo>.webmanifest`
4. Preencher na ficha: `appleIcon`, `manifest`, `splashPrefix`, `mailFrom`, `mail`.

**Conta de referência:** Care 18 arquivos de imagem, Finance 18. Um módulo sem eles tem 1.

### 4.1 A trava de contraste

Toda identidade escura tem uma. No Legal: `#468ADD` sobre `#1A2130` dá **4,55:1**, apenas
**0,05** acima do mínimo AA. **O fundo do quadrado deixou de ser detalhe de superfície e virou
parte da marca.** Registre a folga no `marca.ts`, em comentário, ou alguém clareia o fundo por
estética e o símbolo some do favicon seis meses depois.

### 4.2 Os fundos do e-mail

O Outlook ignora `background-color` em `<td>`. Uma moldura escura sem imagem de fundo chega
**branca** lá. É por isso que o Care tem `public/wa/email-bg-*.png`: PNGs de uma cor só,
repetidos. Módulo com `dark: true` precisa dos quatro (página, painel, cabeçalho, rodapé).

### 4.3 Quem assina o e-mail

> **Quem assina é o módulo. No rodapé, a empresa que o faz.**

Na caixa de entrada o remetente é **M4 Care**, **M4 Finance** ou **M4 Legal**, cada um com o seu
endereço (`care@`, `finance@`, `legal@`). Dentro, o cabeçalho mostra a marca e a cor do módulo, e
o rodapé assina **M4 Gestão Fitness** — a empresa aparece uma vez, onde é assinatura e não
identidade.

**A razão é a convenção que governa tudo:** *todo módulo M4 é um produto inteiro, não uma aba de
um produto* (`CONVENCAO_modulos.md`, 11/08). Um produto assina o próprio e-mail. Um módulo que
assina com o nome da empresa está se apresentando como aba.

**O `footerText` não segue o remetente.** Nos três módulos ele continua `"M4 Gestão Fitness"`.
Isso é proposital, não sobra: fora, quem assina é o produto; no rodapé, a empresa.

#### O que este parágrafo dizia até 31/08 à noite, e por que virou

Este item nasceu com a regra **invertida** — "fora do e-mail quem assina é a empresa" —, e o
argumento era o reconhecimento: *quem recebe um convite do M4 Legal nunca ouviu falar em "M4
Legal"; da empresa já ouviu; remetente que a pessoa não reconhece vira spam.*

O argumento é mais fraco do que parecia, por três motivos que a inversão deixou claros:

1. **A caixa de entrada mostra remetente e assunto juntos.** O assunto já diz *"Você foi
   convidado para o M4 Legal"* — o reconhecimento não depende do nome do remetente sozinho.
2. **O endereço acompanha o nome.** `legal@m4gestaofitness.com.br` carrega a empresa em toda
   linha de remetente, com ou sem o nome dela na frente.
3. **Convite não chega frio.** Quem recebe foi convidado por alguém que conhece, e em geral
   sabe que o convite vem.

Contra isso pesa a convenção, que é a regra mais antiga e mais cara do M4. **Então quem estava
fora do padrão era o Care**, não o Finance e o Legal — o inverso do que este item dizia. O Care
passou a assinar como módulo; os outros dois não mudaram.

**Como o erro apareceu:** levantado em 31/08 pelo Gustavo, olhando a caixa de entrada — "o Care
vem com título do M4 Gestão Fitness, o Finance e o Legal deviam ter também". Eu escrevi o item e
o prompt padronizando pela empresa. Ele então perguntou *"tem como deixar o nome do remetente
por módulo então? não sabia"* — e a pergunta expôs que eu tinha padronizado pelo que já existia
em maioria, sem checar contra a convenção. **Uniformizar não é o mesmo que seguir o padrão:** os
três estarem iguais não diz nada sobre estarem certos.

**O defeito real, que sobrevive à inversão:** o remetente do Finance estava escrito **duas
vezes** — `FINANCE_FROM` em `send.server.ts` e `registry.finance.mail.from` —, com dois caminhos
de envio lendo fontes diferentes, iguais por coincidência. Esse era o achado que importava, e ele
não dependia de qual nome ganhasse.

### 4.4 Duas escolhas do e-mail que sempre voltam

- **`linkColor` não é o acento.** O acento é para o botão, que tem fundo. Link é texto puro
  sobre painel escuro e precisa de mais luz. Care: `#c99a3f` contra acento `#f0a830`.
- **Chave própria no Resend.** O Finance tem remetente próprio mas **usa a chave do Care** —
  a convenção já registra isso como dívida. Um módulo novo não deve nascer com ela: problema
  de reputação num módulo derruba o outro.

---

## 5. Degrau 2 — papéis, acesso e policies

**O degrau perigoso.** É onde se tranca o dono fora do próprio sistema.

1. `create type <modulo>_role as enum (...)` — **enum, não texto.** Papel novo entra com
   `ALTER TYPE ... ADD VALUE`, sem tocar em policy.
2. `<modulo>_user_roles` com **`unit_id` desde o primeiro dia**, nula = todas as unidades.
   Mesmo com um papel só. Acrescentá-la depois obriga a reescrever todas as policies que já
   existirem.

   ⚠️ **O TIPO dessa coluna vem do dado do módulo, não do Care.** Existem **dois universos de
   unidade** no mesmo banco: `units(id text)` — `rdp`, `ari`, `tai` — que é o do Finance, e
   `care_units(id uuid)`, que é o do Care. O Legal grava `legal_contratos.unit_id` como
   **text**, porque escreve correção no Finance. Copiar `care_user_roles` como está daria uma
   coluna `uuid` que **jamais casaria com contrato nenhum** — e o erro só apareceria na
   primeira policy por unidade, meses depois. Olhe a coluna de unidade das tabelas do próprio
   módulo antes de escrever a tabela de crachás.
3. `<modulo>_invites` — convite por e-mail com link copiável.
4. **UMA função** `<modulo>_pode(uid)`, não a condição repetida em cada policy.

### 5.1 A porta dos fundos, e por que ela fica

O Care mantém o admin do Finance no topo da própria hierarquia:

```sql
-- care_is_admin_or_gg
has_role(_uid, 'admin'::app_role) OR EXISTS(... role = 'gerente_geral')
```

**Não é descuido.** A tabela de papéis do módulo **nasce vazia** — uma policy que só pergunte
pelo papel do módulo tranca todo mundo no instante em que sobe. A porta fica, **numa função
nomeada, escrita para ser apagada um dia.**

### 5.2 A troca das policies, em três tempos

1. `<modulo>_pode()` criada, e a policy nova **ao lado** da antiga;
2. a primeira linha de papel inserida e **conferida em tela**;
3. só então a policy antiga sai.

**Nunca as três no mesmo passo.**

### 5.3 O que o Degrau 2 do Legal ensinou, medido em 31/08

**Virou quatro tempos, não três.** Com seis papéis, as 7 policies viraram 17 e o tempo 1
acumulava enum + tabela + 10 funções + 17 policies num prompt só. O corte extra é de graça e
paga: depois das fundações dá para **chamar cada função e ler o booleano** antes de qualquer
policy depender dela. Função errada aparece como `false` num `select`, não como tela em branco.

| tempo | o que | quem |
|---|---|---|
| 1 | enum, tabela, funções, chaves estrangeiras | prompt |
| 2 | o primeiro crachá, inserido à mão | você |
| 3a | as policies novas **ao lado** das antigas | prompt |
| 3b | as antigas saem | prompt |

**A medição que libera o tempo 3b**, e que vale mais que qualquer relatório:

- conte o que o admin vê **usando só a regra nova** (chamando `pode_unidade` linha a linha).
  Se der igual ao que ele vê hoje, derrubar as antigas não tira nada;
- e pergunte se **o crachá sozinho basta**, tirando a porta dos fundos da conta. Se a resposta
  vier `true` só por causa da porta, o dia em que ela for apagada leva o acesso junto — e isso
  não aparece medindo só o resultado final, que dá `true` pelos dois caminhos.

**Conferir não é escrever, e a diferença é técnica.** Policy é **por linha**, não por coluna, e
pelo PostgREST todo mundo chega como o mesmo usuário do banco — então nem permissão de coluna
discrimina papel. Dar `update` numa tabela para alguém conferir dá junto o poder de reescrever
**tudo** na linha, inclusive o valor lido e a citação que o sustenta. **Papel que só pode mexer
em algumas colunas é função `security definer`, nunca policy.**

**Ausência de policy é regra, e tem de estar comentada.** No Legal: `legal_paginas` sem
escrita nenhuma (o texto da página é a prova da citação), `legal_correcoes` sem `delete`
(livro-caixa se desfaz, não se apaga), `legal_campos`/`legal_faixas` sem `insert` nem `delete`
(nascem e morrem pelo worker). Sem o comentário, daqui a um ano isso parece esquecimento e
alguém "conserta".

**Cascata não passa por policy.** Apagar o pai leva os filhos pelas chaves estrangeiras mesmo
sem policy de `delete` na tabela filha. Isso é o que permite os buracos acima.

**O worker é imune a tudo isto** — e vale medir antes de temer: as 13 funções `legal_worker_*`
são `security definer`, e o papel `worker_banco` **não** tem `bypassrls` nem precisa. Nenhuma
mudança de policy pode derrubar a leitura.

---

## 6. Degrau 3 — telas

**Prototipar antes de construir.** O protótipo do Legal (31/08) mudou três decisões antes de
existir uma linha de código, e uma delas — a visão consolidada da unidade — não estava no
pedido original.

**O inventário mínimo:** `/login` · seleção de unidade · cabeçalho de identidade · usuários e
convites · meu perfil · **e a tela de quem não tem papel no módulo**.

Essa última quase sempre falta no pedido e é a primeira que uma porta nova expõe: no Legal,
quem não tem papel do Finance é hoje **redirecionado para o Care**, ou seja, alguém do
jurídico cai numa tela de manutenção de esteira.

### 6.1 O que copiar do Care, e o que não

**Copiar a estrutura**, que é boa e conhecida: linhas divididas dentro de um container só
(não cartões soltos), quadrado de 46px à esquerda, seta à direita; a unidade na barra como
**texto simples com um fio antes** — não pílula, não botão; o menu do avatar com seções que
expandem **no lugar**, uma por vez, com ✓ na cor do módulo; o padrão **"em breve"** apagado
para o que ainda não existe.

**Não copiar onde o uso difere.** No Care a "Frente" mora no menu porque o técnico troca de
contexto dezenas de vezes por dia, de pé, com o celular. Um clique a mais lá custa caro. Num
módulo usado algumas vezes por mês, sentado, o mesmo clique é barato — e paga uma tela de
visão consolidada que não existiria. **Fidelidade que ignora o uso é a fidelidade errada.**

### 6.2 O chrome é neutro; o módulo é o acento

O popover do menu é **escuro e neutro** nos três módulos. Quem carrega a cor do módulo é só o
✓ da opção escolhida. Chrome compartilhado não é lugar de identidade.

#### 6.2.1 ⭐ E o chrome também não carrega os DESTINOS de outro módulo

Este item nasceu de cor. **A medição de 01/09 mostrou que o problema maior era outro, e pior:
o cabeçalho compartilhado levava para dentro do Finance a partir de qualquer módulo.**

O `AppShell` troca ícone e nome conforme a rota — `moduleForPath(pathname) ?? MODULES.finance` —,
então a barra dizia "M4 Legal". Mas o **menu do usuário** tinha os destinos escritos à mão:

```tsx
<Link to="/finance/usuarios">  <Link to="/finance/unidades">
<Link to="/finance/congelamento">  <Link to="/finance/integracao-banco">
```

**De dentro do M4 Legal, "Administração → Usuários" abria `/finance/usuarios`.** E como
`hideTabs = !isFinanceModule` apagava as abas fora do Finance, **não existia caminho nenhum**
para a tela de usuários do próprio módulo — só digitando a URL.

> **O menu do usuário é campo da ficha: `MODULES.<modulo>.menu`.** É a mesma regra que já vale
> para cor, ícone, manifesto e e-mail — *se muda por módulo, é campo no registry, nunca
> `if (modulo)` dentro do componente* —, e o cabeçalho era o último lugar que a desobedecia.

**Cor emprestada confunde; destino emprestado leva embora.** O segundo é pior, e passou
despercebido porque a barra parecia certa.

**O que fica na ficha e o que fica no shell:**

| na ficha (`menu`) | no shell, para sempre |
|---|---|
| os itens do módulo: `to`, `label`, `icon`, `nivel`, `grupo` | `Meu perfil` e `Sair` — são do aplicativo |
| | o que abre **diálogo com estado** (ex.: "Ver como investidor"), que não é link |

⚠️ **O que é do Finance fica gated por `isFinanceModule`, não por papel.** "Trocar unidade"
mexia no `usePeriod()` dentro do Legal — estado do Finance que as telas do Legal ignoram: um
controle que não fazia nada. Controle que não faz nada é pior que controle ausente.

⏳ **Dívida conhecida, deixada por escrito em vez de improvisada:** o `nivel` do item hoje é
`admin_app` (papel global) ou `modulo` (qualquer um dentro do módulo). O certo é **o crachá do
módulo** — mas isso exige o shell saber consultar `<modulo>_direcao`, e é passo separado.
Enquanto não existe, a tela é que recusa.

### 6.3 Cor emprestada é o erro mais fácil de cometer

**Âmbar dentro do Legal empresta a identidade do Care.** `#f0a830` é o acento dele. Aconteceu
em 31/08 num badge de "11 para reconferir" — e nem era alarme, era contagem de tarefa. O
próprio Care usa **neutro** para isso (o card "A FAZER · 126").

> **Todo módulo precisa saber o que é atenção, o que é erro e o que é tudo certo** — senão
> cada tela inventa a sua. A do Legal **não existia** (a decisão de 25/08 cobriu só cor, fundo
> e borda), e a falta apareceu duas vezes em 31/08.

#### A resposta, medida em 01/09: o módulo NÃO ganha paleta própria

> **Semântica é chrome; identidade é acento.** Atenção, erro e tudo-certo são **iguais em todos
> os módulos**; o que muda por módulo é o acento. O módulo não define cores — define o que cada
> estado **significa** nele.

| estado | token do aplicativo | exemplo no Legal |
|---|---|---|
| tudo certo | `--positive` `#4cc38a` | valor confere · campo conferido |
| **precisa de gente** | `--warning` `#ffc24a` | devolvido · confiança média · "não sei" |
| **a máquina falhou** | `--destructive` `#f26d4f` | OCR com erro · leitura que não voltou |
| identidade | o acento do módulo | **ação** — botão, link, marca. **Nunca estado.** |

⭐ **A linha entre os dois primeiros: âmbar é trabalho para uma pessoa; coral é falha do
sistema.** Devolução é âmbar porque alguém tem de agir; OCR quebrado é coral porque ninguém
errou.

**Três coisas que a medição achou, e que valem para qualquer módulo novo:**

1. ⭐ **A superfície de teste é onde o pixel é pintado, não onde a marca mora.** Eu media o
   contraste do Legal contra `#1A2130` — que é o quadrado do **ícone**, não o fundo das telas.
   As telas rodam no neutro do aplicativo (`#0c0d10` · `#141518` · `#1d1f24`). Contra a
   superfície errada, todas as contas dão errado.
2. ⛔ **`--primary` é `#b51f14` e é o padrão do aplicativo inteiro** — a cor de um módulo
   servindo de padrão global, e reprovada como texto: **2,76** no cartão. **Nunca
   `text-primary`** em módulo nenhum; ele é fundo de botão com texto claro.
3. ⚠️ **Acento perto do piso é dívida silenciosa.** O azul do Legal dá **4,66** sobre
   `#1d1f24` — 0,16 acima de AA. **Escurecer qualquer superfície obriga a refazer a conta**, e
   quem escurece raramente lembra. Registre a folga junto do valor, no `marca.ts`.

Detalhe completo em `M4/Legal_Paleta_Semantica_2026-09-01.md`.

### 6.4 ⭐ A tela de carregamento é do módulo — e faltava neste checklist

Achada pelo Gustavo em 01/09, abrindo o Legal no celular: a espera mostrava
**"M4 · GESTÃO FITNESS · Carregando…"**. O Finance tem a dele (`LoadingSplash`, o gráfico que se
desenha) e o Care tem a dele (`CareSplash`, a chave que pulsa). **O Legal não tinha, e ninguém
percebeu porque este documento não pedia.**

> 🔴 **É irmã da armadilha 14.** Lá era tela que ninguém alcança; aqui, **tela que todo mundo vê
> e ninguém especificou** — a primeira coisa que a pessoa enxerga do módulo.

**Onde ela é escolhida — e o último `if (modulo)` do projeto.** O `BootSplash`, dentro do
`src/routes/__root.tsx`, decidia por caminho escrito à mão (`path.startsWith("/care/")`,
`FINANCE_PREFIXES`), e tudo o que não casava caía no `NeutralSplash`. Passa a ser
`moduleForPath(path)` sobre um **mapa no shell** — mesma forma do `MENU_ICONS` que o §6.2.1
criou no `AppShell`: o nome mora na ficha, a peça mora no shell.

⚠️ **Duas coisas que o mapa não pode perder:** o caso especial de `/auth?care_invite=…`, que é
aceite do Care num caminho que não é de módulo; e o `NeutralSplash` como padrão de tudo que não
é módulo (`/`, `/auth`, `/hub`, `/ferramentas/*`). Módulo sem tela própria cai no neutro e não
quebra.

**Onde o arquivo mora:** `src/components/<modulo>/<Modulo>Splash.tsx` — na pasta do módulo.
⏳ O `CareSplash` e o `LoadingSplash` moram em `components/app/`, que é a pasta do **shell**;
é dívida antiga, não modelo a copiar.

#### ⭐ A regra de animação que saiu daqui

> **Numa marca com parte fixa e parte móvel, animar o conjunto destrói o sentido.**

A primeira versão da proposta girava o ícone inteiro da balança — poste, pé, viga e pratos
juntos. O texto que a acompanhava dizia "oscila como se pesasse", e o código fazia outra coisa:
aquilo era uma balança **caindo**. A correção separa o que não se move (poste e pé) do que pesa
(a viga, girando no topo do poste), e faz os pratos girarem **ao contrário** na mesma medida,
porque prato pendurado continua de pé por mais que a viga incline.

**A balança significa alguma coisa porque a viga se move contra um poste parado.** Vale para
qualquer marca que ganhe movimento: descubra qual parte é o gesto e qual é o apoio, antes de
animar.

⚠️ E o ritmo importa junto: inclinar, **segurar** e voltar lê como *pesar*; ida e volta contínua
lê como *oscilar*. Uma tela de 1,7 s não tem tempo para ser ambígua.

---

## 7. As armadilhas medidas

A parte que mais vale, porque cada uma já custou.

| # | armadilha | onde mordeu |
|---|---|---|
| 1 | **A mesma regra escrita em dois lugares** | paleta do Care (`#f5a623` × `#f0a830`); a ordem da cadeia do Legal (SQL **e** um `.sort()` no worker que a desfazia); duas tabelas de precedência no `LegalMarcaBotao`; o remetente do Finance (`FINANCE_FROM` em `send.server.ts` **e** `registry.finance.mail.from` — dois caminhos de envio no mesmo módulo, iguais por coincidência) |
| 2 | **Inferência apresentada como medição** | 31/08: "o alerta é falso" sem abrir a página; "o modelo não é determinístico" com n=1 e duas variáveis mudando; "o menu do Care é claro" tirado de um comentário no código |
| 3 | **Mudança direta no banco que não vira migration** | quatro em três dias (29–31/08), quitadas com uma migration de recuperação |
| 4 | **Emprestar a cor do módulo vizinho** | âmbar dentro do Legal |
| 5 | **Teste de aceite que briga com a instrução do próprio prompt** | prompt 31 pedia zero ocorrências de `delete` num arquivo que mandava colar funções que contêm `delete` |
| 6 | **Trocar senha sem parar o worker** | 31/08: o worker errou senha em laço entre o `alter role` e o `secrets set`, e o IP daquela máquina foi barrado |
| 7 | **Copiar o Care onde o uso difere** | §6.1 |
| 8 | **Uniformizar pela maioria, sem checar contra a convenção** | 31/08: o remetente divergia; eu padronizei pelo nome que dois módulos já usavam, e a convenção dizia o contrário. Três iguais não prova três certos — §4.3 |
| 9 | **Falha de RLS é silenciosa** | um `delete` que nenhuma policy permite **não devolve erro** — devolve sucesso com zero linhas. O `if (error) throw` nunca dispara e a tela diz que funcionou. Antes de derrubar uma policy `FOR ALL`, procure `.delete()`, `.insert()` e `.upsert()` diretos nas tabelas que ficarão sem aquele comando |
| 10 | **Impressão digital deliberadamente mudada e não rebaseada** | 31/08: o prompt 36b pedia a impressão do worker de antes do 36a, que a mudou de propósito. O agente veria divergência onde não há — e o risco real é ele "consertar" de volta. **Mudança deliberada exige refazer o valor de referência no mesmo instante**, senão a defesa vira alarme falso |
| 11 | **Apagar antes de reler** | o `reenviarParaLeitura` apagava todas as páginas *antes* de mandar reler; releitura que falha deixava o documento sem texto nenhum. O worker já faz `upsert` por página — não precisava apagar. Limpar sobra é trabalho do fim, e só quando deu certo |
| 12 | **Pedir evidência que não pode existir** | 31/08: pedi `git diff --stat` em **todos** os prompts do dia, um dia depois de a S294 medir que o sandbox commita sozinho e a árvore está sempre limpa. É a armadilha 5 cometida por quem a escreveu. **O diff vem de fora**, por `list_edits` → `get_diff` |
| 13 | **Errar a lista de arquivos esperados** | "espero uma migration nova" — o drizzle produz **três** (`.sql`, `meta/000N_snapshot.json`, `meta/_journal.json`). A correção também errou, para mais: "quatro, com `types.ts`" — mas gatilho não muda a superfície de tipos. Regra: **os três do drizzle sempre; `types.ts` só quando o esquema muda** |
| 14 | ⭐ **Dar por entregue uma tela que ninguém alcança** | 01/09: marquei "tela de usuários ✅" no checklist do Legal. A tela existia e funcionava — e **não havia caminho até ela**, porque o menu levava para o Finance e as abas somem fora dele. Cheguei nela digitando a URL, e chamei isso de pronto. **Item de checklist de tela só fecha quando existe um caminho até ela de dentro do módulo** — §6.2.1 |

### 7.1 As três defesas que funcionaram

- **Impressão digital antes e depois.** O md5 das cinco funções provou que a migration não
  corrompeu nada. Prova que não dá para satisfazer por engano.
- **Copiar da fonte, nunca digitar.** As funções do banco foram para a migration via
  `pg_get_functiondef`; a balança veio de `legal.svg`. Transcrição à mão é onde o erro entra.
- **O teste de controle.** Mudar **nada** e medir. Custou 30 segundos e derrubou uma conclusão
  errada.
- **O teste do contrário, em toda trava.** Uma trava que barra tudo passa em qualquer teste de
  "barrou?" e é inútil. Todo aceite de trava tem **dois** casos: o que ela deve barrar e o que
  ela **não** pode barrar — e o segundo é o que mais importa. No gatilho da devolução foram
  três: sem devolução entra, com devolução aberta recusa, com devolução **resolvida** entra —
  e o terceiro é o único que prova que a trava lê `resolvido_em`.
- **Ler o estilo computado, não olhar a tela.** Duas vezes em 01/09 a tela contradisse o diff e
  a diferença estava no atributo: um botão vermelho cujo `style` era só `margin-top: 4px` provou
  **build antigo**, não cor sobrescrita; e a matriz de transformação provou que só a viga da
  balança girava e o poste tinha `transform: none`. **Screenshot não distingue ausência de
  sobrescrita** — o atributo distingue, e responde em uma chamada.

---

## 8. Quando o módulo "existe"

O checklist da `CONVENCAO_modulos.md`, com o que o Legal acrescentou:

- [ ] `marca.ts` do módulo, e o registry importando dele
- [ ] Rota `/<modulo>` e `/<modulo>/login`, **fora do guarda de outro módulo**
- [ ] Ficha completa no registry — sem campo `null`
- [ ] `manifest-<modulo>.webmanifest` com `start_url` e `scope` no módulo
- [ ] Ícones 192, 512, maskable 512, apple 180 e logo do e-mail, **gerados por script**
- [ ] Os 10 splashes do iOS
- [ ] Os 4 fundos do e-mail, se `dark: true`
- [ ] Tabela de papéis com `unit_id`, e as policies perguntando pelo papel **do módulo**
- [ ] **`menu` na ficha do módulo**, e o cabeçalho lendo dele — nenhum destino de outro módulo
- [ ] **Tela de carregamento própria**, na pasta do módulo, e o `__root` escolhendo pela ficha
- [ ] Tela de usuários que mexe **só** nos papéis daquele módulo — **e com caminho até ela de
      dentro do módulo**, não só pela URL
- [ ] Convite por e-mail + link copiável
- [ ] Remetente, **chave** e registro de e-mail próprios
- [ ] Tela para quem não tem papel no módulo
- [ ] Paleta semântica do módulo definida
- [ ] Nada de `if (modulo)` em componente

---

## 9. Histórico deste documento

| quando | o que mudou |
|---|---|
| **31/08/2026** | Nascido durante a abertura do M4 Legal. Ordem dos degraus, o inventário do que já é genérico, as sete armadilhas, as três defesas. |
| **31/08/2026, à noite** | §4.3 — quem assina o e-mail. Achado olhando a caixa de entrada: o remetente divergiu em três módulos, e no Finance estava escrito à mão no código de envio, fora da ficha. |
| **31/08/2026, à noite (2)** | **§4.3 invertida, no mesmo dia em que nasceu.** Escrevi "quem assina é a empresa" padronizando pelo que dois módulos já faziam; o Gustavo perguntou se dava para o remetente ser por módulo, e a convenção de 11/08 — *módulo é produto inteiro* — decide contra o que eu tinha escrito. Passa a valer **quem assina é o módulo**; o Care é que muda. O texto antigo e o motivo da virada ficam no próprio §4.3, e a armadilha 8 registra o erro de método. |
| **31/08/2026, à noite (3)** | **§5.3 — o Degrau 2 do Legal, feito inteiro** (prompts 34 a 36b). Quatro tempos em vez de três; o tipo da coluna de unidade vem do dado do módulo (§5, item 2); a medição que libera o tempo 3b; conferir-não-é-escrever; ausência de policy como regra comentada. Armadilhas **9** (falha de RLS é silenciosa), **10** (impressão digital não rebaseada) e **11** (apagar antes de reler). |

| **01/09/2026, madrugada** | A **esteira** do Legal, do enum à tela (prompts 37a a 38b). Quatro ausências de policy que são regra; trava de negócio em **gatilho**, não em policy, porque `security definer` e cliente admin passam por cima da RLS e porque gatilho fala português. A regra de cor: **semântica é chrome, identidade é acento**. O **teste do contrário em toda trava** entrou nas defesas. Armadilhas **12** (pedir evidência que não pode existir) e **13** (errar a lista de arquivos esperados). |

| **01/09/2026** | **§6.3 respondida: o módulo não ganha paleta semântica própria.** Semântica é chrome, identidade é acento; o módulo define só o **significado** de cada estado. Mais três achados da medição: a superfície de teste é onde o pixel é pintado; `--primary` reprovado como texto em todo o app; acento perto do piso de AA é dívida silenciosa. |

| **01/09/2026, madrugada** | **§6.2.1 — o chrome também não carrega os DESTINOS de outro módulo.** O menu do usuário vira `MODULES.<modulo>.menu`. Achado pelo Gustavo, clicando: de dentro do Legal, "Administração → Usuários" abria o Finance, e não havia caminho para `/legal/usuarios`. Armadilha **14** (dar por entregue tela que ninguém alcança) e dois itens novos no checklist. |

| **01/09/2026, madrugada (2)** | **§6.4 — a tela de carregamento é do módulo**, e faltava neste checklist. Achada pelo Gustavo abrindo o Legal no celular: o jurídico caía no `NeutralSplash`. O `BootSplash` do `__root` era **o último `if (modulo)` do projeto** e passa a mapa, como o `MENU_ICONS`. Saiu daí a regra de animação: **numa marca com parte fixa e parte móvel, animar o conjunto destrói o sentido** — a balança pesa porque a viga se move contra um poste parado. Quarta defesa em §7.1: **ler o estilo computado, não olhar a tela**. |

**Próximas atualizações esperadas:** o gabarito de leitura da **franquia** (categoria não é
pasta — §S301 do documento vivo); a navegação unidade → categoria → contratos; o `nivel` do
item de menu por **crachá do módulo** em vez de papel global; e a extração do assistente de IA
— que é a mesma história do cabeçalho, numa escala maior.

