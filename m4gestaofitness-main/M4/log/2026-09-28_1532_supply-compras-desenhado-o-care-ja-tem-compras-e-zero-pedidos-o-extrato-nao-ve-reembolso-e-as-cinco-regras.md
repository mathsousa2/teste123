---
data: 2026-09-28 15:32 UTC
titulo: M4 Supply › Compras desenhado — o Care já tem um fluxo de compras de 953 linhas e 0 pedidos, o extrato não vê reembolso (4.492 PIX enviados sem nenhum CPF/CNPJ), e as cinco regras que tiram a compra do WhatsApp
estado: DESENHADO, NADA IMPLEMENTADO — nenhuma migration, nenhum commit, banco só SELECT; desenho em `M4/referencia/Supply_Compras_Desenho_2026-09-28.md`; 13 decisões com o Gustavo
resumo: `care_supply_requests` = 0 e 0 ocorrências com peça (o Care tem 4 ocorrências desde 13/07) — o fluxo de compras já foi construído e ninguém usou, então o que tira do WhatsApp é regra com dono e data, não tela; o desenho do Care põe a compra no gerente (o que o Gustavo quer acabar); PIX enviado traz só o nome truncado em 25 letras, então reembolso é invisível no banco e a régua nasce no Supply (compra paga sem pedido); 1 de 16 perfis tem telefone verificado para aviso por WhatsApp
area: supply
tipo: registro
---

- **O pedido:** desenhar o M4 Supply › Compras — tirar as compras do grupo de WhatsApp e das conversas privadas, 100 % no
  M4, e acabar com gerente/técnico comprando e sendo reembolsado: só o responsável pelas compras compra.
- **Medido (banco de São Paulo, `execute_sql`; código lido de `origin/main` 87035fa5 por `git show` — o clone está em
  `saldo-e-contrapartes` = 15ffe9ce, base de 14/09):**
  - `care_supply_requests` **0** linhas; `care_occurrences` com `part_request` ou `part_status` **0**; o Care inteiro
    tem **4** ocorrências (13/07 → 02/09), 1 nos últimos 30 dias. O `ComprasPanel.tsx` (953 linhas) nunca foi usado.
  - O desenho do Care (25/07, «roteamento misto») manda o pedido para o **gerente da unidade assumir a compra** — o
    roteamento que o Supply inverte.
  - `banco_transacoes`, `PIX ENVIADO`, sem substituídas: **4.492** (RDP 2.130 · ARI 1.617 · TAI 745, set/25 → set/26);
    `complemento` ≤ 25 caracteres (nome truncado); `documento` com 6 dígitos em 4.492 de 4.492; 0 com contraparte
    pareada. **Nenhum CPF/CNPJ no PIX enviado** — reembolso, salário e fornecedor pessoa física não se separam pelo banco.
  - `profiles`: 16, 5 arquivados, **1** com telefone verificado.
  - `banco_conciliacoes` 0; papéis do Care 3 GG · 2 gerente_unidade · 3 técnico; `units.id` rdp/ari/tai casa com
    `lower(care_units.code)`.
  - Linhas da DRE para compra: `limpeza_prod`, `manut_estofado`, `manut_estrutura`, `manut_maq` (contrato),
    `investimentos` (CAPEX). **Sem linha:** peças/consumíveis de máquina, escritório/recepção, uniformes.
- **Decisões antigas achadas e mantidas:** 25/07 compras do Care → Supply → Finance; 07/07 alçada por valor, formulário
  estruturado, v1 manual, timestamp por transição; 14/09 decisão 9 (Care/Supply como origem das linhas de Manutenção);
  08/09 sino por módulo.
- **O desenho, em uma linha por peça** (o inteiro está na referência):
  - cinco regras: pedido no M4 é a única porta · só o comprador compra · a empresa paga o fornecedor, nunca a pessoa ·
    cada unidade paga o que consome com nota no CNPJ dela · WhatsApp avisa, o M4 decide;
  - **dois objetos:** pedido (da unidade) × compra (do comprador) — negociação para três unidades vira três compras
    irmãs, uma por CNPJ;
  - **a aprovação é da compra** (com preço e cotações), não do pedido; CAPEX sempre ao dono;
  - emergência sem reembolso: **loja credenciada com retirada autorizada** (faturada no CNPJ da unidade, contra o nº do
    pedido); sem caixinha;
  - o Supply entrega as duas datas (recebimento e pagamento) e o `reconhecimento` que o `SCHEMA` já tem escolhe qual
    conta — nenhuma regra de data nova;
  - o Care deixa de ter «Assumir compra» e passa a criar pedido no Supply; nada a migrar (0 linhas).
- **Decisões abertas (D1–D13):** quem é o comprador e o substituto · alçadas · meio de pagamento e segregação (o
  comprador não transfere da conta) · emergência · nota por CNPJ · serviço avulso entra · linhas novas na DRE · dia D e
  o grupo · Care sem «Assumir compra» · quem confirma recebimento · estoque fora da v1 · identidade · linha alimentada
  pelo Supply aceita digitação com chip «fora do Supply».
- ⭐ **Lição de método:** a primeira consulta de uso (`GROUP BY status`) devolveu `[]` — lista vazia de agrupamento não
  distingue tabela vazia de filtro errado. Só afirmei «0 pedidos» depois do `count(*)` sem agrupamento, junto com o total
  de ocorrências (4) provando que a tabela vizinha tem dado. É o §3 do CLAUDE.md aplicado a mim.
- ⚠️ **Não toquei no `M4/INDICE.md`:** outra sessão tem +29 linhas não commitadas nele, e a entrada para em 16/09 (os
  registros de 17/09 a 26/09 também não estão lá). Esta linha e a da referência entram quando aquela sessão fechar.
- **Reversibilidade:** desenho — volta a custo zero. Quando for construído, não voltam: valor de enum `supply_role`, o
  dia D anunciado à equipe, a saída do «Assumir compra» do Care.
- ⏳ **Próximo:** o Gustavo responde D1–D13 → mockup das telas dentro do app (`tela-teste-supply-*`: novo pedido no
  celular, fila do comprador, aprovação) → degraus 1 e 2 do PADRAO. Templates do WhatsApp pedidos à Meta cedo.
