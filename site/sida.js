"use strict";
{
// ---------- Hjälpfunktioner ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const GRUND = window.SLAKT;
let D, P, ORT, S, GEN, ANOR, alla, anorna, tillagg = [], borttagna = []; // räknas fram av laddaIn() varje gång någon lägger till något
const FARG = {bok:"var(--guld)", arkiv:"var(--bla)", slakt:"var(--ros)"}, HEX = {bok:"#f6d55c", arkiv:"#9db2f5", slakt:"#f08fa9"}; // samma färger som i index.html, kartan behöver dem som siffror
const MITT = GRUND.mitt, MAKE = GRUND.make, PRIVATA_NAMN = MITT !== "mitt"; // paret i mitten av trädet, bestäms av bygg.py
const VEM = {bok:GRUND.boknamn, arkiv:"Arkivfynd", slakt:"Släktingar"};
const NIVA = {belagt:"Belagt i original", troligt:"Troligt", "osäkert":"Osäkert", bok:"Bara i boken än så länge", slakt:"Berättat av släkten"};
const TYP = {"född":"Född", bor:"Bor", "död":"Död", gift:"Gift", bodde:"Bodde", levde:"Levde", mer:"Mer"};
let vem = "alla";

// Säkerhetsmärke: fylld, halv, tom cirkel, eller liten bok
const marke = n => `<svg viewBox="0 0 14 14" aria-hidden="true">${{
  belagt:'<circle cx="7" cy="7" r="6" fill="#f4eee4"/>',
  troligt:'<circle cx="7" cy="7" r="5.2" fill="none" stroke="#f4eee4" stroke-width="1.6"/><path d="M7 1.8a5.2 5.2 0 0 1 0 10.4z" fill="#f4eee4"/>',
  "osäkert":'<circle cx="7" cy="7" r="5.2" fill="none" stroke="#f4eee4" stroke-width="1.6" stroke-dasharray="2.4 2"/>',
  bok:'<path d="M7 3.2C5.4 2 3 2 1.4 2.6v8.8C3 10.8 5.4 10.8 7 12c1.6-1.2 4-1.2 5.6-.6V2.6C11 2 8.6 2 7 3.2zm0 0V12" fill="none" stroke="#c2b8ab" stroke-width="1.3"/>',
  slakt:'<path d="M1.5 2.2h11v7.2H6.6L3.6 12V9.4H1.5z" fill="none" stroke="#c2b8ab" stroke-width="1.3" stroke-linejoin="round"/>'}[n] || ""}</svg>`;
const nivaHtml = p => p.levande ? "" : `<span class="m">${marke(p.status)}${esc(NIVA[p.status])}</span>`;

// Bästa uppgift av en typ: arkivet först, sedan släktens rättelser, sedan boken
const upp = (p, t) => { const a = p.uppgifter.filter(u => u.typ === t); return a.find(u => u.lager === "arkiv" && u.ar) || a.findLast(u => u.lager === "slakt" && u.ar) || a.find(u => u.ar) || a.findLast(u => u.ort) || a[0]; };
// Orten kan komma från en annan uppgift än året
const fodort = p => upp(p, "född")?.ort || p.uppgifter.findLast(u => u.typ === "född" && u.ort)?.ort || "";
const bor = p => p.uppgifter.find(u => u.typ === "bor")?.ort || "";
// Bara en riktig födelseort, inte orten där boken säger att familjen bodde då
const saker = p => p.uppgifter.findLast(u => u.typ === "född" && u.ort && !u.hem)?.ort || "";
const fodd = p => upp(p, "född")?.ar, dod = p => upp(p, "död")?.ar;
// Hela datum. I släktens tillägg ligger dagen i fdag, som "05-03", bredvid året i fodd. För den som har dött finns ddag och dod.
const MANAD = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const dag = u => { const m = u?.text.match(/(\d{1,2}) (januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\)? (\d{4})/i); return m ? {ar:+m[3], man:MANAD.indexOf(m[2].toLowerCase()), dag:+m[1]} : null; };
const DAGF = {fodd:"fdag", dod:"ddag"}, fullt = (t, f = "fodd") => { const d = t[DAGF[f]]; return !t[f] ? "" : d ? `${+d.slice(3)} ${MANAD[d.slice(0, 2) - 1]} ${t[f]}` : String(t[f]); };
const datumtext = (u, kort) => { const d = dag(u); return d ? `${d.dag} ${kort ? MANAD[d.man].slice(0, 3) : MANAD[d.man]} ${d.ar}` : String(u?.ar ?? ""); };
// Förstår ett årtal eller ett datum på de sätt man brukar skriva det: 1994, 3 maj 1994, 3/5 1994, 1994-05-03, 19940503. Står året redan i rutan räcker "3 maj".
const tolkaDatum = (s, kant) => {
  s = s.trim().toLowerCase().replace(/^född /, "").replace(/^den /, ""); let m, ar, man, d;
  if (/^\d{4}$/.test(s)) return {ar:+s, fdag:""};
  if ((m = s.match(/^(\d{4})(\d\d)(\d\d)$/)) && m[2] > 0 && m[2] < 13) [ar, man, d] = m.slice(1).map(Number);
  else if (m = s.match(/^(\d\d)(\d\d)(\d{4})$/)) [d, man, ar] = m.slice(1).map(Number);
  else if (m = s.match(/^(\d{4})[-/. ]+(\d{1,2})[-/. ]+(\d{1,2})$/)) [ar, man, d] = m.slice(1).map(Number);
  else if (m = s.match(/^(\d{1,2})[-/. ]+(\d{1,2})(?:[-/., ]+(\d{4}))?$/)) [d, man, ar] = [+m[1], +m[2], +(m[3] || kant)];
  else if (m = s.match(/^(\d{1,2})(?::?[ae])?[-. ]*([a-z]{3,})[-., ]*(\d{4})?$/)) [d, man, ar] = [+m[1], MANAD.findIndex(x => x.startsWith(m[2])) + 1, +(m[3] || kant)];
  const t = new Date(Date.UTC(ar, man - 1, d)); if (!ar || !man || t.getUTCMonth() !== man - 1 || t.getUTCDate() !== d) return null;
  return {ar, fdag:`${String(man).padStart(2, "0")}-${String(d).padStart(2, "0")}`};
};
const framtid = f => f.ar > new Date().getFullYear() || !!f.fdag && new Date(`${f.ar}-${f.fdag}T00:00`) > new Date();
const DATUMHJALP = "Skriv ett årtal, till exempel 1994, eller ett datum, till exempel 3 maj 1994.";
// Platsen på kartan: byar utan eget läge visas vid sin socken
const kart = u => !u ? "" : ORT[u.ort] ? u.ort : ORT[u.karta] ? u.karta : "";
const fodplats = p => kart(upp(p, "född")) || kart(p.uppgifter.findLast(u => u.typ === "född" && kart(u)));
const nar = u => u?.ar ? (/omkring|mellan|före |efter |troligen/.test(u.text) ? "ca " : "") + u.ar : "";
const levnad = p => { const f = nar(upp(p, "född")), d = nar(upp(p, "död")); return f && d ? `${f}–${d}` : f ? `född ${f}` : d ? `död ${d}` : ""; };
// En rad om livet där det alltid framgår om orten är födelseort, hemort eller dödsort
// För den som bara nämns någon gång, till exempel som förälder i en dopbok: när och var det var
const levde = p => { const u = p.uppgifter.find(u => u.typ === "levde" && u.ort && !/^(född|var med)/i.test(u.text)), a = u?.text.match(/\d{4}( till \d{4})?/)?.[0]; return a ? `nämns ${a}, ${u.ort.split(",")[0]}` : ""; };
const kortrad = p => {
  const o = u => (u?.ort || "").split(",")[0], fo = fodort(p).split(",")[0], bo = o(p.uppgifter.find(u => u.typ === "bodde" && u.ort)), f = fodd(p), d = nar(upp(p, "död"));
  if (f) return `${levnad(p)}${fo ? `, från ${fo}` : bo ? `, bodde i ${bo}` : ""}`;
  return [fo ? `från ${fo}` : bo ? `bodde i ${bo}` : "", d ? `död ${d}` : ""].filter(Boolean).join(", ") || levde(p) || "årtal och ort saknas";
};
// Född och bor, för den som lever. Med en ort som "har" blir det "född här" och "bor här" (rutan på kartan).
const foddrad = (p, har) => {
  const r = p.uppgifter.filter(u => u.typ === "född"), o = r.findLast(u => u.ort), f = datumtext(upp(p, "född")), i = o && har && kart(o) === har;
  if (!f && !o) return ""; if (o?.hem) return [f ? `född ${f}` : "", i ? "familjen bodde här då" : har ? "" : `familjen bodde då i ${o.ort.split(",")[0]}`].filter(Boolean).join(", ");
  return (i ? ["född här", f] : ["född", f, o ? `i ${o.ort.split(",")[0]}` : ""]).filter(Boolean).join(" ");
};
const borrad = (p, har) => { const u = p.uppgifter.find(u => u.typ === "bor"); return !u ? "" : har && kart(u) === har ? "bor här" : `bor i ${u.ort.split(",")[0]}`; };
const synlig = p => vem === "alla" || p.lager.includes(vem);

// Text för en uppgift: ortnamnet skrivs inte två gånger, och uppskattade boendeår märks ut
const uppText = u => {
  if (u.hem) return [u.text, `familjen bodde då i ${u.ort}`].filter(Boolean).join(", "); // boken nämner inte var barnet föddes
  const [o, sn] = (u.ort || "").split(", "), har = o && u.text.toLowerCase().includes(o.toLowerCase());
  const ort = !o ? "" : har ? (sn && !u.text.includes(sn) ? sn : "") : u.ort;
  const ca = u.typ === "bodde" && u.lager === "bok" && u.ar && !u.text.includes(u.ar) ? ` (omkring ${u.ar}, året uppskattat)` : "";
  return [u.text, ort].filter(Boolean).join(", ") + ca;
};

// ---------- Platser som finns kvar ----------
// Gårdar, kyrkor och annat i data/platser.json där släkten levde och som går att se än i dag
const PLATSER = GRUND.platser || [], PLATSTYP = {kyrka:"Kyrka", "gård":"Gård", by:"By", torp:"Torp", bruk:"Bruk", "herrgård":"Herrgård", gruva:"Gruva", ruin:"Ruin", annat:"Plats"};
const PLATSNIVA = {belagt:"Belagt", troligt:"Troligt", "osäkert":"Osäkert"}, BESOK = {"öppet":"Öppet för besök", "utifrån":"Går att se från vägen", platsen:"Bara platsen är kvar"};
const sista = o => o.split(", ").at(-1), kartort = o => ORT[o] ? o : sista(o);
const platserVid = ort => PLATSER.filter(s => s.socken === ort || s.orter.some(o => kartort(o) === ort)); // platserna bakom en markör på kartan
const folkVid = s => alla.filter(p => !p.levande).map(p => ({p, u:p.uppgifter.filter(u => u.ort && (s.orter.includes(u.ort) || s.socken === sista(u.ort)))})).filter(x => x.u.length).map(x => ({...x, ar:Math.min(...x.u.map(u => u.ar || 9999))})).sort((a, b) => a.ar - b.ar);
const antalLed = folk => { const ids = new Set(folk.map(x => x.p.id)), m = {}, f = id => m[id] ??= 1 + Math.max(0, ...[P[id].far, P[id].mor].filter(i => ids.has(i)).map(f)); return Math.max(0, ...[...ids].map(f)); };
const platslank = (s, t = s.namn) => `<button type="button" class="platslank" data-stalle="${esc(s.id)}">${esc(t)}</button>`;
// Gamla kartor över byarna, och bomärken: släktingarnas egna märken i stället för namnteckning. Bilderna ligger i bilder/.
const KARTOR = GRUND.kartor || [], bild = (fil, alt) => `<img src="bilder/${esc(fil)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
const kartar = k => k.artal || String(k.ar), kartfig = (k, namn = esc(k.by)) => `<figure class="bykarta"><a href="bilder/${esc(k.bild)}" target="_blank" rel="noopener" aria-label="Visa kartan över ${esc(k.by)} större">${bild(k.bild, `Karta över ${k.by}, ${kartar(k)}`)}</a><figcaption><b>${namn}, ${esc(kartar(k))}</b><br>${esc(k.text)}<span class="liten">Ur Lantmäteristyrelsens arkiv, ${esc(k.akt)}. <a href="${esc(k.url)}" target="_blank" rel="noopener">Öppna hela akten hos Lantmäteriet</a></span></figcaption></figure>`;
const marken = p => p.kallor.filter(k => k.bomarke);
const markfig = (k, namn, rubrik) => `<figure class="bom">${bild(k.klipp, `${namn} med bomärke: ${k.bomarke.text}`)}<figcaption>${rubrik}${esc(k.bomarke.text)}<span class="liten">Ur ${esc(k.ref)}. <a href="${esc(k.url)}" target="_blank" rel="noopener">Öppna hos Lantmäteriet</a></span></figcaption></figure>`;
const kartorTill = p => { const byar = new Map(); if (!p.levande) for (const k of KARTOR) if (p.uppgifter.some(u => k.orter.includes(u.ort))) byar.set(k.by, [...(byar.get(k.by) || []), k]); return [...byar].map(([by, l]) => `<details class="gamla"><summary>Se ${esc(by)} på ${l.length > 1 ? "kartor" : "en karta"} från ${esc(l.map(kartar).join(" och "))}</summary>${l.map(k => kartfig(k)).join("")}</details>`).join(""); };
// Bildnummer som "C0031242" i tipsen blir länkar till Riksarkivets bildvisare. Samma sak görs i forska.js.
const volym = s => esc(s).replace(/\b([A-Z]\d{7})(?:_(\d{5})|, bild (\d{1,4}))?/g, (hela, v, b, nr) => `<a href="https://sok.riksarkivet.se/bildvisning/${v}_${b || (nr || "1").padStart(5, "0")}" target="_blank" rel="noopener">${hela}</a>`);
// Samma text som uppText, men med länk på gården och på socknen när något finns kvar där
const uppHtml = u => {
  const t = uppText(u), sn = sista(u.ort || ""), by = u.ort && sn !== u.ort ? u.ort.slice(0, -sn.length - 2) : "", kyrka = PLATSER.find(s => s.socken === sn);
  const hitta = (ord, s, sist) => { const m = ord && s ? [...t.matchAll(new RegExp(`(?<!\\p{L})${ord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})`, "giu"))].at(sist ? -1 : 0) : null; return m ? {fran:m.index, till:m.index + m[0].length, s} : null; };
  const l = [hitta(by, PLATSER.find(s => s.orter.includes(u.ort))), hitta(sn, kyrka || (by ? null : PLATSER.find(s => s.orter.includes(sn))), true)].filter(Boolean).sort((a, b) => a.fran - b.fran);
  let ut = "", n = 0; for (const x of l) if (x.fran >= n) { ut += esc(t.slice(n, x.fran)) + platslank(x.s, t.slice(x.fran, x.till)); n = x.till; }
  return ut + esc(t.slice(n));
};

// ---------- Släktskap, räknat från mittpersonen ----------
const PAR = {FF:"farfar", FM:"farmor", MF:"morfar", MM:"mormor", F:"far", M:"mor"};
const ord = v => { const d = v.match(/../g) || []; if (v.length % 2) d.push(v.at(-1)); return d.map((x, i) => PAR[x] + (i < d.length - 1 ? "s" : "")).join(" "); };
const barnTill = id => D.personer.filter(b => b.far === id || b.mor === id).sort((a, b) => (fodd(a) || 9999) - (fodd(b) || 9999));
// Alla par: de som har barn ihop, de som är gifta, de som är ett par utan att vara gifta och de som är skilda
const partners = id => [...new Set([...barnTill(id).map(b => b.far === id ? b.mor : b.far), ...P[id].makar, ...P[id].sambor, ...P[id].skilda])].filter(x => x && P[x]);
const gifta = (a, b) => P[a].makar.includes(b), sambor = (a, b) => P[a].sambor.includes(b), skilda = (a, b) => P[a].skilda.includes(b);
const parord = (a, b) => gifta(a, b) ? "gift med" : sambor(a, b) ? "partner till" : skilda(a, b) ? "skild från" : "har barn med";
const PARLISTA = {gift:"makar", partner:"sambor", skild:"skilda", ingen:""}, PARORD = {gift:"gifta", partner:"ett par, inte gifta", skild:"skilda", ingen:"inte längre ett par"};
const parlage = (a, b) => gifta(a, b) ? "gift" : sambor(a, b) ? "partner" : skilda(a, b) ? "skild" : "ingen";
const satPar = (p, q, rel) => { for (const [a, b] of [[p, q], [q, p]]) { for (const l of ["makar", "sambor", "skilda"]) a[l] = a[l].filter(x => x !== b.id); if (PARLISTA[rel]) a[PARLISTA[rel]].push(b.id); } };
const fornamn = p => p.tilltal || p.namn.split(/[ ,]/)[0]; // tilltalsnamnet är frivilligt. Utan det används det första namnet.
// Hela namnet med tilltalsnamnet understruket, om det är känt och ingår i namnet
const namnHtml = (p, namn = p.namn) => { const i = p.tilltal ? (" " + namn + " ").search(new RegExp("[ (]" + p.tilltal.replace(/[\\^$.*+?()[\]{}|\/]/g, "\\$&") + "[ ),]", "iu")) : -1; return i < 0 ? esc(namn) : `${esc(namn.slice(0, i))}<u>${esc(namn.slice(i, i + p.tilltal.length))}</u>${esc(namn.slice(i + p.tilltal.length))}`; };
const kallad = p => p.tilltal && !namnHtml(p).includes("<u>") ? `kallad ${p.tilltal}` : ""; // smeknamn som inte ingår i namnet
const enligt = (p, man, kvinna, annars) => p.kon === "M" ? man : p.kon === "K" ? kvinna : annars;
const genitiv = n => n + (/[sxz]$/i.test(n) ? "" : "s");
const lagg = (id, o, g) => { (S[id] ??= []).includes(o) || S[id].push(o); GEN[id] ??= g; }; // generation: plus = äldre, minus = yngre
const raknaSlakt = () => {
  S = {}; GEN = {}; ANOR = new Set(); const vagar = [];
  const uppat = (id, v, pre, g0, ana) => { const p = P[id]; if (v.length > 16) return; for (const [r, b] of [["far", "F"], ["mor", "M"]]) if (P[p[r]]) { lagg(p[r], pre + ord(v + b), g0 + v.length + 1); ANOR.add(p[r]); if (ana) vagar.push([p[r], v + b, pre, g0]); uppat(p[r], v + b, pre, g0, ana); } };
  const nedat = (id, v, g) => { for (const b of barnTill(id)) {
    const w = v + enligt(b, "S", "D", "B"), t = {S:"son", D:"dotter", B:"barn"};
    lagg(b.id, w.length === 1 ? t[w] : w.length === 2 ? (w.includes("B") ? "barnbarn" : t[w[0]] + t[w[1]]) : "barnbarns" + "barns".repeat(w.length - 3) + "barn", g - 1);
    for (const m of partners(b.id)) { const egna = barnTill(m).map(fornamn);
      lagg(m, gifta(m, b.id) && w.length === 1 ? enligt(P[m], "svärson", "svärdotter", `gift med ${fornamn(b)}`) : gifta(m, b.id) || sambor(m, b.id) || !egna.length ? `${parord(m, b.id)} ${fornamn(b)}` : `${enligt(P[m], "far", "mor", "förälder")} till ${egna.length > 2 ? `${genitiv(fornamn(b))} barn` : egna.join(" och ")}`, g - 1);
      uppat(m, "", `${w.length === 1 && P[m].kon === "K" ? "svärdottern " : ""}${fornamn(P[m])}s `, g - 1); }
    nedat(b.id, w, g - 1); } };
  lagg(MITT, "mitten av trädet", 0); lagg(MAKE, enligt(P[MAKE], "make", "maka", "partner"), 0); uppat(MITT, "", "", 0, true); uppat(MAKE, "", `${fornamn(P[MAKE])}s `, 0, true); nedat(MITT, "", 0);
  // Sidogrenar: syskon, fastrar, farbröder, kusiner
  for (const [aid, v, pre, g0] of vagar.sort((a, b) => a[1].length - b[1].length)) for (const b of barnTill(aid)) {
    if (S[b.id]) continue; const n = v.length, g = g0 + n - 1, sy = enligt(b, "bror", "syster", "syskon");
    lagg(b.id, pre + (n === 1 ? sy : n === 2 && b.kon ? (v[0] === "F" ? enligt(b, "farbror", "faster") : enligt(b, "morbror", "moster")) : `${ord(v.slice(0, -1))}s ${sy}`), g);
    if (n < 3) for (const c of barnTill(b.id)) lagg(c.id, pre + (n === 2 ? "kusin" : enligt(b, enligt(c, "brorson", "brorsdotter", "brorsbarn"), enligt(c, "systerson", "systerdotter", "systerbarn"), "syskonbarn")), g - 1);
  }
  // Alla andra: beskrivs genom den närmaste som redan har ett släktord
  for (let nytt = true; nytt;) { nytt = false; for (const p of D.personer) { if (S[p.id]) continue;
    const f = [p.far, p.mor].find(x => S[x]), m = partners(p.id).find(x => S[x]), b = barnTill(p.id).find(x => S[x.id]);
    if (f) lagg(p.id, `${enligt(p, "son", "dotter", "barn")} till ${P[f].namn}`, GEN[f] - 1); else if (m) lagg(p.id, `${parord(p.id, m)} ${P[m].namn}`, GEN[m]); else if (b) lagg(p.id, `${enligt(p, "far", "mor", "förälder")} till ${b.namn}`, GEN[b.id] + 1); else continue;
    nytt = true; } }
};
const slakt = p => (S[p.id] || []).join(", även ");

// ---------- Fogar ihop boken och arkivet med släktens tillägg ----------
const heltal = (v, a, b) => { v = Math.round(Number(v)); return v >= a && v <= b ? v : null; };
const lagen = (v, m) => v != null && v !== "" && Math.abs(v) <= m ? Number(v) : null;
const tid = d => new Date(d), datum = d => tid(d).toLocaleDateString("sv-SE", {day:"numeric", month:"long", ...(tid(d).getFullYear() === new Date().getFullYear() ? {} : {year:"numeric"})});
const rensa = t => { const x = (k, n) => String(t[k] ?? "").trim().slice(0, n), la = Number(t.lat), lo = Number(t.lon), lage = t.lat != null && t.lon != null && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  return {id:x("id", 60), slag:["person", "relation"].includes(t.slag) ? t.slag : "uppgift", person:x("person", 60), namn:x("namn", 120), tilltal:x("tilltal", 40), kon:["M", "K"].includes(t.kon) ? t.kon : "", rel:x("rel", 12), till:x("till", 60), andra:x("andra", 60),
    fodd:heltal(t.fodd, 1400, 2100), fdag:t.fodd && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(t.fdag) ? t.fdag : "", dod:heltal(t.dod, 1400, 2100), ddag:t.dod && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(t.ddag) ? t.ddag : "", ort:x("ort", 80), lat:lage ? la : null, lon:lage ? lo : null, bor:x("bor", 80), borlat:t.bor && lagen(t.borlat, 90), borlon:t.bor && lagen(t.borlon, 180), tom:x("tom", 40).split(",").filter(f => ["tilltal", "fodd", "ort", "bor", "dod"].includes(f)), text:x("text", 4000), kalla:x("kalla", 300), av:x("av", 80), skapad:x("skapad", 40), borttagen:x("borttagen", 40), borttagenAv:x("borttagenAv", 80), aterstalld:x("aterstalld", 40), aterstalldAv:x("aterstalldAv", 80)}; };
// För den som är född i vår tid (nutid) gäller det senaste som släkten har skrivit, fält för fält. Det äldre finns kvar i ändringsloggen.
const samla = p => {
  const g = {}; for (const t of p.tt) for (const f of ["namn", "tilltal", "fodd", "ort", "bor", "dod"]) if (t[f] || t.tom.includes(f)) g[f] = t;
  const u = t => ({lager:"slakt", vem:t.av || "Släkting", kalla:t.kalla, tid:t.id});
  if (g.tilltal) p.tilltal = g.tilltal.tilltal;
  if (!p.nutid) { if (g.bor?.bor) p.uppgifter.push({typ:"bodde", text:"i " + g.bor.bor, ar:null, ort:g.bor.bor, ...u(g.bor)}); return; }
  if (g.namn) p.namn = g.namn.namn;
  const bok = p.uppgifter.find(x => x.typ === "född" && x.lager !== "slakt"), rader = [];
  if (bok) rader.push({...bok, ...(g.fodd ? {text:"", ar:null} : {}), ...(g.ort ? {ort:"", karta:"", hem:false} : {})});
  const rad = (t, ar, ort) => rader.push({typ:"född", text:ar ? fullt(t) : "", ar, ort, ...u(t)});
  if (g.fodd && g.fodd === g.ort) rad(g.fodd, g.fodd.fodd, g.fodd.ort); else { if (g.fodd) rad(g.fodd, g.fodd.fodd, ""); if (g.ort) rad(g.ort, null, g.ort.ort); }
  p.uppgifter = [...p.uppgifter.filter(x => x.typ !== "född" && !(x.typ === "död" && x.lager === "slakt")), ...rader.filter(r => r.ar || r.ort)];
  if (g.dod?.dod) p.uppgifter.push({typ:"död", text:fullt(g.dod, "dod"), ar:g.dod.dod, ort:"", ...u(g.dod)});
  p.levande = !dod(p);
  if (g.bor?.bor && !p.levande) p.uppgifter.push({typ:"bodde", text:"", ar:null, ort:g.bor.bor, ...u(g.bor)});
  else if (g.bor?.bor) p.uppgifter.push({typ:"bor", text:"", ar:tid(g.bor.skapad).getFullYear() || null, ort:g.bor.bor, ...u(g.bor), kalla:[g.bor.kalla, `ifyllt ${datum(g.bor.skapad)}`].filter(Boolean).join(", ")});
};
const laddaIn = () => {
  D = {...GRUND, personer:GRUND.personer.map(p => ({...p, lager:[...p.lager], makar:[...p.makar], sambor:[...p.sambor], skilda:[], uppgifter:[...p.uppgifter], tt:null, nutid:p.levande}))};
  ORT = Object.assign(Object.create(null), GRUND.orter, {Sverige:{lat:59.6, lon:15.4}}); P = Object.assign(Object.create(null), Object.fromEntries(D.personer.map(p => [p.id, p]))); // tomma från början, så att inskrivna ord som "constructor" inte ställer till det
  const T = tillagg.map(rensa).sort((a, b) => a.skapad < b.skapad ? -1 : 1), nya = T.filter(t => t.slag === "person" && t.namn && !P[t.id]);
  for (const t of nya) D.personer.push(P[t.id] = {id:t.id, namn:t.namn, kon:t.kon, far:null, mor:null, levande:true, anm:"", yrke:"", status:"slakt", lager:["slakt"], makar:[], sambor:[], skilda:[], kallor:[], uppgifter:[], ny:t.id, nutid:true});
  const foralder = (b, f) => { const plats = f.kon === "M" ? "far" : f.kon === "K" ? "mor" : !b.far ? "far" : "mor"; if (!b[plats]) b[plats] = f.id; };
  const gor = {barn:(p, q, t) => { foralder(p, q); if (P[t.andra] && t.andra !== q.id) foralder(p, P[t.andra]); }, foralder:(p, q) => foralder(q, p), gift:(p, q) => { p.makar.push(q.id); q.makar.push(p.id); }, partner:(p, q) => { p.sambor.push(q.id); q.sambor.push(p.id); }, syskon:(p, q) => { p.far = q.far; p.mor = q.mor; }};
  for (const sista of [false, true]) for (const t of nya) if ((t.rel === "syskon") === sista && P[t.till]) gor[t.rel]?.(P[t.id], P[t.till], t);
  for (const t of T) { const p = P[t.person], q = P[t.till]; if (t.slag !== "relation" || !p || !q || p === q || !Object.hasOwn(PARLISTA, t.rel)) continue; satPar(p, q, t.rel); if (t.rel !== "ingen") for (const x of [p, q]) if (!x.lager.includes("slakt")) x.lager.push("slakt"); }
  for (const t of T) { const p = P[t.slag === "person" ? t.id : t.person]; if (!p || t.slag === "relation") continue;
    const u = {lager:"slakt", vem:t.av || "Släkting", kalla:t.kalla, tid:t.id}; if (!p.lager.includes("slakt")) p.lager.push("slakt");
    (p.tt ??= []).push(t);
    if (t.fodd || t.ort) p.uppgifter.push({typ:"född", text:fullt(t) || "årtal saknas", ar:t.fodd, ort:t.ort, ...u});
    if (t.dod) p.uppgifter.push({typ:"död", text:fullt(t, "dod"), ar:t.dod, ort:"", ...u});
    if (t.text) p.uppgifter.push({typ:"mer", text:t.text, ar:null, ort:"", ...u});
    for (const [o, lat, lon] of [[t.ort, t.lat, t.lon], [t.bor, t.borlat, t.borlon]]) if (o && lat != null && lon != null && !GRUND.orter[o]) ORT[o] = {lat, lon, kalla:"Angivet av släkten"}; }
  // Lever personen? Dödsår eller hög ålder avgör. Saknas år uppskattas det från den släkting personen lades till hos.
  for (const t of nya) { const p = P[t.id], q = P[t.till], f = fodd(p) ?? (q && fodd(q) ? fodd(q) + (t.rel === "barn" ? 30 : t.rel === "foralder" ? -30 : 0) : null); p.nutid = f ? f >= 1926 : q ? q.nutid : true; }
  for (const p of D.personer) p.levande = p.nutid && !dod(p);
  for (const p of D.personer) if (p.tt) samla(p);
  raknaSlakt(); alla = D.personer.filter(p => S[p.id]); anorna = alla.filter(p => ANOR.has(p.id) && !p.levande);
};
laddaIn();

// ---------- Personrutan ----------
let iRutan = null;
const NYORD = {barn:"Nytt barn till", partner:"Ny partner till", syskon:"Nytt syskon till", foralder:"Ny förälder till"};
const nyknappar = (p, vilka) => vilka.map(r => `<button type="button" class="ny-k" data-ny="${r}" data-till="${esc(p.id)}">+ ${{barn:"Barn", partner:"Partner", syskon:"Syskon", foralder:"Förälder"}[r]}</button>`).join("");
const kanNy = p => ["barn", "partner", ...(p.far || p.mor ? ["syskon"] : []), ...(p.far && p.mor ? [] : ["foralder"])];
// Rutan ritas om i delar, så att det någon håller på att skriva får stå kvar
const fyllRuta = () => {
  const p = P[iRutan]; if (!p) { $("ruta").close(); return; }
  const id = p.id, nara = (r, x) => x && P[x] ? `<button class="knapp" data-id="${esc(x)}">${r}: ${esc(P[x].namn)}${p.lankbok?.includes(r.toLowerCase()) ? " (enligt boken)" : ""}</button>` : "";
  const ordn = {"född":0, bor:1, gift:2, bodde:2, levde:2, "död":3, mer:4};
  const fakta = [...p.uppgifter].sort((a, b) => ordn[a.typ] - ordn[b.typ] || (a.ar || 0) - (b.ar || 0));
  $("r-topp").innerHTML = `<h2 id="r-namn">${namnHtml(p)}</h2><p class="liten">${esc([slakt(p), p.yrke, kallad(p)].filter(Boolean).join(", "))}</p>${p.levande ? "" : `<p>${nivaHtml(p)}</p>`}${p.anm ? `<p>${esc(p.anm)}</p>` : ""}${marken(p).map(k => markfig(k, p.namn, `<b>Bomärke ${k.bomarke.ar}.</b> `)).join("")}`;
  $("r-nya").innerHTML = parrader(p) + nyknappar(p, kanNy(p)) + (p.levande ? `<button type="button" class="ny-k" data-dodfalt="1">+ Dödsdatum</button>` : "") + `<button type="button" class="ny-k" data-bidra="${esc(id)}">${p.nutid ? "Berättelse eller källa" : "Fyll i mer om " + esc(fornamn(p))}</button>`;
  $("r-rest").innerHTML = `${fakta.length ? `<h3>Uppgifter</h3><ul class="fakta">${fakta.map(u => `<li class="${vem !== "alla" && u.lager !== vem ? "dim" : ""}"><span class="t">${TYP[u.typ] || ""}</span><span>${uppHtml(u)}</span><span class="kalla"><span class="prick" style="--f:${FARG[u.lager]}">${esc(u.vem || VEM[u.lager])}</span>${esc(u.kalla)}${u.tid && u.tid !== p.ny && !(p.nutid && ["född", "bor"].includes(u.typ)) ? ` <button class="lank liten snabbdel" data-bort="${esc(u.tid)}">Ta bort</button>` : ""}</span></li>`).join("")}</ul>` : ""}${kartorTill(p)}
    ${p.kallor.length ? `<h3>Lästa original</h3>${p.kallor.map(k => `<div class="kort"><div>${esc(k.typ)}, ${esc(k.ref)}${k.sida ? ", " + esc(k.sida) : ""}</div>${k.lasning ? `<div><q>${esc(k.lasning)}</q></div>` : ""}${k.klipp && !k.bomarke ? `<div class="klipp">${bild(k.klipp, `Så här står det i originalet: ${k.lasning}`)}</div>` : ""}<div class="liten">${esc(k.styrker)}</div>${/^https:\/\//.test(k.url || "") ? `<a href="${esc(k.url)}" target="_blank" rel="noopener">${k.url.includes("sok.riksarkivet.se") ? "Öppna bilden hos Riksarkivet" : k.url.includes("lantmateriet.se") ? "Öppna hos Lantmäteriet" : "Öppna källan"}</a>` : ""}</div>`).join("")}` : p.nutid || p.ny ? "" : "<h3>Lästa original</h3><p>Inget ännu. Uppgifterna kommer bara från boken.</p>"}
    ${p.nutid || !(D.stopp[id] || D.steg[id]) ? "" : `<h3>Forska vidare</h3>${D.stopp[id] ? `<p>${volym(D.stopp[id])}</p>` : ""}${D.steg[id] ? `<p>${D.stopp[id] ? "Nästa steg: " : ""}${volym(D.steg[id])}</p>` : ""}`}
    <h3>Närmast</h3><div class="slakten">${nara("Far", p.far)}${nara("Mor", p.mor)}${partners(id).map(m => nara(gifta(id, m) ? "Gift med" : sambor(id, m) ? "Partner" : skilda(id, m) ? "Skild från" : "Har barn med", m)).join("")}${barnTill(id).map(b => nara("Barn", b.id)).join("")}<button class="knapp" data-mitt="${esc(id)}">Sätt ${esc(fornamn(p))} i mitten av trädet</button>${p.ny ? `<button class="knapp snabbdel" data-bort="${esc(p.ny)}">Ta bort ${esc(fornamn(p))}</button>` : ""}</div><p class="liten" id="r-status" role="status"></p>`;
  const fm = $("r").querySelector("form.snabb"); // den som har fått ett dödsdatum behöver andra rutor, och tvärtom om det tas bort
  if (fm && fm.dataset.lever !== String(p.levande) && !fm.classList.contains("smutsig")) { const f = fm.contains(document.activeElement) && document.activeElement.name; lagUndan(fm); fm.outerHTML = snabbrad(p, true); if (f) $("r").querySelector("form.snabb").elements[f]?.focus({preventScroll:true}); visaBesked(id); }
  $("r").querySelectorAll("form.snabb").forEach(uppdateraRad);
};
// En rad för varje partner, där det går att ändra om de är gifta, skilda eller inte längre ett par
let parsvar = null;
const parrader = p => { const l = partners(p.id).filter(m => p.nutid || P[m].nutid), barn = m => barnTill(p.id).some(b => b.far === m || b.mor === m);
  return !l.length && parsvar?.id !== p.id ? "" : `<div class="par">${l.map(m => { const nu = parlage(p.id, m); return `<label>${esc(P[m].namn)}<select data-par="${esc(m)}">${[["gift", "Gifta"], ["partner", "Ett par, inte gifta"], ["skild", "Skilda"], ["ingen", barn(m) ? "Inte ett par, har barn ihop" : "Ta bort som partner"]].map(([k, t]) => `<option value="${k}" ${k === nu ? "selected" : ""}>${t}</option>`).join("")}</select></label>`; }).join("")}<p role="status">${parsvar?.id === p.id ? parsvar.html : ""}</p></div>`; };
document.addEventListener("change", async e => { const s = e.target.closest?.("[data-par]"), p = P[iRutan], q = s && P[s.dataset.par]; if (!p || !q) return;
  const visaSvar = html => { parsvar = {id:p.id, html}; if (iRutan === p.id) fyllRuta(); }, t = nyPost({slag:"relation", person:p.id, till:q.id, rel:s.value}); s.disabled = true;
  try { await sparaTillagg(t); visaSvar(`${t.rel === "ingen" ? `${esc(fornamn(p))} och ${esc(fornamn(q))} är inte längre ett par${S[q.id] ? "" : `, och ${esc(fornamn(q))} syns inte i trädet`}.` : "Sparat."} <button type="button" data-angra="${t.id}">Ångra</button>`); if (iRutan === p.id) $("r-nya").querySelector(`[data-par="${CSS.escape(q.id)}"]`)?.focus({preventScroll:true}); }
  catch (fel) { console.error(fel); visaSvar(felText(fel)); } });
const visa = id => {
  const p = P[id]; if (!p) return;
  sparaAlla($("r")); lagUndan($("r")); iRutan = id; parsvar = null;
  $("r").innerHTML = `<div id="r-topp"></div>${p.nutid ? snabbrad(p, true) : ""}<div id="r-nya" class="nya snabbdel"></div><div data-plats="${esc(id)}"></div><div id="r-rest"></div>`; fyllRuta(); visaBesked(id);
  if (!$("ruta").open) $("ruta").showModal();
  $("ruta").scrollTop = 0;
};
document.addEventListener("click", e => {
  const h = k => e.target.closest(`[data-${k}]`), b = h("bidra"), rad = e.target.closest("form.snabb"); let k;
  if (k = h("stalle")) visaStalle(k.dataset.stalle);
  else if (k = h("pakarta")) visaPaKartan(k.dataset.pakarta);
  else if (k = h("mitt")) { $("ruta").close(); const behavior = lamnaStor($("tradram")); satMitt(k.dataset.mitt); $("tradram").scrollIntoView({behavior, block:"center"}); }
  else if (b) { $("ruta").close(); const behavior = lamnaStor(); $("mer").open = true; $("b-person").value = b.dataset.bidra; visaFalt(); $("mer").scrollIntoView({behavior}); $("b-text").focus({preventScroll:true}); }
  else if (k = h("bort")) angraKnapp(k, k.dataset.bort, true);
  else if (k = h("angra")) angraKnapp(k, k.dataset.angra);
  else if (k = h("tillbaka")) laggTillbaka(k);
  else if (k = h("ny")) oppnaNy(k);
  else if (k = h("fyll")) { rad.elements[k.dataset.fyll].value = k.dataset.varde; sparaRad(rad); }
  else if (k = h("dagval")) oppnaDag(k);
  else if (h("dodfalt")) oppnaDod();
  else if (h("anda") && rad) sparaRad(rad, true);
  else if (k = h("peka")) peka(k.closest("form"), k.dataset.peka, k.dataset.vem);
  else if (k = h("visa")) visaITradet(k.dataset.visa);
  else if (k = h("stor")) oppnaStor(k.dataset.stor);
  else if ((k = h("id")) && !drog) { if ($("stalle").open) $("stalle").close(); visa(k.dataset.id); }
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("svg [data-id]")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", {bubbles:true})); } });
$("stang").onclick = () => $("ruta").close(); $("ruta").addEventListener("close", () => { if ($("ruta").open) return; sparaAlla($("r")); lagUndan($("r")); iRutan = null; });
$("ruta").onclick = e => { if (e.target === $("ruta")) $("ruta").close(); };

// ---------- Rutan och listan för platser som finns kvar ----------
let platsval = "tips";
const platsrad = (s, folk) => { const ar = folk.flatMap(x => x.u.map(u => u.ar)).filter(Boolean), a = Math.min(...ar), b = Math.max(...ar), led = antalLed(folk);
  return [folk.length ? `${folk.length} ${folk.length === 1 ? "person" : "personer"} ur släkten` : "", ar.length ? (a === b ? String(a) : `${a}–${b}`) : "", led > 1 ? `${led} led` : ""].filter(Boolean).join(", "); };
const platsmarken = s => `<ul class="forkl"><li class="m">${marke(s.status)}${PLATSNIVA[s.status]}</li><li>${BESOK[s.besok]}</li></ul>`;
const platsort = s => { const sn = s.socken || sista(s.orter[0] || ""), n = s.namn.toLowerCase().includes(sn.toLowerCase()); return `${PLATSTYP[s.typ]}${sn && !n ? ` i ${sn}` : ""}${s.aldst ? `, ${s.aldst}` : ""}`; };
const visaStalle = id => {
  const s = PLATSER.find(s => s.id === id); if (!s) return; const folk = folkVid(s), sn = s.socken || sista(s.orter[0] || ""), fler = PLATSER.filter(x => x !== s && sn && (x.socken || sista(x.orter[0] || "")) === sn);
  const personer = folk.map(({p, ar}) => `<button class="knapp" data-id="${esc(p.id)}">${esc(p.namn)}${ar < 9999 ? `, ${ar}` : ""}</button>`).join("");
  $("st").innerHTML = `<h2 id="st-namn">${esc(s.namn)}</h2><p class="liten">${esc(platsort(s))}</p>${platsmarken(s)}
    <h3>Det som finns kvar</h3><p>${esc(s.finns)}</p>${s.historia ? `<h3>Historia</h3><p>${esc(s.historia)}</p>` : ""}
    <h3>Släkten här</h3><p>${esc(s.familjen)}</p>${folk.length > 8 ? `<details><summary>${esc(platsrad(s, folk))}</summary><div class="slakten">${personer}</div></details>` : `<div class="slakten">${personer}</div>`}
    ${(l => l.length ? `<h3>På gammal karta</h3>${l.map(k => kartfig(k)).join("")}` : "")(KARTOR.filter(k => k.orter.some(o => s.orter.includes(o))))}
    <h3>Åka dit</h3><p>${esc(s.besoktext || BESOK[s.besok] + ".")}</p><div class="slakten"><button class="knapp" data-pakarta="${esc(s.id)}">Visa på kartan</button><a class="knapp" href="https://www.google.com/maps/search/?api=1&amp;query=${+s.lat},${+s.lon}" target="_blank" rel="noopener noreferrer">Öppna i Google Maps</a></div>
    ${s.osakert ? `<h3>Det som inte är säkert</h3><p>${esc(s.osakert)}</p>` : ""}${fler.length ? `<h3>Mer i ${esc(sn)}</h3><div class="slakten">${fler.map(x => `<button class="knapp" data-stalle="${esc(x.id)}">${esc(x.namn)}</button>`).join("")}</div>` : ""}
    <h3>Källor</h3>${s.kallor.map(k => `<div class="kort"><a href="${esc(/^https:\/\//.test(k.url) ? k.url : "#")}" target="_blank" rel="noopener noreferrer">${esc(k.titel)}</a>${k.styrker ? `<div class="liten">${esc(k.styrker)}</div>` : ""}</div>`).join("")}`;
  if (!$("stalle").open) $("stalle").showModal(); $("stalle").scrollTop = 0;
};
$("st-stang").onclick = () => $("stalle").close(); $("stalle").onclick = e => { if (e.target === $("stalle")) $("stalle").close(); };
const ritaPlatser = () => {
  $("platser").hidden = !PLATSER.length; document.querySelectorAll('nav a[href="#platser"]').forEach(a => a.hidden = !PLATSER.length); if (!PLATSER.length) return;
  // Knapparna väljer vilka platser som visas. "Börja här" är de platser som har "tips": true i data/platser.json.
  const VAL = [["tips", "Börja här", s => s.tips], ["alla", "Alla", () => true], ["gardar", "Gårdar, byar och bruk", s => s.typ !== "kyrka"], ["kyrkor", "Kyrkor", s => s.typ === "kyrka"], ["oppna", "Öppna för besök", s => s.besok === "öppet"]].map(([k, t, f]) => ({k, t, lista:PLATSER.filter(f)})).filter(v => v.lista.length);
  const val = VAL.find(v => v.k === platsval) || VAL[0], visas = val.lista, tips = val.k === "tips";
  $("platsval").innerHTML = VAL.map(v => `<button class="knapp" data-platsval="${v.k}" aria-pressed="${v === val}">${v.t}, ${v.lista.length}</button>`).join("");
  const kort = lista => `<ul>${lista.map(s => { const folk = folkVid(s); return {s, folk, led:antalLed(folk)}; }).sort((a, b) => tips ? 0 : b.led - a.led || b.folk.length - a.folk.length).map(({s, folk}) => `<li>${platslank(s)}<p class="liten">${esc(platsort(s))}${tips ? `. ${esc(s.omrade)}` : ""}</p><p>${esc(s.finns)}</p><p class="liten">${esc(platsrad(s, folk))}</p>${platsmarken(s)}</li>`).join("")}</ul>`;
  $("platslista").innerHTML = tips ? kort(visas) : [...new Set(visas.map(s => s.omrade))].map(o => `<h3>${esc(o)}</h3>${kort(visas.filter(s => s.omrade === o))}`).join("");
};
$("platsval").onclick = e => { const b = e.target.closest("[data-platsval]"); if (!b) return; platsval = b.dataset.platsval; ritaPlatser(); $("platsval").querySelector("[aria-pressed=true]").focus({preventScroll:true}); };

// ---------- Bomärken och bykartor ----------
const ritaMarken = () => {
  const l = alla.flatMap(p => marken(p).map(k => ({p, k}))).sort((a, b) => b.k.bomarke.ort.localeCompare(a.k.bomarke.ort, "sv") || a.k.bomarke.ar - b.k.bomarke.ar), tomt = !l.length && !KARTOR.length;
  $("bomarken").hidden = tomt; document.querySelectorAll('nav a[href="#bomarken"]').forEach(a => a.hidden = tomt);
  $("marklista").innerHTML = l.map(({p, k}) => markfig(k, p.namn, `<button type="button" class="lank" data-id="${esc(p.id)}">${esc(p.namn)}</button><br><span class="dov">${esc(k.bomarke.ort)}, ${k.bomarke.ar}</span><br>`)).join("");
  $("kartlista").innerHTML = KARTOR.map(k => { const s = PLATSER.find(s => s.orter.some(o => k.orter.includes(o))); return kartfig(k, s ? platslank(s, k.by) : undefined); }).join("");
  $("bomarken-rad").textContent = `${l.length} släktingar som skrev under med sitt eget märke, och ${KARTOR.length} gamla kartor över byar där släkten bodde.`;
};

// ---------- Tidsbågen: anorna ovanför mittpersonen, de yngre nedanför ----------
// Det går att dra och zooma i bågen. zoom är förstoringen, vyX och vyY är mitten av det som visas (0 till 1 av hela bilden).
// Text, prickar och streck växer mycket långsammare än bågen (e nedan), så det får plats fler namn ju närmare man går.
const iStor = id => $("storbox").contains($(id)); // visas bågen eller trädet i helskärm just nu?
let zoom = 1, vyX = .5, vyY = .5, bas = null, drog = false; // drog: musen eller fingret flyttade något, så det är inget klick
let MAXZOOM = 7, hog = 1; // hog: på telefon blir rutan högre när man har zoomat in
const ritaVy = () => { // flyttar bara utsnittet, ritar inte om
  if (!bas) return; const ny = bas.smal && !bas.stor && zoom > 1.001 ? Math.max(1, 1.3 * bas.w / bas.h) : 1;
  if (ny !== hog) { if (ny === 1) vyX = vyY = .5; else vyY += (ny - hog) / 2 / zoom; hog = ny; } // överkanten står still när höjden ändras
  const w = bas.w / zoom, h = bas.h * hog / zoom; $("bage").style.height = bas.px * hog + "px";
  // Hela vägen ut går det att dra en bit åt varje håll, inzoomad ända till kanten
  const inom = (v, halv) => { const ram = Math.min(.3, halv); return Math.max(ram, Math.min(1 - ram, v)); }; vyX = inom(vyX, .5 / zoom); const y = vyY; vyY = Math.max(inom(vyY, .5 * hog / zoom), Math.min(y, .5 + (hog - 1) / 2 / zoom));
  const hela = zoom < 1.001 && Math.abs(vyX - .5) < .002 && Math.abs(vyY - .5) < .002; if (hela) { zoom = 1; vyX = vyY = .5; }
  $("bage").setAttribute("viewBox", [bas.x + vyX * bas.w - w / 2, bas.y + vyY * bas.h - h / 2, w, h].map(n => n.toFixed(2)).join(" "));
  $("bagram").classList.toggle("nara", !hela); $("b-allt").hidden = hela; $("b-ut").disabled = zoom < 1.001; $("b-in").disabled = zoom > MAXZOOM - .01;
};
const ritaBage = () => {
  const svg = $("bage"), W = svg.clientWidth, A = iStor("bagram") ? $("storbox").clientHeight : 0, smal = W < 640 || (A && A < 480); // A: höjden att fylla i helskärm
  if (!W) return;
  const e1 = zoom ** -.82, e = e1 * (smal ? .8 : 1), pk = e * (smal ? .72 : 1), namnut = !smal || zoom > 1.6, fokus = svg.contains(document.activeElement) && document.activeElement.matches(":focus-visible") ? document.activeElement.dataset.id : null;
  const f = n => n.toFixed(2), aldst = Math.min(...alla.map(p => fodd(p) || 9999)), ytterst = Math.min(1750, Math.floor((aldst - 15) / 50) * 50);
  const djupast = id => { const b = barnTill(id); return b.length ? 1 + Math.max(...b.map(x => djupast(x.id))) : 0; }, led = Math.max(1, djupast(MITT)), ry = n => smal ? 14 + 39 * n : 24 + 61 * n, under = ry(led) + (smal ? 14 : 88), R = Math.min(W / 2 - (smal ? 8 : 16), A ? Math.max(smal ? 110 : 240, A - under - (smal ? 20 : 70)) : 560), cx = W / 2, cy = R + 14, H = cy + under, r0 = smal ? 30 : 50;
  const rad = ar => r0 + (1935 - ar) / (1935 - ytterst) * (R - r0), pt = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  let s = "", noder = [];
  for (let ar = 1900; ar >= ytterst; ar -= 50) {
    const r = rad(ar); s += `<path d="M${f(cx - r)} ${cy}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${cy}" fill="none" stroke="#4a4341" stroke-width="${f(e)}"/>`;
    if (!smal || ar === ytterst || (ar % 100 === 0 && ar < 1900 && ar - ytterst >= 100)) s += `<text x="${f(cx + r)}" y="${f(cy + 19 * e)}" text-anchor="${ar === ytterst ? "end" : "middle"}" font-size="${f((smal ? 15 : 14) * e)}" style="fill:var(--dov)">${ar}</text>`;
  }
  s += `<line x1="${f(cx - R)}" x2="${f(cx + R)}" y1="${cy}" y2="${cy}" stroke="#4a4341" stroke-width="${f(e)}"/>`;
  const gren = (id, djup) => { const p = P[id]; return !p || djup > 16 ? null : {p, barn: [gren(p.far, djup + 1), gren(p.mor, djup + 1)].filter(Boolean)}; };
  const lov = n => n.barn.length ? n.barn.reduce((t, b) => t + lov(b), 0) : 1;
  const sida = (rot, a0, a1, x0) => { // anorna i varsin fjärdedel: makens till vänster, mittpersonens till höger
    let i = 0; const steg = (a1 - a0) / lov(rot);
    const lg = (n, g, barnAr) => { n.g = g; n.ar = fodd(n.p) || barnAr - 30; n.saker = !!fodd(n.p); n.barn.forEach(b => lg(b, g + 1, n.ar)); n.a = n.barn.length ? n.barn.reduce((t, b) => t + b.a, 0) / n.barn.length : a0 + steg * (i++ + .5); if (g) noder.push(n); };
    lg(rot, 0, 1960);
    const dra = n => n.barn.forEach(b => {
      const r1 = n.g ? rad(n.ar) : 0, r2 = rad(b.ar), m = (Math.max(r1, r0 * .8) + r2) / 2, [x1, y1] = n.g ? pt(n.a, r1) : [x0, cy], [x2, y2] = pt(b.a, r2), [c1, d1] = n.g ? pt(n.a, m) : [x0, cy - m * .5], [c2, d2] = pt(b.a, m);
      s += `<path class="${synlig(b.p) ? "" : "dim"}" d="M${f(x1)} ${f(y1)}C${f(c1)} ${f(d1)} ${f(c2)} ${f(d2)} ${f(x2)} ${f(y2)}" fill="none" stroke="${FARG[b.p.lager.includes("bok") ? "bok" : b.p.lager[0]]}" stroke-width="${f(e * Math.max(1.2, 3.6 - n.g * .45))}" ${b.p.status === "osäkert" ? `stroke-dasharray="${f(3 * e)} ${f(5 * e)}"` : ""} opacity=".75"/>`; dra(b); });
    dra(rot);
  };
  const xs = cx - Math.max(smal ? 44 : 78, fornamn(P[MITT]).length * (smal ? 4 : 5.3) + (smal ? 20 : 45));
  // Den sida som har flest anor får mer plats, men aldrig mer än två tredjedelar
  const gs = gren(MAKE, 0), gi = gren(MITT, 0), del = .97 - .94 * Math.max(.34, Math.min(.66, lov(gs) / (lov(gs) + lov(gi))));
  sida(gs, Math.PI * .97, Math.PI * (del + .012), xs); sida(gi, Math.PI * (del - .012), Math.PI * .03, cx);
  // De yngre: ett led per ring, så många som finns
  const lovN = id => { const b = barnTill(id); return b.length ? b.reduce((t, x) => t + lovN(x.id), 0) : 1; }, tot = lovN(MITT); let k = 0;
  const vink = i => -Math.PI * (.86 - .72 * (i + .5) / tot);
  const yngre = (id, n, a0) => { for (const b of barnTill(id)) {
    const v = vink(k + (lovN(b.id) - 1) / 2), r1 = n > 1 ? ry(n - 1) : 0, r2 = ry(n), [x, y] = n > 1 ? pt(a0, r1) : [cx, cy], [X, Y] = pt(v, r2), [m1, n1] = n > 1 ? pt(a0, (r1 + r2) / 2) : [cx, cy], [m2, n2] = pt(v, (r1 + r2) / 2), egna = barnTill(b.id);
    s += `<path d="M${f(x)} ${f(y)}C${f(m1)} ${f(n1)} ${f(m2)} ${f(n2)} ${f(X)} ${f(Y)}" fill="none" stroke="${FARG[b.lager.includes("bok") ? "bok" : b.lager[0]]}" stroke-width="${f(e * Math.max(1.2, 3.4 - n * .8))}" opacity=".75" class="${synlig(b) ? "" : "dim"}"/>`;
    noder.push({p:b, a:v, r:r2, barn:egna, etikett:egna.length > 0 || n === 1}); if (egna.length) yngre(b.id, n + 1, v); else k++; } };
  yngre(MITT, 1, 0);
  // Namnen skrivs ut längst ut på varje gren, men bara där de får plats. De äldsta går först, och hela namn före dem där bara förnamnet är känt. De andra syns när man zoomar in eller pekar på pricken.
  const kortnamn = n => { const d = n.p.namn.replace(/ \(.*?\)/, "").replace(/(\S+ \S+) i .+$/, "$1").split(" "); if (n.p.tilltal) d[0] = n.p.tilltal; return d.length > 2 && d[1] !== "i" ? d[0] + " " + d.at(-1) : d.join(" "); };
  const radie = n => n.r ?? rad(n.ar), barafornamn = n => !n.p.levande && / i |^\S+$/.test(kortnamn(n)), lov2 = noder.filter(n => !n.barn.length).sort((a, b) => barafornamn(a) - barafornamn(b) || radie(b) - radie(a));
  const valjNamn = e => { const med = new Set(), plats = []; for (const n of lov2) {
    const fran = radie(n) + 13 * e, till = fran + (kortnamn(n).length + (fodd(n.p) ? 5 : 0)) * 6.6 * e;
    const krock = plats.some(q => fran < q.till && q.fran < till && Math.abs(q.a - n.a) * Math.max(fran, q.fran) < 15 * e) || noder.some(m => m !== n && radie(m) > fran - 8 * e && radie(m) < till + 8 * e && Math.abs(m.a - n.a) * radie(m) < 13 * e);
    if (e === 1 && !n.p.levande && till * Math.abs(Math.cos(n.a)) > W / 2 + 6) continue; // annars krymper hela bågen för ett enda namns skull
    if (!krock || n.p.levande) { med.add(n); plats.push({fran, till, a: n.a}); }
  } return med; };
  // Utsnittet när inget är förstorat: så mycket plats de längsta namnen behöver utanför bågen
  let ox = 0, oy = 0;
  if (!smal) for (const n of valjNamn(1)) { const langd = radie(n) + 13 + (kortnamn(n).length + (fodd(n.p) ? 5 : 0)) * 6.4; ox = Math.max(ox, langd * Math.abs(Math.cos(n.a)) - W / 2); oy = Math.max(oy, langd * Math.sin(n.a) - cy + 6); }
  bas = {x: -ox, y: -oy, w: W + 2 * ox, h: H + oy, px: (H + oy) * W / (W + 2 * ox), smal, stor:!!A, cx, cy, R, fyll:A / (H + oy)};
  if (A) { const s = Math.max(bas.w / W, bas.h / A), w = W * s, h = A * s; Object.assign(bas, {x:bas.x - (w - bas.w) / 2, y:bas.y - (h - bas.h) / 2, w, h, px:A}); } // fyll hela rutan, med bågen i mitten
  MAXZOOM = smal ? 14 : 7;
  const medNamn = namnut ? valjNamn(e) : new Set(), inre = new Map();
  // Inzoomad: skriv ut även dem som står mitt på en gren, där det finns en lucka. Rutnätet håller reda på vad som är upptaget.
  if (zoom > 1.6) {
    const c = 7 * e, tagen = new Set(), nyckel = (x, y) => Math.round(x / c) + "," + Math.round(y / c), ta = (x, y) => tagen.add(nyckel(x, y));
    for (const n of noder) { const [x, y] = pt(n.a, radie(n)); for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) ta(x + dx * c, y + dy * c); }
    for (const n of medNamn) for (let r = radie(n) + 13 * e, slut = r + (kortnamn(n).length + 5) * 6.8 * e; r < slut; r += c * .7) for (const d of [-.7, 0, .7]) { const [x, y] = pt(n.a, r); ta(x + d * c * Math.sin(n.a), y + d * c * Math.cos(n.a)); }
    for (const n of noder.filter(n => n.barn.length && n.g).sort((a, b) => a.g - b.g)) {
      const [x, y] = pt(n.a, radie(n)), b = (kortnamn(n).length + (fodd(n.p) ? 5 : 0)) * 6.6 * e;
      for (const [ank, x0, dy] of [["start", x + 14 * e, 0], ["end", x - 14 * e - b, 0], ["middle", x - b / 2, -17 * e], ["middle", x - b / 2, 17 * e]]) {
        const rutor = []; for (let u = x0; u <= x0 + b; u += c * .8) for (const v of [-.7, 0, .7]) rutor.push([u, y + dy + v * c]);
        if (rutor.some(q => tagen.has(nyckel(...q)))) continue;
        rutor.forEach(q => ta(...q)); inre.set(n, [ank, ank === "start" ? x0 : ank === "end" ? x0 + b : x, y + dy]); break;
      }
    }
  }
  for (const n of noder) {
    const r = n.r ?? rad(n.ar), [x, y] = pt(n.a, r), la = n.p.lager, bada = la.includes("bok") && la.includes("arkiv"), farg = FARG[la.includes("bok") ? "bok" : la[0]]; let t = "";
    if (n.etikett && n.r > ry(1) && namnut) { const v = Math.cos(n.a) < 0, [tx, ty] = pt(n.a, r + 10 * e); t = `<text transform="translate(${f(tx)} ${f(ty)}) rotate(${f(-n.a * 180 / Math.PI + (v ? 180 : 0))})" text-anchor="${v ? "end" : "start"}" dy="-.45em" font-size="${f(14 * e)}">${esc(fornamn(n.p))}</text>`; }
    else if (n.etikett && namnut) t = `<text x="${f(x + (Math.cos(n.a) < 0 ? -11 : 11) * e)}" y="${f(y + e)}" text-anchor="${Math.cos(n.a) < 0 ? "end" : "start"}" font-size="${f(14.5 * e)}" style="paint-order:stroke;stroke:var(--bg);stroke-width:${f(4 * e)}px">${esc(fornamn(n.p))}</text>`;
    else if (medNamn.has(n)) {
      const v = Math.cos(n.a) < 0, g = -n.a * 180 / Math.PI + (v ? 180 : 0), [tx, ty] = pt(n.a, r + 13 * e), nm = kortnamn(n);
      t = `<text transform="translate(${f(tx)} ${f(ty)}) rotate(${f(g)})" text-anchor="${v ? "end" : "start"}" dy=".34em" font-size="${f(14.5 * e)}">${esc(nm)}${fodd(n.p) ? ` <tspan style="fill:var(--dov)">${fodd(n.p)}</tspan>` : ""}</text>`;
    } else if (inre.has(n)) { const [ank, tx, ty] = inre.get(n); t = `<text x="${f(tx)}" y="${f(ty)}" text-anchor="${ank}" dy=".34em" font-size="${f(14.5 * e)}" style="paint-order:stroke;stroke:var(--bg);stroke-width:${f(4 * e)}px">${esc(kortnamn(n))}${fodd(n.p) ? ` <tspan style="fill:var(--dov)">${fodd(n.p)}</tspan>` : ""}</text>`; }
    s += `<g role="button" tabindex="0" data-id="${esc(n.p.id)}" class="${synlig(n.p) ? "" : "dim"}" aria-label="${esc(n.p.namn)} ${esc(levnad(n.p))}"><circle cx="${f(x)}" cy="${f(y)}" r="${f((smal ? 11 : 15) * e1)}" fill="transparent"/>${bada ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(9 * pk)}" fill="none" stroke="var(--bla)" stroke-width="${f(2.4 * pk)}"/>` : ""}<circle cx="${f(x)}" cy="${f(y)}" r="${f(5.5 * pk)}" fill="${n.saker || n.p.levande ? farg : "var(--bg)"}" stroke="${farg}" stroke-width="${f(1.8 * pk)}"/>${t}<title>${esc(n.p.namn)} ${esc(levnad(n.p))}</title></g>`;
  }
  // Mittpersonen, i omslagets vita ram
  const nm = fornamn(P[MITT]), mk = fornamn(P[MAKE]), b = Math.max(smal ? 58 : 82, nm.length * (smal ? 8 : 10.5) + 16), h = smal ? 26 : 34;
  const kring = (x, y) => `transform="translate(${f(x)} ${f(y)}) scale(${e1.toFixed(4)}) translate(${f(-x)} ${f(-y)})"`; // krymper en färdig figur kring sin mittpunkt
  s += `<g role="button" tabindex="0" data-id="${esc(MAKE)}" aria-label="${esc(P[MAKE].namn)}" ${kring(xs, cy)}><circle cx="${xs}" cy="${cy}" r="15" fill="transparent"/><circle cx="${xs}" cy="${cy}" r="7" fill="var(--guld)"/><text x="${smal ? xs + 7 : xs}" y="${cy + 24}" text-anchor="${smal ? "end" : "middle"}" font-size="${smal ? 13 : 14.5}" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px">${esc(mk)}</text></g>
    <g role="button" tabindex="0" data-id="${MITT}" aria-label="${esc(P[MITT].namn)}, mitten av trädet" ${kring(cx, cy)}><rect x="${cx - b / 2 - 5}" y="${cy - h / 2 - 5}" width="${b + 10}" height="${h + 10}" fill="var(--bg)" stroke="#fff"/><rect x="${cx - b / 2}" y="${cy - h / 2}" width="${b}" height="${h}" fill="var(--guld)" stroke="#fff" stroke-width="3"/><text x="${cx}" y="${cy + (smal ? 5 : 7)}" text-anchor="middle" font-size="${smal ? 15 : 20}" style="fill:#231f20">${esc(nm)}</text></g>`;
  svg.innerHTML = s; svg.style.setProperty("--e", e.toFixed(4)); ritaVy();
  if (fokus) svg.querySelector(`[data-id="${CSS.escape(fokus)}"]`)?.focus({preventScroll:true});
};
// Zooma kring en punkt på skärmen (px, py räknat från bildens övre vänstra hörn, 0 till 1), så att det man pekar på står still
let bildruta = 0; const ritaSnart = () => { bildruta ||= requestAnimationFrame(() => { bildruta = 0; ritaBage(); }); };
const zoomaTill = (ny, px = .5, py = .5) => { ny = Math.max(1, Math.min(MAXZOOM, ny)); const d = 1 / zoom - 1 / ny; vyX += (px - .5) * d; vyY += (py - .5) * d * hog; if (ny === 1 && zoom > 1) vyX = vyY = .5; zoom = ny; ritaSnart(); };
// Mjuk rörelse för knappar och dubbelklick, i både bågen och trädet. f får ett tal som går från 0 till 1.
let glidnr = 0; const glida = f => {
  const nr = ++glidnr, t0 = performance.now(); if (matchMedia("(prefers-reduced-motion:reduce)").matches) return f(1);
  const steg = t => { if (nr !== glidnr) return; const k = Math.max(0, Math.min(1, (t - t0) / 220)); f(k * (2 - k)); if (k < 1) requestAnimationFrame(steg); };
  requestAnimationFrame(steg);
};
const glid = (ny, px, py) => {
  const fran = zoom, x0 = vyX, y0 = vyY; ny = Math.max(1, Math.min(MAXZOOM, ny));
  glida(m => { if (ny === 1) { zoom = fran ** (1 - m); vyX = x0 + (.5 - x0) * m; vyY = y0 + (.5 - y0) * m; ritaBage(); } else zoomaTill(fran * (ny / fran) ** m, px, py); });
};
// Mushjul, styrplatta och dubbelklick fungerar likadant i bågen och trädet.
// v: nu() är zoomen, ute() om allt redan syns, till() och glid() zoomar kring en punkt i rutan (0 till 1), fingrar() om fingrar på skärmen redan styr
const styrZoom = (el, v) => { let pa = false, senast = 0, g0 = 1;
  const plats = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  // Mushjulet zoomar först när musen har rört sig över rutan, så att den som bara bläddrar förbi inte fastnar. Längst ut bläddrar hjulet sidan som vanligt.
  el.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) pa = true; }); el.addEventListener("pointerleave", () => pa = false);
  addEventListener("scroll", () => pa = false, {passive:true});
  el.addEventListener("wheel", e => {
    const nyper = e.ctrlKey || e.metaKey, ut = e.deltaY > 0; if (!nyper && !pa && !el.closest("#stor")) return v.forbi?.(e); // i helskärm finns ingen sida att bläddra
    if (!nyper && ut && v.ute()) { if (el.closest("#stor") || performance.now() - senast < 250) { senast = performance.now(); e.preventDefault(); } return; }
    e.preventDefault(); senast = performance.now(); const d = Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1)));
    v.till(v.nu() * Math.exp(-d * (nyper ? .012 : .0045)), ...plats(e));
  }, {passive:false});
  // Safari på Mac skickar egna händelser när man nyper på styrplattan
  el.addEventListener("gesturestart", e => { e.preventDefault(); g0 = v.nu(); }); el.addEventListener("gesturechange", e => { e.preventDefault(); if (!v.fingrar()) v.till(g0 * e.scale, ...plats(e)); });
  el.addEventListener("dblclick", e => { if (!e.target.closest("[data-id],[data-upp]")) v.glid(v.nu() * 2, ...plats(e)); });
};
{ const svg = $("bage"), fingrar = new Map(); let nyp = null, start = null;
  $("b-in").onclick = () => glid(zoom * 1.7); $("b-ut").onclick = () => glid(zoom / 1.7); $("b-allt").onclick = () => { glid(1); $("b-in").disabled = false; $("b-in").focus({preventScroll:true}); };
  styrZoom(svg, {nu: () => zoom, ute: () => zoom < 1.001, till: zoomaTill, glid, fingrar: () => fingrar.size});
  svg.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button) return; if (!fingrar.size) drog = false; fingrar.set(e.pointerId, [e.clientX, e.clientY]); start = [e.clientX, e.clientY]; nyp = null; });
  addEventListener("pointermove", e => {
    const f = fingrar.get(e.pointerId); if (!f) return; const r = svg.getBoundingClientRect();
    if (fingrar.size > 1) { // två fingrar: zooma och flytta på en gång
      fingrar.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...fingrar.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; drog = true;
      if (nyp) { vyX -= (m[0] - nyp.m[0]) / r.width / zoom; vyY -= (m[1] - nyp.m[1]) / r.height / zoom * hog; zoomaTill(zoom * l / nyp.l, (m[0] - r.left) / r.width, (m[1] - r.top) / r.height); } nyp = {l, m}; return;
    }
    if (e.pointerType !== "mouse" && zoom < 1.001 && !iStor("bagram")) return; // ett finger bläddrar sidan tills man har zoomat in
    if (!drog && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) return;
    if (!drog) { drog = true; svg.classList.add("drar"); try { svg.setPointerCapture(e.pointerId); } catch {} }
    vyX -= (e.clientX - f[0]) / r.width / zoom; vyY -= (e.clientY - f[1]) / r.height / zoom * hog; fingrar.set(e.pointerId, [e.clientX, e.clientY]); ritaVy();
  });
  const slapp = e => { if (!fingrar.delete(e.pointerId)) return; nyp = null; svg.classList.remove("drar"); if (!fingrar.size) setTimeout(() => drog = false, 0); };
  addEventListener("pointerup", slapp); addEventListener("pointercancel", slapp);
  // Den som går med tabb-tangenten: flytta utsnittet så att den valda syns
  svg.addEventListener("focusin", e => { if (zoom < 1.001 || !e.target.matches(":focus-visible")) return; const a = e.target.getBoundingClientRect(), r = svg.getBoundingClientRect(); if (a.left < r.left || a.right > r.right || a.top < r.top || a.bottom > r.bottom) { vyX += ((a.left + a.right) / 2 - r.left - r.width / 2) / r.width / zoom; vyY += ((a.top + a.bottom) / 2 - r.top - r.height / 2) / r.height / zoom * hog; ritaVy(); } });
}

