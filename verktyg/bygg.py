#!/usr/bin/env python3
"""Fogar ihop familjens bok (data/bok.json) med fynden (data/grenar/*.json) till site/data.js, och kontrollerar allt på vägen.

Kör:  python3 verktyg/bygg.py

Personer som kan vara i livet får aldrig ligga i de öppna filerna. De finns i data/privat/, som inte följer med till GitHub.
Saknas den mappen byggs siten ändå, med "Mittpersonen" och "Maken" där de levande annars skulle stå."""
import datetime, json, pathlib, re, sys

ROT = pathlib.Path(__file__).resolve().parent.parent
PRIVAT = ROT / "data/privat/levande.json"
GRANS = datetime.date.today().year - 110      # född senare än så och utan dödsår: kan vara i livet
fel = []
las = lambda f: json.load(open(f, encoding="utf-8"))
def stopp(text): sys.exit("STOPP: " + text)

# ---------- 1. Boken, de levande och lägen på kartan ----------
bok = las(ROT / "data/bok.json")
ORT, AVV, STEG, STOPP, P = dict(bok["orter"]), list(bok["avvikelser"]), {}, {}, {}
TOM = dict(far=None, mor=None, anm="", yrke="", status="osäkert", lager=[], sida="", makar=[], sambor=[], kallor=[], uppgifter=[])
def ny(q, levande): return {**{k: (list(v) if isinstance(v, list) else v) for k, v in TOM.items()}, **q, "levande": levande}
for q in bok["personer"]:
    if q.get("levande"): stopp(f"{q['id']} i data/bok.json är märkt som levande. Levande personer får inte ligga i det öppna repot.")
    P[q["id"]] = ny(q, False)
if PRIVAT.exists():
    priv = las(PRIVAT); ORT.update(priv["orter"])
    for q in priv["personer"]: P[q["id"]] = ny(q, q["levande"])
    for i, extra in priv.get("mer", {}).items(): P[i]["uppgifter"] += extra      # sådant om döda som nämner någon som kan vara i livet
else:
    priv = dict(mitt="mitt", make="make", boktitel="Boken", boknamn="Boken")
    P["mitt"] = ny(dict(id="mitt", namn="Mittpersonen", kon="K", far="emil", mor="ester", status="bok", lager=["bok"], makar=["make"]), True)
    P["make"] = ny(dict(id="make", namn="Maken", kon="M", far="herbert", mor="annie", status="bok", lager=["bok"], makar=["mitt"]), True)
BOK = set(P)
s = las(ROT / "data/socknar.json")
for n, (la, lo, k) in s["_byar"].items(): ORT.setdefault(n, dict(lat=la, lon=lo, kalla=k))
SOCKEN = {n: dict(lat=v[0], lon=v[1], kalla="Wikidata, sockenläge") for n, v in s.items() if n[0] != "_"}

# Platser som finns kvar att se i dag. Gårdar och byar i listan får sitt eget läge på kartan.
PLATSER = las(ROT / "data/platser.json")["platser"] if (ROT / "data/platser.json").exists() else []
for q in PLATSER:
    if q.get("typ") not in ("kyrka", "annat") and q.get("status") != "osäkert" and q.get("egetlage", True):
        for o in q.get("orter", []): ORT.setdefault(o, dict(lat=q["lat"], lon=q["lon"], kalla=q.get("lagekalla", "")))

# Gamla kartor över byar där släkten levde. Bilderna ligger i site/bilder/.
KARTOR = las(ROT / "data/kartor.json")["kartor"] if (ROT / "data/kartor.json").exists() else []
BILDER = {f.name for f in (ROT / "site/bilder").glob("*.jpg")}

# Antal barn per par, räknat i källorna. Används bara till statistiken.
BARN = las(ROT / "data/barn.json")["par"] if (ROT / "data/barn.json").exists() else []

