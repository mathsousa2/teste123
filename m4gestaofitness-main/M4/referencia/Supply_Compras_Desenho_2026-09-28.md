---
tipo: referencia
area: supply
data: 2026-09-28
titulo: M4 Supply › Compras — o desenho do Supply sozinho (pedido → compra → recebimento → Finance), as cinco regras que tiram a compra do WhatsApp, o protótipo em oito passos e as decisões do Gustavo
estado: DESENHO + PROTÓTIPO — nada em src/ rastreado, nenhuma migration, nenhum commit; banco só SELECT; protótipo em `src/routes/tela-teste-supply.tsx` (ignorado pelo git) no worktree `.claude/worktrees/supply`, ramo `supply-desenho` = `origin/main` 2189c7ac
---

# M4 Supply › Compras — o desenho

> **O pedido (Gustavo, 28/09):** tirar as compras do grupo de WhatsApp e das conversas privadas, sistematizar
> 100 % no M4 — e acabar com gerente e técnico comprando e sendo reembolsados: **só a pessoa responsável pelas
> compras compra.**
>
> **A ordem (Gustavo, 28/09, segunda rodada):** *primeiro o Supply, depois a integração dele com o Care.* Tudo
> que é Care saiu do corpo deste desenho e está estacionado no §13, com o que já se sabe, para o desenho próprio.

---

## 0. O que já existe — medido em 28/09 (banco de São Paulo; código em `origin/main`)

| o quê | medida | régua |
|---|---|---|
| Compras dentro do M4 Care (`src/components/care/ComprasPanel.tsx`, 953 linhas: pedir material, assumir compra, comprado presencial/online, «recebi») | **0 pedidos** em `care_supply_requests`; **0** ocorrências com pedido de peça | `select count(*)` |
| O M4 Care em uso | **4 ocorrências** desde 13/07, **1** nos últimos 30 dias | idem |
| Quem assume a compra no desenho do Care (25/07) | **o gerente da unidade** («Precisa de você» do gerente + GG vê todas) | `Documento_Bruto.md` §Compras (roteamento misto) |
| Telefone verificado (pré-requisito do aviso por WhatsApp) | **1 de 16** perfis (5 arquivados) | `profiles.phone_verified_at` |
| PIX enviados das três contas conectadas (set/25 → set/26) | **4.492** — RDP 2.130 · ARI 1.617 · TAI 745 | `banco_transacoes`, `historico = 'PIX ENVIADO'`, sem substituídas |
| O que o extrato diz de um PIX enviado | só o **nome truncado em 25 letras** (`complemento`); `documento` é o nº de 6 dígitos do banco em 4.492 de 4.492 — **nenhum CPF/CNPJ**; 0 pareados com contraparte | idem |
| Conciliação do Finance | `banco_conciliacoes` = **0** linhas | idem |
| Linhas da DRE onde compra cai hoje | `limpeza_prod` · `manut_estofado` · `manut_estrutura` · `manut_maq` (contrato, vigência) · `investimentos` (CAPEX, abaixo da linha) | `src/lib/finance/schema.ts` |
| Os dois universos de unidade | `units(id text)` rdp/ari/tai ↔ `care_units(code)` RDP/ARI/TAI — casam por `lower(code) = id` | `select` nas duas |

### As três conclusões que mudam o desenho

1. 🔴 **Um fluxo de compras já foi construído uma vez no M4 e ninguém usou.** O que tira a compra do WhatsApp não é
   tela — é **regra, com dono e com data**. Sem o comprador nomeado e o dia D, o Supply vira o segundo
   `care_supply_requests` vazio.
2. 🔴 **O desenho antigo põe a compra na mão do gerente da unidade** — exatamente o que o Gustavo quer acabar. O
   Supply não herda esse roteamento.
3. ⚠️ **O reembolso é invisível no banco.** PIX enviado não traz documento: reembolso, salário e fornecedor pessoa
   física são o mesmo tipo de linha, distinguíveis só por nome truncado. O «antes» não se mede pelo extrato — e a
   régua do «depois» tem de nascer no Supply: **compra paga sem pedido = fora do fluxo**.

