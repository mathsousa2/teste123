---
data: 2026-10-18 07:13 UTC
titulo: Mercês — guarda-corpo das escadas corrigido (vidro com bordas verticais; meio da U com um por lance) e publicação do pacote de 16–18/10 no main
estado: NO AR — main (ver hash do push no commit seguinte deste ramo)
resumo: no meio da escada em U havia um vidro só, de +1,25 a +2,50, que cruzava os degraus; os vidros dos lances eram caixas de 1 m inclinadas (bordas deitadas); agora guardaLance() faz paralelogramo com bordas verticais (0,10 a 1,05 acima dos degraus) + corrimão, nas escadas do mezanino e do subsolo; publicado com «pode publicar»
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — mandou dois prints da escada do mezanino, sem texto, logo depois de «pode publicar». Antes de publicar, gerei o mesmo ângulo aqui.
- ⚠️ **Erros meus**, os dois em `cena.ts`:
  1. No meio da U havia **um vidro só**, de +1,25 (borda) a +2,50 (patamar), que não acompanhava nenhum dos lances e atravessava os degraus.
  2. Os vidros dos lances eram caixas de 1,00 m inclinadas junto com o lance: as bordas ficavam deitadas e o vidro parecia torto. O mesmo acontecia na escada do subsolo.
- **Correção** — `guardaLance()`: um paralelogramo no plano x = const, com as bordas verticais, de 0,10 a 1,05 acima da linha dos degraus, mais o corrimão por cima. No meio da U, um guarda-corpo por lance. Usado nas duas escadas. Conferido por foto do 3D, de dois ângulos.
- **Publicação** — «pode publicar» (com «deixa registrado laje protendida sem vigas, depois vemos o que fazemos»). O main estava em `42683c2e`, ancestral do ramo: push fast-forward. Vai junto tudo de 16–18/10:
  - recepção e núcleo do GLB v6;
  - mezanino em L de 525 m² com as salas, corredor de 2,00 e passagem;
  - escada do mezanino em U de 1,50, no meio da fachada;
  - recepção menor, com o núcleo a 30 cm da catraca;
  - pilares do subsolo em x 9,00 · 18,10 · 25,00 e passagem de 4,60;
  - núcleo do Atual dentro da fileira: **58 vagas (Atual) e 69 + 11 (Ampliado)**;
  - paredes alvenaria/drywall; lajes protendidas sem vigas.
  - ⚠️ Inclui a troca vestiários × fitness no mezanino, que ele ainda não aprovou com palavras; viu no preview antes de mandar publicar.
- **Conferido antes do push** — pasta limpa (`git archive` + `bun install --frozen-lockfile`): 133 arquivos, 2.017 testes passando; `tsc` limpo; `routeTree.gen.ts` sem tela-teste.
