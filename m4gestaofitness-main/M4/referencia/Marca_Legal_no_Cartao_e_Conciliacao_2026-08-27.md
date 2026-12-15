---
tipo: referencia
area: legal
---

# A marca do M4 Legal no cartão do cadastro — e a conciliação

**27/08/2026.** Prompts 24 e 25. Conferido na tela e no banco; publicado o 24, o 25 aguardando publicação no momento em que isto foi escrito.

---

## O que mudou, em uma frase

A tarja azul que atravessava o rodapé do cartão do cadastro saiu. No lugar entrou a marca do M4 Legal, pequena e clicável, na coluna da direita embaixo dos três pontos — e ela agora sabe dizer se o contrato **bate com o cadastro**, não só em que pé está a leitura.

---

## As decisões de desenho, fechadas depois de oito rodadas de mockup

**Posição.** Coluna da direita, os três pontos em cima e a marca embaixo. A coluna de controles se estica com a altura do **bloco de valores**, não com a do cartão — como a barra de progresso só existe do lado esquerdo, a marca pousa acima da base do cartão em cartões altos, sem colar no topo. Foi essa regra que resolveu o "sobrou muito espaço abaixo do ícone".

**O vazio da direita** foi fechado mudando o `Total est.` de coluna: ele desceu para baixo do valor mensal, na coluna do dinheiro, onde já pertencia.

**Paleta — o véu.** A marca é sempre o `LegalMark`, sempre azul. O que muda é a opacidade:

| estado | véu | badge |
|---|---|---|
| sem contrato | cinza discreto, 0,72, sem tracejado | — |
| na fila / lendo | 0,32 | — |
| lido | 0,50 | — |
| conferido | 0,75 | — |
| falha ao ler | 0,75 | `!` |
| arquivado | cinza discreto, 0,72 | — |
| **não concilia** | 0,75 | o número `N` |
| **conciliado** | **1,0 + halo azul 3px a 16%** | — |

A marca **nunca** fica âmbar nem vermelha. Quem alarma é o badge, e `!` ganha do número, porque `!` significa que o veredito não pode ser confiado.

**Vocabulário.** *Conferir* = validar a leitura contra o papel, campo a campo, na ficha. *Conciliar* = bater a leitura com o cadastro. São coisas diferentes e a tela diz as duas com todas as letras. Enquanto a conciliação não existia, o texto de `conferido` dizia, sem rodeio: *"Ainda não foi comparado com este cadastro."*

**A logo é o prêmio.** O degrau de cima é a marca inteira, idêntica à logo, com halo. Ele existe só no conciliado. Isso decidiu contra a **regra do silêncio** (esconder a marca nos estados que não pedem nada): esconder o prêmio anula o prêmio. A regra ficou de fora, e é uma linha em `marcaLegal` se um dia quisermos.

**Divisão de portas.** *Importar contrato* saiu dos três pontos e vive só dentro do balão da marca. O ⋮ ficou com três itens: Histórico de reajustes · Editar · Excluir.

---

## Prompt 24 — a forma

- Tarja fora; `faixaEstado` e `classeTom` apagadas.
- Marca nova em `src/components/legal/LegalMarcaBotao.tsx`, com `Popover` do shadcn. Fecha com `Esc`, clique fora e rolagem; só um aberto por vez.
- `marcaLegal()` nova em `src/lib/legal/upload.ts`, irmã da que saiu.
- **O link passou a cair no contrato certo.** O `abrir ›` antigo ia para `/legal/contratos` — a lista pelada, sem id; o contrato só sobrevivia no `aria-label`. Agora `EstadoContrato` carrega `contratoId` (o `c.id` já estava em mãos dentro do handler e nunca era gravado no payload) e o balão aponta para `/legal/contratos/$contratoId`.
- `ImportarContratoPanel` virou `Dialog` — antes era um card no fluxo da página, montado abaixo do cabeçalho; com o gatilho no meio de uma lista ele abriria fora da vista.
- **`Total est.` teve o cálculo corrigido ao mudar de lugar.** Era `prazo × monthly_value`, ignorando `meta.steps`: num contrato escalonado multiplicava o prazo inteiro pelo primeiro degrau. Passou a somar `effectiveMonthlyValue` mês a mês. Ficando encostado no valor mensal — que já honrava os degraus — a contradição ficaria escancarada.

### As duas contas, refeitas à mão contra os degraus do banco

**ACADEMIA** — Dez/2024→Nov/2029, 60 meses. Cinco meses a 38.000 (Dez/24 a Abr/25, a âncora segurando), 12.000, 30.000, 34.000, e 52 meses a 38.000 = **R$ 2.242.000**. Era 2.280.000. Diferença de exatamente 38.000, que é 26.000 + 8.000 + 4.000.

**ESTACIONAMENTO** — Mar/2026→Fev/2036, 120 meses. Três a 7.000, três a 10.000, 114 a 12.000 = **R$ 1.419.000**.

---

## Prompt 25 — a conciliação

A pedra do caminho: **a lista não tinha dado nenhum de comparação.** `listEstadoPorExtra` lia só `legal_contratos` e `legal_documentos` — status e páginas. Nunca tocava em `legal_campos`, `legal_faixas` nem `extras`.

A comparação existia, mas montada **dentro do componente da ficha**: dezenove linhas soltas no corpo, entre as ~483 e ~510, que decidiam quais entradas iam para as funções puras. As funções (`compararCampo`, `resumoComparacao`, `placarCadastro`, `stepsEsperados`, `compararEscalonamento`) já estavam prontas e testadas. Faltava a montagem e uma consulta em lote.

