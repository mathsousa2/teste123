---
data: 2026-09-28 20:41 UTC
titulo: A árvore do Supply ajustada — «Mão de obra avulsa» sem qualificativo, o frete de aparelho vira custo do aparelho (a D7 cai de R$ 37,7 mil para R$ 32,5 mil) — e 933 chamados de manutenção de uma rede de referência, 70 % estruturais
estado: MEDIDO, NADA IMPLEMENTADO — referências `Supply_Itens_do_WhatsApp_2026-09-28.md` e `Supply_Compras_Desenho_2026-09-28.md` atualizadas; o relatório da rede de referência fica só em `~/Downloads`, fora do repositório
resumo: pedido do Gustavo, o subgrupo virou «Mão de obra avulsa»; a pergunta «aparelhos de treino com o quê?» achou o frete de R$ 5.200 pago à fornecedora de aparelhos classificado como locomoção — frete de ativo é custo do ativo, e a soma sem linha na DRE cai de R$ 37.707,53 (155 compras) para R$ 32.507,53 (154); o relatório de uma rede de referência (933 chamados, sem data, 6 unidades) é de manutenção, não de compra: 651 estruturais, 220 de máquina, 62 de eletrônico; 572 citam material de algum subgrupo da árvore
area: supply
tipo: registro
---

- **Decisão do Gustavo:** o subgrupo «Mão de obra avulsa (marido de aluguel)» passa a **«Mão de obra avulsa»** — tirado
  das duas referências; no desenho, a D15 fala em «mão de obra avulsa». **Reversibilidade:** total (nome).
- ⭐ **«Aparelhos de treino — com o quê?»** A pergunta achou um erro de classificação: os **R$ 5.200 de frete pagos à
  fornecedora de aparelhos (12/2025)** estavam em «Locomoção e frete». **Frete de compra de ativo compõe o custo do
  ativo** — foi para «Aparelhos de treino». Efeito, 12 meses: Locomoção e frete 35 → **34** compras, R$ 7.421,89 →
  **R$ 2.221,89**; Equipamentos e móveis 21 → **22**, R$ 4.625,20 → **R$ 9.825,20**; **sem linha na DRE: R$ 37.707,53
  (155) → R$ 32.507,53 (154)**. ⚠️ O registro 2019 de hoje diz R$ 37,7 mil — ele congela; quem corrige é este.
- **O que é «Aparelhos de treino» nas conversas:** duas compras em dois anos, as duas decididas pelo dono e sem valor
  no texto — as esteiras do cardio de Taipas (pedidas em 10/2024, entrega em 02/2025) e bikes de spinning (09 a
  11/2025) — mais o frete acima. Fica como subgrupo porque tem regra própria no Supply: investimento, sempre aprovado
  pelo dono. Conserto de aparelho é «Manutenção de aparelhos»; acessório barato é «Acessórios de treino».
- **O relatório da rede de referência** (um parente do Gustavo, planilha exportada em 02/09/2026): **933 chamados de
  manutenção, sem coluna de data, 6 unidades, abertos por 30 pessoas** — tipo, máquina (código numérico), elemento
  estrutural, descrição e **a análise do gerente com a possível solução** (509 preenchidas). Não traz valor nem compra.
  - **651 estruturais (70 %) · 220 de máquina (24 %) · 62 de eletrônico e eletrodoméstico (7 %)** — a manutenção é
    sobretudo de prédio, como nas nossas compras (Manutenção predial é o maior grupo: 112 compras em 12 meses).
  - Cruzado com as regras da árvore (exigindo início de palavra): **572 citam material de algum subgrupo**, 361 não
    citam material nenhum. Mais citados: Hidráulica 105 · Ferragens, fixação e chaves 88 · Elétrica e iluminação 60 ·
    Vidros, espelhos e serralheria 54 · Estofados 36 · Lubrificantes e peças 29 · Peças de musculação 24 · Catraca 24.
  - ⚠️ **As regras da árvore foram feitas para nome curto de item, não para frase:** sem exigir início de palavra,
    «arte» casou dentro de «parte» (34 vezes) e inflou Mídia e gráfica; e chamado de máquina cita «esteira» porque a
    esteira quebrou, não porque se compra uma — para chamado, quem manda é a coluna de tipo.
  - **O que eles têm e a árvore não nomeia:** LED e fiação (sem regra própria), pia, box de banheiro, porta, trinco,
    fechadura, portão, janela, armário, parede, teto, piso, suporte de bolas. → propostas ao Gustavo: «Ferragens,
    fixação e chaves» vira **«Portas, fechaduras e ferragens»**; «Pintura, alvenaria e reforma» vira **«Paredes, pisos,
    teto e pintura»**; «Acessórios de treino» ganha **«Suportes e racks»**.
  - Serve depois para o desenho da integração com o Care: o formulário deles é tipo → elemento → descrição → análise do
    gerente, com código de máquina.
- 🔴 **Erro meu — dois nomes de pessoa impressos na conversa:** para mostrar só o cabeçalho da planilha, o filtro deixava
  passar o texto das três primeiras linhas — e as linhas 2 e 3 já eram dados: saiu o nome completo de dois funcionários
  da rede de referência (coluna «Responsável pela solicitação»). Daí em diante a coluna foi cortada na leitura, antes de
  qualquer impressão, e nada dela entra no cofre. **Lição:** quem imprime cabeçalho imprime a linha 1 e só ela.
- ⚠️ O `.xlsx` também veio da pasta interna do WhatsApp (o macOS nega a leitura); `open -R` e o Gustavo arrastou.
  Lido com a biblioteca `xlsx` que o projeto já tem, sem instalar nada; a cópia derivada foi apagada ao fim.
- ⏳ **Aberto:** as três propostas de nome acima; a árvore em si (13 grupos ou 10?); D7, D14–D16.
