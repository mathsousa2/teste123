---
data: 2026-12-11 03:51 UTC
titulo: Andares e áreas da unidade viram dado (0223, 13 tipos, 6 no padrão) — parte «Áreas» na ficha da academia, no preview
estado: APLICADO no banco (0223) e no ramo configuracoes-nova b1a21c1b, preview f6454193; NÃO no main; nenhuma unidade carregada
resumo: m4_area_tipos (13) + m4_unidade_andares (nivel -1/0/1) + m4_unidade_areas; Unidades › academia › Áreas; começar pelo padrão = térreo + 6 áreas; cruzar com inventário depois
area: care
tipo: registro
---

- **Gustavo, 11/12**: «adiciona … "Áreas" … Entrada/Recepção, Musculação, Cardio, Copa, Sala de aulas [nome opcional, pode ter mais de uma … na Gaviões normalmente se chama sala fitness], DML, banheiros, vestiário feminino, vestiário masculino, banheiro masculino, banheiro feminino, banheiro único misto, banheiro PNE, elevador [os padrões são Entrada/Recepção, Musculação, Cardio, Copa, Vestiário feminino, Vestiário masculino] // … quantos andares … térreo + subsolo // térreo // térreo + primeiro andar … todas informações em campos para o banco … depois podemos cruzar o andar com a área com o inventário».
- **Banco (0223, aplicada pelo MCP; schema_migrations 20261211034723)**: m4_area_tipos (slug, nome, padrao, varias, nome_sugerido, ordem) — 13 tipos, 6 padrão, sala_aulas varias com «Sala fitness»; m4_unidade_andares (unidade_id, nivel -5..30, nome opcional, ativo; único por nível ativo); m4_unidade_areas (unidade_id, andar_id, tipo, nome, ativa). RLS nas três (select só admin); escrita pelo servidor após has_role admin. Nada se apaga: sai = inativo. Conferido: 13 tipos, 6 padrão, RLS true ×3.
- **Regras** (src/lib/m4/areasUnidade.ts, 9 testes): nome do nível (Térreo, 1º andar, 1º subsolo), resumo «2 andares: Térreo + 1º subsolo», tipo comum 1 por andar; Sala de aulas repete com nomes distintos; andar só sai vazio.
- **Tela** (AreasUnidade.tsx, parte «Áreas» depois de «Imóveis»): vazio → «Começar pelo padrão» (térreo + 6) ou «Só o térreo»; com andares: + andar acima / + subsolo, nome do andar, áreas por andar com troca de andar e «Tirar», «Acrescentar área».
- **Medido**: tsc ok; vitest 183 arquivos / 2.561 testes; build ok; preview mostra a parte Áreas em Rio das Pedras (estado vazio, lido do banco). Não apertei «Começar pelo padrão» — gravaria em produção; cadastrar é dele.
- ⚠️ **Erro meu**: nos mockups escrevi que o horário de Rio das Pedras não estava cadastrado. Está: 24 h (tabela 0197; Taipas 06–22 h). Li o texto antigo m4_unidades.horario. Mockup corrigido (local).
- ⚠️ No commit, o dev server regerava routeTree.gen.ts logo após o checkout (91 tela-teste na cópia); conferido 0 no ÍNDICE e o arquivo ficou fora do commit.
- ⏳ Depois: área no inventário (care_machines.area_id), cargo não-admin ver Áreas, elevador por andar × prédio.
- **Reversível**: três tabelas novas, nada existente tocado; código num ramo.
