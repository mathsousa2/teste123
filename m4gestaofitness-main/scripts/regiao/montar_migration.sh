#!/bin/bash
# Monta drizzle/migrations/0098_regiao_estudo_de_ponto.sql a partir do banco LOCAL "regiao" (estrutura das tabelas)
# e das funções em scripts/regiao/sql/. Aplica num banco limpo para conferir antes de sair.
set -euo pipefail
cd "$(dirname "$0")/../.."
S=scripts/regiao/sql; M=drizzle/migrations/0098_regiao_estudo_de_ponto.sql
TABELAS=(regiao_setor regiao_setor_classe regiao_area_ponderacao regiao_lote regiao_itbi regiao_ponto regiao_zona regiao_endereco regiao_via regiao_via_no regiao_cep regiao_emprego regiao_empresa regiao_indice regiao_fonte)
FUNCOES=("regiao_isocrona(float8, float8, int, text)" "regiao_buscar_endereco(text)" "regiao_estudo_area(geometry, int)" "regiao_pontos_area(float8, float8, geometry)" "regiao_empregos_area(float8, float8, geometry)" "regiao_estudo(float8, float8, text, int)")
{
cat <<'H'
-- 0098 · Estudo de ponto (M4 Ferramentas, 26/11/2026) — gerado por scripts/regiao/montar_migration.sh
-- Bases públicas guardadas no banco para estudar qualquer endereço da cidade de SP:
-- IBGE (Censo 2022 por setor, renda do responsável e renda per capita da amostra por área de ponderação),
-- Prefeitura (IPTU 2026, ITBI 2024–26, GeoSampa), Ministério do Trabalho (RAIS 2025), Receita (CNPJ 11/2026, sem MEI)
-- e OpenStreetMap (malha viária para isócronas). Os DADOS entram à parte (scripts/regiao/carregar.sh);
-- esta migration cria só estrutura, segurança e funções.
-- 🔴 Tudo revogado de anon/authenticated: a tela chega pelas server fns (service_role).

create extension if not exists postgis with schema extensions;
create extension if not exists pgrouting with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

set search_path = public, extensions;

H
pg_dump -h localhost -d regiao -s -x -O $(printf -- "-t public.%s " "${TABELAS[@]}") \
  | grep -v -E '^(--|SET |SELECT pg_catalog|$|\\(un)?restrict)' \
  | sed 's/public\.//g; s/CONSTRAINT setor_cd_setor_not_null //; s/ADD CONSTRAINT setor_pkey/ADD CONSTRAINT regiao_setor_pkey/; s/^CREATE INDEX itbi_geom/CREATE INDEX regiao_itbi_geom/; s/^CREATE INDEX lote_geom/CREATE INDEX regiao_lote_geom/; s/^CREATE INDEX lote_setor/CREATE INDEX regiao_lote_setor/; s/^CREATE INDEX setor_geom/CREATE INDEX regiao_setor_geom/'
echo; echo 'DO $$'; echo 'DECLARE t text;'; echo 'BEGIN'
echo "  FOREACH t IN ARRAY array[$(printf "'%s'," "${TABELAS[@]}" | sed 's/,$//')] LOOP"
cat <<'H'
    EXECUTE format('alter table public.%I enable row level security', t);
    EXECUTE format('revoke all on table public.%I from public, anon, authenticated', t);
    EXECUTE format('grant select on table public.%I to service_role', t);
  END LOOP;
END $$;
revoke all on sequence public.regiao_ponto_id_seq from public, anon, authenticated;

H
for f in isocrona endereco estudo pontos_funcao empregos estudo_ponto; do echo "-- ===== $f ====="; cat $S/$f.sql; echo; done | sed '/^drop table if exists regiao_zona;/,/^create index regiao_zona_geom/d'
for sig in "${FUNCOES[@]}"; do
  echo "revoke execute on function public.$sig from public, anon, authenticated;"
  echo "grant execute on function public.$sig to service_role;"
done
} > $M
dropdb -h localhost --if-exists teste0098; createdb -h localhost teste0098; psql -h localhost -d teste0098 -q -c "create schema extensions"
psql -h localhost -d teste0098 -v ON_ERROR_STOP=1 -q -f $M
echo "tabelas: $(psql -h localhost -d teste0098 -Atc "select count(*) from pg_tables where tablename like 'regiao_%'") · funções: $(psql -h localhost -d teste0098 -Atc "select count(*) from pg_proc where proname like 'regiao_%'") · sem RLS: $(psql -h localhost -d teste0098 -Atc "select count(*) from pg_class where relname like 'regiao_%' and relkind='r' and not relrowsecurity") · alcançável por anon/authenticated: $(psql -h localhost -d teste0098 -Atc "select count(*) from information_schema.role_routine_grants where routine_name like 'regiao_%' and grantee in ('anon','authenticated','PUBLIC')")"
