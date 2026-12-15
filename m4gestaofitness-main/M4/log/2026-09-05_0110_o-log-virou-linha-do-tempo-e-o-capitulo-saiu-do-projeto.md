---
data: 2026-09-05T01:10:00Z
titulo: O log virou linha do tempo — 86 seções geradas, e o capítulo saiu do Projeto de propósito
estado: CONSOLIDADO E CONFERIDO · Cap6 no Mac, índice e convenção no Projeto
---

- ⭐⭐ **A linha do tempo voltou a existir.** Os arquivos de `M4/log/` estavam **86 sessões**
  à frente do capítulo consolidado desde 01/09. Pedido do Gustavo — *«e entao?»*, em resposta à
  oferta de consolidar — e feito: **S344 a S429**, de 01/09 a 05/09, em ordem cronológica.
- **Números medidos, não estimados:** 87 arquivos em `M4/log/` · 1 já era a **S343** (`Cap4`) ·
  **86 seções novas** · **502.212 bytes** de capítulo · **499.400 bytes** somando os originais.

#### O que a geração faz, e a única coisa que ela muda

- Ordena pelo nome do arquivo (`AAAA-MM-DD_HHMM_`), atribui `S###` continuando do índice,
  escreve `### S<n>. [dd/mm] <titulo> (<estado>)` + a linha de procedência + o corpo.
- ⚠️ **A única transformação no corpo é o NÍVEL dos títulos.** Os corpos usavam `#`, `##`, `###`
  e `####` sem padrão; cada um foi **rebaixado em bloco** para caber sob o `###` da seção,
  preservando a hierarquia relativa. **52 dos 86 não precisaram de ajuste nenhum** (já usavam
  `####`); 33 levaram +2; 1 levou +3.
- ⭐ **Os 86 corpos foram conferidos um a um contra o arquivo de origem** — retirados os `#`
  iniciais, os textos são **idênticos byte a byte**. Zero falha. A sequência S344–S429 é
  contínua, sem buraco nem repetição, e as 86 linhas de procedência apontam para 86 arquivos
  distintos.
- ⚠️ **Um arquivo estava sem frontmatter:** `2026-09-02_1650_prompt-do-conserto-do-qr-reportar.md`
  (12.385 bytes) foi gravado como o prompt em si, não como registro de sessão. Título e estado
  foram **deduzidos do corpo** e a seção diz isso em voz alta. **Arquivo sem frontmatter entra
  torto — a convenção passou a avisar.**

#### ⭐ A decisão que importa: o Cap6 NÃO entrou no Projeto

- **A conta, medida na hora:** base em **1.223.273 de 2.000.000 (61,2%)**. O Cap6 custaria
  502.212 × ~0,35 ≈ **176.000** — a base iria a **~1.400.000 (70%)** e a folga cairia de
  **~25 para ~19 dias** no ritmo atual.
- 🔴 **E cada byte dele já está no Projeto**, como os 87 arquivos de `M4/log/`. Pagar 176.000
  para guardar a segunda cópia da mesma coisa é o oposto do que o teto pede.
- ⭐ **É a válvula do §6 da convenção sendo usada pela primeira vez**, exatamente como estava
  escrita em 01/09: *«o consolidado é derivado, então ele pode sair do Projeto e viver só no
  Mac»*. **Quem precisa do conteúdo lê o `log/`; quem precisa da ordem lê o índice.**
- **A regra passa a valer para todo capítulo gerado.** Os S1–S343 ficam no Projeto porque foram
  **escritos à mão** — não existe `log/` do qual regenerá-los.
- ⭐ **A medida do custo por byte ficou melhor:** o Documento Vivo tinha **1.672.189 bytes** no
  Mac e sua remoção liberou **587.026** → **0,351 por byte**, não os 0,358 que eu vinha usando.

#### Onde está cada coisa agora

| o quê | onde |
|---|---|
| `Documento_Bruto_Cap6.md` (S344–S429) | 🔴 **só no Mac**, `~/Downloads/M4_Documentos_2026-09-05_v16/` |
| os 87 arquivos do `log/` | **Projeto** *e* `M4_log/` da mesma pasta no Mac |
| `M4/CONSOLIDACAO_INDICE.md` | **Projeto** (e cópia no Mac) — 87 linhas, uma por arquivo |
| S1–S343 (`Bruto`, `Cap3`, `Cap4`, `Cap5`) | **Projeto** |

#### A convenção foi corrigida em três pontos que tinham envelhecido

- **§2 apontava o `Cap4` como corrente** — agora a tabela diz onde mora cada capítulo, incluindo
  que o Cap6 está fora do Projeto.
- **§4 dizia «roda por tarefa agendada, de madrugada»** — o Gustavo **recusou** a tarefa agendada
  em 01/09, e a recusa está certa: ⭐ *esquecer de consolidar custa ORDEM, não CONTEÚDO*. Agora
  diz **sob demanda**.
- **§6 falava da válvula no futuro** — agora registra que ela foi usada, com a conta.
- **Novo:** a regra do rebaixamento de títulos, e o aviso sobre frontmatter ausente.

#### ⭐ A prova de quatro dias, que era o objetivo do modelo

- **De 01/09 18:20 a 05/09 01:00: nenhuma conversa gravou em arquivo compartilhado.** 87
  arquivos, escritos por várias conversas em paralelo, **zero colisão, zero sobrescrita, nada
  perdido** — contra **quatro colisões em 24 horas** no modelo antigo.
- **A regra «correção é arquivo novo» foi seguida sem ninguém mandar**, duas vezes:
  `2026-09-01_1755_correcao-o-sales-dump-e-um-mes-so.md` e
  `2026-09-01_2035_correcao-comparei-a-coluna-errada-628-contratos-abaixo-da-tabela.md`.

#### ⚠️ Erro meu registrado

- **Copiei os 87 arquivos para o Mac um a um e imprimi os 87 caminhos na tela antes de mandar.**
  Foram ~15.000 tokens gastos para montar uma chamada que eu nem cheguei a fazer — o caminho
  certo era zipar e transferir **um** arquivo, que foi o que acabei fazendo. **Gastar contexto
  imprimindo o que já está em disco é desperdício, e eu fiz isso depois de já ter os arquivos.**
- ⚠️ **Também errei o caminho duas vezes na ponte:** `stagedPath` só aceita arquivo que passou
  por `SendUserFile`; `/home/claude/...` e `/mnt/user-data/outputs/...` foram **os dois
  recusados**. **O caminho válido é `fileUuid`.**

#### Pendências

- ⏳ **A `description` da skill `m4-prompt-e-conferencia`** segue com o texto do changelog em vez
  da frase de gatilho — aberta desde 31/08 (S294), **medida como inofensiva** (19 de 21 prompts
  seguiram o padrão mesmo assim), mas continua errada.
- ⏳ **`M4/ESTADO_ATUAL.md`** — oferecido e não construído. Daria a uma conversa nova o estado do
  jogo por poucos tokens, em vez de ler tudo.
- ⚠️ **Folga do Projeto: 776.727 (~25 dias no ritmo de ~31k/dia).** Quando apertar de novo, o
  próximo a sair é o `Documento_Bruto.md` — mas ele é **escrito à mão**, então sair do Projeto
  significa **perdê-lo de vista para as conversas**, não regenerá-lo. É decisão, não rotina.
- ⚠️ **O `M4_log_2026-09-05.zip` ficou na pasta `M4_log/` do Mac** — a ponte não apaga arquivo
  sem permissão concedida na hora. É o próprio arquivo de origem; não atrapalha.
