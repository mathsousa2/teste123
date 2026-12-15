---
data: 2026-10-08 03:22 UTC
titulo: O Théo marca compromisso com link do Meet e convida por e-mail; decisão do Gustavo — tudo que é sobre os módulos é a PARTE 2 do assessor, estamos na PARTE 1; 121 / 1.834 = 1.828 + 6
estado: NÃO no main — ramo theo-convites (20da4c37 + CLAUDE.md §1 + este registro), saído de theo-pendencias em 6c2f7d65 (o registro de 03:07, ainda fora do main); sem migration
resumo: propor_compromisso ganha videochamada (Meet) e convidados (nome do cadastro do M4 com e-mail, ou e-mail escrito; só o dono); o «sim» mostra os e-mails; remarcar/cancelar avisam os convidados e dizem isso antes; decisão parte 1 (assessor pessoal) × parte 2 (módulos: vencimentos do Legal, equipamentos do Care)
area: integracao
tipo: registro
---

- **O pedido**: o Gustavo perguntou que outras coisas o Théo poderia fazer, antes de seguir com a parte dele (as variáveis, os templates e o Google).
- **Sugeri seis, em três grupos**:
  - **fazer primeiro**:
    1. compromisso com Meet e convidados;
    2. áudio depois da reunião vira tarefas por pessoa;
    3. cobrar o combinado (o recado com prazo vira uma pendência sua de conferir);
  - **valem mais trabalho**:
    4. vencimentos do Legal no resumo;
    5. equipamentos do Care no resumo;
    6. achar horário livre de várias pessoas (Google Workspace);
  - **não faria**: números do Finance (são do Orion), ler o Gmail (permissão ampla demais), mensagem para aluno (aceite e regras da Meta).
- **A resposta dele (08/10)**:
  - «pode fazer o **1**»;
  - «**2** não entendi», «**3** não entendi também». A culpa é minha: expliquei pela mecânica, sem um exemplo do dia dele. Ficam abertos até eu explicar de novo; não foram recusados;
  - «**4/5 > tudo que é sobre os módulos é a parte 2 do assessor, estamos na parte 1, pode registrar**».
- 🔴 **DECISÃO — parte 1 e parte 2 do Théo**:
  - **Parte 1, a de agora: o assessor pessoal.** Agenda (marcar, consultar, remarcar, cancelar), áudio, conversa, resumos e lembretes, pendências, recados, Meet e convites.
  - **Parte 2, depois: o Théo ligado aos MÓDULOS do M4.** Vencimentos do Legal, equipamentos do Care, e qualquer outra leitura de dado de módulo.
  - *Como aplicar*: sugestão que lê ou escreve dado de Finance, Care, Legal, Human ou Supply vai para a lista da parte 2, não para a leva atual. Os números do Finance continuam sendo do Orion mesmo na parte 2, salvo decisão nova.
  - Não confundir com a «fase 2» das pendências (sincronizar com o Google Tasks, 07/10), que é da parte 1 e continua adiada.
  - O 6 (horário livre) não é de módulo, é de agenda, mas ele não respondeu sobre ele. Fica aberto.
  - **Reversibilidade**: porta. É ordem de trabalho, não código.
- **O que foi feito no 1** (`20da4c37`):
  - **`propor_compromisso`** ganha dois campos:
    - **`videochamada`**: cria o Meet (`conferenceData.createRequest`, `hangoutsMeet`, `conferenceDataVersion=1`). A instrução do modelo é: verdadeiro quando a pessoa pede link, Meet ou reunião online, ou quando há convidados sem local presencial;
    - **`convidados`**: nomes procurados nas **pessoas aprovadas do M4 com e-mail** (`profiles.email`; medido: 8 de 8 aprovados têm e-mail, 8 distintos) ou e-mails escritos. A regra do nome é a mesma do recado: dois que podem ser pede o sobrenome; nome inteiro igual pede o e-mail. Nome sem e-mail no cadastro também pede o e-mail.
  - **Só o dono convida**: o convite é um e-mail saindo da agenda. A equipe pode pedir o Meet.
  - **O resumo do «sim»** mostra «Com link do Google Meet» e cada convidado com o e-mail. **Nada sai antes do «sim»**: `sendUpdates=none` quando não há convidado, `all` quando há.
  - **Depois do «sim»**: «Link: …», «Convite enviado por e-mail para …» e «Quer que eu avise também pelo WhatsApp?».
    - O «sim» a essa pergunta não confirma nada: sem proposta aguardando, vai para o modelo, que chama `propor_recado` com o link da conversa, e o recado pede o próprio «sim».
    - Sem link do Google, a frase diz que o link não veio, em vez de prometer.
  - **Remarcar e cancelar** usam `sendUpdates=all`, e o resumo diz **antes do «sim»** quantos convidados recebem a mudança ou a desmarcação. A contagem vem do evento no Google (`attendees`, sem o organizador).
  - **Sem migration**: a proposta já é jsonb e o link mora no Google. O escopo `calendar.events` cobre convidados e Meet.
- **Régua**:
  - **Pasta limpa do `20da4c37`: 121 / 121 arquivos, 1.834 testes = 1.828 + 6; `tsc` 0.** No assessor: 204 → 210.
    - +4 na ferramenta: o convite pelo nome e pelo e-mail, com o resumo; sobrenome, sem e-mail e e-mail torto; a equipe pede o Meet mas não convida; remarcar e cancelar com o aviso dos convidados;
    - +2 no núcleo: o Google só é tocado no «sim», com o link devolvido; o «não» não convida ninguém.
  - **Mutação**: tirei a trava «só o dono convida» e 1 teste quebrou, o dela. Restaurado.
  - **Worktree**: build ok, nada de servidor no pacote do navegador (procurei `pessoasComEmail`, `hangoutsMeet`, `conferenceDataVersion`), `routeTree` com 0 `tela-teste`, porteira 0.
- **Não medido**:
  - o Google criando o Meet de verdade: depende da conta conectada; numa agenda secundária o Meet costuma funcionar, mas não foi provado;
  - o e-mail de convite saindo de verdade. 🔴 Não se manda e-mail de teste (§9): o primeiro convite real é do Gustavo.
- **Abertos**:
  - explicar de novo o 2 e o 3, com exemplo do dia a dia;
  - o 6 sem resposta;
  - a lista da parte 2 (4 e 5).
