// Knapparna "Kopiera prompten" på forska.html. Får sidan inte kopiera, markeras texten i stället.
for (const knapp of document.querySelectorAll("[data-kopiera]")) knapp.onclick = async () => {
  const text = document.getElementById(knapp.dataset.kopiera), svar = knapp.nextElementSibling;
  try { await navigator.clipboard.writeText(text.textContent); svar.textContent = "Kopierad. Klistra in den i din AI."; }
  catch { getSelection().selectAllChildren(text); svar.textContent = "Texten är markerad, så att du kan kopiera den själv."; }
};

// Listan över var varje gren tar slut. Den byggs av samma uppgifter som trädet, så den följer med när något nytt hittas.
const D = window.SLAKT, ruta = document.getElementById("stopplista");
if (D && ruta) {
  const alla = new Map(D.personer.map(p => [p.id, p]));
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // Bildnummer i texten, "C0027955" eller "C0027278_00051" eller "C0009866, bild 24", blir länkar till Riksarkivets bildvisare.
  const lank = s => esc(s).replace(/\b([A-Z]\d{7})(?:_(\d{5})|, bild (\d{1,4}))?/g, (hela, volym, bild, nr) =>
    `<a href="https://sok.riksarkivet.se/bildvisning/${volym}_${bild || (nr || "1").padStart(5, "0")}" target="_blank" rel="noopener">${hela}</a>`);
  const ar = (p, typ) => p.uppgifter.find(u => u.typ === typ && u.ar)?.ar;
  // Alla anor som saknar båda föräldrarna, ovanför en viss person.
  const ytterst = (id, sett = new Set()) => { const p = alla.get(id); if (!p || sett.has(id)) return []; sett.add(id); return p.far || p.mor ? [...ytterst(p.far, sett), ...ytterst(p.mor, sett)] : [p]; };
  const grenar = [D.mitt, D.make].flatMap(id => { const p = alla.get(id); return p ? [p.far, p.mor] : []; }).filter(id => alla.has(id));
  const rader = l => l.map(p =>
      `<div class="rad"><b>${esc(p.namn)}${ar(p, "född") ? ", född " + ar(p, "född") : ""}</b><p>${lank(D.stopp?.[p.id] || D.steg[p.id])}</p></div>`).join(""), visade = new Set(), fodda = (a, b) => (ar(a, "född") ?? 1900) - (ar(b, "född") ?? 1900);
  const lista = (rubrik, l) => l.length ? `<details><summary>${rubrik} <span>${l.length} ${l.length === 1 ? "person" : "personer"}</span></summary>${rader(l)}</details>` : "";
  ruta.innerHTML = grenar.map(id => {
    const slut = ytterst(id).filter(p => p.id !== id && (D.stopp?.[p.id] || D.steg?.[p.id])).sort(fodda);
    slut.forEach(p => visade.add(p.id)); return lista(`${esc(alla.get(id).namn)}s anor`, slut);
  }).join("");
  // Frågor om personer längre in i trädet, till exempel vem av två namnar som en källa handlar om
  const inne = [...alla.values()].filter(p => !visade.has(p.id) && (D.stopp?.[p.id] || D.steg?.[p.id])).sort(fodda);
  ruta.innerHTML += lista("Frågor längre in i trädet", inne);
}