// ---------- Talen ----------
const ritaTal = () => {
  const visas = anorna.filter(synlig), ar = visas.map(fodd).filter(Boolean), aldst = ar.length ? Math.min(...ar) : null;
  const orig = visas.filter(p => p.kallor.length).length;
  $("tal").innerHTML = [["anor", visas.length], ["tidigast född", aldst ?? "–"], ["med läst original", orig]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("");
};
const ritaFilter = () => {
  const n = k => k === "alla" ? alla.length : alla.filter(p => p.lager.includes(k)).length;
  $("vem").innerHTML = ["alla", "bok", "arkiv", "slakt"].map(k => `<button data-vem="${k}" aria-pressed="${vem === k}" style="${k === "alla" ? "" : "--f:" + FARG[k]}"><i></i>${k === "alla" ? "Alla" : VEM[k]} ${n(k)}</button>`).join("");
  const l = $("vemlista").lastElementChild; l.innerHTML = ["alla", "bok", "arkiv", "slakt"].map(k => `<option value="${k}">${k === "alla" ? "Alla" : esc(VEM[k])} ${n(k)}</option>`).join(""); l.value = vem; $("vemlista").style.setProperty("--f", vem === "alla" ? "var(--ink)" : FARG[vem]);
};
$("vem").onclick = e => { const b = e.target.closest("[data-vem]"); if (b) { vem = b.dataset.vem; listAntal = LISTSTART; allt(); $("vem").querySelector(`[data-vem=${vem}]`).focus({preventScroll:true}); } };
$("vemlista").lastElementChild.onchange = e => { vem = e.target.value; listAntal = LISTSTART; allt(); }; // samma val i menyn, när knapparna har rullat ur bild

// ---------- Trädet: ett timglas med en person i mitten ----------
// Trädets zoom: skala är förstoringen, kant var trädet börjar i rutan, rull hur långt rutan är rullad (med decimaler, webbläsaren avrundar). helt: hela trädet syns.
const RX = 8, RY = 60, MAXSKALA = 2; let kant = [0, 0], rull = [0, 0], helt = false; // RX, RY: luft runt trädet, så att knapparna aldrig skymmer ett kort
let skala = 1, tradW = 0, tradH = 0, mitt = MITT, raka = (() => { try { return localStorage.getItem("raka") === "1"; } catch { return false; } })(); // raka: visa bara raka led, utan syskon
// Så många led bakåt som visas på en gång. 99 är alla. De yttersta korten får en knapp som går vidare uppåt.
let led = (() => { try { return [2, 3, 4, 6, 99].find(n => n === +localStorage.getItem("led")) || 3; } catch { return 3; } })();
const anorTill = (id, sett = new Set()) => { for (const x of [P[id].far, P[id].mor]) if (P[x] && !sett.has(x)) { sett.add(x); anorTill(x, sett); } return sett; };
const ritaTrad = () => {
  const B = 172, H = 92, GX = 16, GP = 26, GY = 58, M = 26, kort = [], str = [];
  const farg = p => FARG[p.lager.includes("bok") ? "bok" : p.lager[0]], strek = p => p.status === "osäkert" ? 'stroke-dasharray="3 5"' : p.status === "troligt" ? 'stroke-dasharray="9 4"' : "";
  const satt = (id, x, g, sido) => { kort.push({p: P[id], x, g, sido}); return x; }, STEG = B + GX;
  // Syskon står bredvid sin bror eller syster. Den som själv är anfader eller anmoder längre bort i trädet får bara stå på ett ställe.
  const iRakt = new Set(), upat = (id, g) => { if (!P[id] || g > 16) return; iRakt.add(id); upat(P[id].far, g + 1); upat(P[id].mor, g + 1); };
  for (const id of mitt === MITT ? [MITT, MAKE] : [mitt, ...partners(mitt)]) upat(id, 0);
  const syskon = id => raka ? [] : D.personer.filter(b => !iRakt.has(b.id) && ["far", "mor"].some(r => P[id][r] && b[r] === P[id][r]));
  const rita = (syn, x0, g, barnX) => syn.forEach((b, i) => { const x = satt(b.id, x0 + i * STEG, g, true) + B / 2; // strecket går upp till samma linje som från föräldrarna
    str.push(k => `<path class="${synlig(b) ? "" : "dim"}" d="M${x + k.x} ${k.y(g)}V${k.y(g) - GY / 2}H${barnX + B / 2 + k.x}" fill="none" stroke="${farg(b)}" stroke-width="1.2" opacity=".55"/>`); });
  // Yngre: en person med sina partner i en rad, barnen under
  const block = (id, g) => {
    const pa = partners(id), rad = pa.length > 1 || (id === MITT && pa.length) ? [pa[0], id, ...pa.slice(1)] : [id, ...pa];
    const barn = pa.flatMap(m => barnTill(id).filter(b => b.far === m || b.mor === m).map(b => ({b, m}))).concat(barnTill(id).filter(b => !(b.far && b.mor)).map(b => ({b, m: null}))).map(o => ({...o, bl: block(o.b.id, g - 1)}));
    const egen = rad.length * B + (rad.length - 1) * GP, bw = barn.reduce((t, o) => t + o.bl.w, 0) + GX * 2 * Math.max(0, barn.length - 1);
    return {id, g, rad, barn, egen, bw, w: Math.max(egen, bw)};
  };
  const lagg = (bl, x0) => {
    const xr = x0 + (bl.w - bl.egen) / 2, X = {}; bl.rad.forEach((id, i) => X[id] = satt(id, xr + i * (B + GP), bl.g));
    let x = x0 + (bl.w - bl.bw) / 2; const px = X[bl.id];
    bl.rad.slice(1).forEach((_, i) => { const a = X[bl.rad[i]] + B, par = [bl.rad[i], bl.rad[i + 1]], gift = par.includes(bl.id) && gifta(...par), skild = par.includes(bl.id) && skilda(...par); // dubbelt streck för gifta, prickat för skilda, enkelt för andra par
      str.push(o => (gift ? [-2.5, 2.5] : [0]).map(d => `<path d="M${a + o.x} ${o.y(bl.g) + H / 2 + d}h${GP}" stroke="var(--dov)" stroke-width="${skild ? 2 : 1.5}" ${skild ? 'stroke-dasharray="2 4"' : ""}/>`).join("")); });
    for (const o of bl.barn) { const kx = lagg(o.bl, x) + B / 2, ux = o.m ? (X[o.m] < px ? X[o.m] + B + GP / 2 : X[o.m] - GP / 2) : px + B / 2, dy = o.m && bl.rad.indexOf(o.m) > bl.rad.indexOf(bl.id) && bl.rad.length > 2 ? 10 : 0;
      str.push(k => `<path class="${synlig(o.b) ? "" : "dim"}" d="M${ux + k.x} ${k.y(bl.g) + (o.m ? H / 2 : H)}V${k.y(bl.g) + H + GY / 2 - dy}H${kx + k.x}V${k.y(bl.g - 1)}" fill="none" stroke="${farg(o.b)}" stroke-width="1.5" opacity=".8"/>`); x += o.bl.w + GX * 2; }
    return px;
  };
  // Äldre: far till vänster, mor till höger, barnet mitt under. Faderns syskon står till vänster om honom, moderns till höger om henne.
  const anor = id => {
    const matt = (id, g) => { const p = P[id], n = {id, g, syn: g ? syskon(id) : [], par: g >= led ? [] : [p.far, p.mor].filter(x => P[x]).map(x => matt(x, g + 1))}; n.pw = n.par.reduce((t, q) => t + q.w + GX, -GX); n.w = Math.max(B + n.syn.length * STEG, n.pw); return n; };
    const plats = (n, x0, hoger) => { let x = x0 + (n.w - Math.max(0, n.pw)) / 2; n.par.forEach((q, i) => { plats(q, x, i > 0 || q.id !== P[n.id].far); x += q.w + GX; });
      const s = n.syn.length * STEG, v = n.par.length ? n.par.reduce((t, q) => t + q.x, 0) / n.par.length : x0 + (n.w - B) / 2; n.x = hoger ? Math.min(v, x0 + n.w - B - s) : Math.max(v, x0 + s); n.sx = hoger ? n.x + STEG : n.x - s; };
    const rot = matt(id, 0); plats(rot, 0, false); return {rot, w: rot.w}; };
  const stall = (n, dx, bx) => n.par.forEach(q => { satt(q.id, q.x + dx, q.g); rita(q.syn, q.sx + dx, q.g, q.x + dx); const x = q.x + dx + B / 2, xb = (n.g ? n.x + dx : bx) + B / 2;
    str.push(k => `<path class="${synlig(P[q.id]) ? "" : "dim"}" d="M${x + k.x} ${k.y(q.g) + H}V${k.y(q.g) + H + GY / 2}H${xb + k.x}V${k.y(n.g)}" fill="none" stroke="${farg(P[q.id])}" stroke-width="1.5" opacity=".8" ${strek(P[q.id])}/>`); stall(q, dx, bx); });
  const mb = block(mitt, 0), mx = lagg(mb, 0), radslut = mb.rad.length * (B + GP) + (mb.w - mb.egen) / 2 + GX; rita(syskon(mitt), radslut, 0, mx);
  if (mitt === MITT) { const s = syskon(MAKE); rita(s, mx - GP - B - GX - s.length * STEG, 0, mx - GP - B); const som = mx - GP / 2, a = anor(MAKE), b = anor(MITT); stall(a.rot, som - GX - a.w, mx - GP - B); stall(b.rot, som + GX, mx); }
  else { const a = anor(mitt); stall(a.rot, mx - a.rot.x, mx); }
  const gmax = Math.max(...kort.map(k => k.g)), gmin = Math.min(...kort.map(k => k.g)), xmin = Math.min(...kort.map(k => k.x)), xmax = Math.max(...kort.map(k => k.x));
  const K = {x: M - xmin, y: g => M + 12 + (gmax - g) * (H + GY)}, inne = new Set(kort.map(k => k.p.id));
  tradW = xmax - xmin + B + 2 * M; tradH = (gmax - gmin) * (H + GY) + H + 2 * M + 12;
  $("trad").innerHTML = `<svg width="${tradW}" height="${tradH}">${str.map(f => f(K)).join("")}</svg>` + kort.map(({p, x, g, sido}) => {
    const upp = !p.levande && [p.far, p.mor].some(q => P[q] && !inne.has(q)) ? anorTill(p.id).size : 0, dold = !upp && [p.far, p.mor].some(q => P[q] && !inne.has(q)), rad2 = p.levande ? [slakt(p), levnad(p)].filter(Boolean).join(", ") : kortrad(p), rad3 = !p.levande ? "" : bor(p) ? borrad(p) : "", fler = barnTill(p.id).filter(b => !inne.has(b.id)).length, not = dold ? "har en egen gren" : fler ? `${fler} barn till` : "";
    return `<button class="k ${p.id === mitt ? "mitt" : p.levande && !p.lager.includes("slakt") ? "levande" : p.lager.join(" ")}${sido ? " sido" : ""} ${synlig(p) ? "" : "dim"}" data-id="${esc(p.id)}" style="left:${x + K.x}px;top:${K.y(g)}px"><b>${namnHtml(p, p.namn.replace(", född", " f."))}</b>${p.levande ? "" : marke(p.status)}<span>${esc(rad2)}${rad3 ? "<br>" + esc(rad3) : ""}${p.levande && !(fodd(p) && bor(p)) ? `<br><i>+ fyll i ${fodd(p) ? "bostadsort" : bor(p) ? "födelseår" : "uppgifter"}</i>` : ""}${not ? "<br>" + not : ""}</span></button>${upp ? `<button class="upp" data-upp="${esc(p.id)}" style="left:${x + K.x}px;top:${K.y(g) - 26}px" aria-label="Visa ${upp} anor till ${esc(p.namn)}">${upp} ${upp === 1 ? "ana" : "anor"} till ↑</button>` : ""}`; }).join("");
  $("mittval").textContent = P[mitt].namn; $("tillbaka").hidden = mitt === MITT;
  $("tradram").style.setProperty("--th", tradH + 2 * RY + 2 + "px"); zoomaTrad(helt ? 0 : skala);
};
const tradruta = () => [$("tradram").offsetWidth - 2, $("tradram").offsetHeight - 2]; // utan ramen
const helSkala = () => { const [w, h] = tradruta(); return Math.max(.01, Math.min(1, (w - 2 * RX) / tradW, (h - 2 * RY) / tradH)); };
const rulla = (x, y) => { const r = $("tradram"), [w, h] = tradruta(), inom = (v, max) => Math.max(0, Math.min(max, v)); rull = [inom(x, tradW * skala + 2 * kant[0] - w), inom(y, tradH * skala + 2 * kant[1] - h)]; r.scrollTo(...rull); };
let tradmatt = null; const nyttMatt = () => zoomaTrad(helt ? 0 : skala, .5, .5, .5, .5, tradmatt); // rutan har bytt storlek: samma plats i trädet ska vara mitt i bild
// Punkten i trädet som låg vid (fx, fy) i rutan hamnar vid (px, py). Allt räknas från 0 till 1.
const zoomaTrad = (ny, px = .5, py = .5, fx = px, fy = py, matt = tradruta()) => { // matt: hur stor rutan var när den rullades dit den står
  const r = $("tradram"), [w, h] = tradruta(), hel = helSkala(), nu = [r.scrollLeft, r.scrollTop].map((v, i) => Math.abs(v - rull[i]) < 1 ? rull[i] : v);
  const x = (nu[0] + fx * matt[0] - kant[0]) / skala, y = (nu[1] + fy * matt[1] - kant[1]) / skala; skala = Math.max(hel, Math.min(MAXSKALA, ny)); helt = skala < hel * 1.001;
  const W = Math.max(w, tradW * skala + 2 * RX), H = Math.max(h, tradH * skala + 2 * RY); kant = [(W - tradW * skala) / 2, (H - tradH * skala) / 2];
  Object.assign($("tradyta").style, {width: W + "px", height: H + "px"}); Object.assign($("trad").style, {width: tradW + "px", height: tradH + "px", transform: `translate(${kant[0]}px,${kant[1]}px) scale(${skala})`});
  rulla(x * skala + kant[0] - px * w, y * skala + kant[1] - py * h);
  tradmatt = [w, h]; $("t-allt").hidden = helt; $("t-ut").disabled = helt; $("t-in").disabled = skala > MAXSKALA - .001;
};
const glidTrad = (ny, px, py) => { const fran = skala, till = Math.max(helSkala(), Math.min(MAXSKALA, ny)); glida(m => zoomaTrad(fran * (till / fran) ** m, px, py)); };
const tillKort = k => { const [w, h] = tradruta(); rulla((k.offsetLeft + k.offsetWidth / 2) * skala + kant[0] - w / 2, (k.offsetTop + k.offsetHeight / 2) * skala + kant[1] - h / 2); };
const centrera = () => tillKort(document.querySelector(".k.mitt"));
const satMitt = id => { mitt = id; ritaTrad(); centrera(); };
// Visar en viss person, och byter mittperson bara om personen inte redan syns
const visaITradet = id => {
  const p = P[id]; if (!p) return; $("ruta").close(); const behavior = lamnaStor($("tradram")); vem = "alla"; allt(); const kortet = () => document.querySelector(`.k[data-id="${CSS.escape(id)}"]`);
  if (!kortet() && !p.levande && anorna.includes(p)) satMitt(id);
  if (!kortet()) satMitt([p.far, p.mor, partners(id)[0], barnTill(id)[0]?.id].find(x => x && P[x]) || id);
  if (!kortet()) satMitt(id);
  if (skala < .7) zoomaTrad(1); // så att kortet går att läsa
  const k = kortet(), r = $("tradram"); tillKort(k); r.scrollIntoView({behavior, block:"center"}); k.focus({preventScroll:true});
};
$("tillbaka").onclick = () => satMitt(MITT);
$("raka").checked = raka; $("raka").onchange = e => { raka = e.target.checked; try { localStorage.setItem("raka", raka ? "1" : "0"); } catch {} ritaTrad(); centrera(); };
$("led").value = led; $("led").onchange = e => { led = +e.target.value; try { localStorage.setItem("led", led); } catch {} ritaTrad(); centrera(); };
$("trad").addEventListener("click", e => { const u = e.target.closest("[data-upp]"); if (u && !drog) { e.stopPropagation(); satMitt(u.dataset.upp); document.querySelector(".k.mitt").focus({preventScroll:true}); } });
{ // Dra med musen, zooma med hjulet, styrplattan, knapparna eller två fingrar. Ett finger bläddrar som vanligt, så att det går att komma förbi trädet på telefonen.
  const r = $("tradram"); let s = null, nyp = null;
  $("t-in").onclick = () => glidTrad(skala * 1.7); $("t-ut").onclick = () => glidTrad(skala / 1.7); $("t-allt").onclick = () => { glidTrad(0); $("t-in").disabled = false; $("t-in").focus({preventScroll:true}); };
  styrZoom(r, {nu: () => skala, ute: () => helt, till: zoomaTrad, glid: glidTrad, fingrar: () => nyp, forbi: e => { if (e.cancelable && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); scrollBy(0, e.deltaY * (e.deltaMode ? 20 : 1)); } }});
  r.addEventListener("pointerdown", e => { drog = false; if (e.pointerType === "mouse" && e.button === 0) s = [e.clientX, e.clientY, r.scrollLeft, r.scrollTop]; });
  addEventListener("pointermove", e => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; if (!drog && Math.hypot(dx, dy) < 5) return; if (!drog) { drog = true; r.classList.add("drar"); try { r.setPointerCapture(e.pointerId); } catch {} } rulla(s[2] - dx, s[3] - dy); });
  const slapp = () => { if (!s) return; s = null; r.classList.remove("drar"); setTimeout(() => drog = false, 0); }; addEventListener("pointerup", slapp); addEventListener("pointercancel", slapp);
  r.addEventListener("touchstart", e => { nyp = null; if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, {passive:false});
  r.addEventListener("touchmove", e => { if (e.touches.length !== 2) return; if (e.cancelable) e.preventDefault();
    const [a, b] = e.touches, R = r.getBoundingClientRect(), l = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), m = [((a.clientX + b.clientX) / 2 - R.left) / R.width, ((a.clientY + b.clientY) / 2 - R.top) / R.height];
    if (nyp) zoomaTrad(skala * l / nyp.l, ...m, ...nyp.m); nyp = {l, m}; }, {passive:false});
  for (const h of ["touchend", "touchcancel"]) r.addEventListener(h, () => nyp = null);
  let bredd = innerWidth; addEventListener("resize", () => { if (innerWidth !== bredd || helt) { bredd = innerWidth; nyttMatt(); } });
}

