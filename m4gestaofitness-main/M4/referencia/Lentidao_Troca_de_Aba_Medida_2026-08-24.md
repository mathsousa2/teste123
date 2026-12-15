---
tipo: referencia
area: finance
---

# Por que trocar de aba no Finance demora — medido

**24/08/2026.** Medido em produção (`m4gestaofitness.com.br`), com o Performance
API do navegador, em quatro navegações. Não é estimativa.

## O veredito em uma linha

**Quase todo o tempo de espera não é buscar os dados da tela — é verificar quem
você é.** A checagem de sessão e o perfil do usuário rodam de **duas a quatro
vezes por navegação**, uma esperando a outra, e sozinhas custam 2,1 a 4,2
segundos.

## Os números

| Navegação | Total | Só sessão + perfil | Dados da tela | JS |
|---|---|---|---|---|
| Dashboard (1ª vez) | 2,98 s | 2,29 s (77%) | 1,07 s | 0,61 s |
| Dashboard (2ª vez) | 2,27 s | **2,19 s (96%)** | **0** | **0** |
| Resumo | 2,46 s | 2,06 s (84%) | 1,01 s | 0,28 s |
| Conciliação | 4,50 s | **4,23 s (94%)** | 1,03 s | 0,31 s |

A linha que mais explica tudo é a segunda: voltar ao Dashboard já visitado, com
JS em cache e dados em cache, **ainda custa 2,27 segundos** — e nesses 2,27 s o
navegador não baixou um byte de código nem buscou um número da tela. Foi tudo
sessão e perfil.

Conciliação, detalhada, tempo relativo ao clique:

```
   0 →  355   auth/v1/user            (355 ms)
 358 → 1347   getMyProfile            (989 ms)
1351 → 1670   auth/v1/user            (319 ms)   <- de novo
1351 → 2185   getMyProfile            (834 ms)   <- de novo
1671 → 2997   getMyProfile           (1326 ms)   <- terceira
2188 → 2495   JS da rota              (307 ms)
3001 → 4078   getMyProfile           (1078 ms)   <- quarta
3475 → 4504   os dados da conciliação (~1000 ms)
```

**Os dados que você quer ver só começam a ser buscados a 3,5 segundos da
navegação.** Antes disso é só cerimônia.

## A causa, no código

`src/routes/_authenticated/route.tsx`, `beforeLoad`:

```ts
const { data, error } = await supabase.auth.getUser();   // 1 ida à rede
...
const profile = await getMyProfile();                    // + 3 idas, em série
```

Três coisas somadas:

1. **`beforeLoad` roda em toda navegação e não guarda nada.** Não passa pelo
   React Query — são dois `await` crus. Cada troca de aba paga de novo.
2. **Roda mais de uma vez por navegação.** O router está com
   `defaultPreload: "intent"` e `defaultPreloadDelay: 30`, então passar o mouse
   por cima de um link por 30 ms já dispara um `beforeLoad`; o clique dispara
   outro. Medido: 2× no Dashboard e no Resumo, **4× na Conciliação**.
3. **`getMyProfile` faz quatro idas ao servidor por chamada**, todas em série:
   validar o token, `profiles`, `user_roles` e a RPC `eu_tenho_senha`. Daí os
   650–1.300 ms de uma função que **não recebe nenhum parâmetro** — o resultado
   é sempre o mesmo dentro da mesma navegação.

## O que eu tinha chutado e estava errado

Antes de medir eu disse três coisas. Duas estavam erradas e uma era menor do que
eu pintei:

| O que eu disse | O que a medição mostrou |
|---|---|
| "As consultas refazem do zero a cada aba" | **Errado.** `staleTime` é de 5 minutos e funciona — na 2ª visita ao Dashboard nenhuma consulta de dados repetiu. |
| "Cada aba baixa seu pedaço de JS" | **Verdade, mas pequeno e uma vez só.** 300–610 ms na primeira visita, zero depois. |
| "`ssr: false` faz o app nascer do zero" | **Verdade, mas só na primeira carga da sessão** (~4,4 s). Não explica a troca de aba. |

A causa real — sessão e perfil sem cache, repetidos — eu não tinha citado.
Registrado aqui porque é o mesmo padrão de erro de antes: afirmar antes de medir.

## O conserto

Não é reescrever nada. É guardar duas respostas:

- Passar `supabase.auth.getUser()` e `getMyProfile()` por
  `queryClient.ensureQueryData` com `staleTime` (o router já recebe o
  `queryClient` no `context`). O `beforeLoad` continua rodando quantas vezes o
  router quiser — só que passa a custar 0 ms depois da primeira.
- Dentro de `getMyProfile`, trocar os três `await` sequenciais por um
  `Promise.all`. Corta a própria função de ~900 ms para ~350 ms.

Ganho esperado, pelos números medidos: a troca de aba cai de 2,3–4,5 s para algo
próximo do tempo dos dados da tela — cerca de **1 segundo**, e **quase zero**
quando a tela já foi visitada.

## Cuidado ao construir

Cache de sessão é cache de permissão. O `staleTime` precisa ser curto o
suficiente para que revogar acesso a alguém tenha efeito rápido, e a invalidação
tem de acontecer no logout, na troca de senha e ao mudar papel. Um `staleTime`
de 5 minutos no perfil significa, no pior caso, 5 minutos de acesso depois de
revogado — decisão do Gustavo, não consequência técnica.

