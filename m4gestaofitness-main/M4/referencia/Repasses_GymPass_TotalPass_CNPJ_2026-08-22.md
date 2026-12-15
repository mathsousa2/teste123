---
tipo: referencia
area: finance
---

# Repasses GymPass e TotalPass — identificados pelo CNPJ

**22/08/2026** · complementa `M4/Motor_DRE_Regras_Conferidas_2026-08-22.md`

## O que foi confirmado

Consulta na base pública de CNPJ, 22/08/2026:

| CNPJ | Razão social | O que é |
|---|---|---|
| `27.059.627/0001-74` | **TOTAL PASS PARTICIPAÇÕES LTDA** | TotalPass |
| `15.664.649/0001-84` | **GPBR PARTICIPAÇÕES LTDA** | Gympass / Wellhub |

No extrato da RDP em agosto:

| Data | Lançamento | Valor | Linha do DRE |
|---|---|---|---|
| 20/08 | `PIX RECEBIDO · 27059627000174` | **133.511,46** | TotalPass |
| — | `TED RECEBIDA · 15664649000184` | **130.087,82** | GymPass |

Ordem de grandeza compatível com maio (gympass 129.867,22 · totalpass
128.648,76), mas a identificação vem do CNPJ, não do valor.

## O que muda

Essas duas linhas eram **100% digitadas à mão**, e o app já dizia por quê: o
editor delas em `lancamentos.tsx` é um campo chamado, literalmente,
**"Repasse (o que caiu do banco)"**. O número sempre veio do banco — só que pela
cabeça de alguém. Agora vem do extrato.

Concreto, sem esperar a tela de conciliação existir: agosto da RDP já tem os dois
números acima para lançar. E quando a carga histórica rodar, julho pode ser
conferido do mesmo jeito — se o que foi digitado divergir do que o banco recebeu,
é achado de verdade.

## O que NÃO muda — e uma correção

**Não existe conferência cruzada com o EVO para essas linhas.** Eu havia sugerido
mostrar "EVO × banco" lado a lado; está errado. Conferido no código:

- `evoImportPreview` classifica recebível por **nome do meio de pagamento**
  (`classifyLine`: contém "gympass" → gympass; "wellhub"/"totalpass" → totalpass;
  senão vendas). Como GymPass e TotalPass **não pagam recebível a recebível**,
  nenhum meio de pagamento com esse nome aparece — o total dá **R$ 0,00**.
- O diálogo de conferência nem mostra esse zero: a linha aparece com o selo
  **"o EVO não tem"** e um traço, com o texto *"a plataforma paga por repasse
  mensal, não recebível a recebível. Continua sendo lançado à mão."*

Ou seja: o banco não é uma segunda fonte para conferir contra o EVO — **é a
única fonte**. Isso torna a regra por CNPJ mais importante, não menos.

Também continuam manuais os **check-ins** (`kpi_checkins_gp` / `kpi_checkins_tp`),
que são informativos e não afetam o DRE.

## Por que a regra por CNPJ é a mais segura da tela

O CNPJ do pagador **não muda de mês para mês**. Não depende de valor (muda todo
mês), de data (varia com dia útil) nem de texto livre (o banco trunca em 24
caracteres). É mais forte que o casamento por valor usado nas parcelas de
financiamento. Por isso entrou no protótipo como regra **embutida**, não
aprendida:

```js
if (/15664649000184/.test(complemento))  → linha: gympass
if (/27059627000174/.test(complemento))  → linha: totalpass
```

Continua sendo **sugestão**, não aplicação automática: o valor entra numa linha de
receita do DRE e o usuário confirma com um clique. Depois de duas confirmações, a
memória permite marcar como automática — mesmo caminho de qualquer outra regra.

## Cuidados na implementação

- **Somar, não substituir.** Se o repasse vier partido em duas transferências no
  mesmo mês, as duas somam na linha. O motor já faz isso, e a tela pergunta
  quando a linha já tem valor.
- **Nem todo crédito desses CNPJs é repasse.** Estorno ou ajuste viria do mesmo
  pagador. Como a regra é sugestão e não aplicação, isso está coberto.
- **Vale para ARI e TAI**, com os mesmos CNPJs, quando entrarem na integração.

## Dívida encontrada de passagem

`evoAplicarNoDre` valida `rowId: z.enum(["vendas","gympass","totalpass","taxas"])`
— ou seja, o **servidor aceita** escrever gympass e totalpass. Quem impede é só o
filtro do cliente (`linhasParaGravar` sobre `LINHAS_SUBSTITUIVEIS`). O próprio
arquivo se declara "SEGUNDA PORTA DE ESCRITA EM `monthly_entries`". Estreitar o
enum para `["vendas","taxas"]`, ou rejeitar `LINHAS_SEM_EVO` no servidor, fecha a
porta. Não é urgente — nenhum caminho da UI chega lá.

## Fontes

- [Total Pass Participações Ltda — CNPJ 27.059.627/0001-74 (Econodata)](https://www.econodata.com.br/consulta-empresa/27059627000174-total-pass-participacoes-ltda)
- [GPBR Participações Ltda / Gympass — CNPJ 15.664.649/0001-84 (Portal da Transparência)](https://portaldatransparencia.gov.br/pessoa-juridica/15664649000184)

