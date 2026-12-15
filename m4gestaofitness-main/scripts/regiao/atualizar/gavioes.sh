#!/bin/bash
# A CADA 30 DIAS (era 18; o Gustavo escolheu mensal em 27/11/2026) · Gaviões: confere a lista de unidades do site oficial e avisa que é hora de conferir os preços do Start.
# O launchd chama todo dia às 3h; este script só age quando a última conferência tem 30 dias ou mais (o launchd não tem
# «a cada N dias» que sobreviva a reinício). FORCAR=1 roda já.
#  - Lista de unidades (academiagavioes.com.br/unidades): abre sem bloqueio → automática. Compara com o mapa slug → unidade
#    do EVO (gavioes/unidades_evo_id.tsv) e avisa unidade nova, unidade que saiu e unidade que ganhou página de matrícula.
#  - Preços (evo-totem.w12app.com.br): o Cloudflare BLOQUEIA acesso sem navegador real (medido 27/11/2026 com curl e headless).
#    Fonte ASSISTIDA, como ITBI/GeoSampa (lembrete.sh): só avisa; o Claude lê pelo Chrome do Gustavo com coletar_precos.js
#    e grava com precos_gavioes.sh. Não contornar o bloqueio.
. "$(dirname "$0")/comum.sh"
G="$BASES/gavioes"; MARCA="$G/.ultima_conferencia"; MAPA="$G/unidades_evo_id.tsv"
if [ -z "${FORCAR:-}" ] && [ -f "$MARCA" ]; then
  dias=$(( ( $(date +%s) - $(cat "$MARCA") ) / 86400 ))
  [ "$dias" -ge 30 ] || { echo "última conferência há $dias dias (< 30)"; exit 0; }
fi
UA="M4-estudo-de-ponto"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
curl -s -f -m 60 -A "$UA" "https://www.academiagavioes.com.br/unidades/" -o "$T/unidades.html" || { avisar "Gaviões: o site de unidades não respondeu"; exit 1; }
grep -oE 'href="/unidades/item/[^"]+"' "$T/unidades.html" | sed 's#href="/unidades/item/##; s#"##' | sort -u > "$T/slugs.txt"
n=$(wc -l < "$T/slugs.txt" | tr -d ' ')
[ "$n" -ge 50 ] || { avisar "Gaviões: a página de unidades veio com só $n unidades — formato mudou? Nada foi alterado"; exit 1; }
: > "$T/mapa.tsv"
while read -r s; do
  id=$(curl -s -m 30 -A "$UA" "https://www.academiagavioes.com.br/unidades/item/$s" | grep -oE 'evo-totem\.w12app\.com\.br/gavioes/[0-9]+/site/oportunidade' | head -1 | grep -oE '/[0-9]+/' | tr -d / || true)
  printf '%s\t%s\n' "$s" "$id" >> "$T/mapa.tsv"; sleep 1
done < "$T/slugs.txt"
novas=$(cut -f1 "$T/mapa.tsv" | grep -vxF -f <(tail -n +2 "$MAPA" | cut -f1) || true)
sairam=$(tail -n +2 "$MAPA" | cut -f1 | grep -vxF -f <(cut -f1 "$T/mapa.tsv") || true)
abriram=$(join -t $'\t' <(tail -n +2 "$MAPA" | awk -F'\t' '$2==""' | sort) <(awk -F'\t' '$2!=""' "$T/mapa.tsv" | sort) | cut -f1 || true)
cp "$MAPA" "$G/unidades_evo_id.$(date +%F).anterior.tsv"
{ printf 'slug\tevo_unidade\n'; sort "$T/mapa.tsv"; } > "$MAPA"
[ -z "$novas" ] || avisar "Gaviões: unidade(s) nova(s) no site: $(echo $novas)"
[ -z "$sairam" ] || avisar "Gaviões: saiu do site: $(echo $sairam)"
[ -z "$abriram" ] || avisar "Gaviões: ganhou página de matrícula: $(echo $abriram)"
date +%s > "$MARCA"
avisar "Gaviões: $n unidades no site, $(awk -F'\t' '$2!=""' "$T/mapa.tsv" | wc -l | tr -d ' ') com matrícula. Hora de conferir os preços do Start (mensal): peça ao Claude «conferir planos Gaviões»."