# ---------- 2. Fynden läggs ovanpå boken ----------
NYTT_NAMN = {"sara", "stina-a"}               # här ger arkivet ett annat namn än boken
STATUS = {"belagt", "troligt", "osäkert", "slakt"}
styrkt = set()                                # (person, far/mor) som ett fynd har bekräftat
filer = sorted((ROT / "data/grenar").glob("*.json")) + sorted(f for f in (ROT / "data/privat").glob("*.json") if f != PRIVAT)
for fil in filer:
    try: d = las(fil)
    except json.JSONDecodeError as e: stopp(f"{fil.name} går inte att läsa: rad {e.lineno}, {e.msg}")
    lager, vem = d.get("lager", "arkiv"), d.get("vem", "")
    if lager not in ("arkiv", "slakt"): stopp(f"{fil.name}: lager ska vara arkiv eller slakt")
    for q in d["personer"]:
        i = q["id"]
        if not re.fullmatch(r"[a-z0-9-]{2,60}", i): stopp(f"{fil.name}: id {i!r} får bara ha små bokstäver a till z, siffror och bindestreck")
        if q.get("levande"): stopp(f"{fil.name}: {i} är märkt som levande. Levande personer får inte ligga i det öppna repot.")
        if i not in P: P[i] = ny(dict(id=i, namn=q["namn"], kon=q["kon"]), False)
        p = P[i]
        if p["levande"]: stopp(f"{fil.name}: {i} kan vara i livet och ska inte ha uppgifter i de här filerna")
        if i in NYTT_NAMN: p["namn"] = q["namn"]
        if q.get("status") and q["status"] not in STATUS: fel.append(f"{i}: status {q['status']} finns inte")
        if q.get("status") and (lager == "arkiv" or i not in BOK and "arkiv" not in p["lager"]): p["status"] = q["status"]
        for r in ("far", "mor"):
            v = q.get(r)
            if not v: continue
            if p[r] and p[r] != v: fel.append(f"{i}: {r} är {p[r]} sedan tidigare men {v} i {fil.name}"); continue
            p[r] = v
            if lager == "arkiv": styrkt.add((i, r))
        for lista in ("makar", "sambor"): p[lista] += [m for m in q.get(lista, []) if m not in p[lista]]
        p["kallor"] += [k for k in q.get("kallor", []) if k not in p["kallor"]]
        p["uppgifter"] += [dict(u, lager=lager, **({"vem": vem} if vem else {})) for u in q.get("uppgifter", [])]
        if lager not in p["lager"]: p["lager"].append(lager)
        if q.get("yrke"): p["yrke"] = p["yrke"] or q["yrke"]
        if q.get("tilltal"): p["tilltal"] = q["tilltal"]          # frivilligt: namnet som personen kallades i vardagen
        if q.get("anm"): p["anm"] = q["anm"]
    for a in d.get("avvikelser", []):
        AVV = [b for b in AVV if (b["titel"], b["person"]) != (a["titel"], a["person"])] + [a]
    STEG.update(d.get("steg") or {}); STOPP.update(d.get("stopp") or {})
# Makar och sambor ska peka på varandra
for lista in ("makar", "sambor"):
    for p in list(P.values()):
        for m in p[lista]:
            if m in P and p["id"] not in P[m][lista]: P[m][lista].append(p["id"])
# "Årtalet saknas i boken" behövs inte längre när arkivet har gett födelseåret
for p in P.values():
    if any(u["typ"] == "född" and u.get("ar") and u["lager"] != "bok" for u in p["uppgifter"]):
        p["uppgifter"] = [u for u in p["uppgifter"] if not (u["typ"] == "levde" and "saknas i boken" in u["text"])]
# Föräldraband som bara boken känner till, hos personer som i övrigt är funna i arkivet
for p in P.values():
    b = [r for r in ("far", "mor") if p[r] and "arkiv" in p["lager"] and (p["id"], r) not in styrkt]
    if b and not p["levande"]: p["lankbok"] = b

# ---------- 3. Orter utan eget läge visas vid sin socken ----------
for p in P.values():
    for u in p["uppgifter"]:
        o = u.get("ort")
        if not o or o in ORT: continue
        sn = o.split(", ")[-1]
        if sn in SOCKEN: ORT.setdefault(sn, SOCKEN[sn])
        if sn not in ORT: fel.append(f"{p['id']}: orten {o} saknar läge. Lägg till den i data/socknar.json")
        elif sn != o: u["karta"] = sn

# ---------- 4. Levande personer ----------
def ett(p, t):
    a = [u for u in p["uppgifter"] if u["typ"] == t and u.get("ar")]
    return next((u["ar"] for u in a if u["lager"] == "arkiv"), a[0]["ar"] if a else None)
