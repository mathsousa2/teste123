---
data: 2026-09-01T19:45:00Z
titulo: A unidade entrou na barra do M4 Legal sem o AppShell ganhar um if de módulo — e a unidade do Legal não é a do Finance
estado: NO AR, 67e57e2f
---

Fecha o ⏳ que os três registros anteriores empurraram: **a barra do topo**, última peça do
protótipo de 31/08 e do mockup do consolidado. Ficou por último porque o `AppShell.tsx` **desenha a
barra dos três módulos** — é o arquivo onde um erro atinge tudo.

#### O que já existia, e reduziu o trabalho
Lendo o `AppShell` inteiro antes de escrever: ele **já é movido pela ficha**. `moduleForPath` escolhe
o módulo, e a marca, o wordmark, o subtítulo, a home e os itens de menu já saem de `MODULES[k]` desde
o prompt 42. **Faltava só a unidade** — e o «Trocar unidade» que existe estava trancado em
`isFinanceModule`.

---

#### ⭐ A armadilha, e ela é conceitual: a unidade do Legal não é a do Finance

O «Trocar unidade» do Finance chama `period.setUnit(...)` — o `PeriodContext`, **estado de sessão**
do Finance, com `"ALL"` entre os valores. Reusar isso amarraria os dois módulos: a unidade escolhida
no Finance mudaria a tela do Legal, e vice-versa.

> **A do Finance é o que você ESCOLHEU. A do Legal é ONDE VOCÊ ESTÁ** — o `?unidade=` da árvore.
> São coisas diferentes, e o §6.2.1 do padrão (*o chrome não carrega os destinos de outro módulo*)
> proíbe exatamente essa mistura.

Por isso o prompt proibiu com 🔴 qualquer `period.setUnit`, `period.unit` ou `UnitId`, e mandou a
lista vir de **`minhasUnidadesLegal()`**, nunca do `listUnits` do Finance.

#### A montagem: mapa por módulo, o padrão do `__root.tsx`
```ts
const BARRA_UNIDADE: Partial<Record<ModuleKey, React.ComponentType>> = { legal: LegalUnidadeNaBarra };
const MENU_UNIDADE:  Partial<Record<ModuleKey, React.ComponentType>> = { legal: LegalUnidadeNoMenu };
```
⭐ **Módulo sem entrada no mapa não ganha nada e não muda em nada.** É o mesmo desenho que o prompt
47 usou para os splashes, e é o que torna a mudança segura num arquivo compartilhado: o `AppShell`
**acrescentou** dois pontos de montagem e dois imports, e **não editou nenhuma linha existente**.

Commit `67e57e2f`, dois arquivos: `src/components/legal/LegalUnidade.tsx` (novo) e o `AppShell`.

#### Duas decisões de honestidade que vieram junto
- ⭐ **Fora da árvore, a barra não mostra unidade.** Em `/legal/usuarios` e na ficha de um contrato
  não existe unidade corrente; escrever «Todas as unidades» ali seria afirmar um fato que a tela não
  sustenta.
- ⚠️ **Enquanto `minhasUnidadesLegal()` não respondeu, o componente devolve `null`** — não escreve o
  `unitId` cru nem um traço. Mesma regra do L56.

---

#### Medido em produção, depois de publicar
```
/legal/contratos              →  M4 Legal │ Todas as unidades  │ ← Voltar ao hub
/legal/contratos?unidade=tai  →  M4 Legal │ Taipas             │ ← Voltar ao hub
/legal/usuarios               →  M4 Legal                      │ ← Voltar ao hub   (sem unidade)
/finance/lancamentos          →  M4 Finance │ ← Voltar ao hub  + abas, CONCILIAÇÃO 3668  (idêntico)
```
E o menu do avatar, no Legal: **Unidade** (com o valor à direita) → `Todas as unidades · Aricanduva ·
Rio das Pedras ✓ · Taipas`, com o **✓ em `LEGAL_AZUL`**. Depois **Meu perfil · Acesso · Sair**.
É o mockup, na tela.

⚠️ **Na primeiríssima carga em produção a unidade não estava lá**, e apareceu na carga seguinte.
**Isso é o comportamento correto, não defeito** — a consulta ainda não tinha respondido e o
componente se calou, como o item 5.2.4 mandou.

#### ⚠️ Dois pontos que eu NÃO consegui medir
- **O `/care` não renderizou** na pré-visualização em três tentativas de 10 s — só tela preta. O que
  sustenta que ele está intacto é **estrutural, não medido**: o mapa não tem chave `care`, e as rotas
  do Care são achatadas (`care.*`, fora do `_authenticated`), o que indica que ele nem usa o
  `AppShell` — tem o `CareIdentityHeader` próprio. **É inferência da árvore de arquivos.**
- ⏳ **A unidade na barra é `hidden sm:block`** — some no celular. Decisão do agente, defensável (a
  barra é apertada no telefone), mas **o Leandro usa celular e não vai vê-la**. O menu funciona nos
  dois tamanhos.

#### ⏳ Fica aberto
- ⚠️ **A ordem da barra não mudou.** O mockup tem `← Hub │ marca │ unidade`; produção tem
  `marca … ← Voltar ao hub`. Reordenar mexe nos três módulos — ficou fora de propósito.
- ⚠️ **O subtítulo do módulo continua só para admin** (`isAdmin && !previewActive`). O Leandro não vê
  «JURÍDICO». Mudar isso faria o Finance e o Care passarem a mostrar subtítulo para todo mundo.
- As **13 reconferências**; a **porta de entrada da franquia** (gabarito da S312); provar os três
  aceites com convite novo; o resíduo da faixa nos níveis 2 e 3 durante o carregamento.
- ⚠️ **A instrução do Projeto ainda manda ler `M4/Documento_Vivo.md`**, que não existe desde as 15h.