// ---------- Helskärm ----------
// Bågen eller trädet flyttas in i dialogen #stor, och hem igen när den stängs. Det är samma element hela tiden, så zoom, klick och filter fungerar likadant där.
const STOR = {bagram:["vem", "Tidsbågen i helskärm"], tradbox:["tradval", "Släktträdet i helskärm"]};
let bagvy = null, flyttat = null; // [elementet, platshållaren som står kvar på sidan] för det som är flyttat
const flyttaVy = flytta => { // det i trädet som är mitt i bild före flytten är mitt i bild efteråt
  glidnr++; const r = $("tradram"), [w, h] = tradruta(), mx = (r.scrollLeft + w / 2 - kant[0]) / skala, my = (r.scrollTop + h / 2 - kant[1]) / skala;
  flytta(); ritaBage();
  zoomaTrad(helt ? 0 : skala); const [w2, h2] = tradruta(); rulla(mx * skala + kant[0] - w2 / 2, my * skala + kant[1] - h2 / 2);
};
const oppnaStor = id => { if (flyttat) return; const [val, namn] = STOR[id]; $("stor").setAttribute("aria-label", namn); $("stor").showModal();
  // Bågen: samma plats är mitt i bild som på sidan. På en telefon som hålls upprätt börjar den lite inzoomad, annars blir den inte större än den var.
  bagvy = [zoom, vyX, vyY]; const b = zoom > 1.001 && [(bas.x + vyX * bas.w - bas.cx) / bas.R, (bas.y + vyY * bas.h - bas.cy) / bas.R];
  flyttaVy(() => flyttat = [[$(id), $("storbox")], [$(val), $("storval")]].map(([el, mal]) => { const plats = document.createElement("div"); plats.style.cssText = `height:${el.offsetHeight}px;margin:${getComputedStyle(el).margin};grid-area:${getComputedStyle(el).gridArea}`; el.replaceWith(plats); mal.append(el); return [el, plats]; }));
  if (iStor("bagram")) { if (b) { vyX = (bas.cx + b[0] * bas.R - bas.x) / bas.w; vyY = (bas.cy + b[1] * bas.R - bas.y) / bas.h; } else { vyX = vyY = .5; if (bas.smal && bas.fyll > 1.3) zoom = Math.min(2.2, bas.fyll * .85); } ritaBage(); }
  $("stor-stang").focus({preventScroll:true}); };
