---
data: 2026-09-01T19:20:00Z
titulo: O aceite do Finance e do Care recebeu a mesma correção do Legal — profilaxia por analogia, sem bug reproduzido
estado: NO AR, b5a886f2
---

Fecha o ⏳ que o registro das 19h deixou aberto: **o Gustavo decidiu levar a correção do aceite aos
outros dois módulos.** Commit `b5a886f2` «Corrigiu entrada nos M4s», dois arquivos.

#### O que mudou
```ts
// finance.convite.tsx — onEnter
window.location.assign(MODULES.finance.home ?? "/finance/lancamentos");

// auth.tsx — entrar() do CareInviteAuth
window.location.assign(MODULES.care.home ?? "/care");
```
Os dois `toast.success("Bem-vindo ao M4 …!")` saíram: numa navegação de documento a página morre no
mesmo instante, e um aviso desenhado para não ser lido é feedback mentiroso. E **os destinos passaram
a sair da ficha** — `MODULES[k].home` vale hoje exatamente o que estava cravado, então o
comportamento não muda; para de ficar para trás amanhã.

#### ⭐ A exposição do Care é MAIOR que a do Legal, e só apareceu ao ler o arquivo
No Legal havia um caminho para dentro. No Care a `entrar()` é chamada de **três**, e em dois deles a
sessão nasce na mesma função:
```ts
onEnter={entrar}                                          // já tinha sessão
onCreateAccount → signInWithPassword → await entrar()     // sessão recém-criada
onLogin         → signInWithPassword → await entrar()     // sessão recém-criada
```
**Quem cria conta pelo convite do Care passa exatamente pela sequência que travou no Legal.**

#### ⚠️ Três armadilhas de import, e por que o prompt teve de nomear cada uma
Repetir mecanicamente o que funcionou no Legal — onde `useNavigate` e `toast` viraram lixo — quebraria
a tela de login genérica. Li os dois arquivos inteiros antes de escrever:

| | correto | o agente fez |
|---|---|---|
| `auth.tsx` · `toast` | **fica** — 4 usos no `GenericAuth` + `toast.info` no `onCreateAccount` | ficou |
| `auth.tsx` · `useNavigate` no import | **fica** — `GenericAuth` usa 2× | ficou |
| `auth.tsx` · `const navigate` do `CareInviteAuth` | **sai** | saiu |
| `finance.convite.tsx` · `toast` | **sai** — só era usado no `onEnter` | saiu |
| `finance.convite.tsx` · `navigate` | **fica** — o `onReset` manda para `/finance/login` | ficou |

⚠️ E a ordem no Care foi preservada: `acceptCareInvites()` → `localStorage.removeItem` → `assign`.
Sair antes disso deixaria o convite pendente marcado no `localStorage`.

#### Medido em produção depois de publicar
- ⭐ **`/auth` redireciona para `/hub`** — o `useEffect` do `GenericAuth` chamando
  `navigate({ to: "/" })`. **Era a regressão que eu temia, e não aconteceu.**
- **`/finance/convite`** desenha a tela de aceite inteira («Olá de novo, Gustavo M.»,
  `Administrador · Todas as unidades`, o botão), sem erro.
- **`/legal/contratos`** segue certo: `2 · 3 · 13`, `em 1 de 3 unidades`, as três unidades.

#### ⚠️ O que continua sem prova, e é o ponto honesto deste registro
**Ninguém reproduziu o travamento em módulo nenhum.** O Care tem **12 convites aceitos** sem uma
reclamação — logo o defeito **depende de tempo**, de o cache da sessão estar montado ou não naquele
instante. Uma pessoa pegou a face ruim; doze pegaram a boa.

> ⭐ **Isto é profilaxia por analogia, não conserto de bug reproduzido**, e ficou escrito assim no
> prompt. O que sustenta: o padrão é idêntico ao que travou, a correção já está no ar no módulo
> irmão, e o pior caso é **uma navegação de documento a mais** numa tela que cada pessoa atravessa
> exatamente uma vez. **Nem eu nem o agente conseguimos aceitar um convite** — o token é consumido
> no clique e nenhum de nós fabrica convite para endereço nenhum.

#### ⏳ Fica aberto
- **Provar os três aceites** — só com convite novo, em cada módulo. No Legal é barato: mandar outro
  para o mesmo endereço do Leandro é inofensivo (`on conflict do nothing`, ele já tem as três linhas).
- ⚠️ **Assimetria anterior a este prompt:** `/finance/convite` **sem token**, com sessão viva,
  desenha a tela de aceite; o Legal, no mesmo caso, diz «Nada para aceitar aqui». Não é do L58.
- A **barra do topo** (`AppShell`), as **13 reconferências**, a **porta de entrada da franquia**, e o
  resíduo da faixa nos níveis 2 e 3 durante o carregamento.
- ⚠️ **A instrução do Projeto ainda manda ler `M4/Documento_Vivo.md`**, que não existe desde as 15h.
