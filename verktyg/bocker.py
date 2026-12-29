#!/usr/bin/env python3
"""Listar vilka böcker som finns i ett sockenarkiv hos Riksarkivet, med år och länk till första bilden.

Kör:  python3 verktyg/bocker.py Mortorp            (söker upp sockenarkivet och listar böckerna)
      python3 verktyg/bocker.py SE/VALA/00252      (samma sak, när arkivets beteckning är känd)
      python3 verktyg/bocker.py Mortorp C          (bara serien C, födelseböcker)

Vanliga serier: A husförhörslängder, B in- och utflyttade, C födda, E lysta och vigda, F döda.
Uppgifterna kommer från Riksarkivets öppna data (data.riksarkivet.se och oai-pmh.riksarkivet.se), som är gjord för program."""
import json, re, sys, urllib.parse, urllib.request, xml.etree.ElementTree as ET
def hamta(url):
    r = urllib.request.Request(url, headers={"User-Agent": "slaktforskning/1.0"})
    return urllib.request.urlopen(r, timeout=60).read().decode("utf-8-sig")
def arkiv(namn):
    d = json.loads(hamta("https://data.riksarkivet.se/api/records?" + urllib.parse.urlencode({"text": namn + " kyrkoarkiv", "max": 20})))
    return [(i["metadata"].get("referenceCode", ""), i["caption"], i["metadata"].get("date", "")) for i in d.get("items", []) if i.get("type") == "Fonds"]
def bocker(ref):
    rot = ET.fromstring(hamta("https://oai-pmh.riksarkivet.se/OAI?" + urllib.parse.urlencode({"verb": "GetRecord", "identifier": ref, "metadataPrefix": "oai_ape_ead"})))
    kort = lambda e: e.tag.split("}")[-1]
    ut = []
    def ga(e, serie):
        did = next((x for x in e if kort(x) == "did"), None)
        if kort(e) == "c" and did is not None:
            f = {kort(x): " ".join("".join(x.itertext()).split()) for x in did}
            if e.attrib.get("level") == "series": serie = f.get("unittitle", "")
            elif e.attrib.get("otherlevel") == "volym":
                bild = next((re.search(r"bildvisning/(\w+)", v).group(1) for x in did if kort(x) == "dao" for v in x.attrib.values() if "bildvisning/" in v), "ej skannad")
                ut.append((f.get("unitid", "")[len(ref) + 1:], f.get("unitdate") or f.get("unittitle", ""), serie, bild))
        for x in e: ga(x, serie)
    ga(rot, ""); return ut
if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    ref, serie = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ""
    if not ref.startswith("SE/"):
        l = arkiv(ref); traff = [a for a in l if a[1].lower().startswith(ref.lower())] or l
        if not traff: sys.exit("Hittar inget sockenarkiv med det namnet.")
        print("\n".join(" ".join(a) for a in traff)); ref = traff[0][0]
    for nr, ar, s, bild in bocker(ref):
        if re.match(re.escape(serie) + r"(?![a-zåäö])", nr): print(f"{nr:14} {ar.replace('--', '-'):16} {s[:44]:44} {bild}")
