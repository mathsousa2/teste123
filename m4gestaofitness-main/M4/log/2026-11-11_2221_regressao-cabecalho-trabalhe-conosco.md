---
data: 2026-11-11 22:21 UTC
titulo: Regressão minha — o «Trabalhe conosco» ficou colado porque o .m4l-cabeca saiu junto com o CSS dos módulos
estado: CORRIGIDO no ramo landing-marca (83ffa7db); no preview
resumo: Ao trocar os cartões de módulo pela seção modular, apaguei o bloco CSS inteiro e levei o .m4l-cabeca, ainda usado no Trabalhe conosco; devolvido e varrido.
area: infra
tipo: registro
---

- **O que o Gustavo viu** — print do «Trabalhe conosco» com título, texto e cartões encostados: «nao ficou muito proximo? uma coisa da outra?».
- ⚠️ **Erro meu — causa raiz:** na rodada da gestão modular cortei o CSS de «/* módulos» até «/* nossas academias» de uma vez. O `.m4l-cabeca` (título à esquerda, texto à direita, `margin-bottom` antes do conteúdo) morava ali e **ainda era usado** pelo «Trabalhe conosco». Sem ele: uma coluna só e zero espaço antes dos cartões. As capturas que tirei depois focaram a seção mexida, não as outras.
- **Correção** — `.m4l-cabeca` devolvido antes do bloco do «Trabalhe conosco».
- ⭐ **A pergunta «quantas outras têm a mesma forma?»** — varredura: toda classe usada em `PaginaEntrada.tsx` e `MarcaM4.tsx` tem regra em `landing.css`/`marca.css` → **zero** faltando.
- ⭐ **Lição** — ao apagar um bloco de CSS, varrer as classes usadas contra as definidas (o `tsc` não vê CSS) e tirar captura da página INTEIRA, não só da seção mexida.
- **Medições** — build na pasta limpa = sucesso; captura CDP 1440 px do «Trabalhe conosco» conferida (duas colunas no cabeçalho, espaço antes dos cartões).
