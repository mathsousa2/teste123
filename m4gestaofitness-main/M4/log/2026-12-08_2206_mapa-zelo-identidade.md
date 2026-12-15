---
data: 2026-12-08 22:06 UTC
titulo: Mapa da unidade do M4 Zelo na identidade — Claro 1 «planta de papel» e Escuro 1 «marinho», escolhidos pelo Gustavo entre 4 mockups
estado: NÃO no main — ramo rebranding-interno (f62d79ba no preview); aguarda «pode publicar»
resumo: planta sem neon/preto — funcionando neutra, manutenção ocre #E8C27A, parada terracota #A8452F/#E08B73; sem setores; paleta em src/lib/care/mapaPaleta.ts; suíte 170/2499
area: care
tipo: registro
---

- **Pedido (Gustavo, 08/12):**
  - O mapa estava «meio tech». Pediu mockups.
  - Regra: toda cor fora do manual tem de ser coerente com a paleta M4, sem fugir na tonalidade.
  - Lembrou que temos símbolos próprios.
  - Depois: «não quero que marque os setores», e pediu alternativas para o claro E para o escuro.
- **Mockups:** https://claude.ai/artifact/6GK5SLk3N7f5TYdYZiPe6r
  - Claro 1 (papel) e Claro 2 (blocos marinho).
  - Escuro 1 (marinho) e Escuro 2 (grafite).
  - Celular em lista nos dois modos.
  - Paleta e símbolos do kit (sistema 01/04/08/14, Zelo).
  - **Escolha dele: Claro 1 / Escuro 1.**
- **No código** (`src/routes/zelo.equipamentos.tsx`, MapView):
  - A paleta mora em `src/lib/care/mapaPaleta.ts`, em hex: o SVG é pintado por atributo e o arrasto lê e reescreve fill/stroke.
  - `useTelaEscura()` (Aparencia.tsx) acompanha o botão de tema e o automático.
  - As zonas só aparecem ao posicionar máquina e ao editar a planta.
  - Saiu «Verde = áreas de máquinas».
  - Fora do SVG, os estados usam os tokens do tema.
- **Medido:**
  - tsc limpo; 170 arquivos / 2.499 testes.
  - No preview, claro e escuro batem com o mockup; a troca de tema repinta sem recarregar; a seleção sai em verde no escuro.
  - Só cliquei e apertei Esc, sem mover máquina.
- **Erros do assistente:**
  1. Inventei um bloco «VESTIÁRIOS» no mockup. Ele apontou: «ali não é vestiário». Removido dos 4 mapas. A regra «não inventar entorno» já existia.
  2. A varredura de cor com `'src/**/*.tsx'` no `git grep` não casa `src/routes` sem `:(glob)`, e por isso o mapa (56 cores) escapou da primeira medição.
- **Reversibilidade:** é código no ramo, e voltar é reverter o commit. A paleta fica isolada num arquivo.
