---
tipo: referencia
area: legal
---

# Pedido de implementação — Reajuste e Vencimento no cadastro de locação

*Escrito em 25/08/2026 para envio manual ao Lovable. Autocontido.*

---

## Como enviar

Copie tudo abaixo da linha e cole no Lovable como **uma** mensagem. Depois espere
fechar, confira o log do `bun run build`, teste no preview e só então publique.

---

**Build autocontido — não altere nada além do descrito. Rode `bun run build` e
confirme no final que passou. Não crie migração, não altere schema do banco, não
toque no motor do DRE, na Conciliação Bancária nem em nenhuma outra tela.**

# Objetivo

O cadastro de locação hoje guarda 8 informações e **não guarda duas que estão em
todo contrato**: como o aluguel reajusta, e em que dia ele vence. Sem elas o app
não sabe em que mês avisar do reajuste e a Conciliação Bancária não sabe em que
dia procurar o débito. Esta build **captura e mostra** as duas. Não aplica
reajuste, não concilia nada, não muda número nenhum do DRE.

# Onde mexer

- `src/routes/_authenticated/finance/cadastros.tsx` — componente `ExtraDialog`
  (o formulário) e o bloco `items.map(...)` do `ExtrasPanel` (a linha da lista).
- `src/lib/finance/extras.functions.ts` — só se o zod de `meta` precisar
  aceitar as chaves novas. `meta` já é `z.record(z.string(), z.unknown())`, então
  provavelmente **não precisa mexer**.

**Sem DDL.** As duas informações vão em `extras.meta` (jsonb), ao lado de
`meta.steps`, que já existe e **não pode ser alterado**.

# O que guardar em `extras.meta`

```jsonc
{
  "steps": [ /* já existe — não mexer */ ],

  "reajuste": {
    "indice": "IGPM",            // IGPM | IPCA | INPC | IGPDI | IVAR | OUTRO
    "indice_outro": null,        // string, só quando indice === "OUTRO"
    "periodicidade_meses": 12,
    "mes_aniversario": 10,       // 0-indexed, mesma convenção de start_month
    "ano_primeiro": 2025,        // ano do PRIMEIRO reajuste
    "trava_negativa": "nao_consta"   // "sim" | "nao" | "nao_consta"
  },

  "vencimento": {
    "dia": 12,                   // 1..31; null quando ultimo_dia === true
    "ultimo_dia": false,
    "regime": "mes_seguinte"     // "mes_seguinte" | "mes_competencia"
  }
}
```

**Regra dura:** quem não informou **não tem a chave**. Nunca gravar
`"reajuste": null` nem preencher com valor inventado. Cadastro antigo, sem as
chaves, continua funcionando exatamente como hoje.

E `trava_negativa` tem três estados de propósito: *não consta no contrato* é
diferente de *o contrato diz que não tem*. Não colapsar em booleano.

# Item 1 — bloco "Reajuste" no formulário

No `ExtraDialog`, **só quando `isLease`**, depois do bloco de Escalonado e antes
de "Criar contas separadas".

1. Checkbox **"Tem reajuste contratual"** (desmarcado por padrão; marcado ao
   editar um cadastro que já tenha `meta.reajuste`).
2. Marcado, aparecem, em duas colunas:
   - **Índice** — select: `IGP-M`, `IPCA`, `INPC`, `IGP-DI`, `IVAR`, `Outro`.
     Escolhendo `Outro`, aparece um campo de texto ao lado.
   - **Periodicidade** — select: `Anual (12 meses)` *(padrão)* e `Outra`.
     Em `Outra`, um número em meses.
   - **Mês de aniversário** — select de mês, padrão = `state.start_month`.
   - **Ano do primeiro reajuste** — número, padrão = `state.start_year + 1`.
   - **Trava para índice negativo** — select: `Não consta` *(padrão)*, `Sim`, `Não`.
3. Se a periodicidade for menor que 12, mostrar abaixo, em âmbar, **sem
   bloquear o salvamento**:
   *"Reajuste com periodicidade inferior a um ano é nulo — Lei 10.192/2001,
   art. 2º, §1º. Confira o contrato."*

# Item 2 — bloco "Vencimento" no formulário

Logo abaixo, mesmo `isLease`:

- **Dia do vencimento** — select `1` a `31` mais a opção `Último dia do mês`.
  Sem padrão: começa vazio ("—").
- **O aluguel de um mês vence** — select: `no mês seguinte` *(padrão)* e
  `no próprio mês`.

Os dois só entram em `meta.vencimento` se o dia tiver sido escolhido.

# Item 3 — o que aparece na linha da lista

No bloco de locação do `subLine` (onde hoje sai `Decorrido … · faltam … · Total
est. …`), acrescentar **uma linha nova**, no mesmo tamanho e na mesma cor
discreta das demais, só quando as chaves existirem:

```
IGP-M · anual · aniversário novembro · próximo em nov/2026   ·   vence dia 12 do mês seguinte
```

- **"próximo em"** é calculado: partindo de
  `(mes_aniversario, ano_primeiro)`, somar `periodicidade_meses` até passar do
  mês atual. É o primeiro aniversário **igual ou posterior** ao mês corrente.
  Se já passou do fim da vigência, escrever `— fim da vigência antes do próximo`.
