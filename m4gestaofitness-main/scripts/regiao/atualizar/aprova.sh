#!/bin/bash
# SEMESTRAL · Projetos residenciais (Aprova Digital, Prefeitura de SP, dados abertos — extrato semestral de PEDIDOS de licença).
# Baixa os extratos de 2024 em diante pela API do portal (CKAN), refaz a lista e troca os pontos 'projeto_residencial'.
. "$(dirname "$0")/comum.sh"
D="$BASES/alvaras"; mkdir -p "$D"; cd "$D"
curl -s -f -m 60 "https://dados.prefeitura.sp.gov.br/api/3/action/package_show?id=ad" | python3 -c "
import json,sys,re
for r in json.load(sys.stdin)['result']['resources']:
    n=r.get('name',''); u=r.get('url','')
    m=re.search(r'(20\d\d)', n)
    if 'xtrato' in n and m and int(m.group(1))>=2024:
        sem='1' if re.search(r'1.?[ºo°]?\s*sem', n, re.I) else '2'
        ext='xlsx' if u.endswith('.xlsx') else 'csv'
        print(f'ad_{m.group(1)}_{sem}.{ext}\t{u}')" > lista.tsv
novos=0
while IFS=$'\t' read -r nome url; do [ -s "$nome" ] && continue; curl -s -L -f -m 300 -o "$nome" "$url" && novos=$((novos+1)); done < lista.tsv
[ "$novos" -gt 0 ] || [ -n "${FORCAR:-}" ] || { echo "Aprova Digital: nenhum extrato novo"; exit 0; }
"$BASES/.venv/bin/python" -I "$AQUI/projetos.py" "$D" projetos_residenciais.csv
L <<SQL
drop table if exists a_proj; create table a_proj (setor text, quadra text, lote text, tipo text, unidades int, data text);
\copy a_proj from '$D/projetos_residenciais.csv' csv header delimiter ';'
begin;
delete from regiao_ponto where tipo = 'projeto_residencial';
insert into regiao_ponto (categoria, tipo, nome, detalhe, fonte, geom)
select 'habitacao', 'projeto_residencial', null,
  jsonb_build_object('sql', p.setor || p.quadra || p.lote, 'unidades', p.unidades, 'segmento', p.tipo,
    'protocolo', case when p.data ~ '^\d{4}-' then left(p.data, 10) else to_char(to_date(left(p.data, 10), 'DD/MM/YYYY'), 'YYYY-MM-DD') end),
  'Prefeitura de SP · Aprova Digital', l.geom
from a_proj p join lateral (select geom from regiao_lote l where l.setor = p.setor and l.quadra = p.quadra and l.chave = p.lote and l.uso_geo is distinct from 'cnefe' limit 1) l on true;
commit;
SQL
C="categoria, tipo, nome, detalhe, fonte, geom"
enviar regiao_ponto "$C" "select $C from regiao_ponto where tipo = 'projeto_residencial' order by id" "tipo = 'projeto_residencial'"
avisar "Projetos residenciais atualizados: $(L -Atc "select count(*) from regiao_ponto where tipo = 'projeto_residencial'") (extratos novos: $novos)"
