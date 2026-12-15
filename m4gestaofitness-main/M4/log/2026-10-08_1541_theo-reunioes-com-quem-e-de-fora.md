---
data: 2026-10-08 15:41 UTC
titulo: O Théo marca reunião com quem é de fora do M4 — convite por e-mail (A) e por link wa.me que o dono manda (B), sem mensagem a frio; 127 / 1.936 = 1.903 + 33, 23 mutações pegas
estado: NÃO no main — ramo theo-externos (307677ac código + b921255e CLAUDE.md + este registro), saído de a7da35d2 (theo-registros-3, ainda fora do main); migrations 0067 e 0068 JÁ APLICADAS no banco
resumo: só o dono; A = o Google convida por e-mail e o Théo avisa quem marcou quando o convidado responde; B = evento «[a confirmar]», link wa.me com código que o dono manda, botões Confirmo / Não posso / Não receber mais, o link da reunião 30 min antes, o «ainda não confirmou» um dia antes; o que a pessoa de fora escreve nunca vai para a IA; nenhum template novo
area: integracao
tipo: registro
---

- **O pedido (08/10)**: uma opção só para o dono — marcar reunião com pessoas de fora do M4:
  - o Théo percebe que a pessoa é de fora porque não acha o nome no M4;
  - confirma quem é; se houver dúvida, pede o sobrenome ou o cartão de contato;
  - no primeiro contato, se apresenta;
  - a pessoa confirma presença com um botão, e o dono é avisado;
  - meia hora antes, a pessoa recebe o link da reunião.
- **O que pesou no desenho**: o Théo não pode escrever primeiro a quem nunca falou com o número.
  - A Meta exige o aceite da pessoa.
  - Um convite que ela não pediu tende a ser classificado como marketing, o que derruba a qualidade do número.
  - Expliquei isso e ofereci dois caminhos. **Decisão do Gustavo: «A e B juntos».**
  - **Reversibilidade**: porta. As tabelas são novas e o código fica atrás de uma ferramenta só do dono. Para desfazer: tirar a ferramenta; as tabelas podem ficar vazias.
- **A — por e-mail**: o convite pelo Google já existia.
  - O compromisso agora guarda os convidados (`assessor_compromissos.convidados`).
  - A rotina lê `attendees.responseStatus` e avisa quem marcou quando alguém aceita, recusa ou responde «talvez» — uma vez por resposta (chave `evento|e-mail|status`).
  - Custo: uma chamada ao Google Calendar por compromisso com convidados nos próximos 30 dias, a cada 5 min. A API não cobra; só tem cota.
- **B — pelo WhatsApp** (`307677ac`):
  - **Pedido**: `propor_reuniao_externa`, só o dono, sempre com «sim». A pessoa é achada assim:
    - pelo telefone do cartão de contato, que agora chega ao Théo como texto («Cartão de contato: Nome, telefone …»), ou digitado;
    - ou pelo nome, entre os contatos de fora que esse dono já usou.
    - Telefone de alguém do M4 é recusado: nesse caso, o caminho é o fluxo interno.
    - Dois nomes possíveis: pede o sobrenome ou o cartão. Desconhecido: pede o cartão.
    - Reunião presencial exige o endereço.
  - **Depois do «sim»**:
    1. o evento entra como «[a confirmar] título»;
    2. são gravados o compromisso, o contato (`assessor_externos`) e o convite (`assessor_convites`, código de 6 caracteres sem 0/O/1/I);
    3. o dono recebe o link `wa.me/<número do Théo>?text=Olá! Quero confirmar a reunião (código X).` para mandar do PRÓPRIO WhatsApp.
  - **A pessoa toca no link e envia**: foi ela quem começou a conversa.
    - O Théo se apresenta, só no primeiro contato: «Sou o Théo, assistente de …, da M4 Gestão Fitness».
    - Depois manda os botões Confirmo / Não posso / Não receber mais.
    - O link só vale do número convidado. Encaminhado a outra pessoa, ele não serve.
  - **O botão**: o convite muda de estado, o título perde (ou recupera) o «[a confirmar]» e o dono é avisado.
  - **Texto livre de quem é de fora**: vai para o dono e **nunca para a IA**. Número desconhecido sem código fica registrado, sem o texto e sem resposta, como antes.
  - **Remarcar ou cancelar**: avisa só quem já falou com o Théo. Quem nunca tocou no link não recebe nada (seria a mensagem a frio); o convite dele só fica cancelado.
  - **Rotinas**:
    - o link do Meet (ou o endereço) vai 30 min antes, só para quem confirmou;
    - um dia antes, o dono é avisado se a pessoa não confirmou — e, se o link nunca foi usado, a mensagem sugere reenviá-lo.
