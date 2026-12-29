// Kartan. Koden MapLibre är fri, och kartbilden kommer från OpenStreetMap genom den öppna tjänsten OpenFreeMap (ingen nyckel, inget konto).
// Går tjänsten inte att nå ritas i stället en enklare karta ur karta.js, så att markörerna alltid har något att stå på.
import { AttributionControl, FullscreenControl, LngLatBounds, Map as Karta, Marker, MercatorCoordinate, NavigationControl, Popup } from "./maplibre-gl.mjs";

const PLATTOR = "https://tiles.openfreemap.org", F = {land:"#3b3533", granne:"#2f2c2d", skog:"#34342e", vatten:"#15202e", vag:"#5d534f", grans:"#97897c", text:"#d3c8bb", sjo:"#7f9cc0", kant:"#231f20"};
const TEXTER = {"Map.Title":"Karta", "Popup.Close":"Stäng", "NavigationControl.ZoomIn":"Zooma in", "NavigationControl.ZoomOut":"Zooma ut", "FullscreenControl.Enter":"Visa kartan i helskärm", "FullscreenControl.Exit":"Stäng helskärm", "AttributionControl.ToggleAttribution":"Visa kartans källor",
  "CooperativeGesturesHandler.MobileHelpText":"Flytta kartan med två fingrar"};
const TOMT = {type:"FeatureCollection", features:[]};
document.head.append(Object.assign(document.createElement("link"), {rel:"stylesheet", href:new URL("maplibre-gl.css", import.meta.url).href}));

// ---------- Hur kartan ser ut ----------
const bandLager = {id:"band", type:"line", source:"band", layout:{"line-cap":"round"}, paint:{"line-color":["get", "farg"], "line-width":["min", 5, ["+", 1.2, ["*", .5, ["get", "antal"]]]], "line-opacity":.6}};
const stilFranNatet = () => {
  const lager = (id, type, sl, filter, paint, mer = {}) => ({id, type, source:"osm", "source-layer":sl, ...(filter ? {filter} : {}), paint, ...mer});
  const klass = (...k) => ["in", ["get", "class"], ["literal", k]], namn = ["coalesce", ["get", "name:sv"], ["get", "name"]], bredd = (a, b) => ["interpolate", ["exponential", 1.5], ["zoom"], a, .5, 16, b];
  const text = (id, filter, storlek, mer = {}) => lager(id, "symbol", "place", filter, {"text-color":F.text, "text-halo-color":F.kant, "text-halo-width":1.4}, {layout:{"text-field":namn, "text-font":["Noto Sans Regular"], "text-size":storlek, "text-max-width":8, "text-padding":6}, ...mer});
  return {version:8, glyphs:PLATTOR + "/fonts/{fontstack}/{range}.pbf", sources:{osm:{type:"vector", url:PLATTOR + "/planet"}, band:{type:"geojson", data:TOMT}}, layers:[
    {id:"grund", type:"background", paint:{"background-color":F.land}},
    lager("skog", "fill", "landcover", klass("wood"), {"fill-color":F.skog, "fill-opacity":.7}),
    lager("vatten", "fill", "water", ["!=", ["get", "brunnel"], "tunnel"], {"fill-color":F.vatten}),
    lager("vattendrag", "line", "waterway", null, {"line-color":F.vatten, "line-width":bredd(8, 5)}, {minzoom:8}),
    lager("hus", "fill", "building", null, {"fill-color":"#4d4542"}, {minzoom:14}),
    lager("vag-liten", "line", "transportation", klass("minor", "service", "track"), {"line-color":F.vag, "line-opacity":.6, "line-width":bredd(12, 5)}, {minzoom:12}),
    lager("vag-mellan", "line", "transportation", klass("secondary", "tertiary"), {"line-color":F.vag, "line-opacity":.75, "line-width":bredd(9, 9)}, {minzoom:9}),
    lager("vag-stor", "line", "transportation", klass("motorway", "trunk", "primary"), {"line-color":F.vag, "line-width":bredd(6, 14)}, {minzoom:6}),
    lager("jarnvag", "line", "transportation", klass("rail"), {"line-color":F.vag, "line-width":1, "line-dasharray":[3, 2]}, {minzoom:10}),
    lager("lan", "line", "boundary", ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], {"line-color":F.grans, "line-opacity":.35, "line-dasharray":[3, 3]}, {minzoom:5}),
    lager("grans", "line", "boundary", ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], {"line-color":F.grans, "line-opacity":.8, "line-width":1}),
    bandLager,
    lager("sjonamn", "symbol", "water_name", ["==", ["geometry-type"], "Point"], {"text-color":F.sjo, "text-halo-color":F.vatten, "text-halo-width":1}, {minzoom:5, layout:{"text-field":namn, "text-font":["Noto Sans Italic"], "text-size":12, "text-max-width":7}}),
    text("by", klass("village", "hamlet", "suburb", "quarter", "neighbourhood", "isolated_dwelling"), 12, {minzoom:10}),
    text("tatort", klass("town"), 13, {minzoom:7}),
    text("stad", klass("city"), 14, {minzoom:4.5}),
    text("landnamn", klass("country"), 14, {maxzoom:6}),
  ]};
};
let lokalKarta;
const stilUtanNat = async () => {
  await (lokalKarta ??= window.KARTA ? 0 : new Promise((ok, fel) => document.head.append(Object.assign(document.createElement("script"), {src:new URL("karta.js", import.meta.url).href, onload:ok, onerror:fel}))));
  const K = window.KARTA, yta = l => ({type:"geojson", data:{type:"FeatureCollection", features:l.map(r => ({type:"Feature", properties:{}, geometry:{type:"Polygon", coordinates:[[...r, r[0]]]}}))}}), fyll = (source, farg, mer) => ({id:source, type:"fill", source, paint:{"fill-color":farg}, ...mer});
  return {version:8, sources:{varlden:yta(K.varlden), grannar:yta(K.grannar), sverige:yta(K.sverige), sjoar:yta(K.sjoar), band:{type:"geojson", data:TOMT}}, layers:[
    {id:"grund", type:"background", paint:{"background-color":F.vatten}}, fyll("varlden", F.land, {maxzoom:4}), fyll("grannar", F.granne, {minzoom:4}), fyll("sverige", F.land, {minzoom:4}),
    {id:"kust", type:"line", source:"sverige", minzoom:4, paint:{"line-color":F.grans, "line-width":1}}, fyll("sjoar", F.vatten, {minzoom:4}), bandLager]};
};

