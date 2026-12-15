---
data: 2026-12-10 23:48 UTC
titulo: 0215+0216 aplicadas: care_categorias (árvore) e care_product_categorias (principal + «responde também por»); 1.943 de 1.945 classificados; PDF de revisão
estado: APLICADO NO BANCO (compartilhado com produção), migrations no ramo configuracoes-nova (8339fdfe, 4e091cf4), NADA no main
resumo: máquinas 1.203 · bancos 246 · racks 133 · peso-livre 79 · armazenamento 99 · cardio 169 · funcional 13 · pilates 1 · sem categoria 2; 24 respondem por duas; aditivo, reversível por drop
area: care
tipo: registro
---

- **Gustavo, 10/12**: «Universe normalmente é conjugado suporte + cross over + agachamento livre… tem variações»; «tem que ter também um campo no banco para máquinas conjugadas que possuem 2 funções como cross over e smith e nesse caso ela responde pelas 2»; «sim estão boas as sugestões pode seguir»; «pode seguir e quando acabar gere um pdf com as classificações».
- **Banco**: care_categorias (slug = caminho, controle peca/quantidade/NULL; lutas/funcional/pilates NULL até decidir aparelhos × acessórios) e care_product_categorias (PK produto+categoria, índice único parcial «uma principal»). RLS nas duas, revoke de public/anon, policies iguais às de care_products (care_can_see_catalog / care_can_edit_catalog). care_products.sector e is_conjugated intactos.
- **Medido depois**: 1.945 produtos, 1.943 com principal, 2 sem (Suporte para Celular / para Halteres, setor cardio); 24 secundárias. schema_migrations: 0215 (20261210234350) e 0216.
- **Fotos conferidas**: Rack Personal MD15 = half rack; Power Personal = half rack + banco; Universe Wall 2/3 DAP = polia dupla + prateleiras (principal máquinas); Universe Wall 1/3 Storage = prateleiras + barra (principal armazenamento, também racks); Agachamento Livre Le Forzz = LFI-021 squat rack.
- ⚠️ **Erros meus**: (1) regra «puxador» pegou 54 puxadas altas (máquinas) — vi na consulta prévia e restringi ao setor peso_livre antes de gravar; (2) na 0215 «Componente de Anilheiro para Banco de Supino» foi para bancos e as Universe Storage para racks — corrigido na 0216; (3) o PDF saiu com total 1.886 por contar o peso livre condensado como 20 — corrigido para 79 antes de entregar.
- **PDF**: ~/Downloads/M4 — Classificação dos equipamentos do catálogo (10-12-2026).pdf (13 páginas; máquinas e cardio só por marca).
- **Reversível**: drop das duas tabelas; nada existente foi alterado.
