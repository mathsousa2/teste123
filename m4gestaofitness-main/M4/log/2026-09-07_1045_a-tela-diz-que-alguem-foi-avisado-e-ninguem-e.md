---
data: 2026-09-07 10:45 UTC
titulo: A tela diz que alguém foi avisado — e ninguém é
estado: ACHADO EM PRODUÇÃO, não corrigido; handoff atualizado
---

## Como apareceu

O Gustavo pediu **«faça uma boa conferência»** sobre o handoff do leitor que eu tinha acabado de
escrever. A conferência achou um defeito **em produção** — e ele estava dentro de uma afirmação
minha que eu não tinha medido.

⭐ **O que eu tinha feito de errado:** escrevi no handoff que `reenviarParaLeitura` recupera uma
cadeia em `extracao_status='erro'`. **Era inferência, não medição** — eu tinha lido
`legal_worker_concluir` e deduzido o resto. A conferência abriu o corpo da função e confirmou (ela
grava `ocr_status: "pendente"` e limpa `paginas`/`ocr_erro`/`ocr_inicio`/`ocr_fim`/`ocr_heartbeat`).
**A inferência estava certa — mas estar certo por sorte não é medir.**

## 🔴 O achado

Lendo o **diff inteiro** do `01bdd183` em vez de grepar uma linha, apareceu a frase que ele
introduziu em `src/lib/legal/upload.ts:477`:

> *«Li o documento, mas não consegui preencher os campos. **Não precisa reenviar — quem cuida disso
> já foi avisado.** Se a ficha mostrar valores, são de uma leitura anterior.»*

**Medi se alguém é avisado. Ninguém é:**

- `legal_worker_extrair_concluir` só faz `update` na linha do contrato. Não notifica.
- `agenda-leitor.js:144–146` — no fracasso chama `extrair_concluir(false, …)` e, se nem isso der,
  escreve em `stdout`. `leitor-extrai.js:687` faz o mesmo.
- **Zero ocorrências** de Resend, e-mail, webhook ou notificação ligadas a falha de extração, no
  worker e no app. Os dois únicos casamentos de «alerta» no worker são um comentário sobre o alerta
  de vencimento, sem relação.
- E o log de 26/08 já fechava o círculo: *«ninguém percebe que a fila parou»*.

## Por que é grave

🔴 **A tela faz uma afirmação falsa, e a afirmação suprime a ação corretiva.** «Não precisa
reenviar» convence exatamente quem poderia curar a cadeia a não fazer nada; e a promessa de que
alguém foi avisado não tem nada por trás. A cadeia fica em «Lido, sem os campos» para sempre, e a
pessoa foi informada de que está sob controle.

⭐ **É a família do §3** — a tela afirmando o que não sabe, como os onze campos do IPTU que diziam
«o cadastro do Finance não guarda esse dado». Com um agravante: aqui a afirmação falsa **também
desliga a saída**.

⚠️ **E o defeito nasceu de um conserto.** O `01bdd183` foi escrito para a tela **parar** de mentir
(«na fila» para quem estava em erro) — e, ao consertar isso, introduziu uma mentira diferente.
⭐ **Conserto de afirmação falsa é onde mais se produz afirmação falsa nova**, porque quem escreve
está pensando no estado, não na promessa embutida no texto tranquilizador.

## O que mudou no handoff

O §2.1 e o Passo 1 foram reescritos. A primeira versão dizia que o defeito era «a saída é pouco
descoberta» e propunha três opções de encanamento. **Está errado:** a saída existe e funciona; o
que está quebrado é a frase. As três opções novas são sobre **tornar a frase verdadeira** —
construir o aviso (A), tirar a promessa e oferecer a ação (B), ou reenfileirar só a extração (C),
com recomendação **B** e o motivo: é a única que torna a frase verdadeira **sem depender de
construir nada**, e as outras duas deixam a mentira no ar enquanto são construídas.

## ⚠️ Erro meu

1. 🔴 **Escrevi no handoff uma afirmação inferida como se fosse medida.** Deu certo por sorte.
   ⭐ A regra que sai: **num handoff, a fronteira entre medido e inferido tem de estar marcada no
   próprio texto** — quem lê depois não tem como saber qual é qual, e vai agir sobre as duas
   igualmente.
2. ⚠️ **Grepei o `01bdd183` em vez de ler o diff.** O `grep` me deu `upload.ts:597` e o título
   «Lido, sem os campos», e eu parei ali. **A frase que importava estava vinte linhas acima**, na
   mesma adição. É literalmente a regra do §1 — *«leia o diff INTEIRO, não o relatório; os defeitos
   moram no que ele NÃO menciona»* — e eu a apliquei a agente da Lovable e não a mim.
3. ⚠️ **A linha que citei estava errada por duas.** Escrevi `upload.ts:597`; a frase está na
   **477**. O 597 é outro texto («Já tem documento lido»).

## Fica aberto

- ⏳ **A frase falsa está EM PRODUÇÃO** (`ff24839e`). Não é urgente porque não há cadeia em erro
  hoje (medido: 0 cadeias em `extracao_status='erro'`, 0 documentos em `ocr_status='erro'`) — mas
  é a primeira coisa que aparece quando houver.
- ⏳ **Vale varrer as outras frases tranquilizadoras da tela** com a mesma pergunta do §1: *quantas
  outras têm a mesma forma?* Qualquer texto que diga «alguém já foi avisado», «já estamos cuidando»
  ou «não precisa fazer nada» é candidato — e nenhum deles tem aviso por trás, porque **não existe
  aviso nenhum no projeto**.

