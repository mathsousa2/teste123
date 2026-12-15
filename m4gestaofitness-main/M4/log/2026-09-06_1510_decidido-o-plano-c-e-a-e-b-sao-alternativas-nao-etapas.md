---
data: 2026-09-06T15:10:00Z
titulo: Decidido o C — e a correção de que A e B são alternativas, não etapas
estado: DECIDIDO pelo Gustavo · corte do banco adiado · Plano A retomado como estava escrito
---

- ⭐ **Decisão do Gustavo:** seguir o **C** — fazer o Plano A como escrito (Claude Code escreve,
  GitHub sincroniza, Lovable publica) e **adiar o corte do banco**. Palavras dele: *«o plano C é o
  mais seguro para darmos esse primeiro passo e caso eu fique satisfeito nós podemos resolver o
  restante depois»*.
- **O raciocínio dele está certo, e por um motivo que vale registrar:** o C não é espera passiva —
  **é o que produz a informação que decide o resto.** Depois de algumas semanas construindo fora do
  Lovable, ele saberá se ainda quer a Lovable publicando. Essa é exatamente a pergunta que separa
  A de B.

#### 🔴 A correção: A e B são alternativas, não etapas

- Ele descreveu a sequência como *«tirar o cloud / vincular SP e depois a hospedagem do Lovable»* —
  A **e depois** B.
- ⚠️ **Fazer A e depois B é gastar o passo irreversível para comprar uma coisa que o B joga fora.**
  O A existe para fazer a hospedagem da Lovable conversar com São Paulo; o B tira a hospedagem da
  Lovable. O vínculo comprado no A deixa de ter função no B.
- ⭐ **E o inverso é melhor do que parece: se o B acontecer, o A vira desnecessário.** Com a
  hospedagem fora, o app aponta para São Paulo direto, e o Lovable Cloud pode ser pausado e depois
  removido **sem risco nenhum**, porque nada mais depende dele. **O passo irreversível deixa de ser
  irreversível quando nada o usa.**
- **A sequência correta:** `C` → (decisão informada) → **A ou B**, nunca os dois.

#### O que o C significa a partir de agora

| ⏳ | passo | por quê |
|---|---|---|
| 1 | **Reverter `.env` e `supabase/config.toml`** para `umwcyhvhtukgknhrvvee` | 🔴 enquanto estiverem em São Paulo, um Publish de qualquer frente parte o app em dois bancos |
| 2 | **Reconciliar o `main`** (2 à frente / 27 atrás) | Etapa 0 do Plano A — conflito provável no `CLAUDE.md`, na linha do 873 |
| 3 | Registrar as **107 migrations** como aplicadas e conectar Supabase ↔ GitHub | idem |
| 4 | **Commitar a skill `design-m4`** (106 linhas, escrita em 05/09, ainda não commitada) | Etapa 2 do Plano A |
| 5 | Ferramentas na ordem: shadcn MCP → Chrome DevTools → Supabase agent skills → **Frontend Design por último** | Etapa 3 do Plano A |

#### Pendências que o C não resolve e que continuam contando

- ⏳ **Apagar o projeto de ensaio `nygydokpmwsiznoelbac`** — US$ 10/mês, e guarda cópia de
  financeiro, contratos e 12 hashes de senha. Não depende de nenhuma das três opções.
- ⚠️ **O teto de gasto do Lovable Cloud continua desligado desde 05/09.** No C o Cloud segue em
  uso, então **religar derruba o limite de upload para 50 MB** e contrato novo acima disso passa a
  ser recusado — foi assim que o contrato de 86 MB falhou com HTTP 413. Decisão em aberto.
- ⏳ **A cópia de São Paulo envelhece a partir de hoje.** Não se perde nada: o export se refaz em
  ~2 minutos, o restore e os 20 eixos de aceite estão medidos e escritos. Refazer custa ~15 minutos
  quando a hora chegar.
- ⏳ **Acrescentar ao §7 do `CLAUDE.md`** os eixos novos de hoje: linhas por tabela
  (`457d3660a04613dd34d392d1ef1003db`), sequências (`15e0ed8a1cefc1211a1ea65664926d2e`), gatilhos de
  `public` (33 · `48b09f4e0381a29d34a9cadd980f9b7d`), o gatilho de `auth.users` (tem de dar 1) e o
  livro-caixa do `drizzle` (31 · `d2513e8730d7b53ded2df590d072ce4e`).

#### O que o dia produziu, mesmo sem o corte

- ⭐ **São Paulo está provado, e a prova é reutilizável.** 20 eixos idênticos à origem, incluindo
  três que o runbook não tinha e que passam a ser método: linhas tabela a tabela, sequências e
  gatilhos.
- ⭐ **Dois defeitos silenciosos foram achados e corrigidos** — o schema `drizzle` que o
  `--schema=public` não leva, e o gatilho `on_auth_user_created`, previsto por escrito em 05/09 e
  confirmado hoje.
- ⭐ **E a descoberta que muda o projeto:** enquanto a Lovable publicar, ela vincula o backend. Isso
  não era sabido em 05/09, e é o que atou as duas decisões.

