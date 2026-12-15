---
data: 2026-10-18 07:22 UTC
titulo: Mercês — outorga onerosa conferida (fórmula do PDE art. 117, R$ 40.314 para 53 m²); pendente totem/portal/sinalização do subsolo; IPTU a calcular
estado: DECISÃO, nada implementado
resumo: C = (1.554 ÷ 1.607) × 1.573,15 × 1 × 0,5 = R$ 760,64/m² × 53 m² = R$ 40.314; incertezas: Fp nR 0,5 (lido no GeoSampa em 07/10, não reconferido no Quadro 6 vigente), área computável do projeto aprovado; pendências novas: totem à esquerda, portal de entrada e sinalização do subsolo no estilo Vila Prudente; IPTU sem cálculo ainda
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — «certeza que o cálculo de outorga onerosa está certo?».
- **Conferido (`src/lib/projetos/outorga.ts`, `merces.ts`)** — fórmula do PDE (Lei 16.050, art. 117): C = (At ÷ Ac) × V × Fs × Fp; total = C × (Ac − At × CA básico).
  - At = 1.554; Ac = 1.082 + 525 = 1.607; CA básico 1 ⇒ 53 m² acima.
  - V = R$ 1.573,15/m² (Quadro 14, face 049.115, data-base 01/01/2026, planilha SMUL baixada em 07/10); Fs = 1; Fp nR = 0,5 (GeoSampa, camada pde_fator_planejamento_nao_residencial, 07/10).
  - C = R$ 760,64/m² ⇒ **R$ 40.314**. A conta bate com a lei.
- ⚠️ **Incertezas, ditas a ele** — (1) o Fp 0,5 foi lido no GeoSampa e não reconferido contra o Quadro 6 vigente depois da revisão (Lei 17.975/2023); a busca de 18/10 não trouxe a tabela; (2) a área computável real depende do projeto aprovado (garagem fora; circulação, escadas e áreas técnicas podem sair do cômputo — se 53 m² saírem, a outorga zera); (3) o valor final é o da guia da Prefeitura.
- **Pendências novas** (Gustavo: «fica pendente totem ao lado esquerdo / portal de entrada / sinalização do subsolo inspirado em Vila Prudente»): totem na frente esquerda, portal de entrada e sinalização do subsolo, como na Vila Prudente. Nada feito.
- **IPTU** — ele perguntou se dá para calcular. Expliquei o método (valor venal do terreno pela Planta Genérica de Valores + construção pela tabela de padrão × área, alíquota não residencial com descontos/acréscimos por faixa) e os dados que faltam. Nada calculado.