for p in P.values():
    if p["levande"]:   # för dem behålls bara födelsedatum och orter
        p.update(uppgifter=[u for u in p["uppgifter"] if u["typ"] in ("född", "bodde")], kallor=[], anm="", yrke="")
        for u in p["uppgifter"]:
            if u["typ"] == "född" and not re.fullmatch(r"(\d{1,2} [a-z]+ )?(19|20)\d\d", u["text"]): stopp(f"{p['id']} har mer än ett födelsedatum: {u['text']}")
    elif not any(u["typ"] == "död" for u in p["uppgifter"]) and p["id"] not in {q["id"] for q in priv.get("personer", [])}:
        barn = [ett(b, "född") for b in P.values() if p["id"] in (b["far"], b["mor"]) and ett(b, "född")]
        ar = ett(p, "född") or min([u["ar"] for u in p["uppgifter"] if u.get("ar")] + barn, default=None)   # utan födelseår: äldsta uppgiften, eller äldsta barnet
        if ar is None: stopp(f"{p['id']} har inget årtal alls. Lägg till ett som visar att personen inte lever, annars hör personen inte hemma här.")
        if ar > GRANS: stopp(f"{p['id']} ({ar}) har inget dödsår och kan vara i livet. Ta bort personen ur filen, eller lägg till dödsåret.")

# ---------- 5. Rimlighet ----------
for p in P.values():
    f, dog = ett(p, "född"), ett(p, "död")
    for r in (p["far"], p["mor"], *p["makar"], *p["sambor"]):
        if r and r not in P: fel.append(f"{p['id']}: pekar på {r} som saknas")
    for m in set(p["makar"]) & set(p["sambor"]): fel.append(f"{p['id']}: {m} står både under makar och sambor")
    for r in ("far", "mor"):
        e = P.get(p[r]) and ett(P[p[r]], "född")
        if P.get(p[r]) and P[p[r]]["kon"] != ("M" if r == "far" else "K"): fel.append(f"{p['id']}: {r} har fel kön")
        if e and f and not 16 <= f - e <= (49 if r == "mor" else 65): fel.append(f"{p['id']}: {r} var {f-e} år vid födseln")
    if f and dog and not 0 <= dog - f <= 105: fel.append(f"{p['id']}: blev {dog-f} år")
    for u in p["uppgifter"]:
        if u["typ"] not in ("född", "död", "gift", "bodde", "levde", "mer"): fel.append(f"{p['id']}: typen {u['typ']} finns inte")
        if f and u.get("ar") and u["ar"] < f: fel.append(f"{p['id']}: {u['typ']} {u['ar']} före födelsen {f}")
        if dog and u.get("ar") and u["ar"] > dog + 1: fel.append(f"{p['id']}: {u['typ']} {u['ar']} efter döden {dog}")
        if u["lager"] != "bok" and not u.get("kalla"): fel.append(f"{p['id']}: uppgift utan källa: {u['text']}")
    if "arkiv" in p["lager"] and not p["kallor"]: fel.append(f"{p['id']}: arkivfynd utan källa")
    for k in p["kallor"]:
        if not k.get("ref"): fel.append(f"{p['id']}: en källa saknar ref")
        if k.get("klipp") and k["klipp"] not in BILDER: fel.append(f"{p['id']}: bilden {k['klipp']} finns inte i site/bilder")
        b = k.get("bomarke")
        if b and not (k.get("klipp") and isinstance(b.get("ar"), int) and b.get("ort") and b.get("text")): fel.append(f"{p['id']}: ett bomärke ska ha ar, ort och text, och källan ett klipp")
    if "tilltal" in p and not (isinstance(p["tilltal"], str) and 0 < len(p["tilltal"].strip()) <= 40): fel.append(f"{p['id']}: tilltal ska vara ett namn på högst 40 tecken, eller utelämnas")
    if p["status"] == "belagt" and not p["kallor"]: fel.append(f"{p['id']}: belagt men utan läst original")
for vad, lista in (("steg", STEG), ("stopp", STOPP)):
    for i in lista:
        if i not in P: fel.append(f"{vad}: {i} saknas")
for a in AVV:
    if a["person"] and a["person"] not in P: fel.append(f"fråga: {a['person']} saknas")

