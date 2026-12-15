---
data: 2026-09-05 15:55 UTC
titulo: A skill de design do M4 — extraída do código, não inventada
estado: ESCRITA e ativa em `.claude/skills/design-m4/SKILL.md` (arquivo novo, não rastreado)
area: metodo
tipo: referencia
---

Primeira peça do Plano A, feita antes do corte porque **não toca banco, produção nem deploy** — é
ler o que já existe e escrever o que ele já faz.

⭐ **O arquivo vivo é `~/Downloads/m4-repo/.claude/skills/design-m4/SKILL.md`.** O Claude Code o
carrega sozinho quando a tarefa é de tela. É **arquivo novo não rastreado** — não entra em commit,
não mexe no histórico, e por isso **não piora a divergência** dos 27 commits. Pode ser commitado
depois da reconciliação. Esta cópia existe para o dia em que o clone sumir.

# O que a medição encontrou

O sistema de design **já existia**, e é maduro. Nada foi inventado:

| onde | o que saiu |
|---|---|
| `src/styles.css` (206 linhas) | marca Gaviões com Pantone; 4 cinzas «iron»; tokens semânticos; raio 11px; utilitários de brilho; 4 famílias de animação |
| `src/lib/modules/registry.ts` (468 linhas) | **a ficha única de cada módulo** — nome, cor, ícone, rota, chão, tema de e-mail |
| `src/components/ui/` | **46 componentes shadcn** instalados |
| 71 rotas | o padrão de rótulo de métrica, o uso de mono com tabular-nums em 62 arquivos |

⭐⭐ **A regra mais importante já estava escrita no próprio código**, no topo do `registry.ts`:
*«Ao criar um módulo novo, adicione a ficha AQUI e faça os pontos consumirem daqui — não duplique
nome/cor/ícone/rota em telas.»* A skill não a inventou; deu a ela um lugar onde o agente lê antes
de desenhar.

# As três armadilhas que a skill trava

1. 🔴 **`--destructive` não é o vermelho da marca.** É `#f26d4f`, e o comentário no CSS diz por
   quê: *«alerta — distinto do vermelho de marca»*. É o erro mais provável de um agente que só
   olha a paleta.
2. 🔴 **O chão vem do módulo em tempo de execução** — `--chao` é escrito pelo `FaviconSwitcher` a
   partir de `mod.brand.pageBg`. Fixar `background` numa tela apaga a identidade.
3. 🔴 **Toda animação tem contraparte em `prefers-reduced-motion`** — as quatro famílias existentes
   têm. Animação nova sem o bloco é defeito, não acabamento.

⚠️ **E uma dívida que a skill nomeia para não ser copiada:** existem 100+ usos de classe de cor
crua do Tailwind (`text-amber-500` e afins) para identidade de módulo. Está no código, mas
**contraria o registro central**. A skill manda ler do registro e trata o resto como herança.

# A identidade por módulo, medida

| módulo | `color` | chão (`pageBg`) |
|---|---|---|
| M4 Finance | `#B51F14` | `#0f0d0d` |
| M4 Care | `#f5a623` | `#14120f` |
| M4 Legal | `#468ADD` | `#0f1218` |
| M4 Human | `#a78bfa` | — |
| M4 Supply | `#94a3b8` | — |

# Como saber se ela funciona

Não se sabe até usar. O teste é a Etapa 4 do plano: **um pedido pequeno de tela, no modo Manual**,
e olhar o diff. Os critérios já estão escritos no fim da própria skill — token em vez de cor
literal, mono com tabular-nums, `prefers-reduced-motion`, e a suíte passando.

# Pendências

- ⏳ Commitar a skill **depois** de reconciliar o repositório.
- ⏳ Etapa 3: shadcn MCP, Chrome DevTools, Supabase agent skills.
- ⏳ Etapa 4: o primeiro pedido de tela de verdade.

