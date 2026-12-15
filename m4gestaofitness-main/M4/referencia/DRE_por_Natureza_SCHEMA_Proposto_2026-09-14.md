---
tipo: referencia
area: finance
data: 2026-09-14
estado: DESENHO — nada em src/, nenhuma migration; é a proposta do `SCHEMA` reestruturado, para a frente 1 do registro 1730
---

# DRE por natureza — o `SCHEMA` proposto (mockup do dado, 14/09/2026)

> O que o registro `2026-09-14_1921_*` decidiu, na forma que `src/lib/finance/schema.ts` vai ter.
> Não é código a copiar cegamente: é o desenho, com o mapa de ids e o custo em dado e em testes.
> Régua do §1: os números de dado (extras, custom_rows, monthly_entries) são de 14/09 e se remedem antes de mexer.

## 1. A forma

Hoje `DreGroup` tem `sign` e `isFinancing`; `calcMonth` lê `entries["investimentos"]` e `entries["amortizacao_extra"]`
por id cravado (schema.ts:213, :216). A proposta troca o `if` pelo **papel** do grupo — o mesmo princípio do §2
(«se muda por categoria, é campo na ficha»): `calcMonth` soma por papel e nunca conhece id.

```ts
/** Como o grupo entra no resultado. `caixa` não entra: movimenta caixa, não resultado. */
export type Papel = "receita" | "deducao" | "variavel" | "fixo" | "da" | "financeiro" | "caixa";

export interface DreRow {
  id: string;
  name: string;
  onlyMonths?: number[];
  /** sub-rótulo dentro do grupo (Encargos · Sistemas · Serviços profissionais · Contratos de manutenção…) */
  sub?: string;
  /** dentro de um grupo de saída, esta linha ENTRA (rendimento de aplicação, aporte de sócio) */
  entrada?: boolean;
  /** vem de cálculo ou de cronograma; a tela não digita (juros e principal de financiamento_parcelas, depreciação do Care) */
  calculada?: boolean;
  /** se desdobra por imóvel (Ocupação): a soma é da linha; o imóvel é campo da custom row, não parte do nome */
  porImovel?: boolean;
}

export interface DreGroup {
  id: string;
  label: string;
  papel: Papel;
  rows: DreRow[];
}
```

## 2. Os grupos — 11, com ids definitivos

Regra dos ids: **grupo que sobrevive mantém o id de hoje** (`extras.row_id` de `despesa`/`entrada` grava o id do
GRUPO — mudar sem precisão é migration de dado). Grupo novo ganha id novo. Dois grupos morrem: `encargos` (entra em
`pessoal`) e `naoop` (vira três lugares).

| # | id | label | papel | linhas | de onde vêm |
|---|---|---|---|---:|---|
| 01 | `rec` | Receita Bruta | receita | 3 | igual |
| 02 | `deducoes` | (–) Deduções da receita | deducao | 3 | `imposto` (de encargos) + 2 novas |
| 03 | `variaveis` | (–) Custos e despesas variáveis | variavel | 5 | 4 de `oper` + `comissoes` de `pessoal` |
| 04 | `pessoal` | (–) Folha e encargos | fixo | 13 | os 10 de pessoal (sem comissoes) + 3 de `encargos` |
| 05 | `ocup` | (–) Ocupação e estrutura | fixo | 11 | os 8 + 3 novas (ECAD saiu em 15/09: não se paga) |
| 06 | `manut` | (–) Manutenção | fixo | 4 | os 3 + `manut_estofado` (volta) |
| 07 | `mkt` | (–) Marketing | fixo | 3 | igual |
| 08 | `oper` | (–) Administrativo | fixo | 6 | os 6 fixos de `oper` |
| 09 | `da` | (–) Depreciação e amortização | da | 2 | novas, calculadas |
| 10 | `financeiro` | (±) Resultado financeiro | financeiro | 4 | `juros`→`tarifas_bancarias`; juros da parcela; 2 novas |
| — | `caixa` | Abaixo da linha | caixa | 4 | `amortizacao_extra`, `investimentos` (de naoop); principal da parcela; aportes |

**Subtotais que o motor passa a produzir** (não são grupos): Receita Líquida (01−02) · Margem de Contribuição
(−03) · EBITDA (−04…08) · EBIT (−09) · Resultado Líquido (±10). `caixa` fica fora de todos.

## 3. O `SCHEMA`, linha a linha

