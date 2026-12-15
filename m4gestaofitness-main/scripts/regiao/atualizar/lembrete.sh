#!/bin/bash
# Fontes que ficam ASSISTIDAS (mudam de formato ou o site bloqueia download automático): só avisa que é hora.
# Uso: lembrete.sh itbi|geosampa|anual
. "$(dirname "$0")/comum.sh"
case "${1:-}" in
  itbi) avisar "Hora de atualizar o ITBI (vendas de imóveis): mande ao Claude o link do arquivo novo da Prefeitura (Finanças › ITBI › Guias pagas).";;
  geosampa) avisar "Hora de atualizar as camadas do GeoSampa (escolas, parques, HIS, zoneamento) do estudo de ponto: peça ao Claude.";;
  anual) avisar "Atualização anual do estudo de ponto: IPTU novo, RAIS do ano, Vigitel e ruas (OpenStreetMap). Peça ao Claude.";;
  *) echo "uso: lembrete.sh itbi|geosampa|anual"; exit 1;;
esac
