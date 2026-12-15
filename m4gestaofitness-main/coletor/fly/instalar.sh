#!/bin/bash
# Instala o coletor no Fly.io — o GUSTAVO roda (o login no Fly é dele; a senha do banco vai do arquivo para o segredo do Fly
# sem aparecer na tela). Rodar da raiz do repositório:  bash coletor/fly/instalar.sh
# Pré-requisito: flyctl instalado e «fly auth login» feito.
set -euo pipefail
APP=m4-coletor; REGIAO=gru
cd "$(git rev-parse --show-toplevel)"
fly apps create "$APP" --org personal 2>/dev/null || echo "app $APP já existe"
fly volumes list -a "$APP" | grep -q coletor_dados || fly volumes create coletor_dados --region "$REGIAO" --size 5 -a "$APP" --yes
# senha do banco: lida de ~/.config/m4/supabase-db.env e passada direto ao Fly (não é impressa)
set -a; . "$HOME/.config/m4/supabase-db.env"; set +a
printf 'DB_URL=%s\n' "$DB_URL" | fly secrets import -a "$APP"
# semente: o estado já lido no Mac (TotalPass 15,7 mil academias, Wellhub) vai na imagem — a 1ª execução não relê tudo
rm -rf coletor/fly/semente; mkdir -p coletor/fly/semente
cp -R "$HOME/Downloads/estudo-ponto-bases/coletor/." coletor/fly/semente/ 2>/dev/null || true
ROTULO="v$(date +%Y%m%d%H%M)"
fly deploy --config coletor/fly/fly.toml --dockerfile coletor/fly/Dockerfile --build-only --push --image-label "$ROTULO" -a "$APP"
# máquina agendada: liga 1x por dia, roda o roteiro e desliga; o disco guarda o estado do TotalPass/Wellhub
rm -rf coletor/fly/semente
fly machine run "registry.fly.io/$APP:$ROTULO" --schedule daily --region "$REGIAO" --vm-memory 1024 \
  --volume coletor_dados:/dados -a "$APP" --name coletor-diario \
  --env COLETOR_UFS="$(grep -oE 'COLETOR_UFS = "[^"]+"' coletor/fly/fly.toml | cut -d'"' -f2)"
echo "Pronto. Execuções: tabela regiao_coleta_execucao no banco. Logs: fly logs -a $APP"
