---
data: 2026-09-16 15:12 UTC
titulo: Junho e maio de Rio das Pedras por competência trazem milhares de «cobranças na recepção» de R$ 11,03 (junho: 3.063 linhas, R$ 149.526, quase a base inteira) — nada lançado; o Gustavo assume os lançamentos daqui em diante e vai conferir os de ontem contra a realidade
estado: PRODUÇÃO — dumps de RDP junho (4.711 itens, 33 requisições) e maio (2.807, 23) regravados por competência; NENHUMA linha do DRE gravada hoje; junho de RDP está aberto (o Gustavo reabriu às 02:57 UTC), com Vendas 200.850,19 do lançamento antigo por caixa; ARI e TAI junho continuam fechados. Cota do EVO: 56 de 100 no dia. Decisão do Gustavo: chega de lançamentos por mim
resumo: ao importar junho de RDP (aberto) para lançar, o mês veio com R$ 349.353 de vendas por competência onde os outros meses dão ~215k: 1.400 recebíveis de cartão (R$ 186k, normal) + 3.063 «Transferência» de origem «Collection by reception»/«Outstanding balance charge», R$ 149.526, 1.766 pagadores distintos, valor mais comum R$ 11,03, um por aluno; maio tem 1.068 (R$ 63.469, 1.063 pagadores); julho em diante quase nada (52, 26, 2 linhas). O extrato tem PIX recebido de 125–190k todo mês, então não distingue. Parei sem gravar e perguntei o que são; ele decidiu que os lançamentos passam a ser dele, depois de conferir os de ontem (jul/ago/set × 3) com a realidade. Nasce a leva 2e (dívidas declaradas: tokens no diálogo do EVO, estado «parcial» na (e), trava (f), h1, rótulo da Projeção, origem no duplicar mês)
area: evo
tipo: registro
---

## O que se mediu (SQL, `competence_date` em America/Sao_Paulo, cancelados fora)

| competência (RDP) | cartão | «Transferência» (Deposit) | vencem no mês seguinte |
|---|---|---|---|
| março · abril | 190.886 (1.492) · 192.028 (1.503) | 522 · 515 linhas → 22.543 · 24.904 | — (dump antigo, por recebimento) |
| maio (corrida de hoje) | 200.733 (1.494, vencem em junho) | **1.068 → 63.469** (avg 59,43) | total 277.620 · inadimplência 6.155,80 |
| junho (corrida de hoje) | 186.400 (1.400, vencem em julho) | **3.063 → 149.526** (avg 48,82) | total 349.353 · inadimplência 6.781 |
| julho · agosto · setembro | 202k · 196k · 113k | 52 · 26 · 2 | (gravados ontem) |

- As «Transferência» de maio/junho: `source` = «Collection by reception» e «Outstanding balance charge»; `description` «Transferência - avulso / Mensalidade / pix»; moda R$ 11,03; em junho 1.166 dos 1.766 pagadores também têm um recebível de cartão no mês — não é o mesmo dinheiro (cartão ≈ o de todo mês), é uma cobrança A MAIS, para a base quase inteira.
- Extrato de RDP, créditos «PIX RECEBIDO»: mai 139.790 (92 linhas) · jun 150.961 (95) · jul 125.333 (67) · ago 190.533 (43) — estável; não prova nem desmente as 3.063 linhas (o PIX do adquirente/checkout também entra assim).
- O dump antigo (por `receivingDate`) já tinha 2.484 linhas de competência junho — a anomalia não é da importação nova.
- Lançamentos hoje: só RDP junho tem Vendas (200.850,19, origem nula); mar–mai estão em branco nas três unidades.

## O que NÃO foi feito, de propósito
- Nenhum «Substituir» de março a junho. Lançar junho levaria o resultado do mês de ~128k para ~277k sem saber o que são R$ 149 mil de cobranças de R$ 11,03. Perguntei; o Gustavo decidiu: **«chega de você fazer lançamentos — eu faço depois, preciso conferir se o que você está lançando está coerente com a realidade»**. Vale para mar–jun e para a conferência de jul/ago/set (gravados ontem).
- Abril e março não foram importados (cota, e a mesma pergunta).

## ⚠️ Erro meu
- Importei junho e maio (66 % da cota do dia) antes de olhar a forma dos meses antigos no dump que já existia — a tabela por tipo de pagamento por competência (Deposit ×6 em junho) estava disponível em SQL sem gastar requisição. Medir o que já se tem antes de pedir à API.

## ⏳ Pendências
- **Do Gustavo**: o que são as cobranças de R$ 11,03 (maio/junho) — receita, acerto ou taxa; conferir jul/ago/set × 3 contra a realidade; lançar mar–jun quando decidir; junho de ARI/TAI (fechados); as decisões do índice.
- **Minhas** (em curso, leva 2e): tokens no `LancarEvoDialog`; estado «parcial» na trava (e); trava (f) (o «Substituir» depois da corrida); `h1` de Lançamentos; rótulo «Abaixo da linha» na Projeção; `duplicatePreviousMonth` com origem. Depois: o cadastro de pessoas fica com Legal/Human; a fonte «contraparte» já tem a porta.
