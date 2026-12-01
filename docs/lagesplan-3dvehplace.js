/* Lägesplan – placera det animerade fordonet som ett vanligt objekt (Victor 2026-12-01: "när jag är klar med inställningarna i wasd-läget för min kran ska jag kunna
   placera den där, så är den en statisk modell i min 3d-editor som att jag placerat den manuellt från 3d-objekt … cylinderradien ska följa radien").

   Knappen "📌 Placera som objekt" finns i kranpanelen (Gå-läget) och på låsta fordon. Fordonets alla delar i just den ställning de har nu (stödben, utskjut, bomvinkel, sväng …)
   görs till ett nät med färg per yta (samma färger som fordonet) och läggs som ett vanligt objekt i 3D-editorn (flyttas, vrids, sparas i projektet, följer med till IFC som övriga
   objekt). Radien (mobilkran: aktuell radie, grävmaskin: räckvidd) följer med som objektets räckvidd (R) i samma visning som i Gå-läget – ring på marken eller cylinder med
   vald höjd, färg och opacitet – så att cylinderns radie är kranens radie. Hjälpgrafiken (radieringar, etiketter, cylindern i Gå-läget) tas inte med som geometri;
   den ritas av objektets egen räckviddsvisning. */

const L3VP_KINDS = { crane: "Mobilkran", excavator: "Grävmaskin", truck: "Lastbil", loader: "Hjullastare" };

/* Gör en fordonsgrupp (g) till ett objekt. it = { kind, info, title }. Returnerar objektet (eller null). */
function l3wPlaceFromGroup(g, it) {
  if (!g || typeof l3vIfcMeshes !== "function" || typeof modCreate !== "function") return null;
  const O = (l3 && l3.O) || [0, 0, 0], K = typeof L3RW_KINDS !== "undefined" ? L3RW_KINDS[it.kind] : null;
  g.updateMatrixWorld(true);
  const groups = l3vIfcMeshes(g, O);                                        // alla delar i världskoordinater (projektets koordinater), grupperade per färg
  if (!groups.length) return null;
  // Ankare: svängcentrum för kranen (cylindern/ringen ligger runt det), annars fordonets origo
  const c = new THREE.Vector3(K ? K.cx : 0, 0, 0).applyMatrix4(g.matrixWorld), anchor = [c.x + O[0], c.y + O[1], g.position.z + O[2]];
  const pts = [], faces = [], pal = [], fci = [];
  groups.forEach(gr => {
    const base = pts.length, pi = pal.length; pal.push(gr.hex || "#999999");
    gr.pts.forEach(p => pts.push([Math.round((p[0] - anchor[0]) * 1000) / 1000, Math.round((p[1] - anchor[1]) * 1000) / 1000, Math.round((p[2] - anchor[2]) * 1000) / 1000]));
    gr.faces.forEach(f => { faces.push([f[0] + base, f[1] + base, f[2] + base]); fci.push(pi); });
  });
  if (pal.length > 255) return null;
  let bin = ""; for (let i = 0; i < fci.length; i += 8192) bin += String.fromCharCode.apply(null, fci.slice(i, i + 8192));
  const m = { k: "mesh", pts, faces, closed: false, pal, fci: btoa(bin) };
  const title = L3VP_KINDS[it.kind] || it.title || "Fordon", p = modCreate(m, anchor, { name: typeof placeNextName === "function" ? placeNextName(title) : title, color: pal[0] });
  // Radien: samma värden och samma visning som i Gå-läget
  if (K && typeof l3rwNum === "function") {
    const R = l3rwNum(it.info, K.rad), cfg = typeof l3rwCfg === "function" ? l3rwCfg() : { mode: "ring" };
    if (R > 0.05) {
      p.R = Math.round(R * 100) / 100;
      p.reachMode = cfg.mode === "cyl" ? "cyl" : "ring";
      if (cfg.mode === "cyl") { const H = cfg.h > 0 ? cfg.h : (K.hgt ? Math.max(3, l3rwNum(it.info, K.hgt) || 10) : K.auto); p.reachH = Math.round(H * 10) / 10; p.reachOp = cfg.op; p.reachCol = cfg.col; p.reachFx = cfg.fx; }
      if (typeof l3RebuildOne === "function") l3RebuildOne(p);   // bygger om objektet med räckviddsvisningen
    }
  }
  if (typeof placeTouch === "function") placeTouch(p);
  if (typeof l3Changed === "function") l3Changed();
  return p;
}

