---
data: 2026-10-08 16:16 UTC
titulo: Contatos de fora por pessoa no Théo — o cartão fica guardado, junta-se ao cadastro do M4 só com «sim», tudo liberável por chave; e um CHECK no ar recusaria as propostas 'recados' e 'reuniao_externa'; 129 / 1.966 = 1.936 + 30
estado: NÃO no main — ramo theo-contatos (35b954d0 código + 47c2b168 CLAUDE.md + este registro), saído do main bd177501; 0069 e 0070 JÁ APLICADAS; 0071 SÓ DEPOIS DO MERGE
resumo: chave por pessoa «contatos e reuniões com quem é de fora» (o dono sempre pode); cartão guardado pelo sistema (nome, telefone, e-mail); juntar ao M4 só por telefone/e-mail ou pelo que a pessoa disse, com «sim», «não» lembrado; rotina pergunta só na janela de 24 h; mesma pessoa de fora em duas agendas; CHECK de assessor_pendencias.acao corrigido (0070) e vigiado por arame
area: integracao
tipo: registro
---

- **O pedido (08/10)**: um banco dos cartões de contato de fora. Quando um deles cruzasse com um cadastro do M4 (nome + número, ou e-mail), o Théo veria, perguntaria e juntaria, deixando só o cadastro do M4.
  - Minha opinião, dada antes de fazer:
    - juntar, não apagar;
    - nunca só pelo nome;
    - perguntar na hora do cartão e numa conferência da rotina;
    - o cartão nunca altera o cadastro do M4;
    - ler também o e-mail do cartão.
  - Recomendações aceitas: guardar todo cartão que a pessoa mandar; juntar sempre com «sim».
  - **E o Gustavo acrescentou**: «tudo que estamos fazendo também tem que ser replicável futuramente para outras pessoas que tiverem acesso ao Théo». Virou memória (`theo-replicavel-por-pessoa`) e regra no CLAUDE.md §5.
  - **Reversibilidade**: porta. A chave nasce desligada para a equipe. Juntar só marca (`vinculado_a`) e esquecer só marca (`esquecido_em`); nada se apaga.
- **O que foi feito** (`35b954d0`):
  - **Por pessoa**:
    - a chave «Contatos e reuniões com quem é de fora» no painel, ao lado da de recados (`assessor_numeros.pode_externos`). O dono sempre pode; para os outros, começa desligada;
    - a reunião com quem é de fora, que era `papel === "dono"`, passou a usar a chave;
    - a agenda de contatos de fora é de cada um: único por `(criado_por, telefone)`.
  - **A mesma pessoa de fora em duas agendas**:
    - o botão vale para o convite dele;
    - o texto livre vai para quem convidou por último;
    - «não receber mais» vale para o TELEFONE, em todas as linhas — e um contato novo do mesmo número já nasce bloqueado;
    - sem convite, ninguém responde: guardar o cartão de alguém não abre conversa com ele.
  - **O cartão**: quem guarda é o sistema, antes da IA (`lerCartoes` + `guardarContato`).
    - Só nome, o primeiro telefone que serve e o primeiro e-mail. Foto, endereço, aniversário e empresa ficam de fora.
    - O Théo diz o que fez antes da resposta da IA, e a IA recebe a frase no contexto.
    - Telefone de alguém do M4: não guarda («já está no M4… uso o cadastro»).
    - E-mail de alguém do M4 com outro telefone: guarda e pergunta.
  - **Juntar** (`propor_conciliacao`, ação `conciliar`):
    - só pelo mesmo telefone (com ou sem o nono dígito) ou o mesmo e-mail, ou porque a pessoa disse que são a mesma;
    - com nomes diferentes, o resumo avisa que pode ser número reaproveitado;
    - «não» fica em `nao_e` e não se pergunta de novo;
    - a pergunta vale só para a resposta seguinte: mudou de assunto, a proposta cai. Assim um «sim» dado a outra pergunta da IA não junta ninguém.
  - **A rotina pergunta** uma vez por par:
    - só dentro da janela de 24 h, nunca por template;
    - das 8h às 20h;
    - depois de 10 min sem conversa;
    - sem passar por cima de outra proposta;
    - se a mensagem não sai, a proposta é descartada.
  - **Ferramentas novas**: `listar_contatos`; `guardar_contato` e `esquecer_contato`, que valem na hora (esquecer não apaga); `propor_conciliacao`.
  - **A brecha do nome**, apontada antes de começar, foi fechada:
    - o nome que é de um contato de fora e de alguém do M4 pergunta qual;
    - o contato de fora que entrou no M4 depois aponta o cadastro e sugere juntar.
  - `nomes.ts`: a régua de nomes saiu de `ferramentas.ts` para ser a mesma nos contatos.
