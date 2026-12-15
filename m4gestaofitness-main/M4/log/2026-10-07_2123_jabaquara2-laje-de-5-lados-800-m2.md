---
data: 2026-10-07 21:23 UTC
titulo: Jabaquara 2 (/projetos/jabaquara2) — laje de 5 lados com 800,0 m² por andar; com 4 lados o máximo nos recuos é 746 m² (retângulo 505)
estado: NÃO no main nem no GitHub — ramo local projetos-jabaquara, aguardando a aprovação do Gustavo no localhost
resumo: medido nos recuos com a fachada em y 6,50: quadrilátero livre 746, paralelogramo 692, trapézio em esquadro 597, retângulo 505, pentágono até 855; escolhida a «A» (5 lados, 800 m²), em rota própria ao lado da de 7 lados
area: projetos
tipo: registro
---

- **Pergunta do Gustavo (07/10)**: forma o mais perto possível de quadrado/retângulo (4 lados) — dá sem perder área? Se perder, quanto.
- **Medição** (contorno dos recuos 5/3 m, fachada em y 6,50 = 903 m²; quadrilátero e pentágono de área máxima com vértices nos vértices do contorno convexo, por busca exaustiva):
  - 4 lados: quadrilátero livre **746 m²** (−54/andar; ângulos 57°–113°), paralelogramo frente/fundo paralelos à rua **692** (−108), trapézio com a lateral esquerda em esquadro **597** (−203), retângulo **505** (24,20 × 20,86; −295). Com a fachada em y 5,00: 772 e 725.
  - 5 lados: até **855 m²** — sem perda.
- **Escolha do Gustavo: «a»** (5 lados, 800 m²). Desenho: frente 31,02 (a mesma), direita 22,70 na linha dos 3 m da ofertada, fundo 21,19 na direção da linha dos 3 m da divisa de trás até (21,79; 33,81), chanfro 23,63 até a parede esquerda, esquerda 14,02 em x 2,25 (alinhada à recepção). **800,01 m²**; ângulos 90 / 112,6 / 84,8 / 128,3 / 124,2; folga mínima até as divisas 3,001 m. Com a parede esquerda presa em x 2,25 e o fundo paralelo à rua, o máximo de 5 lados era 718 — por isso o fundo segue o recuo de trás.
- **Código**: `jabaquara.ts` ganhou `VersaoJabaquara` («7lados» | «5lados»), `PROJECAO_5`, `projecaoDe/fundosDe/areaAndarDe/elementosDe/opcoesDe/areaConstruidaDe/contrapartidaDe`, e `numeros(v)`/`medidas(v)`; os pilares ganharam a linha y 30,15 na de 5 lados (a fileira de trás fica sob a laje). A de 7 lados ficou igual (teste compara `elementosDe("7lados")` com `ELEMENTOS`). `JabaquaraTela` recebe `versao`; rota nova `src/routes/projetos.jabaquara2.tsx` («Jabaquara 2 - 3D»). Na cena, cada aresta da laje leva o próprio comprimento, e a cota de fundo vai no canto mais fundo.
- **Medido**: tsc limpo; vitest 113 arquivos, **1.646 testes** (eram 1.642; +4); tela-teste = 0; capturas três quartos, aérea e planta da /projetos/jabaquara2.
- **Reversibilidade**: ramo local; a versão de 7 lados continua em /projetos/jabaquara.