const stangStor = () => { if (!flyttat) return; const l = flyttat; flyttat = null; [zoom, vyX, vyY] = bagvy; flyttaVy(() => l.forEach(([el, plats]) => plats.replaceWith(el))); [zoom, vyX, vyY] = bagvy; ritaVy(); $("stor").close(); l[0][0].querySelector(".storknapp").focus({preventScroll:true}); }; // bågen på sidan står kvar som den var
const lamnaStor = mal => { if (!flyttat || mal && $("stor").contains(mal)) return "smooth"; stangStor(); return "auto"; }; // när något annat på sidan ska visas. Svaret är hur sidan ska rulla dit: direkt om helskärmen täckte den.
$("stor-stang").onclick = stangStor; $("stor").addEventListener("cancel", e => { if (e.target === $("stor")) { e.preventDefault(); stangStor(); } }); $("stor").addEventListener("close", () => { if (!$("stor").open) stangStor(); }); // händelsen kan komma sent, när vyn redan är öppnad igen

// ---------- Kartan (själva kartmotorn finns i kartan.js) ----------
const OMR = {"Hela släkten":null, "Kalmar":[15.7, 56.3, 16.6, 56.85], "Tjust och Östergötland":[15.7, 57.5, 17.2, 58.65], "Västmanland":[15.65, 59.35, 17.2, 60.05], "Dalarna och Gästrikland":[15.25, 59.95, 17.6, 60.85], "Stockholm":[17.5, 59.1, 18.5, 59.75], "Skåne":[12.4, 55.3, 14.1, 56.3], "Hela Sverige":[10.6, 55.2, 24.2, 69.1], "Hela världen":[-120, -45, 150, 70]};
const NATET = !window.claude?.use; // den privata kopian i Claude får inte hämta kartbilden utifrån
const langtBort = o => { const l = ORT[o]; return !!l && (l.lon < 4 || l.lon > 32 || l.lat < 54 || l.lat > 72); };
const KVAL = {alla:"Alla uppgifter", "född":"Var de föddes", bor:"Var de bor nu", ...(PLATSER.length ? {kvar:"Det som finns kvar"} : {})};
let valtAr = null, kval = "alla", kartan = null, flygTill = "", kartdata = {orter:[], band:[]};
// Vilka fanns på varje ort? Utan år: alla. Med år: senast kända ort före året.
const folkPa = () => {
  const o = {};
  for (const p of alla) {
    if (!synlig(p)) continue;
    const h = p.uppgifter.filter(u => kart(u) && (vem === "alla" || u.lager === vem) && (kval === "alla" || u.typ === kval));
    if (valtAr === null) for (const u of new Set(h.map(kart))) (o[u] ??= []).push(p);
    else {
      // Om levande vet vi bara var de fanns kring uppgiftens år, så de visas högst tjugo år efter den
      const start = fodd(p) ?? Math.min(...h.map(u => u.ar || 9999)), slutar = dod(p) ?? (p.levande ? 9999 : fodd(p) ? start + 75 : Math.max(...h.map(u => u.ar || 0)) + 20);
      if (valtAr < start || valtAr > slutar) continue;
      const u = h.filter(u => u.ar && u.ar <= valtAr && (!p.levande || valtAr - u.ar <= 20)).sort((a, b) => b.ar - a.ar)[0]; if (u) (o[kart(u)] ??= []).push(p);
    }
  }
  return o;
};
const hemma = () => kartdata.orter.filter(o => !langtBort(o.namn));
// Kartan med bara platserna som finns kvar, på sina egna lägen
const ritaKvar = () => {
  kartdata = {band:[], orter:PLATSER.map(s => ({namn:s.namn, lat:s.lat, lon:s.lon, folk:[s.id], farg:"#f4eee4", hus:true, kvar:true}))}; kartan?.visa(kartdata);
  $("arhjalp").innerHTML = `${PLATSER.length} platser där släkten levde och där något finns kvar att se. <a href="#platser">Läs om dem i listan</a>`; $("utanfor").innerHTML = "";
  $("orter").innerHTML = PLATSER.map(s => `<li><button class="ort" data-ort="${esc(s.namn)}">${esc(s.namn)}</button>${platslank(s, "läs mer")}<div class="liten">${esc(platsort(s))}</div></li>`).join("");
};
const visaPaKartan = id => {
  const s = PLATSER.find(s => s.id === id); if (!s) return; $("stalle").close(); $("ruta").close(); const behavior = lamnaStor(); kval = "kvar"; valtAr = null; ritaKarta();
  $("karta").scrollIntoView({block:"center", behavior}); if (kartan) kartan.flyg(s.namn); else flygTill = s.namn; // kartan kanske inte är laddad än
};
const ritaKarta = () => {
  $("artal").max = Math.ceil(Math.max(...alla.flatMap(p => p.uppgifter.map(u => u.ar || 0))) / 5) * 5; $("artal").value = valtAr ?? 1640; // reglaget slutar vid den senaste uppgiften
  const folk = Object.entries(folkPa()).sort((a, b) => b[1].length - a[1].length), band = [], forst = l => ["bok", "arkiv", "slakt"].find(x => l.has(x));
  if (valtAr === null && kval !== "bor") for (const p of alla) for (const f of [p.far, p.mor]) {
    const u = fodplats(p), v = P[f] && fodplats(P[f]); if (u && v && u !== v && synlig(p) && synlig(P[f])) { const farg = HEX[forst(new Set(p.lager))]; if (!band.some(b => b.fran === v && b.till === u && b.farg === farg)) band.push({fran:v, till:u, farg}); }
  }
  kartdata = {band, orter:folk.map(([o, f]) => { const la = new Set(f.flatMap(p => p.uppgifter.filter(u => kart(u) === o && (kval === "alla" || u.typ === kval)).map(u => u.lager))); return {namn:o, lat:ORT[o].lat, lon:ORT[o].lon, folk:f.map(p => p.id), farg:HEX[forst(la)], ring:la.has("bok") && la.has("arkiv"), kvar:platserVid(o).length > 0}; })};
  kartan?.visa(kartdata);
  $("kartval").innerHTML = Object.entries(KVAL).map(([k, t]) => `<button class="knapp" data-kval="${k}" aria-pressed="${k === kval}">${t}</button>`).join(""); $("arval").hidden = kval !== "alla"; if (kval === "kvar") { ritaKvar(); return; }
  $("artext").textContent = valtAr === null ? "Alla år" : "År " + valtAr;
  $("arhjalp").innerHTML = kval === "bor" ? (folk.length ? `${new Set(folk.flatMap(([, f]) => f)).size} av ${alla.filter(p => p.levande).length} levande har en bostadsort på kartan.` : "Ingen har fyllt i var de bor än.") + ' <a class="snabbdel" href="#bidra">Fyll i fler</a>' : valtAr === null ? `${folk.length} orter. Byar utan känt läge visas vid sin socken.` : folk.length ? "Senast kända ort för dem som levde då. Mellan uppgifterna vet vi inte om de flyttade, och en del boendeår är uppskattade." : "Ingen känd person i trädet har en ort så tidigt.";
  const bort = folk.map(([o]) => o).filter(langtBort); $("utanfor").innerHTML = bort.length ? "Längre bort: " + bort.map(o => `<button class="lank" data-ort="${esc(o)}">${esc(o)}</button>`).join(", ") : "";
  $("orter").innerHTML = folk.map(([o, f]) => `<li><button class="ort" data-ort="${esc(o)}">${esc(o)}</button>${platserVid(o).slice(0, 3).map(s => platslank(s)).join("")}<div class="folk">${f.map(p => `<button data-id="${esc(p.id)}">${esc(p.namn)}</button>`).join("")}</div></li>`).join("");
};
// Texten i rutan som öppnas vid en ort
const HAR = {"född":"född här", bodde:"bodde här", levde:"levde här", gift:"gift här", "död":"dog här"};
const ortruta = o => { if (kval === "kvar") { const s = PLATSER.find(s => s.namn === o); return `<h3>${esc(s.namn)}</h3><p>${esc(s.finns)}</p>${platslank(s, "Läs mer om platsen")}`; }
  const f = kartdata.orter.find(x => x.namn === o), har = p => p.uppgifter.some(u => u.typ === "bor" && kart(u) === o);
  const rad = p => { const r = (t, k = "") => t ? `<span${k ? ` class="${k}"` : ""}>${esc(t)}</span>` : "";
    if (!p.levande) return r(levnad(p)) + r([...new Set(p.uppgifter.filter(u => kart(u) === o).map(u => HAR[u.typ]).filter(Boolean))].join(", "));
    const bodde = p.uppgifter.filter(u => u.typ === "bodde" && kart(u) === o).map(u => u.ar).filter(Boolean);
    return r(slakt(p)) + r(foddrad(p, o) || "födelseår: fyll i", foddrad(p) ? "" : "saknas") + (!har(p) && bodde.length ? r(`bodde här ${bodde.join(" och ")}`) : "") + r(borrad(p, o) || "bor: fyll i", bor(p) ? "bor" : "saknas"); };
  return `<h3>${esc(o)}</h3>${platserVid(o).map(s => `<p>Finns kvar: ${platslank(s)}</p>`).join("")}${f.folk.map(i => P[i]).sort((a, b) => har(b) - har(a)).map(p => `<button data-id="${esc(p.id)}">${esc(p.namn)}${rad(p)}</button>`).join("")}`; };
