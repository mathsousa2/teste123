---
data: 2026-10-05T19:25:33Z
titulo: Petrópolis — altura do mezanino respondida e o modelo corrigido: as alturas saíam do chão de fora, não do piso da academia
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: Piso do mezanino na metade do pé-direito; livre embaixo = metade − 0,30; corrigidos 17 cm (mezanino) e 47 cm (pé-direito) no 3D.
area: projetos
tipo: correção
---

- **Pergunta:** «qual é a altura do chao até o mezanino?»
- **Resposta (regra do desenho):** piso do mezanino na metade do pé-direito, contado do piso da academia; laje de 30 cm. 8 m: piso +4,00, livre embaixo **3,70**, livre em cima 4,00. 9 m: +4,50, **4,20**, 4,50. 10 m: +5,00, **4,70**, 5,00.
- ⚠️ **Erro meu achado ao conferir:** a cena media as alturas do chão de fora, mas o piso da academia fica 17 cm acima (placa do lote). O mezanino aparecia 17 cm abaixo do que a caixa dizia. As paredes e a cobertura iam de 0 a H, com a laje da cobertura dentro de H, então o pé-direito livre real era H − 0,47. Corrigido: `PISO` = 0,17; mezanino em `PISO + H/2`; cobertura com o fundo em `PISO + H` (`HT = PISO + H + 0,30`); escada com os espelhos calculados sobre a altura relativa.
- ⚠️ **Texto errado na caixa de medidas:** dizia «pé-direito de 4,50 m em cima e embaixo», sem descontar a laje. Agora mostra três linhas: piso do mezanino, livre embaixo e livre em cima.
- **Medido:** `tsc` limpo; vitest de `src/lib/projetos` 22/22 (o caso do piso passou a conferir «Livre embaixo» = 4,20 e «Livre em cima» = 4,50 com 9 m); print da aérea no localhost:5182.