### Decisões antigas que continuam valendo

- **07/07 — blueprint:** aprovação por alçada (gerente até R$ X, dono acima); formulário estruturado > conversa solta;
  confirmação humana antes de disparar mensagem; **v1 manual, automação por cima depois**; timestamp de cada
  transição; o desafio real é a adoção.
- **14/09, decisão 9 da DRE:** Manutenção é um grupo; o Supply entra como **ORIGEM** das linhas, não como grupo.
- **08/09:** cada módulo com o seu sino (`<modulo>_notificacoes`, escrito só por função `security definer`).
- **25/07 — Compras do Care → M4 Supply → M4 Finance:** vale, e é assunto do §13.

---

## 1. As cinco regras do módulo

1. **O pedido no M4 é a única porta.** Sem pedido não se compra; sem compra registrada não se paga.
2. **Só o comprador compra.** Gerente, líder e técnico pedem e recebem — não compram, não pagam, não negociam.
3. **A empresa paga o fornecedor, nunca a pessoa.** Nenhum pagamento de compra vai para CPF de funcionário. O
   reembolso deixa de existir como caminho — **o M4 não tem botão para ele.**
4. **Cada unidade paga o que consome, com nota no CNPJ dela.** Compra negociada junto para as três unidades sai
   faturada por unidade. *Porquê:* compra de uma unidade paga pela conta de outra vira mais um lançamento entre
   empresas do grupo — o ponto cego que a conciliação já carrega.
5. **WhatsApp avisa, o M4 decide.** Toda mensagem leva o link do pedido; nada combinado no WhatsApp vale sem estar no
   pedido.

---

## 2. Quem faz o quê

| papel (`supply_role`) | quem | pode |
|---|---|---|
| `solicitante` | técnico, líder, recepção | abrir pedido da(s) sua(s) unidade(s), acompanhar, confirmar recebimento do próprio pedido |
| `gerente` | gerente da unidade | o do solicitante + ver todos os pedidos da unidade + confirmar recebimento de qualquer pedido dela |
| `comprador` | **a pessoa responsável pelas compras** + um substituto nomeado | cotar, propor, comprar, autorizar retirada, registrar nota — **único papel que cria compra** |
| `aprovador` | gerente geral / diretor | aprovar compra acima da alçada automática, até o teto dele |
| `admin` | Gustavo | tudo + catálogo, categorias, alçadas, fornecedores, lojas credenciadas, papéis |
| quem paga | o financeiro (D3) | pagar o que está «a pagar» — **não compra** |

- `unit_id text` no crachá, nula = todas (técnico roda as três unidades).
- ⚠️ **Segregação:** quem escolhe o fornecedor e compra não é quem transfere da conta (D3).

---

## 3. O fluxo

```
UNIDADE              COMPRADOR                    APROVADOR          FORNECEDOR       FINANCE
pedido ────────────► fila (por estado / por item)
                     proposta: fornecedor, preço,
                     cotações ──── acima da ─────► aprova / recusa
                                   alçada          (motivo)
                     compra por unidade/CNPJ ◄────┘
                              └─────────────────────────────────────► entrega
chegou: confere,  ◄────────────────────────────────────────────────── 
foto da nota                  nota registrada ──────────────────────────────────────► a pagar → pago →
                                                                                     extrato → conciliação → DRE
```

### 3.1 Dois objetos, não um

⭐ **O pedido é da unidade** (o que falta, para quando). **A compra é do comprador** (fornecedor, preço, nota,
pagamento). Um pedido pode virar duas compras (dois fornecedores); uma negociação pode atender pedidos das três
unidades — e vira **três compras irmãs**, uma por CNPJ (regra 4), ligadas por `negociacao_id`. Juntar os dois num
objeto só funciona para uma peça e quebra na primeira compra consolidada.

### 3.2 Estados do pedido

`solicitado` → `com_comprador` → `comprado` (parcial | total) → `a_caminho` → **`a_conferir`** → `recebido`

