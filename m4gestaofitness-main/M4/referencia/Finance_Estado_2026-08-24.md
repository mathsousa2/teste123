---
tipo: referencia
area: finance
---

# M4 Finance — estado em 24/08/2026

Substitui `Finance_Estado_2026-08-23`.

## O que está no ar

Publicado em `m4gestaofitness.com.br` e conferido no Chrome, tela por tela, contra
o banco. Três rodadas em 24 horas:

**Rodada 1 — painel do DRE** (24/08, madrugada)

- O seletor de linha virou um **painel** com o DRE do mês: composição de cada linha
  (manual, cadastros, fixa riscada quando não vale), etiquetas, totais de grupo,
  busca sem acento, `onlyMonths`, rodapé Receita/Despesa/Resultado.
- **Duplo clique** traz os destinos para o centro da tela.
- A **pergunta da fixa** só aparece quando ela está de fato valendo.
- **Shift+clique** não pinta mais o texto.
- Defeito achado na conferência e corrigido: `getBancoConciliadoPorLinha` e
  `getBancoConciliadoDetalhe` validavam `unitId` como UUID, mas `unit_id` é texto
  (`rdp`). A seção "Conciliado neste mês" morria em silêncio.

**Rodada 2 — filtro, importação e competência** (24/08, manhã)

- **Busca** com lupa, largura certa e contador ("64 de 142").
- **Filtro por dia**: fileira dos dias com movimento e a contagem em cada um,
  compondo com o filtro de texto. Regra de segurança conferida: seleção nunca
  contém lançamento invisível — *"140 lançamentos saíram da seleção porque não
  estão neste filtro."*
- **Estado de importação nos cards**: Na fila (com contador) → Lendo o extrato →
  Feito, mais o cooldown de 10 min escrito ("disponível em 8 min"). Medido no
  teste: julho 14 s de fila + 7 s de leitura; junho **55 s de fila** + 14 s.
- **Sinal da despesa conciliada** corrigido (−R$ 690,00, não +).
- **Escolha de competência** — ver abaixo.
- **Erro de hidratação** do splash corrigido: `BootSplash` lia
  `typeof window ? window.location.pathname : "/"`, então o servidor sempre emitia
  `NeutralSplash` e o cliente `LoadingSplash`. Agora usa `useRouterState`. Console
  limpo.

**Rodada 3 — descoberta de filial do EVO** (24/08, tarde) — **publicada**

- O `EVO_BRANCH_MAP` da tela saiu. Ele era chaveado por `"rio-das-pedras"`,
  `"aricanduva"`, `"taipas"` enquanto os `unit_id` reais são `rdp`, `ari`, `tai`:
  o lookup devolvia `undefined`, o `evoBranchId` virava `null` e **salvar a
  credencial de Aricanduva pela tela nunca gravava a filial**. Agora a tela manda
  exatamente o que está no campo.
- Botão **Descobrir** ao lado do campo: sonda de 30 dias, uma requisição, **não
  grava nada**, agrupa por `idBranchMember` antes de qualquer filtro e sugere.
- Conferido nas três, com a Rio das Pedras servindo de controle: **54 (50/50)**,
  Taipas **13 (50/50)** com botão "Usar 13", Aricanduva **14 (48) · 58 (1) ·
  29 (1)** — mais de uma filial, então o aviso aparece e **nenhuma é sugerida**.
- Os três ids estão salvos em `evo_credentials` e conferidos direto no banco:
  `rdp` 54, `ari` 14, `tai` 13. Antes desta rodada só o `rdp` tinha valor.
- `evo_sales_dump.id_branch_member` nulo em 100% das linhas: as linhas são
  anteriores ao mapeamento de 20/08. Ficou comentado no código para ninguém voltar
  a caçar o campo.
- Console limpo no preview e em produção; conciliação conferida depois do deploy.

## A competência, e o caso que a justificou

O campo "Esta despesa é de" entrou na barra, preenchido com o mês da tela, com
faixa de 6 meses antes a 1 depois. Quando difere, a linha fica destacada, o botão
escreve por extenso e o aviso de sucesso diz o mês.

**O painel segue a competência, não o mês da tela** — conferido: com competência em
junho, o cabeçalho diz "DRE de Junho de 2026", Royalties mostra 23.825,71 em vez de
23.000,00 e o rodapé vira o de junho.

O caso real: a franqueadora foi paga **duas vezes em julho** (25.747,86 no dia 1º e
23.875,22 no dia 27). O boleto do dia 1º é a competência de **junho** — houve erro
da franqueadora e o valor só saiu no mês seguinte. Confirmado pelo Gustavo.

## Extrato

Fila de conciliação em **2.843** lançamentos pendentes, zero conciliados. Meses
carregados na Rio das Pedras: ago, jul, jun, mai, abr e mar de 2026.

## Carga histórica do EVO

Julho fechado em duas unidades. Rio das Pedras já tinha; **Aricanduva rodou em
24/08**: 1.121 recebíveis, R$ 136.298,20, com o diagnóstico "1.337 vieram da API ·
1.121 gravados · descartados: 173 sem status recebido · 173 cancelados · **45 de
outra filial**".

