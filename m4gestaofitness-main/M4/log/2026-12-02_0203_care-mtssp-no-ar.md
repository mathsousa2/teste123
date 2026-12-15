---
data: 2026-12-02 02:03 UTC
titulo: Care — MTSSP com os dois braços em repouso NO AR em 4412d7be; 0146 aplicada (nota na ficha)
estado: NO AR em 4412d7be (main); 0146_care_mtssp_bracos_repouso aplicada (supabase 20261202020139)
resumo: «pode publicar» do Gustavo; fast-forward do main; produção serve o GLB novo (410.760 bytes); nota gravada e conferida
area: care
tipo: registro
---

- Gustavo: «pode publicar». Push care-mtssp-bracos → main (fast-forward e944545b..4412d7be).
- Produção serve /care/modelos-3d/mtssp.glb com 410.760 bytes (o novo); conferido por curl.
- 0146 aplicada por apply_migration; nota conferida na linha a9683398.
- ⚠️ Colisão de número: o ramo care-ficha-tecnica (outra sessão) também tem uma 0146 (0146_care_ficha_tecnica_familias_ddl, já aplicada no banco em 20261202014424). Quando ele for ao main, renumerar a dele para 0147 (arquivo + snapshot + journal).
- Reversível: GLB anterior em e944545b; nota volta a null.