- `a_conferir` — o fornecedor entregou e ninguém da unidade conferiu ainda. ⭐ **Nasceu do protótipo:** sem ele a
  tela não tinha como pôr «Chegou — confira» no topo, em âmbar, e o pedido ficava «a caminho» com a caixa já no chão.
- `retirada_autorizada` — o caminho da emergência (§3.6): a loja credenciada entrega no balcão contra o número do
  pedido.

Saídas: `cancelado` (solicitante antes da compra; comprador com motivo) · `recusado` (aprovador, motivo obrigatório) ·
`devolvido` (chegou errado → volta ao comprador com o motivo).

### 3.3 Estados da compra

`rascunho` → `aguardando_aprovacao` (só acima da alçada) → `aprovada` → `pedida_ao_fornecedor` → `entregue` →
`paga` → `conciliada`

A nota tem três estados, e nenhum é zero: `anexada` · `pendente` · `fornecedor_nao_emite` (exceção declarada, contada
no painel). **«Não sei» ≠ «não há»** (§3 do CLAUDE.md): nota pendente não é compra sem nota.

### 3.4 A aprovação é da COMPRA, não do pedido — e olha o total da negociação

Quem pede não sabe o preço; a alçada só faz sentido com o valor na mesa. O aprovador vê: o que, para qual unidade,
fornecedor, valor, as cotações, **o último preço pago pelo mesmo item**, e o motivo do pedido.
- ⭐ **A alçada olha o total da negociação, nunca cada compra irmã.** Senão dividir por unidade vira jeito de escapar
  da aprovação (na limpeza da semana do protótipo: R$ 1.295,90 no total, R$ 353,70 e R$ 395,80 em ARI e TAI).
  *Achado ao desenhar o passo 4.*
- **CAPEX** (categoria com natureza `investimentos`) vai sempre ao dono, qualquer valor.
- O comprador pode pedir aval **antes** de cotar («vale cotar?») quando o pedido parecer caro ou discutível.

### 3.5 Urgência e prazo

`rotina` (entra na compra da semana, em dia fixo — D8) · `esta_semana` · `urgente` (hoje/amanhã; **motivo
obrigatório**; contado por unidade no painel, para «tudo urgente» aparecer). O relógio corre em cada transição —
pedido → assumido → comprado → recebido (decisão de 07/07).

### 3.6 A emergência sem reembolso

O caso que sempre justifica a exceção: sábado, cano estourado, máquina parada por um cabo de R$ 30.
- pedido `urgente` → WhatsApp para o comprador **e** o substituto; sem ninguém assumir em N horas, o dono é avisado;
- ⭐ **loja credenciada com retirada autorizada:** a loja de ferragens perto de cada unidade tem conta faturada no CNPJ
  da unidade; o comprador autoriza pelo M4 (limite, validade, o que retirar); o técnico ou o gerente **retira** contra
  o número do pedido, **não paga**; a loja fatura no mês, o comprador confere a fatura contra os pedidos. É o que mantém
  «só o comprador compra» sem deixar máquina parada;
- sem loja credenciada: quem paga é a empresa, direto à loja (PIX para o CNPJ da loja, cartão corporativo). A pessoa
  busca, não paga;
- **não há caixinha.** Fundo fixo na mão do gerente é reembolso com outro nome (D4).

---

## 4. O que o Supply entrega ao Finance

⭐ **O Supply entrega as duas datas de toda compra — recebimento e pagamento — e quem escolhe qual conta é o
`reconhecimento` da linha no `SCHEMA`**, que já existe: `fato` usa o recebimento (competência); `caixa` (CAPEX,
abaixo da linha) usa o pagamento. Nenhuma regra nova de data.

