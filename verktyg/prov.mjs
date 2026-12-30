// Provar låset, filerna och släktens tillägg på den egna datorn. Kör: npm ci --prefix webb && node verktyg/prov.mjs
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const S = join(tmpdir(), "slakt-");
const start = async (port, env) => { const p = spawn("node", [fileURLToPath(new URL("lokal.mjs", import.meta.url))], { env: { ...process.env, PORT: port, PROVFIL: S + "prov-" + port + ".json", ...env }, stdio: ["ignore", "pipe", "inherit"] }); await new Promise((r, nej) => { p.stdout.once("data", r); p.once("exit", k => nej(new Error("provservern startade inte, kod " + k))); }); return p; };
for (const p of [8351, 8352]) rmSync(S + `prov-${p}.json`, { force: true });
const [A, B] = await Promise.all([start(8351, {}), start(8352, { UTAN_LOSENORD: "1" })]);
let ok = 0, fel = 0; const koll = (n, v, info = "") => { v ? ok++ : fel++; if (!v) console.log("FEL", n, info); };
const H = "http://localhost:8351", O = { Origin: H }, NAMN = /Thunberg|Karlsson|Björkman|SLAKT|ORTLISTA|KARTA|JFIF/;
const g = (v, h = {}, m = {}) => fetch(H + v, { headers: h, redirect: "manual", ...m });
const post = (v, body, h = {}) => g(v, {}, { method: "POST", body, headers: h });
const form = l => new URLSearchParams({ losenord: l }).toString(), F = { "Content-Type": "application/x-www-form-urlencoded", ...O };
try {
  for (const v of ["/", "/index.html", "/forska.html", "/data.js", "/sida.js", "/siffror.js", "/karta.js", "/kartan.js", "/maplibre-gl.mjs", "/orter.js", "/bilder/bom-jan.jpg", "/skyddat/bilder/bom-jan.jpg", "/api/sida?vag=bilder/bom-jan.jpg", "/skyddat/data.js", "/api/tillagg", "/api/sida?vag=data.js", "/api/sida?vag=api/tillagg", "/lib/las.js", "/package.json", "/../skyddat/data.js", "/%2e%2e/skyddat/data.js", "/tillagg.json", "/?vag=data.js"]) {
    const r = await g(v), t = await r.text(); koll("utan lösen " + v, r.status === 401 && !NAMN.test(t), r.status + " " + t.slice(0, 80));
    const u = await fetch("http://localhost:8352" + v), tt = await u.text(); koll("utan inställning " + v, u.status === 503 && !NAMN.test(tt), u.status);
  }
  koll("fel lösenord", (await post("/logga-in", form("fel"), F)).status === 401); koll("tomt lösenord", (await post("/logga-in", form(""), F)).status === 401);
  koll("annan sajt", (await post("/logga-in", form("prov prov prov"), { ...F, Origin: "https://ond.example" })).status === 403); koll("utan origin", (await post("/logga-in", form("prov prov prov"), { "Content-Type": F["Content-Type"] })).status === 403);
  const inne = await post("/logga-in", form("  Prov  prov PROV "), F), sk = inne.headers.get("set-cookie") || ""; koll("rätt lösenord", inne.status === 303 && inne.headers.get("location") === "/" && /HttpOnly; Secure; SameSite=Lax/.test(sk), inne.status + sk);
  const K = sk.split(";")[0], C = { Cookie: K }, J = { ...C, ...O, "Content-Type": "application/json" };
  for (const d of [K.slice(0, -1) + (K.endsWith("0") ? "1" : "0"), K.replace(/=\d/, "=9"), "__Host-slakt=", "__Host-slakt=1.2", "__Host-slakt=9999999999999."]) koll("falsk kaka " + d.slice(0, 24), (await g("/data.js", { Cookie: d })).status === 401);
  for (const [v, re] of [["/", /En blick/], ["/forska.html", /Kopiera prompten/], ["/forska.js", /clipboard/], ["/data.js", /SLAKT/], ["/sida.js", /laddaIn/], ["/siffror.js", /SLAKTVERK/], ["/karta.js", /KARTA/], ["/kartan.js", /slaktkarta/], ["/maplibre-gl.mjs", /MapLibre/], ["/maplibre-gl-worker.mjs", /MapLibre/], ["/maplibre-gl.css", /maplibregl-map/], ["/orter.js", /ORTLISTA/]]) { const r = await g(v, C); koll("inne " + v, r.status === 200 && re.test(await r.text()), r.status); }
  const d1 = await g("/data.js", C), et = d1.headers.get("etag"); koll("304 inne", (await g("/data.js", { ...C, "If-None-Match": et })).status === 304); koll("304 kräver inloggning", (await g("/data.js", { "If-None-Match": et })).status === 401);
  const b1 = await g("/bilder/bom-jan.jpg", C); koll("bild inne", b1.status === 200 && b1.headers.get("content-type") === "image/jpeg" && Buffer.from(await b1.arrayBuffer()).subarray(0, 3).toString("hex") === "ffd8ff", b1.status);
  for (const v of ["/skyddat/data.js", "/package.json", "/constructor", "/__proto__", "/../package.json", "/bilder/finns-inte.jpg", "/bilder", "/bilder/", "/bilder/..%2fdata.js", "/api/sida?vag=bilder/../data.js", "/api/sida?vag=bilder/../../package.json", "/api/sida?vag=bilder/bom-jan.jpg%0a"]) koll("okänd fil " + v, (await g(v, C)).status === 404);
  const sp = (id, data, h = J) => post("/api/tillagg", JSON.stringify({ id, data }), h);
  koll("spara utan kaka", (await sp("tabcdef", { namn: "x" }, { ...O, "Content-Type": "application/json" })).status === 401); koll("spara från annan sajt", (await sp("tabcdef", { namn: "x" }, { ...J, Origin: "https://ond.example" })).status === 403);
  koll("dåligt id", (await sp("__proto__", { namn: "x" })).status === 400); koll("trasig json", (await post("/api/tillagg", "{", J)).status === 400); koll("för långt", (await sp("tabcdef", { text: "x".repeat(21000) })).status === 413);
  const många = await Promise.all(Array.from({ length: 20 }, (_, i) => sp("tprov" + String(i).padStart(3, "0"), { slag: "person", namn: "P" + i, fodd: 1990 + i, elak: "<x>", lat: 999, borttagen: "nu" })));
  const L = (await (await g("/api/tillagg", C)).json()).tillagg, klara = många.filter(r => r.status === 200).length; koll("samtidiga: inget tyst tapp", L.length === klara, L.length + " av " + klara); console.log("20 samtidiga: sparade", klara, ", nekade med fel", 20 - klara);
  koll("städad post", L.length && !("elak" in L[0]) && !("lat" in L[0]) && !("borttagen" in L[0]) && L[0].skapad, JSON.stringify(L[0]));
  const id = L[0].id; await sp(id, { namn: "ÖVERSKRIVEN" }); koll("kan inte skriva över", (await (await g("/api/tillagg", C)).json()).tillagg.find(x => x.id === id).namn !== "ÖVERSKRIVEN");
  const b = await (await post("/api/tillagg", JSON.stringify({ id, bort: true }), J)).json(); koll("ta bort", !b.tillagg.some(x => x.id === id) && b.tillagg.length === L.length - 1);
  // Ändringsloggen: det ångrade finns kvar, går att lägga tillbaka, och det syns vem som gjorde vad
  const api = async b => (await post("/api/tillagg", JSON.stringify(b), J)).json(), hitta = (l, i) => l.find(x => x.id === i);
  koll("ångrat ligger i loggen", hitta(b.borttagna, id)?.borttagen && hitta(b.borttagna, id).borttagenAv === "Släkting" && hitta(b.borttagna, id).namn, JSON.stringify(b.borttagna));
  const ti = await api({ id, tillbaka: true, av: " Moster " }); koll("lägg tillbaka", hitta(ti.tillagg, id)?.aterstalldAv === "Moster" && !hitta(ti.tillagg, id).borttagen && !ti.borttagna.length, JSON.stringify(hitta(ti.tillagg, id)));
  const bo = await api({ id: "tbor00001", data: { person: "x", fodd: 1974, fdag: "05-03", bor: "Lund", borlat: 55.7, borlon: 13.2, tilltal: " Herbert ", tom: "ort", borttagen: "nu", aterstalldAv: "falsk" } }), br = hitta(bo.tillagg, "tbor00001"); koll("bostadsort sparas", br?.bor === "Lund" && br.fodd === 1974 && br.fdag === "05-03" && br.borlat === 55.7 && br.tom === "ort" && br.tilltal === "Herbert" && !("aterstalldAv" in br), JSON.stringify(br));
  const skild = await api({ id: "tskild001", data: { slag: "relation", person: "x", till: "y", rel: "skild", dod: 2020, ddag: "01-02" } }), sr = hitta(skild.tillagg, "tskild001"); koll("relation sparas", sr?.slag === "relation" && sr.person === "x" && sr.till === "y" && sr.rel === "skild" && sr.ddag === "01-02", JSON.stringify(sr));
  const bb = await api({ id: "tbor00001", bort: true, av: "x".repeat(300) }); koll("vem som ångrade", hitta(bb.borttagna, "tbor00001")?.borttagenAv.length === 80); koll("ångra två gånger ändrar inget", hitta((await api({ id: "tbor00001", bort: true, av: "Annan" })).borttagna, "tbor00001").borttagenAv[0] === "x");
  koll("ångrat id kan inte återanvändas", !hitta((await api({ id: "tbor00001", data: { bor: "Kiruna" } })).tillagg, "tbor00001")); koll("okänt id går inte att lägga tillbaka", !hitta((await api({ id: "tfinnsinte", tillbaka: true })).tillagg, "tfinnsinte"));
  koll("ångra utan kaka", (await post("/api/tillagg", JSON.stringify({ id, bort: true }), { ...O, "Content-Type": "application/json" })).status === 401);
  // Mjs-filer måste skickas som javascript, annars vägrar webbläsaren köra dem
  koll("filtyper", /javascript/.test((await g("/maplibre-gl.mjs", C)).headers.get("content-type")) && /css/.test((await g("/maplibre-gl.css", C)).headers.get("content-type")));
  const ut = await post("/logga-ut", "", { ...C, ...O }); koll("logga ut", ut.status === 303 && /Max-Age=0/.test(ut.headers.get("set-cookie")));
  console.log(ok, "ok,", fel, "fel"); process.exitCode = fel ? 1 : 0;
} finally { A.kill(); B.kill(); }
