// Släktens tillägg: en enda privat fil i Vercel Blob. Två som sparar samtidigt kan inte skriva över varandra,
// eftersom filen bara skrivs om den är oförändrad sedan den lästes (ifMatch). Annars läses den om och försöket görs om.
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

const FIL = "tillagg.json"; // inget raderas: det som ångras märks bara som borttaget, så att det går att lägga tillbaka
const blob = {
  async las() { const r = await get(FIL, { access: "private", useCache: false }); return r?.stream ? { data: await new Response(r.stream).json(), etag: r.blob.etag } : { data: {}, etag: null }; },
  async skriv(data, etag) {
    try { await put(FIL, JSON.stringify(data), { access: "private", contentType: "application/json", cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }) }); return true; }
    catch (fel) { if (fel instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(fel.message))) return false; throw fel; }
  },
};
let lagring = blob;
export const bytLagring = l => { lagring = l; }; // för prov på den egna datorn

const TEXT = { namn: 120, tilltal: 40, kon: 1, rel: 12, till: 60, andra: 60, person: 60, fdag: 5, ddag: 5, ort: 80, bor: 80, tom: 40, text: 4000, kalla: 300, av: 80 }, TAL = { fodd: [1400, 2100], dod: [1400, 2100], lat: [-90, 90], lon: [-180, 180], borlat: [-90, 90], borlon: [-180, 180] };
export const rensa = t => {
  const ut = { slag: ["person", "relation"].includes(t?.slag) ? t.slag : "uppgift" };
  for (const [k, n] of Object.entries(TEXT)) if (typeof t?.[k] === "string" && t[k].trim()) ut[k] = t[k].trim().slice(0, n);
  for (const [k, [a, b]] of Object.entries(TAL)) if (typeof t?.[k] === "number" && t[k] >= a && t[k] <= b) ut[k] = t[k];
  return ut;
};
// Det som gäller nu, och det som är ångrat (visas i ändringsloggen)
export const dela = data => { const alla = Object.entries(data).map(([id, d]) => ({ ...d, id })); return { tillagg: alla.filter(d => !d.borttagen), borttagna: alla.filter(d => d.borttagen) }; };
export const giltigtId = id => typeof id === "string" && /^t[a-z0-9]{5,40}$/.test(id);
export const lista = async () => dela((await lagring.las()).data);
const andra = async f => {
  for (let n = 0; n < 6; n++) {
    const { data, etag } = await lagring.las(), ny = f(structuredClone(data));
    if (!ny) return dela(data);
    if (await lagring.skriv(ny, etag)) return dela(ny);
    await new Promise(r => setTimeout(r, 80 + Math.random() * 250));
  }
  throw new Error("upptaget");
};
export const laggTill = (id, t) => andra(d => { if (d[id]) return null; if (Object.keys(d).length >= 5000) throw new Error("fullt"); d[id] = { ...rensa(t), skapad: new Date().toISOString() }; return d; });
const vem = av => typeof av === "string" && av.trim() ? av.trim().slice(0, 80) : "Släkting", nu = () => new Date().toISOString();
export const taBort = (id, av) => andra(d => { if (!d[id] || d[id].borttagen) return null; d[id].borttagen = nu(); d[id].borttagenAv = vem(av); return d; });
export const laggTillbaka = (id, av) => andra(d => { if (!d[id]?.borttagen) return null; delete d[id].borttagen; delete d[id].borttagenAv; d[id].aterstalld = nu(); d[id].aterstalldAv = vem(av); return d; });
