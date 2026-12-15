---
tipo: referencia
area: banco
---

# Tela da Integração bancária: 4 itens conferidos + 1 defeito antigo corrigido

Data: 25/08/2026 — testado no preview do Lovable
(`id-preview--1c2e762b-63f1-4805-8381-182789c1c1cb.lovable.app`).
Commits: `cdb619a2` (os 4 itens) e a correção do `PeriodContext` logo depois.
**Não publicado** — pronto para publicar.

---

## Estado final

| # | Item | Estado |
|---|---|---|
| 1 | Cartões de saúde seguem o seletor de unidade | **OK** |
| 2 | Fim da queda silenciosa para conta de outra unidade | **OK** |
| 3 | Caminho de volta do "Visualizar" | **OK** (depois da correção abaixo) |
| 4 | Etiqueta removida da aba CONCILIAÇÃO | **OK** |
| 5 | `PeriodContext`: mês caía em Janeiro | **Corrigido e conferido** |

---

## 1. Cartões seguem o seletor — conferido na tela

- **Aricanduva**: um cartão (ACADEMIA ARICANDUVA LTDA · CNPJ 44.669.367/0001-78),
  conta **Ag. 0001 · Cc. 000130348107**.
- **Taipas**: um cartão (ACADEMIA X 4 LTDA · CNPJ 38.287.837/0001-36),
  conta **Ag. 0001 · Cc. 000130348066**.
- **Consolidado**: os três cartões.
- "Últimas 20 execuções" continua listando as três conexões em qualquer unidade.

```tsx
const conexoesFiltradas = useMemo(() => {
  if (!data) return [];
  if (unit === "ALL") return data.conexoes;
  return data.conexoes.filter((c) => c.contas.some((ct) => ct.ativa && ct.unitId === unit));
}, [data, unit]);
```

## 2. Queda silenciosa eliminada

```tsx
if (unit !== "ALL") return contas.find((c) => c.unitId === unit) ?? null;
return contas[0];   // só quando unit === "ALL"
```

Duas mensagens de tela vazia, sem se sobrepor: "Nenhuma conexão bancária para esta
unidade" quando não há conexão; "Esta unidade não tem conta bancária cadastrada" quando
há conexão mas nenhuma conta ativa.

## 4. Etiqueta e polling removidos — medido

O `useQuery` com `refetchInterval: 60_000` saiu inteiro do `AppShell.tsx`. Medi:
**75 segundos parado na Conciliação, zero requisições de rede.** Antes haveria pelo
menos uma chamada de contagem no marco dos 60 s.

`getBancoPendentesContagem` e a RPC `banco_pendentes_contagem` continuam existindo —
só o uso no menu saiu.

---

## 5. O defeito do mês — o que era e como foi corrigido

**Sintoma.** Com a Conciliação em **Julho/2026**, clicar em **Visualizar** no cartão
**ago/2026** caía em **Janeiro/2026**. Nem agosto, nem o julho de origem. O ano ficava
certo; só o mês caía. Valia para qualquer cartão.

**Causa.** `src/components/app/PeriodContext.tsx`:

```tsx
const m = Number(p.get("month"));
if (Number.isInteger(m) && m >= 0 && m <= 11) setMonth(m);
```

`p.get("month")` devolve `null` quando o parâmetro não está na URL, e **`Number(null)`
é `0`**. Zero passa nas três guardas → `setMonth(0)` → Janeiro. O ano escapou por
acidente: a guarda dele é `y > 1900`, que exclui o zero. A do mês não exclui, porque
zero é um mês legítimo.

**Por que só apareceu agora.** O efeito começa com `if (!searchStr) return`. O
`Visualizar` antigo navegava sem parâmetro nenhum, a `searchStr` ficava vazia e o efeito
não rodava — o `setMonth` do botão sobrevivia. Ao acrescentar
`search: { de: "integracao-banco" }` a busca deixou de ser vazia, o efeito passou a
rodar e apagou o mês recém-escolhido.

**Não era defeito da marca de origem** — ela só acendeu uma armadilha que já estava lá.
Qualquer parâmetro de busca em qualquer tela do `/finance/` zeraria o mês do mesmo jeito.

**Correção aplicada** (`prompt-lovable-periodo-janeiro.md`, em Downloads): só aplicar o
parâmetro quando ele existe na URL.

```tsx
const u = p.get("unit");
if (u) setUnit(u as UnitId);
const yRaw = p.get("year");
if (yRaw !== null) { const y = Number(yRaw); if (Number.isInteger(y) && y > 1900) setYear(y); }
const mRaw = p.get("month");
if (mRaw !== null) { const m = Number(mRaw); if (Number.isInteger(m) && m >= 0 && m <= 11) setMonth(m); }
```

Um arquivo, um trecho. Typecheck limpo, Vitest 656/656. A correção foi no
`PeriodContext` e **não** no `visualizar` — consertar no botão esconderia a armadilha
para a próxima tela que usar parâmetro de busca.

### Conferência na tela, depois da correção

1. Conciliação em **Julho/2026** (200 transações, Taipas).
2. Visualizar em **ago/2026** → **Agosto/2026**, 42 transações, com a linha
   **← Integração bancária**.
3. A linha volta para a Integração bancária.
4. Visualizar em **jul/2026** → **Julho/2026**, 200 transações, com a linha.
5. Entrar pela aba CONCILIAÇÃO do menu → período continua **Julho**, sem a linha.
6. Trocar a unidade para **Aricanduva** → conta muda para **000130348107**, mês continua
   **Julho**. O `setUnit` não foi afetado.

---

## Anotações de passagem

- **Certificados por conexão corretos na tela**: RDP vence em 88 dias (21/11/2026),
  Taipas em 151 (23/01/2027), Aricanduva em 347 (07/08/2027). O carimbo errado de 24/08
  (Taipas com a validade da RDP) não voltou.
- **Carga histórica pendente**: Aricanduva só tem ago/2026 (65 linhas); jul para trás
  está vazio. Taipas tem ago (42) e jul (200).
- O padrão do período numa carga nova é o **mês corrente** (`now.getMonth()`), não
  Janeiro — o Janeiro que eu via era o defeito, não o padrão.
- O histórico de execuções ainda guarda os dois HTTP 422 de 24/08 e o
  `sessao: falta SANTANDER_CLIENT_ID_ARI` — prova de que o registro de falha por conexão
  está funcionando.

