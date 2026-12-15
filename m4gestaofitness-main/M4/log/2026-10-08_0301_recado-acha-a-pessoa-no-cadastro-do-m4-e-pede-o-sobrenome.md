---
data: 2026-10-08 03:01 UTC
titulo: O recado do Théo acha a pessoa no cadastro do M4 (perfis aprovados com telefone) e, na dúvida, pede o sobrenome; 6 contatos hoje, Eric e Leila não estão entre eles; 121 / 1.828 = 1.824 + 4
estado: NÃO no main — ramo theo-pendencias (48fd9fbe + CLAUDE.md §1 + este registro), empilhado sobre assessor-theo; nenhuma migration nova
resumo: contatos para recado = profiles aprovados e não arquivados com telefone + números ativos do Théo, dedupe por telefone; receber ≠ falar; dois com o mesmo primeiro nome → pede sobrenome; nome inteiro igual → final do telefone; o «sim» mostra o final de cada um
area: integracao
tipo: registro
---

- **Pedido do Gustavo (08/10)**: «não é mais fácil ele usar a base de cadastros do próprio M4, que já tem números registrados? E, no caso de dúvida por ter outra pessoa com o mesmo nome, ele pergunta o sobrenome pra confirmar».
- **Medido antes de mexer** (só contagens; nenhum nome ou número entrou na conversa):
  - A única tabela de pessoas com telefone no M4 é **`profiles.phone`**: 10 de 16 perfis têm telefone, os 10 no formato 55, todos distintos, e **só 1 verificado** (`phone_verified_at`).
    - As demais colunas de telefone são do próprio assessor ou do Care (`care_access_requests` 12, `care_wa_debug` 3).
    - As tabelas `evo_*` trazem alunos e pagamentos; não há telefone de funcionário.
  - Por estado: 8 aprovados e não arquivados, 6 com telefone; o resto está negado, suspenso, pendente ou arquivado.
  - **Os 6 viram contato**: todos com nome e sobrenome, nenhum primeiro nome repetido.
  - **Eric e Leila não estão entre os perfis aprovados** (0 com e 0 sem telefone). O exemplo dele só funciona quando os dois forem usuários do M4 com telefone, ou estiverem na lista do Théo.
- **Decisão minha, dita na resposta**: o cadastro do M4 vira a lista de quem **RECEBE** recado; quem **FALA** com o Théo continua sendo só a lista dele.
  - *Porquê*: se todo perfil aprovado pudesse falar com o Théo, um usuário novo do M4 ganharia acesso, pelo WhatsApp, à agenda do dono (no papel de equipe, ocupado e livre). Isso é decisão de acesso, não de conveniência.
  - O webhook continua ignorando, sem responder, número que não está na lista do Théo. Se alguém do cadastro responder ao recado, o Théo não responde.
- **O que mudou** (`48fd9fbe`):
  - **`contatosParaRecado`**: números ativos do Théo + perfis `approved`, sem `archived_at`, com `phone` de 10 a 15 dígitos e com nome.
    - Um registro por telefone; com e sem o nono dígito contam como o mesmo (`variantesTelefone`).
    - Quando o telefone está nas duas listas, vale o nome da lista do Théo, porque foi o dono quem o escreveu.
  - **`destinoDe`**: aceita quem é do Théo ou do cadastro, procura a janela de 24 h pelas variantes do telefone e devolve `null` quando a pessoa saiu dos contatos (arquivada, desativada, sem telefone). Também serve às rotinas (`destinoRecado`), então o recado agendado chega a quem só está no cadastro.
  - **Nome** (`acharDestinatarios`):
    - o primeiro nome tem de ser igual, e cada parte a mais aparece na ordem («Leila Silva» acha «Leila Prado da Silva»), sem acento e sem «de/da/do»;
    - **dois com o mesmo primeiro nome → erro que pede o SOBRENOME**; a instrução do modelo é perguntar («Tenho duas Leilas aqui: qual o sobrenome?») e nunca escolher;
    - nome inteiro igual em dois cadastros → pede o final do telefone, e «Eric Souza 0099» desempata.
  - **O resumo do «sim» mostra o final do telefone de cada um**: «Recado para Leila Prado (final 0011) e Ana (final 0013)».
    - *Porquê*: o telefone do cadastro é declarado pela pessoa (1 de 10 verificado), e o «sim» é o último momento para ver que o número é o certo.
    - O modelo nunca vê a lista inteira, só os candidatos daquele nome.
  - **Painel**: o subtítulo de «Quem pode usar» explica que o recado vai também a quem está aprovado no M4 com telefone, sem poder conversar com o assessor.
- **Régua**:
  - **Pasta limpa do `48fd9fbe`: 121 / 121 arquivos, 1.828 testes = 1.824 + 4; `tsc` 0.** No assessor: 200 → 204.
    - +3 testes do nome: sobrenome que desempata, cadastros de nome igual com o final do telefone, a mesma pessoa dita duas vezes;
    - +1 teste da rotina: quem só está no cadastro recebe pelo template;
    - o teste da ambiguidade foi reescrito, sem mudar a contagem.
  - **Mutação**: fiz o casamento ignorar o sobrenome e 1 teste quebrou, o dele. Restaurado.
  - **Worktree**: build ok, nada de servidor no pacote do navegador, `routeTree` com 0 `tela-teste`, porteira 0.
  - **Sem migration**: as impressões digitais não mudam por isto.
- **Não medido**: o modelo de verdade perguntando o sobrenome. Sem chave, a primeira conversa é o teste.
- **Fica dito**:
  - Mandar a quem nunca escreveu ao número do Théo depende do template `m4_recado` aprovado. A Meta pede que a pessoa tenha aceitado receber mensagens da empresa; quem pôs o telefone no próprio cadastro do M4 é o caso mais defensável, mas a regra é da Meta, não nossa.
  - Sugestão de corpo do template, agora que o destinatário pode não conhecer o Théo: «Recado de {{1}}: {{2}} — aviso automático do Théo, o assessor do M4. Para responder, fale com {{1}}.»
- **Reversibilidade**: porta. Voltar à lista do Théo é trocar `contatosParaRecado` pela consulta antiga; nenhum dado mudou.
