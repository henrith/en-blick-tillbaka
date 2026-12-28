// Läser lösenordet från losenord.sh och kontrollerar att det öppnar siten. Skriver aldrig ut lösenordet.
const U = process.argv[2] || "https://en-blick-tillbaka.vercel.app"; let t = ""; for await (const d of process.stdin) t += d;
const inne = async () => { const r = await fetch(U + "/logga-in", { method: "POST", redirect: "manual", headers: { Origin: U, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ losenord: t }) }); return r.status === 303 ? r.headers.get("set-cookie").split(";")[0] : null; };
let kaka = null; for (let n = 0; n < 5 && !(kaka = await inne()); n++) await new Promise(r => setTimeout(r, 3000));
if (!kaka) { console.log("PROBLEM: siten tog inte emot lösenordet. Säg till Claude."); process.exit(1); }
const [sida, data, lista] = await Promise.all(["/", "/data.js", "/api/tillagg"].map(v => fetch(U + v, { headers: { Cookie: kaka } })));
const ok = sida.ok && data.ok && lista.ok && Array.isArray((await lista.json()).tillagg);
console.log(ok ? "Kontroll: lösenordet öppnar siten, och släktens tillägg går att läsa." : `PROBLEM: inloggad, men något svarade fel (${sida.status}, ${data.status}, ${lista.status}). Säg till Claude.`); process.exit(ok ? 0 : 1);
