---
tipo: referencia
area: finance
---

# "Alguma coisa não foi bem ao abrir o app" — o que é de verdade

**29/08/2026.** Corrige o que eu tinha afirmado em 28/08 sobre esta tela.

---

## O que eu disse, e por que estava errado

Vi o aviso *"Alguma coisa não foi bem ao abrir o app"* no rodapé da tela de
Cadastros **com o app inteiro renderizado acima dele**, quatro vezes em dois
dias, e concluí: *"a mensagem não se apaga quando o boot termina bem"*.

Errado. Fui ler a lógica de estado e ela está certa:

`src/routes/__root.tsx:58-62`
```tsx
function BootStuck() {
  const status = useRouterState({ select: (s) => s.status });
  const pendente = status === "pending";
  const fase = useDemora(pendente);
  if (!pendente || fase === 0) return null;
```

`src/components/app/StuckGuard.tsx:12-16`
```tsx
useEffect(() => {
  if (!ativo) { setFase(0); return; }
```

Há **dois** caminhos de limpeza e nenhum estado travado: o portão de render some
com o aviso no instante em que `status` deixa de ser `"pending"`, e o efeito
zera a fase quando `ativo` vira falso. `fase` é derivada, não latched.

**Conclusão certa: o aviso não está preso. O roteador está.**

## O que isso significa

O aviso que eu vi é a **fase 2**, e os limiares estão em `StuckGuard.tsx:17-18`:

| fase | limiar | texto |
|---|---|---|
| 1 | **10 s** | "Está demorando mais que o normal." |
| 2 | **30 s** | "Alguma coisa não foi bem ao abrir o app." |

Então, nas quatro vezes, o roteador ficou em `pending` por **mais de trinta
segundos** — enquanto a tela funcionava normalmente. Alguma promessa de
`beforeLoad` ou `loader` de algum match **nunca liquidou**, e os matches já
resolvidos continuaram renderizando por cima.

`BootStuck` é irmão do `<Outlet />` dentro do mesmo fragmento (`__root.tsx:274`
e `:277`), fixo em `bottom: 28px` — por isso ele aparece sobre um app inteiro e
utilizável.

E `pendente` é verdadeiro para **qualquer** navegação, não só o boot: uma
navegação interna que passe de 10 s rearma o mesmo aviso.

## O que NÃO é a causa

A recomendação de 24/08 — tirar as quatro idas em série de `getMyProfile` — **foi
implementada**. Hoje (`users.functions.ts:42-54`) as três leituras
(`profiles`, `user_roles`, RPC `eu_tenho_senha`) são uma onda só em
`Promise.all`, e a validação do token saiu de uma ida à rede para verificação
local de JWT (`auth.getClaims`, no `requireSupabaseAuth`). Profundidade de fila
caiu de 4 para 2. No cliente, `sessaoQuery.ts:30` também roda
`auth.getUser()` e `getMyProfile()` em paralelo.

Ou seja: a lentidão medida em 24/08 foi consertada. **Trinta segundos não é
lentidão — é algo que não termina.**

## O que continua verdadeiro e agrava

`__root.tsx:296-305` exclui a identidade da persistência:

```tsx
// Identidade NÃO vai para o IndexedDB: é fresca demais (30 s) para
// persistir e sensível demais para repousar no disco.
dehydrateOptions: {
  shouldDehydrateQuery: (q) => {
    const k0 = q.queryKey[0];
    return k0 !== "sessao" && k0 !== "myProfile" && k0 !== "my-profile";
  },
},
```

A decisão é certa — cache de identidade é cache de permissão. Mas a consequência
é que **toda abertura fria paga a busca inteira**, e o `staleTime` de 30 s só
deduplica dentro da mesma sessão.

## O candidato, marcado como não verificado

O roteador tem `defaultPreload: "intent"` com `defaultPreloadDelay: 30` (medido
em 24/08). Passar o mouse por um link por 30 ms dispara um `beforeLoad`. Se um
desses **pré-carregamentos** ficar pendurado, o `status` do roteador pode
continuar `"pending"` enquanto a rota atual renderiza normalmente — que é
exatamente o quadro observado.

**Isto é hipótese.** Não confirmei que pré-carregamento conta para
`useRouterState(s => s.status)`.

## O teste que decide, para a próxima vez que aparecer

Com o aviso na tela, no console:

```js
window.__TSR_ROUTER__?.state?.status
window.__TSR_ROUTER__?.state?.pendingMatches?.map(m => m.routeId)
```

Se houver `pendingMatches`, o `routeId` que aparecer é o culpado. Se a lista
estiver vazia e o `status` ainda for `"pending"`, o problema é o próprio
`status` não voltando — outra coisa.

## Ligação com o Care

É a mesma família do que derrubou o Care em 27/08, mas **não é o mesmo defeito**:
lá o `beforeLoad` de `care.equipamentos.tsx:444` **lança** sem `try/catch` e
pinta a tela preta; aqui o `beforeLoad` **não termina** e deixa o roteador
pendurado. Um é exceção sem rede de segurança, o outro é promessa que não
liquida. Os dois moram no mesmo lugar — identidade dentro de `beforeLoad` — e as
duas correções cabem na mesma fatia.