const utanKarta = fel => { console.error(fel); $("karta").innerHTML = '<p class="karttext">Kartan går inte att visa i den här webbläsaren. Alla orter och personer finns i listan intill.</p>'; };
const startaKarta = async () => {
  const {slaktkarta} = await import("./kartan.js"), l = hemma(), g = k => l.map(o => o[k]); $("karta").textContent = "";
  kartan = await slaktkarta({el:$("karta"), natet:NATET, personer:ortruta, start:l.length ? [Math.min(...g("lon")), Math.min(...g("lat")), Math.max(...g("lon")), Math.max(...g("lat"))] : OMR["Hela Sverige"]}); kartan.visa(kartdata); if (flygTill) { kartan.flyg(flygTill); flygTill = ""; }
};
// Kartan är stor att ladda, så den hämtas först när man närmar sig den
const kartvakt = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { kartvakt.disconnect(); startaKarta().catch(utanKarta); } }, {rootMargin:"900px"}); kartvakt.observe($("karta"));
$("omraden").innerHTML = Object.keys(OMR).map(o => `<button class="knapp" data-omr="${o}">${o}</button>`).join("");
$("karta-del").addEventListener("click", e => {
  const k = e.target.closest("[data-kval]"); if (k) { kval = k.dataset.kval; valtAr = null; ritaKarta(); $("kartval").querySelector(`[data-kval=${kval}]`).focus({preventScroll:true}); if (["bor", "kvar"].includes(kval) && kartdata.orter.length) kartan?.ram(hemma().length ? hemma() : kartdata.orter); return; }
  const b = e.target.closest("[data-omr]"), o = e.target.closest("[data-ort]"); if (!kartan || !(b || o)) return;
  if (b) OMR[b.dataset.omr] ? kartan.till(OMR[b.dataset.omr]) : kartan.ram(hemma()); else kartan.flyg(o.dataset.ort);
  if (o && innerWidth <= 820) $("karta").scrollIntoView({block:"center", behavior:"smooth"});
});
$("artal").oninput = e => { const v = +e.target.value; valtAr = v <= 1640 ? null : Math.min(v, new Date().getFullYear()); e.target.setAttribute("aria-valuetext", valtAr ?? "Alla år"); ritaKarta(); };