| evento no Supply | no Finance |
|---|---|
| compra **recebida** | valor na DRE da unidade, na linha da natureza da categoria, origem `supply` (chip novo em Lançamentos) |
| compra faturada (boleto com vencimento) | «a pagar» — é o Δ a pagar que hoje a ponte DRE↔DFC marca «não medido» |
| compra **paga** | a linha do extrato é conciliada com a compra (valor + data + nome do fornecedor; o CNPJ vem do cadastro do fornecedor, como em `banco_contrapartes`) → a DFC classifica pela natureza da compra, não por palpite |
| PIX enviado sem compra e sem folha | candidato a «fora do fluxo» — só mensurável quando o Human der os nomes da folha (o extrato não tem documento) |

**A ficha da categoria carrega a natureza** — muda por categoria, é campo na ficha, nunca `if (categoria)` (§2 do
CLAUDE.md). Categoria sem natureza declarada mostra «sem destino na DRE»; nunca é chutada.

**A árvore aprovada pelo Gustavo em 28/09 — 10 grupos, 36 subgrupos** (tirada do WhatsApp; detalhe e números em
`Supply_Itens_do_WhatsApp_2026-09-28.md` §8). A natureza é do **subgrupo**; o grupo é só como a pessoa acha o item.

| grupo | subgrupos | natureza (linha da DRE) |
|---|---|---|
| Manutenção predial | Hidráulica · Elétrica e iluminação · Paredes, pisos, teto e pintura · Portas, fechaduras e ferragens · Vidros, espelhos e serralheria · Mão de obra avulsa · Serviços do prédio | `manut_estrutura` |
| | Ar-condicionado e ventilação | `manut_ar` — hoje é linha de contrato (vigência); o conserto avulso cai nela |
| Manutenção de aparelhos | Estofados | `manut_estofado` |
| | Peças de cardio · Peças de musculação · Peças avulsas, lubrificantes e serviço técnico | ❓ **não há linha** — `manut_maq` é contrato de terceiro · D7 |
| Treino | Aparelhos de treino (com o frete do aparelho) | `investimentos` (CAPEX) |
| | Acessórios de treino · Suportes e racks | ❓ · D7 |
| Móveis e eletroeletrônicos | Móveis e utilidades · Eletroeletrônicos e som | `investimentos` (CAPEX) — ou despesa, abaixo do limite da D17 |
| Limpeza e higiene | Papéis e descartáveis · Químicos · Utensílios e dispensers | `limpeza_prod` |
| Escritório, recepção e copa | Papelaria · Impressão e plastificação · Correio e consumo geral · Copa e primeiros socorros | ❓ · D7 |
| Uniformes e EPI | Uniformes · EPI de limpeza e manutenção | ❓ · D7 |
| Tecnologia e segurança | Catraca e controle de acesso · Câmeras e alarme · Vigilância | `seguranca` |
| | Software e assinaturas · Informática e conserto | ❓ — as linhas de Sistemas são uma por sistema (`evo`, `evo_nf`, `software`, `ponto`); falta «outros» · D7 |
| Marketing, eventos e brindes | Eventos e decoração · Brindes e datas comemorativas · Mídia, gráfica e ações comerciais | ❓ — Marketing só tem `mkt_social`, `mkt_gestor`, `mkt_trafego` · D7 |
| Locomoção e frete | Corridas e deslocamento · Frete e entrega | ❓ · D7 — com a D14, a corrida chega como fatura da empresa |

---

## 5. As abas do módulo

| aba | quem vê | o que é |
|---|---|---|
| Pedidos | todos | «Meus pedidos» (solicitante, celular) · todos da unidade (gerente) |
| Compras | comprador | a fila por estado ou por item, a nova compra, as notas |
| Aprovações | aprovador | o que espera decisão dele |
| Fornecedores | comprador, admin | CNPJ como chave, contatos, lojas credenciadas por unidade, histórico de preço — ⏳ **pendente: fica para um segundo momento** (Gustavo, 28/09); quando voltar, traz a D15 (prestador pessoa física) e as lojas credenciadas da D4 |
| Catálogo | comprador, admin | itens, categorias e a natureza da DRE de cada uma — **não desenhada ainda** |
| Painel | admin | gasto por unidade × categoria, tempo, urgentes, o que precisa de gente |

