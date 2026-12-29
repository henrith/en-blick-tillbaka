#!/usr/bin/env python3
"""Söker i de handskrivna böcker som Riksarkivet har låtit en dator läsa av, främst domböcker från hovrätter och häradsrätter.

Kör:  python3 verktyg/textsok.py Runtorp                    (alla träffar)
      python3 verktyg/textsok.py "Sevallbo Hedesunda" 50    (båda orden, högst 50 volymer)
      python3 verktyg/textsok.py Runtorp 50 1650 1800       (bara volymer från de åren)

Datorn läser ofta fel, så pröva flera stavningar (~ efter ett ord tillåter något fel: Runtorp~1) och läs alltid själva bilden.
Kyrkböckerna är inte avlästa. Sökningen går till Riksarkivets öppna data, som är gjord för program."""
import json, re, sys, urllib.parse, urllib.request
def sok(text, hogst=30, fran=None, till=None):
    ut, forskj = [], 0
    while len(ut) < hogst:
        k = {"transcribed_text": text, "only_digitised_materials": "true", "max": min(50, hogst - len(ut)), "offset": forskj}
        if fran: k["year_min"] = fran
        if till: k["year_max"] = till
        r = urllib.request.Request("https://data.riksarkivet.se/api/records?" + urllib.parse.urlencode(k), headers={"User-Agent": "slaktforskning/1.0"})
        d = json.load(urllib.request.urlopen(r, timeout=60)); nya = d.get("items", [])
        ut += nya; forskj += len(nya)
        if not nya or forskj >= d.get("totalHits", 0): break
    return d.get("totalHits", 0), ut
def bildid(i):
    return next((m.group(1) for v in json.dumps(i.get("_links", {})).split('"') if (m := re.search(r"!([A-Z]?\d+)|bildvisning/(\w+)", v)) and m.group(1)), "")
if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    a = sys.argv[1:] + [None] * 4
    n, l = sok(a[0], int(a[1] or 30), a[2], a[3]); print(f"{n} volymer")
    for i in l:
        m = i["metadata"]; print(f"\n{m.get('referenceCode')}  {m.get('date', '')}  {' > '.join(h['caption'] for h in m.get('hierarchy', []))[:90]}  {bildid(i)}")
        for s in i.get("transcribedText", {}).get("snippets", []): print(f"  {s['pages'][0]['id'] if s.get('pages') else ''}: {re.sub(r'</?em>', '*', s['text'])}")
