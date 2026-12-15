---
data: 2026-09-30T00:03:00Z
titulo: Ramo projetos-sessao-local conferido logado no preview — aviso não voltou em 3,5 min
estado: APLICADO E CONFERIDO, falta publicar
---

- **Complementa `2026-09-29_2239_vilaprudente2-aviso-de-falha-logado-e-rotas-de-projeto-com-getsession.md`.**
- **Conferido pelo Gustavo, por prints**, em `m4-repo-git-projetos-sessao-local-m4-gestao-fitness.vercel.app/projetos/vilaprudente2`:
  - **20h53, sem login no preview**: abriu como convidado, sem aviso. Esse teste não prova nada, porque sem sessão o aviso nunca apareceu.
  - Entrou pelo `/hub` do preview. O primeiro endereço foi colado com um ponto no fim (`vilaprudente2.`) e deu 404.
  - **20h58, logado**: aparecem o rail e o «← Hub», então `ehConvidado()` leu a sessão e não estourou o prazo.
  - ⭐ **21h02, a mesma aba parada ~3,5 min**: modelo inteiro, **sem o aviso** «Alguma coisa não foi bem». Outra aba do M4 (Hub) estava aberta.
- ⚠️ **Limite**: um teste só. O aviso original pode ter sido intermitente, e a outra aba desta vez era o Hub, não um segundo Vila Prudente.
- ⚠️ **Pendente**: abrir o PR de `projetos-sessao-local` (`61b84fe3`) e fazer o merge. Publicar é decisão do Gustavo. Remover a regra `Read(~/Library/Application Support/Google/Chrome/**)`.
- ⚠️ **Erro meu registrado**: na mensagem com os passos, deixei o endereço colado a um ponto final, e o Gustavo copiou junto. Endereço para copiar vai em bloco de código.
