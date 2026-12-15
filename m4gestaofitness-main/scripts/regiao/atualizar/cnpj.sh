#!/bin/bash
# TRIMESTRAL · CNPJ (Receita, arquivo mensal gratuito): estabelecimentos ATIVOS da capital e da Grande SP, sem MEI,
# com porte/capital/razão social; localizados pelo endereço (cadastro IPTU na capital, CNEFE fora) ou pelo CEP.
# Confere contra a base atual (±15%) antes de enviar; envia a tabela inteira em lotes (comum.sh).
. "$(dirname "$0")/comum.sh"
W="https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ"
AUTH="gn672Ad4CF8N6TK:"   # token PÚBLICO do compartilhamento da Receita (não é segredo)
ED=$(curl -s -u "$AUTH" -X PROPFIND -H "Depth: 1" "$W/" | grep -o 'CNPJ/20[0-9][0-9]-[0-9][0-9]/' | sort | tail -1 | cut -d/ -f2)
[ -n "$ED" ] || { avisar "CNPJ: não achei a edição na Receita"; exit 1; }
ATUAL=$(cat "$BASES/cnpj/edicao.txt" 2>/dev/null || echo "2026-11")
[ "$ED" != "$ATUAL" ] || { echo "CNPJ $ED já carregado"; exit 0; }
D="$BASES/cnpj/$ED"; mkdir -p "$D"; cd "$D"
cp "$BASES/cnpj/rmsp_codigos.txt" codigos.txt; echo 7107 >> codigos.txt
for i in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "est$i.csv" ] && continue
  curl -s -f -u "$AUTH" -o z.zip "$W/$ED/Estabelecimentos$i.zip"
  unzip -p z.zip | iconv -f latin1 -t utf-8 | awk -F'";"' 'NR==FNR{k[$0]=1; next} $6=="02" && $20=="SP" && ($21 in k)' codigos.txt - > "est$i.csv.tmp"
  mv "est$i.csv.tmp" "est$i.csv"; rm z.zip
done
[ -s mei.csv ] || { curl -s -f -u "$AUTH" -o z.zip "$W/$ED/Simples.zip"; unzip -p z.zip | iconv -f latin1 -t utf-8 | awk -F'";"' '$5=="S"' | cut -d';' -f1 | tr -d '"' > mei.csv; rm z.zip; }
[ -s cnaes.csv ] || { curl -s -f -u "$AUTH" -o z.zip "$W/$ED/Cnaes.zip"; unzip -p z.zip | iconv -f latin1 -t utf-8 > cnaes.csv; rm z.zip; }
[ -s municipios.csv ] || { curl -s -f -u "$AUTH" -o z.zip "$W/$ED/Municipios.zip"; unzip -p z.zip | iconv -f latin1 -t utf-8 > municipios.csv; rm z.zip; }
L <<SQL
drop table if exists a_est, a_mei, a_emp, a_cnae, a_mun, a_empresa;
create table a_est (basico text, ordem text, dv text, idmatriz text, fantasia text, situacao text, dt_sit text, motivo text, cid_ext text, pais text,
  inicio text, cnae text, cnae_sec text, tipo_logr text, logradouro text, numero text, compl text, bairro text, cep text, uf text, mun text,
  ddd1 text, tel1 text, ddd2 text, tel2 text, dddfax text, fax text, email text, sit_esp text, dt_sit_esp text);
\copy a_est from program 'cat $D/est?.csv' csv delimiter ';' quote '"'
create table a_mei (basico text primary key); \copy a_mei from '$D/mei.csv' csv
create table a_cnae (cod text, descricao text); \copy a_cnae from '$D/cnaes.csv' csv delimiter ';' quote '"'
create table a_mun (cod text, nome text); \copy a_mun from '$D/municipios.csv' csv delimiter ';' quote '"'
delete from a_est e using a_mei m where m.basico = e.basico;
\copy (select distinct basico from a_est) to '$D/basicos.txt'
SQL
for i in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "emp$i.csv" ] && continue
  curl -s -f -u "$AUTH" -o z.zip "$W/$ED/Empresas$i.zip"
  unzip -p z.zip | iconv -f latin1 -t utf-8 | awk -F'";"' 'NR==FNR{k["\""$0]=1; next} ($1 in k)' basicos.txt - > "emp$i.csv.tmp"
  mv "emp$i.csv.tmp" "emp$i.csv"; rm z.zip
done
L <<SQL
create table a_emp (basico text, razao text, natureza text, qualif text, capital text, porte text, ente text);
\copy a_emp from program 'cat $D/emp?.csv' csv delimiter ';' quote '"'
create table a_empresa as
select e.basico || e.ordem || e.dv cnpj, nullif(trim(e.fantasia), '') nome, e.cnae, c.descricao cnae_descricao, e.idmatriz = '1' matriz,
  case when e.inicio ~ '^\d{8}$' then to_date(e.inicio, 'YYYYMMDD') end abertura, x.porte, nullif(replace(x.capital, ',', '.'), '')::numeric capital_social,
  e.cep, null::geometry(Point,4326) geom, null::text localizado_por, e.basico, x.razao razao_social,
  case when e.mun = '7107' then null else m.nome end municipio,
  regiao_normaliza_logradouro(trim(concat_ws(' ', nullif(e.tipo_logr,''), e.logradouro))) busca, nullif(regexp_replace(e.numero, '\D', '', 'g'), '')::bigint num
from a_est e
left join (select distinct on (basico) * from a_emp order by basico) x using (basico)
left join a_cnae c on c.cod = e.cnae
left join a_mun r on r.cod = e.mun
left join regiao_municipio m on regexp_replace(m.busca, '[^a-z]', '', 'g') = regexp_replace(lower(unaccent(r.nome)), '[^a-z]', '', 'g');
update a_empresa t set geom = x.geom, localizado_por = 'endereco'
from (select distinct on (busca, numero, coalesce(municipio, '')) busca, numero, coalesce(municipio, '') mun, geom from regiao_endereco order by busca, numero, coalesce(municipio, '')) x
where t.num is not null and x.busca = t.busca and x.numero = t.num and x.mun = coalesce(t.municipio, '');
update a_empresa t set geom = c.geom, localizado_por = 'cep' from regiao_cep c where t.geom is null and c.cep = t.cep;
SQL
novo=$(L -Atc "select count(*) from a_empresa"); velho=$(L -Atc "select count(*) from regiao_empresa")
awk -v a="$novo" -v b="$velho" 'BEGIN{r=a/b; exit !(r>0.85 && r<1.15)}' || { avisar "CNPJ $ED: $novo empresas contra $velho — diferença grande, NÃO enviei (conferir)"; exit 1; }
L -c "begin; truncate regiao_empresa; insert into regiao_empresa (cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio)
  select distinct on (cnpj) cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio from a_empresa order by cnpj; commit;"
C="cnpj, nome, cnae, cnae_descricao, matriz, abertura, porte, capital_social, cep, geom, localizado_por, basico, razao_social, municipio"
enviar regiao_empresa "$C" "select $C from regiao_empresa order by cnpj" "true"
echo "$ED" > "$BASES/cnpj/edicao.txt"
avisar "CNPJ $ED enviado: $novo estabelecimentos (antes $velho)"
