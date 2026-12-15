#!/bin/bash
# SEMESTRAL · Ônibus por hora (GTFS da SPTrans, espelho público do MobilityData). Só refaz se o arquivo mudou.
. "$(dirname "$0")/comum.sh"
D="$BASES/gtfs"; mkdir -p "$D"; cd "$D"
curl -s -L -f -m 600 -o novo.zip "https://storage.googleapis.com/storage/v1/b/mdb-latest/o/br-sao-paulo-sao-paulo-transporte-sptrans-gtfs-8.zip?alt=media"
if [ -s sptrans.zip ] && cmp -s novo.zip sptrans.zip && [ -z "${FORCAR:-}" ]; then rm novo.zip; echo "GTFS sem mudança"; exit 0; fi
mv novo.zip sptrans.zip; rm -rf x; mkdir x; unzip -q sptrans.zip -d x
python3 -I "$AQUI/gtfs_onibus.py" x
L <<SQL
drop table if exists a_onibus;
create table a_onibus (stop_id text, nome text, lat float8, lon float8, linha text, sentido text,
  h0 int,h1 int,h2 int,h3 int,h4 int,h5 int,h6 int,h7 int,h8 int,h9 int,h10 int,h11 int,h12 int,h13 int,h14 int,h15 int,h16 int,h17 int,h18 int,h19 int,h20 int,h21 int,h22 int,h23 int);
\copy a_onibus from '$D/onibus.csv' csv delimiter ';'
begin; truncate regiao_onibus;
insert into regiao_onibus select stop_id, nome, linha, sentido, array[h0,h1,h2,h3,h4,h5,h6,h7,h8,h9,h10,h11,h12,h13,h14,h15,h16,h17,h18,h19,h20,h21,h22,h23], st_setsrid(st_point(lon,lat),4326) from a_onibus;
commit;
SQL
C="stop_id, nome, linha, sentido, por_hora, geom"
enviar regiao_onibus "$C" "select $C from regiao_onibus order by stop_id, linha, sentido" "true"
avisar "Ônibus (GTFS SPTrans) atualizados: $(L -Atc "select count(distinct stop_id) from regiao_onibus") paradas"
