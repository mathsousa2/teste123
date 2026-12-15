#!/bin/bash
# Instala a atualização automática do estudo de ponto no Mac: copia os scripts para ~/Downloads/estudo-ponto-bases/atualizar
# (fora do repositório, que muda de ramo) e agenda no launchd (roda às 3h; se o Mac estiver desligado, roda ao acordar).
#   mensal (dia 15) ........ ipca.sh
#   trimestral (dia 20 de jan/abr/jul/out) ... cnpj.sh
#   trimestral (dia 5 de fev/mai/ago/nov) .... lembrete itbi
#   semestral (dia 10 de mar/set) ............ aprova.sh, gtfs.sh, metro.sh, lembrete geosampa
#   anual (1º de março) ...................... lembrete anual (IPTU, RAIS, Vigitel, ruas)
#   a cada 30 dias (chamado todo dia; age no 30º) ... gavioes.sh (unidades do site + lembrete dos preços do Start)
# Desinstalar: instalar.sh --remover
set -euo pipefail
ORIGEM="$(cd "$(dirname "$0")" && pwd)"; DEST="$HOME/Downloads/estudo-ponto-bases/atualizar"; LA="$HOME/Library/LaunchAgents"
PREF="br.com.m4gestaofitness.estudo-ponto"
remover() { for p in "$LA/$PREF".*.plist; do [ -e "$p" ] || continue; launchctl bootout "gui/$(id -u)" "$p" 2>/dev/null || true; rm -f "$p"; done; }
if [ "${1:-}" = "--remover" ]; then remover; echo "agendamentos removidos"; exit 0; fi
mkdir -p "$DEST" "$LA"; cp "$ORIGEM"/*.sh "$ORIGEM"/*.py "$ORIGEM"/*.js "$DEST/"; chmod +x "$DEST"/*.sh
remover
agenda() { # nome, comando, «Mes:Dia» separados por espaço (Mes vazio = todo mês)
  local nome="$1" cmd="$2"; shift 2
  local datas=""; for md in "$@"; do local m=${md%%:*} d=${md##*:}
    datas+="<dict>${m:+<key>Month</key><integer>$m</integer>}${d:+<key>Day</key><integer>$d</integer>}<key>Hour</key><integer>3</integer><key>Minute</key><integer>0</integer></dict>"; done
  cat > "$LA/$PREF.$nome.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$PREF.$nome</string>
<key>ProgramArguments</key><array><string>/bin/bash</string><string>-lc</string><string>$cmd</string></array>
<key>StartCalendarInterval</key><array>$datas</array>
<key>StandardOutPath</key><string>$HOME/Library/Logs/m4-estudo-ponto/$nome.log</string>
<key>StandardErrorPath</key><string>$HOME/Library/Logs/m4-estudo-ponto/$nome.log</string>
</dict></plist>
P
  launchctl bootstrap "gui/$(id -u)" "$LA/$PREF.$nome.plist"
  echo "agendado: $nome"
}
mkdir -p "$HOME/Library/Logs/m4-estudo-ponto"
agenda ipca "$DEST/ipca.sh" ":15"
agenda cnpj "$DEST/cnpj.sh" "1:20" "4:20" "7:20" "10:20"
agenda itbi "$DEST/lembrete.sh itbi" "2:5" "5:5" "8:5" "11:5"
agenda semestral "$DEST/aprova.sh; $DEST/gtfs.sh; $DEST/metro.sh; $DEST/lembrete.sh geosampa" "3:10" "9:10"
agenda anual "$DEST/lembrete.sh anual" "3:1"
agenda gavioes "$DEST/gavioes.sh" ":"   # todo dia às 3h; o script só age a cada 30 dias
