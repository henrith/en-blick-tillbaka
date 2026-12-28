"use strict";
{
// ---------- Hjälpfunktioner ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const GRUND = window.SLAKT;
let D, P, ORT, S, GEN, ANOR, alla, anorna, tillagg = []; // räknas fram av laddaIn() varje gång någon lägger till något
const FARG = {bok:"var(--guld)", arkiv:"var(--bla)", slakt:"var(--ros)"}, HEX = {bok:"#f6d55c", arkiv:"#9db2f5", slakt:"#f08fa9"}; // samma färger som i index.html, kartan behöver dem som siffror
const MITT = GRUND.mitt, MAKE = GRUND.make, PRIVATA_NAMN = MITT !== "mitt"; // paret i mitten av trädet, bestäms av bygg.py
const VEM = {bok:GRUND.boknamn, arkiv:"Arkivfynd", slakt:"Släktingar"};
const NIVA = {belagt:"Belagt i original", troligt:"Troligt", "osäkert":"Osäkert", bok:"Bara i boken än så länge", slakt:"Berättat av släkten"};
const TYP = {"född":"Född", "död":"Död", gift:"Gift", bodde:"Bodde", levde:"Levde", mer:"Mer"};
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
const fodd = p => upp(p, "född")?.ar, dod = p => upp(p, "död")?.ar;
// Platsen på kartan: byar utan eget läge visas vid sin socken
const kart = u => !u ? "" : ORT[u.ort] ? u.ort : ORT[u.karta] ? u.karta : "";
const fodplats = p => kart(upp(p, "född")) || kart(p.uppgifter.findLast(u => u.typ === "född" && kart(u)));
const nar = u => u?.ar ? (/omkring|mellan|före |efter |troligen/.test(u.text) ? "ca " : "") + u.ar : "";
const levnad = p => { const f = nar(upp(p, "född")), d = nar(upp(p, "död")); return f && d ? `${f}–${d}` : f ? `född ${f}` : d ? `död ${d}` : ""; };
// En rad om livet där det alltid framgår om orten är födelseort, hemort eller dödsort
const kortrad = p => {
  const o = u => (u?.ort || "").split(",")[0], fo = fodort(p).split(",")[0], bo = o(p.uppgifter.find(u => u.typ === "bodde" && u.ort)), f = fodd(p), d = nar(upp(p, "död"));
  if (f) return `${levnad(p)}${fo ? `, från ${fo}` : bo ? `, bodde i ${bo}` : ""}`;
  return [fo ? `från ${fo}` : bo ? `bodde i ${bo}` : "", d ? `död ${d}` : ""].filter(Boolean).join(", ") || "årtal och ort saknas";
};
const synlig = p => vem === "alla" || p.lager.includes(vem);

// Text för en uppgift: ortnamnet skrivs inte två gånger, och uppskattade boendeår märks ut
const uppText = u => {
  if (u.hem) return `${u.text}, familjen bodde då i ${u.ort}`; // boken nämner inte var barnet föddes
  const [o, sn] = (u.ort || "").split(", "), har = o && u.text.toLowerCase().includes(o.toLowerCase());
  const ort = !o ? "" : har ? (sn && !u.text.includes(sn) ? sn : "") : u.ort;
  const ca = u.typ === "bodde" && u.lager === "bok" && u.ar && !u.text.includes(u.ar) ? ` (omkring ${u.ar}, året uppskattat)` : "";
  return [u.text, ort].filter(Boolean).join(", ") + ca;
};

// ---------- Släktskap, räknat från mittpersonen ----------
const PAR = {FF:"farfar", FM:"farmor", MF:"morfar", MM:"mormor", F:"far", M:"mor"};
const ord = v => { const d = v.match(/../g) || []; if (v.length % 2) d.push(v.at(-1)); return d.map((x, i) => PAR[x] + (i < d.length - 1 ? "s" : "")).join(" "); };
const barnTill = id => D.personer.filter(b => b.far === id || b.mor === id).sort((a, b) => (fodd(a) || 9999) - (fodd(b) || 9999));
// Alla par: de som har barn ihop, de som är gifta och de som är ett par utan att vara gifta
const partners = id => [...new Set([...barnTill(id).map(b => b.far === id ? b.mor : b.far), ...P[id].makar, ...P[id].sambor])].filter(x => x && P[x]);
const gifta = (a, b) => P[a].makar.includes(b), sambor = (a, b) => P[a].sambor.includes(b);
const parord = (a, b) => gifta(a, b) ? "gift med" : sambor(a, b) ? "partner till" : "har barn med";
const fornamn = p => p.namn.split(/[ ,]/)[0];
const enligt = (p, man, kvinna, annars) => p.kon === "M" ? man : p.kon === "K" ? kvinna : annars;
const lagg = (id, o, g) => { (S[id] ??= []).includes(o) || S[id].push(o); GEN[id] ??= g; }; // generation: plus = äldre, minus = yngre
const raknaSlakt = () => {
  S = {}; GEN = {}; ANOR = new Set(); const vagar = [];
  const uppat = (id, v, pre, g0, ana) => { const p = P[id]; if (v.length > 16) return; for (const [r, b] of [["far", "F"], ["mor", "M"]]) if (P[p[r]]) { lagg(p[r], pre + ord(v + b), g0 + v.length + 1); ANOR.add(p[r]); if (ana) vagar.push([p[r], v + b, pre, g0]); uppat(p[r], v + b, pre, g0, ana); } };
  const nedat = (id, v, g) => { for (const b of barnTill(id)) {
    const w = v + enligt(b, "S", "D", "B"), t = {S:"son", D:"dotter", B:"barn"};
    lagg(b.id, w.length === 1 ? t[w] : w.length === 2 ? (w.includes("B") ? "barnbarn" : t[w[0]] + t[w[1]]) : "barnbarns" + "barns".repeat(w.length - 3) + "barn", g - 1);
    for (const m of partners(b.id)) { const egna = barnTill(m).map(fornamn);
      lagg(m, gifta(m, b.id) && w.length === 1 ? enligt(P[m], "svärson", "svärdotter", `gift med ${fornamn(b)}`) : gifta(m, b.id) || sambor(m, b.id) ? `${parord(m, b.id)} ${fornamn(b)}` : `${enligt(P[m], "far", "mor", "förälder")} till ${egna.join(" och ")}`, g - 1);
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
const rensa = t => { const x = (k, n) => String(t[k] ?? "").trim().slice(0, n), la = Number(t.lat), lo = Number(t.lon), lage = t.lat != null && t.lon != null && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  return {id:x("id", 60), slag:t.slag === "person" ? "person" : "uppgift", person:x("person", 60), namn:x("namn", 120), kon:["M", "K"].includes(t.kon) ? t.kon : "", rel:x("rel", 12), till:x("till", 60), andra:x("andra", 60),
    fodd:heltal(t.fodd, 1400, 2100), dod:heltal(t.dod, 1400, 2100), ort:x("ort", 80), lat:lage ? la : null, lon:lage ? lo : null, text:x("text", 4000), kalla:x("kalla", 300), av:x("av", 80), skapad:x("skapad", 40)}; };
const laddaIn = () => {
  D = {...GRUND, personer:GRUND.personer.map(p => ({...p, lager:[...p.lager], makar:[...p.makar], sambor:[...p.sambor], uppgifter:[...p.uppgifter]}))};
  ORT = {...GRUND.orter, Sverige:{lat:59.6, lon:15.4}}; P = Object.fromEntries(D.personer.map(p => [p.id, p]));
  const T = tillagg.map(rensa).sort((a, b) => a.skapad < b.skapad ? -1 : 1), nya = T.filter(t => t.slag === "person" && t.namn && !P[t.id]);
  for (const t of nya) D.personer.push(P[t.id] = {id:t.id, namn:t.namn, kon:t.kon, far:null, mor:null, levande:true, anm:"", yrke:"", status:"slakt", lager:["slakt"], makar:[], sambor:[], kallor:[], uppgifter:[], ny:t.id});
  const foralder = (b, f) => { const plats = f.kon === "M" ? "far" : f.kon === "K" ? "mor" : !b.far ? "far" : "mor"; if (!b[plats]) b[plats] = f.id; };
  const gor = {barn:(p, q, t) => { foralder(p, q); if (P[t.andra] && t.andra !== q.id) foralder(p, P[t.andra]); }, foralder:(p, q) => foralder(q, p), gift:(p, q) => { p.makar.push(q.id); q.makar.push(p.id); }, partner:(p, q) => { p.sambor.push(q.id); q.sambor.push(p.id); }, syskon:(p, q) => { p.far = q.far; p.mor = q.mor; }};
  for (const sista of [false, true]) for (const t of nya) if ((t.rel === "syskon") === sista && P[t.till]) gor[t.rel]?.(P[t.id], P[t.till], t);
  for (const t of T) { const p = P[t.slag === "person" ? t.id : t.person]; if (!p) continue;
    const u = {lager:"slakt", vem:t.av || "Släkting", kalla:t.kalla, tid:t.id}; if (!p.lager.includes("slakt")) p.lager.push("slakt");
    if (t.fodd || t.ort) p.uppgifter.push({typ:"född", text:t.fodd ? String(t.fodd) : "årtal saknas", ar:t.fodd, ort:t.ort, ...u});
    if (t.dod) p.uppgifter.push({typ:"död", text:String(t.dod), ar:t.dod, ort:"", ...u});
    if (t.text) p.uppgifter.push({typ:"mer", text:t.text, ar:null, ort:"", ...u});
    if (t.ort && t.lat != null && !ORT[t.ort]) ORT[t.ort] = {lat:t.lat, lon:t.lon, kalla:"Angivet av släkten"}; }
  // Lever personen? Dödsår eller hög ålder avgör. Saknas år uppskattas det från den släkting personen lades till hos.
  for (const p of D.personer) if (p.levande && dod(p)) p.levande = false;
  for (const t of nya) { const p = P[t.id], q = P[t.till], f = fodd(p) ?? (q && fodd(q) ? fodd(q) + (t.rel === "barn" ? 30 : t.rel === "foralder" ? -30 : 0) : null); if (p.levande) p.levande = f ? f >= 1926 : q ? q.levande : true; }
  raknaSlakt(); alla = D.personer.filter(p => S[p.id]); anorna = alla.filter(p => ANOR.has(p.id) && !p.levande);
};
laddaIn();

// ---------- Personrutan ----------
const visa = id => {
  const p = P[id]; if (!p) return;
  const nara = (r, x) => x && P[x] ? `<button class="knapp" data-id="${esc(x)}">${r}: ${esc(P[x].namn)}${p.lankbok?.includes(r.toLowerCase()) ? " (enligt boken)" : ""}</button>` : "";
  const barn = barnTill(id);
  const ordn = {"född":0, gift:2, bodde:2, levde:2, "död":3, mer:4};
  const fakta = [...p.uppgifter].sort((a, b) => ordn[a.typ] - ordn[b.typ] || (a.ar || 0) - (b.ar || 0));
  $("r").innerHTML = `<h2 id="r-namn">${esc(p.namn)}</h2>
    <p class="liten">${esc(slakt(p))}${p.yrke ? ", " + esc(p.yrke) : ""}</p>
    ${!p.levande ? `<p>${nivaHtml(p)}</p>` : fakta.length ? "" : "<p>Födelseår och födelseort är inte ifyllda än.</p>"}
    ${p.anm ? `<p>${esc(p.anm)}</p>` : ""}
    ${fakta.length ? `<h3>Uppgifter</h3><ul class="fakta">${fakta.map(u => `<li class="${vem !== "alla" && u.lager !== vem ? "dim" : ""}"><span class="t">${TYP[u.typ] || ""}</span><span>${esc(uppText(u))}</span><span class="kalla"><span class="prick" style="--f:${FARG[u.lager]}">${esc(u.vem || VEM[u.lager])}</span>${esc(u.kalla)}${u.tid && u.tid !== p.ny ? ` <button class="lank liten" data-bort="${esc(u.tid)}">Ta bort</button>` : ""}</span></li>`).join("")}</ul>` : ""}
    ${p.kallor.length ? `<h3>Lästa original</h3>${p.kallor.map(k => `<div class="kort"><div>${esc(k.typ)}, ${esc(k.ref)}${k.sida ? ", " + esc(k.sida) : ""}</div>${k.lasning ? `<div><q>${esc(k.lasning)}</q></div>` : ""}<div class="liten">${esc(k.styrker)}</div>${/^https:\/\//.test(k.url || "") ? `<a href="${esc(k.url)}" target="_blank" rel="noopener">Öppna bilden hos Riksarkivet</a>` : ""}</div>`).join("")}` : p.levande || p.ny ? "" : "<h3>Lästa original</h3><p>Inget ännu. Uppgifterna kommer bara från boken.</p>"}
    <h3>Närmast</h3><div class="slakten">${nara("Far", p.far)}${nara("Mor", p.mor)}${partners(id).map(m => nara(gifta(id, m) ? "Gift med" : sambor(id, m) ? "Partner" : "Har barn med", m)).join("")}${barn.map(b => nara("Barn", b.id)).join("")}<button class="knapp" data-mitt="${esc(id)}">Sätt ${esc(fornamn(p))} i mitten av trädet</button></div>
    <h3>Vet du mer?</h3><div class="slakten"><button class="knapp" data-bidra="${esc(id)}">Fyll i om ${esc(fornamn(p))}</button><button class="knapp" data-slakting="${esc(id)}">Lägg till en släkting till ${esc(fornamn(p))}</button>${p.ny ? `<button class="knapp" data-bort="${esc(p.ny)}">Ta bort ${esc(fornamn(p))}</button>` : ""}</div><p class="liten" id="r-status" role="status"></p>`;
  if (!$("ruta").open) $("ruta").showModal();
  $("ruta").scrollTop = 0;
};
document.addEventListener("click", e => {
  const c = e.target.closest("[data-mitt]"), b = e.target.closest("[data-bidra]"), sl = e.target.closest("[data-slakting]"), tb = e.target.closest("[data-bort]"), t = e.target.closest("[data-id]");
  if (c) { $("ruta").close(); satMitt(c.dataset.mitt); $("tradram").scrollIntoView({behavior:"smooth", block:"center"}); }
  else if (b || sl) { $("ruta").close(); $("b-person").value = b ? b.dataset.bidra : ""; if (sl) { $("b-till").value = sl.dataset.slakting; $("b-rel").value = "barn"; } visaFalt(); $("bidra").scrollIntoView({behavior:"smooth"}); $(b ? "b-fodd" : "b-ny").focus({preventScroll:true}); }
  else if (tb) taBort(tb);
  else if (t && !drog) visa(t.dataset.id);
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("svg [data-id]")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", {bubbles:true})); } });
$("stang").onclick = () => $("ruta").close();
$("ruta").onclick = e => { if (e.target === $("ruta")) $("ruta").close(); };

// ---------- Tidsbågen: anorna ovanför mittpersonen, de yngre nedanför ----------
const ritaBage = () => {
  const svg = $("bage"), W = svg.clientWidth, smal = W < 640;
  if (!W) return;
  const f = n => n.toFixed(1), aldst = Math.min(...alla.map(p => fodd(p) || 9999)), ytterst = Math.min(1750, Math.floor((aldst - 15) / 50) * 50);
  const R = Math.min(W / 2 - (smal ? 8 : 16), 560), cx = W / 2, cy = R + 14, djupast = id => { const b = barnTill(id); return b.length ? 1 + Math.max(...b.map(x => djupast(x.id))) : 0; }, led = Math.max(1, djupast(MITT)), ry = n => smal ? 14 + 39 * n : 24 + 61 * n, H = cy + ry(led) + (smal ? 14 : 88), r0 = smal ? 30 : 50;
  const rad = ar => r0 + (1935 - ar) / (1935 - ytterst) * (R - r0), pt = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  let s = "", noder = [];
  for (let ar = 1900; ar >= ytterst; ar -= 50) {
    const r = rad(ar); s += `<path d="M${f(cx - r)} ${cy}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${cy}" fill="none" stroke="#4a4341"/>`;
    if (!smal || ar % 100 === 0 || ar === ytterst) s += `<text x="${f(cx + r)}" y="${cy + 19}" text-anchor="${ar === ytterst ? "end" : "middle"}" font-size="14" style="fill:var(--dov)">${ar}</text>`;
  }
  s += `<line x1="${f(cx - R)}" x2="${f(cx + R)}" y1="${cy}" y2="${cy}" stroke="#4a4341"/>`;
  const gren = (id, djup) => { const p = P[id]; return !p || djup > 16 ? null : {p, barn: [gren(p.far, djup + 1), gren(p.mor, djup + 1)].filter(Boolean)}; };
  const lov = n => n.barn.length ? n.barn.reduce((t, b) => t + lov(b), 0) : 1;
  const sida = (rot, a0, a1, x0) => { // anorna i varsin fjärdedel: makens till vänster, mittpersonens till höger
    let i = 0; const steg = (a1 - a0) / lov(rot);
    const lg = (n, g, barnAr) => { n.g = g; n.ar = fodd(n.p) || barnAr - 30; n.saker = !!fodd(n.p); n.barn.forEach(b => lg(b, g + 1, n.ar)); n.a = n.barn.length ? n.barn.reduce((t, b) => t + b.a, 0) / n.barn.length : a0 + steg * (i++ + .5); if (g) noder.push(n); };
    lg(rot, 0, 1960);
    const dra = n => n.barn.forEach(b => {
      const r1 = n.g ? rad(n.ar) : 0, r2 = rad(b.ar), m = (Math.max(r1, r0 * .8) + r2) / 2, [x1, y1] = n.g ? pt(n.a, r1) : [x0, cy], [x2, y2] = pt(b.a, r2), [c1, d1] = n.g ? pt(n.a, m) : [x0, cy - m * .5], [c2, d2] = pt(b.a, m);
      s += `<path class="${synlig(b.p) ? "" : "dim"}" d="M${f(x1)} ${f(y1)}C${f(c1)} ${f(d1)} ${f(c2)} ${f(d2)} ${f(x2)} ${f(y2)}" fill="none" stroke="${FARG[b.p.lager.includes("bok") ? "bok" : b.p.lager[0]]}" stroke-width="${Math.max(1.2, 3.6 - n.g * .45)}" ${b.p.status === "osäkert" ? 'stroke-dasharray="3 5"' : ""} opacity=".75"/>`; dra(b); });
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
    s += `<path d="M${f(x)} ${f(y)}C${f(m1)} ${f(n1)} ${f(m2)} ${f(n2)} ${f(X)} ${f(Y)}" fill="none" stroke="${FARG[b.lager.includes("bok") ? "bok" : b.lager[0]]}" stroke-width="${Math.max(1.2, 3.4 - n * .8)}" opacity=".75" class="${synlig(b) ? "" : "dim"}"/>`;
    noder.push({p:b, a:v, r:r2, barn:egna, etikett:egna.length > 0 || n === 1}); if (egna.length) yngre(b.id, n + 1, v); else k++; } };
  yngre(MITT, 1, 0);
  let ox = 0, oy = 0; // så mycket plats de längsta namnen behöver utanför bågen
  for (const n of noder) {
    const r = n.r ?? rad(n.ar), [x, y] = pt(n.a, r), la = n.p.lager, bada = la.includes("bok") && la.includes("arkiv"), farg = FARG[la.includes("bok") ? "bok" : la[0]]; let t = "";
    if (n.etikett && n.r > ry(1) && !smal) { const v = Math.cos(n.a) < 0, [tx, ty] = pt(n.a, r + 10); t = `<text transform="translate(${f(tx)} ${f(ty)}) rotate(${f(-n.a * 180 / Math.PI + (v ? 180 : 0))})" text-anchor="${v ? "end" : "start"}" dy="-.45em" font-size="14">${esc(fornamn(n.p))}</text>`; }
    else if (n.etikett && !smal) t = `<text x="${f(x + (Math.cos(n.a) < 0 ? -11 : 11))}" y="${f(y + 1)}" text-anchor="${Math.cos(n.a) < 0 ? "end" : "start"}" font-size="14.5" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px">${esc(fornamn(n.p))}</text>`;
    else if (!n.barn.length && !smal) {
      const v = Math.cos(n.a) < 0, g = -n.a * 180 / Math.PI + (v ? 180 : 0), [tx, ty] = pt(n.a, r + 13), d = n.p.namn.replace(/ \(.*?\)/, "").split(" "), nm = d.length > 2 ? d[0] + " " + d.at(-1) : d.join(" "), langd = r + 13 + (nm.length + 5) * 6.4;
      ox = Math.max(ox, langd * Math.abs(Math.cos(n.a)) - W / 2); oy = Math.max(oy, langd * Math.sin(n.a) - cy + 6);
      t = `<text transform="translate(${f(tx)} ${f(ty)}) rotate(${f(g)})" text-anchor="${v ? "end" : "start"}" dy=".34em" font-size="14.5">${esc(nm)}${fodd(n.p) ? ` <tspan style="fill:var(--dov)">${fodd(n.p)}</tspan>` : ""}</text>`;
    }
    s += `<g role="button" tabindex="0" data-id="${esc(n.p.id)}" class="${synlig(n.p) ? "" : "dim"}" aria-label="${esc(n.p.namn)} ${esc(levnad(n.p))}"><circle cx="${f(x)}" cy="${f(y)}" r="${smal ? 11 : 15}" fill="transparent"/>${bada ? `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="none" stroke="var(--bla)" stroke-width="2.4"/>` : ""}<circle cx="${f(x)}" cy="${f(y)}" r="5.5" fill="${n.saker || n.p.levande ? farg : "var(--bg)"}" stroke="${farg}" stroke-width="1.8"/>${t}<title>${esc(n.p.namn)} ${esc(levnad(n.p))}</title></g>`;
  }
  // Mittpersonen, i omslagets vita ram
  const nm = fornamn(P[MITT]), mk = fornamn(P[MAKE]), b = Math.max(smal ? 58 : 82, nm.length * (smal ? 8 : 10.5) + 16), h = smal ? 26 : 34;
  s += `<g role="button" tabindex="0" data-id="${esc(MAKE)}" aria-label="${esc(P[MAKE].namn)}"><circle cx="${xs}" cy="${cy}" r="15" fill="transparent"/><circle cx="${xs}" cy="${cy}" r="7" fill="var(--guld)"/><text x="${smal ? xs + 7 : xs}" y="${cy + 24}" text-anchor="${smal ? "end" : "middle"}" font-size="${smal ? 13 : 14.5}" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px">${esc(mk)}</text></g>
    <g role="button" tabindex="0" data-id="${MITT}" aria-label="${esc(P[MITT].namn)}, mitten av trädet"><rect x="${cx - b / 2 - 5}" y="${cy - h / 2 - 5}" width="${b + 10}" height="${h + 10}" fill="var(--bg)" stroke="#fff"/><rect x="${cx - b / 2}" y="${cy - h / 2}" width="${b}" height="${h}" fill="var(--guld)" stroke="#fff" stroke-width="3"/><text x="${cx}" y="${cy + (smal ? 5 : 7)}" text-anchor="middle" font-size="${smal ? 15 : 20}" style="fill:#231f20">${esc(nm)}</text></g>`;
  svg.setAttribute("viewBox", `${f(-ox)} ${f(-oy)} ${f(W + 2 * ox)} ${f(H + oy)}`); svg.style.height = (H + oy) * W / (W + 2 * ox) + "px"; svg.innerHTML = s;
};

// ---------- Talen ----------
const ritaTal = () => {
  const visas = anorna.filter(synlig), ar = visas.map(fodd).filter(Boolean), aldst = ar.length ? Math.min(...ar) : null;
  const orig = visas.filter(p => p.kallor.length).length;
  $("tal").innerHTML = [["anor", visas.length], ["tidigast född", aldst ?? "–"], ["med läst original", orig]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("");
};
const ritaFilter = () => {
  const n = k => k === "alla" ? alla.length : alla.filter(p => p.lager.includes(k)).length;
  $("vem").innerHTML = ["alla", "bok", "arkiv", "slakt"].map(k => `<button data-vem="${k}" aria-pressed="${vem === k}" style="${k === "alla" ? "" : "--f:" + FARG[k]}"><i></i>${k === "alla" ? "Alla" : VEM[k]} ${n(k)}</button>`).join("");
};
$("vem").onclick = e => { const b = e.target.closest("[data-vem]"); if (b) { vem = b.dataset.vem; allt(); $("vem").querySelector(`[data-vem=${vem}]`).focus({preventScroll:true}); } };

// ---------- Trädet: ett timglas med en person i mitten ----------
let skala = 1, tradW = 0, tradH = 0, drog = false, mitt = MITT;
const ritaTrad = () => {
  const B = 172, H = 92, GX = 16, GP = 26, GY = 58, M = 26, kort = [], str = [];
  const farg = p => FARG[p.lager.includes("bok") ? "bok" : p.lager[0]], strek = p => p.status === "osäkert" ? 'stroke-dasharray="3 5"' : p.status === "troligt" ? 'stroke-dasharray="9 4"' : "";
  const satt = (id, x, g) => { kort.push({p: P[id], x, g}); return x; };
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
    bl.rad.slice(1).forEach((_, i) => { const a = X[bl.rad[i]] + B, par = [bl.rad[i], bl.rad[i + 1]], gift = par.includes(bl.id) && gifta(...par); // dubbelt streck för gifta, enkelt för andra par
      str.push(o => (gift ? [-2.5, 2.5] : [0]).map(d => `<path d="M${a + o.x} ${o.y(bl.g) + H / 2 + d}h${GP}" stroke="var(--dov)" stroke-width="1.5"/>`).join("")); });
    for (const o of bl.barn) { const kx = lagg(o.bl, x) + B / 2, ux = o.m ? (X[o.m] < px ? X[o.m] + B + GP / 2 : X[o.m] - GP / 2) : px + B / 2, dy = o.m && bl.rad.indexOf(o.m) > bl.rad.indexOf(bl.id) && bl.rad.length > 2 ? 10 : 0;
      str.push(k => `<path class="${synlig(o.b) ? "" : "dim"}" d="M${ux + k.x} ${k.y(bl.g) + (o.m ? H / 2 : H)}V${k.y(bl.g) + H + GY / 2 - dy}H${kx + k.x}V${k.y(bl.g - 1)}" fill="none" stroke="${farg(o.b)}" stroke-width="1.5" opacity=".8"/>`); x += o.bl.w + GX * 2; }
    return px;
  };
  // Äldre: far till vänster, mor till höger, barnet mitt under
  const anor = id => { let i = 0; const lg = (id, g) => { const p = P[id], n = {id, g, par: g > 16 ? [] : [p.far, p.mor].filter(x => P[x]).map(x => lg(x, g + 1))}; n.x = n.par.length ? n.par.reduce((t, q) => t + q.x, 0) / n.par.length : i++ * (B + GX); return n; }; const rot = lg(id, 0); return {rot, w: Math.max(B, i * (B + GX) - GX)}; };
  const stall = (n, dx, bx) => n.par.forEach(q => { satt(q.id, q.x + dx, q.g); const x = q.x + dx + B / 2, xb = (n.g ? n.x + dx : bx) + B / 2;
    str.push(k => `<path class="${synlig(P[q.id]) ? "" : "dim"}" d="M${x + k.x} ${k.y(q.g) + H}V${k.y(q.g) + H + GY / 2}H${xb + k.x}V${k.y(n.g)}" fill="none" stroke="${farg(P[q.id])}" stroke-width="1.5" opacity=".8" ${strek(P[q.id])}/>`); stall(q, dx, bx); });
  const mx = lagg(block(mitt, 0), 0);
  if (mitt === MITT) { const som = mx - GP / 2, a = anor(MAKE), b = anor(MITT); stall(a.rot, som - GX - a.w, mx - GP - B); stall(b.rot, som + GX, mx); }
  else { const a = anor(mitt); stall(a.rot, mx - a.rot.x, mx); }
  const gmax = Math.max(...kort.map(k => k.g)), gmin = Math.min(...kort.map(k => k.g)), xmin = Math.min(...kort.map(k => k.x)), xmax = Math.max(...kort.map(k => k.x));
  const K = {x: M - xmin, y: g => M + (gmax - g) * (H + GY)}, inne = new Set(kort.map(k => k.p.id));
  tradW = xmax - xmin + B + 2 * M; tradH = (gmax - gmin) * (H + GY) + H + 2 * M;
  $("trad").innerHTML = `<svg width="${tradW}" height="${tradH}">${str.map(f => f(K)).join("")}</svg>` + kort.map(({p, x, g}) => {
    const dold = [p.far, p.mor].some(q => P[q] && !inne.has(q)), rad2 = p.levande ? [slakt(p), levnad(p)].filter(Boolean).join(", ") : kortrad(p), fler = barnTill(p.id).filter(b => !inne.has(b.id)).length, not = dold ? "har en egen gren" : fler ? `${fler} barn till` : "";
    return `<button class="k ${p.id === mitt ? "mitt" : p.levande && !p.lager.includes("slakt") ? "levande" : p.lager.join(" ")} ${synlig(p) ? "" : "dim"}" data-id="${esc(p.id)}" style="left:${x + K.x}px;top:${K.y(g)}px"><b>${esc(p.namn.replace(", född", " f."))}</b>${p.levande ? "" : marke(p.status)}<span>${esc(rad2)}${not ? "<br>" + not : ""}</span></button>`; }).join("");
  $("mittval").textContent = P[mitt].namn; $("tillbaka").hidden = mitt === MITT; zooma(skala);
};
const centrera = () => { const k = document.querySelector(".k.mitt"), r = $("tradram"); r.scrollTo((k.offsetLeft + k.offsetWidth / 2) * skala - r.clientWidth / 2, (k.offsetTop + k.offsetHeight / 2) * skala - r.clientHeight / 2); };
const satMitt = id => { mitt = id; ritaTrad(); centrera(); };
// Visar en viss person, och byter mittperson bara om personen inte redan syns
const visaITradet = id => {
  const p = P[id]; if (!p) return; vem = "alla"; allt(); const kortet = () => document.querySelector(`.k[data-id="${CSS.escape(id)}"]`);
  if (!kortet()) satMitt([p.far, p.mor, partners(id)[0], barnTill(id)[0]?.id].find(x => x && P[x]) || id);
  if (!kortet()) satMitt(id);
  const k = kortet(), r = $("tradram"); r.scrollTo((k.offsetLeft + 86) * skala - r.clientWidth / 2, (k.offsetTop + 46) * skala - r.clientHeight / 2); r.scrollIntoView({behavior:"smooth", block:"center"}); k.focus({preventScroll:true});
};
$("tillbaka").onclick = () => satMitt(MITT);
const zooma = (s, minst = Math.min(.2, skala)) => { skala = Math.max(minst, Math.min(1.3, s)); const t = $("trad"); t.style.transform = `scale(${skala})`; t.style.width = tradW + "px"; t.style.height = tradH + "px"; t.style.marginRight = tradW * (skala - 1) + "px"; t.style.marginBottom = tradH * (skala - 1) + "px"; };
$("mindre").onclick = () => { zooma(skala - .15); centrera(); }; $("storre").onclick = () => { zooma(skala + .15); centrera(); };
$("helt").onclick = () => { zooma(Math.min($("tradram").clientWidth / tradW, 1), .01); $("tradram").scrollTo(0, 0); };
{ // dra med musen
  const r = $("tradram"); let s = null;
  r.addEventListener("pointerdown", e => { drog = false; if (e.pointerType === "mouse" && e.button === 0) s = [e.clientX, e.clientY, r.scrollLeft, r.scrollTop]; });
  addEventListener("pointermove", e => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; if (Math.abs(dx) + Math.abs(dy) > 5) drog = true; if (drog) r.scrollTo(s[2] - dx, s[3] - dy); });
  addEventListener("pointerup", () => { s = null; setTimeout(() => drog = false, 0); });
}

// ---------- Kartan (själva kartmotorn finns i kartan.js) ----------
const OMR = {"Hela släkten":null, "Kalmar":[15.7, 56.3, 16.6, 56.85], "Tjust och Östergötland":[15.7, 57.5, 17.2, 58.65], "Västmanland":[15.65, 59.35, 17.2, 60.05], "Dalarna och Gästrikland":[15.25, 59.95, 17.6, 60.85], "Stockholm":[17.5, 59.1, 18.5, 59.75], "Skåne":[12.4, 55.3, 14.1, 56.3], "Hela Sverige":[10.6, 55.2, 24.2, 69.1], "Hela världen":[-120, -45, 150, 70]};
const NATET = !window.claude?.use; // den privata kopian i Claude får inte hämta kartbilden utifrån
const langtBort = o => { const l = ORT[o]; return l.lon < 4 || l.lon > 32 || l.lat < 54 || l.lat > 72; };
let valtAr = null, kartan = null, kartdata = {orter:[], band:[]};
// Vilka fanns på varje ort? Utan år: alla. Med år: senast kända ort före året.
const folkPa = () => {
  const o = {};
  for (const p of alla) {
    if (!synlig(p)) continue;
    const h = p.uppgifter.filter(u => kart(u) && (vem === "alla" || u.lager === vem));
    if (valtAr === null) for (const u of new Set(h.map(kart))) (o[u] ??= []).push(p);
    else {
      // Om levande vet vi bara var de fanns kring uppgiftens år, så de visas högst tjugo år efter den
      const start = fodd(p) ?? Math.min(...h.map(u => u.ar || 9999)), slutar = dod(p) ?? (p.levande ? 9999 : start + 75);
      if (valtAr < start || valtAr > slutar) continue;
      const u = h.filter(u => u.ar && u.ar <= valtAr && (!p.levande || valtAr - u.ar <= 20)).sort((a, b) => b.ar - a.ar)[0]; if (u) (o[kart(u)] ??= []).push(p);
    }
  }
  return o;
};
const hemma = () => kartdata.orter.filter(o => !langtBort(o.namn));
const ritaKarta = () => {
  $("artal").max = Math.ceil(Math.max(...alla.flatMap(p => p.uppgifter.map(u => u.ar || 0))) / 5) * 5; // reglaget slutar vid den senaste uppgiften
  const folk = Object.entries(folkPa()).sort((a, b) => b[1].length - a[1].length), band = [], forst = l => ["bok", "arkiv", "slakt"].find(x => l.has(x));
  if (valtAr === null) for (const p of alla) for (const f of [p.far, p.mor]) {
    const u = fodplats(p), v = P[f] && fodplats(P[f]); if (u && v && u !== v && synlig(p) && synlig(P[f])) band.push({fran:v, till:u, farg:HEX[forst(new Set(p.lager))]});
  }
  kartdata = {band, orter:folk.map(([o, f]) => { const la = new Set(f.flatMap(p => p.uppgifter.filter(u => kart(u) === o).map(u => u.lager))); return {namn:o, lat:ORT[o].lat, lon:ORT[o].lon, folk:f.map(p => p.id), farg:HEX[forst(la)], ring:la.has("bok") && la.has("arkiv")}; })};
  kartan?.visa(kartdata);
  $("artext").textContent = valtAr === null ? "Alla år" : "År " + valtAr;
  $("arhjalp").textContent = valtAr === null ? `${folk.length} orter. Byar utan känt läge visas vid sin socken.` : folk.length ? "Senast kända ort för dem som levde då. Mellan uppgifterna vet vi inte om de flyttade, och en del boendeår är uppskattade." : "Ingen känd person i trädet har en ort så tidigt.";
  const bort = folk.map(([o]) => o).filter(langtBort); $("utanfor").innerHTML = bort.length ? "Längre bort: " + bort.map(o => `<button class="lank" data-ort="${esc(o)}">${esc(o)}</button>`).join(", ") : "";
  $("orter").innerHTML = folk.map(([o, f]) => `<li><button class="ort" data-ort="${esc(o)}">${esc(o)}</button><div class="folk">${f.map(p => `<button data-id="${esc(p.id)}">${esc(p.namn)}</button>`).join("")}</div></li>`).join("");
};
// Texten i rutan som öppnas vid en ort
const ortruta = o => { const f = kartdata.orter.find(x => x.namn === o); return `<h3>${esc(o)}</h3>${f.folk.map(i => `<button data-id="${esc(i)}">${esc(P[i].namn)}<span>${esc(P[i].levande ? slakt(P[i]) : levnad(P[i]))}</span></button>`).join("")}`; };
const utanKarta = fel => { console.error(fel); $("karta").innerHTML = '<p class="karttext">Kartan går inte att visa i den här webbläsaren. Alla orter och personer finns i listan intill.</p>'; };
const startaKarta = async () => {
  const {slaktkarta} = await import("./kartan.js"), l = hemma(), g = k => l.map(o => o[k]); $("karta").textContent = "";
  kartan = await slaktkarta({el:$("karta"), natet:NATET, personer:ortruta, start:l.length ? [Math.min(...g("lon")), Math.min(...g("lat")), Math.max(...g("lon")), Math.max(...g("lat"))] : OMR["Hela Sverige"]}); kartan.visa(kartdata);
};
// Kartan är stor att ladda, så den hämtas först när man närmar sig den
const kartvakt = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { kartvakt.disconnect(); startaKarta().catch(utanKarta); } }, {rootMargin:"900px"}); kartvakt.observe($("karta"));
$("omraden").innerHTML = Object.keys(OMR).map(o => `<button class="knapp" data-omr="${o}">${o}</button>`).join("");
$("karta-del").addEventListener("click", e => {
  const b = e.target.closest("[data-omr]"), o = e.target.closest("[data-ort]"); if (!kartan || !(b || o)) return;
  if (b) OMR[b.dataset.omr] ? kartan.till(OMR[b.dataset.omr]) : kartan.ram(hemma()); else kartan.flyg(o.dataset.ort);
  if (o && innerWidth <= 820) $("karta").scrollIntoView({block:"center", behavior:"smooth"});
});
$("artal").oninput = e => { const v = +e.target.value; valtAr = v <= 1640 ? null : v; e.target.setAttribute("aria-valuetext", valtAr ?? "Alla år"); ritaKarta(); };

// ---------- Listan ----------
$("niva").innerHTML = `<option value="">Alla säkerheter</option>` + Object.entries(NIVA).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
$("forkl").innerHTML = Object.entries(NIVA).map(([k, v]) => `<li class="m">${marke(k)}${v}</li>`).join("");
const ordning = p => GEN[p.id] > 0 ? GEN[p.id] : GEN[p.id] === 0 ? 0 : 100 - GEN[p.id];
const ritaLista = () => {
  const q = $("sok").value.trim().toLowerCase(), n = $("niva").value;
  const r = alla.filter(p => synlig(p) && (!n || (!p.levande && p.status === n)) && (!q || [p.namn, p.anm, p.yrke, slakt(p), ...p.uppgifter.flatMap(u => [u.text, u.ort])].join(" ").toLowerCase().includes(q))).sort((a, b) => ordning(a) - ordning(b));
  $("lista").innerHTML = r.map(p => { const f = upp(p, "född"); return `<tr><td data-l="Person"><button data-id="${esc(p.id)}">${esc(p.namn)}</button></td><td data-l="Släktskap">${esc(slakt(p))}</td><td data-l="Född">${f ? esc(uppText(f)) : p.levande ? "inte ifyllt" : "okänt"}</td><td data-l="Säkerhet">${nivaHtml(p)}</td><td data-l="Hittad av">${p.lager.map(l => `<span class="prick" style="--f:${FARG[l]}">${esc(VEM[l])}</span>`).join("")}</td></tr>`; }).join("");
  $("antal").textContent = r.length ? `${r.length} av ${alla.length} personer.` : "Inga personer stämmer med sökningen.";
};
$("sok").oninput = ritaLista; $("niva").onchange = ritaLista;

// ---------- Frågorna ----------
$("avvik").innerHTML = D.avvikelser.map(a => `<div class="fraga">${a.titel ? `<h3>${esc(a.titel)}</h3>` : ""}${a.bok ? `<p>${esc(a.bok)}</p>` : ""}<p>${esc(a.motsagelse)}</p>${a.person && P[a.person] ? `<button class="knapp" data-id="${esc(a.person)}">Visa ${esc(P[a.person].namn)}</button>` : ""}</div>`).join("") || "<p>Inga just nu.</p>";
const ritaSlut = () => $("slut").innerHTML = anorna.filter(p => !p.far && !p.mor).sort((a, b) => (fodd(a) ?? 2000) - (fodd(b) ?? 2000)).map(p => `<div class="fraga rad"><button class="lank" data-id="${esc(p.id)}">${esc(p.namn)}</button><p class="liten">${esc([slakt(p), p.levande ? "" : kortrad(p)].filter(Boolean).join(", "))}${D.steg[p.id] ? ". " + esc(D.steg[p.id]) : ""}</p></div>`).join("");

// ---------- Var tilläggen sparas ----------
// Allt som rör lagringen finns i det här blocket, så att siten kan flyttas till en egen adress utan att resten ändras.
const lager = {lage:"väntar", spara:null, bort:null};
const nyaTillagg = l => { const fore = JSON.stringify(tillagg); if (JSON.stringify(l) === fore) return; tillagg = l; laddaIn(); if (!P[mitt]) mitt = MITT; allt(); };
const anslut = (async () => {
  await new Promise(r => setTimeout(r)); // resten av sidan ska vara klar först
  if (!window.claude?.use) {
    // Släktens egen webbadress: servern sparar åt alla
    const forsta = await fetch("/api/tillagg").catch(() => null);
    if (forsta && (forsta.headers.get("content-type") || "").includes("json")) {
      let senast = 0;
      const ta = async r => { if (r.status === 401) { $("synk").innerHTML = 'Du har loggats ut. <a href="/">Logga in igen</a>.'; throw {utloggad:true}; } if (!r.ok) throw r; nyaTillagg((await r.json()).tillagg); senast = Date.now(); $("synk").textContent = ""; };
      const skicka = async b => ta(await fetch("/api/tillagg", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(b)}));
      lager.spara = (id, data) => skicka({id, data}); lager.bort = id => skicka({id, bort:true}); lager.lage = "öppen"; $("ut").hidden = false;
      const hamta = async r => { try { await ta(r || await fetch("/api/tillagg")); } catch (fel) { if (!fel?.utloggad) $("synk").textContent = "Släktens tillägg går inte att hämta just nu."; } };
      document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - senast > 60000) hamta(); }); // hämta nytt när någon kommer tillbaka till sidan
      return hamta(forsta);
    }
    // Annars provkörning: sparas bara i den här webbläsaren
    const las = () => { try { return JSON.parse(localStorage.getItem("tillagg") || "{}"); } catch { return {}; } }, ut = o => { localStorage.setItem("tillagg", JSON.stringify(o)); visaAlla(); }, visaAlla = () => nyaTillagg(Object.entries(las()).map(([id, d]) => ({...d, id})));
    lager.spara = async (id, d) => ut({...las(), [id]:d}); lager.bort = async id => { const o = las(); delete o[id]; ut(o); }; lager.lage = "prov"; visaAlla(); return;
  }
  lager.lage = "kopia"; // Henris privata kopia i Claude: där sparas inget, så att släktens tillägg bara finns på ett ställe
})().catch(() => lager.lage = "stängd").finally(() => visaLage());
const visaLage = () => { $("lage").textContent = {kopia:"Det här är Henris privata kopia, och den sparar inget. Nya uppgifter skrivs in på en-blick-tillbaka.vercel.app.", prov:"Provläge: det du lägger till sparas bara i den här webbläsaren.", "läsa":"Du kan se allt men inte spara själv. Fyll i ändå, så får du en text att skicka till Henri.", "stängd":"Det går inte att spara härifrån. Fyll i ändå, så får du en text att skicka till Henri."}[lager.lage] || ""; };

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
$("b-ort").addEventListener("input", () => { plats = null; const s = v("b-ort").toLowerCase(); const l = s.length < 2 ? [] : [...new Set([...Object.keys(ORT).filter(o => o.toLowerCase().startsWith(s)), ...[...ortlista().values()].filter(o => o.namn.toLowerCase().startsWith(s)).map(o => o.namn)])].slice(0, 12); $("b-orter").innerHTML = l.map(o => `<option value="${esc(o)}">`).join(""); if (!s || hittaOrt(s)) $("pekdel").hidden = true; });
$("b-ort").addEventListener("change", () => { const t = v("b-ort"); if (t && !hittaOrt(t)) visaPek(t); });
let pek = null;
const visaPek = t => { ortText = t; $("pekdel").hidden = false; pekText(); pek ??= import("./kartan.js").then(k => k.pekkarta({el:$("pekkarta"), natet:NATET, start:OMR["Hela Sverige"], vald:l => { plats = l; pekText(); }})).catch(fel => { console.error(fel); $("pekkarta").hidden = true; }); if (!plats) pek.then(k => k?.rensa()); };
const pekText = () => $("pektext").textContent = plats ? `${ortText} är utmärkt på kartan.` : `Jag hittar inte ${ortText} säkert. Zooma in och klicka på kartan där orten ligger, eller spara utan läge.`;

