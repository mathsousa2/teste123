#!/bin/bash
# Sobe para o Supabase os dados do ESTADO DE SP fora da Grande SP (depois da migration 0158), a partir dos CSVs preparados em
# ~/Downloads/estudo-ponto-bases/estado-sp (cnefe_ruas.py + juntar_ruas.py, rais_interior.py, cnpj_interior.sh + cnpj_csv.py):
#   ruas_final.csv  cd_mun;logradouro;{números};{lons};{lats};cep;localidade      → regiao_rua
#   rais.csv        cep;lon;lat;estab;vinc;vinc_50mais;vinc_250mais;estab_50mais;por_subsetor;cd_mun → regiao_emprego (cd_mun preenchido)
#   empresas.csv    cnpj;nome;cnae;cnae_descricao;matriz;abertura;porte;capital_social;cep;lon;lat;localizado_por;basico;razao_social;cd_mun
#                                                                                   → regiao_empresa (cd_mun preenchido)
# Cada passo: mede o banco (trava em LIMITE_GB), apaga as linhas do MESMO recorte e insere de novo, numa transação — pode rodar de novo.
# SO=ruas|empregos|empresas roda só esse passo. Nunca imprime a DB_URL (lida de ~/.config/m4/supabase-db.env).
set -euo pipefail
set -a; . ~/.config/m4/supabase-db.env; set +a
LIMITE_GB=${LIMITE_GB:-5.2}
D=${D:-$HOME/Downloads/estudo-ponto-bases/estado-sp}
R() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "set statement_timeout = 0" "$@" 2>&1 | sed -E 's#postgres(ql)?://[^ ]+#<oculto>#g'; return "${PIPESTATUS[0]}"; }
disco() {
  local gb; gb=$(psql "$DB_URL" -Atc "select round(pg_database_size(current_database())/1024.0^3, 2)")
  echo "  banco: ${gb} GB (trava em ${LIMITE_GB})"
  awk -v g="$gb" -v l="$LIMITE_GB" 'BEGIN{exit !(g < l)}' || { echo "PAROU: banco acima de ${LIMITE_GB} GB"; exit 1; }
}
quer() { [ -z "${SO:-}" ] || [ "$SO" = "$1" ]; }

if quer ruas; then
  echo "== ruas (CNEFE compacto)"; disco
  R -1 -c "create temp table x (cd_mun text, logradouro text, numeros int[], lons real[], lats real[], cep text, localidade text)" \
       -c "\\copy x from '$D/ruas_final.csv' with (format csv, delimiter ';')" \
       -c "delete from regiao_rua" \
       -c "insert into regiao_rua (cd_mun, municipio, logradouro, busca, numeros, lons, lats, cep, localidade, caixa)
           select x.cd_mun, m.nome, x.logradouro, regiao_normaliza_logradouro(x.logradouro), x.numeros, x.lons, x.lats, nullif(x.cep, ''), nullif(x.localidade, ''),
             st_envelope(st_buffer(st_makeenvelope((select min(v) from unnest(x.lons) v), (select min(v) from unnest(x.lats) v),
                                                   (select max(v) from unnest(x.lons) v), (select max(v) from unnest(x.lats) v), 4326), 0.00005))
           from x join regiao_municipio m on m.cd_mun = x.cd_mun and not m.rmsp"
  echo "  ok: $(psql "$DB_URL" -Atc "select count(*) || ' ruas, ' || sum(cardinality(numeros)) || ' números' from regiao_rua")"
fi

if quer empregos; then
  echo "== empregos (RAIS 2025)"; disco
  R -1 -c "create temp table x (cep text, lon float8, lat float8, estab int, vinc int, vinc_50mais int, vinc_250mais int, estab_50mais int, por_subsetor jsonb, cd_mun text)" \
       -c "\\copy x from '$D/rais.csv' with (format csv, delimiter ';')" \
       -c "delete from regiao_emprego where cd_mun is not null" \
       -c "insert into regiao_emprego (cep, geom, estab, vinc, vinc_50mais, vinc_250mais, estab_50mais, por_subsetor, municipio, cd_mun)
           select x.cep, st_setsrid(st_point(x.lon, x.lat), 4326), x.estab, x.vinc, x.vinc_50mais, x.vinc_250mais, x.estab_50mais, x.por_subsetor, m.nome, x.cd_mun
           from x join regiao_municipio m on m.cd_mun = x.cd_mun and not m.rmsp"
  echo "  ok: $(psql "$DB_URL" -Atc "select count(*) || ' CEPs, ' || sum(vinc) || ' vínculos' from regiao_emprego where cd_mun is not null")"
fi

if quer empresas; then
  # em partes de 500 mil, uma transação cada, com pausa: o WAL de uma carga de ~0,8 GB numa transação só chegou a 4 GB em 26/11
  echo "== empresas (CNPJ 11/2026, sem MEI)"; disco
  R -c "delete from regiao_empresa where cd_mun is not null"
  mkdir -p "$D/partes_empresas"; rm -f "$D"/partes_empresas/parte_*
  split -l 500000 "$D/empresas.csv" "$D/partes_empresas/parte_"
  for f in "$D"/partes_empresas/parte_*; do
  echo "  parte $(basename "$f")"; disco
  R -1 -c "create temp table x (cnpj text, nome text, cnae text, cnae_descricao text, matriz boolean, abertura date, porte text, capital_social numeric,
                                cep text, lon float8, lat float8, localizado_por text, basico text, razao_social text, cd_mun text)" \
       -c "\\copy x from '$f' with (format csv, delimiter ';')" \
       -c "insert into regiao_empresa (cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio, cd_mun)
           select x.cnpj, nullif(x.nome, ''), x.cnae, x.cnae_descricao, x.matriz, x.abertura, nullif(x.porte, ''), x.capital_social, nullif(x.cep, ''),
             case when x.lon is not null then st_setsrid(st_point(x.lon, x.lat), 4326) end, nullif(x.localizado_por, ''), x.basico, nullif(x.razao_social, ''), m.nome, x.cd_mun
           from x join regiao_municipio m on m.cd_mun = x.cd_mun and not m.rmsp"
  sleep 20  # tempo para o WAL ser reciclado (CHECKPOINT manual não é permitido no Supabase)
  done; rm -f "$D"/partes_empresas/parte_*
  echo "  ok: $(psql "$DB_URL" -Atc "select count(*) || ' empresas, ' || count(geom) || ' no mapa' from regiao_empresa where cd_mun is not null")"
fi
echo "== fim"; disco
R -c "analyze regiao_rua" -c "analyze regiao_emprego" -c "analyze regiao_empresa"
