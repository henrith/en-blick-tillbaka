// Knapparna "Kopiera prompten" på forska.html. Får sidan inte kopiera, markeras texten i stället.
for (const knapp of document.querySelectorAll("[data-kopiera]")) knapp.onclick = async () => {
  const text = document.getElementById(knapp.dataset.kopiera), svar = knapp.nextElementSibling;
  try { await navigator.clipboard.writeText(text.textContent); svar.textContent = "Kopierad. Klistra in den i din AI."; }
  catch { getSelection().selectAllChildren(text); svar.textContent = "Texten är markerad, så att du kan kopiera den själv."; }
};
