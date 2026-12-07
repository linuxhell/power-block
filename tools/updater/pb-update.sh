#!/usr/bin/env bash
# Power Block Lite — atualizador para instalação "sem empacotar" (Linux/macOS)
#
#   ./pb-update.sh                 baixa/atualiza em ~/.local/share/power-block-lite
#   ./pb-update.sh --dir /caminho  usa outra pasta
#   ./pb-update.sh --install-timer instala um timer systemd (a cada 3 h)
#
# Carregue a pasta UMA vez em chrome://extensions (Modo do desenvolvedor →
# "Carregar sem compactação"). Depois disso este script troca os arquivos
# e a própria extensão percebe a versão nova e se recarrega sozinha.
set -euo pipefail
REPO="linuxhell/power-block"
DIR="${HOME}/.local/share/power-block-lite"

while [ $# -gt 0 ]; do
  case "$1" in
    --dir) DIR="$2"; shift 2 ;;
    --install-timer)
      mkdir -p "${HOME}/.config/systemd/user"
      SELF="$(readlink -f "$0")"
      cat > "${HOME}/.config/systemd/user/power-block-update.service" <<UNIT
[Unit]
Description=Power Block Lite updater
[Service]
Type=oneshot
ExecStart=${SELF} --dir ${DIR}
UNIT
      cat > "${HOME}/.config/systemd/user/power-block-update.timer" <<UNIT
[Unit]
Description=Atualiza o Power Block Lite a cada 3 horas
[Timer]
OnBootSec=2min
OnUnitActiveSec=3h
Persistent=true
[Install]
WantedBy=timers.target
UNIT
      systemctl --user daemon-reload
      systemctl --user enable --now power-block-update.timer
      echo "Timer instalado. Status: systemctl --user list-timers power-block-update.timer"
      exit 0 ;;
    *) echo "opção desconhecida: $1"; exit 2 ;;
  esac
done

API="https://api.github.com/repos/${REPO}/releases?per_page=30"
JSON="$(curl -fsSL "$API")"
read -r TAG URL < <(python3 - "$JSON" <<'PY'
import json, sys, re
rels = [r for r in json.loads(sys.argv[1]) if not r['draft'] and not r['prerelease'] and r['tag_name'].startswith('lite-v')]
key = lambda r: [int(x) for x in re.findall(r'\d+', r['tag_name'])]
rels.sort(key=key, reverse=True)
if not rels: sys.exit(1)
r = rels[0]
asset = next(a for a in r['assets'] if a['name'].endswith('.chromium.zip'))
print(r['tag_name'], asset['browser_download_url'])
PY
)
NEW="${TAG#lite-v}"
CUR=""
[ -f "${DIR}/manifest.json" ] && CUR="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "${DIR}/manifest.json")"
if [ "$NEW" = "$CUR" ]; then echo "Power Block Lite ${CUR} já está atualizado."; exit 0; fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
curl -fsSL -o "${TMP}/pb.zip" "$URL"
mkdir -p "${TMP}/x" "${DIR}"
unzip -q "${TMP}/pb.zip" -d "${TMP}/x"
[ -f "${TMP}/x/manifest.json" ] || { echo "pacote inválido"; exit 1; }
# manifest.json por último: a extensão só "vê" a versão nova quando tudo já foi copiado
rsync -a --delete --exclude manifest.json "${TMP}/x/" "${DIR}/"
cp "${TMP}/x/manifest.json" "${DIR}/manifest.json"
echo "Power Block Lite atualizado: ${CUR:-nenhuma} → ${NEW} em ${DIR}"
