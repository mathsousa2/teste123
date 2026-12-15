#!/bin/bash
# Baixa os Estabelecimentos do CNPJ (Receita, edição $1) e guarda só os ATIVOS do município de São Paulo (código Receita 7107).
set -euo pipefail
ED="$1"; OUT="$2"; D="https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/$ED"
mkdir -p "$OUT"; cd "$OUT"
for i in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "est$i.csv" ] && continue
  curl -s -f -u "gn672Ad4CF8N6TK:" -o "Estabelecimentos$i.zip" "$D/Estabelecimentos$i.zip"
  unzip -p "Estabelecimentos$i.zip" | iconv -f latin1 -t utf-8 | awk -F'";"' '$6=="02" && $21=="7107"' > "est$i.csv.tmp"
  mv "est$i.csv.tmp" "est$i.csv"; rm "Estabelecimentos$i.zip"; echo "parte $i: $(wc -l < est$i.csv)"
done
[ -s mei.csv ] || { curl -s -f -u "gn672Ad4CF8N6TK:" -o Simples.zip "$D/Simples.zip"
unzip -p Simples.zip | iconv -f latin1 -t utf-8 | awk -F'";"' '$5=="S"' | cut -d';' -f1 > mei.csv; rm Simples.zip; echo "mei: $(wc -l < mei.csv)"; }
[ -s cnaes.csv ] || { curl -s -f -u "gn672Ad4CF8N6TK:" -o Cnaes.zip "$D/Cnaes.zip"; unzip -p Cnaes.zip | iconv -f latin1 -t utf-8 > cnaes.csv; rm Cnaes.zip; }
# Empresas (porte e capital social) só dos CNPJs básicos da cidade (basicos_sp.txt, gerado do banco local:
# estabelecimentos ativos sem MEI). A 1ª coluna do arquivo da Receita vem como "12345678 (aspa só à esquerda).
if [ -s basicos_sp.txt ]; then
  for i in 0 1 2 3 4 5 6 7 8 9; do
    [ -s "emp$i.csv" ] && continue
    curl -s -f -u "gn672Ad4CF8N6TK:" -o "Empresas$i.zip" "$D/Empresas$i.zip"
    unzip -p "Empresas$i.zip" | iconv -f latin1 -t utf-8 | awk -F'";"' 'NR==FNR{k["\""$0]=1; next} ($1 in k)' basicos_sp.txt - > "emp$i.csv.tmp"
    mv "emp$i.csv.tmp" "emp$i.csv"; rm "Empresas$i.zip"; echo "empresas $i: $(wc -l < emp$i.csv)"
  done
fi
