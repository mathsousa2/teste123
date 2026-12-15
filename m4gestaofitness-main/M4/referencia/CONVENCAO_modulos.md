---
tipo: referencia
area: metodo
---

# Convenção — o que todo módulo M4 tem que ter

> Decidido por Gustavo em 2026-08-11.
> Módulos hoje: **M4 Care** (manutenção), **M4 Finance** (financeiro). Previstos: **Human** (RH), **Legal** (jurídico), **Supply** (compras).

## A regra

Todo módulo M4 é um produto inteiro, não uma aba de um produto. Isso significa que cada módulo tem:

1. **`/login` próprio** — com a identidade do módulo, não uma porta genérica.
2. **Tela de usuários própria** — que gerencia o acesso àquele módulo e **só** àquele módulo.
3. **Cadastro somente por convite** — não existe auto-cadastro em nenhum módulo.
4. **Logo própria** — marca, cor e ícone do módulo.
5. **App instalável próprio** — celular **e computador**, com nome e ícone do módulo, abrindo na rota do módulo.
6. **E-mail próprio** — remetente, modelo e registro de envio do módulo.
7. **Automações de mensagem próprias**, quando o módulo precisar.

## A regra de implementação que sustenta tudo

**Se uma coisa muda por módulo, ela é um campo em `src/lib/modules/registry.ts` — nunca um `if (care)` dentro de um componente.**

Essa é a regra que evita o problema que apareceu quatro vezes só no dia 11/08: tela copiada em vez de compartilhada, e as cópias divergindo sem ninguém perceber (rótulos de estratégia de amortização escritos à mão em dois lugares; `theme-color` do Finance definido com dois valores diferentes em dois arquivos; banner de instalar existindo só no Care; manifesto decidido por um ternário binário "Care ou o resto").

Componente compartilhado + ficha do módulo no registry. Sempre.

## Onde estamos hoje (11/08/2026)

| Item | Care | Finance |
|---|---|---|
| `/login` próprio | sim | sim |
| Tela de usuários | sim | sim |
| Convite | sim | sim |
| Logo própria | sim | sim |
| App no celular | sim | sim (desde 11/08) |
| App no computador | **não** | **não** |
| Splash no iPhone | sim | **não** |
| Remetente de e-mail próprio | sim | sim (`finance@`) |
| Chave de e-mail própria | sim | **não** (usa a do Care) |
| Registro de entrega de e-mail | **não** | sim (desde 11/08) |

## As três coisas que ainda contrariam a convenção

### 1. Conta é global; acesso deveria ser por módulo

`user_roles` (Finance) e `care_user_roles` (Care) já são separados — isso está certo. Mas **`profiles.status`** (`approved` / `suspended`) e **`profiles.archived_at`** são globais: suspender alguém pelo Finance tira o acesso dela ao Care também. A tela do Finance hoje avisa sobre isso, o que é honesto, mas é remendo — o certo é a suspensão ser por módulo.

**A decisão é: uma conta por pessoa, acesso por módulo.** Uma pessoa, um login, uma senha. O que é por módulo é o *acesso*, não a identidade. Criar contas separadas por módulo seria pior: a mesma pessoa com duas senhas.

Implicação: "suspender" precisa virar duas coisas diferentes — *tirar o acesso a este módulo* (por módulo, comum) e *desativar a conta da pessoa* (global, raro, com aviso explícito).

Já aconteceu na prática: em 11/08 um convite concedeu papel de administrador a uma pessoa cujo perfil tinha `archived_at` antigo, e ela ficou com acesso a tudo **sem aparecer na lista de usuários**. Corrigido, mas nasceu exatamente dessa mistura.

### 2. E-mail próprio ainda não é próprio

O remetente do Finance já é `finance@m4gestaofitness.com.br`, mas:
- a **chave do Resend é a do Care** — falta uma chave `m4-finance-app` separada;
- o "esqueci a senha" do Finance chama `sendCarePasswordReset`, uma função do Care;
- o registro de envio é separado (`finance_emails` × `care_invites`), com formatos diferentes.

Ter remetente próprio sem chave própria significa que um problema de reputação ou um bloqueio em um módulo derruba o outro.

### 3. "App baixável" hoje é só celular

O convite de instalação (`src/components/app/InstallBanner.tsx`) só aparece em dispositivo móvel — `isMobileDevice()` retorna falso no computador e o banner nunca é exibido. O manifesto instala no Chrome/Edge de desktop sem problema; o que falta é o convite aparecer lá, e os campos que o instalador de desktop usa para mostrar uma tela decente (`description`, `screenshots`).

Falta também o splash do iPhone no Finance: o Care injeta `apple-touch-startup-image` em dez tamanhos via `src/server.ts`; o Finance não tem.

## Checklist para o próximo módulo

Antes de dizer que um módulo existe:

- [ ] Rota `/<modulo>` e `/<modulo>/login`
- [ ] Ficha completa em `registry.ts`: nome, cor, ícone SVG, apple icon, manifesto, `themeColor`, `appleTitle`, tabela de papéis
- [ ] `public/manifest-<modulo>.webmanifest` com `start_url` e `scope` no módulo
- [ ] Ícones 192, 512, maskable 512 e apple 180 gerados por script (`scripts/build-<modulo>-icons.mjs`)
- [ ] Tela de usuários que mexe **só** nos papéis daquele módulo
- [ ] Convite por e-mail + link de acesso copiável (para quando o e-mail não chegar)
- [ ] Remetente, chave e registro de e-mail próprios, com webhook de entrega
- [ ] Todo fluxo de autenticação (login, convite, recuperação de senha) **dentro do `scope`** do manifesto — link que sai do escopo joga a pessoa para o navegador no meio do login
- [ ] Nada de `if (modulo)` em componente: campo no registry