const falt = ["b-person", "b-ny", "b-kon", "b-rel", "b-till", "b-fodd", "b-ort", "b-dod", "b-text", "b-kalla", "b-namn"];
const minns = () => { try { localStorage.setItem("bidrag", JSON.stringify(Object.fromEntries(falt.map(f => [f, $(f).value])))); } catch {} };
const REL = {barn:"barn till", foralder:"förälder till", gift:"gift med", partner:"partner till (inte gifta)", syskon:"syskon till"};
// Sådant som ser ut som skrivfel. Trycker man en gång till sparas det ändå.
const undra = t => {
  const q = P[t.till], f = t.fodd, namn = t.namn || P[t.person]?.namn;
  if (f && t.dod && t.dod < f) return "Dödsåret är före födelseåret.";
  if (f && f > new Date().getFullYear()) return "Födelseåret ligger i framtiden.";
  if (t.slag !== "person") return "";
  if (alla.some(p => p.namn.toLowerCase() === t.namn.toLowerCase() && (!f || !fodd(p) || fodd(p) === f))) return `Det finns redan en ${t.namn} i trädet.`;
  if (f && fodd(q)) { const d = t.rel === "barn" ? f - fodd(q) : t.rel === "foralder" ? fodd(q) - f : 30; if (d < 14 || d > 75) return `${t.rel === "barn" ? fornamn(q) : namn} skulle ha varit ${d} år när ${t.rel === "barn" ? namn : fornamn(q)} föddes.`; }
  return "";
};
const stopp = t => { const q = P[t.till];
  if (t.slag === "person") { if (!t.namn) return "Skriv ett namn."; if (!q) return "Välj vem i trädet personen hör ihop med.";
    if (t.rel === "syskon" && !q.far && !q.mor) return `${q.namn} har inga föräldrar i trädet än. Lägg till en förälder först, sedan syskonet.`;
    if (t.rel === "foralder" && ((t.kon === "M" && q.far) || (t.kon === "K" && q.mor) || (q.far && q.mor))) return `${q.namn} har redan ${t.kon === "M" ? "en far" : t.kon === "K" ? "en mor" : "två föräldrar"} i trädet.`; }
  else if (!t.fodd && !t.ort && !t.dod && !t.text) return "Fyll i minst en uppgift.";
  for (const [f, n] of [["b-fodd", "Födelseåret"], ["b-dod", "Dödsåret"]]) if (v(f) && !heltal(v(f), 1400, 2100)) return `${n} ska vara ett årtal med fyra siffror.`;
  return ""; };
