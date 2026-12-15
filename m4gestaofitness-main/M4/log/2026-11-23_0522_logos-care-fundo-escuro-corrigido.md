---
data: 2026-11-23
titulo: Logos no Care sumiam no fundo escuro — corrigido e conferido em produção (36aaa794)
estado: publicado (main 36aaa794); conferido no DOM da produção logado
resumo: o Care é escuro sem a classe .dark; LogoMarca escolhia a versão clara; agora mede a cor do fundo atrás do logo (rgb/oklch/lab/color) e escolhe a versão
area: care, marcas
tipo: bug
---

- **Achado por mim e pelo Gustavo** logo depois de publicar a1ec5f84: na grade de Máquinas, Hammer quase invisível e Total Health só com o vermelho.
- **Causa medida no DOM da produção:** `<html>` e `<body>` sem classe; body `rgb(20,18,15)`, cartão `rgb(20,21,24)`. O `dark:` do Tailwind nunca ligava, então valia a versão para fundo claro.
- **Correção (36aaa794):** `fundoAtras()` sobe pelos pais até um fundo com alfa > 0,5 e mede a claridade (`claridade()` lê rgb/rgba, oklch, oklab, lab, lch, color()); refaz a medida se o `<html>` mudar de classe/tema. +1 arquivo, +2 testes. Pasta limpa: 141 / 2078.
- **Medido em produção (logado, aba Máquinas):** chunk `LogoMarca-C4D6NWZS.js` com o código novo; as 4 marcas na tela usam `*-escuro.*`, uma imagem visível por logo; captura de tela confirma.
- ⚠️ **Erro meu de método:** procurei o trecho novo com aspas duplas, mas o build usa crases — a primeira busca deu «não está no ar» sem ser verdade; e o nome do chunk na Vercel difere do da pasta limpa (404 no nome local não prova nada).
- **Reversibilidade:** revert do commit.
