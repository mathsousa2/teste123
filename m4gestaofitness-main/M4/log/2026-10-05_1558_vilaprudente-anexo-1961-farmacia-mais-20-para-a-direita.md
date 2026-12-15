---
data: 2026-10-05T15:58:04Z
titulo: Vila Prudente com o anexo 1.961 e farmácia +20 m² crescendo para a direita — 77 vagas, 15 motos, academia igual
estado: APLICADO E CONFERIDO, falta publicar
resumo: Versão anexo-farmacia-200 sobre terreno-1961; farmácia 14,47 × 13,85 m (200 m²) dentro da laje da academia; 7 vagas deitadas trocadas por 15 motos.
area: projetos
tipo: desenho
---

- **Pedido:** «se implantarmos esse terreno [Ibitirama 1.961] ao lado esquerdo do terreno e deixarmos a farmácia com + 20m2 como ficaria?», com print do /projetos/vilaprudente e da planta da matrícula.
- ⚠️ **«Esquerdo» × direita:** o print 3 mostrava a grama à direita do prédio, olhando da rua. Perguntei, e o Gustavo confirmou **direita, olhando da rua**, o mesmo lado de 30/09 e o que a matrícula indica.
- **De onde vêm os +20 m²:** a resposta foi «farmacia cresce para direita olhando de frente // academia acompanha a farmacia caso a farmacia passe a academia». **Porta da farmácia no centro da fachada da rua**, perguntada antes de desenhar, pela regra do recuo de pedestre.
- ⭐ **A academia não precisou acompanhar:** com a mesma frente (y 6,5) e o mesmo fundo (13,85 m), +20 m² são +1,44 m de largura. A farmácia fica com **14,47 × 13,85 m = 200,47 m²**, em x 11,97–26,44, e a laje da academia vai até x 27. Os andares ficam iguais (740 m² cada).
- **Custo em vagas:** a farmácia come as **7 vagas deitadas** da antiga pista (x 25–30, de y 5 a 20,4). Sobram 3,56 m até a pista nova (x 30): carro não cabe, moto sim. Ficaram **15 motos deitadas** (2,00 × 1,00 m) em x 28–30, de frente para a pista.
- **Medido (`contarVagas`, script fora do repo):** terreno-1961 84 total / 67 academia / 12 farmácia / 5 travadas / 0 motos → **anexo-farmacia-200 77 / 60 / 12 / 5 / 15 motos**. As sobreposições são as 6 que já existem em terreno-1961 (pilares dos fundos e os pilares de y 5,05 na calçada); nenhuma nova.
- **Código:** a versão `anexo-farmacia-200` fica em `src/lib/projetos/vilaprudente.ts`. Em `cena.ts`, a moto com w > h é desenhada deitada (antes só existia moto em pé). A página `/projetos/vilaprudenteanexo` abre nessa versão (primeira do seletor). Ramo **`vilaprudente-1961-farmacia20`**, a partir de `vilaprudente-1961-vp2` (55138c73), commit **668596b3**, worktree `.claude/worktrees/vp-1961-far20`.
- **Conferido:** `tsc --noEmit` limpo; vitest de `src/lib/projetos` 16/16; localhost:5181 com prints frontal, três quartos, aérea e planta (Chrome headless + CDP). A caixa de medidas mostra «Farmácia 14,47 × 13,85 m · 200 m²».
- ⚠️ **A worktree não tinha `.env`:** a página caía em «Missing Supabase environment variable(s)». Resolvido com um symlink para o `.env` do clone (ignorado pelo git, conteúdo não lido).
- ⚠️ **Pendente:** nada foi enviado ao GitHub nem publicado; o ramo é local e reversível (basta apagar). As linhas genéricas «recuo 6,43» da aérea e da caixa de medidas vêm de terreno-1961 e não foram revistas (pendência de 30/09).
