#!/bin/bash
# SEMESTRAL · Entradas por dia útil nas estações do Metrô (pacote metrosp do CRAN, que embute os dados do Metrô SP).
. "$(dirname "$0")/comum.sh"
D="$BASES/metro"; mkdir -p "$D"; cd "$D"
v=$(curl -s -m 60 https://cran.r-project.org/web/packages/metrosp/index.html | grep -o 'metrosp_[0-9.]*\.tar\.gz' | head -1)
[ -n "$v" ] || { avisar "Metrô: CRAN não respondeu"; exit 1; }
[ "$v" != "$(cat versao.txt 2>/dev/null)" ] || [ -n "${FORCAR:-}" ] || { echo "metrosp sem versão nova ($v)"; exit 0; }
curl -s -L -f -o pacote.tar.gz "https://cran.r-project.org/src/contrib/$v" && rm -rf metrosp && tar xzf pacote.tar.gz metrosp/data
"$BASES/.venv/bin/python" -I "$AQUI/metro.py" metrosp/data estacoes_du.csv
VALS=$(tail -n +2 estacoes_du.csv | python3 -c "
import sys,csv
print(', '.join(\"('%s', %d)\" % (r[0].replace(\"'\",\"''\"), float(r[1])) for r in csv.reader(sys.stdin, delimiter=';')))")
SQL="with e(nome, entradas) as (values $VALS), k as (select entradas, regexp_replace(lower(unaccent(nome)), '[^a-z0-9]', '', 'g') k from e)
update regiao_ponto p set detalhe = coalesce(p.detalhe, '{}'::jsonb) || jsonb_build_object('entradas_du', k.entradas)
from k where p.tipo = 'metro' and p.categoria = 'transporte' and (regexp_replace(lower(unaccent(p.nome)), '[^a-z0-9]', '', 'g') = k.k
  or (k.k like 'jardimsaopaulo%' and regexp_replace(lower(unaccent(p.nome)), '[^a-z0-9]', '', 'g') like 'jardimsaopaulo%'));"
L -c "$SQL"; seguro; R -1 -c "$SQL"
echo "$v" > versao.txt
avisar "Metrô: entradas por estação atualizadas ($v)"
