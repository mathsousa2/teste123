# Convenção — como registrar o M4

> **Cada sessão escreve o SEU PRÓPRIO arquivo. Ninguém escreve no arquivo de ninguém.**
> O documento consolidado é **gerado** a partir desses arquivos, por um processo só,
> **quando o Gustavo pedir**.

> 🔴 **MODELO NOVO, 01/09/2026.** As regras anteriores — reler antes de gravar, renumerar na
> colisão, conferir depois — **deixam de ser necessárias**, porque o que elas mitigavam deixou
> de existir. O porquê está no fim, em "Por que o modelo mudou".

> 🔴 **14/09/2026 — o cofre é o `M4/` dentro do repositório, e o índice tem camadas.** O registro ganhou
> três campos obrigatórios no frontmatter — `resumo:` (uma linha: o achado com número e régua, a mesma que vai
> para o índice), `area:` (banco · evo · legal · care · finance · metodo · infra · cofre) e `tipo: registro` —
> porque é por eles que o Claude decide se abre o arquivo **sem** abrir o arquivo (`grep '^resumo:'`) e filtra
> por assunto (`grep -l 'area: legal'`). O `M4/INDICE.md` é só a entrada; os ganchos completos estão em
> `M4/indice/`. A porteira (`scripts/porteira_do_cofre.py --staged`) roda antes de todo commit. O porquê de cada
> uma dessas três coisas está em `.claude/rules/cofre.md` e no registro de 14/09.

---

## 1. Escrever — o que toda sessão faz

Ao fim de qualquer sessão sobre o M4 que produza alguma coisa (a lista está no §3), crie
**um documento novo**:

```
M4/log/AAAA-MM-DD_HHMM_assunto-curto-em-kebab.md
```

Data e hora em **UTC**, no momento da gravação. Exemplo:
`M4/log/2026-09-01_1805_teto-do-projeto-e-modelo-novo.md`

**Formato do arquivo:**

```markdown
---
data: 2026-09-01T18:05:00Z
titulo: O registro deixa de ter escritor compartilhado
estado: DECISÃO, aplicado
---

- **A decisão e o argumento que a fechou** — não só "ficou assim".
- ⚠️ **Erro meu registrado**, quando houver.
- …
```

- `titulo` — específico, diz **o que aconteceu**, não o tema. **Sem número de seção.**
- `estado` — `NO AR, <commit>` · `APLICADO E CONFERIDO, falta publicar` · `CORRIGIDO` ·
  `DESENHADO, NADA IMPLEMENTADO` · `DECISÃO, nada implementado` · `EM ANDAMENTO` ·
  `SQL puro, sem build` · `pesquisa, não é dev`
- Corpo: bullets com o termo-chave em **negrito**, sub-blocos `####` quando grande.
  Sinais: ⚠️ pendência/risco/contradição · ⭐ o achado principal · 🔴 quebra em produção ·
  ⏳ adiado por decisão.
- ⚠️ **O frontmatter não é enfeite: é o que a geração lê.** Em 05/09, 1 dos 87 arquivos estava
  sem ele (`2026-09-02_1650_prompt-do-conserto-do-qr-reportar.md`, gravado como prompt), e
  título e estado tiveram de ser deduzidos do corpo. **Arquivo sem frontmatter entra torto.**

### As três regras da escrita — e são só três

1. **NUNCA escreva em arquivo que você não criou nesta sessão.** Nem no consolidado, nem no
   arquivo de outra sessão. Se precisar corrigir algo que já foi registrado, **crie um arquivo
   novo** dizendo o que muda e por quê — correção é registro, não edição.
2. **Um arquivo por assunto.** Duas frentes na mesma sessão viram dois arquivos.
3. **Não numere.** O número `S###` é atribuído na consolidação, e só lá.

⚠️ **Não existe mais "reler antes de gravar", "renumerar na colisão" nem "conferir se a sua
seção está lá".** Elas existiam porque várias conversas disputavam um arquivo. Agora não
disputam.

---

## 2. Ler — os capítulos

| arquivo | seções | onde | o que é |
|---|---|---|---|
| `M4/Documento_Bruto.md` | S1 – S329 | **Projeto** | história, escrita à mão, congelada |
| `M4/Documento_Bruto_Cap3.md` | S330 – S334 | **Projeto** | história, congelada |
| `M4/Documento_Bruto_Cap4.md` | S335 – S339 **e** S343 | **Projeto** | história, congelada |
| `M4/Documento_Bruto_Cap5.md` | S340 – S342 | **Projeto** | história, congelada |
| `Documento_Bruto_Cap6.md` | **S344 – S429** | 🔴 **só no Mac** | **gerado** do `log/` |
| `M4/CONSOLIDACAO_INDICE.md` | — | **Projeto** | de qual arquivo saiu cada seção |

