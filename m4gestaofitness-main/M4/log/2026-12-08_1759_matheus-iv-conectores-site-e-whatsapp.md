---
data: 2026-12-08 17:59 UTC
titulo: Conectores do Google pelo site (Meu perfil › Meus conectores) e pelo WhatsApp, no mesmo registro do app
estado: NO AR — main c6a2acb6, deploy Ready; tela conferida em produção (Agenda «Ligado», 5 «Desligado» com Conectar)
resumo: seção «Meus conectores» para quem está liberado no Matheus IV (17 itens nos grupos do app; 6 do Google ligam/desligam); comandos conectar meu gmail/…/tudo do google, meus conectores, desconectar o google; suíte 2.487→2.492
area: assessor
tipo: registro
---

- **Pedido** (Gustavo, 08/12): ligar os conectores sem o app, no site também, sincronizados com o app. Mockups 4UkAjP9hr8VacUvv3UnEXi (WhatsApp) e XdKtjzFGYcFW7m4AeRH2e6 (site, refeito com os 17 conectores depois de «mas e os outros conectores?»). «aprovado pode publicar direto».
- **Site**: `src/components/assessor/MeusConectores.tsx` + `src/lib/assessor/conectores.functions.ts`. Aparece no índice de Meu perfil só para quem `pessoaDoUsuario` aceita (perfil aprovado → celular → `assessor_numeros` ativo) — a mesma régua do app (`autenticar` foi partido em dois). `?secao=conectores` abre direto. Conectar abre aba nova (aberta no clique, recebe o link depois); status relê ao voltar o foco.
- **Grupos**: Google (6, ligam aqui), Mensagens/WhatsApp e Transporte/Uber «Funcionando», iPhone «Só no app do iPhone», Módulos da M4 «Em breve» (não existem nem no app).
- **WhatsApp** (`comandos-google.ts`, sem passar pela IA): conectar meu gmail / meus contatos / minhas tarefas / meu drive / minhas planilhas, conectar tudo do google, meus conectores, desconectar o google. «conectar minha agenda» segue no caminho antigo. Sem «com outra conta» (login público não configurado: a mensagem diz «chega em breve»).
- **State** `<pedido>.<cliente>.wa.<aleatório>`: pedido pelo WhatsApp → ao voltar do Google o Matheus IV confirma por lá («Pronto, o *Gmail* está conectado…»). «todos» = escopos dos seis, essencial só `openid` (pode desmarcar).
- Páginas de retorno do Google sem «volte ao app» (agora há três caminhos).
- **Reversível**: só código; sem migration, sem modelo da Meta. Desligar continua sendo a conta inteira.
- **Não medido**: um conectar de ponta a ponta (exige login no Google da pessoa — é dele). Suíte 2.487 → 2.492; `vite build` ok no worktree.
