---
data: 2026-10-07 21:45 UTC
titulo: O assessor sai do Finance e vai para M4 → Conta — seção «Assessor do WhatsApp» na /conta, só para admin; o endereço antigo redireciona; o retorno do Google cai lá
estado: NÃO no main — ramo assessor-na-conta, sem push
resumo: a tela do assessor estava em Finance → Integração (erro meu de lugar: o assessor é do M4 inteiro); agora é uma seção da /conta (índice à esquerda, cartões rounded-2xl), visível só a quem tem isAdmin; /finance/integracao-assessor vira redirect para /conta?secao=assessor levando o ?google=; textos do WhatsApp e CLAUDE.md §5 apontam o caminho novo; suíte igual (119 / 1.779), tsc 0, build ok
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**, ao ver a tela no ar: «por que a tela de assessor está no finance??? finance é o financeiro, assessor deve estar no m4». Depois, quando perguntei onde dentro do M4: «m4 > conta https://m4gestaofitness.com.br/conta».
- ⚠️ **Erro meu, de lugar**: pus a tela no menu «Integração» do Finance porque já havia ali uma seção de administrador do app (EVO, banco). O próprio código da `/configuracoes` diz que essas telas de `admin_app` estão no Finance de passagem e são do M4. Eu segui o caminho pronto em vez do plano escrito.
  - Ofereci Configurações ou uma página própria no hub; ele recusou a pergunta e escolheu a Conta.
  - Na Conta faz sentido: quem conecta é a conta Google DELE.
- **O que mudou**:
  - **`/conta`** ganha a seção «Assessor do WhatsApp» (ícone `MessageCircle`) no índice, **só quando `profile.isAdmin`**. Quem não administra não a vê, e o link direto cai em «Meus módulos». As funções do painel já conferiam `admin` no servidor.
  - **A `/conta` aceita `?secao=assessor`** (abre direto na seção) e **`?google=`** (o aviso do retorno da conexão, uma vez; depois a URL é limpa).
  - **`PainelAssessor.tsx`**: os blocos agora seguem as seções da `/conta` (`rounded-2xl border bg-card p-5 sm:p-6`, título `font-display text-sm uppercase`). Ganha `SecaoAssessor`, que busca o painel e trata carregando e erro.
  - **`/finance/integracao-assessor`** vira só redirect para `/conta?secao=assessor`, levando o `?google=` se vier, para quem guardou o link.
  - **O retorno do Google** (`assessor-google-retorno`) agora volta para `/conta?secao=assessor&google=…`. A URI de redirecionamento cadastrada no Google não muda: ela é a da rota da API.
  - **Saem o item do menu do Finance** (`registry.ts`) e o ícone `MessageCircle` do `AppShell` que eu tinha acrescentado.
  - **As duas frases que o assessor manda pelo WhatsApp** («a agenda não está conectada», «perdi o acesso») e o CLAUDE.md §5 agora dizem «M4 → Conta → Assessor do WhatsApp».
- **Régua**: `tsc` 0; worktree com 119 arquivos · 1.779 testes (igual ao `main`, nenhum teste mudou); build ok; o `routeTree` não mudou (as rotas são as mesmas).
- **Não medido**: a seção renderizada. Ela precisa de login de admin, então a leitura é pelo Chrome do Gustavo depois do merge, duas leituras e uma captura depois do splash. A 390 px também não foi medida.
- **Reversibilidade**: porta. É só tela e rota, sem banco.
