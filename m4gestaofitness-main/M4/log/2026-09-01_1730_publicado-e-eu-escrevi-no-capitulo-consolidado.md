---
data: 2026-09-01T17:30:00Z
titulo: O coletor de check-ins foi publicado — e eu escrevi no capítulo consolidado 24 minutos depois de a convenção proibir isso
estado: PUBLICADO (8aa65b67 + 98b772e1); ERRO MEU, corrigido neste arquivo
---

Gustavo: **"publicado"**. O coletor de check-ins de agregador está em produção, junto com sete
commits do M4 Legal que estavam na mesma árvore.

#### 🔴 Erro meu, e é contra a convenção nova

**A convenção mudou às 16:21 UTC. Eu escrevi `M4/Documento_Bruto_Cap5.md` às 16:45** — 24 minutos
depois — e voltei a escrever nele mais tarde. Fiz duas coisas que o modelo novo proíbe:

1. **Escrevi no capítulo consolidado**, que agora é **derivado** e só a consolidação escreve.
2. **Numerei as seções eu mesmo** — S340, S341, S342 —, sendo que `S###` só é atribuído na geração.

E abri um capítulo novo citando a S336 (*"capítulo novo é o único append que não passa por cima de
ninguém"*) — um raciocínio que a convenção nova **aposenta explicitamente**, na linha
*"capítulo aberto para fugir de colisão → desnecessário"*.

**A consequência é concreta:** `Cap5` não está no `CONSOLIDACAO_INDICE.md`. A próxima geração vai
continuar do último do capítulo corrente (**S339**, no Cap4) e atribuir **S340 em diante** aos
arquivos do `log/` — colidindo com os números que eu escrevi à mão no Cap5. **Reintroduzi
exatamente a colisão que o modelo novo elimina.**

#### ⚠️ Por que aconteceu, e não é desculpa

A instrução do Projeto que esta conversa recebeu no início ainda era a antiga — a que mandava ler
o `Documento_Bruto_Cap3.md` e acrescentar a seção numerada. **A instrução do Projeto é lida uma vez,
quando a sessão começa; ela não se atualiza numa conversa que já está rodando.** A minha
continuou a antiga a sessão inteira.

Mas isso explica metade. A outra metade é minha: **eu nunca abri o `M4/CONVENCAO_documentos.md`
nesta sessão** — nem quando fui gravar, nem quando abri capítulo novo, nem quando decidi renumerar.
Ele tinha sido reescrito às 16:21 e dizia tudo isto.

> ⭐ **É a mesma lição da S336, e agora com o agravante de ela já estar escrita:** *procedimento
> que se executa de cabeça é procedimento congelado no dia em que você o aprendeu.* A S336 diz,
> textualmente, *"quando existe um lugar canônico para a regra, ler custa uma chamada"*. Eu tinha
> lido essa frase nesta mesma sessão, ao conferir o Cap4, e mesmo assim não abri a convenção.

#### A correção aplicada

As quatro seções que eu tinha escrito à mão no `Cap5` foram reescritas como **arquivos do `log/`,
sem número**, no formato novo — este é o quinto:

- `2026-09-01_1630_gargalo-da-auditoria-e-o-coletor.md`
- `2026-09-01_1638_prompt-do-coletor-e-o-terceiro-zero-silencioso.md`
- `2026-09-01_1650_conferencia-do-coletor-e-a-prova-de-completude.md`
- `2026-09-01_1705_conferencia-54b-e-o-get-diff-que-mistura.md`

⏳ **Falta apagar o `M4/Documento_Bruto_Cap5.md`** — o conteúdo dele está inteiro nos quatro
arquivos acima. **Não apaguei por conta própria:** apagar documento é destrutivo e a regra do
Gustavo é dizer antes o que vai sumir. Enquanto ele existir, a numeração da próxima geração colide.

#### ⚠️ A terceira cópia da regra continua desatualizada, e é a causa raiz 2 se repetindo

A convenção nova diagnosticou que *"o ponteiro de onde escrever era mantido à mão em três lugares:
instrução do Projeto, skill e convenção"*. **Dois foram corrigidos. O terceiro não:** a skill
`m4-documento-vivo` ainda ensina o modelo antigo inteiro — `M4/Documento_Vivo.md` como fonte de
verdade, "mesmo texto nos dois", "numere na sequência", "APPEND, nunca reescrever".

A skill carrega para dentro de **toda sessão nova**, independente da instrução do Projeto. Ou seja:
uma conversa que comece agora recebe **a instrução certa e a skill errada**, dizendo coisas opostas.
⏳ Precisa ser reescrita.

#### O estado do coletor, para quem ler depois

- **Publicado**, mas **nunca importou uma linha**: `evo_checkin_dump` tem **0 linhas**.
- ⏳ As cinco medições do aceite continuam abertas: quantas filiais a chave enxerga, se Wellhub e
  TotalPass vêm no mesmo retorno, se `status` é texto ou objeto, `totalNoBanco` × `totalApi`, e
  colisão de hash.
- **O próximo passo é uma importação de agosto/2026 na Rio das Pedras**, com "Continuar de onde
  parou" até fechar.
