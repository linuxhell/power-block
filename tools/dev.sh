#!/usr/bin/env bash
# Build local dos dois sabores. Uso: tools/dev.sh [lite|full|all] [--test]
set -euo pipefail
cd "$(dirname "$0")/.."
WHAT="${1:-all}"
mkdir -p .upstream
if [ "$WHAT" != full ]; then
  [ -d .upstream/ubol-home ] && git -C .upstream/ubol-home pull -q --depth 1 || git clone -q --depth 1 https://github.com/uBlockOrigin/uBOL-home .upstream/ubol-home
  node tools/build.mjs lite --upstream .upstream/ubol-home --out dist --zip
fi
if [ "$WHAT" != lite ]; then
  if [ ! -d .upstream/uBlock ]; then
    TAG=$(git ls-remote --tags --refs https://github.com/gorhill/uBlock | awk -F/ '{print $3}' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)
    git clone -q --depth 1 --branch "$TAG" https://github.com/gorhill/uBlock .upstream/uBlock
  fi
  make -s -C .upstream/uBlock firefox
  node tools/build.mjs full --upstream .upstream/uBlock --out dist --zip
fi
if [ "${2:-}" = --test ]; then
  python3 tests/e2e_lite.py dist/power-block-lite.chromium
fi
