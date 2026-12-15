---
data: 2026-09-01T18:10:00Z
titulo: O registro deixa de ter escritor compartilhado — cada sessão escreve o seu arquivo, o consolidado passa a ser gerado
estado: DECISÃO, aplicado
---

Decisão do Gustavo depois de o registro falhar cinco vezes em 24 horas: *"por que isso está dando tanto problema? quero uma solução completa e que não venha mais a falhar"*. **Este arquivo é o primeiro escrito no modelo novo**, e a seção que você está lendo foi gerada a partir dele.

#### O diagnóstico: não era falta de regra, era modelo errado
- ⭐ **Em 24 horas a convenção foi revisada cinco vezes, sempre DEPOIS de um acidente.** Isso não é convenção evoluindo — é o sinal de que o desenho pede troca, não emenda. Cada regra que eu acrescentei (reler antes de gravar, renumerar na colisão, conferir depois) era mitigação vendida como solução.
- 🔴 **Causa raiz 1 — armazenamento sem append e sem trava, com vários escritores.** Três fatos, e todos os acidentes saem deles: `project_write` **substitui o arquivo inteiro**; **várias conversas escrevem ao mesmo tempo**; e **quem escreve escolhe a chave** (o número da seção) a partir de uma leitura que já envelheceu. Daí saíram, sem exceção: a **S300 apagada** (S304), as **duas S329** (S332), a **ressurreição do Documento Vivo** (S336) e os **capítulos abertos só para desviar de colisão** (S336). ⚠️ **Reler-antes-de-gravar reduz a janela para segundos — não a fecha.**
- 🔴 **Causa raiz 2 — o ponteiro de "onde escrever" era mantido à mão em três lugares**: instrução do Projeto, skill e convenção, cada um com o nome do capítulo escrito dentro. Mudou a estrutura, tinha que atualizar os três. ⚠️ **Erro meu registrado:** eu cravei `Documento_Bruto_Cap3.md` no texto da instrução; quando o Cap4 nasceu, a instrução passou a apontar para o capítulo errado — em menos de trinta minutos.
- ⚠️ **Demonstração ao vivo, hoje:** ao preparar esta consolidação eu li o Cap4 terminando na **S338**; quando fui gravar, já era **S339**. A janela de corrida existe mesmo em minutos de conversa.

#### ⭐ O que estava certo desde o começo e foi jogado fora
Os **~110 documentos datados de agosto** — um por sessão — **nunca perderam nada**: nenhuma colisão, nenhuma sobrescrita, nenhum número disputado. O defeito deles era **outro**: perdiam a linha do tempo, e ninguém lê 110 arquivos para saber onde o projeto está.

> **O erro foi concluir que o documento consolidado deveria ser *também* o lugar onde todo mundo escreve.** São dois problemas diferentes — escrever sem colidir, e ler em ordem — e a gente colou os dois num arquivo só. A S334 (tirar o Vivo) atacou o sintoma certo pelo motivo errado: o problema não era haver duas cópias, era haver escritores concorrentes.

#### O modelo novo, em uma frase
**Cada sessão escreve o seu próprio arquivo em `M4/log/AAAA-MM-DD_HHMM_assunto.md` e não toca em mais nada. O capítulo consolidado é GERADO a partir desses arquivos, uma vez por dia, por um processo só, que é o único que atribui `S###`.**

- **Escrita sem coordenação:** não há recurso compartilhado, logo **colisão deixa de ser possível** — não é mitigada, é eliminada.
- **Número atribuído na geração**, em ordem cronológica, de uma vez. Ninguém disputa número porque ninguém escolhe número.
- ⭐ **O consolidado vira DERIVADO — e portanto descartável.** Se for sobrescrito, apagado ou corrompido, **regenera a partir do `log/`**. É a primeira vez que o registro tem essa propriedade.
- **O índice `M4/CONSOLIDACAO_INDICE.md`** guarda de qual arquivo saiu cada seção. É o que torna a geração **idempotente**: rodar duas vezes não duplica.

#### As três regras que sobraram — e são só três
1. **Nunca escreva em arquivo que você não criou nesta sessão.** Correção de algo já registrado é **arquivo novo**, não edição.
2. **Um arquivo por assunto.**
3. **Não numere** — o número é da consolidação.

#### O que custa, dito na frente
- ⚠️ **O consolidado não pode mais ser editado à mão** — o que for escrito lá some na próxima geração.
- **A geração consome tokens**, uma vez por dia.
- **S1–S339 ficam congeladas** com os números que têm, porque outros documentos as citam. O índice registra isso e a geração não as toca.
- Entre uma geração e outra o consolidado fica **atrás** do `log/`. ⭐ **Nada se perde — só demora a aparecer em ordem**, que é exatamente a troca que se quer.

#### O que ficou pendente do modelo antigo
- ⏳ **Os 20 builds de hoje seguem sem conferência de escopo** — `get_diff` contra a tabela de cada prompt. Medida a *forma* dos 21 prompts (19 seguem o padrão), não o resultado.
- ⚠️ **Nenhum dos 21 prompts de hoje declara caminho de arquivo de teste na tabela de escopo** — o buraco que deixou passar `legalPuro.test.ts` com +210 linhas em 31/08. Só a conversa do EVO o fecha, por proibição.
- ⚠️ **A `description` da skill `m4-prompt-e-conferencia` segue com texto de changelog** em vez de frase de gatilho. Medido hoje: **não atrapalhou** — 19 de 21 prompts seguem o padrão mesmo assim. Menos grave do que eu disse.
