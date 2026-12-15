---
data: 2026-09-06 23:49 UTC
titulo: O hub principal ganhou desenho fechado — e duas justificativas do relatório não se sustentam na medição
estado: DESENHADO E MEDIDO, nada implementado, nada commitado
---

## A decisão de fundo

> «no hub principal do M4, em Minha conta eu caio bem no Finance, onde na verdade eu deveria ter
> Minha conta» — Gustavo

⭐ **A medição foi maior que a queixa: a área administrativa do M4 inteira mora dentro do Finance.**

- `moduleForPath("/conta")` devolve `null` — **a rota já é neutra**;
- o vermelho vem de `--primary` = `--brand-red` `#b51f14`, que é a cor da **marca** — e o registro dá
  ao M4 Finance **o mesmo** `#B51F14`. Marca e módulo são indistinguíveis, então **toda tela neutra
  se lê como Finance**;
- e a `/conta` importa de verdade do Finance: `updateMyProfile` de `lib/finance/users.functions` e
  `PreferenciaEmailCard` de `components/finance/`.

🔴 **A mudança é tirar telas de dentro de um módulo, não criá-las.**

## ⚠️ Correção 1 — são SEIS telas `admin_app`, não quatro

O relatório citou `usuarios`, `unidades`, `backup` e `integracao-evo`. Conferido no
`registry.ts` (linhas 205–210), estão marcadas `nivel: "admin_app"` **seis**:

`/finance/usuarios` · `/finance/unidades` · **`/finance/congelamento`** · `/finance/backup` ·
`/finance/integracao-evo` · **`/finance/integracao-banco`**

⭐ **O escopo de «tirar de dentro do módulo» é maior do que o desenho supõe.** O `congelamento`
não foi mencionado em lugar nenhum da sessão.

## 🔴 Correção 2 — a justificativa do «Sr./Sra.» está errada, e a consequência não foi traçada

O relatório diz: *«sai o «Sr./Sra.» → essa informação é apenas no Finance. Medido: `gender` só
existe em `lib/finance/users.functions.ts`»*.

**Falso.** `gender` aparece em **seis arquivos reais** (fora dos tipos gerados e do andaime):
`lib/finance/users.functions.ts` · `finance/usuarios.tsx` · `conta.tsx` · `onboarding.tsx` ·
**`AppShell.tsx`** · **`WelcomeSplash.tsx`**.

- `AppShell.tsx:198` — `const honorific = profile?.gender === "feminino" ? "Sra." : … "Sr." : null`
- `WelcomeSplash.tsx:106` — a mesma coisa, na splash de boas-vindas

⚠️ **A consequência:** tirar o campo da `/conta` **não tira o dado do app** — a saudação do
cabeçalho e a splash continuam dizendo «Sr. Gustavo». O que sai é o **único lugar fora do Finance
onde a pessoa poderia corrigir o próprio tratamento**. Ou o campo continua editável na área M4, ou
a saudação some junto. ⭐ **A decisão do Gustavo pode continuar a mesma; o argumento não.**

## A navegação do rail

> «onde eu quero que fiquem as configurações» · «meu perfil» · «deixe o ícone de configurações em
> cima de meu perfil»

Hoje, no `hub.tsx`, **a engrenagem e o avatar apontam os dois para `/conta`** — e a engrenagem tem
`aria-label="Configurações"` (linha 150, conferido). **Promete configuração e entrega perfil.**

```
M4 (logo) · Hub · Módulos
———————— rodapé
⚙  Configurações → Usuários e acessos · Unidades · Integrações · Backup
👤 Meu perfil    → Minha conta
   Sair
```

⭐ **Configuração é da instalação; perfil é da pessoa.** Vizinhos no rodapé, fora da navegação do topo.

## As duas telas

### 1 · Meu perfil

Fiel à `/conta` de hoje — `max-w-[900px]`, seções `rounded-2xl border bg-card p-5 sm:p-6`. O que muda:

- **ganha «Meus módulos»** — onde a pessoa entra e com que papel; a pergunta que só a área M4 responde;
- **o acento deixa de ser o vermelho** (2,76:1 como texto, reprova) e passa a off-white (16,65:1);
- **sai o «Entra por»** — o dado não existe para outra pessoa: vem de
  `supabase.auth.getUser().identities`, que é de quem está logado;