/* Det fordon man styr nu (Gå-läget) */
function l3wPlaceCurrent() {
  if (typeof l3w === "undefined" || !l3w.on || !l3w.av || !l3w.av.g) { l3Status("Det finns inget fordon att placera – välj en figur (kran, grävmaskin …) i Gå-läget först.", true); return; }
  if (typeof l3lift !== "undefined" && l3lift.s) { l3Status("Sätt ner lasten först (H).", true); return; }
  l3wApply();
  const title = (typeof L3C_KINDS !== "undefined" && (L3C_KINDS.find(x => x[0] === l3w.kind) || [])[1]) || "Fordon";
  const p = l3wPlaceFromGroup(l3w.av.g, { kind: l3w.kind, info: l3w.info, title });
  if (!p) { l3Status("Fordonet kunde inte placeras som objekt.", true); return; }
  l3wExit(true);
  if (typeof l3SelectIds === "function") l3SelectIds([p.id]);
  if (typeof l3Render === "function") l3Render();
  l3Status(`${p.name} är placerad som ett vanligt objekt i den ställning den har nu${p.R ? ` (radie ${String(p.R).replace(".", ",")} m, ${p.reachMode === "cyl" ? "cylinder" : "ring"})` : ""}. Flytta, vrid och ändra som övriga objekt.`);
}
function l3wPlaceLocked(id) {
  const it = typeof l3w !== "undefined" && l3w.locked ? l3w.locked.find(x => x.id === id) : null; if (!it) return;
  const p = l3wPlaceFromGroup(it.g, it); if (!p) { l3Status("Fordonet kunde inte placeras som objekt.", true); return; }
  l3wLockRemove(id);
  if (typeof l3SelectIds === "function") l3SelectIds([p.id]);
  l3Status(`${p.name} är placerad som ett vanligt objekt. Det låsta fordonet är ersatt av objektet.`);
}

(function wrap() {
  if (typeof l3wCtlPanel !== "function" || typeof l3wLockPanel !== "function") { setTimeout(wrap, 300); return; }
  if (l3wCtlPanel.__vp) return;
  const cp = l3wCtlPanel; l3wCtlPanel = function () {
    const r = cp.apply(this, arguments), p = l3w.ctlEl;
    if (p && !p.classList.contains("hidden") && L3VP_KINDS[l3w.kind] && !p.querySelector("[data-vp]")) {
      p.insertAdjacentHTML("beforeend", `<div class="v3-vp" style="margin-top:8px;"><button type="button" data-vp="place" title="Gör fordonet till ett vanligt objekt i 3D-editorn i den ställning det har nu (med radien som cylinder eller ring)">📌 Placera som objekt</button></div>`);
    }
    if (p && !p._vp) { p._vp = true; p.addEventListener("click", e => { if (e.target.closest("[data-vp=place]")) { e.stopPropagation(); l3wPlaceCurrent(); } }); }
    return r;
  };
  l3wCtlPanel.__vp = true;
  const lp = l3wLockPanel; l3wLockPanel = function () {
    const r = lp.apply(this, arguments), p = l3w.lockEl;
    if (p) {
      p.querySelectorAll(".v3-lockr").forEach(row => { const z = row.querySelector('[data-lk="zoom"]'); if (z && !row.querySelector('[data-vp="lock"]')) z.insertAdjacentHTML("afterend", `<button type="button" data-vp="lock" data-id="${z.dataset.id}" title="Gör fordonet till ett vanligt objekt i 3D-editorn (ersätter det låsta)">📌</button>`); });
      if (!p._vp) { p._vp = true; p.addEventListener("click", e => { const b = e.target.closest("[data-vp=lock]"); if (b) { e.stopPropagation(); l3wPlaceLocked(b.dataset.id); } }, true); }
    }
    return r;
  };
  l3wLockPanel.__vp = true;
})();
