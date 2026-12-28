#!/bin/bash
# Väljer eller byter familjens lösenord. Kör: bash verktyg/losenord.sh
# Lösenordet lämnar aldrig datorn. Det som skickas är ett saltat fingeravtryck som inte går att läsa baklänges.
set -euo pipefail
cd "$(dirname "$0")/../webb"
echo; echo "Välj ett lösenord för släktsidan. Ta gärna tre eller fyra ord, minst 12 tecken."
echo "Stora och små bokstäver spelar ingen roll. Inget syns medan du skriver, och det ska vara så."; echo
while true; do
  read -r -s -p "Lösenord: " A; echo; read -r -s -p "En gång till: " B; echo
  if [[ "$A" != "$B" ]]; then echo "De två var inte lika. Prova igen."; echo; continue; fi
  if (( ${#A} < 12 )); then echo "Lite för kort, det behöver vara minst 12 tecken."; echo; continue; fi
  break
done
AVTRYCK=$(printf '%s' "$A" | node --input-type=module -e 'import { gorAvtryck } from "./lib/las.js"; let t=""; for await (const d of process.stdin) t+=d; process.stdout.write(gorAvtryck(t));')
unset B
echo; echo "Sparar på Vercel. Det tar ungefär en minut."
printf '%s' "$AVTRYCK" | npx --yes vercel@latest env add FAMILJELOSENORD production --sensitive --force >/dev/null 2>&1 || { echo "Det gick inte att spara lösenordet. Säg till Claude."; exit 1; }
bash ../verktyg/lagg_upp.sh
# Provar det nya lösenordet mot den riktiga siten, precis som en släkting skulle göra
printf '%s' "$A" | node ../verktyg/prova_inloggning.mjs
unset A
# Bromsen mot lösenordsgissning ligger som utkast tills du godkänner den. Är den redan på gör det här inget.
UTKAST=$(npx --yes vercel@latest firewall diff 2>&1 || true)
if [[ "$UTKAST" == *Inloggning* ]]; then
  echo; echo "Sista steget är en broms mot gissningar: högst 20 inloggningsförsök i minuten från samma nät, sedan 5 minuters paus."
  echo "Vercel frågar på engelska om den ska slås på. Skriv y och tryck Enter för ja."; echo
  npx --yes vercel@latest firewall publish || echo "Bromsen är inte på. Säg till Claude, resten fungerar ändå."
fi
echo; echo "Lösenordet gäller nu. De som redan var inloggade behöver skriva in det nya."
