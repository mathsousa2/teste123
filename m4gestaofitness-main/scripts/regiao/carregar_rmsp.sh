#!/bin/bash
# Sobe para o Supabase os dados da GRANDE SP montados no banco local "regiao" (depois da migration 0108):
# endereços CNEFE, domicílios (lotes sintéticos 'cnefe'), domicílios por setor, CEPs, RAIS, CNPJ, ônibus (GTFS) e projetos residenciais.
# Cada passo: mede o disco (trava em LIMITE_GB), apaga as linhas da MESMA marca e insere de novo, numa transação — pode rodar de novo.
# Nunca imprime a DB_URL (lida de ~/.config/m4/supabase-db.env).
set -euo pipefail
set -a; . ~/.config/m4/supabase-db.env; set +a
LIMITE_GB=${LIMITE_GB:-6}
L=(psql -h localhost -d regiao -v ON_ERROR_STOP=1 -q)
# o pooler ignora PGOPTIONS: o limite de tempo sai por SET dentro da própria sessão (2 min derrubava a cópia dos endereços)
R() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "set statement_timeout = 0" "$@" 2>&1 | sed -E 's#postgres(ql)?://[^ ]+#<oculto>#g'; return "${PIPESTATUS[0]}"; }
disco() {
  local gb; gb=$(psql "$DB_URL" -Atc "select round(pg_database_size(current_database())/1024.0^3, 2)")
  echo "  banco: ${gb} GB (trava em ${LIMITE_GB})"
  awk -v g="$gb" -v l="$LIMITE_GB" 'BEGIN{exit !(g < l)}' || { echo "PAROU: banco acima de ${LIMITE_GB} GB"; exit 1; }
}
# SO="empresas" (ou outra palavra do nome do passo) roda só os passos que a contêm; PULAR="empresas" pula esses.
passo() { # $1 nome, $2 sql que apaga a marca, $3 tabela(colunas), $4 select local, $5 filtro da contagem
  [ -n "${SO:-}" ] && [[ "$1" != *"$SO"* ]] && return 0
  [ -n "${PULAR:-}" ] && [[ "$1" == *"$PULAR"* ]] && return 0
  echo "== $1"; disco
  "${L[@]}" -c "\\copy ($4) to stdout" | R -1 -c "$2" -c "\\copy $3 from stdin"
  echo "  ok: $(psql "$DB_URL" -Atc "select count(*) from ${3%%(*} where $5")"
}
passo "endereços (CNEFE)" "delete from regiao_endereco where municipio is not null" \
  "regiao_endereco(logradouro, numero, geom, busca, cep, bairro, distrito, municipio)" \
  "select logradouro, numero, geom, busca, cep, bairro, distrito, municipio from regiao_endereco where municipio is not null" "municipio is not null"
passo "domicílios (lotes cnefe)" "delete from regiao_lote where uso_geo = 'cnefe'" \
  "regiao_lote(cd_setor, uso_geo, unid_res, geom)" \
  "select cd_setor, uso_geo, unid_res, geom from regiao_lote where uso_geo = 'cnefe'" "uso_geo = 'cnefe'"
if [ -z "${SO:-}" ]; then
echo "== domicílios por setor (unid_res_iptu fora da capital)"; disco
"${L[@]}" -c "\\copy (select cd_setor, unid_res_iptu from regiao_setor where cd_mun <> '3550308' and unid_res_iptu > 0) to stdout" \
  | R -1 -c "create temp table x (cd_setor text, n int)" -c "\\copy x from stdin" -c "update regiao_setor s set unid_res_iptu = x.n from x where s.cd_setor = x.cd_setor"
echo "== CEPs da Grande SP (só os que não existem)"; disco
"${L[@]}" -c "\\copy (select c.cep, c.lotes, c.geom from regiao_cep c join tmp_cep_rmsp t using (cep)) to stdout" \
  | R -1 -c "create temp table x (cep text, lotes bigint, geom geometry(Point,4326))" -c "\\copy x from stdin" \
       -c "insert into regiao_cep (cep, lotes, geom) select x.cep, x.lotes, x.geom from x where not exists (select 1 from regiao_cep c where c.cep = x.cep)"
fi
passo "empregos (RAIS)" "delete from regiao_emprego where municipio is not null" \
  "regiao_emprego(cep, geom, estab, vinc, vinc_50mais, vinc_250mais, estab_50mais, por_subsetor, municipio)" \
  "select cep, geom, estab, vinc, vinc_50mais, vinc_250mais, estab_50mais, por_subsetor, municipio from regiao_emprego where municipio is not null" "municipio is not null"
passo "empresas (CNPJ)" "delete from regiao_empresa where municipio is not null" \
  "regiao_empresa(cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio)" \
  "select cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio from regiao_empresa where municipio is not null" "municipio is not null"
passo "ônibus (GTFS SPTrans)" "truncate regiao_onibus" \
  "regiao_onibus(stop_id, nome, linha, sentido, por_hora, geom)" \
  "select stop_id, nome, linha, sentido, por_hora, geom from regiao_onibus" "true"
passo "projetos residenciais (Aprova Digital)" "delete from regiao_ponto where tipo = 'projeto_residencial'" \
  "regiao_ponto(categoria, tipo, nome, detalhe, fonte, geom)" \
  "select categoria, tipo, nome, detalhe, fonte, geom from regiao_ponto where tipo = 'projeto_residencial'" "tipo = 'projeto_residencial'"
echo "== fim"; disco
R -c "analyze regiao_endereco, regiao_lote, regiao_setor, regiao_cep, regiao_emprego, regiao_empresa, regiao_onibus, regiao_ponto"