// ---------- Listan ----------
$("niva").innerHTML = `<option value="">Alla säkerheter</option>` + Object.entries(NIVA).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
$("forkl").innerHTML = Object.entries(NIVA).map(([k, v]) => `<li class="m">${marke(k)}${v}</li>`).join("");
const ordning = p => GEN[p.id] > 0 ? GEN[p.id] : GEN[p.id] === 0 ? 0 : 100 - GEN[p.id];
const LISTSTART = 40; let listAntal = LISTSTART;
const ritaLista = () => {
  const q = $("sok").value.trim().toLowerCase(), n = $("niva").value;
  const r = alla.filter(p => synlig(p) && (!n || (!p.levande && p.status === n)) && (!q || [p.namn, p.tilltal, p.anm, p.yrke, slakt(p), ...p.uppgifter.flatMap(u => [u.text, u.ort])].join(" ").toLowerCase().includes(q))).sort((a, b) => ordning(a) - ordning(b));
  $("lista").innerHTML = r.slice(0, listAntal).map(p => { const f = upp(p, "född"); return `<tr><td data-l="Person"><button data-id="${esc(p.id)}">${namnHtml(p)}</button></td><td data-l="Släktskap">${esc(slakt(p))}</td><td data-l="Född">${p.levande ? esc(foddrad(p).replace(/^född /, "") || "inte ifyllt") : f ? esc(uppText(f)) : esc(p.uppgifter.find(u => u.typ === "levde" && u.text.startsWith("född"))?.text.replace(/^född /, "") || "okänt")}${borrad(p) ? "<br>" + esc(borrad(p)) : ""}</td><td data-l="Säkerhet">${nivaHtml(p)}</td><td data-l="Hittad av">${p.lager.map(l => `<span class="prick" style="--f:${FARG[l]}">${esc(VEM[l])}</span>`).join("")}</td></tr>`; }).join("");
  const kvar = r.length - listAntal; $("antal").textContent = !r.length ? "Inga personer stämmer med sökningen." : kvar > 0 ? `Visar ${listAntal} av ${r.length} personer.` : `${r.length} av ${alla.length} personer.`;
  $("lista-fler").hidden = kvar <= 0; $("lista-fler").firstElementChild.hidden = kvar <= 50;
};
$("sok").oninput = $("niva").onchange = () => { listAntal = LISTSTART; ritaLista(); };
$("lista-fler").onclick = e => { const b = e.target.closest("[data-fler]"); if (!b) return; const n = listAntal; listAntal += +b.dataset.fler; ritaLista(); $("lista").rows[n]?.querySelector("button").focus({preventScroll:true}); };

// ---------- Frågorna ----------
$("avvik").innerHTML = D.avvikelser.map(a => `<div class="fraga">${a.titel ? `<h3>${esc(a.titel)}</h3>` : ""}${a.bok ? `<p>${esc(a.bok)}</p>` : ""}<p>${esc(a.motsagelse)}</p>${a.person && P[a.person] ? `<button class="knapp" data-id="${esc(a.person)}">Visa ${esc(P[a.person].namn)}</button>` : ""}</div>`).join("") || "<p>Inga just nu.</p>";
// Långa listor visar början och en knapp för resten
const helaListor = new Set(), korta = (id, antal) => { const l = [...$(id).children]; if (helaListor.has(id) || l.length < antal + 4) return; l.slice(antal).forEach(x => x.hidden = true); $(id).insertAdjacentHTML("beforeend", `<button type="button" class="knapp" data-hela="${id}">Visa alla ${l.length}</button>`); };
$("fragor").addEventListener("click", e => { const b = e.target.closest("[data-hela]"); if (!b) return; const l = $(b.dataset.hela), n = [...l.children].find(x => x.hidden); helaListor.add(b.dataset.hela); b.remove(); for (const x of l.children) x.hidden = false; n?.querySelector("button")?.focus({preventScroll:true}); });
korta("avvik", 6);
const ritaSlut = () => { $("slut").innerHTML = anorna.filter(p => !p.far && !p.mor).sort((a, b) => (fodd(a) ?? 2000) - (fodd(b) ?? 2000)).map(p => `<div class="fraga rad"><button class="lank" data-id="${esc(p.id)}">${esc(p.namn)}</button><p class="liten">${esc([slakt(p), p.levande ? "" : kortrad(p)].filter(Boolean).join(", "))}${D.steg[p.id] ? ". " + esc(D.steg[p.id]) : ""}</p></div>`).join(""), korta("slut", 12); };

// ---------- Avsnitt som går att fälla ihop ----------
const VIK = [...document.querySelectorAll(".vik")].map(s => s.id), vikta = {las() { try { return JSON.parse(sessionStorage.getItem("oppna") || "[]"); } catch { return []; } }, spara() { try { sessionStorage.setItem("oppna", JSON.stringify(VIK.filter(i => $(i).classList.contains("oppen")))); } catch {} }}; // minns till fliken stängs
const vik = (id, oppen) => { const s = $(id); if (s.classList.contains("oppen") === oppen) return; s.classList.toggle("oppen", oppen); s.querySelector(".vikrub").setAttribute("aria-expanded", oppen); $(id + "-in").hidden = !oppen; if (oppen && id === "siffror") window.ritaSiffror?.(); vikta.spara(); };
const oppnaMal = hash => { let id = ""; try { id = decodeURIComponent(hash.slice(1)); } catch {} if (VIK.includes(id)) vik(id, true); return id; };
document.addEventListener("click", e => {
  const r = e.target.closest(".vikrub"), u = e.target.closest(".vikupp"), a = e.target.closest('a[href^="#"]'), s = (r || u)?.closest(".vik");
  if (r) vik(s.id, !s.classList.contains("oppen")); else if (u) { vik(s.id, false); s.scrollIntoView({block:"start"}); s.querySelector(".vikrub").focus({preventScroll:true}); } else if (a) oppnaMal(a.hash); // öppnas innan webbläsaren hoppar dit
});
addEventListener("hashchange", () => oppnaMal(location.hash));
const ritaVik = () => {
  $("platser-rad").textContent = `${PLATSER.length} gårdar, byar, kyrkor och bruk där det finns något att se från släktens tid.`;
  $("siffror-rad").textContent = "Så gamla blev de, flest barn, rekordboken, vem som levde när och vem du delar födelsedag med.";
  $("kallor-rad").textContent = `Alla ${alla.length} personer i en lista att söka i, med källa till varje uppgift.`;
  $("fragor-rad").textContent = `${D.avvikelser.length} uppgifter som säger emot varandra, och ${anorna.filter(p => !p.far && !p.mor).length} linjer där spåret tar slut just nu.`;
};

// ---------- Var tilläggen sparas ----------
// Allt som rör lagringen finns i det här blocket, så att siten kan flyttas till en egen adress utan att resten ändras.
const lager = {lage:"väntar", spara:null, bort:null, tillbaka:null};
const nyaTillagg = (l, b = []) => { if (JSON.stringify([l, b]) === JSON.stringify([tillagg, borttagna])) return; tillagg = l; borttagna = b; laddaIn(); if (!P[mitt]) mitt = MITT; allt(); };
const mittNamn = () => { try { return localStorage.getItem("mittnamn") ?? JSON.parse(localStorage.getItem("bidrag") || "{}")["b-namn"] ?? ""; } catch { return document.querySelector(".mittnamn")?.value.trim() || ""; } };
const anslut = async () => {
  if (window.claude?.use) { lager.lage = "kopia"; return; } // Henris privata kopia i Claude: där sparas inget, så att släktens tillägg bara finns på ett ställe
  const forsta = await fetch("/api/tillagg");
  if ((forsta.headers.get("content-type") || "").includes("json")) { // släktens egen webbadress: servern sparar åt alla
    let senast = 0;
    const ta = async r => { if (r.status === 401) { $("synk").innerHTML = 'Du har loggats ut. <a href="/">Logga in igen</a>.'; throw {utloggad:true}; } if (!r.ok) throw r; const d = await r.json(); nyaTillagg(d.tillagg, d.borttagna); senast = Date.now(); $("synk").textContent = ""; };
    const skicka = async b => ta(await fetch("/api/tillagg", {method:"POST", keepalive:true, headers:{"Content-Type":"application/json"}, body:JSON.stringify(b)}));
    lager.spara = (id, data) => skicka({id, data}); lager.bort = id => skicka({id, bort:true, av:mittNamn()}); lager.tillbaka = id => skicka({id, tillbaka:true, av:mittNamn()}); lager.lage = "öppen"; $("ut").hidden = false;
    const hamta = async r => { try { await ta(r || await fetch("/api/tillagg")); } catch (fel) { if (!fel?.utloggad) $("synk").textContent = "Släktens tillägg går inte att hämta just nu."; } };
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - senast > 60000) hamta(); }); // hämta nytt när någon kommer tillbaka till sidan
    return hamta(forsta);
  }
  if (forsta.status !== 404) throw new Error("servern svarade " + forsta.status);
  // Ingen server alls, alltså provkörning på den egna datorn: sparas bara i den här webbläsaren
  const las = () => { try { return JSON.parse(localStorage.getItem("tillagg") || "{}"); } catch { return {}; } }, visaAlla = () => { const l = Object.entries(las()).map(([id, d]) => ({...d, id})); nyaTillagg(l.filter(d => !d.borttagen), l.filter(d => d.borttagen)); };
  const satt = async (id, d) => { localStorage.setItem("tillagg", JSON.stringify({...las(), [id]:{...las()[id], ...d}})); visaAlla(); }, nu = () => new Date().toISOString();
  lager.spara = satt; lager.bort = id => satt(id, {borttagen:nu(), borttagenAv:mittNamn()}); lager.tillbaka = id => satt(id, {borttagen:"", aterstalld:nu(), aterstalldAv:mittNamn()}); lager.lage = "prov"; visaAlla();
};
const visaLage = () => { document.body.classList.toggle("kopia", lager.lage === "kopia"); $("lage").textContent = {kopia:"Det här är Henris privata kopia, och den sparar inget. Nya uppgifter skrivs in på en-blick-tillbaka.vercel.app.", prov:"Provläge: det du lägger till sparas bara i den här webbläsaren.", "stängd":"Det går inte att nå servern just nu. Prova igen om en stund."}[lager.lage] || ""; };
let ansluten = null; // går första försöket fel görs ett nytt när någon sparar
const kopplaUpp = () => ansluten ??= new Promise(r => setTimeout(r)).then(anslut).catch(fel => { console.error(fel); lager.lage = "stängd"; ansluten = null; }).finally(visaLage);
kopplaUpp();
// Allt som ändrar något går genom en kö, så att två snabba sparningar inte krockar
let ko = Promise.resolve();
const iKo = f => { const r = ko.then(async () => { await Promise.race([kopplaUpp(), new Promise(r => setTimeout(r, 12000))]); if (!["öppen", "prov"].includes(lager.lage)) throw new Error(lager.lage); return f(); }); ko = r.catch(() => {}); return r; };
const nyttId = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nyPost = d => rensa({id:nyttId(), av:mittNamn(), skapad:new Date().toISOString(), ...d});
const sparaTillagg = t => iKo(async () => { const {id, tom, ...r} = t; await lager.spara(id, Object.fromEntries(Object.entries({...r, tom:tom.join()}).filter(([, x]) => x !== "" && x != null))); });
const felText = fel => fel?.utloggad ? 'Du har loggats ut. <a href="/">Logga in igen</a>.' : "Det gick inte att spara just nu. Prova igen om en stund.";

// ---------- Ångra och lägga tillbaka ----------
const hanger = id => tillagg.filter(t => t.id !== id && [t.till, t.andra, t.person].includes(id)).length;
// Första trycket frågar om fler ändringar påverkas, eller när någon tas bort från personrutan
const angraKnapp = async (k, id, fraga) => {
  const n = P[id] ? hanger(id) : 0, fm = k.closest("form.snabb"), ruta = $("r").contains(k), stat = k.closest("#status, #ny-status");
  if ((n || (fraga && P[id])) && !k.dataset.fraga) { k.dataset.fraga = 1; k.textContent = n ? `${n} ${n === 1 ? "ändring" : "ändringar"} till hör ihop med ${fornamn(P[id])}. Tryck igen` : "Tryck igen för att ta bort"; return; }
  k.disabled = true;
  try { await iKo(() => lager.bort(id)); if (fm) sag(fm.dataset.snabb, "Ångrat."); else if (k.closest(".par")) { parsvar = {id:iRutan, html:"Ångrat."}; fyllRuta(); } else if (stat) stat.textContent = "Ångrat."; else if (ruta && $("r-status")) $("r-status").textContent = "Borttaget. Det går att lägga tillbaka under Ändringar."; }
  catch (fel) { k.disabled = false; (stat || (ruta && $("r-status")) || $("logg-status")).innerHTML = felText(fel); }
};
const laggTillbaka = async k => { k.disabled = true; try { await iKo(() => lager.tillbaka(k.dataset.tillbaka)); $("logg-status").textContent = "Tillbakalagt."; } catch (fel) { k.disabled = false; $("logg-status").innerHTML = felText(fel); } };