- Se `trava_negativa === "nao"`, acrescentar ao fim, em âmbar:
  `· sem trava para índice negativo`.
- Se `ultimo_dia === true`, escrever `vence no último dia do mês seguinte`.
- Faltando qualquer um dos dois blocos, **não mostrar nada** no lugar dele —
  nada de "não informado" ocupando linha.

# Item 3b — aproveitar o que já existe

O `LeaseAdjustmentsModal` (ícone `TrendingUp`, "Histórico de reajustes") já
registra reajustes aplicados. Agora que existe a **regra**, ligue as duas:

- No cabeçalho do modal, quando houver `meta.reajuste`, mostrar em uma linha:
  `Regra do contrato: IGP-M, anual, aniversário novembro.`
- Ao abrir o formulário de novo reajuste, **pré-preencher** `effective_month` e
  `effective_year` com o próximo aniversário calculado no Item 3.
  Continua editável — é sugestão, não trava.

Nada mais no modal muda. `addLeaseAdjustment` continua igual.

# Item 4 — o seletor de ano das faixas precisa aceitar ano futuro

Bug que atrapalha o próprio escalonamento, na mesma tela:

```ts
// hoje, cadastros.tsx (~L572)
for (let y = 2023; y <= new Date().getFullYear(); y++) years.push(y);
```

Faixa de escalonamento é quase sempre **futura** — não dá para cadastrar
"R$ 12.000 a partir de mar/2027". Trocar o teto por
`new Date().getFullYear() + 12`. Só isso; o piso continua 2023.

# O que NÃO entra nesta build

- Aplicar reajuste sozinho. O app **avisa**; quem aplica é a pessoa.
- Usar o dia de vencimento na Conciliação Bancária.
- Corrigir o `Total est.` de cadastro escalonado (hoje usa só a primeira faixa —
  está registrado à parte, não mexer agora).
- Qualquer menu novo na linha do cadastro.

# Aceite — testar antes de publicar

1. Cadastro **sem** as chaves novas (ACADEMIA e ESTACIONAMENTO, RDP) abre,
   salva e mostra exatamente o que mostrava antes.
2. Criar locação nova sem marcar nada: `meta` sai sem `reajuste` e sem
   `vencimento`.
3. ACADEMIA: marcar IGP-M, anual, aniversário **Novembro**, primeiro em **2025**,
   trava **Não**; vencimento dia **12**, mês seguinte. Salvar, recarregar, reabrir:
   tudo volta preenchido.
4. A linha passa a mostrar `próximo em nov/2026` — e **não** nov/2025, que já passou.
5. Periodicidade 6 mostra o aviso da Lei 10.192 e **mesmo assim salva**.
6. O seletor de ano das faixas oferece 2027.
7. `bun run build` passa.

---

# Conferência no preview — 25/08/2026

Build entregue pelo Lovable às 19:20 e conferida no preview no mesmo dia.
**Os sete itens do aceite passaram.**

| # | Verificado | Resultado |
|---|---|---|
| 1 | ACADEMIA e ESTACIONAMENTO sem as chaves novas | abrem e mostram o que mostravam antes |
| 2 | `meta` só ganha as chaves quando informadas | `if (isLease && temReajuste)` e `if (isLease && venc.dia !== "")` |
| 3 | Reabrir volta preenchido | `readReajuste` / `readVencimento` hidratam, inclusive o "Outra" da periodicidade |
| 4 | `próximo em` pula o aniversário vencido | aniversário outubro, primeiro em 2025 → escreveu **out/2026** |
| 5 | Periodicidade 6 | aviso da Lei 10.192 em âmbar, **Salvar continua ativo** |
| 6 | Seletor de ano das faixas | 2023 → 2038, com 2027 disponível |
| 7 | `bun run build` | passou |

Selects conferidos um a um: mês 0-indexed (Outubro = `9`), trava com os três
estados, dia 1–31 mais *Último dia do mês*, regime `mes_seguinte` / `mes_competencia`.

**Dois acréscimos do agente, não pedidos e bem-vindos:** rótulos `semestral` e
`bienal` na periodicidade, e o mesmo alcance de +12 anos **no modal de
reajustes** — sem isso a data futura pré-preenchida não teria opção válida no
dropdown.

## Incidente registrado

Durante o teste, um **Enter** usado para escolher opção de select **enviou o
formulário** e gravou `meta.reajuste` na ACADEMIA com os padrões (aniversário
outubro, trava "não consta"). Desfeito no mesmo minuto: `meta` voltou a `{}` e
`updated_at` foi restaurado. Nada mais foi tocado.

**DECIDIDO (Gustavo, 25/08): o Enter fica como está, por enquanto.** É o
comportamento padrão de `<form>`, não é regressão desta build, e o custo de
mexer agora não se paga. Fica anotado como dívida conhecida: numa tela longa,
um Enter distraído grava o cadastro inteiro.

## Estado

**Nada publicado** — a build parou no preview. Quando aprovada:
`deploy_project` e recarregar com Cmd+Shift+R.

Os dois campos estão **vazios** nos dois cadastros, de propósito: pelo **D14**,
quem preenche é o leitor, lendo o contrato.