// ---------- En karta att flytta och zooma i ----------
const kant = el => ({top:50, bottom:60, left:50, right:Math.min(130, el.clientWidth * .28)}); // mer plats till höger, där namnen står
const grundkarta = async (el, rutan, natet, nyStil = () => {}) => {
  const fingrar = matchMedia("(pointer:coarse)").matches;
  const m = new Karta({container:el, style:natet ? stilFranNatet() : await stilUtanNat(), bounds:rutan, fitBoundsOptions:{padding:kant(el)}, minZoom:1, maxZoom:16, dragRotate:false, pitchWithRotate:false, touchPitch:false, attributionControl:false, cooperativeGestures:fingrar, locale:TEXTER});
  m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation();
  m.addControl(new NavigationControl({showCompass:false}), "top-left"); m.addControl(new FullscreenControl(), "top-left");
  m.addControl(new AttributionControl({compact:true, ...(natet ? {} : {customAttribution:"Kartans konturer: Natural Earth"})}), "bottom-right");
  setTimeout(() => { const k = el.querySelector(".maplibregl-ctrl-attrib"); k?.classList.remove("maplibregl-compact-show"); k?.removeAttribute("open"); }, 8000); // källorna fälls ihop till en knapp efter en stund
  m.on("style.load", nyStil);
  // Den som rullar förbi på sidan ska inte fastna i kartan: hjulet zoomar först när muspekaren har rört sig över den
  if (!fingrar) { m.scrollZoom.disable(); m.on("mousemove", e => { if (e.originalEvent.movementX || e.originalEvent.movementY) m.scrollZoom.enable(); }); m.on("mouseout", () => m.scrollZoom.disable()); }
  if (natet) { // når vi inte kartbilden byter vi till den enkla kartan
    let klart = false; const byt = async () => { if (klart) return; klart = true; m.setStyle(await stilUtanNat()); }, vakt = setTimeout(byt, 12000);
    m.on("data", e => { if (e.sourceId === "osm" && e.tile && !klart) { klart = true; clearTimeout(vakt); } }); m.on("error", e => { if (e.sourceId === "osm" || String(e.error?.url || "").startsWith(PLATTOR)) byt(); });
  }
  return m;
};
const ruta = l => l.reduce((b, o) => b.extend([o.lon, o.lat]), new LngLatBounds());

