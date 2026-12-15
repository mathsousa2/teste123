---
data: 2026-09-05 00:15 UTC
titulo: O aviso antes de reler entrou — e o quarto número que eu errei no aceite
estado: EM PREVIEW — L88 construído; não publicado, não visto em tela
---

## L88 — o botão passou a dizer o que está apostando

- `conferidosDaCadeia` e `avisoDeReleitura`, puras, em `contagem.ts`.
- `DocumentosDaCadeia` recebe `conferidos`; o `reler` pergunta antes, com o **`confirm` nativo** —
  a mesma forma que o `apagar`, na mesma lista, já usava. **Nenhum componente novo.**
- **75 arquivos / 853 testes**, todos passando. Build exit 0.

### Por que existia o risco

Até o L79, reler refazia **só o OCR** e a ficha ficava intacta — uma cadeia extraía uma vez na
vida. O L79 mudou isso de propósito (`legal_worker_concluir` devolve a cadeia para a fila da
extração), e o conserto estava certo. ⭐ **Mas ele pôs conferência em jogo num botão que antes era
inofensivo, e não avisava.** O que segura é o bloco `igual` de 31/08: campo que volta **exatamente**
igual mantém a conferência; campo que volta diferente perde.

### Três decisões, e o porquê de cada uma

- ⭐ **«item», não «campo»** — o que se perde inclui as **faixas** de escalonamento, que também têm
  `conferido_em`. **E foi essa escolha que expôs o meu erro de aceite** (abaixo).
- ⭐ **Zero conferido → nenhuma pergunta.** Atrito sem aposta é só atrito.
- ⭐ **`null` → pergunta assim mesmo, dizendo que não sabe.** Calar porque não se sabe é o mesmo
  defeito de afirmar que não há.

## 🔴 Erro meu — e é o quarto número errado que eu ponho num aceite hoje

1. Escrevi *«espero 852 testes (847 mais os cinco novos)»*. **São seis**: 2 em
   `conferidosDaCadeia` + 4 em `avisoDeReleitura`. O total certo é **853**.
2. Escrevi *«espero a pergunta dizendo 6 itens conferidos»* para o ESTACIONAMENTO.
   **Medido no banco: são 9** — **6 campos + 3 faixas**. ⚠️ **E fui eu que escrevi, no mesmo
   prompt, que a contagem é de ITENS e inclui as faixas.** Escrevi a regra e apliquei o número
   errado dela duas linhas depois.

⭐⭐ **E desta vez o agente fez o certo:** contou os `it`, disse *«foram 6 testes novos, não 5»* e
deu a aritmética — em vez do «close enough» de ontem. **A regra que entrou no `CLAUDE.md` hoje
funcionou; quem falhou fui eu.**

⚠️ **É a terceira vez que registro isto em 24 h.** A regra do §1 — *aceite com número errado
ensina o agente a ignorar número* — está escrita, e eu continuo errando o número. **O conserto não
é escrever a regra de novo: é CALCULAR o número em vez de estimá-lo.** Contar os `it(` do bloco que
eu mesmo escrevi custa dez segundos.

## Os números certos, medidos agora

| cadeia | itens conferidos | o que a tela vai perguntar |
|---|---|---|
| **ESTACIONAMENTO** (rdp/locação) | **9** (6 campos + 3 faixas) | «Esta cadeia tem 9 itens conferidos…» |
| **ACADEMIA** (rdp/locação) | **1** | «Esta cadeia tem 1 item conferido…» |
| ACADEMIA (rdp/IPTU) | 0 | **nenhuma pergunta** |
| IPTU (ari, avulsa) | 0 | **nenhuma pergunta** |

## ⚠️ Por que eu não posso conferir esta tela

**O botão dispara um `confirm()` do navegador**, e diálogo modal **trava as ferramentas de
browser** — nenhum comando seguinte chega. ⭐ **Então este é um caso em que a conferência é
obrigatoriamente do Gustavo**, não por falta de acesso, mas por desenho da ferramenta. Fica como
regra de método: **tela que abre `confirm`/`alert` eu não clico.**

## Pendências

- ⏳ **Ver o L88 em tela** — expandir o ESTACIONAMENTO e apertar «Reenviar para leitura»; esperar
  **9 itens conferidos** e que **Cancelar não faça nada**. E no IPTU da Aricanduva, **nenhuma
  pergunta**.
- ⏳ **Publicar o L88.**
- ⏳ **Ver as telas do L86 e do L87** — seguem sem observação.
- ⏳ **O `p-0` dos quatro diálogos.**
- ⏳ **A contagem 843 × 844 do L86** — segue sem explicação.
- ⏳ **O «R$ 0,00/mês» da Aricanduva.**
- ⏳ **`c.campo === "aluguel_mensal"` cravado na tela** (linha ~883).
- ⏳ **P3 a P7.** ⭐ **E o P7 encolheu, com boa notícia:** medi o texto das duas Notificações
  procurando «vista», «desconto», «prestação», «parcela», «cota» — **a Notificação NÃO traz a
  tabela de parcelas nem o desconto à vista.** Ela dá o total e a **data da 1ª prestação**. Isso
  mora no **carnê/boleto**, que é papel aceito pela categoria e **nenhuma cadeia tem**.
  **Portanto o P7 é só a data e o NL** — os dois que a Notificação imprime. ⚠️ **E a pergunta que
  fiz ao Gustavo sobre parcelas desiguais estava mal feita: nenhum documento que temos poderia
  preencher esse campo hoje.**
- ⏳ **As 4 perguntas ao suporte do Lovable.**
