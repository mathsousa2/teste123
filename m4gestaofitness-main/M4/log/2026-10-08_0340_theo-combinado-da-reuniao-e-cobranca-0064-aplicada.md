---
data: 2026-10-08 03:40 UTC
titulo: O combinado da reunião vira tarefas por pessoa com um «sim», e o Théo cobra o prazo — quem recebeu e diz «fiz» fecha a cobrança e avisa o dono; 0064 aplicada; 121 / 1.845 = 1.834 + 11
estado: NÃO no main — ramo theo-combinados (7c50be47 + CLAUDE.md §1 + este registro), saído do main em 10e0237b (#52, Meet e convidados, já no ar); a 0064 JÁ está no banco
resumo: propor_recados (vários recados, um «sim»), cobrar_em no recado (vira «Conferir com Fulano» na lista do dono, só para quem recebeu), responder_combinado (quem recebeu diz que fez → fecha e avisa só quem pediu; única saída sem «sim»); 0064 = aguarda_telefone/aguarda_nome em assessor_tarefas; Gemini do Meet respondido e deixado como próximo passo
area: integracao
tipo: registro
---

- **#52 no ar**: o Gustavo fez o merge do `theo-convites` (Meet e convidados); o `main` está em `10e0237b`, com a mesma árvore de `3ed5cfbd` (`e4294863…`), medida limpa em 121 / 1.834.
- **Pedido (08/10)**:
  - «2 ok, entendi, pode fazer»; «3 pode fazer». Expliquei os dois de novo, cada um com um exemplo do dia a dia, e aí ficou claro;
  - duas perguntas sobre o «Take notes with Gemini» do Meet, com capturas de tela: (a) o que dá para fazer com isso e o Théo juntos; (b) por que está em inglês.
- **O que foi feito** (`7c50be47`):
  - **2, o combinado da reunião**:
    - o modelo separa por pessoa: o que é de quem fala vai para `anotar_pendencia`, na hora;
    - o de cada outra pessoa vai para **`propor_recados`**: até 10 recados, cada um com destino e texto próprios, numa proposta só e com um «sim» só. O resumo numera os recados e mostra o final do telefone de cada pessoa;
    - um recado com problema recusa a lista inteira, dizendo qual («recado 2: não achei «Zé»»);
    - só o dono manda. Se quem fala é da equipe, só as próprias pendências dela são anotadas.
  - **3, a cobrança**:
    - o recado ganha **`cobrar_em`** (o dia do prazo). Depois do «sim», cada pessoa que **recebeu** gera na lista do dono «Conferir com Eric Souza: <pedido>» naquele dia. A cobrança é uma pendência comum: entra no resumo do dia e no aviso das 9h;
    - recusada quando: a data já passou, o formato está errado, ou o recado se repete;
    - **a pessoa cobrada fala com o Théo**: o contexto do turno lista os pedidos que esperam por ela. Se ela diz que fez, **`responder_combinado`** fecha a cobrança e manda a quem pediu «*Recado de Eric:* feito — «…». Tirei da sua lista de cobranças.». Se ela pede para avisar outra coisa («entrego segunda»), passa a mensagem dela;
    - 🔴 **é a única saída do Théo sem «sim»**. Por quê: é resposta a um pedido, vai só para quem pediu, e o texto do «feito» é fixo, montado pelo sistema. Responder duas vezes no mesmo turno avisa uma vez só.
  - **0064** (`20261008033039`): `aguarda_telefone` e `aguarda_nome` (nulas) e um índice parcial em `assessor_tarefas`.
    - Só acrescenta: aplicada antes do merge, como permite o `banco.md` §4.3;
    - não mudaram: constraints 358 · 9fe16e58…, tabelas 99, concessões 65 · 121 · 145, policies `legal_*` 26 · 4bf5a953…, RLS e permissões da tabela (`authenticated` continua só com SELECT);
    - livro 38, atualizado em `scripts/impressoes_digitais.sql`.
- **Erro meu, pego por mutação**: o primeiro teste de «quem não recebeu não ganha cobrança» tinha um destinatário por recado. Com a falha, o bloco da cobrança inteiro era pulado, e a mutação (cobrar todos, não só quem recebeu) **passou**. Acrescentei o caso parcial (o mesmo recado para dois, e um falha), e a mutação passou a ser pega.
  - Lição: um teste de «só os que…» precisa ter um que é e um que não é **no mesmo item**.
- **Régua**:
  - **Pasta limpa do `7c50be47`: 121 / 121 arquivos, 1.845 testes = 1.834 + 11; `tsc` 0.** No assessor: 210 → 221.
    - +5 na ferramenta: a lista com a cobrança no resumo; um recado ruim recusa todos; validações da cobrança; a equipe não manda a lista; `responder_combinado`;
    - +6 no núcleo: o fluxo do áudio ao «mandei» em 5 casos, mais o aviso em dobro.
  - **Mutações pegas**: cobrança para quem não recebeu; resposta que não fecha a cobrança; aviso em dobro. As três foram restauradas.
  - **Worktree**: build ok, nada de servidor no pacote do navegador, `routeTree` 0, porteira 0. Os «6 CNPJ» são as versões de 14 dígitos das migrations.
- **Não medido**: o modelo separando por pessoa um áudio de verdade. Sem chave, a primeira reunião é o teste.
- **Fica dito**:
  - cobrança de recado **agendado** é anotada no «sim», antes de o recado sair: a pessoa já aparece como cobrada e poderia dizer «fiz» antes de receber;
  - quem só está no cadastro do M4 (fora da lista do Théo) não fala com ele, e a cobrança dessa pessoa só fecha pelo dono.
- **As perguntas do Meet**:
  - **Por que inglês**: são duas coisas diferentes.
    - A tela do Meet segue o idioma da conta Google do M4 com que se entra no Meet, não o do Chrome. Muda-se em myaccount.google.com → Dados pessoais → Idioma; numa conta Workspace, o admin pode ter fixado o idioma.
    - O «Meeting language: English» é o idioma FALADO, que o Gemini usa para anotar. Muda-se clicando em «English», ou em Configurações → Registros da reunião. **Português é aceito desde março de 2025**, e os «próximos passos» em português desde agosto de 2025. A reunião precisa ser num idioma só.
    - Fontes: [Workspace Updates, mar/2025](https://workspaceupdates.googleblog.com/2025/03/more-languages-for-take-notes-for-me-in-google-meet.html), [Workspace Updates, ago/2025](https://workspaceupdates.googleblog.com/2025/08/more-languages-suggested-next-steps-take-notes-google-meet-gemini.html), [Ajuda do Meet](https://support.google.com/meet/answer/14925782?hl=en-NZ).
  - **O Gemini do Meet + o Théo**:
    - as anotações do Gemini já trazem «Decisões» e «Próximos passos» com o responsável. O Théo poderia, ao fim de uma reunião da agenda, ler os próximos passos e fazer o item 2 sozinho, sem você mandar áudio;
    - existe API para isso: `conferenceRecords.smartNotes` (GA em 02/04/2026) aponta o documento das anotações ([referência](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.smartNotes/get), [release notes](https://developers.google.com/workspace/meet/docs/release-notes));
    - mas **ler o conteúdo do documento pede uma permissão de leitura dos Docs ou do Drive da conta**: ampla, a mesma objeção que fiz ao Gmail. É decisão do Gustavo, ainda não tomada. Até lá, o item 2 funciona com áudio, com texto, ou colando as anotações do Gemini no WhatsApp.
  - Não é de módulo do M4, então é parte 1 se ele quiser. Fica como **próximo passo proposto, não feito**.
- **Reversibilidade**:
  - código: porta;
  - 0064: porta enquanto não houver cobrança gravada; depois, tirar as colunas apagaria dado (§9);
  - recado e aviso entregues: alçapão, como sempre. Por isso o «sim», e a única exceção é a resposta a quem pediu.