⚠️ **O `AppShell` só mostra abas no Finance** (`hideTabs = !isFinanceModule`); o Legal vive sem. O Supply precisa
delas — e pela regra da casa elas viram **campo na ficha** (`MODULES.supply.abas`), não `if (modulo)` no shell.

---

## 6. O protótipo — nove passos, a vida de um pedido e o catálogo

`src/routes/tela-teste-supply.tsx` no worktree `.claude/worktrees/supply` (ramo `supply-desenho`, base `origin/main`
2189c7ac), servido em `http://localhost:5177/tela-teste-supply` pela entrada `m4-dev-supply` do `.claude/launch.json`.
Ignorado pelo git (`.gitignore:57`); é andaime — apagar depois das decisões. Celular num `<iframe>` de 390 × 844,
computador em largura real; `?passo=N` abre direto no passo.

| passo | tela | onde | decide |
|---|---|---|---|
| 1 | Novo pedido — **duas formas lado a lado** (03/10): **A · catálogo primeiro** (busca, os 10 grupos, a lista; o fora do catálogo no fim) e **B · como uma mensagem** (escreve, fotografa ou cola o link; o M4 sugere do catálogo enquanto digita; mais pedidos a um toque, grupos a dois). Partes comuns: para qual unidade, para quando, para quê (opcional), e fora do catálogo só com foto ou link | celular | D18, D19, D8 |
| 2 | Meus pedidos — «Precisam de você» no topo, em âmbar; linha do tempo por pedido | celular | D10 |
| 3 | Fila do comprador — por estado (5 colunas) ou **por item** (a demanda das três unidades lado a lado) | computador | D1 |
| 4 | Nova compra — três pedidos, uma negociação, três compras irmãs; cotações; alçada pelo total; como paga | computador | D2, D3, D5 |
| 5 | Aprovação — valor, motivo, último preço pago, três cotações; recusar exige motivo | celular | D2 |
| 6 | Recebimento — quantidade que chegou, avaria, «a nota veio junto?», «veio errado» | celular | D10 |
| 7 | Emergência — «Retirada autorizada · mostre no balcão M4-1046», limite, validade, quem paga | celular | D4 |
| 8 | Painel — gasto por unidade × grupo da árvore com a linha da DRE, «sem linha» e «parte sem linha» em âmbar, o que precisa de gente | computador | D7, D11, D13 |
| 9 | Catálogo — os 10 grupos e 36 subgrupos aprovados em 28/09, cada subgrupo com a linha da DRE ou «sem linha», e os números lidos no WhatsApp; o «Novo pedido» ganhou os grupos como filtro | computador | D7, D17 |

**Medido no protótipo (28/09):** `tsc --noEmit` = 0 erro com a rota; das 179 palavras que o script tomou por
classe, as 172 que são classe Tailwind existem em arquivo rastreado — as 7 restantes são nome de tela e pedaço de estilo
inline (a regra do andaime: Tailwind v4 não gera classe só presente em arquivo ignorado); nenhuma tela rola na
horizontal (medido a 390 px e 1280 px); o botão «Recebido com diferença» quebrava em duas linhas a 390 px — consertado,
36 px de altura.

**O que desenhar ensinou (e já entrou acima):** o estado `a_conferir` (§3.2); a alçada pelo total da negociação
(§3.4); o chip de nota «pendente, nunca sem nota» no recebimento; a fila por item como a tela onde o comprador ganha
dinheiro.

**Três achados de identidade para o degrau 1:**
- ⚠️ `--primary` é o vermelho do Finance: o botão cheio padrão do app emprestaria a cor dele ao Supply (armadilha 4 do
  PADRAO). No protótipo o botão cheio usa o acento do módulo, como o Legal faz com `LEGAL_AZUL` — texto escuro sobre
  `#94a3b8` dá **7,59:1**; o acento como texto sobre `--card`, **7,12:1**.
- ⚠️ O `Checkbox` de `ui/` pinta com `--primary` (`border-primary`, `bg-primary`). No protótipo, caixa nativa com
  `accent-color` do módulo. Na construção: o componente ganha a cor por prop, ou o Supply estreia a caixa própria.