```ts
export const SCHEMA: DreGroup[] = [
  { id: "rec", label: "Receita Bruta", papel: "receita", rows: [
    { id: "vendas", name: "Vendas" },                       // ⚠️ desdobrar (recorrente/avulso/adesão/personal/produtos) é decisão aberta
    { id: "gympass", name: "Wellhub (GymPass)" },
    { id: "totalpass", name: "TotalPass" },
  ]},
  { id: "deducoes", label: "(–) Deduções da receita", papel: "deducao", rows: [
    { id: "das", name: "Impostos sobre receita (Simples / DAS)" },   // era `imposto`, em encargos
    { id: "inadimplencia", name: "Inadimplência do mês" },           // nova — kpi_inadimplentes conta pessoas, não dinheiro
    { id: "cancelamentos", name: "Cancelamentos e estornos" },       // nova — PIX DEVOLVIDO / ESTORNO do extrato
  ]},
  { id: "variaveis", label: "(–) Custos e despesas variáveis", papel: "variavel", rows: [
    { id: "royalties", name: "Royalties" },                          // de oper
    { id: "taxas", name: "Taxas de cartão / maquininha" },           // de oper — MDR é variável; tarifa de conta NÃO é (vai para financeiro)
    { id: "fpp", name: "Fundo de propaganda (FPP)" },                // de oper
    { id: "evo_rec", name: "EVO Recorrência" },                      // de oper
    { id: "comissoes", name: "Comissões e bonificações" },           // de pessoal — manual até Human/Comercial (decisão 1)
  ]},
  { id: "pessoal", label: "(–) Folha e encargos", papel: "fixo", rows: [
    { id: "salarios", name: "Salários" },                            // = o que sai no dia 5 (decisão 2)
    { id: "vales", name: "Vales (dia 20)" },                         // fica (decisão 2)
    { id: "prolabore", name: "Pró-labore" },
    { id: "professores", name: "Modalidades" },
    { id: "folguistas", name: "Folguistas" },
    { id: "vt", name: "Vale-transporte (VT)" },
    { id: "vr", name: "Vale-refeição (VR)" },
    { id: "decimo", name: "Décimo Terceiro (13º)", onlyMonths: [10, 11] },  // caixa por ora (decisão 3); provisão vem com o Human
    { id: "ferias", name: "Férias" },
    { id: "rescisoes", name: "Rescisões" },
    { id: "inss", name: "INSS", sub: "Encargos" },                   // de encargos
    { id: "fgts", name: "FGTS", sub: "Encargos" },                   // de encargos
    { id: "sindicato", name: "Sindicato", sub: "Encargos" },         // de encargos
  ]},
  { id: "ocup", label: "(–) Ocupação e estrutura", papel: "fixo", rows: [
    { id: "aluguel", name: "Aluguel", porImovel: true },
    { id: "iptu", name: "IPTU", porImovel: true },
    { id: "condominio", name: "Condomínio", porImovel: true },
    { id: "energia", name: "Energia elétrica", porImovel: true },
    { id: "agua", name: "Água", porImovel: true },
    { id: "internet", name: "Internet" },
    { id: "telefone", name: "Telefone" },
    { id: "limpeza_prod", name: "Produtos de Limpeza" },
    { id: "seguranca", name: "Segurança e monitoramento" },          // nova — operação 24 h
    { id: "seguros", name: "Seguro do imóvel", porImovel: true },    // nova — cadeia «seguro» no Legal (apólice por imóvel)
    { id: "alvaras", name: "Alvarás e licenças" },                   // nova
  ]},
  { id: "manut", label: "(–) Manutenção", papel: "fixo", rows: [   // um grupo, manual; Care/Supply viram ORIGEM depois (decisão 9)
    { id: "manut_maq", name: "Maquinário / Preventiva", sub: "Contratos de manutenção" },
    { id: "manut_ar", name: "Ar-condicionado", sub: "Contratos de manutenção" },
    { id: "manut_estofado", name: "Estofados (reforma por desgaste)", sub: "Por desgaste" },  // volta — saiu em 02/07 (3e02ca15)
    { id: "manut_estrutura", name: "Estrutura", sub: "Avulsa" },   // reparo; reforma é CAPEX → `investimentos`
  ]},
  { id: "mkt", label: "(–) Marketing", papel: "fixo", rows: [
    { id: "mkt_social", name: "Social Media", sub: "Agência e contratos" },
    { id: "mkt_gestor", name: "Gestor de Tráfego", sub: "Agência e contratos" },
    { id: "mkt_trafego", name: "Tráfego Pago", sub: "Mídia" },
  ]},
  { id: "oper", label: "(–) Administrativo", papel: "fixo", rows: [
    { id: "evo", name: "EVO (licença)", sub: "Sistemas" },
    { id: "evo_nf", name: "EVO Nota Fiscal", sub: "Sistemas" },
    { id: "software", name: "Conciliação Bancária", sub: "Sistemas" },
    { id: "ponto", name: "Controle de Ponto", sub: "Sistemas" },
    { id: "contabil", name: "Contabilidade", sub: "Serviços profissionais" },
    { id: "juridico", name: "Jurídico", sub: "Serviços profissionais" },
  ]},
  { id: "da", label: "(–) Depreciação e amortização", papel: "da", rows: [
    { id: "deprec_equip", name: "Depreciação de equipamentos", calculada: true },   // do Care (180 máquinas)
    { id: "amort_benfeitorias", name: "Amortização de benfeitorias", calculada: true },
  ]},
  { id: "financeiro", label: "(±) Resultado financeiro", papel: "financeiro", rows: [
    { id: "juros_fin", name: "Juros de financiamentos", calculada: true },   // financiamento_parcelas.encargos_remuneratorios (era metade de `emprestimos`)
    { id: "tarifas_bancarias", name: "Tarifas bancárias" },                 // era id `juros` em naoop — FORA do EBITDA (decisão 4)
    { id: "rendimentos", name: "Rendimentos de aplicação (ContaMax)", entrada: true },  // nova
    { id: "iof_mora", name: "IOF, multas e juros de mora" },                 // nova
  ]},
  { id: "caixa", label: "Abaixo da linha", papel: "caixa", rows: [
    { id: "principal", name: "Amortização de principal", calculada: true },  // financiamento_parcelas.amortizacao (a outra metade de `emprestimos`)
    { id: "amortizacao_extra", name: "Amortização extraordinária" },        // de naoop — já era excluída do resultado
    { id: "investimentos", name: "Investimentos (CAPEX)" },                 // de naoop — hoje entra como despesa (defeito 1)
    { id: "aportes", name: "Aportes de sócio / distribuição de lucros", entrada: true },  // nova — hoje aporte «entrada» cai em faturamento
  ]},
];
```

