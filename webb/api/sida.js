// Hela siten går genom den här funktionen. Utan rätt lösenord får man bara se inloggningssidan.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { avtryck, inloggad, nyKaka, rattLosenord, tomKaka } from "../lib/las.js";
import { giltigtId, laggTill, laggTillbaka, lista, taBort } from "../lib/tillagg.js";
import { loginsida } from "../lib/loginsida.js";

const FILER = { "": "index.html", ...Object.fromEntries(["index.html", "forska.html", "forska.js", "sida.js", "siffror.js", "data.js", "kartan.js", "karta.js", "orter.js", "maplibre-gl.mjs", "maplibre-gl-worker.mjs", "maplibre-gl.css"].map(f => [f, f])) };
const TYP = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", jpg: "image/jpeg" };
const BILD = /^bilder\/[a-z0-9-]{1,40}\.jpg$/; // klipp, bomärken och bykartor: bara enkla namn i just den mappen
const SKYDD = {
  "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self'; connect-src 'self' https://tiles.openfreemap.org; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};
const svar = (kropp, status = 200, extra = {}) => new Response(kropp, { status, headers: { ...SKYDD, "Content-Type": TYP.html, ...extra } });
const json = (d, status = 200) => svar(JSON.stringify(d), status, { "Content-Type": "application/json; charset=utf-8" });
const sammaSida = r => { try { return new URL(r.headers.get("origin")).host === (r.headers.get("x-forwarded-host") || r.headers.get("host")); } catch { return false; } };
const vagen = r => { const u = new URL(r.url); return (u.searchParams.get("vag") ?? u.pathname).replace(/^\/+/, ""); };

async function hantera(r) {
  const vag = vagen(r), hem = kaka => svar(null, 303, { Location: "/", "Set-Cookie": kaka });
  if (!avtryck()) return svar(loginsida("Siten är inte öppnad än."), 503);
  if (r.method === "POST" && !sammaSida(r)) return svar(loginsida(), 403);
  if (vag === "logga-in" && r.method === "POST") {
    const t = await r.text(); if (t.length < 2000 && rattLosenord(new URLSearchParams(t).get("losenord"))) return hem(nyKaka());
    await new Promise(k => setTimeout(k, 700)); return svar(loginsida("Lösenordet stämde inte. Prova igen."), 401);
  }
  if (!inloggad(r.headers.get("cookie"))) return vag.startsWith("api/") ? json({ fel: "utloggad" }, 401) : svar(loginsida(), 401);
  if (vag === "logga-ut" && r.method === "POST") return hem(tomKaka);
  if (vag === "api/tillagg") {
    if (r.method === "GET") return json(await lista());
    if (r.method !== "POST" || !(r.headers.get("content-type") || "").startsWith("application/json")) return json({ fel: "fel anrop" }, 405);
    const t = await r.text(); if (t.length > 20000) return json({ fel: "för långt" }, 413);
    let b; try { b = JSON.parse(t); } catch { return json({ fel: "trasigt" }, 400); }
    if (!giltigtId(b?.id)) return json({ fel: "ogiltigt id" }, 400);
    return json(b.bort === true ? await taBort(b.id, b.av) : b.tillbaka === true ? await laggTillbaka(b.id, b.av) : await laggTill(b.id, b.data));
  }
  const saknas = () => svar("Sidan finns inte.", 404, { "Content-Type": "text/plain; charset=utf-8" }), arBild = BILD.test(vag);
  if (!(arBild || Object.hasOwn(FILER, vag)) || r.method !== "GET") return saknas();
  // Webbläsaren får spara filerna, men måste fråga varje gång om de fortfarande gäller. Då kontrolleras inloggningen också.
  const fil = arBild ? vag : FILER[vag], kropp = await readFile(join(process.cwd(), "skyddat", fil)).catch(fel => { if (arBild && fel.code === "ENOENT") return null; throw fel; }); if (!kropp) return saknas();
  const etag = `"${createHash("sha256").update(kropp).digest("hex").slice(0, 32)}"`;
  const extra = { "Content-Type": TYP[fil.split(".").pop()], "Cache-Control": "private, no-cache", ETag: etag, ...(fil === "index.html" ? { "Set-Cookie": nyKaka() } : {}) };
  return (r.headers.get("if-none-match") || "").replace(/^W\//, "") === etag ? svar(null, 304, extra) : svar(kropp, 200, extra);
}
const trygg = async r => { try { return await hantera(r); } catch (fel) { console.error(fel); return json({ fel: "serverfel" }, 500); } };
export const GET = trygg, POST = trygg;
