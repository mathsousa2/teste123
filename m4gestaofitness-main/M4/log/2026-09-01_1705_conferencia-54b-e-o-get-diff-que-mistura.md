---
data: 2026-09-01T17:05:00Z
titulo: O 54b conferido — e o get_diff deixou de ser, sozinho, a conferencia de escopo
estado: NO AR, 98b772e1 (publicado depois)
---


#### O 54b em si: certo e completo

`98b772e1bfce213efd07d502dbde860e970ce172`, *"Corrigiu coleta de check-ins"*, 16:47:07Z.

- `EvoDumpCheckinsResponse` ganhou **`totalNoBanco: number | null`**, com o comentário certo:
  *"É este o número que se compara com `totalApi`: `count` é só o que veio nesta chamada."*
- A contagem entra **depois do laço de upsert**, com `count: "exact", head: true`, filtrada por
  `unit_id` + janela — a forma que o `evoDumpStatus` já usa. **O comentário no código explica por
  que `head: true`:** um `select()` solto seria cortado em 1.000 pelo PostgREST.
- **`null` em todos os caminhos de erro, nunca zero.**
- A tela mostra os três números separados: **`N nesta chamada · M no mês · o EVO diz T`**.
- A comparação passou para `totalNoBanco × totalApi`, e ⭐ **o caso contrário existe**: se
  `totalNoBanco > totalApi`, o texto diz **"Sobrou linha"**. `null` não vira alarme nem vira ✅.

**Banco: nada mudou.** `evo_checkin_dump` com 0 linhas, 17 colunas, 4 índices; 154 policies;
`evo_deposit_dump` 37.301 e `evo_sales_dump` 3.182. **Teste do contrário: recebíveis de
agosto/2026 da Rio das Pedras continuam em 1.675.**

#### 🔴 O commit tem cinco arquivos, e dois são de outra conversa

| Arquivo | De quem |
|---|---|
| `src/lib/integrations/evo.functions.ts` | ✅ 54b |
| `src/routes/_authenticated/finance/integracao-evo.tsx` | ✅ 54b |
| `src/routes/_authenticated/legal/contratos.tsx` (**+246 linhas**) | 🔴 **prompt 53 do M4 Legal** |
| `src/routes/_authenticated/legal/usuarios.tsx` | 🔴 **M4 Legal** |
| `roadmap.md` (novo) | ⚠️ ninguém pediu |

**Não é o meu agente extrapolando escopo, e conferi antes de acusar.** O conteúdo de
`contratos.tsx` é inequivocamente o 53: `validateSearch` com `unidade`/`categoria`, os três
níveis, `minhasUnidadesLegal` em vez do `listUnits` do Finance, e a `EtiquetaPendencia`
**neutra** — que é exatamente a correção do âmbar registrada na S338. É o sandbox do Lovable
commitando a árvore inteira a cada turno, com a conversa do Legal em voo no mesmo repositório.

**Conferi que aquilo não quebra a build de todo mundo:** os seis símbolos que `contratos.tsx`
passou a importar — `minhasUnidadesLegal`, `LinhaContrato`, `PERFIS`, `PERFIL_LABEL`, `ehPerfil`,
`PerfilContrato` — existem e estão exportados, vindos dos commits anteriores do Legal
(`1121f172`, `6bc8551c`).

> ⭐ **A consequência de método, e ela é nova:** a S336 já sabia que *"o `git diff` de dentro do
> sandbox não funciona"* e mandava conferir de fora, pelo `get_diff`. **Agora o `get_diff` de um
> commit também deixou de ser, sozinho, a conferência de escopo** — com duas conversas no mesmo
> sandbox ele mistura os dois trabalhos. A conferência passa a ter duas perguntas: *"o que o meu
> prompt pediu está lá e está certo?"* e *"o que mais veio junto, e de quem é?"*. Achar arquivo
> fora da tabela **não é mais, por si só, prova de vazamento de escopo** — é pergunta.

#### ⚠️ Um arquivo solto que diz o contrário do código

`roadmap.md`, novo, com uma linha só:

```
- [ ] Check-ins: contar na tabela (`totalNoBanco`) e comparar com `totalApi` na tela (prompt 55)
```

**Está marcado como a fazer, e foi feito — neste mesmo commit.** Não foi declarado em escopo
nenhum e contradiz o código ao lado. É pequeno, e é justamente por isso que vira confusão daqui a
um mês. ⏳ Apagar ou marcar.

#### Fica aberto

- ⏳ **Importar agosto/2026 da Rio das Pedras** — agora a prova de completude é confiável, e as
  cinco medições saem daí.
- ⏳ ⭐ A chave da Rio das Pedras enxerga uma filial ou três?
- ⏳ `roadmap.md`; publicar é decisão dele; o coletor de vendas; a Taipas zerada.
