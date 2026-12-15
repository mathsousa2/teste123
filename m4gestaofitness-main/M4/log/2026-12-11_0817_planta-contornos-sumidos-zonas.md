---
data: 2026-12-11 08:17 UTC
titulo: Recepção, mezanino e todos os contornos sumiram da planta — leitura lia a chave antiga do Zelo (zones) e não a coluna zonas
estado: CORRIGIDO no preview — ramo configuracoes-nova (39c40c04), NÃO no main
resumo: baseDe() em plantas.functions.ts lia f.zones depois que a planta passou a vir de m4_unidade_plantas (coluna zonas) → 0 contornos; corrigido, RDP térreo 8 e Aricanduva 7+3 conferidos no preview
area: care
tipo: registro
---

- **Pergunta dele (11/12):** «por que sumiu a recepção na planta da rio das pedras» e «assim como sumiu o traço do mezanino e recepção aricanduva».
- ⭐ **Causa raiz:** em 1254a6c1 (0240) a leitura passou a vir de `m4_unidade_plantas`, cuja coluna é `zonas`; `baseDe()` em `src/lib/m4/plantas.functions.ts` continuou lendo `f.zones` (nome do JSON do Zelo) → lista vazia em toda unidade. O banco estava certo: a cópia 0240 conferida idêntica (RDP 8+17, Aricanduva 7+3).
- ⚠️ **Erro meu:** conferi a cópia no banco (identico = true) mas não conferi a tela depois de trocar a fonte; o tsc não pegou porque a linha é `any`. Primeiro chutei traço fraco/nome ausente (89e8cb99: traço mais forte e nome «recepção ?» no centro de cada contorno — ficam, ajudam), só depois medi que a tela recebia zero.
- **Conferido no preview (DOM):** RDP Academia·Térreo 8 contornos (recepção, escada central, escada fundos com nome); Aricanduva Mezanino 1: 3 (mezanino, vão pé-direito duplo, escada fundos); Térreo: 7 (térreo, recepção, vestiários, 3 escadas).
- **Conferências:** tsc; vitest 185/2.599; build. Reversível (código só).
- ⚠️ O mapa do Zelo usa `plantasDoZelo`, que já lia `p.zonas` — não foi afetado.
