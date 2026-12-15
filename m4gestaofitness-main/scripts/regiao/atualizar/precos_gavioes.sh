#!/bin/bash
# Grava uma coleta de preços do Start (feita pelo Claude no Chrome com coletar_precos.js) e CONFERE contra a anterior.
# Uso: precos_gavioes.sh <arquivo.csv>   — CSV com «|»: evo_unidade|unidade_site|slug_site|start_mensal|tipo (tipo: start, premium, sem_start)
#      SO_LOCAL=1 precos_gavioes.sh ...  — só mostra a conferência, não grava.
# Grava em regiao_termometro_preco (histórico, uma linha por unidade e data) e copia a coleta mais recente para regiao_termometro.
# Recusa a coleta se vier com menos de 90% das unidades da anterior (coleta pela metade não substitui a inteira — «não sei» ≠ «não há»).
. "$(dirname "$0")/comum.sh"
ARQ="${1:?uso: precos_gavioes.sh <arquivo.csv>}"; [ -s "$ARQ" ] || { echo "arquivo vazio: $ARQ"; exit 1; }
HOJE=$(date +%F)
T=$(mktemp); trap 'rm -f "$T"' EXIT
Rv "select evo_unidade||'|'||coalesce(start_mensal::text,'')||'|'||tipo from (select distinct on (evo_unidade) * from regiao_termometro_preco order by evo_unidade, coletado_em desc) p" > "$T"
ant=$(wc -l < "$T" | tr -d ' '); nov=$(grep -cE '^[0-9]+\|' "$ARQ" || true)
awk -v a="$ant" -v n="$nov" 'BEGIN{exit !(n >= 0.9*a)}' || { avisar "Preços Gaviões: coleta com $nov unidades, a anterior tinha $ant — recusada"; exit 1; }
python3 - "$T" "$ARQ" <<'PY'
import sys
ant = {l.split('|')[0]: l.strip().split('|')[1:] for l in open(sys.argv[1]) if l.strip()}
mud = []
for l in open(sys.argv[2]):
    p = l.strip().split('|')
    if not p[0].isdigit(): continue
    a = ant.get(p[0])
    if a is None: mud.append(f"  nova: {p[1]} → {p[3] or '—'} ({p[4]})")
    elif a != [p[3], p[4]]: mud.append(f"  {p[1]}: {a[0] or '—'} ({a[1]}) → {p[3] or '—'} ({p[4]})")
print(f"{len(mud)} mudança(s) desde a última coleta"); print("\n".join(mud))
PY
cat > "$T.sql" <<SQL
create temp table c (evo_unidade int, unidade_site text, slug_site text, start_mensal int, tipo text);
\\copy c from '$ARQ' csv delimiter '|' header
insert into regiao_termometro_preco (evo_unidade, unidade_site, slug_site, coletado_em, start_mensal, tipo)
  select evo_unidade, unidade_site, slug_site, '$HOJE', start_mensal, tipo from c
  on conflict (evo_unidade, coletado_em) do update set start_mensal = excluded.start_mensal, tipo = excluded.tipo;
update regiao_termometro t set start_mensal = p.start_mensal, start_tipo = p.tipo, precos_em = p.coletado_em
  from (select distinct on (evo_unidade) * from regiao_termometro_preco order by evo_unidade, coletado_em desc) p
  where p.evo_unidade = t.evo_unidade;
SQL
seguro; R -1 -f "$T.sql"; rm -f "$T.sql"
avisar "Preços Gaviões gravados ($nov unidades, $HOJE)"
