---
data: 2026-09-15 16:03 UTC
titulo: Decisão do Gustavo — opção A: «Lançamentos» é a DRE (a única porta de digitar), nasce a aba «Caixa» com a DFC (nunca se digita); o portal do investidor fica em stand-by até um mockup próprio, mobile e PC, sobre o design de hoje
estado: NÃO no main — ramo saldo-e-contrapartes em 15ffe9ce; nada commitado; decisão de desenho, nada em src/ além dos andaimes ignorados pelo git
resumo: o Gustavo escolheu a opção A do mockup `tela-teste-dre-dfc` — DRE em Lançamentos (competência; onde se digita), DFC na aba nova Caixa (extrato conciliado + cronograma + cadastro de investimentos; nunca se digita) — depois de confirmar que «lançar» tem três portas (Lançamentos digita o mês; Cadastros grava contratos com vigência; Conciliação dá destino ao extrato, que alimenta o caixa e as linhas de origem «banco») e que a receita vem do EVO. O portal do investidor fica em stand-by: próximo passo é um mockup completo, mobile e PC, dados simulados, partindo do design atual de `portal.tsx`, para definir informação e desenho. Reversível: nenhuma linha de produto tocada
area: finance
tipo: registro
---

## A decisão

- **Opção A** (registro `2026-09-15_1551`): «Lançamentos» = DRE, competência, termina no Resultado Líquido; o bloco de fechamento de caixa e o grupo «Abaixo da linha» saem de lá. Nasce **«Caixa»** = DFC direta por natureza + ponte (indireta, com Δ de livro próprio) + régua do extrato + movimentos neutros (ContaMax, grupo) + saldo. Dois «Fechar» com portas diferentes (a DRE em dois tempos; o caixa pelo extrato do último dia e pelos destinos).
- **As três portas de lançar**, confirmadas com o Gustavo: Lançamentos (digitar o valor do mês, «não tem», despesa/entrada extra, nova linha — D7) · Cadastros (contratos com vigência; a linha vem travada) · Conciliação (destino de cada linha do extrato — alimenta o caixa e, nas linhas de origem «banco», o valor da DRE). Receita não se lança: EVO por competência (regime A). **Caixa e portal só leem.**
- D (a DFC no fim da Conciliação) fica como caminho de implementação possível, não como tela final. B e C descartadas (C vira o «por linha» da ponte).
- Reversibilidade: desenho; custa zero até tocar `src/`. O que não volta depois de implementado é a competência gravada por lançamento e o destino por linha do extrato — os dois são exatamente o que a decisão pede que exista.

## Portal do investidor — stand-by

- Fica de fora desta rodada de implementação. Antes: **mockup completo, mobile e PC, dados simulados**, sobre o design que o portal tem hoje (`portal.tsx`: boas-vindas com chips, barra de filtros, «Sua participação», «Resultado da unidade», indicadores, evolução, gráficos, detalhamento), aplicando o que já foi decidido — dois números (resultado × distribuível), cartões da opção B, sem «Com/Sem financiamentos», pizza por natureza sem CAPEX, um bloco de caixa, selo de parcial/definitivo — para o Gustavo definir informação e desenho. Rota descartável `tela-teste-portal-investidor`, com a largura de celular medida em `<iframe>` de 390 px (`tela.md`: só o iframe tem viewport próprio).
- Decisões que o mockup deve pôr na frente dele: parcial visível ao investidor ou só o definitivo; override por investidor só sobre o resultado; provisão de 13º/férias.

⏳ Nada implementado. Nenhuma migration. Nenhum commit.
