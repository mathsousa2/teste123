---
data: 2026-11-29T15:49:00Z
titulo: Care — catálogo GluteBuilder (21 produtos, 16 com 3D, logo)
estado: PREVIEW (ramo care-glutebuilder 077bea7c; preview 6c25bda2), 0133 APLICADA no banco, falta publicar
resumo: 21 máquinas do glute-builder.com com foto oficial e ficha; 3D de 16 vindo da biblioteca Precor do ECDESIGN (conferidos por render); 5 sem 3D; logo em marcas_logos
area: care
tipo: registro
---

#### Pedido
- **Gustavo** — print da Selectorized Hip Thrust Elite: «queria cadastrar essa marca no m4, tem o 3d das maquinas deles?»; depois «quero tudo da glute builder, tem mais de 16 modelos nao tem?» e «pode seguir, sissy roller entra também».

#### Fonte
- ⭐ **Lista e fichas**: `glute-builder.com/products.json` + bloco «Specifications» de cada página, lidos pelo Chrome dele (o curl leva 403 do antibot; não contornado). 31 itens no site; 21 são equipamento (anilhas, pads, elásticos, boné e camisetas ficaram fora).
- ⭐ **3D**: GluteBuilder é distribuída pela Precor; a biblioteca Precor do ECDESIGN5 tem 16 GLB da marca (`~/Downloads/ecdesign-precor/glb/Glutebuilder`, versão com winding corrigido: todos os materiais doubleSided). Render 3/4 de cada um comparado à foto do site: 16/16 batem, nenhum nome trocado.
- «Deadlift Elite» do ECDESIGN = «Deadlift / Bulgarian Squat Pro» do site (handle da página ainda é `deadlift-elite`).
- **Sem 3D (5)**: Selectorized Deadlift/Bulgarian Squat Pro (SDBS), Selectorized Dual 45 Hip Extension, Box Pro, Bench, Bulgarian Sissy Squat Roller. Ficam sem modelo; nada de outra marca no lugar (BootyBuilder é outra marca).

#### O que entrou
- **0133** (`drizzle/migrations/0133_care_produtos_glutebuilder.sql` + snapshot + journal; número conferido em `supabase_migrations.schema_migrations`: última era 0132). Marca GluteBuilder em musculação (pino seletor) e peso livre; modelos Selectorized / Plate Loaded / Acessórios; 21 produtos (`id = md5('glb:'||chave)`), 52 ligações a grupos musculares; linha `glutebuilder` em `marcas_logos`.
- **Medido depois de aplicar**: 21 produtos, 16 com `model_3d_url`, 0 sem grupo, 52 grupos (= soma esperada), 1 logo.
- **Arquivos**: `public/care/fotos/glb-*.webp` (21; fundo branco, ≤ 677 px, q82 via ffmpeg), `public/care/modelos-3d/glb-*.glb` (16; glTF-Transform 4.5.1 center --pivot below + optimize meshopt/WebP 1024; 250–920 KB), `public/marcas/glutebuilder-{claro,escuro}.png` (cabeçalho do site 600×62; escuro gerado: grafite → branco).
- ⚠️ Prefixo **`glb-`**, não `gb-`: `gb-*` já é de 4 produtos da Hammer Strength (msq, ct, j, shp).
- Logo só no banco, não em `LOGOS_MARCAS` do código: o teste `processarLogo.test.ts` amarra o registro em código à carga da 0096; marca nova pelo banco é o caminho previsto («marca nova do banco aparece»).

#### Medidas — onde o site não fecha (nas notas de cada produto)
- Selectorized Dual 45 Hip Extension: o site repete a ficha da Selectorized Hip Thrust Elite (193 × 160 × 145) — gravada assim, com ⚠️ «confirmar com a Precor».
- Selectorized 3D Multi Abductor Pro: o site repete a ficha da Selectorized Pendulum Kick Back (132 × 124 × 145); gravada a do 3D (177 × 74 × 145).
- Glute Press: cm com eixos trocados no site; gravado pelas polegadas (231 × 140 × 147). O 3D é menor (200 × 141 × 124) — talvez versão anterior.
- Pendulum Squat Pro: site diz «80 lb (363 kg)»; vale 363 kg.
- 3D Multi Abductor (plate) e Dual 45 Hip Extension (plate): 3D difere da ficha em largura/comprimento — anotado.

#### Pendências
- ⏳ Publicar no main só com «pode publicar». Até lá, no `main` os 21 aparecem no Care sem foto e sem 3D (arquivos ainda não servidos) — a 0133 é só acréscimo.
- ⏳ 3D das 5 sem modelo: gerar a partir das fotos (método do piloto Total Health) ou pedir à Precor.

#### Reversibilidade
- Arquivos: `git revert` do commit. Banco: os `delete` no cabeçalho da 0133 (só linhas da GluteBuilder; nenhum dado existente foi tocado).