Os 45 descartados são a pergunta em aberto: a chave de Aricanduva enxerga dez
filiais, mas a 54 aparece com 10 registros contra os 1.732 da própria Rio das
Pedras — o que argumenta contra "a chave está puxando receita de outra unidade".
Provavelmente é receita legítima de Aricanduva sendo descartada, algo como
R$ 4,6 mil por mês. A decisão é comercial, não técnica: **aluno vinculado a outra
unidade paga alguma coisa em Aricanduva?** Entrou nas perguntas ao gerente.

**Próximo:** Taipas de julho, que fecha o mesmo mês nas três; depois mês a mês para
trás. O extrato tem seis meses.

## Pedido de endpoints — ENVIADO em 24/08

Enviado por WhatsApp ao **TI da franqueadora**, não à W12 — eles liberam direto,
sem acionar a EVO, e a liberação vale para as três unidades. Confirmado pelo
Gustavo.

Os **40 caminhos foram conferidos um a um** no catálogo oficial, pelo exemplo curl
de cada página. Estão em `EVO_Caminhos_Conferidos_e_Pedido_2026-08-24`.

**Correção importante:** o documento `EVO_Endpoints_por_Auditoria_2026-08-24`, §6,
diz que o caminho da catraca seria `/api/v1/access-control/turnstiles`. **Está
errado.** O correto é **`/api/v2/accessControl/turnstiles`**, em camelCase — que é
exatamente o que a sonda de 20/08 usou. A sonda estava certa; a minha "correção"
é que estava errada. Vale o mesmo aviso para os outros caminhos daquele §7: use a
lista conferida, não aquela.

Duas coisas que ficaram sabidas sem precisar perguntar:

- **`/api/v1/entries` identifica liberação manual e quem liberou** — devolve
  `releasesByID`, `nameEmployee`, `idEmployee`, `entryType`, `entryAction`,
  `blockReason`, `idTurnstile`. A auditoria de liberação manual é viável.
- **"Quem pode conceder desconto" não sai da API.** `employees/permissions` é o
  catálogo de perfis, não a atribuição por pessoa; `employees` traz `accessProfile`
  e `permission` como texto livre. A auditoria vai apontar o desconto e o consultor
  da venda — **não vai provar quem autorizou**.

Limites que mudam o desenho da carga histórica: `membermembership` tem teto de **25
por página** (~68 requisições para 1.700 alunos); o relatório de agregadores tem
teto de **50**, mas devolve o campo `total` — então **contar check-ins custa uma
requisição**, listar é que é caro. `active-members`, `activeclients` e
`not-renewed` devolvem **XML**.

## GetNet

Não vamos precisar de API da GetNet — **não existe API pública de liquidação**. O
canal é o **Extrato Eletrônico** (EDI): arquivo TXT diário com, por transação,
bruto, líquido e a taxa em reais.

O banco sozinho responde "o dinheiro entrou"; ele **não consegue**, por construção,
responder "a taxa estava certa" — no extrato bancário chega só o líquido, já
descontado. O ganho maior do EDI é o inverso do que dá para medir hoje: **detectar
transação na adquirente sem recebível correspondente no EVO**.

Pendente com o Gustavo: pedir o Extrato Eletrônico à GetNet (versão de layout e
forma de entrega) e trazer a tabela de taxas contratada.

## Fila de decisões e insumos

**Decidido em 24/08**

| Assunto | Decisão |
|---|---|
| Tolerância de conciliação | R$ 0,99, nos dois sentidos |
| Conciliação escreve no cadastro? | **Não.** Fica pendente; o Gustavo aprova em Cadastros |
| Escolha de competência | Destravada e publicada |
| Filial do EVO | Descoberta pela tela, salva nas três, publicada |

**Esperando o Gustavo**

- Datas de início e fim da **carência de royalties** em **Aricanduva e Taipas**
  (a Rio das Pedras já está: da abertura até maio, **junho o primeiro pagante**)
- Tabela de planos de **Aricanduva** e **Taipas**, e o resto da Rio das Pedras com
  os métodos de pagamento permitidos por plano
- **Campanhas de junho/2026**
- Tabela de taxas do contrato **GetNet**, e pedir o **Extrato Eletrônico** (EDI)
- 5 perguntas ao gerente — agora incluindo *"aluno de outra unidade paga alguma
  coisa em Aricanduva?"* · 5 perguntas à TotalPass

**Esperando terceiros**

- Franqueadora: liberação do perfil de leitura da chave EVO (pedido enviado 24/08)

## Próxima rodada de construção

A grande é o **modelo da despesa fixa**: hoje a prévia dobra o valor quando se
concilia o pagamento de algo que a fixa já colocou no DRE. Precisa de três verbos
em vez de dois — validar, substituir neste mês, somar — estendido também aos
cadastros (locação, IPTU, financiamento, investimento), mais o fim do `bool_or` em
`banco_conciliado_por_linha`. Desenho completo em
`Conciliar_Despesa_Fixa_Decisoes_2026-08-24`.

Junto vêm a **fila de sugestões de cadastro** (decisão de 24/08) e o **sino de
notificações do Finance**, pedido do Gustavo — pendências que persistem até serem
resolvidas ou descartadas, que é mais do que o sino do Care faz hoje.

O único front que não depende de ninguém continua sendo a **carga histórica do
EVO**: Taipas de julho é o próximo passo.

