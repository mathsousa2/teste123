---
data: 2026-11-27 04:55 UTC
titulo: Santana academia NO AR — main 61351a93 (/projetos/santana 48 vagas + /projetos/santana-ramal «vagas de frente» 75)
estado: NO AR em 61351a93
resumo: «pode publicar essa versão /projetos/santana» → push fast-forward fc329eb0..61351a93; produção conferida no DOM duas vezes (Térreo — academia 1.155 m², Vagas 48, sem petshop)
area: projetos
tipo: registro
---

- Autorização (27/11): «pode publicar essa versao /projetos/santana».
- Push fast-forward do ramo `projetos-santana-academia` ao `main` (fc329eb0 → 61351a93), sem merge; o `main` não tinha andado desde o corte do ramo. Pasta limpa do 7e75df6d (código idêntico): tsc limpo, 145 arquivos / 2.109 testes; zero `tela-teste`.
- Foi junto a rota alternativa `/projetos/santana-ramal` («Santana · vagas de frente», 75 vagas), que vive no mesmo ramo — link à parte, não substitui a principal. Avisado.
- Produção conferida pelo Chrome (aba nova, leitura repetida): título «Santana», «Térreo — academia 1.155 m²», «Vagas 48», nenhum «petshop»; x-vercel-id gru1.
- ⚠️ Erro meu de método: `"$H:refs/heads/main"` no zsh virou `$H` + modificador `:r` → refspec inválido (nada foi enviado); refeito com o sha literal. Usar `${H}:refs/…`.
- Este registro fica no ramo (não empurrado ao main, para não gerar outro deploy sem pedido).
- Reversibilidade: `git push origin fc329eb0:refs/heads/main` exigiria --force (reescrever); o caminho normal é um commit de reversão, que também é publicar — só com autorização.
