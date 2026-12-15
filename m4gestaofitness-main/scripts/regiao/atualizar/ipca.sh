#!/bin/bash
# MENSAL · IPCA (IBGE/SIDRA tabela 1737, número-índice): acrescenta o mês novo em regiao_indice e recalcula o fator da POF
# (pof_fator = IPCA do último mês ÷ IPCA de jan/2018). A renda «de hoje» do estudo usa sempre o último mês da série.
. "$(dirname "$0")/comum.sh"
j=$(curl -s -f -m 60 -g "https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/2266/p/last%201/f/c")
per=$(echo "$j" | python3 -c "import json,sys; r=json.load(sys.stdin)[1]; p=r['D3C']; print(p[:4]+'-'+p[4:])")
val=$(echo "$j" | python3 -c "import json,sys; print(json.load(sys.stdin)[1]['V'])")
[ -n "$per" ] && [ -n "$val" ] || { avisar "IPCA: SIDRA não respondeu"; exit 1; }
ja=$(Rv "select count(*) from regiao_indice where serie='ipca' and periodo='$per'")
[ "$ja" = "0" ] || { echo "IPCA $per já está no banco"; exit 0; }
SQL="insert into regiao_indice (serie, periodo, valor) values ('ipca', '$per', $val) on conflict (serie, periodo) do update set valor = excluded.valor;
update regiao_referencia set valor = round($val / 4930.72, 4), descricao = 'IPCA jan/2018 → $per ($val / 4930,72)' where chave = 'pof_fator';"
L -c "$SQL"; seguro; R -1 -c "$SQL"
avisar "IPCA atualizado: $per (índice $val)"