- ❓ D12 continua aberta: o cinza-azulado funciona como acento, mas é frio e se parece com «neutro» — decidir olhando.

---

## 7. O banco — esboço, nada escrito

- `supply_role` **enum**; `supply_user_roles (user_id, role, unit_id text null = todas)`; `supply_invites`; **uma**
  `supply_pode(uid, unit)`; a porta dos fundos do admin numa função nomeada (PADRAO §5.1).
- `supply_categorias` — a ficha: natureza (`row_id` do SCHEMA), exige o dono?, prazo padrão.
- `supply_catalogo` — item, categoria, unidade de medida, fornecedor preferido; último preço pago é **derivado** das
  compras, nunca digitado.
- `supply_fornecedores` — **CNPJ é chave**, nome é pista (a mesma regra de `banco_contrapartes`); loja credenciada por
  unidade, com limite padrão de retirada.
- `supply_pedidos` + `supply_pedido_itens` — unidade, solicitante, urgência e motivo; item de catálogo **ou**
  descrição livre + foto.
- `supply_compras` + `supply_compra_itens` — unidade = quem paga, fornecedor, valores, pagamento, vencimento, estado da
  nota; `negociacao_id` junta as irmãs; retirada autorizada com limite e validade.
- `supply_aprovacoes` — quem, quando, decisão, motivo. Atestar é ato de pessoa.
- `supply_eventos` — livro append-only de toda transição; **sem policy de delete, e o comentário dizendo por quê.**
- `supply_notificacoes` — a forma de `finance_notifications` / `legal_notificacoes` (0035): `alvo_tipo` + `alvo_id`,
  escrita só por função `security definer`, no mesmo ato que cria o fato.
- 🔴 Transição de estado é **função `security definer`**, não `update` liberado por policy (PADRAO §5.3: conferir não é
  escrever). Função nova: `revoke` de `public, anon, authenticated` **e** `grant` a quem precisa; tabela nova: RLS
  sempre. Trava de negócio (ex.: «compra acima da alçada não passa a `pedida_ao_fornecedor` sem aprovação») em gatilho,
  com o **teste do contrário**: a compra abaixo da alçada tem de passar — e a negociação dividida em irmãs abaixo do
  limite, com total acima, tem de ser barrada.

---

## 8. WhatsApp

- O transporte existe e é genérico (`src/lib/messaging/whatsapp.server.ts`, Meta Cloud API). Mensagem que **inicia**
  conversa exige **template aprovado pela Meta**; o código usa 3 hoje (`m4_maquina_parada`, `m4_codigo_verificacao`,
  `m4_post_login_next`).
- Templates novos (categoria utilidade), um por aviso: pedido novo → comprador · aprovação pendente → aprovador ·
  comprado, com previsão → solicitante · chegou, confira → unidade · retirada autorizada → quem vai buscar · urgente
  sem dono → dono. **Pedir à Meta no degrau 0** — a aprovação leva dias.
- 🔴 **1 de 16 perfis tem telefone verificado.** Sem isso o aviso não chega a ninguém. Verificar o telefone passa a ser
  passo do convite do Supply (o fluxo de verificação já existe: `care_phone_verifications` + `m4_codigo_verificacao`).
- O grupo de compras, no dia D, vira **só aviso** (ou é arquivado). Pedido feito no grupo recebe sempre a mesma resposta:
  o link do «Novo pedido».
- O fornecedor continua no WhatsApp dele para cotar — isso é externo; o que vale é a cotação anexada à compra.

---

## 9. A ordem — os degraus do PADRAO

