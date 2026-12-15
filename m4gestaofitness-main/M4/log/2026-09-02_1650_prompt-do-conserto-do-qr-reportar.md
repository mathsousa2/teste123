# QR → Reportar cai na seleção de unidade
## Parecer e prompt

**M4 Care · 02/09/2026 · diagnóstico em `M4/log/2026-09-02_1644_…`**

---

# 1 · O que eu acho

**Faça, e com prioridade.** Isto não é cosmético: é um **beco sem saída** no fluxo mais crítico do módulo — o técnico com o celular na mão, na frente da máquina quebrada.

O que acontece hoje, na primeira leitura de QR de cada dia: o formulário de report abre corretamente por baixo, o seletor de unidade é pintado por cima, e — porque o formulário é um Radix modal que põe `pointer-events: none` no `document.body` — **o seletor não responde a toque**. O técnico vê "Escolha a unidade", toca numa unidade, nada acontece. E o toque atravessa para o formulário invisível embaixo: no meu teste, um clique marcou o sintoma "Peso travando" sem nada disso estar na tela. Ou seja, além de travar, o fluxo pode gravar uma ocorrência com sintoma que ninguém escolheu.

Passou despercebido porque some na segunda leitura do dia, quando `chosenAt` já foi gravado por uma escolha manual.

**Sobre o escopo:** são cinco itens, todos pequenos, quatro deles no mesmo arquivo. Eu não fatiei porque são a mesma falha e a mesma leitura de código — o diff inteiro deve caber em algumas dezenas de linhas. O item 5 é o único em outro arquivo e é rede de segurança, não a correção; se você quiser o diff mínimo, corte-o.

---

# 2 · Por que cada item está no prompt

**Item 1 — o setter, na linha 933.** É a causa. `setOccurrencesUnitId` cai em `setCareUnit`, o setter legado que grava `unitId` e **não toca em `chosenAt`**; o portão depende só de `chosenAt`. Medido no `localStorage` depois do deep-link: unidade já era a da máquina, `chosenAt` continuava `null`.

**A armadilha que o prompt precisa fechar:** `setOccurrencesUnitId` é usado em **quatro** lugares — 933, 1204 (`goOccurrences` da home), 1208 (`openMachineFicha`) e 1299 (o trocador de unidade da própria aba Ocorrências). Trocar a *definição* na linha 895 faria toda navegação para Ocorrências contar como a escolha do dia, que é errado e silencioso. A correção é só na **chamada** da linha 933.

**Item 2 — suprimir o portão enquanto houver deep-link.** Redundante no caminho feliz, mas fecha uma janela real: o efeito espera `unitsQ.data` e `machinesQ.data`. Entre a identidade carregar e os dados chegarem, o portão já aparece com `chosenAt` nulo. Se os dados chegarem antes de o técnico tocar, o modal abre por baixo e a armadilha se arma mesmo com o item 1 aplicado.

**Item 3 — o `report=1` perdido no login.** `beforeLoad` preserva `mid` e `mcode` (linhas 431-432) e esquece o `report`. Quem escaneia deslogado — o caso comum de um técnico novo — volta na ficha, não no formulário. Silencioso: ninguém reclama, só reporta menos.

**Item 4 — a chave do `mcodeHandledRef`.** `key = mid ?? mcode` ignora o `report`. Segunda navegação para a mesma máquina com `report=1`, sem desmontar o componente, sai pela guarda e o formulário não abre. É o caminho "abrir no app" e depois "reportar" a partir da mesma página do QR.

**Item 5 — `pointer-events` no seletor.** Os itens 1 e 2 fazem o portão e o modal não coexistirem. O item 5 garante que, se algum caminho futuro os fizer coexistir de novo, o resultado seja "feio" em vez de "travado". Uma classe, um elemento.

---

# 3 · O que NÃO é assunto deste prompt

- **Máquina de outra unidade.** Se um técnico escanear o QR de uma unidade que ele não tem, `pickUnit` recusa (ele valida contra `allowed`), o portão volta, e o formulário abre para uma máquina fora do escopo dele. Isso é uma pergunta de permissão que já existia e merece fatia própria — o item 2 evita o travamento, mas não resolve o mérito.
- **A ordem `setTab("occurrences")` + dialog.** Funciona; não mexer.

---

# 4 · O prompt

> Copie daqui até **"Fim do prompt"**.

---

# O QR que trava na seleção de unidade

