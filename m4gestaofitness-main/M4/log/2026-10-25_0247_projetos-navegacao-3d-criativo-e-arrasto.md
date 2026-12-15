---
data: 2026-10-25 02:47 UTC
titulo: Projetos/Mercês — navegação 3D em 5 modos (Livre padrão, Criativo com boneco e mira no editor) e arrasto de 183 → 32 ms no pior quadro
estado: NÃO no main ao gravar — ramo projetos-navegacao-3d, publicado em seguida por fast-forward com «pode publicar»
resumo: OrbitControls puro trocado por src/lib/projetos/navegacao3d.ts (Livre/Órbita/Mapa/Criativo/Voo) + boneco3d.ts (Steve 1,80 m, gravidade, degrau 0,60, colisão, voo 2× espaço); arrasto: pior quadro 183 → 32 ms, React 1.265 → 359 ms, shaders 1.420 → 421 ms (perfil CDP, 2,4 s de arrasto)
area: projetos
tipo: registro
---

#### O pedido
- Gustavo, 24/10: «a movimentação do 3D em projetos está ruim, o que você sugere… faça 3 sugestões em localhost». Depois: «tente cruzar os modos», «faz um modo igual o Minecraft criativo», «não é assim, eu tô falando de também ter um comportamento do boneco e não apenas de câmera», «tirar o + do meio e deixar que ele atravesse paredes quando estiver no modo voo», «por que quando chego próximo das máquinas trava», «vamos precisar do + … para selecionar melhor as máquinas em editar o layout», «pode publicar, só analise e faça testes você mesmo porque ao arrastar está dando umas travas».

