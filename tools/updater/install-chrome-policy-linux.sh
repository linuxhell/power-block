#!/usr/bin/env bash
# Power Block Lite — atualização 100% nativa no Linux (Chrome, Chromium, Brave, Edge, Vivaldi)
#
# Instala o .crx assinado via política "ExtensionInstallForcelist". O próprio
# navegador baixa e mantém o Power Block Lite atualizado (como na Chrome Web
# Store), sem modo desenvolvedor. Requer sudo. Para remover: --remove
set -euo pipefail
ID="afjjblfgnlindlmdlmbnkfcjaedgdepl"
UPDATE_URL="https://raw.githubusercontent.com/linuxhell/power-block/main/updates/lite-updates.xml"
DIRS=(
  /etc/opt/chrome/policies/managed
  /etc/chromium/policies/managed
  /etc/brave/policies/managed
  /etc/opt/edge/policies/managed
  /etc/opt/vivaldi/policies/managed
)
for d in "${DIRS[@]}"; do
  if [ "${1:-}" = "--remove" ]; then
    sudo rm -f "$d/power-block-lite.json"
    continue
  fi
  sudo mkdir -p "$d"
  echo "{\"ExtensionInstallForcelist\": [\"${ID};${UPDATE_URL}\"]}" | sudo tee "$d/power-block-lite.json" >/dev/null
done
echo "Pronto. Reinicie o navegador; confira em chrome://policy e chrome://extensions."
