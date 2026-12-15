---
tipo: referencia
area: finance
---

# Snapshot dos financiamentos da RDP — 10/08/2026

> Retrato tirado **antes** de o Gustavo apagar os cadastros da Rio das Pedras para recadastrar a partir dos contratos reais.
> Fonte: tabela `extras` (`kind='financiamento'`, `unit_id='rdp'`), projeto Lovable `m4gestaofitness`. Leitura apenas, nada alterado.
> Serve de linha de base para comparar **o que estava cadastrado** × **o que o contrato realmente diz**.

---

## OS 9 FINANCIAMENTOS CADASTRADOS

Posição calculada em **agosto/2026**. Lembrando que o banco é **0-indexed** (`start_month=0` = janeiro) — as datas abaixo já estão convertidas.

| Rótulo | Parcela | Início | Fim previsto | Parcela nº | Restam | Soma das parcelas futuras | Soma total (parc × n) |
|---|---:|---|---|---:|---:|---:|---:|
| CDC (ARICANDUVA) | 9.846,76 | JUN/2025 | MAI/2030 | 15/60 | 45 | 443.104,20 | 590.805,60 |
| CDC (ARICANDUVA) | 21.397,28 | DEZ/2024 | NOV/2029 | 21/60 | 39 | 834.493,92 | 1.283.836,80 |
| CDC (X4) | 8.421,89 | MAR/2026 | FEV/2030 | 6/48 | 42 | 353.719,38 | 404.250,72 |
| CDC LIFE FITNESS | 4.393,18 | MAR/2025 | FEV/2028 | 18/36 | 18 | 79.077,24 | 158.154,48 |
| CDC MOVEMENT | 13.831,16 | DEZ/2024 | NOV/2029 | 21/60 | 39 | 539.415,24 | 829.869,60 |
| CDC TOTAL HEALTH (A) | 14.949,81 | MAI/2025 | ABR/2030 | 16/60 | 44 | 657.791,64 | 896.988,60 |
| FGI (LEANDRO) | 20.189,48 | MAR/2025 | FEV/2029 | 18/48 | 30 | 605.684,40 | 969.095,04 |
| LIFE (ARICANDUVA) | 49.862,81 | MAI/2026 | **AGO/2026** | **4/4** | 0 | 0,00 | 199.451,24 |
| ROTHA | 12.042,46 | JAN/2025 | JUN/2026 | **quitado** | 0 | 0,00 | 216.764,28 |

**Parcela somada de agosto/2026: R$ 142.892,37** (8 contratos ativos; ROTHA já saiu).
**Soma das parcelas futuras (set/26 em diante): R$ 3.513.286,02.**
**Soma total de tudo que foi contratado: R$ 5.549.216,36.**

⚠️ Esses dois últimos números são **soma de parcelas, não saldo devedor**. Incluem os juros futuros embutidos em cada parcela. O Finance hoje não sabe a diferença — ver "O buraco central" abaixo.

### Campos que o cadastro guarda hoje
`label` · `monthly_value` · `start_year`/`start_month` · `installments_total` · `row_id` (linha do DRE) · `notes` · `meta`.
Nos 9 registros: `category` **100% nulo**, `notes` **100% nulo**, `end_year`/`end_month` **100% nulos** (o fim é derivado de início + nº de parcelas). Três têm `meta.refYear/refMonth` gravado (o mês de referência preservado na edição — a correção do bug junho→julho).

Todos os 9 apontam para a mesma linha `emprestimos`. Nenhum lançamento em `monthly_entries` (só as linhas `emprestimos` e `juros` zeradas em jun/2026): o valor mensal é **calculado a partir do cadastro**, não gravado mês a mês.

---

## O BURACO CENTRAL

O cadastro atual responde **"quanto sai do caixa este mês"** e só isso. Ele não responde:

- **Quanto eu ainda devo?** (saldo devedor ≠ soma das parcelas restantes)
- **Quanto disso é juro?** Tudo entra como despesa cheia em `emprestimos`. A linha `juros` existe e está zerada — ou seja, o custo financeiro real da RDP está invisível no DRE.
- **De quem é essa dívida?** Sem banco, sem nº de contrato, sem taxa, sem garantia, sem vencimento no mês.
- **E se a parcela mudar?** Modelo de valor fixo replicado. Carência, balão, pós-fixado e reajuste não cabem.

---

## ACHADOS DA CONFERÊNCIA (o que já dá pra ver sem o contrato)

**A1 — Falta o maior financiamento da RDP.** O levantamento de abr/mai 2026 (prompt do GymFi) lista **FGI Santander R$ 66.193,32** como a maior dívida da unidade. No cadastro só existe **FGI (LEANDRO) R$ 20.189,48**. O Santander não está lá. Se ele existe de verdade, o Finance está subestimando a saída mensal da RDP em ~46% (142,9 mil cadastrados vs ~209 mil reais).

**A2 — Dois contratos com rótulo idêntico.** "CDC (ARICANDUVA)" aparece duas vezes (9.846,76 e 21.397,28), com prazos e inícios diferentes. Impossível distinguir na tela. O de 9.846,76 é, muito provavelmente, o que o levantamento antigo chamava de **"CDC SEM IDENTIFICAÇÃO R$ 9.846,72"** — o alerta vermelho que nunca foi resolvido. Continua sem identificação, só que agora com nome emprestado.

**A3 — Divergência de centavos com o levantamento anterior.** CDC (X4): cadastrado **8.421,89**, levantamento diz **8.412,59** (dígitos trocados). Um dos dois está errado; o contrato decide.

**A4 — Contratos de Aricanduva pagos pela RDP.** Três dos nove (CDC ARICANDUVA ×2, LIFE ARICANDUVA) são, pelo nome, ativos de outra unidade sendo pagos pelo caixa da RDP. Hoje o modelo tem **um** vínculo de unidade — quem paga. Não existe "unidade dona do ativo". Isso distorce a comparação entre unidades e o resultado do sócio.

**A5 — Nada avisa fim de contrato.** LIFE (ARICANDUVA) está na **parcela 4 de 4 — a última é este mês**, e a partir de setembro liberam-se R$ 49.862,81/mês de caixa. ROTHA **encerrou em junho/2026** e o cadastro não mostra "quitado" em lugar nenhum. Duas informações de peso que o app tem e não comunica.

**A6 — Investimentos caindo na linha errada.** Dos 7 `kind='investimento'` da RDP, **5 apontam para `manut_estrutura`** e só 1 para `investimentos` (CAMERAS). Câmera, catraca, celular e relógios estão somando dentro de manutenção. Vale decidir na mesma leva, já que investimento usa o mesmo modelo de parcela do financiamento.

---

## PRÓXIMO PASSO

Aguardando os contratos do mês (PDF/foto) para extrair o modelo de dados real e propor o novo formato de cadastro. Antes de qualquer escrita no banco, a entrega é uma **tabela de conferência**: uma linha por contrato, com o que está cadastrado hoje ao lado do que o contrato diz, e coluna de veredicto (confere / diverge / não existia).

---

*Snapshot de 10/08/2026. Complementa `Conferencia_Finance_2026-07-25.md`. IDs A1–A6.*