// ---------- Ändringsloggen ----------
let loggAntal = 12;
const ritaLogg = () => {
  const T = [...tillagg, ...borttagna].map(rensa), galler = T.filter(t => !t.borttagen).sort((a, b) => a.skapad < b.skapad ? -1 : 1), mal = t => t.slag === "person" ? t.id : t.person, har = (t, f) => !!t[f] || t.tom.includes(f);
  const namnet = id => P[id]?.namn || T.find(t => t.id === id)?.namn || "någon som inte finns i trädet nu", ORDF = {namn:"heter", tilltal:"kallas", fodd:"född", ort:"född i", bor:"bor i", dod:"död"};
  const grund = (id, f) => { const p = GRUND.personer.find(q => q.id === id), r = p?.uppgifter.find(u => u.typ === "född"); return !p || f === "bor" || f === "dod" ? "" : f === "namn" ? p.namn : f === "tilltal" ? p.tilltal || "" : f === "fodd" ? datumtext(r) : r && !r.hem ? r.ort || "" : ""; };
  const visat = (t, f) => DAGF[f] ? fullt(t, f) : t[f] || "";
  const fore = (t, f) => { if (t.slag === "person" || !P[t.person]?.nutid) return ""; const q = galler.findLast(x => x.id !== t.id && mal(x) === t.person && x.skapad < t.skapad && har(x, f)); return q ? visat(q, f) : grund(t.person, f); };
  const nar = t => [t.skapad, t.borttagen, t.aterstalld].sort().at(-1), stund = d => `${datum(d)} ${tid(d).toLocaleTimeString("sv-SE", {hour:"2-digit", minute:"2-digit"})}`;
  T.sort((a, b) => nar(a) < nar(b) ? 1 : -1);
  $("logg").innerHTML = T.slice(0, loggAntal).map(t => {
    const id = mal(t), relation = t.slag === "relation", falt = relation ? [] : Object.keys(ORDF).filter(f => har(t, f) && !(f === "namn" && t.slag === "person"));
    const delar = falt.map(f => { const a = String(fore(t, f)), b = String(visat(t, f)); return a && a === b && (f === "ort" ? t.lat : f === "bor" ? t.borlat : null) != null ? `${esc(b)} utmärkt på kartan` : `${ORDF[f]} ${a && a !== b ? `<s>${esc(a)}</s> → ` : ""}${b ? `<b>${esc(b)}</b>` : "tomt"}`; });
    if (relation) delar.push(`<b>${esc(PARORD[t.rel] || "")}</b>`);
    if (t.text) delar.push(`berättelse: ${esc(t.text.length > 140 ? t.text.slice(0, 140) + " …" : t.text)}`);
    const senare = !t.borttagen && t.slag !== "person" && falt.length && !t.text && falt.every(f => galler.some(x => x.id !== t.id && mal(x) === id && x.skapad > t.skapad && har(x, f))) || relation && galler.some(x => x.slag === "relation" && x.skapad > t.skapad && [x.person, x.till].sort().join() === [t.person, t.till].sort().join());
    return `<li class="${t.borttagen ? "angrad" : ""}"><div><p>${P[id] ? `<button class="lank" data-id="${esc(id)}">${esc(namnet(id))}</button>` : `<b>${esc(namnet(id))}</b>`}${relation ? ` och ${esc(namnet(t.till))}` : ""}${t.slag === "person" ? "" : ":"} ${t.slag === "person" ? `lades till som ${(REL[t.rel] || "släkt till").replace(" (inte gifta)", "")} ${esc(namnet(t.till))}${delar.length ? ", " : ""}` : ""}${delar.join(", ")}</p>
      <p class="liten">${esc(t.av || "Släkting")}, ${stund(t.skapad)}${t.borttagen ? `. Ångrat av ${esc(t.borttagenAv || "Släkting")}, ${stund(t.borttagen)}` : t.aterstalld ? `. Tillbakalagt av ${esc(t.aterstalldAv || "Släkting")}, ${stund(t.aterstalld)}` : ""}${senare ? ". Ändrat igen senare" : ""}</p></div>
      <button class="knapp" data-${t.borttagen ? "tillbaka" : "angra"}="${esc(t.id)}">${t.borttagen ? "Lägg tillbaka" : "Ångra"}</button></li>`; }).join("") || "<li><p>Inga ändringar än. Så fort någon fyller i något syns det här.</p></li>";
  $("logg-fler").hidden = T.length <= loggAntal;
};
$("logg-fler").onclick = () => { loggAntal += 30; ritaLogg(); };

// ---------- Formuläret ----------
const v = f => $(f).value.trim();
let gaz = null, plats = null, ortText = "", bekraftat = "";
const ortlista = () => gaz ??= new Map((window.ORTLISTA || "").split("|").filter(Boolean).map(r => { const [n, a, b] = r.split(";"); return [n.toLowerCase(), {namn:n, lat:+a, lon:+b}]; }));
const hittaOrt = t => { const s = t.toLowerCase(); if (!s) return null;
  const egen = Object.keys(ORT).filter(o => o.toLowerCase() === s || o.toLowerCase().split(",")[0] === s); if (egen.length === 1) return {namn:egen[0], lat:ORT[egen[0]].lat, lon:ORT[egen[0]].lon};
  return ortlista().get(s) || null; };
const fyllVal = () => {
  const val = [...alla].sort((a, b) => a.namn.localeCompare(b.namn, "sv")).map(p => `<option value="${esc(p.id)}">${esc(p.namn)}${fodd(p) ? " f. " + fodd(p) : ""}${p.levande ? " (" + esc(slakt(p)) + ")" : ""}</option>`).join("");
  for (const [id, forsta] of [["b-person", "En ny person"], ["b-till", "Välj person"]]) { const nu = $(id).value; $(id).innerHTML = `<option value="">${forsta}</option>` + val; if (P[nu]) $(id).value = nu; }
};
const visaFalt = () => {
  const ny = !v("b-person"), till = P[v("b-till")], barn = ny && v("b-rel") === "barn" && till, nu = $("b-andra").value;
  document.querySelectorAll("#form .ny").forEach(e => e.hidden = !ny); $("b-andra-l").hidden = !barn; $("b-ny").required = $("b-till").required = ny;
  if (barn) { const m = partners(till.id); $("b-andra").innerHTML = m.map(x => `<option value="${esc(x)}">${esc(P[x].namn)}</option>`).join("") + '<option value="">Någon annan, eller vet inte</option>'; if (m.includes(nu)) $("b-andra").value = nu; }
  $("b-spara").textContent = ny ? "Lägg till i trädet" : "Spara uppgifterna";
};
$("b-person").onchange = $("b-rel").onchange = $("b-till").onchange = visaFalt;
// Orten: förslag medan man skriver, och en karta att peka på om orten är okänd
document.addEventListener("input", e => { if (e.target.getAttribute?.("list") !== "b-orter") return; const s = e.target.value.trim().toLowerCase();
  const l = s.length < 2 ? [] : [...new Set([...Object.keys(ORT).filter(o => o.toLowerCase().startsWith(s)), ...[...ortlista().values()].filter(o => o.namn.toLowerCase().startsWith(s)).map(o => o.namn)])].slice(0, 12); $("b-orter").innerHTML = l.map(o => `<option value="${esc(o)}">`).join(""); });
$("b-ort").addEventListener("input", () => { plats = null; const s = v("b-ort"); if (!s || hittaOrt(s)) $("pekdel").hidden = true; });
$("b-ort").addEventListener("change", () => { const t = v("b-ort"); if (t && !hittaOrt(t)) visaPek(t); });
let pek = null, pekVald = null;
const visaPek = (t, vald) => { ortText = t; if (vald) plats = null; else $("pekhem").append($("pekdel")); pekVald = vald || (l => { plats = l; pekText(); }); $("pekdel").hidden = false; pekText(); pek ??= import("./kartan.js").then(k => k.pekkarta({el:$("pekkarta"), natet:NATET, start:OMR["Hela Sverige"], vald:l => pekVald(l)})).catch(fel => { console.error(fel); $("pekkarta").hidden = true; }); if (!plats) pek.then(k => k?.rensa()); };
const pekText = () => $("pektext").textContent = plats ? `${ortText} är utmärkt på kartan.` : `Jag hittar inte ${ortText} säkert. Zooma in och klicka på kartan där orten ligger, ${$("pekhem").contains($("pekdel")) ? "eller spara utan läge" : "så sparas läget"}.`;

const falt = ["b-person", "b-ny", "b-tilltal", "b-kon", "b-rel", "b-till", "b-fodd", "b-ort", "b-dod", "b-text", "b-kalla"];
const minns = () => { try { localStorage.setItem("bidrag", JSON.stringify(Object.fromEntries(falt.map(f => [f, $(f).value])))); } catch {} };
const REL = {barn:"barn till", foralder:"förälder till", gift:"gift med", partner:"partner till (inte gifta)", syskon:"syskon till"};
// Sådant som ser ut som skrivfel. Trycker man en gång till sparas det ändå.
const undra = t => {
  const q = P[t.till], f = t.fodd, namn = t.namn || P[t.person]?.namn;
  if (t.dod && framtid({ar:t.dod, fdag:t.ddag})) return "Dödsdatumet ligger i framtiden.";
  if (f && t.dod && t.dod < f) return "Dödsåret är före födelseåret.";
  if (f && framtid({ar:f, fdag:t.fdag})) return "Födelsedagen ligger i framtiden.";
  if (t.slag !== "person") return "";
  if (alla.some(p => p.namn.toLowerCase() === t.namn.toLowerCase() && (!f || !fodd(p) || fodd(p) === f))) return `Det finns redan en ${t.namn} i trädet.`;
  if (f && fodd(q)) { const d = t.rel === "barn" ? f - fodd(q) : t.rel === "foralder" ? fodd(q) - f : 30; if (d < 14 || d > 75) return `${t.rel === "barn" ? fornamn(q) : namn} skulle ha varit ${d} år när ${t.rel === "barn" ? namn : fornamn(q)} föddes.`; }
  return "";
};
const stopp = (t, ar = {fodd:v("b-fodd"), dod:v("b-dod")}) => { const q = P[t.till]; if (ar.fodd && !t.fodd || ar.dod && !t.dod) return DATUMHJALP;
  if (t.slag === "person") { if (!t.namn) return "Skriv ett namn."; if (!q) return "Välj vem i trädet personen hör ihop med.";
    if (t.rel === "syskon" && !q.far && !q.mor) return `${q.namn} har inga föräldrar i trädet än. Lägg till en förälder först, sedan syskonet.`;
    if (t.rel === "foralder" && ((t.kon === "M" && q.far) || (t.kon === "K" && q.mor) || (q.far && q.mor))) return `${q.namn} har redan ${t.kon === "M" ? "en far" : t.kon === "K" ? "en mor" : "två föräldrar"} i trädet.`; }
  else if (!t.tilltal && !t.fodd && !t.ort && !t.dod && !t.text) return "Fyll i minst en uppgift.";
  return ""; };
const skickatext = t => [`BIDRAG TILL SLÄKTSIDAN`, `Från: ${t.av || "(inget namn)"}`, t.slag === "person" ? `Ny person: ${t.namn}, ${REL[t.rel]} ${P[t.till].namn} [${t.till}]` : `Gäller: ${P[t.person].namn} [${t.person}]`, t.tilltal && `Tilltalsnamn: ${t.tilltal}`, t.fodd && `Född: ${fullt(t)}`, t.ort && `Födelseort: ${t.ort}`, t.dod && `Död: ${fullt(t, "dod")}`, t.text && `Mer: ${t.text}`, t.kalla && `Källa: ${t.kalla}`].filter(Boolean).join("\n");
$("form").addEventListener("input", () => { minns(); bekraftat = ""; });
$("form").addEventListener("submit", async e => {
  e.preventDefault(); $("utkast").hidden = true; const ny = !v("b-person"), o = hittaOrt(v("b-ort")), q = P[v("b-person")], f = tolkaDatum(v("b-fodd"), q && fodd(q)), d = tolkaDatum(v("b-dod"), q && dod(q));
  const t = nyPost({slag:ny ? "person" : "uppgift", person:v("b-person"), namn:ny ? v("b-ny") : "", tilltal:v("b-tilltal"), kon:ny ? v("b-kon") : "", rel:ny ? v("b-rel") : "", till:ny ? v("b-till") : "", andra:ny && v("b-rel") === "barn" ? v("b-andra") : "", fodd:f?.ar, fdag:f?.fdag, dod:d?.ar, ddag:d?.fdag, ort:o ? o.namn : v("b-ort"), lat:o?.lat ?? plats?.lat, lon:o?.lon ?? plats?.lon, text:v("b-text"), kalla:v("b-kalla")}), id = t.id;
  const s = stopp(t); if (s) { $("status").textContent = s; return; }
  const fr = undra(t) || (t.ort && t.lat == null ? `${t.ort} finns inte med läge i ortlistan. Peka ut den på kartan ovanför, eller spara utan läge.` : ""); if (t.ort && t.lat == null) visaPek(t.ort); if (fr && bekraftat !== fr) { bekraftat = fr; $("status").textContent = fr + (undra(t) ? " Stämmer det?" : "") + " Tryck en gång till så sparas det ändå."; return; }
  $("b-spara").disabled = true; $("status").textContent = "Sparar.";
  try {
    await sparaTillagg(t);
    const vis = ny ? id : t.person, namn = ny ? t.namn : P[vis].namn;
    ["b-ny", "b-tilltal", "b-fodd", "b-ort", "b-dod", "b-text"].forEach(f => $(f).value = ""); plats = null; $("pekdel").hidden = true; bekraftat = ""; minns(); visaFalt();
    $("status").innerHTML = `Sparat. ${esc(namn)} ${ny ? "finns nu i trädet" : "är uppdaterad"}${t.ort && ORT[t.ort] ? " och på kartan" : ""}. <button type="button" class="tyst" data-visa="${esc(vis)}">Visa i trädet</button> <button type="button" class="tyst" data-angra="${esc(id)}">Ångra</button>`;
  } catch (fel) { // texten blir kvar i formuläret, och går att skicka på annat sätt
    $("status").innerHTML = felText(fel); if (fel?.utloggad) return; $("utkast").textContent = skickatext(t); $("utkast").hidden = false;
  } finally { $("b-spara").disabled = false; }
});

// ---------- Snabb ifyllning av levande: år, födelseort och bostadsort på en rad ----------
const varde = (p, f) => f === "dod" ? datumtext(upp(p, "död"), true) : f === "namn" ? p.namn : f === "tilltal" ? p.tilltal || "" : f === "fodd" ? datumtext(upp(p, "född"), true) : f === "ort" ? saker(p) : bor(p);
const klar = p => fodd(p) && saker(p) && bor(p);
const orts = (n, t) => `<label class="of">${t}<input name="${n}" list="b-orter" autocomplete="off" maxlength="80" placeholder="ort"><span class="forslag" data-f="${n}"></span></label>`;
// Född: ett fält för både årtal och datum. När bara året står där syns en liten knapp som tar fram dag och månad.
const datumfalt = (namn, rubrik) => `<label class="ar-f">${rubrik}<input name="${namn}" inputmode="numeric" autocomplete="off" maxlength="24" placeholder="år/datum"><span class="forslag" data-dagplats></span></label>`, foddfalt = datumfalt("fodd", "Född"), dodfalt = datumfalt("dod", "Död");
const visaDag = fm => { for (const e of fm.querySelectorAll("[data-dagplats]")) { const i = e.parentNode.querySelector("input"), h = /^\d{4}$/.test(i.value.trim()) ? '<button type="button" data-dagval="1" aria-label="Lägg till dag och månad">+ dag</button>' : ""; if (e.innerHTML !== h) e.innerHTML = h; } };
const oppnaDag = k => { const fm = k.closest("form"), falt = k.closest(".ar-f"), i = falt.querySelector("input"), d = fm.querySelector(".dagval"); d?.remove(); if (d?.dataset.falt === i.name) return;
  falt.insertAdjacentHTML("afterend", `<div class="dagval" data-falt="${i.name}" data-ar="${esc(i.value.trim())}"><select aria-label="Dag"><option value="">dag</option>${Array.from({length:31}, (_, n) => `<option>${n + 1}</option>`).join("")}</select><select aria-label="Månad"><option value="">månad</option>${MANAD.map(m => `<option>${m}</option>`).join("")}</select></div>`);
  fm.querySelector(".dagval select").focus(); };
document.addEventListener("change", e => { const dv = e.target.closest?.(".dagval"); if (!dv) return; const [d, m] = [...dv.children].map(s => s.value), i = dv.closest("form").elements[dv.dataset.falt]; if (d && m) { i.value = `${d} ${m.slice(0, 3)} ${dv.dataset.ar}`; i.dispatchEvent(new Event("input", {bubbles:true})); } });
// Dödsdatum tas fram med en knapp på kortet, så att rutan inte står där för alla som lever
const oppnaDod = () => { const fm = $("r").querySelector("form.snabb"); if (!fm.elements.dod) { fm.querySelector(".slot").insertAdjacentHTML("beforebegin", dodfalt); uppdateraRad(fm); } fm.elements.dod.focus(); };
const snabbrad = (p, ruta) => `<form class="snabb snabbdel${ruta ? " iruta" : ""}" data-snabb="${esc(p.id)}" data-lever="${p.levande}" novalidate aria-label="${esc(p.namn)}">
  ${ruta ? '<label class="nm">Namn<input name="namn" autocomplete="off" maxlength="120"></label><label class="nm">Tilltalsnamn, om det inte är det första<input name="tilltal" autocomplete="off" maxlength="40"></label>' : `<div class="vem"><button type="button" data-id="${esc(p.id)}">${esc(p.namn)}</button><span>${esc(slakt(p))}</span></div>`}
  ${foddfalt}${orts("ort", "Födelseort")}${p.levande ? orts("bor", "Bor nu") : dodfalt}
  <div class="slot">${ruta ? "" : `<span class="nya">${nyknappar(p, ["barn", "partner"])}</span>`}<span class="kortb" role="status"></span><button class="spar">Spara</button></div>
  <p class="langb" role="status" hidden></p>${ruta && !mittNamn() ? '<label class="nm">Vad heter du? Så ser släkten vem som fyllde i.<input class="mittnamn" autocomplete="name" maxlength="80"></label>' : ""}</form>`;
const andrad = i => i.value.trim() !== (i.dataset.fran ?? ""), falten = fm => [...fm.querySelectorAll("input[name]")];
// Under orten: ett förslag ur boken när rutan är tom, eller en knapp för att peka ut en ort som kartan inte känner till
const visaForslag = fm => { const p = P[fm.dataset.snabb]; fm.classList.toggle("smutsig", falten(fm).some(andrad)); visaDag(fm);
  for (const e of fm.querySelectorAll(".forslag[data-f]")) { const f = e.dataset.f, i = fm.elements[f], w = i.value.trim(), o = w ? "" : f === "ort" ? p.uppgifter.find(u => u.hem)?.ort : p.uppgifter.filter(u => u.typ === "bodde" && u.ort).sort((a, b) => (b.ar || 0) - (a.ar || 0))[0]?.ort;
    const h = o ? `<button type="button" data-fyll="${f}" data-varde="${esc(o)}" aria-label="${f === "ort" ? "Född i" : "Bor i"} ${esc(o)}, tryck för att fylla i">${esc(o.split(",")[0])}?</button>` : w && !andrad(i) && !+fm.dataset.vantar && !ORT[w] ? `<button type="button" data-peka="${f}" data-vem="${esc(p.id)}">Peka ut på kartan</button>` : ""; if (e.innerHTML !== h) e.innerHTML = h; } };