**Contagem:** 54 linhas de resultado + 4 abaixo da linha = **58**, em 10 grupos de resultado + 1 de caixa
(hoje: 46 em 8). Linhas de imóvel («Energia — Estacionamento») **não** são do `SCHEMA`: são `custom_rows` com
`imovel_id` (decisão 6), criadas pelo cadastro do imóvel.

## 4. O mapa dos ids — o que muda de verdade

| categoria | ids |
|---|---|
| **grupos que morrem** (2) | `encargos` → `pessoal` · `naoop` → `financeiro` / `caixa` |
| **grupos novos** (5) | `deducoes` · `variaveis` · `da` · `financeiro` · `caixa` |
| **linhas que trocam de id** (3 → 4) | `imposto` → `das` · `juros` → `tarifas_bancarias` · `emprestimos` → `juros_fin` + `principal` |
| **linhas que trocam de grupo, mesmo id** (10) | `comissoes` (pessoal→variaveis) · `inss` `fgts` `sindicato` (encargos→pessoal) · `royalties` `taxas` `fpp` `evo_rec` (oper→variaveis) · `amortizacao_extra` `investimentos` (naoop→caixa) |
| **linhas novas** (11) | `inadimplencia` `cancelamentos` `seguranca` `seguros` `alvaras` `manut_estofado` `deprec_equip` `amort_benfeitorias` `rendimentos` `iof_mora` `aportes` — (`ecad` saiu em 15/09: a academia não paga) |
| **iguais** (33) | todo o resto |

## 5. O que `calcMonth` passa a devolver

```ts
export interface MonthSummary {
  receitaBruta: number;
  deducoes: number;
  receitaLiquida: number;      // 01 − 02
  variaveis: number;
  margemContribuicao: number;  // RL − 03
  fixos: number;               // 04 + 05 + 06 + 07 + 08
  ebitda: number;              // MC − fixos
  da: number;
  ebit: number;                // EBITDA − D&A
  financeiro: number;          // saídas − entradas do grupo 10 (negativo = custo)
  resultado: number;           // EBIT + financeiro
  margem: number;              // resultado / receitaLiquida, em %
  pontoEquilibrio: number;     // (fixos + da − financeiro) / (MC / RL)
  abaixoDaLinha: number;       // saídas − entradas do grupo `caixa`
  caixaGerado: number;         // EBITDA − juros − tarifas − abaixoDaLinha (o método indireto começa aqui)
  byGroup: Record<string, number>;
}
```

