#!/bin/sh
# Build the static website, ready to upload. Usage: npm run build:web [output-dir]
set -eu
cd "$(dirname "$0")/.."
OUT="${1:-dist}"

npx expo export --platform web --output-dir "$OUT"

# Fetched at runtime by src/shared/lib/database.ts and web-database.ts
mkdir -p "$OUT/assets/data"
for name in surahs ayahs translations_bn tafsir_bn words word_occurrences emotions; do
  cp "assets/data/$name.json" "$OUT/assets/data/"
done
cp node_modules/sql.js/dist/sql-wasm.wasm "$OUT/"