1. **Escopo: dois arquivos, e cada um só recebe o que sua parte descreve.**

   | arquivo | itens |
   |---|---|
   | `src/routes/care.equipamentos.tsx` | 3, 4, 5, 6 |
   | `src/components/care/CareUnitSelector.tsx` | 7 |

   Nenhum outro arquivo, em nenhuma hipótese. Em particular **não** altere `src/components/care/careUnitStore.ts`, `src/routes/care.m.$code.tsx`, `package.json`, nem nada de Finance, Legal ou Supply. Nenhuma tabela, policy, RPC, migration ou bucket. Se algo fora destes dois arquivos precisar mudar, **pare e diga** em vez de fazer.

2. **O problema, com o caso real.** Escaneando o QR da máquina `RDP002` (Cadeira Extensora, id `144dd03a-d708-4116-bda5-b60537f685d5`, unidade Rio das Pedras `374810a6-8c97-49e4-9a81-d00dec7764ba`) e tocando em "Reportar problema", o app navega para `/care/equipamentos?mid=…&mcode=RDP002&report=1`.

   O efeito de deep-link (linhas 910-943) roda por inteiro e com sucesso: resolve a máquina, troca a unidade e abre o `ReportProblemDialog`. Mas na **primeira visita do dia** o portão de unidade também está de pé, e o `CareUnitSelector` é `fixed inset-0 z-[80]` opaco, enquanto o dialog é `z-50`. Resultado medido na tela: o formulário existe e está correto, escondido atrás do seletor.

   Pior: o `ReportProblemDialog` é um Radix modal, que põe `pointer-events: none` no `document.body`. O seletor está fora do dialog e herda isso. Medido: `getComputedStyle(document.body).pointerEvents === "none"`, a linha "Rio das Pedras" do seletor também `none`, e `document.elementFromPoint` no centro dela **não devolve o seletor**. O usuário vê "Escolha a unidade", toca, e nada acontece — e o toque atravessa para o formulário invisível, marcando sintomas. A única saída é recarregar sem os parâmetros.

   A causa: na linha 933 o efeito troca a unidade com `setOccurrencesUnitId(unit.id)`, que é `globalUnit.setUnit` → `setCareUnit`, o setter **legado**, que grava `unitId` e deixa `chosenAt` intacto. O portão depende exclusivamente de `chosenAt` (`needsSelection = !chosenToday` para admin/GG). Quem marca o dia é `pickCareUnit`, via `globalUnit.pickUnit` — que o deep-link nunca chama.

3. **Troque o setter, SÓ na chamada da linha 933.**

   ```tsx
   // era
   setOccurrencesUnitId(unit.id);
   // fica
   globalUnit.pickUnit(unit.id);
   ```

   **NÃO altere a definição de `setOccurrencesUnitId` na linha 895.** Ela é usada em outros três lugares — linha 1204 (`goOccurrences` da home), 1208 (`openMachineFicha`) e 1299 (o trocador de unidade dentro da aba Ocorrências) — e nesses casos a troca de unidade **não** é uma escolha do dia. Trocar a definição faria toda navegação para Ocorrências satisfazer o portão em silêncio. Do mesmo modo, não encoste em `setMapUnitId` (linha 894).

   A razão de `pickUnit` aqui: o QR identifica a unidade de forma explícita e inequívoca, então ele é uma escolha de unidade tão válida quanto tocar na lista.

4. **Suprima o portão enquanto houver deep-link pendente.** Na condição da linha 1072, deixe de renderizar o seletor quando a URL trouxer `mcode` ou `mid`:

   ```tsx
   {globalUnit.needsSelection && !searchParams?.mcode && !searchParams?.mid && (
     <CareUnitSelector … />
   )}
   ```

   Isto é cinto de segurança, não a correção: o efeito das linhas 910-943 só roda depois de `unitsQ.data` e `machinesQ.data` chegarem, e entre a identidade carregar e os dados chegarem o portão já está de pé com `chosenAt` nulo. Sem esta guarda, a armadilha ainda se arma nessa janela.

5. **Preserve o `report` no round-trip do login.** Nas linhas 430-441 do `beforeLoad`, `mid` e `mcode` entram no `qs` e no objeto de `search`; `report` não — e `validateSearch` (linha 424) já o aceita. Acrescente-o nos dois lugares, do mesmo jeito que os outros dois, para que quem escaneia deslogado volte no formulário e não na ficha.

6. **Inclua o `report` na chave do `mcodeHandledRef`.** Linha 913, `const key = mid ?? mcode;` — passe a compor a chave também com o `report` (por exemplo `` `${mid ?? mcode}|${searchParams?.report ?? ""}` ``). Sem isso, navegar para a **mesma** máquina uma segunda vez com `report=1`, sem desmontar o componente, sai pela guarda da linha 914 e o formulário nunca abre. É o caminho "abrir no app" e depois "reportar" a partir da mesma página do QR.

