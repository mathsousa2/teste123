---
tipo: referencia
area: finance
---

# M4 Finance — o que fazer quando voltar

Fechamento da madrugada de 12/08/2026. **Está tudo publicado.** Esta lista é só
o que sobrou para uma pessoa fazer — nada aqui é código pendente.

---

## As 5 coisas na sua mão

**1. Descobrir onde estão os R$ 300 mil.**
O Documento Descritivo do Santander não menciona a retenção em lugar nenhum:
valor liberado é R$ 2.000.000,00 e fecha exatamente com IOF e TAC. Então ela é
outro instrumento — um CDB em garantia, uma aplicação vinculada, um bloqueio em
conta. Sem saber qual, a contabilidade não tem como conciliar.
*(O valor já está cadastrado no sistema e funcionando.)*

**2. Perguntar ao banco: na quitação antecipada, devolve ou abate?**
Se abater, o valor para quitar é R$ 300 mil menor. Se devolver, é entrada
separada. **Não muda a escolha do aporte** — a diferença entre os dois cenários
ficou entre R$ 3 mil e R$ 18 mil. Muda só quanto caixa você precisa ter na mão
no mês da liquidação.

**3. Decidir o aporte mensal.** É a decisão que mais importa — vale dez vezes
mais que qualquer critério de ataque.

| Aporte | Quita em | Economia | Sai do caixa/mês |
|---|---|---|---|
| R$ 80 mil | jun/2028 | R$ 633 mil | R$ 233,5 mil |
| R$ 100 mil | abr/2028 | R$ 708 mil | R$ 252,2 mil |
| R$ 160 mil | dez/2027 | R$ 907 mil | R$ 299,8 mil |
| R$ 180 mil | out/2027 | R$ 948 mil | R$ 337,1 mil |

O melhor salto é de **80 para 100** (+R$ 75 mil de economia por +R$ 20 mil/mês).
O pior é de **160 para 180** (+R$ 41 mil pelos mesmos +R$ 20 mil/mês).
Repare na última coluna: é ela que o caixa sente, não o aporte.

**4. Titular ≠ unidade.** A dívida é da Panificação Rosa e da Aricanduva, e o
custo cai na Rio das Pedras. Isso muda o resultado da unidade e, por
consequência, o que cada sócio recebe. Conversa com contabilidade e com os
sócios.

**5. Fechar um mês de verdade no DRE.** Continua pendente. Agora o sistema vai
avisar que o cronograma do banco é de 05/08 — e vai estar certo em avisar.

---

## Uma dúvida em aberto (minha, não sua)

Com R$ 80 mil e a capitalização cadastrada, meu motor acha um caminho que fecha
em **junho/2028 (23 meses)**. A tela abriu em **julho/2028 (24 meses)**, com
"Eliminar contratos primeiro" pré-selecionado pelo sistema.

Se a regra é *menor prazo primeiro*, o caminho de 23 meses deveria ter vencido.
Três explicações possíveis: o motor do sistema não acha esse caminho; a seleção
automática não aplica a regra combinada; ou a capitalização entra lá de forma
diferente. **Investigar antes de confiar na ordem de ataque sugerida.**

Enquanto isso: os números de *prazo* e *economia* dos dois motores batem em
todos os outros cenários, e a diferença de metodologia já foi explicada (a tela
mostra o total pago **bruto**; eu mostro **líquido** da capitalização — os
R$ 299.036 de diferença são exatamente isso).

---

## Rotina nova, para não esquecer

**Reimportar o PDF do Santander todo mês, antes de fechar o mês.** Sem isso o
"já pago" congela: fechar o mês não faz nenhum número da dívida andar. Só a
importação do documento move. O sistema agora avisa, mas o aviso é ignorável.

---

## O que ficou pronto nesta madrugada

Orion conversando de verdade (com memória e pergunta de volta), perguntas que
deixaram de se vestir de erro, a projeção que mentia −70% de margem, a faixa
"Já pago · Falta pagar · Total do compromisso", `pagoAteAqui`, o explicador de
critérios, participação de sócio por nome, três travas no fechamento do mês, o
invariante do saldo, a capitalização retida, e a escolha entre "terminar antes"
e "gastar menos".

Placar final: **roteador 161/161 · Vitest 135/135 · build exit 0.**

