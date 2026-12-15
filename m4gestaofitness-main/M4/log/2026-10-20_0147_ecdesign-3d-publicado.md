---
data: 2026-10-20T01:47:00Z
titulo: 3D do ECDESIGN no ar — main ef4395e8 e 0080/0081/0082 aplicadas; +138 produtos com 3D (133 Nautilus, FW-DB, SS-HAB, 3 Matrix)
estado: NO AR em ef4395e8 (main) + 0080, 0081 e 0082 aplicadas em mfksixaunpfmzbhfwqqq
---

- **Autorização:** o Gustavo disse «pode publicar» em 20/10.
- **Ordem seguida:**
  1. Fast-forward do main f96b29d3 → ef4395e8 (ramo `care-nautilus-ecdesign`).
  2. Esperei os 136 GLB novos responderem `glTF` em m4gestaofitness.com.br. Conferi os 136, sem nenhuma falha.
  3. Apliquei 0080 → 0081 → 0082 pelo `apply_migration`. Elas ficam em `supabase_migrations.schema_migrations` (versões 20261020014714/34/36).
- **Banco depois (medido):**
  - Nautilus: 139 de 149 com 3D.
  - Life Fitness: 83 de 83.
  - Hammer: 102 de 108.
  - Matrix: 3 de 3.
  - Total do Care com 3D: 318 → 456.
- **⚠️ Erro meu:** o primeiro monitor de deploy testava um nome de arquivo que não existe (`nt-impact-chest-press-la-s4301…` em vez de `nt-impact-s4301-chest-press…`). Ele ficou 10 min em 4/5 até eu perceber. Lição: tirar os nomes testados do diff do commit (`git diff --name-only`), nunca digitar à mão.
- **⚠️ Não conferido na tela:** a ficha do Care exige sessão. O Gustavo abre alguns e confere o 3D.
- **Sem 3D ainda:**
  - Nautilus: 10 (NP-L1145, NP-L8509, 9NP-R8005 e 7 plataformas HD).
  - Hammer: 6 (HDU-HRACK/2/3, HDU-PDS, HDU-PTS e O-BWS).
- **Reversível:** os comandos estão no cabeçalho de cada migration.