- **Defeito no ar, achado lendo o adaptador**:
  - O CHECK de `assessor_pendencias.acao` estava como a 0063 deixou: criar, remarcar, cancelar e recado.
  - Duas ações entraram no código depois sem migration: `recados` (o combinado da reunião, `7c50be47`) e `reuniao_externa` (#64).
  - A proposta dessas duas falharia ao gravar, e a pessoa leria «tive um problema técnico».
  - **Não afetou ninguém**: medido, nenhum número ativo no Théo e zero contatos de fora.
  - **Os testes não pegavam** porque o banco falso não tem CHECK.
  - Correção:
    - **0070**: amplia o CHECK (inclui `conciliar`), aplicada já, porque só amplia;
    - **arame** `checks.test.ts`: o `Record<Proposta["acao"], true>` obriga o `tsc`, e o teste compara com a última migration que cria o CHECK. Faz o mesmo com `assessor_avisos.tipo`.
    - Mutação: sem a 0070, o arame quebra.
  - Os outros dez CHECKs de lista do assessor foram conferidos contra o código e batem.
- **Erros meus**:
  1. O CHECK, duas vezes: em `7c50be47` e no #64 acrescentei ação de proposta sem olhar o CHECK. A lição virou arame, não promessa.
  2. Escrevi «16h20» como hora de uma medição feita às 16h14; corrigi para 16h15 antes do commit.
  3. A árvore do `main` (`bd177501`) não era a que eu tinha medido no #64 (a de lá não tinha os commits do CLAUDE.md e do registro). Em vez de explicar, medi: 127 / 1.936.
- **Banco**:
  - **0069** (aplicada), só acrescenta:
    - em `assessor_externos`: `email` (CHECK minúsculo), `esquecido_em`, `vinculado_a` (CHECK `perfil:<uuid>|numero:<telefone>`), `vinculado_em`, `nao_e text[]`, e a unicidade `(criado_por, telefone)`;
    - `assessor_numeros.pode_externos`;
    - o aviso `conciliacao`.
  - **0070** (aplicada): o CHECK das propostas.
  - **0071 — SÓ DEPOIS DO MERGE**: tira `assessor_externos_telefone_key` (só telefone).
    - Até lá, o código no ar grava com `onConflict: telefone`, que precisa dela (banco.md §4.3, a lição da 0062).
    - Até a 0071, uma segunda pessoa guardar o mesmo telefone dá erro de unicidade. Isso só acontece quando alguém além do dono tiver a chave.
  - Livros: o `_journal` vai até a 0071; `supabase_migrations` tem 44, a última `20261008160401` (0070); drizzle 31.
  - **Impressões digitais às 16h15 UTC**:
    - constraints 373 · 128edd73… = 370 + 3; sem `assessor_*`, 317 · 5830b8d1… — idêntico;
    - tabelas, concessões, Vault, policies `legal_*` e drizzle: iguais às de 15h40.
- **Régua**:
  - **Pasta limpa do `35b954d0`: 129 arquivos, 1.966 testes = 1.936 + 30; `tsc` 0.** A base é o `main` `bd177501`, medido em pasta limpa: 127 / 1.936. Os 30 novos:
    - 2 no arame;
    - 9 nos contatos;
    - 6 nas ferramentas (o teste «só o dono» virou «é por pessoa»);
    - 9 no núcleo;
    - 4 nas rotinas.
  - O `main` não andou desde `bd177501`, então a árvore do merge é a do commit.
  - **24 mutações nas fronteiras, todas pegas.** Uma sobreviveu na primeira rodada: tirar a checagem da janela de 24 h da rotina. O teste só cobria quem nunca escreveu, caso que outra condição já barrava. Ganhou o caso de quem escreveu há dois dias e passou a ser pega.
  - Build ok; `routeTree` 0.
- **Não medido**:
  - o painel no navegador (a chave nova): só `tsc` e build. Medir pede o login do Gustavo no preview;
  - o payload real do cartão com e-mail (escrito pela documentação da Meta);
  - a IA de verdade seguindo as instruções novas.
- **Para o Gustavo**:
  1. Abrir o PR do ramo `theo-contatos`.
  2. Depois do merge, avisar para eu aplicar a 0071.
  3. Rodar o espelho do Obsidian.