7. **Rede de segurança no seletor.** Em `src/components/care/CareUnitSelector.tsx`, a `div` raiz é hoje:

   ```tsx
   <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#14120f] text-stone-100">
   ```

   Acrescente `pointer-events-auto` a essa classe. Motivo: se algum caminho futuro voltar a renderizar o portão com um Radix modal aberto, o `pointer-events: none` que o Radix põe no `body` deixa de travar o seletor — o resultado passa a ser feio (duas coisas empilhadas) em vez de travado (nada responde). Não mude mais nada neste arquivo: nem o `z-[80]`, nem as cores, nem as linhas, nem o `useCareUnitCounts`. **Antes de mexer, confira se `CareUnitSelector` é usado em algum outro lugar além de `care.equipamentos.tsx` e me diga o que encontrou.**

8. **O que não pode mudar — confira antes de entregar.**
   - `src/components/care/careUnitStore.ts` sai **idêntico**: `setCareUnit`, `pickCareUnit`, `needsSelection` e a regra do `chosenAt` não mudam.
   - `src/routes/care.m.$code.tsx` sai idêntico.
   - `setOccurrencesUnitId` (linha 895) e `setMapUnitId` (894) saem idênticos, e as chamadas das linhas 1204, 1208 e 1299 continuam usando `setOccurrencesUnitId`.
   - O `setTab("occurrences")` da linha 934 e a escolha entre `setDeepLinkReportMachineId` e `setOccFichaMachineId` (935-942) continuam como estão.
   - Os `toast.error` de máquina não encontrada (923-930) continuam com o mesmo texto e nas mesmas condições.
   - A regra de permissão não muda: `pickUnit` continua recusando unidade fora de `allowed` e continua sendo no-op quando há "Ver como" ativo.
   - Nada do M4 Finance, Legal ou Supply.

9. **Aceite — teste você mesmo e diga o resultado de cada item. Não escreva que testou o que não deu para testar; prefiro o item em branco com a razão.**

   1. Buscar `setOccurrencesUnitId` em `care.equipamentos.tsx`: devem restar **4** ocorrências (a definição na 895 e as chamadas na 1204, 1208 e 1299). A da linha 933 saiu.
   2. Cole as linhas 930-945 depois da mudança.
   3. Cole a condição da linha 1072 depois da mudança.
   4. Cole as linhas 429-443 depois da mudança, mostrando o `report` preservado nos dois lugares.
   5. Cole a linha da nova `key` do `mcodeHandledRef`.
   6. Diga onde mais `CareUnitSelector` é usado, se em algum lugar.
   7. **O cenário de tela eu testo — não invente resultado.** Reproduzi-lo exige zerar `localStorage["m4care.unidade.atual"].chosenAt`, que você não consegue fazer daí. Para os itens de tela, apenas cole o código; eu confiro no preview.
   8. **Teste do contrário, por leitura de código:** navegar para a aba Ocorrências pela home (`goOccurrences`) e trocar a unidade dentro da aba **não** podem passar a marcar a escolha do dia. Mostre por que não passam.
   9. `bun run build` e `bun run test` passam — cole o resumo. Se algum teste existente precisou mudar, **pare e explique antes de entregar**.
   10. `git diff --stat` colado: **no máximo 2 arquivos**, e diga em uma linha o que cada um recebeu. Regeneração automática de `src/integrations/supabase/types.ts` não conta e **não deve ser revertida**.

---

**Fim do prompt.**

---

# 5 · Como eu vou conferir

Depois do build, no preview e logado como admin:

1. Zerar a escolha do dia: `localStorage["m4care.unidade.atual"]` com `chosenAt: null`.
2. Abrir `/care/equipamentos?mid=144dd03a-d708-4116-bda5-b60537f685d5&mcode=RDP002&report=1`.
3. **Esperado:** o formulário "Reportar problema · 002 Cadeira Extensora" abre direto, **sem** o seletor de unidade; `chosenAt` passa a ser a data de hoje e `unitId` a unidade RDP.
4. Repetir com `?mcode=RDP002` sem `report` — deve abrir a ficha, também sem seletor.
5. Medir `getComputedStyle(document.body).pointerEvents` e a clicabilidade do seletor no cenário em que ele aparecer.
6. **Teste do contrário na tela:** com `chosenAt` zerado e **sem** parâmetros na URL, o seletor tem de continuar aparecendo e respondendo normalmente.
7. Abrir o M4 Care sem deep-link e o hub, para confirmar que nada mais mexeu.
