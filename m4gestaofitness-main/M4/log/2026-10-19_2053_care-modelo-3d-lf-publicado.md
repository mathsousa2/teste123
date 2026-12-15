---
data: 2026-10-19
titulo: 3D oficial LF/Hammer no ar — main 986d97ad, migrations 0077 e 0078 aplicadas; 69 produtos ganharam 3D
estado: NO AR em 986d97ad (main) + 0077 e 0078 aplicadas em mfksixaunpfmzbhfwqqq
resumo: com «pode publicar», main e5ab704f→986d97ad (fast-forward, 67 GLB), conferidos os 67 com 200 em produção; depois 0077 (21 HS Select) e 0078 (48); Care com 312 produtos com 3D, só 8 LF/Hammer sem
area: care
tipo: registro
---

- **Ordem:** primeiro o push do `main` (fast-forward `e5ab704f..986d97ad`). Esperei até os 67 GLB novos responderem 200 em m4gestaofitness.com.br (`x-vercel-id` gru1); `hs-le` e `mtsle` batem byte a byte com o commit. Só então apliquei a 0077 e a 0078 pelo MCP.
- **Banco depois:** HS Select 22/22 (21 + o HS-CP da 0074); HS-LE → `hs-le.glb` e LUTA → `mtsle.glb`, que eram os casos da tela do Gustavo; 312 produtos com 3D; 8 LF/Hammer sem 3D (FW-DB, O-BWS e SS-HAB só têm 2D; HDU-HRACK/2/3, HDU-PDS e HDU-PTS não estão na biblioteca). `schema_migrations` termina em 0078.
- **Reversível:** o `update … set model_3d_url = null …` está no cabeçalho de cada migration, pelos ids.
- **Pendente:** os 8 acima (pedir ao Eder); conferir na ficha as equivalências da 0078 (LUTA, LBR-UB, ELT-ADJN, HDU-ADJ/MAB, HDU-CCORDAP, ISP 4×8); o cadastro do HDU-CCORDAP-72S repete os 155 cm do 42.