- **Banco**: só acrescenta.
  - **0067**: as duas tabelas, a coluna `convidados` e os avisos `convite`/`externo` no CHECK.
  - **0068**: `assessor_externos.wa_id`.
  - Aplicadas pelo MCP. Os três livros batem: journal; `supabase_migrations` com 42 linhas, a última `20261008151623`; drizzle 31.
  - RLS nas duas tabelas, nada para `anon`, só SELECT de admin para `authenticated`.
  - **Impressões digitais remedidas às 15h40 UTC** (`scripts/impressoes_digitais.sql`):
    - constraints 370 · cd5853c2… = 360 + 4 + 6; sem `assessor_*`, 317 · 5830b8d1… — idêntico;
    - tabelas 102 · 123.724 · 54a9bcd0… (as duas novas vazias);
    - concessões 65 · 121 · 147, Vault 4 · b1afad51…, policies `legal_*` 26 · 4bf5a953… — iguais.
- **Templates**: nenhum novo.
  - Para a pessoa de fora, fora da janela de 24 h, vai o `m4_recado` («Gustavo pediu para avisar: a reunião começa em 30 minutos. Link: …»).
  - Para o dono, o `m4_lembrete_compromisso` («João Silva ainda não confirmou», «João Silva confirmou presença»).
  - Os botões são mensagem interativa, que só vai dentro da janela — e a janela foi aberta pela própria pessoa ao tocar no link.
- **Defeitos que a leitura do código achou antes do commit** (cada um ganhou teste):
  1. O mesmo botão tocado duas vezes avisava o dono duas vezes.
  2. Quem pediu «não receber mais» continuava tendo botão e texto atendidos. Agora só o link traz a pessoa de volta.
  3. Reunião que já passou podia ser confirmada.
  4. Reunião marcada para daqui a poucas horas: o «ainda não confirmou» chegaria ao dono **5 min depois do «sim»**, antes de ele mandar o link. Agora a rotina espera 2 h desde o convite (o convite passou a carregar `criado_em`).
  5. Reunião presencial sem endereço fazia o convite dizer «online». A ferramenta agora pede o endereço.
  6. Se o Google falhasse ao trocar o título, a pessoa que confirmou ficava sem resposta e o dono sem aviso. Agora a confirmação vale, e a falha do título vai para o log.
  7. Se o convite falhasse depois de o evento existir, a resposta dizia «nada foi alterado». Agora diz a verdade: «marquei como a confirmar, mas não consegui criar o convite».
  8. `convitesAbertos` lia 500 convites sem ordem. Convites velhos sem resposta empurrariam os novos para fora; agora vêm os mais novos primeiro.
- **Erros meus**:
  - **Ler o estado depois de gravá-lo**: o código lia `conv.estado` depois de `atualizarConvite`, nos dois lugares (cancelar e desconfirmar). O teste pegou porque o falso devolve o mesmo objeto. No adaptador real, a releitura funcionaria por acaso; agora o estado de antes é guardado antes de gravar.
  - **Explicação sem medição**: escrevi nas impressões digitais que «as 32 linhas a mais são uso do Théo». Não medi por tabela. Troquei, antes do commit, por «não medi em quais».
- **Régua**:
  - **Pasta limpa do `307677ac`: 127 arquivos, 1.936 testes = 1.903 + 33; `tsc` 0.** Os 33 testes novos:
    - 8 em `externos.test.ts` (código, link, telefone, botões, textos, cartão, id do botão no webhook);
    - 7 na ferramenta;
    - 13 no núcleo (o fluxo inteiro, do «sim» do dono ao botão);
    - 5 nas rotinas.
  - **A árvore do merge com o `main` `19bafd4e`** (`git merge-tree`, sem tocar em ramo): 127 / 1.936, `tsc` 0, sem conflito. O `main` andou só em Projetos (#61–#63, outra sessão).
  - **23 mutações nas fronteiras, todas pegas.** Entre elas:
    - texto de fora indo para a IA;
    - link de outro número;
    - botão de convite alheio;
    - desmarcação a frio;
    - bloqueado com botão;
    - cobrar antes de 2 h;
    - `needsAction` avisado;
    - equipe marcando com externo;
    - telefone do M4 virando externo;
    - ambiguidade escolhendo o primeiro.
  - Build ok; `routeTree` 0.
- **Não medido** (sem as chaves no ar, a primeira reunião de verdade é o teste):
  - o payload real do cartão de contato e do `button_reply` (escrito pela documentação da Meta);
  - o `display_phone_number` no formato que o wa.me aceita (o código tira tudo que não é dígito);
  - o PATCH do título no Google;
  - o `responseStatus` dos convidados.
- **Para o Gustavo**: nada novo a configurar além do que já estava pendente (as 8 variáveis, as APIs do Google, os 4 templates, conectar a agenda). Depois do merge, rodar `bash scripts/espelho_do_obsidian.sh`.