Regras, sem id cravado: soma por `papel`; dentro de um grupo, linha com `entrada: true` entra com sinal contrário;
`onlyMonths` continua valendo; `calculada` diz à TELA que não se digita — o motor soma o que estiver em `entries`
(o cronograma continua produzindo as linhas sintéticas, agora em `juros_fin` e `principal` em vez de `emprestimos`).
O `includeFin` desaparece: financeiro sempre entra no resultado, nunca no EBITDA; `caixa` nunca entra no resultado.
`FINANCING_GROUP_ID` e `REVENUE_GROUP_ID` (0 importadores) saem.

## 6. O custo em dado — medir antes, remedir depois (14/09, RDP)

- `extras.row_id` de `despesa`/`entrada` guarda **grupo**: os cadastros em `encargos` migram para `pessoal`
  (update = migration). `ocup`, `pessoal`, `manut`, `mkt`, `oper`, `rec` sobrevivem sem toque.
- `custom_rows.group_id` e `row_order.group_id`: mesmo tratamento. ⚠️ Errata (medido 14/09): `row_order` tem 8 linhas,
  **todas `group_id='ocup'`** — são as 8 linhas de Ocupação, não «os 8 grupos»; 0 toque.
- `monthly_entries.row_id`: 66 linhas de teste (202605–202606). As de `imposto`, `juros`, `emprestimos`,
  `investimentos`, `amortizacao_extra` são as únicas afetadas — contar antes; update é migration, nunca delete.
- `banco_conciliacoes`: 0 linhas. `extras.server.ts:21` DESCARTA os 9 extras `kind='financiamento'` persistidos
  (`row_id=emprestimos` — ⚠️ errata: são gravados, não sintéticos) e gera as linhas sintéticas em cima: hoje
  `emprestimos` e `amortizacao_extra` — passa a gerar `juros_fin` + `principal` (das colunas `encargos_remuneratorios`
  e `amortizacao` de `financiamento_parcelas`; medido: 420/420 parcelas fecham `valor_parcela = amortizacao +
  encargos` ± R$ 0,01) + `amortizacao_extra`. O `row_id` dos 9 persistidos é decisão (D1/D25 da conciliação).
- `fonteHistorico.ts` (regras «TARIFA…» → `juros`, «PAGAMENTO DARF» → `imposto`, «PREST. EMPREST» → `emprestimos`)
  troca três `rowId`; o arame «toda regra aponta para linha que existe» pega se esquecer.

## 7. O custo em testes (medido no registro 1921)

- 87 testes em 11 arquivos cravam ids — a maioria sobrevive (33 ids iguais + 10 que só mudam de grupo). Quebram de
  propósito: `destinoDoCadastro.test.ts:22` (8/46 → 11/58), os que citam `emprestimos` (`balde`, `auditoriaDre:157`
  `LINHAS_SO_CRONOGRAMA`, `fonteCadastro`, `sugestoes`, `ordem`, `meta`), `fonteHistorico:39-44` (o nome de `juros`)
  e `:52-53` (`imposto`, `emprestimos`).
- `auditoriaDre.test.ts:131-152` (3 testes) congela o defeito 1 e **vira** a nova fórmula: `ebitda` sem
  `investimentos`, `resultado` com juros e sem principal.
- `balde.test.ts:59-66` (6) — `investimentos` continua não-financiamento; `emprestimos` deixa de existir.
- `ia/invariantes.ts:54-56` repete a fórmula velha em produção — muda junto.

## 8. Decisões ainda abertas que este desenho não fecha

- Desdobrar `vendas` (recorrente · avulso/diárias · adesão · personal · produtos) — o EVO sabe; a tela de hoje
  grava `vendas` + `taxas` juntas no `SalesEditor`.
- «Não se aplica» por unidade (linha que nunca tem) — hoje só o «não tem» mensal.
- Onde o bloco de caixa mora (sob lançamentos, aba própria, conciliação).
- Reajuste por índice como proposta no aniversário (locação, e depois seguro).