| degrau | o quê | fecha quando |
|---|---|---|
| 0 | decisões D1–D13; o comprador nomeado; templates pedidos à Meta; os ~30 itens mais pedidos (lidos do histórico do grupo) viram o catálogo inicial; lojas credenciadas por unidade | Gustavo responde |
| 1 | identidade (`marca.ts`, ícones, splash, e-mail `supply@`) — decidida olhando | D12 |
| 2 | papéis, convites com telefone verificado, policies (os quatro tempos do Legal) | o admin vê tudo pela regra nova, e o crachá sozinho basta |
| 3 | telas: do protótipo para as rotas `/supply/*`; abas como campo da ficha | Gustavo escolhe no protótipo |
| 4a | pedido → compra → recebimento + retirada autorizada + WhatsApp + painel | **dia D** |
| 4b | ponte com o Finance (origem `supply` na DRE, «a pagar», conciliação por compra) | uma compra real de RDP fecha no extrato |
| depois | a integração com o Care (§13, desenho próprio); pedido recorrente (reposição semanal sem ninguém pedir); estoque mínimo; leitura da nota por IA (nome de constelação, a regra de 31/08); cotação disparada do M4 | — |

---

## 10. Como se mede que funcionou

- **Compras pagas com pedido** — meta 100 % a partir de D+30. Régua: compras `paga` sem pedido ligado (no Supply) e,
  quando a conciliação estiver em uso, débitos a fornecedor sem compra (no Finance).
- **Reembolsos a funcionário por mês** — meta 0. Enquanto o Human não existe, a régua é declarada pelo financeiro, à
  mão: o extrato não distingue (§0).
- Tempo pedido → recebido, por urgência e unidade.
- Pedidos urgentes por unidade.
- Pessoas com crachá do Supply **e** telefone verificado — de 1/16 hoje.

---

## 11. Decisões do Gustavo

| # | pergunta | recomendação |
|---|---|---|
| D1 | Quem é o comprador, e quem o substitui em férias e folga? | uma pessoa + um substituto nomeado; o M4 recusa compra de quem não tem o papel |
| D2 | Alçadas: até quanto a compra sai sem aprovação; até quanto o gerente geral aprova; acima, o dono | os valores são seus (o protótipo usa R$ 1.500 / R$ 5.000 como exemplo); pelo total da negociação; CAPEX sempre ao dono |
| D3 | Como o comprador paga, e quem transfere da conta? | cartão corporativo com limite, um por empresa, para loja e online; boleto/PIX pago pelo financeiro para faturados; **o comprador não transfere da conta** |
| D4 | Emergência | loja credenciada com retirada autorizada por unidade; sem caixinha; urgente avisa o substituto e depois o dono |
| D5 | Nota e pagamento por unidade (CNPJ) mesmo em compra negociada junto? | sim — regra 4 |
| D6 | Serviço avulso (encanador, eletricista, chaveiro) entra no Supply? | sim — é compra e hoje também é reembolsado; contrato recorrente de manutenção segue no Finance/Legal |
| D7 | Linhas novas na DRE para os subgrupos sem natureza da árvore aprovada (§4): peças e serviço de aparelho · acessórios e suportes de treino · escritório, recepção e copa · uniformes e EPI · software e informática · eventos, brindes e gráfica · locomoção e frete — R$ 32,5 mil escritos em 12 meses | uma linha por lacuna, no grupo da DRE que já existe (peças em Manutenção; escritório, uniformes, software e locomoção em Administrativo; eventos, brindes e gráfica em Marketing); acessórios de treino junto com peças |
| D8 | O dia D: data, quem comunica, o destino do grupo, o dia fixo da compra de rotina | o grupo vira só aviso; a mensagem sai de você; rotina num dia fixo da semana (o protótipo usa terça) |
| D9 | ~~O Care para de ter «Assumir compra»~~ | **movida para o desenho da integração com o Care (§13)** |
| D10 | Quem confirma o recebimento? | quem estiver na unidade com crachá do Supply; foto da nota ou do canhoto quando vier junto |
| D11 | Estoque fica fora da v1? | sim — o pedido recorrente semanal resolve a maior parte da reposição antes de existir estoque |
| D12 | Identidade: o cinza-azulado `#94a3b8` que o registro já reserva | decidir olhando, no protótipo |
| D13 | A linha da DRE que o Supply alimenta ainda aceita digitação? | sim, com chip «fora do Supply» — e essa soma é a métrica de vazamento |
| D14 | Uber da empresa (conta corporativa, centro de custo por unidade) para locomoção e frete? | sim — é a maior quantidade de reembolso do grupo (§14) |
| D15 | Prestador pessoa física (mão de obra avulsa, estofador, torneiro, pintor, vigia) no cadastro de fornecedor — RPA ou MEI? | aceitar pessoa física, com o CPF cifrado; a retenção no RPA é do contador |
| D16 | O sócio compra pelo Supply? | sim — 13 reembolsos dele em 12 meses; ou pede pelo Supply, ou ganha o papel de comprador |
| D17 | Até quanto um item durável (móvel, eletroeletrônico, suporte) vai direto para despesa, em vez de investimento? | o limite que o contador usar — a regra do IR costuma usar R$ 1.200 por unidade; confirmar com ele |
| D18 | A tela do pedido: **A · catálogo primeiro** ou **B · como uma mensagem**? | **B** — no WhatsApp 36 % das compras tinham o item só na foto e o link do Mercado Livre/Shopee era o jeito comum de pedir; o risco nº 1 é adoção (o fluxo do Care tem 0 pedidos), e B se parece com o que a pessoa já faz; o item do catálogo continua a um toque e o catálogo cresce com o que se escreve |
| D19 | Item fora do catálogo exige **foto ou link**? | sim — sem um dos dois o comprador adivinha a peça; a descrição sozinha não basta |