#### O que entrou (só a Mercês com subsolo — `MercesSubsoloTela`/`subsolo/cena.ts`)
- **Causa do «ruim»**: OrbitControls padrão girava em volta de ponto fixo no meio do terreno e a roda só aproximava rumo a ele, parando perto (minDistance).
- `src/lib/projetos/navegacao3d.ts` — seletor no canto do 3D (localStorage `m4:projetos:navegacao:2`), cinco modos:
  - ⭐ **Livre (padrão)**: arrastar desliza o chão; botão direito/⌥ gira no ponto sob o cursor; WASD anda (velocidade proporcional à distância), E/Q sobem/descem; roda aproxima no cursor e, encostada no alvo, segue entrando; duplo clique centraliza.
  - **Órbita** (pivô sob o cursor, zoomToCursor), **Mapa** (estilo Google Maps, Q/E giram 15°), **Voo** (mouse aponta, WASD na direção do olhar, E/Q).
  - **Criativo**: pointer lock; `src/lib/projetos/boneco3d.ts` com o corpo do Steve (32 px = 1,80 m, camisa #1f8a4c), olho 1,62, gravidade 28 m/s², pulo 8,4 m/s (~1,25 m), sobe degrau ≤ 0,60, colisão por raios contra malhas visíveis, espaço 2× voa (voando atravessa parede/teto; o piso ainda segura e pousar com Shift desliga o voo), W 2× corre (FOV ×1,15), Shift agacha (olho 1,27), V/F5 alterna 1ª pessoa/costas/frente. Velocidades do jogo: 4,317 / 5,612 / 10,92 / 21,78 m/s.
- **Mira no editor de layout** (só Criativo + editando + mouse preso): `mirar()` do editor usa o centro da tela quando travado, então clicar/arrastar/anel/colocar valem na mira; a máquina sob a mira acende em âmbar com nome e distância; segurar e arrastar carrega (roda gira 15°); barra de itens (mão vazia + 8 recentes de `m4-layout:recentes`), roda troca, com modelo na mão cada clique no piso coloca. Novos ganchos em `OpcoesCena`: `aoMira`, `aoRoda`, `aoSegurar`; `layout.segurar(k)`; `layout.quadro()` chamado pelo loop.

#### Medições
- ⭐ **Triângulos das máquinas**: 6 GLB amostrados (Nautilus) de 7.416 a 82.118, mediana 22.451. Sem BVH, cada raio testa um por um → perto de máquinas o boneco fazia ~1 milhão de testes/quadro. Correção: peça com > 1.500 triângulos e < 6 m colide pela caixa (proxy de 12 triângulos); o prédio segue exato. Mira testa 1 quadro em 4.
- ⭐ **Arrasto (perfil de CPU via CDP, Chrome headed com playwright-core, 150 movimentos em 2,4 s, modo Livre, convidado)**: pior quadro 183,3 → 32,4 ms; p95 32,5 → 17,6 ms; jsxDEV 1.265 → 359 ms; getParameters+getProgram 1.420 → 421 ms. Causas (todas ANTERIORES a esta sessão, no editor de 19–20/10):
  - `linhaEm` criava `LineBasicMaterial`/`LineDashedMaterial` novo a cada chamada e `limparExtras` só descartava a geometria → programa do shader reavaliado a cada movimento + vazamento. Agora um material por cor/traço (`matLinha`) e `matGuia` único.
  - `colorir()` refazia todos os contornos de obstáculos a cada movimento; agora só quando muda `editando|vista` (`desenharObstaculos`).
  - `ANEL.destacar()` fazia `mat.needsUpdate = true` a cada `colorir()`; trocar uma textura por outra não precisa.
  - `aoArrastar` (folgas ao vivo) re-renderizava a tela inteira no React a cada movimento; agora no máximo a cada 100 ms.
- O resto de getProgram (~200 ms) é do `renderTransmissionPass` (vidro `MeshPhysicalMaterial` com `transmission: 0.35`): custo fixo de todo quadro, não do arrasto. ⏳ não mexido.
- ⚠️ **30 quadros/s fixos em qualquer modo e vista, mesmo parado e sem sombra** (experimento `?exp=t|s|ts|o`, removido antes do commit): o Mac estava na **bateria a 19%** (`pmset -g batt`) — a Economia de Energia do Chrome limita a 30 fps abaixo de 20%. Não é a cena. Medir fluidez com o Mac na tomada.
- **Pasta limpa** (`git archive 1e0bb1bd`, `bun install --frozen-lockfile`): `tsc` limpo; **136 arquivos, 2.051 testes** passando (o CLAUDE.md ainda cita 129/1.966 de 08/10 — base velha, não comparável); `vite build` ok; `tela-teste` no routeTree = 0.

#### ⚠️ Erros meus
- Na primeira proposta da mira escrevi «A/B/C» só em texto; o Gustavo procurou no localhost («não estou vendo nada de a/b/c»). Quando o padrão da conversa é «em localhost», proposta é construída, não descrita.
- O primeiro «Criativo» era só câmera (voo livre); ele queria corpo com física («não apenas de câmera»). Perguntar «boneco ou câmera?» teria poupado uma volta.
- Entreguei quatro rodadas dizendo «não testei ao vivo» antes de montar o teste automatizado; o teste com playwright-core + perfil CDP levou minutos e achou os quatro defeitos do arrasto. Medir antes de entregar.

#### Pendências e limites
- Só a Mercês com subsolo usa a navegação nova; Jabaquara, Santana, Vila Prudente, Petrópolis e a Mercês antiga seguem no OrbitControls puro.
- O pointer lock não funciona no Chrome automatizado: o arrasto com a mira (Criativo travado) não foi medido, só o caminho comum do editor, que é o mesmo código.
- Com o mouse preso, o menu do botão direito abre na posição antiga do cursor.
- Boneco atravessa nada a pé, mas colide com a CAIXA das máquinas (para um pouco antes do metal) e pisa em máquina baixa (< 0,60).
- Reversibilidade: total — tudo é código de cliente; voltar = reverter os commits do ramo (nenhum dado, banco ou migration).
