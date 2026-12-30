#!/usr/bin/env bash
# Build the production site in a throwaway copy, exactly as .github/workflows/publish.yml does.
# Usage: build.sh <output folder>   (must be new, or one this script made earlier)
set -euo pipefail
out="${1:?usage: build.sh <output folder>}"
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
if [ -e "$out" ] && [ ! -f "$out/.bb-verify" ]; then
  echo "$out exists and was not made by this script; choose another folder" >&2; exit 1
fi
rm -rf "$out"; mkdir -p "$out"; touch "$out/.bb-verify"
cp -R "$repo/." "$out/"
venv="$out/.venv"
python3 -m venv "$venv"
"$venv/bin/pip" install -q --disable-pip-version-check "Markdown==3.10.2" "PyYAML==6.0.3" "pillow==12.2.0"
cd "$out/opus-site-src"
"$venv/bin/python" build.py
"$venv/bin/python" make_production.py
