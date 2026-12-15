---
data: 2026-09-05 02:10 UTC
titulo: O quarto teste quebrou porque eu li um arquivo de teste, de oito
estado: L91 APLICADO com 1 teste vermelho · L92 ESCRITO, não enviado
---

- **L91 aplicado** (commit `3b85cf60`, «Integrou NL e dataPT no IPTU»). Diff lido inteiro pelo MCP:
  **cinco arquivos, exatamente os do escopo.** Nenhuma migration, `META_AVULSA` intacto,
  `lancamentos.tsx` intacto, `resumoComparacao`/`placarCadastro`/`avisoDeLimites` intactos,
  **nenhum dado preenchido**. `tsc` 0, `build` 0.
- **As seis expressões do aceite saíram todas como previsto**, inclusive a que interessa:
  `confere` com `noCadastro: "22/02/2026"` **e sem `explicacao`** quando o cadastro tem a data, e
  `dia 20 × dia 22` com a explicação de «só o dia» quando não tem.

## 🔴 Um QUARTO teste quebrou — e ele estava certo

- **`src/lib/legal/__tests__/comparacao.test.ts:89` — `it("os treze campos sem contraparte")`.**
  O agente **parou e disse qual, sem alterá-lo**, como o §7 do prompt mandava. **Terceira vez nesta
  sessão que mandar NÃO consertar em silêncio produziu resultado melhor.**
- ⭐ **A lista é congelada de propósito, e o comentário dela explica por quê:** *«acrescentar um
  campo aqui é dizer "o Finance não guarda isto", e essa é uma decisão que merece uma segunda
  leitura»*. **Só que o comentário previa a lista CRESCER. Ela encolheu — e o arame disparou do
  mesmo jeito, com a mesma razão:** tirar um nome de lá é dizer **«o Finance passou a guardar
  isto»**, afirmação tão grande quanto a inversa.
- **O congelamento vale nos dois sentidos**, e nenhum de nós tinha escrito isso. O L92 põe a frase
  no comentário do próprio teste.

## O erro meu

- 🔴 **Eu li os seis arquivos de código e UM arquivo de teste.** Medido agora: `src/lib/legal/
  __tests__/` tem **oito**: `comparacao`, `conferenciaStatus`, `contagem`, `correcao`,
  `correcaoEscrita`, `escalonamento`, `legalPuro`, `regime`.
- ⭐ **A pergunta 1 do §1 do `CLAUDE.md` vale para os testes, e eu não a fiz:** «quantas outras têm
  a mesma forma?» aqui significava **quem mais afirma alguma coisa sobre o que eu vou mudar**. Um
  `grep -rn "SEM_CONTRAPARTE" src` — **uma chamada** — teria achado.
- ⭐ **A regra que sai, e é nova:** *antes de mudar uma constante EXPORTADA, greppe quem a importa —
  inclusive os testes.* E o corolário concreto: **`legalPuro.test.ts` não é o arquivo de teste do
  M4 Legal; é um de oito.**

## E o oitavo número errado meu — desta vez pego pelo mecanismo, não pelo agente

- 🔴 **Escrevi «acrescenta 9 `it(`, espero 872». O bloco que eu mesmo escrevi tem DEZ.** Mesmo modo
  de falha do L88 (escrevi 5, saíram 6): **contei de cabeça um bloco que estava na minha frente.**
- ⭐ **Mas desta vez a régua funcionou.** O aceite dizia: *«se o total não bater, NÃO explique a
  diferença — cole os NOMES dos testes novos como o vitest os imprimiu»*. O agente colou **os dez**,
  em ordem, e escreveu *«não explico a diferença»*. **A causa apareceu sozinha, sem ninguém
  adivinhar nada.** É a primeira vez nesta sessão que um número errado meu foi resolvido pelo
  mecanismo em vez de por dedução.
- **Total real: 75 arquivos, 873 testes** — 872 passando e 1 vermelho (o quarto teste).

## Pendências

- ⏳ **L92 escrito, não enviado.** Um arquivo, um teste, e o comentário que registra que o
  congelamento vale nos dois sentidos.
- ⏳ **Publicar o L91 + L92** e conferir a ficha de RDP: aviso com **quatro** campos e «os outros
  7», placar **ainda «1 de 3 divergem»**, e o `NÚMERO DA NOTIFICAÇÃO` **sem** a frase «o cadastro do
  Finance não guarda esse dado».
- ⏳ **`CLAUDE.md`** deve mais duas: *greppe quem importa a constante, testes inclusive* e *o
  congelamento de lista vale nos dois sentidos*. Mais o total **873**.
- ⏳ **P3–P6** (⚠️ `app_role` sem `diretor`, 55 policies testam `has_role`).
- ⏳ **Decisões abertas do §8 do desenho** e o aviso de limites em cadeia sem cadastro.

