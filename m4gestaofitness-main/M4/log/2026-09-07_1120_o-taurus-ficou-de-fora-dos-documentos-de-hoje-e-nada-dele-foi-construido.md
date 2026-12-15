---
data: 2026-09-07 11:20 UTC
titulo: O TAURUS ficou de fora dos documentos de hoje — e nada dele foi construído
estado: DOCUMENTADO, artifact ff474e82; nada implementado
---

## ⚠️ Erro meu: o recorte que escondeu uma decisão inteira

O Gustavo perguntou: *«e sobre o que combinamos da ia para o /legal/ você também documentou?»*

**Não.** Nenhum dos três documentos que escrevi hoje menciona o TAURUS — nem o «O leitor
automático», nem o `Estado_do_Projeto_2026-09-07.md`, nem o `HANDOFF_leitor.md`.

⭐ **E a causa é fina, o que a torna mais perigosa:** eu escopei tudo ao **leitor**, e o
desenho de 31/08 diz explicitamente que **a IA do módulo NÃO é o leitor** — são máquinas
diferentes, e ele gasta uma página inteira separando as duas. Então o TAURUS caiu fora do meu
recorte **por definição**. Defensável como recorte; errado como resposta a «tudo que
combinamos».

> ⭐ **A regra que sai:** *recorte que o próprio material define como fronteira também define o
> que você vai deixar de ver.* Quando o documento-fonte diz «X não é Y», documentar Y não
> traz X — e é exatamente aí que uma decisão inteira some do relatório.

⚠️ É a terceira falha de escopo da mesma tarefa (projeto inteiro → esta conversa → o leitor →
e agora a IA que o leitor não é).

## O documento

Artifact **`ff474e82`** — TAURUS. Seis seções: as três máquinas · o que ela faz e as travas
que herda · extrair o Orion · o decidido e o aberto · o estado medido · a fila.

## O que estava decidido e não estava em lugar nenhum dos meus documentos

- **O nome é TAURUS**, decidido em 31/08. Orion e Taurus são vizinhos no céu — ⭐ **as IAs do
  M4 têm nome de constelação**, e Human e Supply herdam a regra.
- **O provedor está fechado:** Taurus e Orion na **OpenAI `gpt-5.6-sol`**; leitor e parecer na
  **Anthropic `claude-opus-5`**. A razão do primeiro é **continuidade** («melhor continuarmos
  na OpenAI já que lá foi o primeiro»); a do segundo é **preço, não preferência**.
- **O destaque do Taurus é uma CITAÇÃO**, onde o do Orion é um número — mesma forma de cinco
  blocos, primeiro bloco diferente.
- **Só leitura. Nenhuma ferramenta dela escreve.** E ela **não diz qual cláusula prevalece**:
  levanta a pergunta e mostra os dois trechos.

## Medido hoje no código — nada andou desde 31/08

| | |
|---|---|
| `src/lib/ia/` (a casca compartilhada) | **não existe** |
| `src/lib/finance/ia/` | **29 entradas** — bate exatamente com o desenho de 31/08 |
| os cinco componentes | todos em `src/components/finance/` |
| a tela | `src/routes/_authenticated/finance/orion-uso.tsx` |
| `TAURUS` no código | **zero ocorrências** |
| `MODULES.legal.ia` | **não existe** |
| `gateway.server.ts:7` | `const ENDPOINT = "https://api.openai.com/v1/responses"` |
| `legal_ia_uso` | **8 linhas — é do LEITOR**, não do Taurus |

🔴 **O endereço do provedor continua cravado no arquivo**, e o parser entende os eventos
daquela API. O comentário promete «trocar o roteador é uma linha só» — **não é: é reescrever o
parser**. Na extração para `src/lib/ia/`, o provedor tem de virar **campo da ficha**.

⚠️ **O que NÃO consegui medir:** os **143 casos de regressão do roteador** citados no desenho.
Procurei em `src/lib/finance/ia/__tests__/` e a contagem voltou vazia — pode ser o caminho, pode
ser a forma de contar. **Ficou marcado no documento como número herdado, não como medição
minha.**

## Fica aberto

- ⏳ **Extrair o Orion** para `src/lib/ia/` + `MODULES.<modulo>.ia`. ⭐ É independente do Legal,
  pode andar em paralelo com tudo, e **paga Legal, Human e Supply de uma vez**.
- ⏳ **Quantas ferramentas na v1 do Taurus** — o Orion nasceu com 25; a estimativa honesta para o
  Legal é **6 a 10**.
- ⏳ **A comparação de provedores que nunca foi feita.** O instrumento existe (os 143 casos +
  `UsoTokens`); o desenho diz que é *«uma tarde de trabalho, não um projeto»*.
- ⚠️ **O TAURUS não está travado por decisão do Gustavo** — está travado por duas construções
  que não começaram: extrair o Orion, e o parecer de leitura (a matéria sobre o que conversar).

