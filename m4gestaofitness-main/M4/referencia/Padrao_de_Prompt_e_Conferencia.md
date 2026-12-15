---
tipo: referencia
area: metodo
---

# Padrão de prompt e de conferência

**28/08/2026.** Como um pedido ao Lovable é escrito e como um build é conferido, para
que mudança de carona não passe. Vale para toda conversa, deste ponto em diante.

---

## Por que isto existe — dois acidentes reais

**25/08 · `cdb619a2` "Corrigiu seletor de banco e UI".** De carona, apagou três blocos do
`AppShell.tsx`: o import da contagem, o `useQuery` e o `<span>` do badge de pendentes da
aba Conciliação. Ninguém pediu. A limpeza ficou pela metade — a server function continuou
viva e a tela de conciliação continuou invalidando a chave para ninguém. Descoberto no dia
seguinte, por acaso.

**28/08 · "Removeda aba Processos em Care".** Mexeu em `src/integrations/supabase/types.ts`
(virou `PostgrestVersion` de "14.17" para "14.5") e deixou uma linha em branco órfã.

**O que não pegou nenhum dos dois:** os testes (785 passaram no commit que matou o badge —
o badge não tinha teste), o build (apagar um `<span>` compila), e o painel de "problemas
encontrados" do Lovable (os dois alertas de 27/08 eram falsos).

**O que pega:** ler o `git diff --stat`.

---

## Por que acontece

Módulo aqui é uma **pasta**, não uma fronteira. Um repositório, um bundle, um build, um
banco. As peças compartilhadas por todos os cinco módulos:

| arquivo | quem depende |
|---|---|
| `src/components/app/AppShell.tsx` | toda a navegação do Finance |
| `src/routes/__root.tsx` | boundary de erro e hidratação de todos |
| `src/router.tsx` | todas as rotas |
| `src/lib/shared/sessaoQuery.ts` | **Care e Finance** — foi por aqui que o Care caiu em 27/08 |
| `src/lib/finance/users.functions.ts` | idem, via `getMyProfile` |
| `src/integrations/supabase/*` | todos |
| `src/lib/modules/registry.ts` | hub e roteamento |
| `src/server.ts` · `src/start.ts` | SSR e a página de erro 500 |
| `src/styles.css` | as cores de tudo |

E o agente edita **arquivo**, não módulo: abriu para fazer o que foi pedido e às vezes
"arruma" o que estava por perto.

---

## Como um prompt é montado

Seis blocos, nesta ordem. O que funcionou nos prompts 21 a 27.

**1 · Escopo único.** Os arquivos, pelo caminho completo. Se um arquivo não está na lista,
não pode ser tocado — e se o agente concluir que precisa, ele **para e diz**, não faz.

**2 · O problema, com o caso real e o número.** Não "o botão sumiu", e sim "o
`ESTACIONAMENTO` de Rio das Pedras diz *Conciliado* e está R$ 12.000 errado, porque…".
O caso concreto é o que torna o aceite executável depois.

**3 · O que fazer, numerado, com a razão de cada decisão.** A razão importa: é ela que
impede o agente de "melhorar" a decisão. Tabela de precedência quando houver mais de um
caso, lida de cima para baixo.

**4 · O que não pode mudar, nome por nome.** Funções cuja aritmética não muda, arquivos
intocados, banco intocado, regra de permissão idêntica.

**5 · Aceite executável.** Só o que o agente consegue mesmo verificar. Onde o teste for
humano — rede estrangulada, aparelho, estado que não existe no banco —, pedir **o trecho de
código** e conferir na tela depois. Abrir o aceite dizendo: *"não escreva que testou o que
não deu para testar; prefiro o item em branco com a razão."*
Sempre incluir **um teste do contrário**: o que **não** pode mudar, nomeado. No 27 foi o
ACADEMIA — se ele mudar, a regra vazou.

**6 · `git diff --stat` colado.** Sempre. Com a ressalva de que regeneração automática de
`src/integrations/supabase/types.ts` não conta e **não deve ser revertida** — critério
absoluto faz o agente tentar "consertar" desfazendo coisa certa.

### Erros de prompt já cometidos, para não repetir

- **Pedir prova impossível ensina a fingir prova.** "Recarregue com a rede estrangulada"
  não é coisa que o agente faça. Item 5 acima nasceu disso.
- **Pedir aceite em cadastro que não abre** (prompt 23). Conferir no banco, antes de
  escrever o aceite, que o caso existe.
- **Prompt grande produz diff que ninguém lê.** Foi por isso que 24 e 25 foram separados.

---

## Como um build é conferido

Nesta ordem. Publicar é o **último** passo, nunca o primeiro.

1. **O diff antes da tela.** `git diff --stat`. Arquivo fora da lista → parar e entender
   antes de olhar qualquer outra coisa.
2. **Recarregar forçado antes de julgar.** O host de preview serve o bundle antigo por
   até ~10 minutos depois do build. Já aconteceu duas vezes: o botão "não estava lá" e
   estava. Sem `Cmd+Shift+R`, o que você vê pode ser o build anterior.
3. **Abrir o módulo que _não_ era o assunto.** Vinte segundos no Care e no hub. Os dois
   acidentes seguiram esse padrão.
4. **Refazer à mão pelo menos um número que mudou.** O `Total est.` do ACADEMIA
   (R$ 2.242.000) e o do ESTACIONAMENTO (R$ 1.419.000) foram recalculados degrau por
   degrau contra o banco antes de aceitar.
5. **Conferir o que não devia mudar.** O teste do contrário do aceite.
6. **Cartão e ficha têm de dizer a mesma coisa.** Quando os dois mostram o mesmo veredito,
   abrir os dois e comparar número por número.
7. **Só então publicar** — e a publicação é decisão do Gustavo, no momento, nunca
   automática.

### O que não serve como conferência

- Os testes, sozinhos.
- O build passar.
- O painel "problemas encontrados" do Lovable — os dois de 27/08 eram falsos, e
  **"Tentar corrigir" nunca é clicado**: conserto automático de permissão em banco com
  dado financeiro não acontece sem alguém olhar.

---

## As três camadas de defesa

| camada | onde vive | o que cobre |
|---|---|---|
| **Conhecimento do projeto no Lovable** | `set_project_knowledge` | vale em **toda** mensagem, inclusive as escritas às pressas ou vindas de outra conversa |
| **Este documento** | projeto do Claude | o padrão, legível por qualquer sessão futura e pelo Gustavo |
| **Skill** | conta do Gustavo | faz a sessão seguinte já escrever e conferir assim, sem ele reexplicar |

A primeira é a única que age sem ninguém lembrar dela. **Estava vazia até 28/08.**

