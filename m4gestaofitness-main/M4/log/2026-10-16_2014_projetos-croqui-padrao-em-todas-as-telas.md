---
data: 2026-10-16 20:14 UTC
titulo: /projetos — botão «Croqui» padrão em todas as telas; croqui genérico (/projetos/croqui) com adaptadores para Vila Prudente, Jabaquara, Santana, Mercês de dois andares e Shopping
estado: NÃO no main — ramo projetos-santana; no preview fixo
area: projetos
tipo: registro
---

- **Gustavo** — «gostei muito de uma coisa, esse botão de croqui eu quero como padrão do /projetos/».
- **Arquitetura** — as peças de desenho saíram do croqui da Mercês para `src/components/projetos/croqui/pecas.tsx` (com `EixoCroqui`: cada folha diz o y do topo; Mercês refatorada para usar). Formato comum + adaptadores em `src/lib/projetos/croquis.ts` (`croquiDe(p, v)`, `linkCroqui`): lote, contexto, implantação, folhas (térreo com `Elemento[]`, andares com o contorno) e as tabelas `numeros/medidas` de cada lib. Desenho em `CroquiGenerico.tsx`, rota `/projetos/croqui?p=&v=&volta=` (volta validada: só `/projetos/<slug>`). Botão `BotaoCroqui` nas 6 telas (VP, Jabaquara, Santana, MercesTela, Petrópolis, Mercês com subsolo → croqui próprio).
- **Por projeto** — VP: `versao(k)`, `loteDe`, `projecaoDe` com a fachada em `frente` (igual ao dxf.ts); Jabaquara: `elementosDe/projecaoDe`, contexto lote ofertado e córrego, RECUOS; Santana: lib espelhada em x (como no DXF), farmácia desenhada chanfrada (área = `areaFarmacia()`), rua lateral à esquerda, modo terreno só com implantação; Mercês 2 andares: `elementosDe/geometriaDe`; Shopping: o lote é o prédio, sem rua, Carrefour como contexto (só na implantação).
- **Conferido** — Chrome headless nos 6 croquis (VP portal-b-meio, Jabaquara, Santana e Santana terreno, Mercês Pharma, Shopping). Ajustes: o contexto saiu do enquadramento das plantas (o Carrefour encolhia o prédio); rótulo de área no centro de área (a média dos vértices caía na parede no L do Shopping).
- ⚠️ **Limites** — o generico não tem corte nem níveis numéricos (as libs só têm as alturas em texto, que vão na tabela); a VP não tem nome de rua na lib (fica «RUA»); texto da implantação do Shopping pequeno (enquadra o Carrefour).
- **Testes** — novo `croquis.test.ts` (5): todas as versões da VP montam; Jabaquara e Mercês com os mesmos elementos/projeção das libs; Santana espelhada com a área da farmácia; Shopping sem rua; nulos; link. Suíte: 133 / 2.013 (uma rodada antes teve 1 falha não identificada; a seguinte passou inteira).
- **Mercês** — o mezanino voltou ao original no commit anterior.
- ⏳ **Main** — espera autorização.
