---
data: 2026-09-07 10:05 UTC
titulo: O leitor medido de ponta a ponta — e a área que não grava 1
estado: DOCUMENTADO, artifact 8ca00c0a; uma pendência de medição FECHADA
---

## O que foi feito

Documento do **leitor automático** — do upload à conciliação: o que combinamos, a esteira peça por
peça, a história dos defeitos e o que continua pendente. Varredura de ~20 documentos do Projeto
mais **medição direta no banco vivo**.

⚠️ **Terceira correção de escopo na mesma tarefa.** O pedido era «tudo que combinamos, tudo que
fizemos e o que está pendente»; entreguei o projeto inteiro, depois esta conversa, e só na terceira
o Gustavo disse: *«Estou falando sobre o leitor automático.»* **Ele já tinha dito o alvo antes** —
*«vamos resolvendo todas as pendências para terminarmos o leitor de contratos»*. Eu não usei.

## 🔴 A medição que fecha uma pendência aberta desde 03/09

O log de 03/09 previa que a área do IPTU sairia **1**: `tipo: numero` cai em `inteiro()`, que faz
`match(/\d+/)`, e `"1.234,50 m2"` daria 1 — *«não falha alto: grava 1 e a tela mostra 1 m² com cara
de leitura certa»*. **Ninguém nunca tinha medido o `valor_num` gravado.** Medido agora:

| campo | valor_texto | valor_num |
|---|---|---|
| `area_construida` | 1.651 | **1651** |
| `area_construida` | 2.072 | **2072** |
| `area_terreno` | 1.150 | **1150** |
| `area_terreno` | 1.607 | **1607** |

⭐ **As quatro estão certas.** O alarme «grava 1» é **medidamente falso** hoje.

⚠️ **Mas a pendência não morre, muda de natureza:** nenhuma das quatro tem casa decimal, então o
defeito continua possível numa área como `1.234,50`. E abre uma pergunta que só o código responde:
**ou a `inteiro()` não é o que o log de 03/09 descreveu, ou foi corrigida e ninguém registrou.**
Passa de **manifesta** a **latente**, e ganha um passo de leitura de código.

## O estado do leitor, medido

```
cadeia                    docs  pág  campos  conf  faixas  cadastro  extração
RDP · locação ACADEMIA       2   23      8     1   4 · 0     sim       ok
RDP · locação ESTACION.      1    8      8     6   3 · 3     sim       ok
RDP · IPTU                   1    1     11     0     —       sim       ok
ARI · IPTU                   1    1     11     0     —       NÃO       ok
```

- ⭐ **38 de 38 campos encontrados — `nao_encontrado` = 0 nas quatro cadeias.**
- ⭐ **Zero campos sem citação**, em 38. A trava do `legal_worker_campo` nunca falhou em produção.
- ⭐ **Zero cadeias em `erro`**, e `faixas_aviso` vazio nas quatro — nenhuma remessa recusada hoje.
- **7 de 38 campos e 3 de 7 faixas conferidos** → **35 pendentes**, confirmando o número de ontem.

⚠️ **Cuidado com o 38 de 38:** é *encontrado*, não *verificado como certo*. A única verificação real
é a conferência humana, e ela está em 7.

## ⭐ Uma evidência do conserto das 17:52 visível no banco hoje

Os dois `vencimento_primeira` do acervo:

- um com `observacao` **vazia** — extraído **antes** da mudança da regra 2;
- o outro com *«Rótulo e valor em linhas separadas no rodapé; copiei o bloco»* — **depois**.

**A mudança de instrução ficou fisicamente visível no dado.** É a prova de que a observação
auditável não foi promessa: é o que o modelo passou a gravar.

## Pendências do leitor, ao fim

**Construção:** a retentativa do `extracao_status='erro'` (🔴 sem botão na tela, e o rótulo diz «na
fila») · a carência da ACADEMIA como faixa de R$ 0 (R$ 190.000) · 🔴 a trava da âncora que não
existe no caminho de escrita — `aplicarCorrecao` nunca compara o `inicio_vigencia`, e degraus
deslocados entram em silêncio · `CorrecaoAplicada.alvo` · a área com decimal · o degrau 0b.

**Medição:** 🔴 o bloco `igual` nunca foi exercitado em produção com conferência a perder — e
importa mais desde a `0030`, que dispara a extração sozinha · a barra de prontidão (≥90%, ≤15%,
&lt;10 min) nunca medida contra conjunto de aferição · o ciclo de devolução, 0 linhas.

**Gustavo:** as 35 conferências · o gabarito da franquia (⭐ o caminho curto é **subir um contrato
e medir**) · data 22/02/2026 e NL 01 no ACADEMIA · onde moram `indice_reajuste` e `dia_vencimento`
· o vocabulário por categoria · trabalhista e prestador · o desconto de 3% à vista.

## ⚠️ Contradições registradas, não escolhidas

Tamanho dos PDFs (21,8/90,3 MB × 20,8/86,1 MB) · a data do item 6.1 do aditivo (11/05 no gabarito ×
12/05 na observação × dia 15 no banco) · **«~18 s/página» ainda escrito em documento de estado
quando o medido na Fly é 2,2 s** — inclusive no `M4/Estado_do_Projeto_2026-09-07.md` que escrevi
hoje de manhã.

