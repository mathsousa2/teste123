#!/bin/bash
# Estabelecimentos ATIVOS do estado de SP FORA da Grande SP (UF=SP, município Receita fora de rmsp_codigos.txt), edição 2026-11,
# e depois as Empresas (porte, capital, razão social) desses CNPJs básicos sem MEI. Baixa um arquivo por vez e apaga o zip.
set -euo pipefail
D="https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/2026-11"
cd "$(dirname "$0")"; C=../cnpj
for i in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "est$i.csv" ] && continue
  curl -s -f -u "gn672Ad4CF8N6TK:" -o "Estabelecimentos$i.zip" "$D/Estabelecimentos$i.zip"
  unzip -p "Estabelecimentos$i.zip" | iconv -f latin1 -t utf-8 | awk -F'";"' 'NR==FNR{k[$0]=1; next} $6=="02" && $20=="SP" && !($21 in k)' $C/rmsp_codigos.txt - > "est$i.csv.tmp"
  mv "est$i.csv.tmp" "est$i.csv"; rm "Estabelecimentos$i.zip"; echo "estab $i: $(wc -l < est$i.csv)"
done
# básicos sem MEI (mei.csv = CNPJ básicos optantes pelo MEI, da mesma edição)
if [ ! -s basicos.txt ]; then
  cut -d';' -f1 est?.csv | tr -d '"' | sort -u > b_all.txt
  tr -d '"' < $C/mei.csv | sort -u > mei_s.txt
  comm -23 b_all.txt mei_s.txt > basicos.txt; rm b_all.txt mei_s.txt; echo "básicos sem MEI: $(wc -l < basicos.txt)"
fi
for i in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "emp$i.csv" ] && continue
  curl -s -f -u "gn672Ad4CF8N6TK:" -o "Empresas$i.zip" "$D/Empresas$i.zip"
  unzip -p "Empresas$i.zip" | iconv -f latin1 -t utf-8 | awk -F'";"' 'NR==FNR{k["\""$0]=1; next} ($1 in k)' basicos.txt - > "emp$i.csv.tmp"
  mv "emp$i.csv.tmp" "emp$i.csv"; rm "Empresas$i.zip"; echo "empresas $i: $(wc -l < emp$i.csv)"
done
echo fim
