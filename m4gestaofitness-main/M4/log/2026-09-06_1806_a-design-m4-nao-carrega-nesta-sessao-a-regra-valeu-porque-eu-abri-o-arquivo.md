---
data: 2026-09-06 18:06 UTC
titulo: A design-m4 não carrega nesta sessão — a regra valeu porque eu abri o arquivo
estado: MEDIDO, nada mudado
---

## A pergunta do Gustavo, textual

> *«No fim do trabalho, me diga QUAIS skills carregaram nesta sessão. Quero confirmar duas coisas:
> que a frontend-design (instalada no perfil, fora do repo) está carregando, e que a design-m4
> carregou junto. Se as duas aparecerem, a precedência escrita no topo da design-m4 é o que decide
> — tipografia, cor e paleta vêm de lá.»*

**As duas confirmações deram NÃO.** Medido, não relatado.

## O que foi medido

| pergunta | comando | resultado |
|---|---|---|
| skills do perfil da claude.ai | `ListSkills` | **9**, e nenhuma é a `frontend-design` |
| a `frontend-design` existe? | `find / -type d -name frontend-design` | **`/mnt/skills/public/frontend-design`** |
| a `design-m4` existe? | `find / -maxdepth 8 -type d -name design-m4` | **nada** |

**As nove do perfil:** `m4-documento-vivo`, `m4-prompt-e-conferencia`, `import-memory`, `morning`,
`skill-creator`, `docx`, `pdf`, `pptx`, `xlsx`.

- 🔴 **A `frontend-design` NÃO está instalada no perfil.** Ela é skill **empacotada do contêiner**,
  em `/mnt/skills/public/` — junto com `docx`, `pdf`, `pptx`, `xlsx`, `file-reading`, `pdf-reading`
  e `product-self-knowledge`. Está **disponível**, e **não foi invocada** nesta sessão.
- 🔴 **A `design-m4` não existe nesta sessão, em lugar nenhum.** Ela mora em
  `.claude/skills/design-m4/` **do repositório**, e o repositório está no Mac, alcançado **como
  arquivo, pela ponte**. Esta sessão roda em contêiner na nuvem e **não carrega skill de
  repositório**.
- **O que de fato carregou:** `artifact-design` (empacotada — disparou ao publicar a «Fila do M4») e
  `m4-documento-vivo` (do perfil).

## ⭐ A consequência, que é a parte que vale

**A regra das três opções governou o trabalho de hoje porque eu ABRI O ARQUIVO e li** — `Read` em
`.claude/skills/design-m4/SKILL.md`, as 60+ linhas —, **não porque a skill carregou.**

🔴 **A precedência escrita no topo da `design-m4` não decidiu nada**, porque a `design-m4` não estava
na mesa para ter precedência sobre coisa alguma. E numa sessão em que ela não carrega e a
`frontend-design` está disponível como skill empacotada, **a precedência está invertida por
padrão** — exatamente o oposto do que o topo do arquivo pretende.

⭐ **A lição, que passa do técnico:** *regra que depende de alguém lembrar de abrir o arquivo é
regra que se perde na pressa.* É o mesmo defeito do §2 do `CLAUDE.md` numa camada acima: a regra
existe em **um** lugar (o repositório) e o agente que precisa dela roda em **outro** (o contêiner) —
duas fontes, e uma delas simplesmente não chega.

## ⚠️ Erro meu

**Passei a sessão inteira tratando a regra da `design-m4` como se ela estivesse carregada**, e
escrevi no commit `4ed82c3c` que a decisão ia para o Gustavo *«pela regra nova da skill design-m4»*
— fraseado que dá a entender que a skill estava ativa. Ela não estava. **A regra foi obedecida por
leitura, não por carregamento**, e essa diferença é justamente o que o Gustavo queria confirmar.
⚠️ **Se eu não tivesse aberto o arquivo, ninguém teria notado a falta** — o trabalho sairia igual
por fora e sem a regra por dentro.

## Pendência

- ⏳ **Decidir se a `design-m4` vira skill de CONTA** (sincronizada no perfil, como a
  `m4-documento-vivo` e a `m4-prompt-e-conferencia` já são) a partir do `SKILL.md` do repositório.
  Enquanto for só do repositório, ela vale quando alguém se lembra.
- ⚠️ Se ela subir para a conta, o `SKILL.md` do repositório **vira cópia** — e cópia diverge (§2.1
  do `CLAUDE.md`). Decidir qual dos dois é a fonte antes de duplicar.

