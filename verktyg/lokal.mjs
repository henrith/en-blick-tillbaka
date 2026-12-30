// Provkör den lösenordsskyddade versionen på den egna datorn: node verktyg/lokal.mjs
// Lösenordet är "prov prov prov" och tilläggen sparas i en tillfällig fil, aldrig på riktigt.
import http from "node:http";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.chdir(new URL("../webb/", import.meta.url).pathname.split("/").map(decodeURIComponent).join("/"));
// Kopierar över det som redan finns utan att ta bort det först, så att två provservrar kan starta samtidigt
for (const m of ["", "bilder/"]) { mkdirSync("skyddat/" + m, { recursive: true }); for (const f of readdirSync("../site/" + m, { withFileTypes: true })) if (f.isFile()) copyFileSync("../site/" + m + f.name, "skyddat/" + m + f.name); }
const { gorAvtryck } = await import("../webb/lib/las.js"), { bytLagring } = await import("../webb/lib/tillagg.js"), fn = await import("../webb/api/sida.js");
if (!process.env.UTAN_LOSENORD) process.env.FAMILJELOSENORD = gorAvtryck("prov prov prov");
const fil = process.env.PROVFIL || join(tmpdir(), "slakt-prov.json"); let version = 0;
bytLagring({ async las() { const e = version; await new Promise(r => setTimeout(r, 5)); return { data: existsSync(fil) ? JSON.parse(readFileSync(fil, "utf8")) : {}, etag: e }; }, async skriv(d, e) { if (e !== version) return false; version++; writeFileSync(fil, JSON.stringify(d)); return true; } });
const port = Number(process.env.PORT) || 8348;
http.createServer(async (q, s) => {
  const delar = []; for await (const d of q) delar.push(d);
  const u = new URL(q.url, `http://${q.headers.host}`), vag = u.pathname.slice(1); if (!u.pathname.startsWith("/api/sida")) { u.pathname = "/api/sida"; u.searchParams.append("vag", vag); }
  const r = new Request(u, { method: q.method, headers: q.headers, body: ["GET", "HEAD"].includes(q.method) ? undefined : Buffer.concat(delar) }), f = fn[q.method], a = f ? await f(r) : new Response(null, { status: 405 });
  s.writeHead(a.status, Object.fromEntries(a.headers)); s.end(Buffer.from(await a.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log("http://localhost:" + port));