// Uppdaterar en rad utan att röra det någon håller på att skriva
const uppdateraRad = fm => { const p = P[fm.dataset.snabb]; if (!p) return; if (!+fm.dataset.vantar) for (const i of falten(fm)) if (i.dataset.fran === undefined || !andrad(i)) { const w = varde(p, i.name); if (i.value !== w) i.value = w; i.dataset.fran = w; } visaForslag(fm); };
const besked = {};
const sag = (id, kort, lang = "") => { clearTimeout(besked[id]?.ur); besked[id] = {kort, lang, ur:lang ? 0 : setTimeout(() => { delete besked[id]; visaBesked(id); }, 20000)}; visaBesked(id); };
const visaBesked = id => { for (const fm of document.querySelectorAll(`form.snabb[data-snabb="${CSS.escape(id)}"]`)) { const {kort = "", lang = ""} = besked[id] || {}; fm.querySelector(".kortb").innerHTML = kort; const l = fm.querySelector(".langb"); l.innerHTML = lang; l.hidden = !lang; fm.classList.toggle("har-besked", !!kort); } };
const undraAr = (p, ar) => { for (const [a, b, d] of [...[p.far, p.mor].filter(x => P[x] && fodd(P[x])).map(x => [P[x], p, ar - fodd(P[x])]), ...barnTill(p.id).filter(fodd).map(x => [p, x, fodd(x) - ar])]) if (d < 14 || d > 75) return `${esc(fornamn(a))} skulle ha varit ${d} år när ${esc(fornamn(b))} föddes. Stämmer det?`; return ""; };
const medLage = (f, text) => { const o = text && hittaOrt(text), [la, lo] = f === "ort" ? ["lat", "lon"] : ["borlat", "borlon"]; return {[f]:o ? o.namn : text, [la]:o?.lat, [lo]:o?.lon}; };
const pekfraga = (t, id) => ["ort", "bor"].filter(f => t[f] && (f === "ort" ? t.lat : t.borlat) == null).map(f => `Jag hittar inte ${esc(t[f])} på kartan. <button type="button" data-peka="${f}" data-vem="${esc(id)}">Peka ut</button>`).join(" ");
const sparaRad = async (fm, anda) => {
  const id = fm.dataset.snabb, p = P[id], l = falten(fm).filter(andrad); if (!p || !l.length || lager.lage === "kopia") return;
  const b = Object.fromEntries(l.map(i => [i.name, i.value.trim()]));
  if (b.namn === "") return sag(id, "", "Namnet kan inte vara tomt.");
  const f = b.fodd ? tolkaDatum(b.fodd, fodd(p)) : null;
  if (b.fodd && !(f?.ar >= 1900)) return sag(id, "", DATUMHJALP);
  if (f && framtid(f)) return sag(id, "", "Födelsedagen ligger i framtiden.");
  const d = b.dod ? tolkaDatum(b.dod, dod(p)) : null, fods = f?.ar ?? fodd(p);
  if (b.dod && !(d?.ar >= 1900)) return sag(id, "", DATUMHJALP);
  if (d && framtid(d)) return sag(id, "", "Dödsdatumet ligger i framtiden.");
  if (d && fods && d.ar < fods) return sag(id, "", "Dödsåret är före födelseåret.");
  const fr = f && f.ar !== fodd(p) && !anda && undraAr(p, f.ar); if (fr) return sag(id, "", `${fr} <button type="button" data-anda="1">Spara ändå</button>`);
  const t = nyPost({slag:"uppgift", person:id, namn:b.namn, tilltal:b.tilltal, fodd:f?.ar, fdag:f?.fdag, dod:d?.ar, ddag:d?.fdag, ...medLage("ort", b.ort), ...medLage("bor", b.bor), tom:["tilltal", "fodd", "ort", "bor", "dod"].filter(f => b[f] === "").join()});
  const fran = l.map(i => i.dataset.fran); l.forEach(i => i.dataset.fran = i.value.trim()); fm.dataset.vantar = +(fm.dataset.vantar || 0) + 1; visaForslag(fm); sag(id, "Sparar …");
  try { await sparaTillagg(t); fm.dataset.vantar--; if (t.fdag || t.ddag) fm.querySelector(".dagval")?.remove(); uppdateraRad(fm); sag(id, `Sparat. <button type="button" data-angra="${t.id}">Ångra</button>`); }
  catch (fel) { console.error(fel); fm.dataset.vantar--; l.forEach((i, n) => i.dataset.fran = fran[n]); visaForslag(fm); sag(id, "", felText(fel)); }
};
const sparaAlla = el => el.querySelectorAll("form.snabb.smutsig").forEach(fm => sparaRad(fm));
document.addEventListener("focusout", e => { const fm = e.target.closest?.("form.snabb"); if (fm && document.activeElement !== e.target && !fm.contains(e.relatedTarget)) sparaRad(fm); }); // byter man bara fönster står fältet kvar
document.addEventListener("input", e => { const fm = e.target.closest("form.snabb"); if (fm && e.target.name) { visaForslag(fm); if (besked[fm.dataset.snabb]) { clearTimeout(besked[fm.dataset.snabb].ur); delete besked[fm.dataset.snabb]; visaBesked(fm.dataset.snabb); } }
  if (e.target.classList.contains("mittnamn")) { try { localStorage.setItem("mittnamn", e.target.value.trim()); } catch {} document.querySelectorAll(".mittnamn").forEach(i => { if (i !== e.target) i.value = e.target.value; }); } });
document.addEventListener("submit", e => { if (e.target.matches("form.snabb")) { e.preventDefault(); sparaRad(e.target); } });
addEventListener("pagehide", () => sparaAlla(document));
// Okänd ort: ett klick på kartan sparar läget
const peka = (fm, f, id) => { const namn = varde(P[id], f), igen = fm.contains($("pekdel")) && ortText === namn; lagUndan(fm); if (igen) return; fm.append($("pekdel")); visaPek(namn, async l => {
  const sagt = t => fm === nyform ? $("ny-status").textContent = t : sag(id, esc(t)); sagt("Sparar …");
  try { await sparaTillagg(nyPost({slag:"uppgift", person:id, [f]:namn, ...(f === "ort" ? l : {borlat:l.lat, borlon:l.lon})})); lagUndan(fm); sagt(`${namn} är utmärkt.`); } catch (fel) { sag(id, "", felText(fel)); } }); $("pekdel").scrollIntoView({behavior:"smooth", block:"nearest"}); };
// Kartan att peka på och formuläret för en ny person finns i ett exemplar var. De flyttas undan innan stället de står på ritas om.
const lagUndan = el => { if (el.contains($("pekdel")) && !$("pekhem").contains($("pekdel"))) { $("pekdel").hidden = true; $("pekhem").append($("pekdel")); } if (el !== nyform && el.contains(nyform)) nyform.remove(); };

// ---------- Ny person, direkt vid den hon eller han hör ihop med ----------
const nyform = Object.assign(document.createElement("form"), {className:"nyform snabbdel", noValidate:true});
const oppnaNy = k => {
  const {ny:rel, till:id} = k.dataset, p = P[id], hos = $("r").contains(k) ? $("r") : $("snabblista"), plats = hos.querySelector(`[data-plats="${CSS.escape(id)}"]`), samma = plats.contains(nyform) && nyform.dataset.rel === rel;
  lagUndan(nyform); nyform.remove(); if (samma) return;
  const pa = rel === "barn" ? partners(id) : []; Object.assign(nyform.dataset, {rel, till:id, fragat:""});
  nyform.innerHTML = `<h3>${NYORD[rel]} ${esc(fornamn(p))}</h3><label class="nm">Namn<input name="namn" autocomplete="off" maxlength="120"></label>
    <label>Kön<select name="kon"><option value="">Vill inte ange</option><option value="K">Kvinna</option><option value="M">Man</option></select></label>
    ${pa.length ? `<label>Andra föräldern<select name="andra">${pa.map(x => `<option value="${esc(x)}">${esc(P[x].namn)}</option>`).join("")}<option value="">Någon annan, eller vet inte</option></select></label>` : ""}
    ${rel === "partner" ? '<label>Är de gifta?<select name="gift"><option value="">Nej, eller vet inte</option><option value="1">Ja</option></select></label>' : ""}
    ${foddfalt}${orts("ort", "Födelseort")}${orts("bor", "Bor nu")}
    ${rel === "foralder" || !p.levande ? dodfalt : ""}
    <div class="slot"><button class="spar">Lägg till</button><button type="button" class="stang-ny">Stäng</button></div><p id="ny-status" class="langb" role="status"></p>`;
  plats.append(nyform); nyform.elements.namn.focus();
};
nyform.addEventListener("input", () => { nyform.dataset.fragat = ""; visaDag(nyform); });
nyform.addEventListener("click", e => { if (e.target.closest(".stang-ny")) { lagUndan(nyform); nyform.remove(); } });
nyform.addEventListener("submit", async e => {
  e.preventDefault(); const w = n => nyform.elements[n]?.value.trim() || "", {rel, till} = nyform.dataset, s = x => $("ny-status").innerHTML = x, ar = {fodd:w("fodd"), dod:w("dod")}, f = tolkaDatum(ar.fodd), d = tolkaDatum(ar.dod);
  const t = nyPost({slag:"person", namn:w("namn"), kon:w("kon"), rel:rel === "partner" && w("gift") ? "gift" : rel, till, andra:w("andra"), fodd:f?.ar, fdag:f?.fdag, dod:d?.ar, ddag:d?.fdag, ...medLage("ort", w("ort")), ...medLage("bor", w("bor"))});
  const fel = stopp(t, ar); if (fel) return s(esc(fel)); const fr = undra(t); if (fr && nyform.dataset.fragat !== fr) { nyform.dataset.fragat = fr; return s(`${esc(fr)} Stämmer det? Tryck på Lägg till en gång till.`); }
  const k = nyform.querySelector(".spar"); k.disabled = true; s("Sparar …");
  try { await sparaTillagg(t); for (const i of nyform.querySelectorAll("input")) i.value = ""; nyform.querySelector(".dagval")?.remove(); visaDag(nyform); nyform.elements.kon.value = ""; nyform.dataset.fragat = "";
    s(`${esc(t.namn)} finns nu i trädet. <button type="button" data-visa="${t.id}">Visa i trädet</button> <button type="button" data-angra="${t.id}">Ångra</button> ${pekfraga(t, t.id)} ${rel === "barn" || rel === "syskon" ? "Fyll i nästa, eller stäng." : ""}`); if (matchMedia("(pointer:fine)").matches) nyform.elements.namn.focus(); }
  catch (f) { console.error(f); s(felText(f)); } finally { k.disabled = false; }
});

// ---------- Listan över familjerna ----------
const familjer = () => {
  const tagna = new Set(), g = [], lev = l => [...l].filter(id => P[id].levande && S[id]);
  const upp2 = (id, l) => { for (const f of [P[id].far, P[id].mor]) if (P[f] && !l.has(f)) { l.add(f); upp2(f, l); } };
  const folj = (id, l) => { if (l.has(id)) return; l.add(id); for (const m of partners(id)) { l.add(m); upp2(m, l); } for (const b of barnTill(id)) folj(b.id, l); };
  const ta = (id, namn, l) => { const f = lev(l).filter(x => !tagna.has(x)); f.forEach(x => tagna.add(x)); if (f.length) g.push({id, namn, folk:f}); };
  ta("mitten", `${fornamn(P[MITT])} och ${fornamn(P[MAKE])}`, [MITT, MAKE]);
  for (const b of barnTill(MITT)) { const l = new Set(), n = fornamn(b); folj(b.id, l); ta(b.id, `${genitiv(n)} familj`, l); }
  for (const m of [MITT, MAKE]) { const l = new Set(), n = fornamn(P[m]); for (const b of D.personer) if (b.id !== m && ["far", "mor"].some(r => P[m][r] && b[r] === P[m][r])) folj(b.id, l); ta("syskon-" + m, `${genitiv(n)} syskon`, l); }
  ta("andra", "Övriga släkten", alla.map(p => p.id)); return g;
};
let radNyckel = ""; const oppnaFam = new Set((() => { try { return JSON.parse(localStorage.getItem("familjer") || "[]"); } catch { return []; } })());
const ritaSnabb = () => {
  const g = familjer(), el = $("snabblista"), nyckel = JSON.stringify(g.map(x => [x.namn, x.folk.map(i => [i, P[i].namn, slakt(P[i])])]));
  if (nyckel !== radNyckel) { // någon har kommit till: rita om listan, men behåll det som är halvskrivet
    radNyckel = nyckel; const a = document.activeElement, i = el.contains(a), hos = el.contains(nyform) && nyform.dataset.till, rad = i && a.closest("form.snabb")?.dataset.snabb;
    const halvt = [...el.querySelectorAll("form.snabb")].flatMap(fm => falten(fm).filter(andrad).map(f => [fm.dataset.snabb, f.name, f.value])), radf = id => el.querySelector(`form[data-snabb="${CSS.escape(id)}"]`);
    lagUndan(el);
    el.innerHTML = g.map(x => `<details data-fam="${esc(x.id)}" ${oppnaFam.has(x.id) ? "open" : ""}><summary><b>${esc(x.namn)}</b><span data-antal="${esc(x.id)}"></span></summary>${x.folk.map(id => snabbrad(P[id]) + `<div data-plats="${esc(id)}"></div>`).join("")}</details>`).join("");
    el.querySelectorAll("form.snabb").forEach(uppdateraRad); Object.keys(besked).forEach(visaBesked);
    for (const [id, n, w] of halvt) { const fm = radf(id); if (fm) { fm.elements[n].value = w; visaForslag(fm); } }
    if (hos) el.querySelector(`[data-plats="${CSS.escape(hos)}"]`)?.append(nyform);
    if (i) (a.isConnected ? a : rad && a.name && radf(rad)?.elements[a.name])?.focus?.({preventScroll:true});
  } else el.querySelectorAll("form.snabb").forEach(uppdateraRad);
  for (const x of g) el.querySelector(`[data-antal="${CSS.escape(x.id)}"]`).textContent = `${x.folk.filter(i => klar(P[i])).length} av ${x.folk.length} klara`;
  const l = g.flatMap(x => x.folk); $("klart").textContent = `${l.filter(i => klar(P[i])).length} av ${l.length} har födelseår, födelseort och bostadsort. Vilken familj hör du till?`;
};
$("snabblista").addEventListener("toggle", e => { const f = e.target.dataset?.fam; if (!f) return; e.target.open ? oppnaFam.add(f) : oppnaFam.delete(f); try { localStorage.setItem("familjer", JSON.stringify([...oppnaFam])); } catch {} }, true);
document.querySelectorAll(".mittnamn").forEach(i => i.value = mittNamn());

$("datum").textContent = "Uppdaterad " + new Date(D.uppdaterad + "T12:00").toLocaleDateString("sv-SE", {day:"numeric", month:"long", year:"numeric"}) + ".";

// ---------- Namnen i sidans löptext ----------
// index.html har neutrala ord, och här byts de mot namnen på paret i mitten när de finns
if (PRIVATA_NAMN) for (const [k, n] of [["mitt", fornamn(P[MITT])], ["mitthel", P[MITT].namn.split(",")[0]], ["make", fornamn(P[MAKE])], ["bok", GRUND.boktitel]]) document.querySelectorAll(`[data-namn=${k}]`).forEach(e => e.textContent = n);

// ---------- Rita allt ----------
const allt = () => { ritaFilter(); ritaTal(); ritaBage(); ritaTrad(); ritaKarta(); ritaPlatser(); ritaMarken(); window.ritaSiffror?.(); ritaVik(); ritaLista(); ritaSlut(); fyllVal(); visaFalt(); ritaSnabb(); ritaLogg(); if (iRutan) fyllRuta(); };
allt();
try { const s = JSON.parse(localStorage.getItem("bidrag") || "{}"); falt.forEach(f => { if (s[f] != null && s[f] !== "") $(f).value = s[f]; }); if ($("b-person").selectedIndex < 0) $("b-person").value = ""; if ($("b-till").selectedIndex < 0) $("b-till").value = ""; visaFalt(); } catch {}
centrera();
const ro = new ResizeObserver(() => { ritaBage(); if (iStor("tradram")) nyttMatt(); }); ro.observe($("start")); ro.observe($("storbox"));

// ---------- Menyn: visar var på sidan man är ----------
const menylankar = [...document.querySelectorAll('#meny a[href^="#"]')], rad = $("rad");
let hoppat = null, stod = null, stodUr = 0; // det man klickade på i menyn gäller tills man rullar vidare själv
const varArJag = () => {
  const bar = rad.offsetHeight, max = document.documentElement.scrollHeight - innerHeight, slut = Math.max(0, Math.min(1, 1 - (max - scrollY) / innerHeight)); // läsraden sjunker mot slutet av sidan, så att även de sista korta avsnitten blir valda
  const linje = bar + 60 + (innerHeight - bar - 60) * slut * slut; let nu = menylankar[0];
  for (const a of menylankar) { const s = $(a.hash.slice(1)); if (s && !s.hidden && s.getBoundingClientRect().top <= linje) nu = a; }
  if (hoppat) nu = hoppat;
  if (nu.hasAttribute("aria-current")) return;
  document.querySelectorAll("#rad a[aria-current]").forEach(a => a.removeAttribute("aria-current"));
  document.querySelectorAll(`#rad a[href="${nu.hash}"]`).forEach(a => a.setAttribute("aria-current", "true"));
  $("harar").textContent = nu.textContent; $("menyknapp").setAttribute("aria-label", `Meny. Du är vid ${nu.textContent}`); rad.classList.toggle("inne", nu.hash !== "#start");
};
let malat = 0; const spana = () => { malat ||= requestAnimationFrame(() => { malat = 0; varArJag(); }); };
addEventListener("scroll", () => { if (hoppat && stod !== null && Math.abs(scrollY - stod) > 30) hoppat = stod = null; if (hoppat) { clearTimeout(stodUr); stodUr = setTimeout(() => stod = scrollY, 160); } spana(); }, {passive:true});
new ResizeObserver(spana).observe(document.body);
const meny = oppen => { rad.classList.toggle("meny", oppen); $("menyknapp").setAttribute("aria-expanded", oppen); };
$("menyknapp").onclick = () => meny(!rad.classList.contains("meny"));
document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (a) { hoppat = menylankar.find(m => m.hash === a.hash) || null; stod = null; clearTimeout(stodUr); stodUr = setTimeout(() => stod = scrollY, 400); spana(); } if (!e.target.closest("#menyknapp")) meny(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && rad.classList.contains("meny")) { meny(false); $("menyknapp").focus(); } });
vikta.las().filter(i => VIK.includes(i)).forEach(i => vik(i, true));
if (location.hash) { const id = oppnaMal(location.hash); if (VIK.includes(id)) $(id).scrollIntoView(); }
varArJag();

// Det som siffror.js behöver härifrån. nu() ger trädet som det ser ut just nu, med släktens tillägg.
window.SLAKTVERK = {$, esc, MANAD, dag, GRUND, MITT, MAKE, PLATSER, upp, fodd, dod, fodort, fodplats, kart, nar, levnad, sista, folkVid, antalLed, platslank, barnTill, fornamn, enligt, visa, nu:() => ({P, ORT, ANOR, alla})};
}
