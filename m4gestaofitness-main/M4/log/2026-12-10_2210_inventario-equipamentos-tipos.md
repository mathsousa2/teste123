---
data: 2026-12-10 22:10 UTC
titulo: Inventário da unidade em /<marca>/<unidade>/inventario/equipamentos; equipamento cobre treino, climatização, informática, controle de acesso, som e imagem e infraestrutura
estado: DECISÃO, nada implementado
resumo: tipos separados (controle de acesso NÃO junta com informática); peso livre em /inventario/equipamentos/peso-livre; numeração da peça ainda aberta (recomendei sequência única por unidade)
area: care
tipo: registro
---

- **Gustavo, 10/12**: «que tal a unidade ter um /inventario/equipamentos/»; depois: «peso livre também são equipamentos, será que não era melhor incluir em /inventario/equipamentos/pesolivre/?»; depois trouxe climatização, informática, controle de acesso, som e imagem, infraestrutura como equipamentos; perguntou se juntava controle de acesso com informática; eu recomendei separar (assistência diferente, integração com o EVO, catraca parada trava a entrada); ele: «ta ok».
- **Fica**: Catálogo M4 › Equipamentos › Treino (Musculação com peso livre · Cardio) · Climatização (BTUs, PMOC) · Informática (usuário, garantia) · Controle de acesso (integração EVO) · Som e imagem · Infraestrutura. Campos próprios = ficha do tipo, não if por tipo.
- **Rotas**: /gavioes/riodaspedras/inventario (resumo) · /inventario/equipamentos (abas: com número · peso livre) · /inventario/equipamentos/peso-livre · /inventario/equipamentos/<n> (QR). Hífen em «peso-livre» foi ajuste meu.
- ⚠️ **Aberto**: numeração (sequência única por unidade, recomendada, × por tipo com o tipo no endereço).
- **Reversível**: nada no banco.