orter = {u["ort"] for p in P.values() if not p["levande"] for u in p["uppgifter"] if u.get("ort")}; sett = set()
for q in PLATSER:
    i = q.get("id", ""); vad = f"data/platser.json, {i or q.get('namn')}"
    if not re.fullmatch(r"[a-z0-9-]{2,60}", i) or i in sett: fel.append(f"{vad}: id saknas, är dubbelt eller har otillåtna tecken")
    sett.add(i)
    for k in ("namn", "omrade", "finns", "familjen"):
        if not q.get(k): fel.append(f"{vad}: {k} saknas")
    if q.get("typ") not in ("kyrka", "gård", "by", "torp", "bruk", "herrgård", "gruva", "ruin", "annat"): fel.append(f"{vad}: typen {q.get('typ')} finns inte")
    if q.get("status") not in ("belagt", "troligt", "osäkert"): fel.append(f"{vad}: status {q.get('status')} finns inte")
    if q.get("besok") not in ("öppet", "utifrån", "platsen"): fel.append(f"{vad}: besok ska vara öppet, utifrån eller platsen")
    if q.get("status") != "belagt" and not q.get("osakert"): fel.append(f"{vad}: skriv i osakert vad som inte är visat")
    if not (55 < q.get("lat", 0) < 70 and 10 < q.get("lon", 0) < 25): fel.append(f"{vad}: läget ligger inte i Sverige")
    if not q.get("kallor") or any(not k.get("titel") or not k.get("url", "").startswith("https://") for k in q["kallor"]): fel.append(f"{vad}: varje plats ska ha minst en källa med titel och en adress som börjar med https")
    fel += [f"{vad}: ingen i trädet har orten {o}" for o in q.get("orter", []) if o not in orter]
    if q.get("socken") and not any(o.split(", ")[-1] == q["socken"] for o in orter): fel.append(f"{vad}: ingen i trädet har socknen {q['socken']}")

for q in KARTOR:
    vad = f"data/kartor.json, {q.get('by')} {q.get('ar')}"
    for k in ("by", "akt", "text"):
        if not q.get(k): fel.append(f"{vad}: {k} saknas")
    if q.get("bild") not in BILDER: fel.append(f"{vad}: bilden {q.get('bild')} finns inte i site/bilder")
    if not isinstance(q.get("ar"), int) or q["ar"] > datetime.date.today().year - 70: fel.append(f"{vad}: ar saknas, eller så är kartan yngre än 70 år och får inte visas fritt")
    if not q.get("url", "").startswith("https://"): fel.append(f"{vad}: url ska börja med https")
    if not q.get("orter"): fel.append(f"{vad}: orter saknas")
    fel += [f"{vad}: ingen i trädet har orten {o}" for o in q.get("orter", []) if o not in orter]
for b in sorted(BILDER):
    if not re.fullmatch(r"[a-z0-9-]+\.jpg", b): fel.append(f"site/bilder/{b}: namnet får bara ha små bokstäver a till z, siffror och bindestreck")

sett = set()
for q in BARN:
    par = (q.get("far"), q.get("mor")); vad = f"data/barn.json, {par[0]} och {par[1]}"
    if par[0] not in P or par[1] not in P: fel.append(f"{vad}: personen saknas"); continue
    if P[par[0]]["levande"] or P[par[1]]["levande"]: fel.append(f"{vad}: levande personer räknas ur trädet och ska inte stå här")
    if par in sett: fel.append(f"{vad}: paret står två gånger")
    sett.add(par); kanda = sum((b["far"], b["mor"]) == par for b in P.values())
    if not isinstance(q.get("antal"), int) or q["antal"] < max(1, kanda): fel.append(f"{vad}: antal är {q.get('antal')} men trädet har {kanda} barn")
    if not q.get("bilder"): fel.append(f"{vad}: skriv bildnumret där barnen är räknade")

# ---------- 6. Skriv filen ----------
ut = dict(mitt=priv["mitt"], make=priv["make"], boknamn=priv["boknamn"], boktitel=priv["boktitel"], personer=list(P.values()), orter=ORT, avvikelser=AVV, platser=PLATSER, kartor=KARTOR, barn=[[q["far"], q["mor"], q["antal"], bool(q.get("alla"))] for q in BARN], steg=STEG, stopp=STOPP, uppdaterad=datetime.date.today().isoformat())
text = json.dumps(ut, ensure_ascii=False, indent=0).replace("<", "\\u003c")
if priv["boktitel"] != "Boken": text = re.sub(r"\b[Bb]oken, s\.", priv["boktitel"] + ", s.", text)
(ROT / "site/data.js").write_text("window.SLAKT=" + text + ";\n", encoding="utf-8")
n = lambda t: sum(t in p["lager"] for p in P.values())
print(f"{len(P)} personer: boken {n('bok')}, arkiv {n('arkiv')}, släkten {n('slakt')}, varav nya {len(set(P)-BOK)}. {len(ORT)} orter, {len(PLATSER)} platser som finns kvar.")
print("Med de levande ur data/privat." if PRIVAT.exists() else "Utan levande personer (data/privat saknas, och så ska det vara i det öppna repot).")
print("\n".join("FEL " + f for f in fel) or "Inga fel.")
sys.exit(1 if fel else 0)
