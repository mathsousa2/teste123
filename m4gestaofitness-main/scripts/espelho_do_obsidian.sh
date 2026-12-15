#!/bin/bash
# Espelho do Obsidian — põe o clone principal (a pasta que o Obsidian abre: ~/Downloads/m4-repo/M4) no origin/main.
# Rode depois de cada merge:   bash scripts/espelho_do_obsidian.sh [caminho do clone]
#
# Para sem mexer em nada quando houver:
#   - arquivo rastreado modificado (fora o src/routeTree.gen.ts, que é gerado e volta ao do commit);
#   - arquivo solto que o main traz com conteúdo DIFERENTE (pode ser a versão sem redação — decida à mão).
# Solto IDÊNTICO ao do main vai para <.git>/espelho-guarda/<data UTC>/ — o git recoloca os mesmos bytes.
# Solto que o main não tem fica onde está, e a contagem final diz quantos são: solto no cofre é registro
# fora do git (em 08/10 eram 63, de 15/09 a 03/10).
set -eo pipefail

R="${1:-$HOME/Downloads/m4-repo}"
cd "$R"
ALVO=origin/main
GERADO=src/routeTree.gen.ts

git fetch -q origin main

mods=$(git status --porcelain=v1 --untracked-files=no | grep -v " $GERADO\$" || true)
if [ -n "$mods" ]; then
  echo "PARE: arquivo rastreado modificado — commite ou guarde antes:"
  echo "$mods"
  exit 1
fi

iguais=$(mktemp)
difere=0
while IFS= read -r -d '' f; do
  if git cat-file -e "$ALVO:$f" 2>/dev/null; then
    if git show "$ALVO:$f" | cmp -s - "$f"; then
      printf '%s\0' "$f" >> "$iguais"
    else
      echo "DIFERE do main: $f"
      difere=1
    fi
  fi
done < <(git ls-files --others --exclude-standard -z)
if [ "$difere" = 1 ]; then
  echo "PARE: solto com conteúdo diferente do main — nada foi mexido"
  exit 1
fi

ramo=$(git branch --show-current)
antes=$(git rev-parse --short HEAD)
fora=$(git rev-list --count "$ALVO..HEAD")

guarda="$(git rev-parse --absolute-git-dir)/espelho-guarda/$(date -u +%Y%m%d_%H%M%S)"
n=0
while IFS= read -r -d '' f; do
  mkdir -p "$guarda/$(dirname "$f")"
  mv "$f" "$guarda/$f"
  n=$((n + 1))
done < "$iguais"
rm -f "$iguais"

git checkout -q -- "$GERADO" 2>/dev/null || true

if git show-ref -q --verify refs/heads/main; then
  [ "$ramo" = main ] || git switch -q main
  git merge -q --ff-only "$ALVO"
else
  git switch -q -c main --track "$ALVO"
fi

echo "espelho: ${ramo:-HEAD solto} $antes → main $(git rev-parse --short HEAD)"
[ "$fora" = 0 ] || echo "  o ramo ${ramo:-anterior} tem $fora commit(s) fora do main — continua existindo, nada se perdeu"
[ "$n" = 0 ] || echo "  $n solto(s) idêntico(s) ao main guardado(s) em $guarda"
echo "  soltos que ficam (fora do git): $(git ls-files --others --exclude-standard | wc -l | tr -d ' ')"
