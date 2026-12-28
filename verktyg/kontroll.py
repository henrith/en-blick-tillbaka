#!/usr/bin/env python3
"""Sista kontrollen innan något läggs ut öppet. Kör: python3 verktyg/kontroll.py
Stannar om filerna som är på väg till GitHub ligger på fel ställe eller nämner någon ur data/privat/levande.json.
Finns inte den filen (så är det hos alla utom Henri) kontrolleras bara var filerna ligger."""
import json, pathlib, re, subprocess, sys
ROT = pathlib.Path(__file__).resolve().parent.parent
filer = [f for f in subprocess.run(["git", "-c", "core.quotepath=off", "ls-files", "--cached"], cwd=ROT, capture_output=True, text=True, check=True).stdout.splitlines() if (ROT / f).exists()]
fel = [f"{f} får inte ligga i repot" for f in filer if re.match(r"data/privat/|site/data\.js$|webb/skyddat/", f) or re.search(r"(^|/)\.env|\.vercel/", f)]
privat = ROT / "data/privat/levande.json"
if privat.exists():
    d = json.load(open(privat, encoding="utf-8")); namn = {d["boktitel"]}; ids = set()
    for p in d["personer"]:
        ids.add(p["id"]); hela = re.sub(r"\(.*?\)|, född", "", p["namn"]).split()
        if len(hela) > 1: namn |= {" ".join(hela[:2]), " ".join([hela[0], hela[-1]])}
    monster = re.compile(r"\b(" + "|".join(map(re.escape, sorted(namn))) + r")\b")
    for f in filer:
        if f.startswith(("site/maplibre", "site/orter.js", "site/karta.js", "webb/package-lock")): continue
        t = (ROT / f).read_text(encoding="utf-8")
        fel += [f"{f} rad {t[:m.start()].count(chr(10)) + 1} nämner en levande person" for m in monster.finditer(t)]
        fel += [f"{f} pekar på den levande personen {i}" for i in ids if re.search(rf'"(id|far|mor|person)"\s*:\s*"{re.escape(i)}"', t)]
print("\n".join("STOPP: " + f for f in fel) or f"Inget privat i de {len(filer)} filerna.")
sys.exit(1 if fel else 0)
