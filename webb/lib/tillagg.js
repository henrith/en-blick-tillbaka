// Släktens tillägg: en enda privat fil i Vercel Blob. Två som sparar samtidigt kan inte skriva över varandra,
// eftersom filen bara skrivs om den är oförändrad sedan den lästes (ifMatch). Annars läses den om och försöket görs om.
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

const FIL = "tillagg.json", KVAR = 30 * 864e5; // borttagna tillägg ligger kvar i 30 dagar ifall någon ångrar sig
const blob = {
  async las() { const r = await get(FIL, { access: "private", useCache: false }); return r?.stream ? { data: await new Response(r.stream).json(), etag: r.blob.etag } : { data: {}, etag: null }; },
  async skriv(data, etag) {
    try { await put(FIL, JSON.stringify(data), { access: "private", contentType: "application/json", cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }) }); return true; }
    catch (fel) { if (fel instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(fel.message))) return false; throw fel; }
  },
};
let lagring = blob;
export const bytLagring = l => { lagring = l; }; // för prov på den egna datorn

const TEXT = { namn: 120, kon: 1, rel: 12, till: 60, andra: 60, person: 60, ort: 80, text: 4000, kalla: 300, av: 80 }, TAL = { fodd: [1400, 2100], dod: [1400, 2100], lat: [-90, 90], lon: [-180, 180] };
export const rensa = t => {
  const ut = { slag: t?.slag === "person" ? "person" : "uppgift" };
  for (const [k, n] of Object.entries(TEXT)) if (typeof t?.[k] === "string" && t[k].trim()) ut[k] = t[k].trim().slice(0, n);
  for (const [k, [a, b]] of Object.entries(TAL)) if (typeof t?.[k] === "number" && t[k] >= a && t[k] <= b) ut[k] = t[k];
  return ut;
};
export const synliga = data => Object.entries(data).filter(([, d]) => !d.borttagen).map(([id, d]) => ({ ...d, id }));
export const giltigtId = id => typeof id === "string" && /^t[a-z0-9]{5,40}$/.test(id);
export const lista = async () => synliga((await lagring.las()).data);
const andra = async f => {
  for (let n = 0; n < 6; n++) {
    const { data, etag } = await lagring.las(), ny = f(structuredClone(data));
    if (!ny) return synliga(data);
    for (const [id, d] of Object.entries(ny)) if (d.borttagen && Date.now() - Date.parse(d.borttagen) > KVAR) delete ny[id];
    if (await lagring.skriv(ny, etag)) return synliga(ny);
    await new Promise(r => setTimeout(r, 80 + Math.random() * 250));
  }
  throw new Error("upptaget");
};
export const laggTill = (id, t) => andra(d => { if (d[id]) return null; if (Object.keys(d).length >= 5000) throw new Error("fullt"); d[id] = { ...rensa(t), skapad: new Date().toISOString() }; return d; });
export const taBort = id => andra(d => { if (!d[id] || d[id].borttagen) return null; d[id].borttagen = new Date().toISOString(); return d; });
