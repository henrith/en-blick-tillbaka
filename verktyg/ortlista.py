#!/usr/bin/env python3
"""Gör site/orter.js: svenska tätorter, småorter och världens huvudstäder med läge, så att formuläret hittar orten man skriver.
Källa: Wikidata (fri data). Kör: python3 verktyg/ortlista.py <tatort.csv> <smaort.csv> <huvudstad.csv>"""
import csv, json, pathlib, re, sys
ROT=pathlib.Path(__file__).resolve().parent.parent; ut={}; tvetydiga=set()
for fil in (sys.argv[1],sys.argv[3],sys.argv[2]):          # tätorter vinner över småorter med samma namn
    egna={}
    for r in csv.DictReader(open(fil,encoding="utf-8")):
        m=re.fullmatch(r"Point\((-?[\d.]+) (-?[\d.]+)\)",r["c"]); n=r["l"].strip()
        if not m or re.fullmatch(r"Q\d+",n) or "|" in n or ";" in n: continue
        egna.setdefault(n,[]).append((round(float(m[2]),2),round(float(m[1]),2),float(r.get("n") or 0)))
    for n,l in egna.items():
        if n in ut or n in tvetydiga: continue
        l.sort(key=lambda x:-x[2]); langt=[x for x in l[1:] if abs(x[0]-l[0][0])>.2 or abs(x[1]-l[0][1])>.4]
        # Samma namn på olika platser: ta den klart största (Lund i Skåne), annars får den som skriver peka på kartan
        if langt and not (l[0][2]>=5000 and l[0][2]>=5*max(x[2] for x in langt)): tvetydiga.add(n)
        else: ut[n]=l[0][:2]
s="|".join(f"{n};{a:g};{b:g}" for n,(a,b) in sorted(ut.items()))
(ROT/"site/orter.js").write_text("window.ORTLISTA="+json.dumps(s,ensure_ascii=False).replace("<","\\u003c")+";\n"); print(len(ut),"orter,",len(tvetydiga),"tvetydiga utelämnade,",len(s.encode())//1024,"kB")