- **nenhuma menção a conta Google** — as três telas de login usam `signInWithPassword` e dizem
  «o acesso é somente por convite». **Não existe login por Google no M4.**

### 2 · Configurações → Usuários e acessos

Uma linha por pessoa, uma coluna por módulo. Os papéis vivem em **três tabelas** (`user_roles`,
`care_user_roles`, `legal_user_roles`) e **duas telas** (`/finance/usuarios`, `/legal/usuarios`) —
**nenhuma responde a pergunta inteira**.

- ⭐ **Care e Legal guardam papel por unidade** (`unit_id`); o Finance vale para a rede. Só dois
  módulos mostram unidade.
- **16 papéis** somando os três enums, e a maioria só existe dentro de um módulo — por isso o
  filtro de papel é **contextual ao módulo**.
- 🔴 **Nenhuma das 82 tabelas guarda «último acesso» por pessoa.** A coluna era invenção e saiu.
- **A fila de pendências agrupa por quem está travando:** esperando você · esperando a pessoa ·
  **não chegou a lugar nenhum**. ⭐ O terceiro grupo é o achado: *um convite quebrado se disfarça
  de convite pendente*.
- **Nome de tabela saiu da interface** (§3.1) — no lugar, «convidada por Carlos Tanaka», «pediu
  pela tela de solicitar acesso».
- Botão da lista virou **contornado**: `variant="default"` aparece **1 vez** em todo o M4, contra
  **115** `outline`.

## As três opções de layout, e a recomendação

| | ganha | perde |
|---|---|---|
| **A · Documento** | é o padrão que já existe | tudo é rolagem; sai da tela para ver alguém |
| **B · Painel** | filtros sempre no lugar; cabeçalho de **57 px** contra **251** do A | duas áreas de rolagem; colunas quebram a ordem de leitura |
| **C · Mestre-detalhe** | acaba a ida e volta | a matriz some; **894 px** contra 1150, com 3 selos quebrando em duas linhas |

**Recomendado: Meu perfil → A · Documento. Configurações → C · Mestre-detalhe.**

⚠️ **Isso viola «uma escolha só para todas as telas»** — e a exceção está escrita na própria skill:
*«se as telas precisarem mesmo de decisões diferentes, não são a mesma mudança — separe em duas
rodadas e diga por quê»*. Se for escolha única, é **B**.

## ⚠️ Erros do assistente, registrados por ele mesmo

- **Inventou dois dados na mesma tela** — «último acesso» e «Entra por: Conta Google». ⭐ O segundo
  é pior: **foi escrito enquanto ele corrigia outro defeito de honestidade.**
- **Pôs nome de tabela na interface** — anotação de mockup que virou conteúdo de tela.
- **Entregou o primeiro mockup em HTML**, o que a skill chama de desenho, não mockup.
- **Quase acusou um componente de quebrado** por medição ruim (o `.click()` programático não chega
  ao React).
- 🔴 **Reportou um contraste de «8.881.231:1»** antes de perceber que o parser lia
  `color(srgb 0.23 …)` como 0–255. ⭐ **A lição que sai:** número absurdo tem de parar a medição —
  faixa de sanidade em toda métrica, porque 8 milhões para 1 não existe.

## Pendências

- ⏳ **O acento da área M4** — off-white exige trocar `--primary-foreground` junto; sem isso o
  «Salvar» some (1,00:1).
- ⏳ **O vermelho como texto** — 2,76:1 em **195** lugares (`text-primary`). Como fundo passa
  (6,04:1), e é por isso que durou.
- ⏳ **Os verdes sem token** — `#16211c` e `#141b17` literais em `hub.tsx`.
- ⏳ **Integrações**: o EVO traz aluno e catraca (é da rede); o Banco/Santander é conciliação (é do
  Finance). Separar.
- ⏳ **`congelamento`** — sexta tela `admin_app`, ainda sem decisão.
- ⏳ **Apagar as três rotas-andaime** depois da decisão.
- ⏳ **O gênero**: decidir se o campo continua editável na área M4 ou se a saudação sai junto.

