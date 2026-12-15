#!/bin/bash
# Carrega as bases do estudo de ponto do Postgres LOCAL (banco "regiao", montado pelos scripts desta pasta)
# para o Supabase. A conexão vem de ~/.config/m4/supabase-db.env (DB_URL=…) e nunca é impressa.
# Uso: bash scripts/regiao/carregar.sh [tabela ...]   (sem argumento: todas)
# Pré-requisito: migration 0098 aplicada (estrutura vazia). Recarregar = truncate + copy da tabela.
set -euo pipefail
set -a; . "$HOME/.config/m4/supabase-db.env"; set +a
[ -n "${DB_URL:-}" ] || { echo "DB_URL ausente em ~/.config/m4/supabase-db.env"; exit 1; }
LOCAL="host=localhost dbname=regiao"
TABELAS=("$@"); [ ${#TABELAS[@]} -gt 0 ] || TABELAS=(regiao_setor regiao_setor_classe regiao_area_ponderacao regiao_lote regiao_itbi regiao_ponto regiao_zona regiao_endereco regiao_via regiao_via_no regiao_cep regiao_emprego regiao_empresa regiao_indice regiao_fonte)
# Trava: o disco do Supabase era de 2 GB e encheu na 1ª carga (26/11/2026, banco fora do ar ~6 min).
# Para antes de cada tabela se o banco passar de LIMITE_GB (o disco hoje é 8 GB; WAL e sistema ocupam o resto).
LIMITE_GB=${LIMITE_GB:-5}
for t in "${TABELAS[@]}"; do
  usado=$(psql "$DB_URL" -Atc "select pg_database_size(current_database())")
  if [ "$usado" -gt $((LIMITE_GB * 1024 * 1024 * 1024)) ]; then echo "PAROU: banco com $((usado / 1024 / 1024)) MB, acima de ${LIMITE_GB} GB"; exit 1; fi
  n_local=$(psql "$LOCAL" -Atc "select count(*) from $t")
  echo "$t: $n_local linhas no local → Supabase"
  psql "$DB_URL" -q -v ON_ERROR_STOP=1 -c "truncate public.$t"
  pg_dump "$LOCAL" --data-only --no-owner --no-privileges -t "public.$t" \
    | grep -v -E '^(SET transaction_timeout|SELECT pg_catalog.set_config)' \
    | psql "$DB_URL" -q -v ON_ERROR_STOP=1
  n_remoto=$(psql "$DB_URL" -Atc "select count(*) from public.$t")
  [ "$n_local" = "$n_remoto" ] && echo "  ok: $n_remoto" || { echo "  DIVERGE: local $n_local, Supabase $n_remoto"; exit 1; }
done
psql "$DB_URL" -q -c "analyze" >/dev/null