🔴 **O capítulo corrente é DERIVADO. Nunca edite à mão** — o que você escrever ali some na
próxima geração. Se algo estiver errado nele, o conserto é um arquivo novo em `M4/log/`.

⭐ **Porque é derivado, ele é descartável:** se for sobrescrito, apagado ou corrompido,
**regenera a partir do `log/`**. Deixou de ser artefato insubstituível.

⚠️ **O Cap6 não está no Projeto, e é de propósito** — ver §6. Quem precisa do **conteúdo** lê os
arquivos de `M4/log/`, que estão todos aqui; quem precisa da **ordem** lê o índice.

---

## 3. Quando registrar — a resposta é sempre

Decisão tomada · decisão de **não** fazer · correção · bug · regressão · medição · plano ·
desenho · pesquisa · build publicada **ou não publicada** · pendência aberta ou fechada ·
erro do assistente · lição de método · mudança de banco feita por fora.

**Investigação que terminou em "não mudar nada" também entra** — registra o custo evitado.

**O que tem de estar escrito:** a decisão **e o argumento que a fechou** · o que o Gustavo
decidiu ou corrigiu, com as palavras dele · **a medição** (nunca estimada, nunca arredondada) ·
a **causa raiz** e a correção · **⚠️ erro meu registrado**, obrigatório · a **lição** ·
as **pendências** e o que não foi publicado · os nomes técnicos exatos · e, quando houver
mudança de banco feita direto, que **não virou migration**.

**Nunca resuma para caber. Onde duas fontes se contradizem, registre a contradição com ⚠️
em vez de escolher.**

---

## 4. Consolidar — sob demanda, um processo só

⭐ **Não roda sozinha.** O Gustavo recusou a tarefa agendada em 01/09, e a recusa está certa:
**esquecer de consolidar custa ORDEM, não CONTEÚDO** — o `log/` é a fonte, o capítulo é derivado.
Roda quando ele pedir ("consolida", "costura o log", "atualiza o documento").
**Só ela escreve no capítulo e no índice.**

1. Lê `M4/CONSOLIDACAO_INDICE.md` para saber o que já foi consolidado.
2. Lista os arquivos de `M4/log/` que **não** estão no índice.
3. Ordena por data e hora (o nome do arquivo já é a chave de ordenação; o campo `data` do
   frontmatter é a conferência).
4. Atribui `S###` em sequência, continuando do **último número do índice**.
5. Acrescenta ao capítulo: `### S<n>. [dd/mm] <titulo> (<estado>)`, uma linha de procedência
   `> _Gerado de \`M4/log/<arquivo>\`._`, e o corpo.
6. Atualiza o índice — **uma linha por arquivo**, que é o que torna a geração idempotente.
7. Se o capítulo passar de ~1 MB, abre o próximo (`Cap7`…) e continua a numeração.

### A única transformação permitida no corpo

Os títulos internos são **rebaixados em bloco** para caber sob o `###` da seção: o `##` de um
arquivo vira `####`, o `###` vira `#####`, e assim por diante, preservando a hierarquia relativa.
**Texto, números, tabelas e sinais ficam byte a byte.** Em 05/09, 52 dos 86 arquivos não
precisaram de ajuste nenhum, e os 86 corpos foram conferidos um a um contra o original.
⭐ **A cópia exata é sempre a de `M4/log/`.**

⭐ **Número atribuído nunca é reatribuído.** O índice é a memória disso, e é por isso que a
geração é idempotente: rodar duas vezes não duplica nada.

---

## 5. A cópia no Mac

Quando o dispositivo estiver conectado — se não estiver, o Projeto basta e não é falha.
Pasta `~/Downloads/M4_Documentos_AAAA-MM-DD_vN/`, **nunca solto na raiz do Downloads**,
com snapshot em `M4_Historico/`.

**A pasta corrente é `M4_Documentos_2026-09-05_v16/`**, e ela tem:
os capítulos congelados, o **Cap6**, o **índice**, e `M4_log/` com os **87 arquivos do log** —
que é o que torna o Cap6 regenerável fora do Projeto.

⚠️ **A ponte não apaga arquivo no Mac** (`rm`/`mv` para fora devolvem *Operation not permitted*)
sem uma permissão que o Gustavo tem de conceder na hora. Sobra do `M4_log_2026-09-05.zip` na
pasta: **é o próprio arquivo de origem, e não atrapalha.**

