// Låset: familjelösenordet och kakan som visar att man är inloggad.
// Själva lösenordet sparas aldrig, bara ett saltat fingeravtryck (scrypt) i inställningen FAMILJELOSENORD.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const KAKA = "__Host-slakt";
const DAGAR = 180;

// Stora och små bokstäver och extra mellanslag spelar ingen roll, så att det går lätt att skriva på mobilen
export const stada = t => String(t ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export const gorAvtryck = (losenord, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(stada(losenord), salt, 32).toString("hex")}`;
export const avtryck = () => { const a = process.env.FAMILJELOSENORD || ""; return /^[0-9a-f]{32}:[0-9a-f]{64}$/.test(a) ? a : null; };

const lika = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const rattLosenord = t => { const a = avtryck(); return !!a && String(t ?? "").length <= 200 && lika(gorAvtryck(t, a.split(":")[0]), a); };

// Kakan är "utgångstid.underskrift". Byts lösenordet slutar alla gamla kakor att gälla.
const underskrift = tid => createHmac("sha256", avtryck()).update("inloggad:" + tid).digest("hex");
export const nyKaka = (nu = Date.now()) => { const tid = nu + DAGAR * 864e5; return `${KAKA}=${tid}.${underskrift(tid)}; Path=/; Max-Age=${DAGAR * 86400}; HttpOnly; Secure; SameSite=Lax`; };
export const tomKaka = `${KAKA}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
export const inloggad = (rubrik, nu = Date.now()) => {
  if (!avtryck()) return false;
  const v = (rubrik || "").split(";").map(x => x.trim()).find(x => x.startsWith(KAKA + "="))?.slice(KAKA.length + 1) || "";
  const [tid, sign] = v.split("."); return /^\d{13}$/.test(tid || "") && !!sign && Number(tid) > nu && lika(sign, underskrift(tid));
};
