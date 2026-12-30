#!/bin/bash
# Hämtar det senaste från GitHub, bygger siten och lägger upp den på familjens webbadress. Kör: bash verktyg/lagg_upp.sh
# Fungerar bara på Henris dator, där data/privat och inloggningen till Vercel finns.
set -euo pipefail
cd "$(dirname "$0")/.."
ADRESS="https://en-blick-tillbaka.vercel.app"
main() {
  [[ -f data/privat/levande.json ]] || { echo "STOPP: data/privat/levande.json saknas. Då skulle siten bli utan de levande."; exit 1; }
  git fetch -q origin main && git merge -q --ff-only origin/main || { echo "STOPP: det gick inte att hämta ändringarna från GitHub. Säg till Claude."; exit 1; }
  python3 verktyg/bygg.py
  mkdir -p webb/skyddat/bilder; cp site/*.html site/*.js site/*.mjs site/maplibre-gl.css webb/skyddat/; cp site/bilder/*.jpg webb/skyddat/bilder/   # skyddat/ går bara att nå genom inloggningen
  cd webb
  npx --yes vercel@latest deploy --prod --yes 2>&1 | grep -v -i 'EBADENGINE' | tail -4
  # Kontroll: utan lösenord ska ingen uppgift om släkten synas. Alla adresser provas samtidigt.
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; n=0
  for v in "" index.html forska.html data.js sida.js siffror.js kartan.js bilder/bom-jan.jpg skyddat/bilder/bom-jan.jpg skyddat/data.js webb/skyddat/data.js data/privat/levande.json "api/sida?vag=data.js" api/tillagg lib/las.js package.json; do
    n=$((n+1)); ( curl -sS --max-time 30 -o "$T/$n.svar" -w '%{http_code}' "$ADRESS/$v" > "$T/$n.kod" || echo 000 > "$T/$n.kod"; echo "$v" > "$T/$n.vag" ) &
  done; wait
  for i in $(seq 1 $n); do
    s=$(cat "$T/$i.kod")
    if [[ "$s" != 401 && "$s" != 503 ]] || grep -qaE 'SLAKT|Thunberg|personer|scrypt|JFIF' "$T/$i.svar"; then echo "STOPP: /$(cat "$T/$i.vag") svarade $s utan lösenord. Ta ner siten och kontrollera."; exit 1; fi
  done
  echo "Klart. $ADRESS är uppdaterad och låst (svar utan lösenord: $s)."
}
main "$@"; exit