O que o 25 fez:

1. **Extraiu `vereditoDoContrato`** para o módulo compartilhado. A ficha passou a chamá-la no lugar das dezenove linhas — e ficou visualmente idêntica. Cartão e ficha não podem mais discordar, por construção.
2. **Três `.in()` novas** na consulta que já existia, com colunas estreitas: `legal_campos` **sem `trecho` nem `observacao`** (texto longo que não entra em conta nenhuma), `legal_faixas`, `extras` só com as colunas de conta. As três só rodam quando há cadeia `conferido`.
3. **Estados novos** em `marcaLegal`, e as frases das divergências montadas na função pura — texto puro, sem JSX, para que os dois lugares digam a mesma coisa.

### Duas regras que ficaram escritas

**A âncora vem do campo lido.** `aluguelBase` sai do `valorNum` do campo `aluguel_mensal`, nunca do `monthly_value` do cadastro.

**Sem regime, nunca concilia.** Se ninguém respondeu quando o contrato paga e alguma comparação dependeu disso (`semRegime`), a marca não pode dizer que concilia mesmo que as contas fechem — o início da vigência foi comparado sem o deslocamento que o regime manda aplicar. Fica no `!` e diz que falta responder.

### Custo medido

`listEstadoPorExtra` dispara **7 consultas no total para a rede inteira**, nenhuma por linha. As três novas trouxeram 16 linhas de `legal_campos`, 4 de `legal_faixas` e 2 de `extras`.

### Conferido na tela

| | cartão | ficha |
|---|---|---|
| ACADEMIA | marca cheia + halo `rgba(70,138,221,.16) 0 0 0 3px`, "Conciliado com o contrato", **4 de 4 conferem**, trilha com a quarta etapa `Conciliado` | **4 de 4 conferem** |
| ESTACIONAMENTO | 0,75 + badge `1`, "Não concilia · 1 divergência", *"Aluguel mensal: o contrato diz R$ 12.000,00, o cadastro tem R$ 7.000,00"*, **1 de 3 divergem**, botão `Ver e corrigir` | **1 de 3 divergem** |

Os dois links caem na ficha certa: `/legal/contratos/72e1ec95-…` e `/legal/contratos/b7fe52fd-…`.

---

## O que ficou de fora, de propósito

**"Conciliar com um já enviado".** O balão do "sem contrato" tem só *Importar contrato*. O segundo caminho — ligar a este cadastro um PDF que já está no M4 Legal sem `extra_id` — precisa de um seletor próprio, com consulta e diálogo. É fatia separada.

**A regra do silêncio.** Ver acima.

**Âncora por campo na ficha.** `Ver e corrigir` cai na ficha certa mas não desce até o campo — não há `id=` nos cards de campo, nem `scrollIntoView`. Pequeno, mas é peça.

---

## Miudezas abertas

- **O balão pula.** Ao abrir `detalhes ›` o painel cresce, não cabe embaixo da marca e o Radix vira para cima — salta de junto do cartão para cima do título da página. É `collisionPadding` / altura reservada.
- **O botão da marca é 26×28.** O `LegalMark` dentro é 26×26; os 2px vêm do baseline do inline-flex. Um `block` resolve.
- **Não exercitados na tela:** o estado "sem contrato" e o Dialog de importar (as duas locações têm contrato — não vale inventar cadastro para testar), e o caso do não-administrador. O ramo existe no código, com a trava de permissão e o motivo.

## Uma armadilha adiada

Quando os degraus do ESTACIONAMENTO finalmente forem lidos — depende da **terceira forma de faixa, a posição na série** —, a base dele vira R$ 7.000 e o `aluguel_mensal` continua R$ 12.000. Aí a comparação do aluguel vira **falso positivo**, porque a escada já cobre a vigência inteira. Hoje não dispara porque não há faixa nenhuma. Continua na lista da faxina, onde já estava: *a comparação do aluguel tem de ficar calada quando a escada cobre a vigência*.

E o `Total est.` de R$ 1.419.000 carrega o erro conhecido: o cadastro põe R$ 12.000 a partir de Set/2026, o contrato manda a partir do 13º mês, que é Mar/2027. Seis meses × R$ 2.000 = R$ 12.000 a mais.

---

## Dois alertas do Lovable que eram falsos

Apareceram como "2 problemas encontrados enquanto você estava ausente", com botão *Tentar corrigir*. **Nenhum dos dois foi clicado.** Conserto automático de permissão em banco com dado financeiro não se deixa acontecer sem olhar.

**"Care module pages fail to load: permission denied for function".** Falso. No banco, `care_is_admin_or_gg`, `care_can_access_unit` e `is_approved` têm `authenticated=X`, e as 30 tabelas `care_*` têm `arwdDxtm` para `authenticated`. Ninguém logado está sendo barrado. O provável ruído no log é requisição **anônima**: `anon` não tem `EXECUTE` nessas funções, então um pedido feito antes da sessão hidratar erra "permission denied for function" em vez de voltar vazio. Dar `EXECUTE` ao `anon` seria alargar acesso para calar log — não fizemos.

**"Conciliation tab lost its pending-count badge".** Falso, e atrasado um dia. O badge foi removido de carona no commit `cdb619a2` (25/08) e restaurado em `aea2dea` (26/08) — está no `Ficha_de_Conferencia_e_Badge_Perdido_2026-08-26`. Visto na tela hoje: **CONCILIAÇÃO 3444**.

