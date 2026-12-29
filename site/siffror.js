// Släkten i siffror. Allt räknas fram ur trädet när sidan ritas, så siffrorna följer med när någon fyller på.
// Funktionerna kommer från sida.js, som måste laddas först.
"use strict";
{
const {$, esc, GRUND, MITT, MAKE, PLATSER, upp, fodd, dod, fodort, fodplats, kart, nar, levnad, sista, folkVid, antalLed, platslank, barnTill, fornamn, enligt, visa, nu} = window.SLAKTVERK;
let P, ORT, ANOR, alla; // hämtas på nytt varje gång siffrorna ritas
const MANAD = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const NU = new Date().getFullYear(), HALV = 50;
const snitt = l => l.reduce((a, b) => a + b, 0) / l.length;
const tal = (x, d = 1) => x.toLocaleString("sv-SE", {maximumFractionDigits:d});
const period = ar => Math.floor(ar / HALV) * HALV, periodnamn = a => a + HALV > NU ? `från ${a}` : `${a}–${String(a + HALV - 1).slice(2)}`;
const grupper = (l, ar) => { const g = new Map(); for (const x of l) { const k = period(ar(x)); g.has(k) ? g.get(k).push(x) : g.set(k, [x]); } return [...g].sort((a, b) => a[0] - b[0]); };
const knapp = (p, t = p.namn) => `<button type="button" class="lank" data-id="${esc(p.id)}">${esc(t)}</button>`;
const stor = t => t[0].toUpperCase() + t.slice(1);
const rakneord = n => ["noll", "en", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio", "elva", "tolv"][n] ?? String(n);
const uppraknat = l => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} och ${l.at(-1)}`;

// ---------- Datum och ålder ----------
const dag = u => { const m = u?.text.match(/(\d{1,2}) (januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\)? (\d{4})/i); return m ? {ar:+m[3], man:MANAD.indexOf(m[2].toLowerCase()), dag:+m[1]} : null; };
const fulla = (a, b) => b.ar - a.ar - (b.man < a.man || (b.man === a.man && b.dag < a.dag) ? 1 : 0); // hela år mellan två datum
const decimal = d => d.ar + (d.man + (d.dag - .5) / 31) / 12;
const spann = u => { const d = dag(u), tva = u.text.match(/(\d{4}) eller (\d{4})/); return d ? [decimal(d), decimal(d)] : tva ? [+tva[1], +tva[2] + .99] : [u.ar, u.ar + .99]; }; // bara ett årtal: någon gång under året
const mellan = (a, b) => { if (!a?.ar || !b?.ar) return null; const x = dag(a), y = dag(b); if (x && y) return {n:fulla(x, y), t:`${fulla(x, y)} år`};
  const [a0, a1] = spann(a), [b0, b1] = spann(b), lo = Math.floor(b0 - a1), hi = Math.floor(b1 - a0), n = (lo + hi) / 2; return {n, t:lo === hi ? `${lo} år` : hi - lo > 1 || /omkring|mellan|före |efter /.test(a.text + b.text) ? `omkring ${Math.round(n)} år` : `${lo} eller ${hi} år`}; };
// Hur gammal blev personen? Hela datum räcker, annars gäller åldern som källan anger, annars skillnaden mellan årtalen.
const alder = p => {
  if (p.levande) return null; const f = upp(p, "född"), d = upp(p, "död"); if (!f?.ar || !d?.ar) return null;
  if (dag(f) && dag(d)) return mellan(f, d);
  const t = p.uppgifter.filter(u => u.typ === "död").map(u => u.text).join(" "), sagt = t.match(/(nästan |skulle ha fyllt )?(\d{1,3})( år|, alltså)/), n = sagt && sagt[2] - (sagt[1] ? 1 : 0);
  return sagt && Math.abs(d.ar - f.ar - n) < 3 ? {n, t:`${n} år`} : mellan(f, d); // siffran kan handla om någon annan, till exempel ett barn
};
// Åren då vi vet att personen levde: från den första uppgiften till den sista
const levnadsar = p => {
  const a = p.uppgifter.filter(u => ["född", "död", "gift", "bodde", "levde"].includes(u.typ) && !/^(född|var med)/i.test(u.text)).flatMap(u => [u.ar, ...(u.text.match(/\b(1[5-9]|20)\d\d\b/g) || []).map(Number)]).filter(Boolean);
  const f = fodd(p), d = dod(p), barn = barnTill(p.id).map(fodd).filter(Boolean); if (f) a.push(f); a.push(...barn);
  if (!a.length) return null; return [f ?? Math.min(...a), p.levande ? NU : d ?? Math.max(...a)];
};
const vigsel = (p, q) => { const g = [...p.uppgifter, ...q.uppgifter].filter(u => u.typ === "gift" && u.ar), n = x => fornamn(x).slice(0, 3), r = g.filter(u => u.text.includes(n(p)) || u.text.includes(n(q))); return (r.length ? r : p.makar.length === 1 && q.makar.length === 1 ? g : []).sort((a, b) => !!dag(b) - !!dag(a))[0]; };

// ---------- Ritverktyg ----------
const SVG = (w, h, inre, etikett, extra = "") => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(etikett)}" ${extra}>${inre}</svg>`;
const bredd = id => Math.max(280, Math.floor($(id).clientWidth));
const text = (x, y, t, k = "", extra = "") => `<text x="${x}" y="${y}" class="${k}" ${extra}>${esc(t)}</text>`;
const TABELL = {}, tabell = (id, rubrik, huvud, rader) => { TABELL[id] = () => `<div class="scroll"><table><thead><tr>${huvud.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rader().map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const d = $(id); d.innerHTML = `<summary>${rubrik}</summary>${d.open ? TABELL[id]() : ""}`; };

// Prickdiagram: varje prick är en person eller ett par. Fyllda och öppna prickar skiljer två grupper åt utan nya färger.
const LAGEN = {};
const ritaPrickar = (id, {punkter, y0, y1, steg, enhet, etikett, h, strack, namnge = []}) => {
  const w = bredd(id), smal = w < 560, V = 34, H = 12, T = 22, B = 30, a0 = Math.floor((Math.min(...punkter.map(p => p.x)) - 4) / 50) * 50, a1 = Math.ceil((Math.max(...punkter.map(p => p.x)) + 4) / 50) * 50;
  const X = a => V + (a - a0) / (a1 - a0) * (w - V - H), Y = v => T + (y1 - v) / (y1 - y0) * (h - T - B); let s = "";
  for (let v = y0; v <= y1; v += steg) s += `<line x1="${V}" x2="${w - H}" y1="${Y(v)}" y2="${Y(v)}" class="stodlinje"/>${text(V - 8, Y(v) + 4, v, "axel", 'text-anchor="end"')}`;
  for (let a = a0; a <= a1; a += smal ? 100 : 50) s += text(X(a), h - 8, a, "axel", `text-anchor="${a === a1 ? "end" : "middle"}"`);
  // Prickar som hamnar på varandra flyttas lite i höjdled
  const lagda = []; for (const p of [...punkter].sort((a, b) => a.x - b.x || a.y - b.y)) { const x = X(p.x); let y = Y(p.y); if (p.glid) for (const d of [0, -8, 8, -16, 16]) { y = Y(p.y) + d; if (!lagda.some(q => Math.hypot(q.px - x, q.py - y) < 9)) break; } lagda.push({...p, px:x, py:y}); }
  const streck = strack.map(m => ({x0:X(m.a) + 3, x1:X(Math.min(a1, m.a + HALV)) - 3, y:Y(m.v), t:tal(m.v, enhet === "år" ? 0 : 1)}));
  s += streck.map(m => `<line x1="${m.x0}" x2="${m.x1}" y1="${m.y}" y2="${m.y}" class="snitt"/>`).join("") + lagda.map(p => `<circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="${p.fylld ? 4.5 : 4}" class="${p.fylld ? "full" : "tom"}"/>`).join("") + streck.map(m => text((m.x0 + m.x1) / 2, m.y - 9, m.t, "snittal", 'text-anchor="middle"')).join("");
  for (const n of namnge) { const p = lagda.find(q => q.id === n.id); if (!p || smal) continue; const hoger = p.px < w - 210; s += text(p.px + (hoger ? 10 : -10), p.py + 4, n.t, "namnt", `text-anchor="${hoger ? "start" : "end"}"`); }
  $(id).innerHTML = SVG(w, h, s + '<circle class="vald" r="8" style="display:none"/>', etikett, 'tabindex="0"'); LAGEN[id] = {lagda, i:-1};
};
const tips = $("siffertips");
const pekaUt = (id, i) => { const L = LAGEN[id], p = L.lagda[i], svg = $(id).firstElementChild, v = svg.querySelector(".vald"); L.i = p ? i : -1; v.style.display = p ? "" : "none";
  if (!p) { tips.hidden = true; return; }
  v.setAttribute("cx", p.px); v.setAttribute("cy", p.py); tips.innerHTML = `<b>${esc(p.rubrik)}</b><span>${esc(p.rad)}</span>`; tips.hidden = false;
  const r = svg.getBoundingClientRect(), hem = tips.offsetParent.getBoundingClientRect(), x = r.left - hem.left + p.px, y = r.top - hem.top + p.py;
  tips.style.left = `${Math.max(8, Math.min(hem.width - tips.offsetWidth - 8, x - tips.offsetWidth / 2))}px`; tips.style.top = `${y - tips.offsetHeight - 14}px`; };
for (const id of ["sf-alder", "sf-barn"]) {
  const el = $(id), narmast = e => { const L = LAGEN[id], r = el.firstElementChild.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = -1, bd = 26; L.lagda.forEach((p, i) => { const d = Math.hypot(p.px - x, p.py - y); if (d < bd) { bd = d; b = i; } }); return b; };
  el.addEventListener("pointermove", e => { if (e.pointerType !== "touch") pekaUt(id, narmast(e)); });
  el.addEventListener("pointerleave", () => pekaUt(id, -1));
  el.addEventListener("click", e => { const i = narmast(e); if (i >= 0) { pekaUt(id, -1); visa(LAGEN[id].lagda[i].id); } });
  el.addEventListener("focusout", () => pekaUt(id, -1));
  el.addEventListener("keydown", e => { const L = LAGEN[id], d = {ArrowRight:1, ArrowLeft:-1}[e.key]; if (d) { e.preventDefault(); pekaUt(id, L.i < 0 ? (d > 0 ? 0 : L.lagda.length - 1) : (L.i + d + L.lagda.length) % L.lagda.length); } else if (e.key === "Enter" && L.i >= 0) visa(L.lagda[L.i].id); else if (e.key === "Escape") pekaUt(id, -1); });
}

// Liggande staplar med namnet till vänster och värdet efter stapeln
const staplar = (id, rader, max, etikett, vb = 150) => {
  const w = bredd(id), R = 32, V = Math.min(vb, w * .42), H = 78, X = v => v / max * (w - V - H);
  $(id).innerHTML = SVG(w, rader.length * R + 4, rader.map((r, i) => { const y = i * R + 6, l = Math.max(r.v ? 2 : 0, X(r.v)), k = Math.min(4, l);
    return `<g>${r.tips ? `<title>${esc(r.tips)}</title>` : ""}<rect x="0" y="${i * R}" width="${w}" height="${R}" fill="transparent"/>${text(V - 10, y + 15, r.namn, "radnamn", 'text-anchor="end"')}${l ? `<path d="M${V} ${y}h${l - k}a${k} ${k} 0 0 1 ${k} ${k}v${20 - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${k - l}z" class="stapel"/>` : ""}${text(V + l + 8, y + 15, r.t, "varde")}</g>`; }).join("") + `<line x1="${V}" x2="${V}" y1="0" y2="${rader.length * R + 4}" class="baslinje"/>`, etikett);
};

// ---------- 1. Hur gamla de blev ----------
const ritaAlder = () => {
  const l = alla.map(p => ({p, a:alder(p), f:fodd(p)})).filter(x => x.a), g = grupper(l, x => x.f), topp = [...l].sort((a, b) => b.a.n - a.a.n);
  $("sf-alder-t").textContent = `De ${l.length} som vi har både födelseår och dödsår för blev i snitt ${tal(snitt(l.map(x => x.a.n)), 0)} år. Fyllda prickar är män och öppna är kvinnor. Strecken är snittet för dem som föddes under varje halvsekel.`;
  ritaPrickar("sf-alder", {h:400, y0:0, y1:100, steg:25, enhet:"år", etikett:`Ålder vid döden efter födelseår för ${l.length} personer`, namnge:[{id:topp[0].p.id, t:`${topp[0].p.namn.split(" ")[0]}, ${topp[0].a.t}`}],
    punkter:l.map(x => ({x:x.f, y:x.a.n, id:x.p.id, fylld:x.p.kon === "M", rubrik:x.p.namn, rad:`${levnad(x.p)}, blev ${x.a.t}`})), strack:g.filter(([, v]) => v.length >= 5).map(([a, v]) => ({a, v:snitt(v.map(x => x.a.n))}))});
  tabell("sf-alder-tab", "Snittet för varje halvsekel, och alla personer", ["Född", "Ålder", "Person"], () => [...g.map(([a, v]) => { const k = s => v.filter(x => x.p.kon === s).map(x => x.a.n), m = k("M"), q = k("K"); return [periodnamn(a), `snitt ${tal(snitt(v.map(x => x.a.n)), 0)} år`, `${v.length} personer${m.length > 2 && q.length > 2 ? `, männen ${tal(snitt(m), 0)} år och kvinnorna ${tal(snitt(q), 0)} år` : ""}`]; }), ...topp.map(x => [x.f, x.a.t, knapp(x.p)])]);
  return {l, topp};
};

// ---------- 2. Hur många barn de fick ----------
const barnpar = () => {
  const ut = new Map(), nyckel = (a, b) => a + "+" + b;
  for (const [far, mor, n, hela] of GRUND.barn || []) if (P[far] && P[mor]) ut.set(nyckel(far, mor), {far:P[far], mor:P[mor], n, hela});
  // Par vars barn står i trädet: bokens familjer och det som släkten fyller i. Med ett enda känt barn vet vi oftast inte om det fanns fler.
  const raka = new Set([...ANOR, MITT, MAKE]); for (const p of alla) { if (!p.far || !p.mor || !raka.has(p.far) || !raka.has(p.mor) || !P[p.far] || !P[p.mor]) continue; const k = nyckel(p.far, p.mor), n = alla.filter(b => b.far === p.far && b.mor === p.mor).length, x = ut.get(k);
    if (x) { if (n > x.n) x.n = n; } else if (n > 1) ut.set(k, {far:P[p.far], mor:P[p.mor], n, hela:P[p.far].lager.includes("bok") && P[p.mor].lager.includes("bok")}); }
  return [...ut.values()].map(x => { const forst = barnTill(x.mor.id).filter(b => b.far === x.far.id).map(fodd).find(Boolean); return {...x, ar:fodd(x.mor) ?? fodd(x.far) ?? (forst ? forst - 30 : null)}; });
};
const ritaBarn = () => {
  const l = barnpar(), med = l.filter(x => x.ar), g = grupper(med, x => x.ar), hela = l.filter(x => x.hela), topp = [...l].sort((a, b) => b.n - a.n || b.hela - a.hela), namn = x => `${x.mor.namn} och ${x.far.namn}`, antal = x => `${x.hela ? "" : "minst "}${x.n} barn`;
  $("sf-barn-t").textContent = `Vi känner till hur stor barnaskaran var hos ${l.length} par, och snittet är ${tal(snitt(l.map(x => x.n)))} barn. Fyllda prickar är par där källan anger alla barnen. Öppna prickar är räknade i husförhörslängden, där de som dog små eller hade flyttat ofta saknas.`;
  $("sf-barn-n").textContent = `Det verkliga snittet var alltså högre. Hos de ${hela.length} par där hela syskonskaran är känd är det ${tal(snitt(hela.map(x => x.n)))} barn.`;
  ritaPrickar("sf-barn", {h:380, y0:0, y1:Math.max(14, topp[0].n + 1), steg:2, enhet:"barn", etikett:`Antal barn per par efter moderns födelseår för ${med.length} par`, namnge:topp.slice(0, 2).map(x => ({id:x.mor.id, t:`${x.mor.tilltal || x.mor.namn.split(" ")[0]} och ${x.far.namn.split(" ").slice(0, 2).join(" ")}, ${x.n} barn`})),
    punkter:med.map(x => ({x:x.ar, y:x.n, id:x.mor.id, fylld:x.hela, glid:true, rubrik:namn(x), rad:`${stor(antal(x))}, hon född ${fodd(x.mor) ? nar(upp(x.mor, "född")) : "omkring " + x.ar}`})), strack:g.filter(([, v]) => v.length >= 3).map(([a, v]) => ({a, v:snitt(v.map(x => x.n))}))});
  tabell("sf-barn-tab", "Snittet för varje halvsekel, och alla par", ["Modern född", "Barn", "Par"], () => [...g.map(([a, v]) => [periodnamn(a), `snitt ${tal(snitt(v.map(x => x.n)))}`, `${v.length} par`]), ...topp.map(x => [x.ar ?? "okänt", antal(x), `${knapp(x.mor)} och ${knapp(x.far)}`])]);
  return topp;
};

// ---------- 3. Rekordboken ----------
// Från och till, i decimalår. Utan exakt datum räknas bara de regenter som personen säkert hann med.
const REGENT = [["Gustav II Adolf", 1611.83, 1632.85], ["Kristina", 1632.85, 1654.43], ["Karl X Gustav", 1654.43, 1660.12], ["Karl XI", 1660.12, 1697.26], ["Karl XII", 1697.26, 1718.92], ["Ulrika Eleonora", 1718.93, 1720.16], ["Fredrik I", 1720.23, 1751.23], ["Adolf Fredrik", 1751.23, 1771.12], ["Gustav III", 1771.12, 1792.24], ["Gustav IV Adolf", 1792.24, 1809.24], ["Karl XIII", 1809.43, 1818.1], ["Karl XIV Johan", 1818.1, 1844.19], ["Oscar I", 1844.19, 1859.52], ["Karl XV", 1859.52, 1872.72], ["Oscar II", 1872.72, 1907.94], ["Gustaf V", 1907.94, 1950.83], ["Gustaf VI Adolf", 1950.83, 1973.71], ["Carl XVI Gustaf", 1973.71, 9999]];
const regenter = p => { const f = upp(p, "född"), d = upp(p, "död"); if (p.levande || !f?.ar || !d?.ar) return []; const a = spann(f)[1], b = spann(d)[0]; return REGENT.filter(([, x, y]) => x < b && y > a).map(r => r[0]); };
const avstand = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const platserITradet = () => { const n = {}; const ga = (id, g) => { if (g > 16) return; for (const x of [P[id].far, P[id].mor]) if (P[x]) { (n[x] ??= []).push(g); ga(x, g + 1); } }; ga(MITT, 1); ga(MAKE, 1); return n; }; // hur många gånger varje ana står i trädet, och i vilket led
const ritaRekord = (aldrar, par, rutor) => {
  const doda = alla.filter(p => !p.levande), r = [], till = (rubrik, varde, vem, mer = "") => r.push(`<li><h4>${rubrik}</h4><p class="varde">${varde}</p><p>${vem}</p>${mer ? `<p class="liten">${mer}</p>` : ""}</li>`);
  const tidig = doda.filter(fodd).sort((a, b) => fodd(a) - fodd(b)), aldre = doda.filter(p => !fodd(p)).map(p => ({p, b:barnTill(p.id).find(fodd)})).filter(x => x.b && fodd(x.b) < fodd(tidig[0]) + 16).sort((a, b) => fodd(a.b) - fodd(b.b))[0];
  till("Äldsta släktingen", `född ${nar(upp(tidig[0], "född"))}`, knapp(tidig[0]), `Tätt följd av ${uppraknat(tidig.slice(1, 3).map(p => `${knapp(p)} (${nar(upp(p, "född"))})`))}.${aldre ? ` Ännu äldre är ${knapp(aldre.p)}, ${enligt(aldre.p, "pappa", "mamma", "förälder")} till ${knapp(aldre.b)}, men där är födelseåret okänt.` : ""}`);
  const [forst, ...efter] = aldrar; till("Längsta livet", forst.a.t, knapp(forst.p), `Sedan ${uppraknat(efter.slice(0, 3).map(x => `${knapp(x.p)} (${x.a.t})`))}.`);
  const b = par[0], ar = barnTill(b.mor.id).filter(x => x.far === b.far.id).map(fodd).filter(Boolean); till("Flest barn", `${b.n} barn`, `${knapp(b.mor)} och ${knapp(b.far)}`, ar.length === b.n ? `Födda ${Math.min(...ar)} till ${Math.max(...ar)}, alltså på ${Math.max(...ar) - Math.min(...ar)} år. Tvåa: ${knapp(par[1].mor)} och ${knapp(par[1].far)} med ${par[1].n}.` : "");
  const aktenskap = doda.filter(p => p.kon === "M").flatMap(p => p.makar.map(i => P[i]).filter(q => q && !q.levande).map(q => { const v = vigsel(p, q), s = [p, q].map(x => upp(x, "död")).filter(u => u?.ar); if (!v || s.length < 2) return null; const slut = s.sort((a, b) => a.ar - b.ar)[0]; return {p, q, v, l:mellan(v, slut)}; })).filter(x => x?.l).sort((a, b) => b.l.n - a.l.n);
  if (aktenskap[1]) till("Längsta äktenskapet", aktenskap[0].l.t, `${knapp(aktenskap[0].q)} och ${knapp(aktenskap[0].p)}`, `Gifta ${nar(aktenskap[0].v)}. Tvåa: ${knapp(aktenskap[1].q)} och ${knapp(aktenskap[1].p)}, ${aktenskap[1].l.t}, gifta ${nar(aktenskap[1].v)}.`);
  const foralder = k => doda.filter(p => p.kon === k && upp(p, "född")?.ar).flatMap(p => barnTill(p.id).filter(fodd).map(x => ({p, x, a:mellan(upp(p, "född"), upp(x, "född"))}))).sort((a, b) => b.a.n - a.a.n)[0], pa = foralder("M"), ma = foralder("K");
  till("Äldsta nyblivna pappan", pa.a.t, knapp(pa.p), `${pa.x.levande ? "Barnet" : knapp(pa.x)} föddes ${fodd(pa.x)}. Äldsta mamman är ${knapp(ma.p)}, ${ma.a.t} när ${ma.x.levande ? "barnet" : knapp(ma.x)} föddes ${fodd(ma.x)}.`);
  const vikt = p => (p.status === "belagt" ? 2 : 0) + (dag(upp(p, "född")) ? 1 : 0), kung = doda.map(p => ({p, k:regenter(p)})).sort((a, b) => b.k.length - a.k.length || vikt(b.p) - vikt(a.p)), lika = kung.filter(x => x.k.length === kung[0].k.length); till("Flest regenter", `${kung[0].k.length} regenter`, knapp(kung[0].p), `${levnad(kung[0].p)}: ${uppraknat(kung[0].k)}.${lika.length > 1 ? ` ${stor(rakneord(lika.length - 1))} till hann med lika många.` : ""}`);
  const bort = doda.flatMap(p => { const h = ORT[fodplats(p)]; return !h ? [] : p.uppgifter.filter(u => ["bodde", "död"].includes(u.typ) && ORT[kart(u)]).map(u => ({p, u, km:avstand(h, ORT[kart(u)])})); }).sort((a, b) => b.km - a.km), langst = bort[0];
  if (langst) { const v = [...new Set(bort.filter(x => Math.abs(x.km - langst.km) < 1).map(x => x.p))]; till("Längst hemifrån", `${tal(Math.round(langst.km / 100) * 100, 0)} km`, uppraknat(v.map(p => knapp(p))), `Från ${esc(fodplats(langst.p).split(",")[0])} till ${esc(kart(langst.u))}.`); }
  const hem = PLATSER.filter(s => !["kyrka", "annat"].includes(s.typ)).map(s => { const f = folkVid(s).filter(x => x.u.some(u => s.orter.includes(u.ort))); return {s, n:f.length, led:antalLed(f)}; }).sort((a, b) => b.led - a.led || b.n - a.n);
  if (hem[0]?.led > 2) till("Mest hemkär", `${rakneord(hem[0].led)} led`, platslank(hem[0].s), `${hem[0].n} släktingar på samma ställe.${hem[1].led === hem[0].led ? ` ${uppraknat(hem.filter(x => x.led === hem[0].led).slice(1).map(x => platslank(x.s)))} kommer upp i lika många led.` : ""}`);
  const fler = Object.entries(rutor).sort((a, b) => b[1].length - a[1].length), n = fler.filter(x => x[1].length > 1).length;
  if (n) till("Flest platser i trädet", `${rakneord(fler[0][1].length)} rutor`, knapp(P[fler[0][0]]), `${n} förfäder står på mer än ett ställe, eftersom grenar av släkten har gift ihop sig igen längre fram.`);
  const last = [...doda].sort((a, b) => b.kallor.length - a.kallor.length)[0]; till("Mest eftersökt", `${last.kallor.length} källor`, knapp(last), "Så många sidor i arkivet har lästs för en enda person.");
  const tv = doda.filter(p => /\bvar tvilling\b/i.test(p.anm || "") || p.uppgifter.some(u => u.typ === "född" && /\btvilling\b/i.test(u.text)));
  if (tv.length) till("Tvillingar", rakneord(tv.length), uppraknat(tv.map(p => `${knapp(p)} (${nar(upp(p, "född"))})`)), "Så många i trädet föddes som tvilling, vad vi vet.");
  const summa = Math.round(aldrar.reduce((a, x) => a + x.a.n, 0)), fk = summa - NU;
  if (fk > 0) till("Alla liv efter varandra", `${tal(Math.round(summa / 10) * 10, 0)} år`, `${aldrar.length} personer`, `Räknat bakåt från i dag hamnar man omkring ${tal(Math.round(fk / 100) * 100, 0)} före Kristus${fk > 1700 ? ", på stenåldern" : ""}.`);
  $("sf-rekord").innerHTML = r.join("");
};

// ---------- 4. Vem levde när? ----------
const HANDE = [[1628, "Vasa sjönk"], [1658, "Karl X Gustav gick över isen på Bälten"], [1697, "slottet Tre Kronor brann"], [1709, "slaget vid Poltava stod"], [1718, "Karl XII sköts"], [1753, "Sverige hoppade över elva dagar i almanackan"], [1792, "Gustav III sköts på maskeraden"], [1809, "Sverige förlorade Finland"], [1842, "folkskolan infördes"], [1868, "nödåren var som värst"], [1912, "Titanic sjönk"], [1921, "kvinnor röstade i sitt första riksdagsval"], [1945, "andra världskriget tog slut"], [1967, "det blev högertrafik"]];
let nuAr = 1709, LIV = [];
const ritaAret = () => {
  const l = LIV.filter(x => x.a[0] <= nuAr && x.a[1] >= nuAr), med = l.filter(x => fodd(x.p)).sort((a, b) => fodd(a.p) - fodd(b.p)), al = x => { const n = nuAr - fodd(x.p); return n ? `${nuAr === NU ? "fyller" : "fyllde"} ${n}` : "föddes samma år"; }, h = HANDE.find(x => x[0] === nuAr), nu = nuAr === NU, var_ = nu ? "är" : "var";
  $("sf-nar-rubrik").innerHTML = `<b>${nuAr}</b> ${nu ? "i dag" : h ? `när ${esc(h[1])}` : ""}`;
  $("sf-nar-t").innerHTML = !l.length ? "Ingen som vi känner till med säkerhet." : `${nu ? `${l.length} av dem i trädet lever.` : `Minst ${l.length} av släkten levde.`}${med.length > 1 ? ` Äldst ${var_} ${knapp(med[0].p)}, som ${al(med[0])}. Yngst ${var_} ${knapp(med.at(-1).p)}, som ${al(med.at(-1))}.` : ""}`;
  tabell("sf-nar-tab", `Alla ${l.length}`, ["Person", "Ålder det året"], () => [...med, ...l.filter(x => !fodd(x.p))].map(x => [knapp(x.p), fodd(x.p) ? nuAr - fodd(x.p) || "nyfödd" : "okänd"])); $("sf-nar-tab").hidden = !l.length;
  document.querySelectorAll("#sf-hande button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ar === nuAr)); $("sf-ar").value = nuAr; $("sf-ar").setAttribute("aria-valuetext", `${nuAr}, ${l.length} personer`); ritaKurva();
};
const ritaKurva = () => {
  const w = bredd("sf-kurva"), h = 190, T = 16, B = 26, a0 = +$("sf-ar").min, X = a => 11 + (a - a0) / (NU - a0) * (w - 22), n = []; for (let a = a0; a <= NU; a++) n.push(LIV.filter(x => x.a[0] <= a && x.a[1] >= a).length); // 11: halva reglagets knapp, så att kurvan och reglaget följs åt
  const max = Math.max(...n), tak = Math.ceil(max / 25) * 25, Y = v => T + (tak - v) / tak * (h - T - B), topp = n.indexOf(max), i = nuAr - a0, pkt = n.map((v, k) => `${X(a0 + k).toFixed(1)} ${Y(v).toFixed(1)}`).join("L"); let s = "";
  for (let v = 0; v <= tak; v += 50) s += `<line x1="0" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" class="${v ? "stodlinje" : "baslinje"}"/>${v ? text(0, Y(v) - 5, v, "axel") : ""}`;
  for (let a = Math.ceil(a0 / 100) * 100; a <= NU; a += 100) s += text(X(a), h - 6, a, "axel", 'text-anchor="middle"');
  s += `<path d="M${X(a0)} ${Y(0)}L${pkt}L${X(NU)} ${Y(0)}Z" class="yta"/><path d="M${pkt}" class="linje"/>${Math.abs(X(nuAr) - X(a0 + topp)) > 110 ? text(X(a0 + topp), Y(max) - 7, `flest ${a0 + topp}: ${max}`, "namnt", 'text-anchor="middle"') : ""}`;
  s += `<line x1="${X(nuAr)}" x2="${X(nuAr)}" y1="${T - 8}" y2="${Y(0)}" class="markor"/><circle cx="${X(nuAr)}" cy="${Y(n[i])}" r="5" class="full"/>${text(Math.max(16, Math.min(w - 16, X(nuAr))) + (X(nuAr) > w - 60 ? -14 : 14), Math.max(T, Y(n[i]) - 8), n[i], "snittal", `text-anchor="${X(nuAr) > w - 60 ? "end" : "start"}"`)}`;
  $("sf-kurva").innerHTML = SVG(w, h, s, `Så många av släkten levde samtidigt, från ${a0} till i dag. Flest var det ${a0 + topp}, ${max} personer.`);
};
const ritaNar = () => { LIV = alla.map(p => ({p, a:levnadsar(p)})).filter(x => x.a); $("sf-ar").max = NU; $("sf-hande").innerHTML = [...HANDE, [NU, "i dag"]].map(([a, t]) => `<button type="button" class="knapp" data-ar="${a}" aria-pressed="false"><b>${a}</b> ${esc(t)}</button>`).join(""); ritaAret(); };
$("sf-ar").addEventListener("input", e => { nuAr = +e.target.value; ritaAret(); });
$("sf-hande").addEventListener("click", e => { const b = e.target.closest("[data-ar]"); if (b) { nuAr = +b.dataset.ar; ritaAret(); } });
$("sf-kurva").addEventListener("pointerdown", e => { const r = $("sf-kurva").getBoundingClientRect(), a0 = +$("sf-ar").min; nuAr = Math.max(a0, Math.min(NU, Math.round(a0 + (e.clientX - r.left - 11) / (r.width - 22) * (NU - a0)))); ritaAret(); });

// ---------- 5. Bröllop ----------
const ritaBrollop = () => {
  const sedda = new Set(), man = Array(12).fill(0); // paret har samma vigsel på varsin sida, den räknas en gång
  for (const p of alla) for (const u of p.uppgifter) { const d = u.typ === "gift" && dag(u); if (!d) continue; const k = i => `${i} ${d.ar} ${d.man} ${d.dag}`; if ([p.id, ...p.makar].some(i => sedda.has(k(i)))) continue; sedda.add(k(p.id)); man[d.man]++; }
  const n = man.reduce((a, b) => a + b), max = Math.max(...man), topp = man.indexOf(max), host = man[9] + man[10] + man[11];
  $("sf-man-t").textContent = `${max} av ${n} bröllop med känt datum hölls i ${MANAD[topp]}, och ${tal(host / n * 100, 0)} procent mellan oktober och december. Då var skörden inne.`;
  const w = bredd("sf-man"), h = 220, B = 26, T = 22, b = Math.min(24, w / 12 - 6), Y = v => (h - B - T) * v / max;
  $("sf-man").innerHTML = SVG(w, h, man.map((v, i) => { const x = (i + .5) * w / 12, H = Y(v), k = Math.min(4, H); return `<g><title>${stor(MANAD[i])}: ${v} bröllop</title><rect x="${i * w / 12}" y="0" width="${w / 12}" height="${h}" fill="transparent"/><path d="M${x - b / 2} ${h - B}v${k - H}a${k} ${k} 0 0 1 ${k} ${-k}h${b - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${H - k}z" class="stapel${v === max ? " topp" : ""}"/>${text(x, h - B - H - 7, v, v === max ? "snittal" : "axel", 'text-anchor="middle"')}${text(x, h - 7, MANAD[i].slice(0, w < 420 ? 1 : 3), "axel", 'text-anchor="middle"')}</g>`; }).join("") + `<line x1="0" x2="${w}" y1="${h - B}" y2="${h - B}" class="baslinje"/>`, `Bröllop per månad: ${man.map((v, i) => `${MANAD[i]} ${v}`).join(", ")}`);
  // Ålder vid det första kända bröllopet
  const l = alla.filter(p => p.kon && !p.levande).map(p => { const g = p.uppgifter.filter(u => u.typ === "gift" && u.ar).sort((a, b) => a.ar - b.ar || !!dag(b) - !!dag(a))[0], a = g && mellan(upp(p, "född"), g); return a ? {p, a, f:fodd(p), ar:g.ar} : null; }).filter(Boolean);
  const g = grupper(l, x => x.f).map(([a, v]) => ({a, k:v.filter(x => x.p.kon === "K").map(x => x.a.n), m:v.filter(x => x.p.kon === "M").map(x => x.a.n)})).filter(x => x.k.length > 2 && x.m.length > 2), sn = k => snitt(l.filter(x => x.p.kon === k).map(x => x.a.n)), aldst = [...l].sort((a, b) => b.a.n - a.a.n)[0];
  const bada = alla.filter(p => p.kon === "M").flatMap(p => p.makar.map(i => P[i]).filter(q => q && fodd(p) && fodd(q)).map(q => fodd(p) - fodd(q))), aldre = bada.filter(d => d > 0).length;
  $("sf-gift-t").innerHTML = `Kvinnorna var i snitt ${tal(sn("K"), 0)} år och männen ${tal(sn("M"), 0)} när de gifte sig första gången som vi vet. Hustrun var äldre än mannen i ${aldre} av ${bada.length} par. Äldst vid altaret var ${knapp(aldst.p)}, ${aldst.a.t}.`;
  const w2 = bredd("sf-gift"), R = 38, V = 76, X = v => V + (v - 18) / (36 - 18) * (w2 - V - 34), H2 = g.length * R + 26; let s = "";
  for (let v = 20; v <= 35; v += 5) s += `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="${H2 - 24}" class="stodlinje"/>${text(X(v), H2 - 6, `${v} år`, "axel", 'text-anchor="middle"')}`;
  s += g.map((x, i) => { const y = i * R + 20, k = snitt(x.k), m = snitt(x.m); return `<g><title>Födda ${periodnamn(x.a)}: kvinnor ${tal(k)} år (${x.k.length}), män ${tal(m)} år (${x.m.length})</title><rect x="0" y="${y - 18}" width="${w2}" height="${R}" fill="transparent"/>${text(0, y + 5, periodnamn(x.a), "radnamn")}<line x1="${X(k)}" x2="${X(m)}" y1="${y}" y2="${y}" class="stang"/><circle cx="${X(k)}" cy="${y}" r="5" class="tom"/><circle cx="${X(m)}" cy="${y}" r="5.5" class="full"/>${text(X(k) - 11, y + 5, tal(k, 0), "varde", 'text-anchor="end"')}${text(X(m) + 11, y + 5, tal(m, 0), "varde")}</g>`; }).join("");
  $("sf-gift").innerHTML = SVG(w2, H2, s, `Snittålder vid bröllopet efter födelseår: ${g.map(x => `${periodnamn(x.a)} kvinnor ${tal(snitt(x.k), 0)}, män ${tal(snitt(x.m), 0)}`).join("; ")}`);
};

// ---------- 6. Namnen ----------
const SAMMA = {M:["Olof Olov Ola Olaus", "Per Pehr Peter Peder Petter Pär", "Erik Eric", "Johan Jan Jaen", "Mats Matts", "Karl Carl", "Oskar Oscar", "Tore Thore", "Jakob Jacob", "Gustav Gustaf"], K:["Kerstin Kjerstin Cherstin Stina Kristina Christina", "Karin Carin Catharina Katarina Kajsa Cajsa Caisa", "Brita Britta", "Margareta Margeta Margta Greta Marreta", "Anna Annika", "Elisabet Lisa Lisken", "Maria Marja Maja", "Cecilia Cicilia Sissela Sissla", "Botil Botild", "Ingegerd Ingerd"]};
const ritaNamn = () => {
  const ut = {}, ensam = [];
  for (const k of ["M", "K"]) { const karta = new Map(SAMMA[k].flatMap(r => r.split(" ").map(n => [n, r.split(" ")[0]]))), g = new Map(), former = new Map();
    for (const p of alla) { const n = p.namn.split(/[ ,]/)[0]; if (p.kon !== k || !/^\p{Lu}\p{Ll}+/u.test(n) || /^(Sergeant|Soldat|Hustru)$/.test(n)) continue; const s = karta.get(n) || n; g.has(s) ? g.get(s).push(p) : g.set(s, [p]); (former.get(s) ?? former.set(s, new Set()).get(s)).add(n); }
    const l = [...g].sort((a, b) => b[1].length - a[1].length); ut[k] = {l, n:l.reduce((a, x) => a + x[1].length, 0), former}; ensam.push(...l.filter(x => x[1].length === 1 && !x[1][0].levande && (levnadsar(x[1][0])?.[0] ?? 9999) < 1800).map(x => x[1][0])); }
  const max = Math.max(ut.M.l[0][1].length, ut.K.l[0][1].length), andel = k => ut[k].l[0][1].length / ut[k].n;
  $("sf-namn-t").textContent = `Var ${["", "", "annan", "tredje", "fjärde", "femte", "sjätte", "sjunde"][Math.round(1 / andel("M"))] || "tionde"} man heter ${ut.M.l[0][0]}. Bland kvinnorna leder ${ut.K.l[0][0]} före ${ut.K.l[1][0]}, när olika stavningar och kortformer räknas ihop.`;
  for (const [k, id, vad] of [["K", "sf-namn-k", "Kvinnor"], ["M", "sf-namn-m", "Män"]]) staplar(id, ut[k].l.slice(0, 6).map(([n, p]) => ({namn:n, v:p.length, t:String(p.length), tips:`${n}: ${p.length}. Räknat med ${[...ut[k].former.get(n)].join(", ")}`})), max, `${vad}, vanligaste namnen: ${ut[k].l.slice(0, 6).map(([n, p]) => `${n} ${p.length}`).join(", ")}`, 100);
  $("sf-ensam").innerHTML = ensam.length ? `Före 1800 finns de här namnen bara en gång: ${uppraknat(ensam.sort((a, b) => a.namn.localeCompare(b.namn, "sv")).map(p => knapp(p, p.namn.split(/[ ,]/)[0])))}.` : "";
};

// ---------- 7. Hur långt bort de föddes från sina föräldrar ----------
const ritaFlytt = () => {
  const s = p => { const o = p && fodort(p); return o ? sista(o) : ""; }, l = alla.filter(p => fodd(p) && s(p)).map(p => ({p, f:fodd(p), par:[s(P[p.far]), s(P[p.mor])].filter(Boolean)})).filter(x => x.par.length).map(x => ({...x, hemma:x.par.includes(s(x.p))}));
  const g = grupper(l, x => x.f).filter(([, v]) => v.length > 1), fore = l.filter(x => x.f < 1850), sen = l.filter(x => x.f >= 1950), av = v => v.filter(x => x.hemma).length;
  $("sf-flytt-t").textContent = `Av dem som föddes före 1850 kom ${av(fore)} av ${fore.length} till världen i samma socken som en av sina föräldrar.${sen.length > 2 ? ` Bland dem som är födda efter 1950 är det ${av(sen) ? rakneord(av(sen)) : "ingen"} av ${sen.length}.` : ""}`;
  staplar("sf-flytt", g.map(([a, v]) => ({namn:periodnamn(a), v:av(v) / v.length, t:`${av(v)} av ${v.length}`})), 1, `Andel födda i samma socken som en förälder: ${g.map(([a, v]) => `${periodnamn(a)} ${av(v)} av ${v.length}`).join(", ")}`, 86);
};

// ---------- 8. Kedjan bakåt ----------
// Var och en bodde i samma by som nästa person i raden: Trottorp för de två första, Österhult för resten.
const KEDJA = [["emil"], ["kajsa-helena", "farmor"], ["stina-olofsdotter-1778", "mormor"], ["olof-persson-osterhult", "pappa"], ["kerstin-olofsdotter-osterhult", "mamma"], ["ingegerd-ingesdotter-osterhult", "mamma"]];
const ritaKedja = () => {
  const l = KEDJA.map(([i, vad]) => ({p:P[i], vad, kallas:P[i] && (P[i].namn.split(" ").length === 3 ? P[i].namn.split(" ").slice(0, 2).join(" ") : fornamn(P[i]))})), ok = l.every(x => x.p && fodd(x.p) && dod(x.p)); $("sf-kedja-del").hidden = !ok; if (!ok) return;
  const w = bredd("sf-kedja"), R = 50, a0 = Math.floor((fodd(l.at(-1).p) - 5) / 50) * 50, X = a => (a - a0) / (2000 - a0) * w, h = l.length * R + 26; let s = "";
  for (let a = a0; a <= 2000; a += 50) s += `<line x1="${X(a)}" x2="${X(a)}" y1="0" y2="${h - 24}" class="stodlinje"/>${a % 100 || w < 330 && a % 200 ? "" : text(X(a), h - 6, a, "axel", `text-anchor="${a === 2000 ? "end" : "middle"}"`)}`;
  s += l.map((x, i) => { const f = fodd(x.p), d = dod(x.p), y = i * R, hoger = X(f) > w * .5, n = `${x.p.namn}, ${levnad(x.p)}`; return `<g role="button" tabindex="0" data-id="${esc(x.p.id)}" aria-label="${esc(n)}"><rect x="0" y="${y}" width="${w}" height="${R - 4}" fill="transparent"/><rect x="${X(f)}" y="${y + 24}" width="${X(d) - X(f)}" height="12" rx="4" class="stapel"/>${text(hoger ? X(d) : X(f), y + 17, w < 420 ? `${x.kallas}, ${levnad(x.p)}` : n, "namnt", `text-anchor="${hoger ? "end" : "start"}"`)}</g>`; }).join("");
  $("sf-kedja").innerHTML = SVG(w, h, s, `Sex överlappande liv från ${fodd(l.at(-1).p)} till ${dod(l[0].p)}`).replace('role="img"', 'role="group"');
  const osakra = l.filter(x => x.p.status !== "belagt").map(x => x.kallas);
  $("sf-kedja-t").textContent = `${stor(rakneord(l.length))} personer räcker för att nå från ${fornamn(P[MITT])}s pappa ${fornamn(l[0].p)} till slutet av 1600-talet. ${l.slice(1).map((x, i) => { const fore = l[i], n = mellan(upp(fore.p, "född"), upp(x.p, "död")); return `${i ? fore.kallas : "Han"} var ${n.t} när ${enligt(fore.p, "hans", "hennes", "")} ${x.vad} ${x.kallas} dog`; }).join(". ")}. Var och en bodde i samma by som nästa, så de måste ha känt varandra.${osakra.length ? ` Uppgifterna om ${uppraknat(osakra)} är troliga men inte säkra.` : ""}`;
};

// ---------- 9. Hur mycket av trädet som är hittat ----------
const ritaLed = rutor => {
  const n = []; for (const l of Object.values(rutor)) for (const g of l) n[g] = (n[g] || 0) + 1; const led = n.map((v, g) => ({g, v, av:2 * 2 ** g})).slice(1), hela = led.filter(x => x.v === x.av).length, sista10 = led.at(-1);
  $("sf-led-t").textContent = `De första ${rakneord(hela)} leden är kompletta. Sedan dubblas antalet platser för varje led, och luckorna växer. I led ${sista10.g} finns plats för ${tal(sista10.av)} personer, och vi har hittat ${rakneord(sista10.v)}.`;
  staplar("sf-led", led.map(x => ({namn:x.g === 1 ? "Föräldrar" : x.g === 2 ? "Deras föräldrar" : `Led ${x.g}`, v:x.v / x.av, t:x.v === x.av ? `alla ${x.v}` : `${x.v} av ${tal(x.av)}`, tips:`${tal(x.v / x.av * 100)} procent`})), 1, `Hittade platser i trädet: ${led.map(x => `led ${x.g} ${x.v} av ${x.av}`).join(", ")}`, 122);
};

// ---------- 10. Samma födelsedag ----------
let fdag = [new Date().getMonth(), new Date().getDate()];
const ritaFdag = () => {
  const l = alla.filter(p => !p.levande).map(p => { const u = p.uppgifter.find(u => u.typ === "född" && dag(u) && !/^(döpt|troligen)/i.test(u.text)); return u ? {p, d:dag(u)} : null; }).filter(Boolean), nr = (m, d) => Math.round((Date.UTC(2000, m, d) - Date.UTC(2000, 0, 1)) / 864e5), jag = nr(...fdag), skillnad = x => { const s = nr(x.d.man, x.d.dag) - jag; return ((s + 183 + 366) % 366) - 183; };
  const samma = l.filter(x => skillnad(x) === 0), nara = [...l].sort((a, b) => Math.abs(skillnad(a)) - Math.abs(skillnad(b))).filter(x => skillnad(x)), visa1 = x => `${knapp(x.p)}, född ${x.d.dag} ${MANAD[x.d.man]} ${x.d.ar}`;
  $("sf-fdag-svar").innerHTML = samma.length ? `Med ${uppraknat(samma.map(x => `${knapp(x.p)} (född ${x.d.ar})`))}.` : `Ingen av de ${l.length} med känd födelsedag har just den. Närmast är ${visa1(nara[0])}, och sedan ${visa1(nara[1])}.`;
};
$("sf-manad").innerHTML = MANAD.map((m, i) => `<option value="${i}">${m}</option>`).join("");
const fyllDagar = () => { const n = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][fdag[0]]; fdag[1] = Math.min(fdag[1], n); $("sf-dag").innerHTML = Array.from({length:n}, (_, i) => `<option>${i + 1}</option>`).join(""); $("sf-dag").value = fdag[1]; $("sf-manad").value = fdag[0]; };
$("sf-manad").onchange = e => { fdag[0] = +e.target.value; fyllDagar(); ritaFdag(); };
$("sf-dag").onchange = e => { fdag[1] = +e.target.value; ritaFdag(); };
fyllDagar();

// ---------- Allt ----------
const rita = () => { ({P, ORT, ANOR, alla} = nu()); const rutor = platserITradet(), {topp} = ritaAlder(), par = ritaBarn(); ritaRekord(topp, par, rutor); ritaNar(); ritaBrollop(); ritaNamn(); ritaFlytt(); ritaKedja(); ritaLed(rutor); ritaFdag(); };
$("siffror").addEventListener("toggle", e => { const d = e.target; if (d.open && TABELL[d.id] && !d.querySelector("table")) d.insertAdjacentHTML("beforeend", TABELL[d.id]()); }, true);
window.ritaSiffror = rita; rita();
let forra = $("siffror").clientWidth, ur = 0; new ResizeObserver(() => { const b = $("siffror").clientWidth; if (b === forra) return; forra = b; clearTimeout(ur); ur = setTimeout(rita, 120); }).observe($("siffror"));
}