---

## 12. Reversibilidade

Tudo aqui é desenho: volta a custo zero. O protótipo é um arquivo ignorado pelo git num worktree próprio — apagar é
`git worktree remove`. **O que não volta, quando chegar:** valor do enum `supply_role` (não se remove) e o dia D
(anunciado à equipe).

---

## 13. Estacionado — a integração com o Care (desenho próprio, depois)

O que já se sabe, para não se perder até o desenho próprio:
- **25/07, decisão do Gustavo:** Compras do Care → M4 Supply → M4 Finance; o Care não liga direto no Finance.
- O embrião do Care tem **0 linhas** — não há dado a migrar. `care_supply_requests` e as colunas `part_*` de
  `care_occurrences` ficam como estão; aposentá-las é passo separado.
- O painel «Assumir compra» do Care põe a compra no gerente — incompatível com a regra 2. (Era a D9.)
- Candidatos: «Pedir material» do Care vira pedido do Supply; «precisa de peça» na ocorrência vira pedido com
  `care_occurrence_id`, criado pela função do Care em nome do técnico (sem crachá do Supply); pedido `recebido` devolve a
  ocorrência ao técnico como «Peça em mãos · aguardando reparo».
- Unidade: o Supply usa `units(id text)`; o Care casa por `lower(care_units.code) = units.id`.

---

## 14. O «antes», medido nas conversas do WhatsApp (28/09)

Detalhe em `Supply_Itens_do_WhatsApp_2026-09-28.md` — o grupo de compras e quatro conversas do financeiro, lidas sobre
recortes mascarados, somadas por script. Em 12 meses (01/10/2025 → 28/09/2026):
- **543 compras, 325 (60 %) pagas do bolso de funcionário e reembolsadas** — R$ 23.441,65 escritos em 158, e 164 com o
  valor só na foto. A régua do §10 («reembolsos a funcionário por mês») parte de **18 a 40 por mês**.
- **36 % das compras não dizem no texto o que foi comprado** — é o que o «Novo pedido» com catálogo resolve.
- **A árvore do catálogo: 13 grupos e 39 subgrupos lidos, unificados em 10 e 36** — aprovada pelo Gustavo em 28/09;
  já está no §4, no lugar das categorias de exemplo.
- **R$ 32,5 mil em subgrupo sem linha na DRE** — a D7 com número.
- **Só 16 de 233 reembolsos do grupo tiveram aprovação escrita**, e o caro trava (3 esteiras paradas 16 dias por
  inversor) — a alçada do §3.4 e o prazo do §3.5 respondem a isto.
- Não é compra, mas corre no mesmo WhatsApp: **221 pagamentos de folha variável** (R$ 71,1 mil escritos) — Human.
