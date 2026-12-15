---
data: 2026-10-20T00:26:00Z
titulo: Nautilus do ECDESIGN ligada ao Care — 133 produtos, 131 GLB e a 0080 no ramo local care-nautilus-ecdesign (d74e4a01), sem push
estado: PREPARADO, falta publicar (ramo só local; 0080 NÃO aplicada)
---

- **Pedido:** "ligue e prepare a publicação". Depois disso: "você tem autonomia total … só não realize nenhum post". Por isso não houve push no main, nem avanço do preview, nem apply_migration.
- ⭐ **Vínculo:** 133 dos 143 Nautilus sem 3D no Care foram ligados a arquivos do ECDESIGN.
  - A tabela fica em `~/Downloads/nautilus-ecdesign/publicacao/vinculo.csv`, com código, glb e nota.
  - O vínculo foi feito pelo código do fabricante quando ele está no nome do arquivo. Nos outros casos, pelo nome do aparelho (nota "pelo nome").
  - **Inspiration:** o Care tem a geração 5 (IP**5) e o ECDESIGN tem a geração 3 (IP**3).
  - **HumanSport:** usada a versão preta.
  - **Códigos diferentes:** R8006 está no arquivo r8005_power_cage, que é a gaiola sozinha. R8022/R8023 estão nos arquivos r8010/r8011. S6334 está no s6302. NP-L1141 está no l1140. NP-L8507 está no l8505 (Freedom Rack). 9NP-L1143 está no "Pendulum Squat SH033-CR-ZJ".
- **Ficaram de fora (10, sem arquivo):** NP-L1145, NP-L8509, 9NP-R8005 (combo com plataforma), 9-HDP6D, 9-HDP6D-BB2-SA, 9-HDP6D-LFHR, 9-HDP4D-BB2, 9-HDP4D-BB2-SA, HDP4-BB2, HDP6-BB2.
- **Compressão:** glTF-Transform 4.5.1, com `center --pivot below` e `optimize --compress meshopt --texture-compress webp --texture-size 1024`. Resultado: 131 arquivos, 33 MB (o maior tem 1,8 MB). Nenhum precisou de Decimate.
- **Medidas (3D × cadastro):** 18 produtos diferem em mais de 25 cm. Todos foram conferidos por render em `conferencia/dif25.png`: é o mesmo aparelho, com acessório no 3D.
  - Barra e anilhas: bancos olímpicos 9NP-B7202–B7205 (218 cm de largura) e os Leverage.
  - Braços de cabo abertos: HSFT3 (294 cm) e HSLP3 (305 cm).
  - A 0080 só preenche `height_cm` quando está vazio. Comprimento e largura ficam como estão.
- **Conferência visual:** `conferencia/todos0-2.png` tem os 131 comprimidos importados no Blender 5.2 (meshopt abre) e nenhum está quebrado. Os nomes na ordem estão em `todos_ordem.txt`.
- **Banco (medido em 20/10, só leitura):** os 133 ids existem e todos têm `model_3d_url` nulo.
- **Ramo:** `care-nautilus-ecdesign` (worktree `.claude/worktrees/care-nautilus-ecdesign`), commit d74e4a01 sobre f96b29d3. Arquivos: `public/care/modelos-3d/nt-*.glb` (131), `drizzle/migrations/0080_care_products_modelo_3d_nautilus_ecdesign.sql`, `meta/0080_snapshot.json` e `_journal.json`.
- ⚠️ **Para publicar (com «pode publicar»):** mesma ordem da 0079.
  1. Fazer fast-forward do main.
  2. Esperar os GLB responderem `glTF` em m4gestaofitness.com.br.
  3. Só então aplicar a 0080.
- ⚠️ **Não conferido:** a ficha do Care na tela (exige sessão) e o vínculo "pelo nome" contra a foto do cadastro. Nesses casos só houve conferência de medida e de render.
