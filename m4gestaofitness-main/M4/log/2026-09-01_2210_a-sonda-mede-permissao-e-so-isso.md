---
data: 2026-09-01T22:10:00Z
titulo: A sonda mede permissao e so isso — ela nunca usa a amostraQuery, entao o 500 que eu disse ter testado com os obrigatorios nao foi testado
estado: LEITURA DE CÓDIGO; corrige um registro meu de 20 minutos antes
---

Pergunta do Gustavo: **"essa sonda esta certa para captar esses 38 endpoints da maneira correta e
interpreta-los?"**

Fui ler `evoCatalogo.ts` no commit `f8fd4685` em vez de responder de memória. **A resposta é não**,
e a leitura corrigiu um erro meu de vinte minutos atrás.

#### 🔴 A função que a sonda usa

```ts
export function urlDoCaminho(c: EvoCaminhoCatalogo): string {
  return c.take ? `${c.path}?take=1` : c.path;
}
```

**A sonda nunca lê `amostraQuery`.** Esse campo só é usado por `urlDaAmostra`, que atende o botão
**"ver amostra"** — clicado à mão, um caminho por vez.

#### 🔴 Correção de um registro meu

Escrevi no arquivo das 21h35: *"Agora ele é chamado com os três obrigatórios
(`conciliationType=1`, `chargeDateStart`, `chargeDateEnd`) e continua 500."*

**Falso.** O 59 pôs esses três no `amostraQuery` e marcou `take: false` — **então a sonda chama
`/api/v1/receivables/receivables-conciliation` puro, sem parâmetro nenhum.** O 500 que medi nas
três unidades **continua sendo a nossa chamada incompleta**, exatamente como antes do 59.

> ⭐ **O erro: eu li a mudança no catálogo e assumi que a sonda a usaria.** Alterei um campo e
> declarei testado um caminho de código que não passa por esse campo. **Mudar o dado não é exercitar
> o código que o consome** — e isso eu poderia ter verificado com uma leitura de sete linhas.

#### O que a sonda mede bem, e o que ela não mede

| | |
|---|---|
| ✅ **Existência do caminho** | os 38 foram conferidos contra o Swagger, um a um |
| ✅ **Permissão** | **200 e 403 são confiáveis** — é para isso que ela serve |
| 🔴 **400 / 404 / 500** | **não significam nada sobre o endpoint.** Significam que a sonda não manda os parâmetros que ele exige |
| 🔴 **Correção da chamada** | **200 não prova que estamos chamando certo.** O `/api/v2/sales` respondeu 200 por semanas com `saleDateStart` inventado, ignorando a janela |

🔴 **E o rótulo da tela interpreta errado.** Ele diz, em cada 403:

> *"403 — pedir liberação à franqueadora."*

**Isso é factualmente errado desde hoje de manhã.** A documentação oficial da EVO diz que a
permissão é **caixinha marcada no token**, editável em Configuração → Integrações → Tokens.
**Foi esse texto na tela que moldou a minha recomendação para a mensagem do TI** — eu li a minha
própria interface como se fosse fato do mundo.

#### O que precisa mudar na sonda

1. **`urlDoCaminho` passar a usar `amostraQuery` quando existir**, igual ao `urlDaAmostra`. Sem
   isso, todo caminho com parâmetro obrigatório é sondado errado por construção.
2. **Separar os veredictos**: hoje 400, 404 e 500 caem todos em "não respondeu". São três coisas
   diferentes — *falta parâmetro nosso*, *o caminho quer um id*, *erro do outro lado*.
3. **Trocar o rótulo do 403** de "pedir liberação à franqueadora" para o que a fonte diz: *marcar a
   entidade nas permissões do token*.
4. ⚠️ **E assumir o limite:** a sonda gasta **38 requisições por unidade, 114 nas três**. No plano
   API Plus isso é **mais que o teto diário de 100**. No API Pro, custa.

#### ⚠️ O que continua sem resposta, e agora está nomeado

- **`receivables-conciliation`**: nunca foi chamado com os obrigatórios. **Não sabemos se responde.**
- **`members/basic`**: nunca foi chamado com identificador. **404 não é bloqueio, e não é resposta.**
- **`v2/sales`, `receivables`, `entries`, `checkins/search`**: respondem 200, mas a sonda os chama
  sem janela de data. **O 200 vale como permissão e não vale como funcionamento.**

> ⭐ **A lição, e ela vale para além da sonda:** *um instrumento que responde uma pergunta não
> responde as outras, e o perigo é ele parecer que responde.* A sonda é um teste de permissão com
> nome de teste de saúde. **Enquanto o rótulo dela disser mais do que ela mede, ela vai produzir
> decisão errada** — produziu duas hoje.

#### Fica aberto

- ⏳ Prompt para os quatro pontos acima.
- ⏳ Depois dele, **re-sondar as três** — e só então montar o pedido.
- ⏳ ⚠️ Olhar a aba Consumo do EVO antes de gastar mais 114 requisições.