const HUS = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 3 2.5 11h2.8v9.5h5V15h3.4v5.5h5V11h2.8z" fill="currentColor"/></svg>';
// kvar: något på orten finns kvar att se (husmärke och fet stil). hus: markören är själva platsen.
// Släktens karta. orter: [{namn, lon, lat, folk:[id], farg, ring}], band: [{fran, till, farg}], personer(ort) ger texten i rutan.
export const slaktkarta = async ({el, start, natet, personer}) => {
  let orter = [], band = [], nyckel = "", markorer = [], grupp = {}, vidZoom = -9;
  const pop = new Popup({maxWidth:"300px", offset:16, closeButton:true, focusAfterOpen:false});
  const m = await grundkarta(el, start, natet, () => { nyckel = ""; rita(); });
  const px = o => { const c = MercatorCoordinate.fromLngLat([o.lon, o.lat]), s = 512 * 2 ** m.getZoom(); return [c.x * s, c.y * s]; }, radie = n => Math.min(27, 12 + Math.sqrt(n) * 2.6);
  const mat = document.createElement("canvas").getContext("2d"); mat.font = '600 15px "Source Sans 3", system-ui, sans-serif';

  // Orter som skulle hamna på varandra slås ihop till en markör, och delas upp igen när man zoomar in
  const gruppera = () => {
    const g = [];
    for (const o of [...orter].sort((a, b) => b.folk.length - a.folk.length)) {
      const [x, y] = px(o), nara = g.find(q => Math.hypot(q.x - x, q.y - y) < q.r + radie(o.folk.length) - 2);
      if (nara) { nara.orter.push(o); o.folk.forEach(f => nara.folk.add(f)); nara.r = radie(nara.folk.size); } else g.push({ort:o, orter:[o], folk:new Set(o.folk), x, y, r:radie(o.folk.length)});
    }
    return g;
  };
  const rita = () => {
    const g = gruppera(), ny = JSON.stringify(g.map(q => [q.ort.namn, q.orter.length, q.folk.size, q.ort.farg, q.ort.ring, q.orter.map(o => +!!o.kvar).join("")])); vidZoom = m.getZoom();
    grupp = {}; for (const q of g) for (const o of q.orter) grupp[o.namn] = q.ort;
    // Namnet läggs där det får plats: höger, vänster, över eller under. Annars syns det när man zoomar in.
    const upptaget = g.map(q => [q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r]), ledig = r => !upptaget.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    for (const q of g) {
      q.text = q.orter.length > 12 ? `${q.orter.length} orter` : q.ort.namn.split(",")[0] + (q.orter.length > 1 ? ` +${q.orter.length - 1}` : ""); const b = mat.measureText(q.text).width + 8, {x, y, r} = q;
      const val = [["h", x + r + 3, y - 10], ["v", x - r - 3 - b, y - 10], ["o", x - b / 2, y - r - 22], ["u", x - b / 2, y + r + 2]].find(([, l, t]) => ledig([l, t, l + b, t + 20])); q.sida = val?.[0] || ""; if (val) upptaget.push([val[1], val[2], val[1] + b, val[2] + 20]);
    }
    const lagen = ny + g.map(q => q.sida).join(); if (lagen !== nyckel) {
      nyckel = lagen; markorer.forEach(k => k.remove());
      markorer = g.map(q => {
        const k = document.createElement("button"), n = document.createElement("span"), fler = q.orter.length - 1, kvar = q.orter.some(o => o.kvar), [en, flera] = q.ort.hus ? ["plats", "platser"] : ["person", "personer"]; k.type = "button"; k.className = "ortm" + (q.orter.some(o => o.ring) ? " ring" : "") + (q.ort.hus ? " hus" : kvar ? " kvar" : ""); k.style.cssText = `--f:${q.ort.farg};--d:${2 * q.r}px`; if (q.ort.hus && !fler) k.innerHTML = HUS; else k.textContent = q.folk.size;
        k.setAttribute("aria-label", `${q.ort.namn}${fler ? ` och ${fler} ${fler === 1 ? "ort" : "orter"} till` : ""}, ${q.folk.size} ${q.folk.size === 1 ? en : flera}${kvar && !q.ort.hus ? ", något finns kvar att se" : ""}${fler ? ", zooma in" : ""}`); k.title = q.orter.slice(0, 8).map(o => o.namn).join("\n") + (fler > 7 ? "\nmed flera" : "");
        n.className = "ortn " + q.sida + (q.ort.kvar ? " fet" : ""); n.textContent = q.text; n.hidden = !q.sida; k.append(n); k.addEventListener("click", e => { e.stopPropagation(); fler ? narmare(q) : oppna(q.ort); });
        return new Marker({element:k}).setLngLat([q.ort.lon, q.ort.lat]).addTo(m);
      });
      // Kartans egna namn göms där vi redan har skrivit samma namn
      const dolda = g.filter(q => q.sida).map(q => q.ort.namn.split(",")[0]);
      if (m.getLayer("stad")) for (const l of ["stad", "tatort", "by"]) { orig[l] ??= m.getFilter(l); m.setFilter(l, ["all", orig[l], ["!", ["in", ["coalesce", ["get", "name:sv"], ["get", "name"], ""], ["literal", dolda]]]]); }
    }
    ritaBand();
  };
  const orig = {};
  const ritaBand = () => {
    const kalla = m.getSource("band"); if (!kalla) return; const par = new Map();
    for (const b of band) { const f = grupp[b.fran], t = grupp[b.till]; if (!f || !t || f === t) continue; const n = f.namn + "|" + t.namn + "|" + b.farg; par.set(n, {f, t, farg:b.farg, antal:(par.get(n)?.antal || 0) + 1}); }
    kalla.setData({type:"FeatureCollection", features:[...par.values()].map(({f, t, farg, antal}) => {
      const a = MercatorCoordinate.fromLngLat([f.lon, f.lat]), c = MercatorCoordinate.fromLngLat([t.lon, t.lat]), bx = (a.x + c.x) / 2 + (c.y - a.y) * .16, by = (a.y + c.y) / 2 - (c.x - a.x) * .16;
      return {type:"Feature", properties:{farg, antal}, geometry:{type:"LineString", coordinates:Array.from({length:25}, (_, i) => { const s = i / 24, u = 1 - s; return new MercatorCoordinate(u * u * a.x + 2 * u * s * bx + s * s * c.x, u * u * a.y + 2 * u * s * by + s * s * c.y).toLngLat().toArray(); })}}; })});
  };
  const till = b => { pop.remove(); m.fitBounds(b, {padding:kant(el), maxZoom:11, duration:900}); };
  const narmare = q => { pop.remove(); const z = m.getZoom(); m.once("moveend", () => { if (document.activeElement === document.body) m.getCanvas().focus({preventScroll:true}); });
    const c = m.cameraForBounds(ruta(q.orter), {padding:90, maxZoom:15}); m.easeTo({center:c.center, zoom:Math.max(c.zoom, z + 1.2), duration:800}); };
  const oppna = o => pop.setLngLat([o.lon, o.lat]).setHTML(personer(o.namn)).addTo(m);
  m.on("zoom", () => { if (Math.abs(m.getZoom() - vidZoom) > .3) rita(); }); m.on("zoomend", rita); document.fonts?.ready.then(() => { nyckel = ""; rita(); });
  return {
    visa: d => { orter = d.orter; band = d.band; pop.remove(); rita(); }, till,
    ram: l => l.length && till(ruta(l)),
    flyg: namn => { const o = orter.find(o => o.namn === namn); if (!o) return; m.flyTo({center:[o.lon, o.lat], zoom:Math.max(m.getZoom(), 11), duration:1400}); oppna(o); },
  };
};

// Den lilla kartan i formuläret: ett klick sätter ut orten
export const pekkarta = async ({el, start, natet, vald}) => {
  const m = await grundkarta(el, start, natet), knapp = new Marker({color:"#f08fa9"});
  m.on("click", e => { knapp.setLngLat(e.lngLat).addTo(m); vald({lat:+e.lngLat.lat.toFixed(4), lon:+e.lngLat.lng.toFixed(4)}); });
  return {rensa:() => knapp.remove()};
};