---

## 6. O teto do Projeto

- Teto de **2.000.000**, e vale para **o Projeto inteiro**, não por arquivo.
  ⭐ **Abrir capítulo novo NÃO libera espaço** — só resolve "este arquivo não salva mais".
- Custo medido: **cada byte cru vale ~0,35** de knowledge_size.
  (Medida boa: o Documento Vivo tinha **1.672.189 bytes** e sua remoção liberou **587.026** →
  **0,351**.)
- Em 01/09, tirar o Documento Vivo levou a base de 1.580.630 para 993.604.
- Em 05/09, com 87 arquivos de log, a base estava em **1.223.273 (61,2%)**.

### ⭐ A válvula foi usada pela primeira vez em 05/09

O Cap6 tem **502.212 bytes** e é **derivado**: cada byte dele já existe no Projeto, como os 87
arquivos de `M4/log/`. Guardá-lo aqui custaria **~176.000** do teto — a base iria a ~1.400.000
(**70%**) e a folga cairia de ~25 para ~19 dias no ritmo atual — **para armazenar a segunda
cópia da mesma coisa**.

🔴 **Por isso o Cap6 mora só no Mac.** É exatamente o que este parágrafo previa desde 01/09:
*"o consolidado é derivado, então ele pode sair do Projeto e viver só no Mac"*. **A regra vale
para todo capítulo gerado daqui para frente.** Os capítulos S1–S343 ficam no Projeto porque
foram **escritos à mão**, não gerados — não há `log/` do qual regenerá-los.

---

## Por que o modelo mudou — 01/09/2026

**Em 24 horas a convenção foi revisada cinco vezes, sempre depois de um acidente.** Modelo que
precisa de regra nova a cada incidente está pedindo troca, não emenda.

**Causa raiz 1 — armazenamento sem append e sem trava, com vários escritores.**
`project_write` **substitui o arquivo inteiro**; várias conversas escrevem ao mesmo tempo; e
**quem escreve escolhe a chave** (o número) a partir de uma leitura que já envelheceu. Daí
saíram, sem exceção: a **S300 apagada**, as **duas S329**, a **ressurreição do Documento Vivo**
e os **capítulos abertos só para desviar de colisão**. Reler-antes-de-gravar reduzia a janela
para segundos — **não a fechava**.

**Causa raiz 2 — o ponteiro de "onde escrever" era mantido à mão em três lugares** (instrução
do Projeto, skill, convenção). Mudou a estrutura, tinha que atualizar os três. Em 01/09 a
instrução ficou apontando o Cap3 enquanto o corrente já era o Cap4.

⭐ **O que estava certo desde o começo e foi jogado fora:** os ~110 documentos datados de
agosto — um por sessão — **nunca perderam nada**. Nenhuma colisão, nenhuma sobrescrita. O
defeito deles era outro: perdiam a **linha do tempo**. O erro foi concluir que o documento
consolidado deveria ser *também* o lugar onde todo mundo escreve. **São dois problemas
diferentes, e agora têm soluções diferentes.**

### O que o modelo novo elimina

| já aconteceu | agora |
|---|---|
| S300 apagada por leitura velha | impossível — ninguém reescreve arquivo alheio |
| duas S329 diferentes | impossível — número é atribuído na geração |
| Vivo ressuscitado por cópia local | impossível — não há arquivo compartilhado para regravar |
| capítulo aberto para fugir de colisão | desnecessário |
| instrução apontando o capítulo errado | a regra não cita arquivo, só a pasta `M4/log/` |
| teto estourado | o consolidado é derivado e saiu do Projeto (§6) |

### ⭐ A prova de 05/09 — quatro dias, 87 arquivos, zero colisão

Do dia 01/09 às 18:20 até 05/09 à 01:00, **nenhuma conversa gravou em arquivo compartilhado**.
87 arquivos escritos por várias conversas em paralelo, **nenhuma sobrescrita, nenhum número
disputado, nada perdido**. A regra "correção é arquivo novo" foi seguida espontaneamente
(`2026-09-01_1755_correcao-…`, `2026-09-01_2035_correcao-…`).

### O que custa, honestamente

- **O consolidado vira derivado**: editar à mão passa a ser proibido.
- **A geração consome tokens**, quando é pedida.
- **S1–S343 ficam congeladas** com os números que têm, porque outros documentos as citam.
- Enquanto a geração não roda, o consolidado fica atrás do `log/` — **mas nada se perde**,
  que é o ponto. Em 05/09 ele estava **86 sessões atrás**, e a consolidação recuperou as 86.
