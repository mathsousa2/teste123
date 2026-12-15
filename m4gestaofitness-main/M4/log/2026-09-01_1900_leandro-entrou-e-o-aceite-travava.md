---
data: 2026-09-01T19:00:00Z
titulo: O Leandro entrou no M4 Legal — a primeira pessoa que não é o dono — e o aceite travava na porta
estado: NO AR, 40de0951
---

⭐ **A medição que fecha a madrugada.** Tudo o que foi construído desde o prompt 50 estava conferido
por **leitura** de código e de banco. Às 15h44 de 01/09 uma pessoa que não é o Gustavo entrou no
M4 Legal pela primeira vez.

#### O que foi medido no banco, logo depois
```
legal_invites     leandro… · diretor · {ari,rdp,tai} · ACEITO · 2026-09-01 18:41:31

legal_user_roles  leandro… · diretor · ari   18:41:31.107364
                  leandro… · diretor · rdp   18:41:31.107364
                  leandro… · diretor · tai   18:41:31.107364
                  gustavo… · admin   · NULL  31/08 21:45
```
**Três linhas, uma por unidade, no mesmo microssegundo** — o `unnest(unit_ids)` do
`legal_convite_aceitar()` (prompt 51) fazendo exatamente o que devia. O módulo passou de **um** para
**quatro** crachás.

#### A cadeia inteira, vista nas telas do celular dele
- **O e-mail:** *"Gustavo M. convidou você para o M4 Legal como **Diretor — Aricanduva, Rio das
  Pedras, Taipas**"* — o formato de lista do prompt 52. Com o `scopeWording` antigo teria saído
  *"da unidade Aricanduva, Rio das Pedras, Taipas"*.
- ⭐ **O link é nosso:** `m4gestaofitness.com.br/legal/convite?c=magiclink.f2609e…`, não a URL do
  Supabase — e por isso **sobreviveu ao Gmail** em vez de ser consumido na pré-visualização. É a
  regra número 1 do topo do `acesso.functions.ts`, exercida por gente pela primeira vez.
- **A tela de aceite** com as fichas `Diretor · Aricanduva · Rio das Pedras · Taipas` e
  *"Você já tem uma conta no M4 — nada de senha nova"*.
- **O consolidado no celular dele:** `2 · 3 · 13`, `em 1 de 3 unidades`, `de 23 campos e degraus`,
  as três unidades, a etiqueta cinza. **A RLS por unidade funciona para quem não é o dono.**

⚠️ Ele é `socio_investidor` no papel global — a conta que, antes do prompt 50, teria caído no portal
do investidor do M4 Finance. **O guarda removido no 50 está medido agora, não deduzido.**

---

#### 🔴 O defeito: o aceite travava na ida para dentro

> **"ele travou nessa tela e eu tive que clicar na url e dar «enter» de novo para atualizar
> direcionar ele para essa tela"** — Gustavo

**O crachá nasceu certo e a tela de destino abre certo.** O que quebrou foi só a transição.

**A causa, em uma linha.** `legal.convite.tsx` era **a única porta do módulo com navegação de
aplicação**:

| onde | como entrava |
|---|---|
| `legal.login.tsx` | `window.location.assign(MOD.home ?? …)` |
| `ResetPasswordForm` | `window.location.assign(MODULES[k].home ?? "/")` |
| índice do 49b | `throw redirect({ href: … })` |
| **`legal.convite.tsx`** | **`navigate({ to: "/legal/contratos" })`** ← o único |

`/legal/convite` é `ssr: false` e mora **fora** do `_authenticated`. A sessão nasce naquele mesmo
clique, dentro do `verifyOtp`. O `navigate()` mantém a aplicação viva e entrega o roteamento a um
`beforeLoad` que pergunta a sessão ao cache `["sessao"]` — cache montado quando **ainda não havia
sessão nenhuma** — e a um crachá que acabou de existir.

> ⭐ **A prova é o conserto que o Gustavo fez à mão:** clicar na URL e dar Enter **é** a navegação de
> documento. Ele executou manualmente o que o arquivo deveria ter feito sozinho.

**Corrigido no commit `40de0951`, um arquivo:**
```tsx
onEnter={async () => {
  window.location.assign(MODULES.legal.home ?? "/legal/contratos");
}}
```
O `toast.success("Bem-vindo ao M4 Legal!")` **saiu**: numa navegação de documento a página morre no
mesmo instante, e um aviso desenhado para não ser lido é feedback mentiroso. `useNavigate` e `toast`
saíram dos imports. Build ✓, **803 testes** em 74 arquivos ✓.

⚠️ **Nem eu nem o agente reproduzimos.** O convite é consumido no clique, e nenhum dos dois fabrica
convite para endereço nenhum. O diagnóstico se apoia em quatro coisas: o relato dele, o código, o
recarregamento resolver, e o padrão das três telas irmãs. **É leitura bem sustentada, não medição.**

---

#### ⚠️ O mesmo padrão está no Finance e no Care — e ninguém reclamou

Pedi ao agente que **olhasse e não consertasse**. O que ele achou:

```
Finance:  toast.success("Bem-vindo ao M4 Finance!");  navigate({ to: "/finance/lancamentos" });
Care:     toast.success("Bem-vindo ao M4 Care!");     navigate({ to: "/care" });
```

Os dois têm o padrão que travou, e o do Care nem tem arquivo próprio — mora no `auth.tsx`, já
marcado como `PROVISÓRIO`.

> ⭐ **E isto baixa a confiança no diagnóstico, o que é bom registrar:** o Care tem **12 convites
> aceitos** e nenhuma reclamação de travamento. Se o `navigate()` travasse sempre, teria aparecido.
> **Logo o defeito depende de tempo** — de o cache da sessão estar montado ou não no instante do
> clique. O Leandro pegou a face ruim; doze pessoas pegaram a boa.

⚠️ **Segunda dívida, separada:** os dois **cravam o destino à mão** (`/finance/lancamentos`,
`/care`) em vez de ler `MODULES[k].home`, que é a regra que o Legal já obedece.

#### ⏳ Fica aberto
- **A decisão do L58:** levar a mesma correção ao Finance e ao Care. Mesma linha, duas vezes, na
  tela que todo usuário novo atravessa exatamente uma vez. ⚠️ São módulos com gente usando.
- **Testar o L57 de verdade** — só com um convite novo. Mandar outro para o mesmo endereço do
  Leandro é inofensivo: `legal_convite_aceitar` insere com `on conflict do nothing` e ele já tem as
  três linhas.
- **A barra do topo** (`M4 Legal │ Todas as unidades` + troca de unidade no menu), que segue fora de
  todo prompt por morar no `AppShell` compartilhado.
- As **13 reconferências**; a **porta de entrada da franquia**; o resíduo da faixa nos níveis 2 e 3
  durante o carregamento.
