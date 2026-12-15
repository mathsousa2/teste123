#!/bin/bash
# Peças comuns da atualização automática das bases do estudo de ponto (scripts/regiao/atualizar/*.sh).
# Regras que vieram de incidentes de 26/11/2026:
#  - disco de 2 GB encheu na 1ª carga (banco fora do ar ~6 min);
#  - envio da Grande SP gerou 4 GB de WAL e o Supabase pôs o M4 INTEIRO em somente leitura (~21h45–21h50).
# Por isso: todo envio vai em LOTES, mede banco + WAL contra o disco antes de cada lote, espera o WAL baixar
# e PARA sozinho se passar do limite. Nada aqui imprime a DB_URL (lida de ~/.config/m4/supabase-db.env).
set -euo pipefail
set -a; . "$HOME/.config/m4/supabase-db.env"; set +a
[ -n "${DB_URL:-}" ] || { echo "DB_URL ausente"; exit 1; }

BASES="$HOME/Downloads/estudo-ponto-bases"
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOGS="$HOME/Library/Logs/m4-estudo-ponto"; mkdir -p "$LOGS"
# Tamanho do disco do Supabase em GB (o SQL não enxerga; atualize aqui quando mudar no painel).
DISCO_GB=${DISCO_GB:-$(cat "$HOME/.config/m4/supabase-disco-gb" 2>/dev/null || echo 8)}
USO_MAX=${USO_MAX:-0.70}      # para se banco + WAL passar de 70% do disco
WAL_ESPERA_GB=${WAL_ESPERA_GB:-4.3}  # entre lotes, espera o WAL voltar abaixo disso (o patamar normal é 4 GB = max_wal_size)
LOTE=${LOTE:-200000}          # linhas por lote

L() { psql -h localhost -d regiao -v ON_ERROR_STOP=1 -q "$@"; }
R() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "set statement_timeout = 0" "$@" 2>&1 | sed -E 's#postgres(ql)?://[^ ]+#<oculto>#g'; return "${PIPESTATUS[0]}"; }
Rv() { psql "$DB_URL" -Atc "$1" 2>&1 | sed -E 's#postgres(ql)?://[^ ]+#<oculto>#g'; }

avisar() { # notificação no Mac + linha no log
  echo "$(date '+%F %T') $*" | tee -a "$LOGS/atualizacoes.log"
  osascript -e "display notification \"${*//\"/}\" with title \"M4 · Estudo de ponto\"" >/dev/null 2>&1 || true
}

# banco + WAL em GB; somente leitura = para tudo
medir() { Rv "select round((pg_database_size(current_database()) + (select sum(size) from pg_ls_waldir()))/1024.0^3, 2) || '|' || round((select sum(size) from pg_ls_waldir())/1024.0^3, 2) || '|' || current_setting('default_transaction_read_only')"; }
seguro() {
  local m tot wal ro; m=$(medir); tot=${m%%|*}; wal=$(echo "$m" | cut -d'|' -f2); ro=${m##*|}
  [ "$ro" = "off" ] || { avisar "PAROU: banco em somente leitura"; exit 1; }
  awk -v t="$tot" -v d="$DISCO_GB" -v u="$USO_MAX" 'BEGIN{exit !(t < d*u)}' || { avisar "PAROU: banco+WAL ${tot} GB passou de ${USO_MAX} do disco (${DISCO_GB} GB)"; exit 1; }
  local n=0
  while awk -v w="$wal" -v l="$WAL_ESPERA_GB" 'BEGIN{exit !(w > l)}'; do  # deixa o WAL ser arquivado
    n=$((n + 1)); [ $n -gt 60 ] && { avisar "PAROU: WAL não baixou de ${WAL_ESPERA_GB} GB em 1 h"; exit 1; }
    sleep 60; m=$(medir); wal=$(echo "$m" | cut -d'|' -f2)
  done
}

# enviar <tabela> "<colunas>" "<select local com as mesmas colunas, ORDENADO>" "<sql que apaga a marca no Supabase>"
# Apaga a marca (em lotes também) e insere de novo em lotes de $LOTE linhas, medindo antes de cada lote.
enviar() {
  local tab="$1" cols="$2" sel="$3" apaga="$4" total off=0
  total=$(L -Atc "select count(*) from ($sel) x")
  echo "== $tab: $total linhas"
  seguro
  # apagar em lotes: «delete ... where ctid in (select ctid ... limit N)» até não sobrar
  if [ -n "$apaga" ]; then
    while :; do
      seguro
      local n; n=$(Rv "with d as (delete from $tab where ctid in (select ctid from $tab where $apaga limit $LOTE) returning 1) select count(*) from d")
      [ "${n:-0}" -gt 0 ] || break
    done
  fi
  while [ "$off" -lt "$total" ]; do
    seguro
    L -c "\\copy ($sel offset $off limit $LOTE) to stdout" | R -1 -c "\\copy $tab($cols) from stdin"
    off=$((off + LOTE)); echo "  $([ $off -lt $total ] && echo $off || echo $total)/$total"
  done
}

# SO_LOCAL=1: ensaio — monta tudo no banco local, mas não escreve no Supabase (só lê dele).
if [ -n "${SO_LOCAL:-}" ]; then
  R() { echo "  [só local] escrita no Supabase pulada"; }
  seguro() { :; }
  enviar() { echo "  [só local] envio de $1 pulado ($(L -Atc "select count(*) from ($3) x") linhas prontas)"; }
fi