const skickatext = t => [`BIDRAG TILL SLÄKTSIDAN`, `Från: ${t.av || "(inget namn)"}`, t.slag === "person" ? `Ny person: ${t.namn}, ${REL[t.rel]} ${P[t.till].namn} [${t.till}]` : `Gäller: ${P[t.person].namn} [${t.person}]`, t.fodd && `Född: ${t.fodd}`, t.ort && `Födelseort: ${t.ort}`, t.dod && `Död: ${t.dod}`, t.text && `Mer: ${t.text}`, t.kalla && `Källa: ${t.kalla}`].filter(Boolean).join("\n");
$("form").addEventListener("input", () => { minns(); bekraftat = ""; });
$("form").addEventListener("submit", async e => {
  e.preventDefault(); $("utkast").hidden = true; const ny = !v("b-person"), o = hittaOrt(v("b-ort"));
  const id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const t = rensa({id, slag:ny ? "person" : "uppgift", person:v("b-person"), namn:ny ? v("b-ny") : "", kon:ny ? v("b-kon") : "", rel:ny ? v("b-rel") : "", till:ny ? v("b-till") : "", andra:ny && v("b-rel") === "barn" ? v("b-andra") : "", fodd:v("b-fodd"), dod:v("b-dod"), ort:o ? o.namn : v("b-ort"), lat:o?.lat ?? plats?.lat, lon:o?.lon ?? plats?.lon, text:v("b-text"), kalla:v("b-kalla"), av:v("b-namn"), skapad:new Date().toISOString()});
  const s = stopp(t); if (s) { $("status").textContent = s; return; }
  const fr = undra(t) || (t.ort && t.lat == null ? `${t.ort} finns inte med läge i ortlistan. Peka ut den på kartan ovanför, eller spara utan läge.` : ""); if (t.ort && t.lat == null) visaPek(t.ort); if (fr && bekraftat !== fr) { bekraftat = fr; $("status").textContent = fr + (undra(t) ? " Stämmer det?" : "") + " Tryck en gång till så sparas det ändå."; return; }
  $("b-spara").disabled = true; $("status").textContent = "Sparar.";
  try {
    await Promise.race([anslut, new Promise(r => setTimeout(r, 12000))]);
    if (!["öppen", "prov"].includes(lager.lage)) throw 0;
    const {id:_, ...spar} = t; await lager.spara(id, Object.fromEntries(Object.entries(spar).filter(([, x]) => x !== "" && x != null)));
    if (!tillagg.some(x => x.id === id)) nyaTillagg([...tillagg, t]);
    const vis = ny ? id : t.person, namn = ny ? t.namn : P[vis].namn;
    ["b-ny", "b-fodd", "b-ort", "b-dod", "b-text"].forEach(f => $(f).value = ""); plats = null; $("pekdel").hidden = true; bekraftat = ""; minns(); visaFalt();
    $("status").innerHTML = `Sparat. ${esc(namn)} ${ny ? "finns nu i trädet" : "är uppdaterad"}${t.ort && ORT[t.ort] ? " och på kartan" : ""}. <button type="button" class="tyst" data-visa="${esc(vis)}">Visa i trädet</button> <button type="button" class="tyst" data-angra="${esc(id)}">Ångra</button>`;
  } catch (fel) {
    if (fel?.utloggad) { $("status").innerHTML = 'Du har loggats ut. <a href="/">Logga in igen</a>, det du skrev finns kvar i formuläret.'; return; }
    if (fel?.code === "invalid_argument") { lager.lage = "läsa"; visaLage(); }
    const text = skickatext(t); $("utkast").textContent = text; $("utkast").hidden = false;
    try { await navigator.clipboard.writeText(text); $("status").textContent = "Det gick inte att spara härifrån. Texten är kopierad, så klistra in den i ett meddelande till Henri."; } catch { $("status").textContent = "Det gick inte att spara härifrån. Kopiera texten här under och skicka den till Henri."; }
  } finally { $("b-spara").disabled = false; }
});
$("status").onclick = async e => { const s = e.target.closest("[data-visa]"), a = e.target.closest("[data-angra]"); if (s) visaITradet(s.dataset.visa); if (a) { try { await lager.bort(a.dataset.angra); nyaTillagg(tillagg.filter(t => t.id !== a.dataset.angra)); $("status").textContent = "Borttaget igen."; } catch { $("status").textContent = "Det gick inte att ta bort just nu."; } } };
// Ta bort ett tillägg: första trycket frågar, andra trycket tar bort
const taBort = async k => {
  const id = k.dataset.bort, person = P[id]; if (person && tillagg.some(t => t.id !== id && [t.till, t.andra, t.person].includes(id))) { $("r-status").textContent = `Andra tillägg hör ihop med ${fornamn(person)}. Ta bort dem först.`; return; }
  if (!k.dataset.fraga) { k.dataset.fraga = 1; k.textContent = "Tryck igen för att ta bort"; return; }
  try { await lager.bort(id); $("ruta").close(); nyaTillagg(tillagg.filter(t => t.id !== id)); } catch { $("r-status").textContent = "Det gick inte att ta bort. Du kanske bara har rätt att läsa."; }
};
$("datum").textContent = "Uppdaterad " + new Date(D.uppdaterad + "T12:00").toLocaleDateString("sv-SE", {day:"numeric", month:"long", year:"numeric"}) + ".";

// ---------- Namnen i sidans löptext ----------
// index.html har neutrala ord, och här byts de mot namnen på paret i mitten när de finns
if (PRIVATA_NAMN) for (const [k, n] of [["mitt", fornamn(P[MITT])], ["mitthel", P[MITT].namn.split(",")[0]], ["make", fornamn(P[MAKE])], ["bok", GRUND.boktitel]]) document.querySelectorAll(`[data-namn=${k}]`).forEach(e => e.textContent = n);

// ---------- Rita allt ----------
const allt = () => { ritaFilter(); ritaTal(); ritaBage(); ritaTrad(); ritaKarta(); ritaLista(); ritaSlut(); fyllVal(); visaFalt(); };
allt();
try { const s = JSON.parse(localStorage.getItem("bidrag") || "{}"); falt.forEach(f => { if (s[f] != null && s[f] !== "") $(f).value = s[f]; }); if ($("b-person").selectedIndex < 0) $("b-person").value = ""; if ($("b-till").selectedIndex < 0) $("b-till").value = ""; visaFalt(); } catch {}
centrera();
const ro = new ResizeObserver(() => { ritaBage(); }); ro.observe($("start"));
}
