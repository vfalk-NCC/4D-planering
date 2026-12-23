/* 3D-vyn: navigering och markering som i Tekla Structures (Victor 2026-10-08: "ta alla godbitar från
   Tekla och gör det 10 gånger bättre"). Två musscheman (Visa → Mus):
   - Tekla (standard): vänster = markera (dra en ruta), mitten = panorera, Ctrl/Skift + mitten = rotera,
     höger = meny, hjulet zoomar mot markören.
   - Standard: vänster = rotera, höger/mitten = panorera, hjulet zoomar mot markören.
   Områdesmarkering som i Tekla/AutoCAD: dra från vänster till höger = det som ligger helt inne i
   rutan, från höger till vänster = allt som rutan nuddar. Skift lägger till, Ctrl växlar.
   V + tryck = vyn centreras kring punkten (rotationscentrum). Ctrl+P = plan (uppifrån, parallell
   projektion) <-> 3D. Parallell/perspektiv kan också väljas i Vyer. Axelkors med norrpil i hörnet. */

function l3NavInit() {
  const el = l3.renderer.domElement, host = el.parentElement;
  l3.orbit.enableZoom = false; // egen zoom mot markören (OrbitControls r147 zoomar bara mot mitten)
  l3ApplyMouse();
  host.addEventListener("pointerdown", l3NavDown, true); // före OrbitControls/TransformControls
  window.addEventListener("pointermove", l3NavMove);
  window.addEventListener("pointerup", l3NavUp);
  window.addEventListener("pointercancel", e => { if (e.pointerType === "touch") { l3Touches.delete(e.pointerId); l3TouchAt.delete(e.pointerId); if (l3Pinch) l3PinchEnd(); } if (l3Piv) l3OrbitPivotEnd(); });
  window.addEventListener("blur", () => { if (l3Piv) l3OrbitPivotEnd(); }); // släppt utanför fönstret
  el.addEventListener("wheel", l3Wheel, { passive: false });
  host.addEventListener("wheel", () => { l3.orbit.enableZoom = false; }, { capture: true, passive: true }); // före OrbitControls
  if (l3IsTouch()) { l3.gizmo.size = 1.5; l3.orbit.rotateSpeed = 0.8; }
  // Egenskapsarket (iPhone): ▾ fäller ihop det så att modellen syns.
  const side = document.getElementById("v3Side");
  if (side) side.addEventListener("click", e => { if (e.target.closest(".v3-side-min")) side.classList.toggle("min"); });
  // Mittenknappen: ingen autoscroll (Windows) och ingen inklistring (Linux) – den panorerar/roterar.
  el.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });
  el.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });
  const rect = document.createElement("div"); rect.className = "v3-rect hidden"; host.appendChild(rect); l3.rectEl = rect;
  const tri = document.createElement("div"); tri.className = "v3-triad"; tri.title = "Klicka för vy uppifrån (plan)"; host.appendChild(tri); l3.triadEl = tri;
  tri.onclick = () => l3View("top");
  l3.orbit.addEventListener("change", l3DrawTriad);
  l3DrawTriad();
  l3NavHelp();
  if (typeof l3UiLate === "function") l3UiLate();
}
/* Navigeringen synlig (Victor 2026-10-12: "se vilka knappar man använder för att navigera och navigera mer
   intuitivt"): en liten knapp vid axelkorset fäller ut en ruta med musens och tangenternas funktioner för det
   valda musschemat, och schemat kan bytas direkt där. Öppen första gången, sedan som man lämnade den. */
const L3_NAV_ICO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg>';
function l3NavHelp() {
  const host = l3.renderer.domElement.parentElement;
  let box = document.getElementById("v3NavHelp");
  if (!box) { box = document.createElement("div"); box.id = "v3NavHelp"; box.className = "v3-navhelp"; host.appendChild(box); box.addEventListener("pointerdown", e => e.stopPropagation()); box.addEventListener("wheel", e => e.stopPropagation()); }
  const P = l3Prefs(), open = P.navHelp === undefined ? false : P.navHelp !== false, tekla = l3IsTekla(), touch = l3IsTouch();
  const r = (k, t) => `<div class="v3-nh-r"><span class="v3-nh-k">${k}</span><span>${t}</span></div>`;
  const m = (b, x) => `<i class="v3-nh-m ${b}"></i>${x || ""}`;
  const rows = touch ? [
    r("1 finger", "Rotera kring punkten under fingret"), r("2 fingrar", "Panorera och nyp för att zooma"), r("Två tryck", "Flyg dit"), r("Håll kvar", "Meny")]
    : [
      ...(tekla ? [r(m("l") + "Klick / dra", "Markera · ruta"), r(m("m") + "Dra", "Panorera"), r("Ctrl/Skift + " + m("m") + "dra", "Rotera kring punkten")]
        : [r(m("l") + "Dra", "Rotera kring punkten"), r(m("r") + "/" + m("m") + "Dra", "Panorera"), r("Ctrl + " + m("l") + "dra", "Markera med ruta")]),
      r(m("w") + "Hjul", "Zooma mot markören"), r("Dubbelklick", "Flyg till punkten"),
      r("<kbd>V</kbd>", "Rotationscentrum"), r("<kbd>F</kbd>", "Zooma till markerat"), r("<kbd>Ctrl</kbd>+<kbd>P</kbd>", "Plan ↔ 3D"),
      r("<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>", `<button type="button" class="v3-link" data-nh="walk">Gå runt…</button>`)];
  // Knappen sitter nederst i menyraden (Victor 2026-10-12): här bara rutan, med ✕ för att stänga.
  box.innerHTML = (open ? `<div class="v3-nh-card"><button type="button" class="v3-nh-x" data-nh="tog" title="Dölj navigeringen">✕</button>${touch ? "" : `<div class="v3-segs v3-nh-seg">${[["standard", "Standard"], ["tekla", "Som i Tekla"]].map(([k, l]) => `<button type="button" data-nh-mouse="${k}" class="${(tekla ? "tekla" : "standard") === k ? "on" : ""}">${l}</button>`).join("")}</div>`}${rows.join("")}</div>` : "");
  const tog = box.querySelector('[data-nh="tog"]'); if (tog) tog.onclick = () => { l3SetPref("navHelp", false); l3NavHelp(); };
  const fb = document.getElementById("v3FtNav"); if (fb) { fb.classList.toggle("on", open); fb.setAttribute("aria-pressed", open); }
  host.style.setProperty("--v3-nh", open && box.offsetHeight ? box.offsetHeight + 8 + "px" : "0px"); // förklaringen ligger ovanför rutan
  const w = box.querySelector('[data-nh="walk"]'); if (w) w.onclick = () => { if (typeof l3wStart === "function") l3wStart(); };
  box.querySelectorAll("[data-nh-mouse]").forEach(b => { b.onclick = () => {
    l3SetPref("mouse", b.dataset.nhMouse); l3ApplyMouse(); l3NavHelp();
    document.querySelectorAll("[data-v3mouse]").forEach(x => x.classList.toggle("on", x.dataset.v3mouse === b.dataset.nhMouse));
    l3Status(b.dataset.nhMouse === "tekla" ? "Mus som i Tekla: vänster markerar, mitten panorerar, Ctrl/Skift + mitten roterar." : "Mus Standard: vänster roterar, höger/mitten panorerar, Ctrl + vänster markerar.");
  }; });
}
/* Pekskärm som huvudsaklig inmatning (iPad/iPhone): större handtag, inga tangentbordstips. */
function l3IsTouch() { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } }
function l3IsTekla() { return l3Prefs().mouse !== "standard"; }
function l3ApplyMouse() {
  const M = THREE.MOUSE;
  l3.orbit.mouseButtons = l3IsTekla() ? { LEFT: -1, MIDDLE: M.PAN, RIGHT: -1 } : { LEFT: l3.multi ? -1 : M.ROTATE, MIDDLE: M.PAN, RIGHT: M.PAN };
}

// ---------------------------------------------------------------------
// Områdesmarkering och höger-dra (ingen meny efter panorering)
// ---------------------------------------------------------------------
let l3Area = null, l3RightDown = null;
function l3NavDown(e) {
  // Nyp-zoom med två fingrar sköts av OrbitControls; mushjulet av l3Wheel (zoom mot markören).
  l3.orbit.enableZoom = e.pointerType === "touch" || e.pointerType === "pen";
  if (e.pointerType === "touch") { l3TouchDown(e); return; }
  if (e.pointerType !== "mouse") return;
  if (e.button === 1 && e.target === l3.renderer.domElement) e.preventDefault();
  if (typeof l3dGripDown === "function" && l3dGripDown(e)) return; // DXF: dra i en hörnpunkt
  if (l3OrbitPivotStart(e)) return;
  l3PanAnchor(e);
  if (e.button === 2) { l3RightDown = { x: e.clientX, y: e.clientY }; return; }
  // Standardläget: Ctrl + vänster-dra (Victor 2026-10-10) eller Flera på ger markeringsfönster i stället för att vrida.
  const ctrl = e.ctrlKey || e.metaKey, tekla = l3IsTekla();
  if (e.button !== 0 || !(tekla || l3.multi || ctrl)) return;
  if (e.target !== l3.renderer.domElement) return; // paneler ovanpå
  if (l3.tool !== "select" || l3.addType || l3.vPick || l3.gizmo.axis || l3.gizmo.dragging || (l3.gizmoR && (l3.gizmoR.axis || l3.gizmoR.dragging)) || (l3.gizmoT && (l3.gizmoT.axis || l3.gizmoT.dragging))) return;
  if (!tekla && l3.orbit.enabled) { l3.orbit.enabled = false; l3.orbitOffForArea = true; } // OrbitControls panorerar annars med Ctrl
  l3Area = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: e.shiftKey, toggle: tekla && ctrl, on: false };
}
/* Panorering i rätt takt (Victor 2026-10-10: "ibland blir panoreringen jätteseg så man panorerar pyttelite i
   taget"): OrbitControls panorerar efter avståndet till sin målpunkt, och den kan efter zoom mot markören
   ligga nästan i kameran. När en panorering börjar läggs målpunkten på samma djup som det man tar tag i
   (ytan under markören) – rakt fram, så att bilden inte rör sig – och det man håller i följer musen. */
function l3PanAnchor(e) {
  if (e.target !== l3.renderer.domElement || l3.camera.isOrthographicCamera) return;
  const M = THREE.MOUSE, mb = l3.orbit.mouseButtons;
  const act = e.button === 0 ? mb.LEFT : e.button === 1 ? mb.MIDDLE : e.button === 2 ? mb.RIGHT : -1;
  const pan = act === M.PAN || (act === M.ROTATE && (e.ctrlKey || e.metaKey || e.shiftKey) && l3.orbit.enabled);
  if (!pan) return;
  const cam = l3.camera, fwd = cam.getWorldDirection(new THREE.Vector3());
  let hit = l3Ray(e, l3Surfaces())[0];
  if (typeof l3pcNearer === "function") hit = l3pcNearer(e, hit); // panorera med punkten i molnet under markören
  let d = hit ? hit.point.clone().sub(cam.position).dot(fwd) : 0;
  if (!(d > 0.3)) { const c = l3SceneBox().getCenter(new THREE.Vector3()); d = Math.max(c.sub(cam.position).dot(fwd), l3.orbit.target.distanceTo(cam.position)); }
  if (!(d > 0.3)) return;
  l3StopFly();
  l3.orbit.target.copy(cam.position).addScaledVector(fwd, d);
  l3.orbit.update();
}
function l3NavMove(e) {
  if (e.pointerType === "touch" && l3TouchAt.has(e.pointerId)) {
    l3TouchAt.set(e.pointerId, [e.clientX, e.clientY]);
    if (l3Pinch) { l3PinchMove(); return; }
  }
  if (l3Piv) { l3OrbitPivotMove(e); return; }
  if (!l3Area) return;
  l3Area.x1 = e.clientX; l3Area.y1 = e.clientY;
  if (!l3Area.on && Math.hypot(l3Area.x1 - l3Area.x0, l3Area.y1 - l3Area.y0) > 6) l3Area.on = true;
  if (!l3Area.on) return;
  const r = l3.renderer.domElement.getBoundingClientRect(), el = l3.rectEl;
  const x = Math.min(l3Area.x0, l3Area.x1) - r.left, y = Math.min(l3Area.y0, l3Area.y1) - r.top;
  el.style.left = x + "px"; el.style.top = y + "px";
  el.style.width = Math.abs(l3Area.x1 - l3Area.x0) + "px"; el.style.height = Math.abs(l3Area.y1 - l3Area.y0) + "px";
  el.classList.toggle("cross", l3Area.x1 < l3Area.x0);
  el.classList.remove("hidden");
}
function l3NavUp(e) {
  if (e.pointerType === "touch") { l3TouchUp(e); return; }
  if (l3Piv && !l3Piv.touch && e.button === l3Piv.button) l3OrbitPivotEnd();
  if (e.button === 2 && l3RightDown) { l3.noCtx = Math.hypot(e.clientX - l3RightDown.x, e.clientY - l3RightDown.y) > 6; l3RightDown = null; }
  if (l3.orbitOffForArea) { l3.orbitOffForArea = false; l3.orbit.enabled = true; }
  if (!l3Area) return;
  const a = l3Area; l3Area = null;
  l3.rectEl.classList.add("hidden");
  if (!a.on) return;
  if (typeof l3dRect === "function" && l3dRect(a)) return; // DXF-redigering: linjer
  const ids = l3IdsInRect(a.x0, a.y0, a.x1, a.y1, a.x1 < a.x0);
  // Ingen etablering i rutan: objekt i byggnaden (IFC) vars mitt ligger i rutan.
  if (!ids.length && typeof l3bsInRect === "function" && l3b.models.length) {
    const r = l3.renderer.domElement.getBoundingClientRect();
    const cross = a.x1 < a.x0;
    const bs = l3bsInRect(Math.min(a.x0, a.x1) - r.left, Math.max(a.x0, a.x1) - r.left, Math.min(a.y0, a.y1) - r.top, Math.max(a.y0, a.y1) - r.top, r, cross);
    if (bs.length) {
      const cur = a.add || a.toggle ? l3bs.sel.map(x => ({ mesh: x.mesh, ri: x.ri })) : [];
      const have = new Set(cur.map(x => l3bsKey(x.mesh, x.ri)));
      bs.forEach(x => { const k = l3bsKey(x.mesh, x.ri); if (have.has(k)) { if (a.toggle) { const i = cur.findIndex(y => l3bsKey(y.mesh, y.ri) === k); cur.splice(i, 1); } } else cur.push(x); });
      l3bsSet(cur);
      l3Status(`${l3bs.sel.length} objekt markerade (${cross ? "allt som rutan nuddar" : "helt inne i rutan"}).${bs.length >= 200000 ? " (högst 200 000 åt gången)" : ""}`);
      return;
    }
  }
  let next;
  if (a.toggle) { next = new Set(l3.sel); ids.forEach(id => (next.has(id) ? next.delete(id) : next.add(id))); next = [...next]; }
  else next = a.add ? [...new Set([...l3.sel, ...ids])] : ids;
  l3SelectIds(next);
  l3Status(ids.length ? `${ids.length} objekt markerade (${a.x1 < a.x0 ? "allt som rutan nuddar" : "helt inne i rutan"}).` : "Inget etableringsobjekt i rutan.");
}
/* Etableringsobjekt i en skärmruta. cross = allt som rutan nuddar, annars bara de som ligger helt inne. */
function l3IdsInRect(x0, y0, x1, y1, cross) {
  const r = l3.renderer.domElement.getBoundingClientRect();
  const L = Math.min(x0, x1) - r.left, R = Math.max(x0, x1) - r.left, T = Math.min(y0, y1) - r.top, B = Math.max(y0, y1) - r.top;
  const out = [];
  l3.placeMeshes.forEach((g, id) => {
    if (!g.visible) return;
    const b = new THREE.Box3(); // utan kranens räckviddsskiva
    g.updateMatrixWorld(true); g.children.forEach(m => { if (!m.userData.noHit) b.expandByObject(m); });
    if (b.isEmpty()) return;
    const pts = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const q = new THREE.Vector3(x, y, z).project(l3.camera);
      if (q.z > 1) continue;
      pts.push([(q.x + 1) / 2 * r.width, (1 - q.y) / 2 * r.height]);
    }
    if (!pts.length) return;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const inside = Math.min(...xs) >= L && Math.max(...xs) <= R && Math.min(...ys) >= T && Math.max(...ys) <= B;
    const touch = Math.max(...xs) >= L && Math.min(...xs) <= R && Math.max(...ys) >= T && Math.min(...ys) <= B;
    if (cross ? touch : inside) out.push(id);
  });
  return out;
}

// ---------------------------------------------------------------------
// Automatiskt rotationscentrum (Tekla): rotationen sker kring punkten under markören där man
// tryckte ner (Ctrl/Skift + mitten i Tekla-läget, vänster i standardläget). Kameran hoppar inte –
// kamera och mål vrids tillsammans kring punkten. Av/på under Visa → Mus.
// ---------------------------------------------------------------------
let l3Piv = null;
function l3AutoRot() { return l3Prefs().autoRot !== false; }
function l3OrbitPivotStart(e) {
  if (l3Piv) l3OrbitPivotEnd();
  if (!l3AutoRot() || e.target !== l3.renderer.domElement) return false;
  const tekla = l3IsTekla();
  const want = tekla ? e.button === 1 && (e.ctrlKey || e.shiftKey || e.metaKey) : e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !l3.multi;
  if (!want || l3.gizmo.axis || l3.gizmo.dragging || (l3.gizmoR && (l3.gizmoR.axis || l3.gizmoR.dragging)) || (l3.gizmoT && (l3.gizmoT.axis || l3.gizmoT.dragging))) return false;
  const P = l3PivotPoint(e);
  // OrbitControls får inte rotera samtidigt: stäng av knappen tills släpp (trycket når ändå
  // duken så att ett vanligt tryck fortfarande markerar).
  const key = e.button === 1 ? "MIDDLE" : "LEFT";
  l3Piv = { button: e.button, key, prev: l3.orbit.mouseButtons[key], x: e.clientX, y: e.clientY, P, on: false };
  l3.orbit.mouseButtons = { ...l3.orbit.mouseButtons, [key]: -1 };
  if (e.button === 1) e.preventDefault(); // ingen autoscroll i webbläsaren
  return true;
}
/* Pekskärm (Victor 2026-10-11: "Rotationscentrum på iPhone är konstigt"): ett finger vrider kring punkten
   under fingret – som med musen – i stället för kring OrbitControls målpunkt, som efter nyp och panorering kan
   ligga långt bort. Den runda markeringen visar punkten. Två fingrar (nyp/panorera) sköts av OrbitControls. */
const l3Touches = new Set(), l3TouchAt = new Map();
function l3TouchDown(e) {
  l3Touches.add(e.pointerId); l3TouchAt.set(e.pointerId, [e.clientX, e.clientY]);
  if (l3Touches.size > 1) { // två fingrar: nyp/panorera (OrbitControls)
    if (l3Piv && l3Piv.touch) l3OrbitPivotEnd();
    if (l3Touches.size === 2) l3PinchStart(); else l3PinchEnd();
    return;
  }
  if (!l3AutoRot() || e.target !== l3.renderer.domElement || l3.camera.isOrthographicCamera) return;
  if (l3.tool !== "select" || l3.addType || l3.multi || l3.gizmo.axis || l3.gizmo.dragging || (l3.gizmoR && (l3.gizmoR.axis || l3.gizmoR.dragging)) || (l3.gizmoT && (l3.gizmoT.axis || l3.gizmoT.dragging))) return;
  if (l3Piv) l3OrbitPivotEnd();
  l3Piv = { touch: true, id: e.pointerId, button: 0, x: e.clientX, y: e.clientY, P: l3PivotPoint(e), on: false, prevOne: l3.orbit.touches.ONE };
  l3.orbit.touches = { ...l3.orbit.touches, ONE: -1 }; // OrbitControls vrider inte samtidigt (ett tryck markerar fortfarande)
}
function l3TouchUp(e) {
  l3Touches.delete(e.pointerId); l3TouchAt.delete(e.pointerId);
  if (l3Pinch) l3PinchEnd();
  if (l3Piv && l3Piv.touch && l3Piv.id === e.pointerId) l3OrbitPivotEnd();
}
/* Två fingrar i rätt takt (Victor 2026-10-11: "Panoreringen är alldeles för snabb på iPhone" – "Zoomen också"):
   OrbitControls panorerade och zoomade efter avståndet till sin målpunkt (som kan ligga långt bort) och zoomade
   mot skärmens mitt. Nu sköts två fingrar här: punkten mellan fingrarna (ytan där, annars modellens djup) står
   kvar under fingrarna – nyp isär och det växer i fingrarnas takt, dra och det följer med. */
let l3Pinch = null;
function l3PinchPts() { const p = [...l3TouchAt.values()].slice(0, 2); return p.length < 2 ? null : { m: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) }; }
function l3PinchStart() {
  l3PinchEnd();
  if (!l3 || l3.camera.isOrthographicCamera) return; // parallell projektion: OrbitControls följer redan fingrarna
  const q = l3PinchPts(); if (!q || q.d < 4) return;
  const cam = l3.camera, fwd = cam.getWorldDirection(new THREE.Vector3()), ev = { clientX: q.m[0], clientY: q.m[1] };
  const hit = l3Ray(ev, l3Surfaces())[0];
  let P = hit ? hit.point.clone() : null;
  if (!P) { // ingen yta mellan fingrarna: planet genom modellens mitt (vinkelrätt mot blicken)
    const c = l3SceneBox().getCenter(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(fwd, c.clone().sub(cam.position).dot(fwd) > 0.3 ? c : l3.orbit.target);
    P = l3PinchRay(q.m).intersectPlane(pl, new THREE.Vector3());
  }
  if (!P || P.clone().sub(cam.position).dot(fwd) < 0.05) return;
  l3StopFly();
  l3Pinch = { P, last: q, prevTwo: l3.orbit.touches.TWO };
  l3.orbit.touches = { ...l3.orbit.touches, TWO: -1 }; // OrbitControls gör inget med två fingrar medan vi sköter dem
}
function l3PinchRay(m) {
  const r = l3.renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2((m[0] - r.left) / r.width * 2 - 1, -((m[1] - r.top) / r.height) * 2 + 1), l3.camera);
  return rc.ray;
}
function l3PinchMove() {
  const v = l3Pinch, q = l3PinchPts(); if (!v || !q || q.d < 4) return;
  const cam = l3.camera, T = l3.orbit.target, P = v.P;
  // Zoom kring P (P ligger kvar på samma ställe i bilden), högst 3 cm från punkten och 20 km bort.
  let k = v.last.d / q.d;
  const dist = cam.position.distanceTo(P);
  k = Math.max(0.03 / dist, Math.min(20000 / dist, k));
  cam.position.sub(P).multiplyScalar(k).add(P);
  T.sub(P).multiplyScalar(k).add(P);
  cam.updateMatrixWorld();
  // Panorera: punkten följer fingrarnas mittpunkt.
  const fwd = cam.getWorldDirection(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(fwd, P);
  const Q = l3PinchRay(q.m).intersectPlane(pl, new THREE.Vector3());
  if (Q) { const sh = P.clone().sub(Q); cam.position.add(sh); T.add(sh); }
  v.last = q;
  l3.orbit.update();
  if (typeof l3PivFlash === "function") l3PivFlash(P);
  l3Render();
}
function l3PinchEnd() {
  if (!l3Pinch) return;
  l3.orbit.touches = { ...l3.orbit.touches, TWO: l3Pinch.prevTwo };
  l3Pinch = null;
}
/* Punkten under markören: närmaste yta, annars planet genom målpunkten vinkelrätt mot blicken. */
function l3PivotPoint(e) {
  let hit = l3Ray(e, l3Surfaces())[0];
  if (typeof l3pcNearer === "function") hit = l3pcNearer(e, hit); // punkten i molnet om den ligger närmare
  if (hit) return hit.point.clone();
  const r = l3.renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), l3.camera);
  const n = l3.camera.getWorldDirection(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, l3.orbit.target);
  return rc.ray.intersectPlane(pl, new THREE.Vector3()) || l3.orbit.target.clone();
}
function l3OrbitPivotMove(e) {
  const v = l3Piv;
  if (v.touch && e.pointerId !== v.id) return; // ett annat finger
  // Fingret tog tag i flytt-/vridhandtaget eller ett mått-/DXF-handtag: det draget gäller, inte vridningen.
  if (v.touch && (!l3.orbit.enabled || l3.gizmo.dragging || (l3.gizmoR && l3.gizmoR.dragging) || (l3.gizmoT && l3.gizmoT.dragging))) { l3OrbitPivotEnd(); return; }
  if (e.buttons === 0) { l3OrbitPivotEnd(); return; } // knappen släpptes utan att vi märkte det
  if (!v.on) {
    if (Math.hypot(e.clientX - v.x, e.clientY - v.y) < (v.touch ? 6 : 3)) return; // ett tryck ska fortfarande markera
    v.on = true; l3StopFly(); l3PivMark(true);
  }
  const h = l3.renderer.domElement.clientHeight || 600, dx = e.clientX - v.x, dy = e.clientY - v.y, k = v.touch ? 0.8 : 1;
  v.x = e.clientX; v.y = e.clientY;
  l3OrbitAbout(v.P, -2 * Math.PI * dx / h * k, 2 * Math.PI * dy / h * k); // markeringen flyttas när bilden ritas (l3Render)
}
/* Vrid kameran kring P: yaw kring lodaxeln, pitch = minskning av blickens polvinkel (uppåt i bilden
   = man tittar mer uppifrån). Samma gränser som OrbitControls (hela vägen från rakt ovanifrån till rakt underifrån). */
function l3OrbitAbout(P, yaw, pitch) {
  const cam = l3.camera, T = l3.orbit.target, Z = new THREE.Vector3(0, 0, 1);
  const off = cam.position.clone().sub(T), len = off.length();
  if (len < 1e-9) return;
  const phi0 = Math.acos(Math.max(-1, Math.min(1, off.z / len))), maxPhi = l3.orbit.maxPolarAngle, minPhi = 0.002;
  const phi1 = Math.max(minPhi, Math.min(maxPhi, phi0 - pitch)), a = phi0 - phi1;
  const q = new THREE.Quaternion();
  if (Math.abs(a) > 1e-9) {
    const f = off.clone().negate().normalize(), r = new THREE.Vector3().crossVectors(f, Z);
    if (r.lengthSq() < 1e-12) r.set(1, 0, 0).applyQuaternion(cam.quaternion); // rakt uppifrån: kamerans högeraxel
    q.setFromAxisAngle(r.normalize(), -a);
  }
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(Z, yaw));
  cam.position.sub(P).applyQuaternion(q).add(P);
  T.sub(P).applyQuaternion(q).add(P);
  l3.orbit.update();
  l3Render();
}
function l3OrbitPivotEnd() {
  const v = l3Piv; l3Piv = null;
  if (v.touch) { l3.orbit.touches = { ...l3.orbit.touches, ONE: v.prevOne }; l3PivMark(false); return; }
  l3.orbit.mouseButtons = { ...l3.orbit.mouseButtons, [v.key]: v.prev };
  l3PivMark(false);
}
/* Liten markering av rotationspunkten medan man roterar. */
function l3PivMark(show) {
  let m = l3.pivEl;
  if (!m) { m = document.createElement("div"); m.className = "v3-pivot hidden"; l3.renderer.domElement.parentElement.appendChild(m); l3.pivEl = m; }
  if (!show || !l3Piv) { m.classList.add("hidden"); return; }
  // Samma kamera som bilden: matrisen uppdateras först (annars räknas punkten med förra bildens
  // kamera och markeringen hoppar fram och tillbaka mot modellen – Victor 2026-10-10).
  l3.camera.updateMatrixWorld();
  const q = l3Piv.P.clone().project(l3.camera), el = l3.renderer.domElement;
  m.style.left = ((q.x + 1) / 2 * el.clientWidth) + "px"; m.style.top = ((1 - q.y) / 2 * el.clientHeight) + "px";
  m.classList.remove("hidden");
}
/* Vid zoom (Victor 2026-10-10: "kan den runda ikonen … också visas då för att visa vart man har
   rotationscentrum"): markeringen visas en kort stund på punkten man zoomar mot – med "Rotera kring
   punkten under markören" är det också där vyn roteras; annars på vyns mittpunkt (orbit-målet). */
function l3PivFlash(P) {
  if (l3Piv) return; // roterar redan – den markeringen gäller
  l3PivMark(false);
  const m = l3.pivEl, el = l3.renderer.domElement;
  l3.camera.updateMatrixWorld();
  const q = P.clone().project(l3.camera);
  if (q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) return;
  m.style.left = ((q.x + 1) / 2 * el.clientWidth) + "px"; m.style.top = ((1 - q.y) / 2 * el.clientHeight) + "px";
  m.classList.remove("hidden");
  clearTimeout(l3PivFlash.t);
  l3PivFlash.t = setTimeout(() => { if (!l3Piv && l3.pivEl) l3.pivEl.classList.add("hidden"); }, 700);
}

// ---------------------------------------------------------------------
// Zoom mot markören
// ---------------------------------------------------------------------
function l3Wheel(e) {
  e.preventDefault();
  if (!l3) return;
  l3StopFly();
  const k = Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 16 : 1))) * 0.0022); // >1 = ut
  const cam = l3.camera, orbit = l3.orbit;
  const r = l3.renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  if (cam.isOrthographicCamera) {
    const before = new THREE.Vector3(ndc.x, ndc.y, 0).unproject(cam);
    cam.zoom = Math.max(0.0005, Math.min(5000, cam.zoom / k)); cam.updateProjectionMatrix();
    const after = new THREE.Vector3(ndc.x, ndc.y, 0).unproject(cam);
    const d = before.sub(after); cam.position.add(d); orbit.target.add(d);
  } else {
    // Punkten under markören (eller i målplanet) står kvar: kamera och mål skalas kring den.
    let hit = l3Ray(e, l3Surfaces())[0];
    if (typeof l3pcNearer === "function") hit = l3pcNearer(e, hit); // punktmolnet: zooma mot punkten under markören
    let P = hit ? hit.point : null;
    if (!P) {
      const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, cam);
      const n = cam.getWorldDirection(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, orbit.target);
      P = rc.ray.intersectPlane(pl, new THREE.Vector3()) || orbit.target.clone();
    }
    l3Wheel.P = P.clone();
    const dist = cam.position.distanceTo(P);
    let kk = k;
    if (dist * kk < 0.5) kk = 0.5 / dist;               // inte genom ytan
    if (dist * kk > cam.far * 0.6) kk = (cam.far * 0.6) / dist;
    cam.position.sub(P).multiplyScalar(kk).add(P);
    orbit.target.sub(P).multiplyScalar(kk).add(P);
    cam.near = Math.max(0.02, Math.min(cam.position.distanceTo(orbit.target), dist * kk) / 2000); cam.updateProjectionMatrix();
  }
  orbit.update();
  l3Render();
  l3PivFlash(!l3AutoRot() ? orbit.target : cam.isOrthographicCamera ? l3PivotPoint(e) : l3Wheel.P);
}

// ---------------------------------------------------------------------
// Projektion: perspektiv / parallell, plan <-> 3D
// ---------------------------------------------------------------------
const L3_ORTHO_H = 100; // ortokamerans grundhöjd (m vid zoom 1)
function l3IsOrtho() { return !!(l3 && l3.camera.isOrthographicCamera); }
function l3SetProjection(ortho) {
  if (!l3 || l3IsOrtho() === !!ortho) return;
  const old = l3.camera, orbit = l3.orbit, host = document.getElementById("v3Canvas");
  const aspect = (host.clientWidth || 800) / (host.clientHeight || 600);
  const dist = old.position.distanceTo(orbit.target);
  let cam;
  if (ortho) {
    cam = new THREE.OrthographicCamera(-L3_ORTHO_H * aspect / 2, L3_ORTHO_H * aspect / 2, L3_ORTHO_H / 2, -L3_ORTHO_H / 2, 0.1, 1e6);
    const visible = 2 * dist * Math.tan(THREE.MathUtils.degToRad(old.fov / 2));
    cam.zoom = L3_ORTHO_H / Math.max(0.5, visible);
    const dir = old.position.clone().sub(orbit.target).normalize();
    cam.up.copy(old.up); cam.position.copy(orbit.target).add(dir.multiplyScalar(Math.max(2000, dist * 3)));
  } else {
    cam = new THREE.PerspectiveCamera(50, aspect, 0.1, 20000);
    const visible = L3_ORTHO_H / old.zoom, d = visible / (2 * Math.tan(THREE.MathUtils.degToRad(25)));
    const dir = old.position.clone().sub(orbit.target).normalize();
    cam.up.copy(old.up); cam.position.copy(orbit.target).add(dir.multiplyScalar(d));
    cam.far = Math.max(20000, d * 40); cam.near = Math.max(0.05, d / 2000);
  }
  cam.updateProjectionMatrix();
  l3.camera = cam; orbit.object = cam; l3.gizmo.camera = cam; if (l3.gizmoR) l3.gizmoR.camera = cam;
  orbit.update();
  l3SetPref("ortho", !!ortho);
  const cb = document.getElementById("v3Ortho"); if (cb) cb.checked = !!ortho;
  l3Resize(); l3Render(); l3DrawTriad();
}
/* Ctrl+P: plan (uppifrån, parallell) <-> 3D (perspektiv, snett ovanifrån) – som i Tekla. */
function l3TogglePlan() {
  if (l3.planMode) { l3.planMode = false; l3SetProjection(!!l3.prefsOrthoBefore); l3View("iso"); l3Status("3D-vy."); }
  else { l3.prefsOrthoBefore = l3IsOrtho(); l3.planMode = true; l3SetProjection(true); l3View("top"); l3Status("Planvy (uppifrån, parallell projektion). Ctrl+P tillbaka till 3D."); }
}
/* Storlek i meter för en skärmpixel vid punkten p (för markörer och gradskiva). */
function l3PxSize(p) {
  const h = l3.renderer.domElement.clientHeight || 600, cam = l3.camera;
  if (cam.isOrthographicCamera) return (cam.top - cam.bottom) / cam.zoom / h;
  return p.distanceTo(cam.position) * 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / h;
}

// ---------------------------------------------------------------------
// V: rotationscentrum
// ---------------------------------------------------------------------
function l3StartV() { l3.vPick = true; l3Render(); l3HandlesPos(); l3Status("Tryck på punkten vyn ska rotera kring (Esc avbryter)."); l3.renderer.domElement.style.cursor = "crosshair"; }
function l3VTap(e) {
  l3.vPick = false; l3.renderer.domElement.style.cursor = "";
  const s = typeof l3Snap === "function" ? l3Snap(e) : null, P = s ? s.point : (l3Ray(e, l3Surfaces())[0] || {}).point;
  if (!P) { l3Status("Ingen punkt där."); return; }
  const cam = l3.camera, dist = cam.isOrthographicCamera ? cam.position.distanceTo(l3.orbit.target) : cam.position.distanceTo(P);
  l3FlyTo(P.clone(), dist, cam.position.clone().sub(l3.orbit.target), 350, true);
  l3Status("Vyn roterar nu kring punkten (Ctrl + mitten-dra för att rotera).");
}

// ---------------------------------------------------------------------
// Axelkors med norrpil
// ---------------------------------------------------------------------
function l3DrawTriad() {
  const el = l3 && l3.triadEl;
  if (!el) return;
  const cq = l3.camera.quaternion, qk = cq.x.toFixed(3) + cq.y.toFixed(3) + cq.z.toFixed(3) + cq.w.toFixed(3);
  if (el._qk === qk) return; el._qk = qk;   // ritas bara om när kameran vridits
  const q = l3.camera.quaternion.clone().invert(), S = 26, c = 36;
  const ax = [["X", 0xdc2626, [1, 0, 0]], ["Y", 0x16a34a, [0, 1, 0]], ["Z", 0x2563eb, [0, 0, 1]]].map(([n, col, v]) => {
    const p = new THREE.Vector3(...v).applyQuaternion(q);
    return { n, col: "#" + col.toString(16).padStart(6, "0"), x: c + p.x * S, y: c - p.y * S, z: p.z };
  }).sort((a, b) => a.z - b.z);
  el.innerHTML = `<svg viewBox="0 0 72 72" width="72" height="72">${ax.map(a => `<line x1="${c}" y1="${c}" x2="${a.x.toFixed(1)}" y2="${a.y.toFixed(1)}" stroke="${a.col}" stroke-width="2.5" stroke-linecap="round"/><text x="${(c + (a.x - c) * 1.28).toFixed(1)}" y="${(c + (a.y - c) * 1.28 + 3.5).toFixed(1)}" fill="${a.col}" font-size="10" font-weight="700" text-anchor="middle">${a.n === "Y" ? "N" : a.n}</text>`).join("")}<circle cx="${c}" cy="${c}" r="2.5" fill="#334155"/></svg>`;
}

// ---------------------------------------------------------------------
// Sparade vyer (som Teklas namngivna vyer): kamera, projektion och snitt per projekt.
// Sparas i webbläsaren (inställningarna för 3D-vyn), i modellens koordinater.
// ---------------------------------------------------------------------
function l3ViewKey() { return typeof projectId !== "undefined" && projectId ? String(projectId) : "_"; }
/* Sparade vyer delas i projektet (Victor 2026-10-27: "så att alla kommer åt dom"): projects/<id>/saved_views_3d.json i 4D-data. Webbläsarens egna
   (äldre) vyer flyttas dit första gången och finns kvar lokalt som reserv. Senaste sparning gäller (hela listan skrivs). */
let l3vShared = null, l3vLoading = null;
const l3vPath = () => `projects/${encodeURIComponent(l3ViewKey())}/saved_views_3d.json`;
const l3vLocal = () => ((l3Prefs().views || {})[l3ViewKey()] || []).filter(v => v && v.t && v.p);
function l3vLoad(force) {
  if (l3vShared && !force) return Promise.resolve(l3vShared);
  if (l3vLoading) return l3vLoading;
  if (typeof token === "undefined" || !token || typeof ghReadJSON !== "function") return Promise.resolve(l3vLocal());
  l3vLoading = (async () => {
    try {
      const remote = (await ghReadJSON(token, l3vPath()) || []).filter(v => v && v.t && v.p);
      // Projektets lista är facit. Webbläsarens egna (äldre) vyer flyttas bara dit när projektet ännu inte har någon lista –
      // annars kom vyer som raderats (i en annan webbläsare eller på en annan enhet) tillbaka från den gamla reserven (Victor 2026-11-16).
      if (remote.length) { l3vShared = remote.slice(-60); const all = { ...(l3Prefs().views || {}) }; all[l3ViewKey()] = l3vShared; l3SetPref("views", all); }
      else {
        const onlyLocal = l3vLocal(); l3vShared = onlyLocal.slice(-60);
        if (onlyLocal.length) ghWriteJSON(token, l3vPath(), () => l3vShared, "3D: sparade vyer (flyttade från webbläsaren)").catch(e => console.warn("Kunde inte dela vyerna", e));
      }
    } catch (e) { console.warn("Sparade vyer: kunde inte läsas från projektet", e); l3vShared = null; return l3vLocal(); }
    finally { l3vLoading = null; }
    if (typeof l3RenderSavedViews === "function") l3RenderSavedViews();
    return l3vShared;
  })();
  return l3vLoading;
}
function l3SavedViews() { return (l3vShared || l3vLocal()).filter(v => v && v.t && v.p); }
/* op: { del: namn } eller { upsert: vy } – ändringen läggs på projektets senaste lista (inte på webbläsarens, som kan vara gammal), så att en vy som
   raderats någon annanstans inte skrivs tillbaka. Utan op skrivs hela listan. */
function l3StoreViews(list, op) {
  const all = { ...(l3Prefs().views || {}) }; all[l3ViewKey()] = list; l3SetPref("views", all);   // reserv i webbläsaren
  l3vShared = list.slice();
  const nm = v => String(v && v.name || "").toLowerCase();
  const mutate = cur => {
    if (!op || !Array.isArray(cur)) return list;
    let out = cur.filter(v => v && v.t && v.p);
    if (op.del !== undefined) out = out.filter(v => nm(v) !== String(op.del).toLowerCase());
    if (op.upsert) { const i = out.findIndex(v => nm(v) === nm(op.upsert)); if (i >= 0) out[i] = op.upsert; else out.push(op.upsert); }
    return out.slice(-60);
  };
  if (typeof token !== "undefined" && token && typeof ghWriteJSON === "function") ghWriteJSON(token, l3vPath(), mutate, "3D: sparade vyer").catch(e => { console.warn("Kunde inte spara vyerna i projektet", e); if (typeof l3Status === "function") l3Status("Vyn sparades bara i den här webbläsaren (kunde inte nå projektet).", true); });
}
/* Vad en vy kan innehålla. Kameran är alltid med; resten väljs vid sparandet ("Spara med val…") eller tas från senaste valet vid direktspar. */
const L3V_PARTS = [
  ["clips", "Snitt", "Snittplanen och saxarnas lägen", true],
  ["meas", "Mått", "Vilka mått och mätningar som syns", true],
  ["kom", "Kommentarer", "Om kommentarerna är tända eller släckta", true],
  ["foto", "Foton", "Om fotomarkörerna syns", true],
  ["dolt", "Dolda objekt", "Vilka objekt, byggnader och IFC-delar som är dolda", true],
  ["mod", "IFC-modeller", "Vilka modeller som syns – saknade läses in igen vid inläsning", true],
  ["moln", "Punktmoln", "Vilka punktmoln som syns", true],
  ["vm", "Visningsläge", "Skuggad, tråd, X-Ray eller realistisk", true],
  ["datum", "4D-datum", "Datumet i tidplanen så att bygget visar rätt skede", true],
  ["visn", "Visning", "Allt i Visning-menyn: Originalmodell, tidslinje (originalfärg/framdrift), pulsering, spöke, bubblor, ritningen som mark …", true, 1],
  ["rutnat", "Rutnät", "Vilka rutnät som syns", true, 1],
  ["bub", "Bubblor", "Bubblornas platser, lås och exakt vilka som visas (plus egna ändringar av namn, text och %)", true, 1],
  ["lager", "Lager & bakgrund", "2D-lager (ritning, DXF, ortofoto), placerade objekt, skyltar och bakgrundskarta", true, 1],
];
const L3V_VISN_PREFS = ["bubOn", "bubClick", "bubScope", "bubMax", "bubProg", "bubFields", "bubLine", "bubNeutral", "actOutline", "plan", "objs", "labels", "legend"];
const l3vParts = () => { const p = l3Prefs().viewParts; if (!Array.isArray(p)) return L3V_PARTS.filter(x => x[3]).map(x => x[0]); const out = p.filter(k => L3V_PARTS.some(x => x[0] === k)); if (l3Prefs().viewPartsV !== 2) L3V_PARTS.filter(x => x[4] && x[3] && !out.includes(x[0])).forEach(x => out.push(x[0])); return out; };   // nya delar (Visning, Rutnät) följer med tills man valt själv
const l3vHas = (v, k) => !Array.isArray(v.parts) || v.parts.includes(k);   // äldre vyer har inget "parts" = allt de innehåller
/* Liten förhandsbild (160 px, JPEG ≈ 3–6 kB) tas bara när en vy sparas eller uppdateras – inget extra arbete annars. */
function l3vThumb() {
  try {
    if (typeof l3pcRenderScene === "function") l3pcRenderScene(); else l3.renderer.render(l3.scene, l3.camera);
    const src = l3.renderer.domElement; if (!src.width || !src.height) return null; const w = 160, h = Math.max(1, Math.round(w * src.height / src.width)), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const x = cv.getContext("2d"); x.drawImage(src, 0, 0, w, h); return cv.toDataURL("image/jpeg", 0.6);
  } catch (e) { return null; }
}
function l3MakeView(name, parts) {
  const O = l3.O, cam = l3.camera, W = v => [0, 1, 2].map(i => Math.round((v.getComponent(i) + O[i]) * 1000) / 1000);
  const has = k => !parts || parts.includes(k);
  const v = { name, p: W(cam.position), t: W(l3.orbit.target), ortho: !!cam.isOrthographicCamera, zoom: cam.zoom, asp: (() => { const c = l3.renderer.domElement; return c.clientHeight ? Math.round(c.clientWidth / c.clientHeight * 1000) / 1000 : undefined; })(), at: new Date().toISOString() }; { const im = l3vThumb(); if (im) v.img = im; }
  if (parts) v.parts = parts.slice();
  if (has("clips")) v.clips = (l3.clips || []).map(c => { const pt = c.plane.coplanarPoint(new THREE.Vector3()); return { n: c.plane.normal.toArray(), p: W(pt), label: c.label, off: Math.round((Number(c.off) || 0) * 1000) / 1000, base: c.base, a: c.anchor ? W(c.anchor) : undefined }; });
  Object.assign(v, l3ViewState(parts));
  return v;
}
function l3SaveView(name, parts) {
  name = String(name || "").trim();
  const list = l3SavedViews();
  if (!name) name = `Vy ${list.length + 1}`;
  if (!Array.isArray(parts)) parts = l3vParts();
  const v = l3MakeView(name, parts);
  const i = list.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
  if (i >= 0) { v.at = list[i].at || null; v.upd = new Date().toISOString(); list[i] = v; } else list.push(v);   // skapad-datumet följer med när vyn uppdateras
  l3StoreViews(list.slice(-30), { upsert: v });
  l3RenderSavedViews();
  l3Status(i >= 0 ? `Vyn "${name}" uppdaterad.` : `Vyn "${name}" sparad – finns under Vyer.`);
  return v;
}
/* Dialog: namn + vad som ska sparas. Löser med { name, parts } eller null. Valet kommer ihåg och används av direktspar. */
function l3SvDialog(name0) {
  return new Promise(res => {
    const cur = new Set(l3vParts()), ov = document.createElement("div");
    ov.className = "v3-svd-ov"; ov.id = "v3SvDlg";
    ov.innerHTML = `<div class="v3-svd" role="dialog" aria-label="Spara vy"><h3>Spara vy</h3><input type="text" id="v3SvdName" maxlength="40" placeholder="Namn, t.ex. Infart" value="${escHtml(name0 || "")}"><div class="v3-svd-sub">Vad ska vyn komma ihåg?</div><label class="v3-svd-r on lock"><input type="checkbox" checked disabled><span><b>Kamera</b><i>Position, riktning och 2D/3D</i></span></label>${L3V_PARTS.map(([k, l, h]) => `<label class="v3-svd-r${cur.has(k) ? " on" : ""}"><input type="checkbox" data-svp="${k}"${cur.has(k) ? " checked" : ""}><span><b>${l}</b><i>${h}</i></span></label>`).join("")}<div class="v3-svd-q"><button type="button" data-svq="all">Allt</button><button type="button" data-svq="none">Bara kamera</button></div><div class="v3-svd-b"><button type="button" data-svc>Avbryt</button><button type="button" class="v3-primary" data-svok>Spara vy</button></div></div>`;
    document.body.appendChild(ov);
    const done = r => { ov.remove(); res(r); };
    const picked = () => [...ov.querySelectorAll("[data-svp]")].filter(c => c.checked).map(c => c.dataset.svp);
    ov.addEventListener("change", e => { const c = e.target.closest("[data-svp]"); if (c) c.closest("label").classList.toggle("on", c.checked); });
    ov.addEventListener("click", e => {
      if (e.target === ov || e.target.closest("[data-svc]")) return done(null);
      const q = e.target.closest("[data-svq]"); if (q) { ov.querySelectorAll("[data-svp]").forEach(c => { c.checked = q.dataset.svq === "all"; c.closest("label").classList.toggle("on", c.checked); }); return; }
      if (e.target.closest("[data-svok]")) { const parts = picked(); l3SetPref("viewParts", parts); l3SetPref("viewPartsV", 2); done({ name: ov.querySelector("#v3SvdName").value, parts }); }
    });
    ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") done(null); else if (e.key === "Enter" && e.target.id === "v3SvdName") ov.querySelector("[data-svok]").click(); });
    ["pointerdown", "wheel", "contextmenu"].forEach(t => ov.addEventListener(t, e => e.stopPropagation()));
    setTimeout(() => { const i = ov.querySelector("#v3SvdName"); if (i) i.focus(); }, 0);
  });
}
async function l3SaveViewAsk(name0) { const r = await l3SvDialog(name0); if (r) l3SaveView(r.name, r.parts); return r; }
const l3vChips = v => (Array.isArray(v.parts) ? L3V_PARTS.filter(x => v.parts.includes(x[0])).map(x => x[1]) : null);
/* Det som sparas med en vy förutom kameran (Victor 2026-10-13: "när jag sparar en vy ska den spara saxarnas position
   också … samma gäller mått osv"): vilka mått, kommentarer, foton och punktmoln som syns, och vilka objekt som är dolda.
   Äldre vyer utan de här fälten rör inte det som syns. */
function l3ViewState(parts) {
  const st = {}, has = k => !parts || parts.includes(k);
  if (has("meas") && typeof l3m !== "undefined") st.meas = l3m.list.filter(m => !m.hid).map(m => m.id);
  if (has("kom") && typeof l3k !== "undefined") st.kHidden = !!l3k.hidden;
  if (has("foto") && typeof l3phOn === "function") st.photos = !!l3phOn();
  if (has("moln") && typeof l3pc !== "undefined") st.clouds = l3pc.clouds.map(c => [c.id, !!c.visible]);
  if (has("dolt")) {
    const g = [];
    if (typeof l3b !== "undefined") l3b.models.forEach(m => m.meshes.forEach(x => { const u = x.userData.l3b; if (u && u.hidden) u.hidden.forEach(ri => { const r = u.ranges[ri]; if (r && r.guid) g.push(r.guid); }); }));
    st.hid = { place: [...(l3.hidden || [])], objs: [...(l3.hiddenObjs || [])], guids: g.slice(0, 20000), iso: !!l3.isolated, bldg: l3.groups.bldg.visible, obj: l3.objMesh ? l3.objMesh.visible : true };
  }
  if (has("mod") && typeof l3b !== "undefined") {
    st.models = l3b.models.map(m => [m.id, m.visible !== false]);
    st.msrc = l3b.models.filter(m => m.visible !== false).map(m => { const w = m.src || {}; return { id: m.id, name: w.name || m.name, version: w.version, fileId: w.fileId }; });
  }
  if (has("vm") && typeof l3vmPref === "function") st.vm = l3vmPref();
  if (has("datum")) { const d = document.getElementById("dateInput"); if (d && d.value) st.date = d.value; }
  if (has("visn")) {   // Visning-menyn: exakt som den står
    const pr = {}; L3V_VISN_PREFS.forEach(k => { const v = l3Prefs()[k]; if (v !== undefined) pr[k] = JSON.parse(JSON.stringify(v)); });
    st.visn = { orig: !!(typeof l3b !== "undefined" && l3b.orig), mode: typeof l3gm !== "undefined" ? l3gm.mode : "off", gm: typeof l3plPrefs === "function" ? JSON.parse(JSON.stringify(l3plPrefs().gm || {})) : {}, prefs: pr };
  }
  if (has("lager")) {   // Lager-menyn: 2D-lager, placerade objekt, bakgrundskarta
    const L = {}; if (typeof layerState !== "undefined") Object.entries(layerState).forEach(([k, x]) => { if (x && typeof x === "object" && "visible" in x) L[k] = [!!x.visible, Number(x.opacity)]; });
    st.lager = { ls: L, placed: l3Prefs().placedOn !== false, map: l3Prefs().mapOn === true, labels: l3Prefs().labels !== false };
  }
  if (has("bub") && typeof l3bubViewState === "function") { try { st.bub = l3bubViewState(); } catch (e) { console.warn("Bubblor i vyn", e); } }
  if (has("rutnat") && typeof l3gd !== "undefined") st.grids = { all: l3Prefs().gdAll !== false, vis: l3gd.list.map(g => [g.id, !!g.vis]) };
  return st;
}
function l3ViewApplyState(v) {
  if (typeof l3bub !== "undefined") { if (v.bub && typeof l3bubViewApply === "function") l3bubViewApply(v.bub); else { l3bub.frozen = null; l3bub.ovr.clear(); l3bub.autoSig = ""; l3bub.sig = ""; } }
  if (v.visn && typeof v.visn === "object") {
    const V = v.visn; try {
      Object.entries(V.prefs || {}).forEach(([k, val]) => { if (k === "plan" && typeof val !== "boolean") return; if (k === "plan") { const c = document.getElementById("v3ShowPlan"); if (c && c.checked !== !!val) { c.checked = !!val; c.dispatchEvent(new Event("change")); } else l3SetPref("plan", val); } else l3SetPref(k, val); });
      if (typeof l3plSet === "function") l3plSet("gm", V.gm || {});
      if (typeof l3gmSetMode === "function" && l3gm.mode !== (V.mode || "off")) l3gmSetMode(V.mode || "off", true);
      if (typeof l3Original === "function" && !!l3b.orig !== !!V.orig) l3Original(!!V.orig);
      if (typeof l3gmApply === "function") l3gmApply(true); if (typeof l3RenderLabels === "function") l3RenderLabels(); if (typeof l3bRecolor === "function") l3bRecolor(); if (typeof l3UiOrigPill === "function") l3UiOrigPill(); l3Render();
    } catch (e) { console.warn("Visning i vyn", e); }
  }
  if (v.lager && typeof v.lager === "object") {
    try {
      const on = [], off = []; Object.entries(v.lager.ls || {}).forEach(([k, [vis, op]]) => { if (typeof layerState === "undefined" || !layerState[k]) return; if (Number.isFinite(op) && layerState[k].opacity !== op) layerState[k].opacity = op; if (!!layerState[k].visible !== vis) (vis ? on : off).push(k); });
      if (on.length && typeof setLayersVisible === "function") setLayersVisible(on, true); if (off.length && typeof setLayersVisible === "function") setLayersVisible(off, false);
      if (typeof saveLayerState === "function") saveLayerState(); if (typeof applyLayerCss === "function") applyLayerCss();
      if (typeof v.lager.placed === "boolean" && (l3Prefs().placedOn !== false) !== v.lager.placed && typeof l3PlacedShow === "function") l3PlacedShow(v.lager.placed);
      if (typeof v.lager.labels === "boolean") { l3SetPref("labels", v.lager.labels); if (typeof l3RenderLabels === "function") l3RenderLabels(); }
      if (typeof v.lager.map === "boolean" && (l3Prefs().mapOn === true) !== v.lager.map) { l3SetPref("mapOn", v.lager.map); if (typeof l3mapRefresh === "function") l3mapRefresh(false); }
      if (typeof l3LayersRender === "function") l3LayersRender(); l3Render();
    } catch (e) { console.warn("Lager i vyn", e); }
  }
  if (v.grids && typeof l3gd !== "undefined") { l3SetPref("gdAll", v.grids.all !== false); (v.grids.vis || []).forEach(([id, on]) => { const g = l3gd.list.find(x => x.id === id); if (g) g.vis = !!on; }); l3gdDraw(); }
  if (Array.isArray(v.meas) && typeof l3m !== "undefined") { const on = new Set(v.meas); l3m.list.forEach(m => { m.hid = !on.has(m.id); }); l3mDraw(); if (typeof l3mRenderBar === "function") l3mRenderBar(); }
  if (typeof v.kHidden === "boolean" && typeof l3k !== "undefined" && l3k.hidden !== v.kHidden) { l3kToggle(); }
  if (typeof v.photos === "boolean" && typeof l3phOn === "function" && l3phOn() !== v.photos) l3phToggle(v.photos);
  if (Array.isArray(v.clouds) && typeof l3pc !== "undefined") v.clouds.forEach(([id, on]) => { const c = l3pc.clouds.find(x => x.id === id); if (c && c.visible !== on) l3pcShow(id, on); });
  if (Array.isArray(v.models) && typeof l3b !== "undefined") {   // vilka IFC-modeller (från Trimble Connect) som syns i vyn
    let ch = false;
    v.models.forEach(([id, on]) => { const m = l3b.models.find(x => x.id === id); if (m && (m.visible !== false) !== !!on) { m.visible = !!on; m.meshes.forEach(x => { x.visible = !!on; }); ch = true; } });
    if (ch && typeof l3LayersRender === "function") l3LayersRender();
    // Modeller som var tända när vyn sparades men inte är inlästa nu läses in (ur cachen om de finns).
    const miss = (v.msrc || []).filter(w => w && w.id && !l3b.models.some(x => x.id === w.id));
    if (miss.length && typeof l3bLoad === "function") { l3Status(`Läser in ${miss.length} modell${miss.length > 1 ? "er" : ""} som hör till vyn…`); l3bLoad(miss).then(() => { if (typeof l3RenderLegend === "function") l3RenderLegend(); l3Render(); if (typeof l3LayersRender === "function") l3LayersRender(); }).catch(e => console.warn("Vyn: modell kunde inte läsas in", e)); }
  }
  if (v.vm && typeof l3vmSet === "function" && l3vmPref() !== v.vm) l3vmSet(v.vm, true);
  if (v.date) { const d = document.getElementById("dateInput"); if (d && d.value !== v.date) { d.value = v.date; d.dispatchEvent(new Event("change")); if (typeof l3SyncDate === "function") l3SyncDate(); } }
  if (v.hid && typeof l3VisApply === "function") {
    const want = new Set(v.hid.guids || []), meshes = typeof l3b !== "undefined" ? l3b.models.flatMap(m => m.meshes.map(x => { const u = x.userData.l3b; return [x, u ? Uint32Array.from(u.ranges.map((r, i) => (r.guid && want.has(r.guid) ? i : -1)).filter(i => i >= 0)) : []]; })) : [];
    l3VisApply({ hidden: v.hid.place || [], hiddenObjs: v.hid.objs || [], isolated: !!v.hid.iso, bldg: typeof v.hid.bldg === "boolean" ? v.hid.bldg : l3.groups.bldg.visible, obj: typeof v.hid.obj === "boolean" ? v.hid.obj : (l3.objMesh ? l3.objMesh.visible : true), meshes });
  }
}
/* Tid för övergången mellan vyer (sekunder, 0 = direkt) – väljs i snabbknappen för vyer. */
function l3ViewMs() { const v = Number(l3Prefs().viewSec); return Number.isFinite(v) && v >= 0 ? Math.round(Math.min(60, v) * 1000) : 450; }
function l3GoView(i) {
  const v = i && typeof i === "object" ? i : l3SavedViews()[i];
  if (!v) return;
  const O = l3.O, S = a => new THREE.Vector3(a[0] - O[0], a[1] - O[1], a[2] - O[2]);
  l3StopFly();
  if (l3IsOrtho() !== !!v.ortho) l3SetProjection(!!v.ortho);
  const T = S(v.t), P = S(v.p), dir = P.clone().sub(T);
  const dist = v.ortho ? L3_ORTHO_H / (Math.max(1e-4, v.zoom || 1) * 2 * Math.tan(THREE.MathUtils.degToRad(25))) : dir.length();
  // Snitten i vyn.
  if (l3vHas(v, "clips")) l3.clips = (v.clips || []).map(c => { const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...c.n), S(c.p)); return { plane, base: Number.isFinite(c.base) ? c.base : plane.constant, off: Number.isFinite(c.off) ? c.off : 0, anchor: c.a ? S(c.a) : undefined, label: c.label || "Snitt" }; });
  l3ViewApplyState(v);
  // Snittfönstret öppnas inte av sig självt (Victor 2026-10-10) – saxarna i bilden flyttar snitten; är det öppet uppdateras det.
  l3ApplyClips(); if (!l3.clips.length) l3DlgClose("v3Clip"); else if (document.getElementById("v3Clip") && !document.getElementById("v3Clip").classList.contains("hidden")) l3RenderClipDlg();
  l3FlyTo(T, dist, dir, l3ViewMs());
  // Exakt samma bild varje gång: efter flygningen sätts kamera, mål och zoom till precis det som sparades.
  const snap = () => { try { cam.position.copy(P); l3.orbit.target.copy(T); if (v.ortho && Number.isFinite(v.zoom)) cam.zoom = v.zoom; cam.updateProjectionMatrix(); l3.orbit.update(); if (typeof l3bub !== "undefined") l3bub.autoSig = ""; l3Render(); } catch (e) { /* */ } };
  const cam = l3.camera, id = l3.flyId; setTimeout(() => { if (l3.flyId === id) snap(); }, l3ViewMs() + 80);
  l3.curView = v.name;
  const cv = l3.renderer.domElement, asp = cv.clientHeight ? cv.clientWidth / cv.clientHeight : 0;
  l3Status(v.asp && asp && Math.abs(asp / v.asp - 1) > 0.03 ? `Vy: ${v.name} – bildytan har ett annat format än när vyn sparades (docka menyerna som då för exakt samma utsnitt).` : `Vy: ${v.name}`);
}
function l3DelView(i) { const list = l3SavedViews(); const v = list.splice(i, 1)[0]; l3StoreViews(list, v ? { del: v.name } : undefined); l3RenderSavedViews(); if (v) l3Status(`Vyn "${v.name}" borttagen.`); }
function l3RenderSavedViews() {
  const host = document.getElementById("v3SavedViews");
  if (!host) return;
  const list = l3SavedViews();
  host.innerHTML = list.length ? list.map((v, i) => `<div class="v3-sv"><button type="button" data-svgo="${i}" title="Gå till vyn${l3vChips(v) ? " – sparat: Kamera" + l3vChips(v).map(x => ", " + x).join("") : v.meas ? " – kameran, snitt, mått, kommentarer, foton och dolda objekt som när vyn sparades" : ""}">${escHtml(v.name)}${v.clips && v.clips.length ? ` <em>· ${v.clips.length} snitt</em>` : ""}${v.meas && v.meas.length ? ` <em>· ${v.meas.length} mått</em>` : ""}${l3vChips(v) ? ` <em class="v3-sv-chips">· ${l3vChips(v).length ? l3vChips(v).length + " delar" : "bara kamera"}</em>` : ""}</button><button type="button" class="v3-sv-x" data-svdel="${i}" title="Ta bort vyn">✕</button></div>`).join("") : `<div class="v3-pop-hint">Inga sparade vyer än.</div>`;
  host.querySelectorAll("[data-svgo]").forEach(b => { b.onclick = () => { l3HideMenus(); l3GoView(+b.dataset.svgo); }; });
  host.querySelectorAll("[data-svdel]").forEach(b => { b.onclick = e => { e.stopPropagation(); l3DelView(+b.dataset.svdel); }; });
  l3QvRender();
  if (typeof l3TcViewsRender === "function") l3TcViewsRender();
}

/* ---- Snabbknapp för sparade vyer (mobil) --------------------------------------------------------------------------------------------------
   En liten knapp nere till höger i bilden. Trycker man fälls en lista upp med de sparade vyerna – ett tryck går dit. Finns på både dator och mobil. */
/* Vylistan: datum och storlek (Victor 2026-11-11: "ändra storlek, ta bort och uppdatera vyer, och se vilket datum den skapades"). */
function l3vDate(iso, long) { const d = new Date(iso); if (isNaN(d)) return ""; return d.toLocaleDateString("sv-SE", long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }); }
function l3QvSize(box) {
  const pan = box.querySelector(".v3-qv-p"); if (!pan) return; const P = l3Prefs(), cv = document.getElementById("v3Canvas"), W = cv ? cv.clientWidth : innerWidth, H = cv ? cv.clientHeight : innerHeight;
  const clampW = w => Math.max(200, Math.min(w, Math.max(200, W - 40))), clampH = h => Math.max(140, Math.min(h, Math.max(140, H - 90)));
  if (Number(P.qvW) > 0) pan.style.width = clampW(Number(P.qvW)) + "px"; if (Number(P.qvH) > 0) pan.style.maxHeight = clampH(Number(P.qvH)) + "px";
  const g = pan.querySelector(".v3-qv-grip"); if (!g) return;
  g.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); const r = pan.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, w0 = r.width, h0 = r.height;
    const mv = ev => { pan.style.width = clampW(w0 + (x0 - ev.clientX)) + "px"; pan.style.maxHeight = clampH(h0 + (y0 - ev.clientY)) + "px"; };
    const up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); g.removeEventListener("pointercancel", up); const b = pan.getBoundingClientRect(); l3SetPref("qvW", Math.round(b.width)); l3SetPref("qvH", Math.round(b.height)); };
    g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
  };
}
const l3QvOn = () => true; // på både dator och mobil
function l3QvRender() {
  const cv = document.getElementById("v3Canvas"); if (!cv) return;
  let box = document.getElementById("v3Qv");
  if (!box) {
    box = document.createElement("div"); box.id = "v3Qv"; box.className = "v3-qv"; cv.appendChild(box);
    ["pointerdown", "pointerup", "wheel", "click", "dblclick", "contextmenu"].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.qv === "toggle") { box.classList.toggle("open"); return; }
      if (b.dataset.qvsec != null) { const v = Number(b.dataset.qvsec); l3SetPref("viewSec", v); l3QvRender(); box.classList.add("open"); return; }
      if (b.dataset.qvupd != null) { const v = l3SavedViews()[+b.dataset.qvupd]; if (v) { l3SaveView(v.name, Array.isArray(v.parts) ? v.parts : undefined); l3QvRender(); box.classList.add("open"); } return; }
      if (b.dataset.qvdel != null) { const i = +b.dataset.qvdel, v = l3SavedViews()[i]; if (!v) return; (typeof uiConfirm === "function" ? uiConfirm(`Ta bort vyn "${v.name}"?`, { ok: "Ta bort" }) : Promise.resolve(true)).then(ok => { if (ok) { l3DelView(i); box.classList.add("open"); } }); return; }
      if (b.dataset.qvgo != null) { box.classList.remove("open"); l3GoView(+b.dataset.qvgo); return; }
      if (b.dataset.qv === "saveopt") { box.classList.remove("open"); l3SaveViewAsk(""); return; }
      if (b.dataset.qv === "save") { box.classList.remove("open"); if (typeof uiPrompt === "function") uiPrompt("Namn på vyn", "").then(n => { if (n != null) l3SaveView(n); }); else l3SaveView(""); }
    });
    box.addEventListener("change", e => { const i = e.target.closest && e.target.closest("input[data-qvsecin]"); if (!i) return; const v = Math.max(0, Math.min(60, Number(String(i.value).replace(",", ".")))); if (Number.isFinite(v)) { l3SetPref("viewSec", v); l3QvRender(); box.classList.add("open"); } });
    box.addEventListener("keydown", e => { e.stopPropagation(); });
    document.addEventListener("pointerdown", e => { if (box.classList.contains("open") && !box.contains(e.target)) box.classList.remove("open"); }, true);
  }
  box.hidden = !l3QvOn();
  const list = l3SavedViews();
  const sec = l3ViewMs() / 1000, secTxt = String(sec).replace(".", ",");
  box.innerHTML = `<div class="v3-qv-p"><i class="v3-qv-grip" title="Dra för att ändra storlek på listan" aria-hidden="true"></i><div class="v3-qv-sec" title="Hur många sekunder kameran tar på sig mellan vyerna – Direkt för omedelbart byte"><span>Övergång</span><button type="button" data-qvsec="0" class="${sec === 0 ? "on" : ""}">Direkt</button><button type="button" data-qvsec="1" class="${sec === 1 ? "on" : ""}">1 s</button><button type="button" data-qvsec="3" class="${sec === 3 ? "on" : ""}">3 s</button><input type="number" min="0" max="60" step="0.5" value="${secTxt.replace(",", ".")}" data-qvsecin aria-label="Sekunder"><em>s</em></div>${list.length ? list.map((v, i) => `<div class="v3-qv-r"><button type="button" class="v3-qv-v" data-qvgo="${i}" title="Gå till vyn${v.at ? " · skapad " + l3vDate(v.at, true) : ""}${v.upd ? " · uppdaterad " + l3vDate(v.upd, true) : ""}">${v.img ? `<img class="v3-qv-th" src="${v.img}" alt="" loading="lazy" width="56" height="36">` : ""}<span class="v3-qv-t"><b>${escHtml(v.name)}</b>${v.at ? `<em>${l3vDate(v.at)}${v.upd ? " · uppd. " + l3vDate(v.upd) : ""}</em>` : ""}</span></button><button type="button" class="v3-qv-i" data-qvupd="${i}" title="Uppdatera vyn till det du ser nu (samma namn, samma sparade delar)" aria-label="Uppdatera ${escHtml(v.name)}">↻</button><button type="button" class="v3-qv-i v3-qv-x" data-qvdel="${i}" title="Ta bort vyn" aria-label="Ta bort ${escHtml(v.name)}">✕</button></div>`).join("") : `<div class="v3-qv-none">Inga sparade vyer än.</div>`}<div class="v3-qv-sr"><button type="button" class="v3-qv-s" data-qv="save" title="Direktspar: sparar med senast valda delar">＋ Spara vyn här</button><button type="button" class="v3-qv-s v3-qv-so" data-qv="saveopt" title="Välj vad som ska sparas i vyn">Val…</button></div></div><button type="button" class="v3-qv-b" data-qv="toggle" aria-label="Sparade vyer" title="Sparade vyer"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>${list.length ? `<i>${list.length}</i>` : ""}</button>`;
  l3QvSize(box);
  if (typeof l3ptSync === "function") l3ptSync(); if (typeof l3spSync === "function") l3spSync();   // punktmolns- och ritningsknapparna ligger i samma kolumn, ovanför vy-knappen
}
window.addEventListener("resize", () => { const b = document.getElementById("v3Qv"); if (b) b.hidden = !l3QvOn(); });

// ---------------------------------------------------------------------
// iPad/iPhone: knappar för det som annars kräver tangentbordet (Esc, Enter, skriva ett mått)
// ---------------------------------------------------------------------
function l3FakeKey(key) {
  const e = { key, target: document.body, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() {}, stopImmediatePropagation() {}, stopPropagation() {} };
  l3Key(e);
}
function l3TouchBarUpdate() {
  if (!l3) return;
  let bar = l3.touchBar;
  if (!bar) {
    bar = document.createElement("div"); bar.className = "v3-touchbar hidden";
    bar.innerHTML = `<button type="button" data-tb="num" title="Skriv ett exakt mått (avstånd, vinkel eller dx;dy;dz)">123 Mått…</button><button type="button" data-tb="done">✓ Klar</button><button type="button" data-tb="cancel">✕ Avbryt</button>`;
    l3.renderer.domElement.parentElement.appendChild(bar); l3.touchBar = bar;
    bar.onclick = e => e.stopPropagation();
    bar.querySelector('[data-tb="cancel"]').onclick = () => l3FakeKey("Escape");
    bar.querySelector('[data-tb="done"]').onclick = () => l3FakeKey("Enter");
    bar.querySelector('[data-tb="num"]').onclick = async () => {
      const lbl = l3.tool === "rotate" ? "Vinkel i grader (minus = medurs):" : "Avstånd i meter – eller dx;dy;dz från baspunkten:";
      const v = await uiPrompt(lbl, "");
      if (v === null || !v.trim()) return;
      l3t.vcb = v.trim(); l3FakeKey("Enter");
    };
  }
  const t = l3.tool || "select", st = (typeof l3t !== "undefined" && l3t.step) || 0;
  // Smal skärm: fästlägesraden visas bara när man pekar ut punkter.
  const host = l3.renderer.domElement.parentElement, mode = t === "select" && !l3.addType && !l3.dlgPick && !l3.clipPick && !l3.vPick ? "select" : "pick";
  if (host.dataset.tool !== mode) host.dataset.tool = mode;
  const area = t === "measure" && (l3t.mp || []).length;
  const num = (t === "move" || t === "measure" || (t === "rotate" && st === 2)) && st > 0;
  const done = !!l3.fenceId || (area && (l3Prefs().measure === "area" || l3Prefs().measure === "poly"));
  const cancel = st > 0 || area || !!l3.addType || !!l3.dlgPick || !!l3.clipPick || !!l3.vPick || t !== "select";
  const show = l3IsTouch() && (num || done || cancel);
  bar.classList.toggle("hidden", !show);
  if (!show) return;
  bar.querySelector('[data-tb="num"]').classList.toggle("hidden", !num);
  bar.querySelector('[data-tb="done"]').classList.toggle("hidden", !done);
  const cl = st > 0 || area || l3.addType || l3.dlgPick || l3.clipPick || l3.vPick ? "✕ Avbryt" : "✕ Välj", cb = bar.querySelector('[data-tb="cancel"]');
  if (cb.dataset.lbl !== cl) { cb.dataset.lbl = cl; cb.textContent = cl; } // bara vid ändring (ikonerna byts in automatiskt)
}
/* iPhone: arket nedtill täcker nedre halvan – flytta vyn så att det markerade hamnar i övre delen. */
function l3KeepSelVisible() {
  if (!l3 || window.innerWidth >= 700 || l3.sel.size !== 1) return;
  const g = l3.placeMeshes.get([...l3.sel][0]); if (!g) return;
  const P = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  const el = l3.renderer.domElement, h = el.clientHeight || 1, q = P.clone().project(l3.camera), y = (1 - q.y) / 2 * h;
  if (q.z > 1 || y < h * 0.45) return;
  const want = new THREE.Vector2(q.x, 1 - 2 * 0.28); // samma x, 28 % från överkanten
  const rc = new THREE.Raycaster(); rc.setFromCamera(want, l3.camera);
  const n = l3.camera.getWorldDirection(new THREE.Vector3()), Q = rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, P), new THREE.Vector3());
  if (!Q) return;
  const d = P.clone().sub(Q);
  l3StopFly(); l3.camera.position.add(d); l3.orbit.target.add(d); l3.orbit.update(); l3Render();
}

/* Verktygsraden på smal skärm (Victor 2026-10-11: "jag kan inte öppna alla menyer i 3d-vyn"): det som inte får
   plats göms bakifrån och ligger under ⋯ Mer – inget hamnar utanför skärmen. Tillbaka, verktygen (Välj, Flytta …)
   står alltid kvar. Menyknapparna (Vyer, Visa, Redigera) göms men deras menyer finns kvar och öppnas från Mer. */
function l3BarFit() {
  const bar = document.querySelector("#view3d .v3-bar");
  if (!bar || !l3) return;   // kan anropas innan 3D-vyn har laddats klart
  let more = document.getElementById("v3More");
  if (!more) {
    more = document.createElement("button"); more.type = "button"; more.id = "v3More"; more.className = "v3-ghost"; more.title = "Fler verktyg och menyer";
    more.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
    bar.appendChild(more);
    const pop = document.createElement("div"); pop.id = "v3MorePop"; pop.className = "v3-pop v3-more hidden";
    bar.appendChild(pop);
    pop.onclick = e => e.stopPropagation();
    more.onclick = e => { e.stopPropagation(); const open = pop.classList.contains("hidden"); l3HideMenus(); if (open) { l3MoreRender(); pop.classList.remove("hidden"); } };
  }
  bar.querySelectorAll("[data-ovf]").forEach(el => { el.style.display = ""; delete el.dataset.ovf; });
  more.style.display = "none"; l3.barHidden = [];
  if (bar.scrollWidth <= bar.clientWidth + 1) return;
  more.style.display = "";
  // Ordningen de göms i (det som används minst först). Tillbaka, Välj, Flytta och Ångra står alltid kvar.
  const q = sel => bar.querySelector(sel);
  const order = ["#v3TextBtn", "#v3GridBtn", "#v3DockBtn", "#v3DlIfc", "#v3SaveIfc", "#v3HelpBtn", "#v3SunBtn", "#v3AnBtn", "#v3ViewsBtn", "#v3Fit", "#v3PrintBtn", "#v3PhotoBtn", "#v3ClipBtn", "#v3EditBtn", "#v3ShowBtn", '[data-v3tool="align"]', "#v3Multi", '[data-v3tool="rotate"]', "#v3Redo", '[data-v3tool="measure"]', '[data-v3tool="draw"]', '[data-v3tool="model"]'].map(q).filter(b => b && b.offsetWidth);
  const hidden = [];
  for (const b of order) {
    if (bar.scrollWidth <= bar.clientWidth + 1) break;
    b.style.display = "none"; b.dataset.ovf = "1"; hidden.push(b);
  }
  // I menyn i samma ordning som i raden.
  const all = [...bar.querySelectorAll("button")];
  hidden.sort((a, b) => all.indexOf(a) - all.indexOf(b));
  l3.barHidden = hidden;
}
function l3MoreRender() {
  const pop = document.getElementById("v3MorePop");
  if (!pop) return;
  const name = b => String(b.title || b.textContent.trim() || b.dataset.tip || b.getAttribute("aria-label") || (b.id === "v3Redo" ? "Gör om" : "")).split(/\s[–(]|:/)[0].trim() || "Knapp";
  pop.innerHTML = "";
  (l3.barHidden || []).forEach(b => {
    const r = document.createElement("button"); r.type = "button"; r.disabled = !!b.disabled;
    const ic = b.querySelector("svg"); r.innerHTML = (ic ? ic.outerHTML : "") + `<span>${escHtml(name(b))}</span>`;
    r.onclick = e => { e.stopPropagation(); pop.classList.add("hidden"); b.click(); };
    pop.appendChild(r);
  });
}

/* ---- Startvy (Victor 2026-10-14): exakt det som är ikryssat och inställt när man sparar läggs tillbaka varje gång 3D-editorn öppnas ----
   Kamera, snitt och vad som syns (som en sparad vy) + visningsval (ritning, objekt, bubblor …), 3D-läget (Alla/Tid …), datum,
   tidplan (Powerproject/Excel), färger och färgskala, film- och Gantt-inställningar, vänsterflik och om Gantten är öppen. */
const L3_START_PREFS = ["plan", "objs", "labels", "legend", "pal", "bubOn", "bubScope", "bubMax", "bubProg", "bubFields", "bubLine", "bubNeutral", "actOutline", "ortho"];
const L3_START_PLAN_SKIP = ["films", "keys"]; // sparade filmer och kameranycklar är egna listor
function l3StartGet() { const m = l3Prefs().startView || {}; return m[l3ViewKey()] || null; }
function l3StartSnapshot() {
  const P = l3Prefs(), pp = l3plPrefs(), prefs = {}, plan = {};
  L3_START_PREFS.forEach(k => { if (P[k] !== undefined) prefs[k] = JSON.parse(JSON.stringify(P[k])); });
  Object.keys(pp).forEach(k => { if (!L3_START_PLAN_SKIP.includes(k)) plan[k] = JSON.parse(JSON.stringify(pp[k])); });
  const tab = document.querySelector("[data-paltab].on, [data-paltab].active"), cfg = typeof l3gmCfg === "function" ? l3gmCfg() : null;
  return { at: new Date().toISOString(), v: l3MakeView("Startvy"), prefs, plan, date: $("dateInput").value || "", mode: typeof l3gm !== "undefined" ? l3gm.mode : "off", dock: !!(typeof l3pl !== "undefined" && l3pl.dock), tab: tab ? tab.dataset.paltab : "", colors: settings.statusColors ? { ...settings.statusColors } : null, opacities: settings.statusOpacities ? { ...settings.statusOpacities } : null, cfg: cfg ? { future: cfg.future, strict: cfg.strict, scale: cfg.scale } : null };
}
async function l3StartSave() {
  const old = l3StartGet();
  if (old && !(await uiConfirm(`Det finns redan en startvy (sparad ${old.at.slice(0, 16).replace("T", " ")}). Ersätta den med det du ser nu?`, { ok: "Ersätt startvyn" }))) return;
  const all = { ...(l3Prefs().startView || {}) }; all[l3ViewKey()] = l3StartSnapshot(); l3SetPref("startView", all);
  l3StartInfo(); l3Status("Startvyn sparad – den läggs tillbaka varje gång 3D-editorn öppnas.");
}
function l3StartClear() { const all = { ...(l3Prefs().startView || {}) }; delete all[l3ViewKey()]; l3SetPref("startView", all); l3StartInfo(); l3Status("Startvyn borttagen."); }
function l3StartInfo() { const el = document.getElementById("v3SvStartInfo"), s = l3StartGet(); if (el) el.textContent = s ? `Startvy sparad ${s.at.slice(0, 16).replace("T", " ")}${s.date ? " · datum " + s.date : ""}${s.mode && s.mode !== "off" ? " · läge " + s.mode : ""}` : "Ingen startvy – 3D öppnas som du lämnade det."; const c = document.getElementById("v3SvStartClr"); if (c) c.disabled = !s; }
/* Före gränssnittet byggs: visningsvalen och tidplansvalen läggs tillbaka så att rutorna visar dem. */
function l3StartApplyPrefs() {
  const s = l3StartGet(); if (!s || window.__l3StartPrefs) return; window.__l3StartPrefs = true;
  Object.entries(s.prefs || {}).forEach(([k, v]) => { if (k === "plan" && typeof v !== "boolean") return; l3SetPref(k, v); });
  const pp = { ...l3plPrefs() }; Object.entries(s.plan || {}).forEach(([k, v]) => { pp[k] = v; }); l3SetPref("plan", pp);
  if (s.colors) { settings.statusColors = { ...s.colors }; if (s.opacities) settings.statusOpacities = { ...s.opacities }; try { localStorage.setItem("4dplan-settings", JSON.stringify(settings)); } catch (e) { /* */ } }
}
/* Efter att scenen byggts: kamera, snitt, synlighet, datum, 3D-läge, Gantten och vänsterfliken. */
async function l3StartApply() {
  const s = l3StartGet(); if (!s || window.__l3StartApplied) return; window.__l3StartApplied = true;
  try {
    const keepDate = l3Prefs().startToday === false;   // "Starta alltid på dagens datum" (Visning) går före startlägets sparade datum
    if (s.date && keepDate) { $("dateInput").value = s.date; $("dateInput").dispatchEvent(new Event("change")); if (typeof l3SyncDate === "function") l3SyncDate(); }
    if (typeof l3plLoad === "function" && typeof l3pl !== "undefined" && !l3pl.rows) { try { await l3plLoad(); } catch (e) { /* tidplanen saknas */ } }
    if (s.mode && s.mode !== "off" && typeof l3gmSetMode === "function") { l3gmSetMode(s.mode, true); if (s.date && keepDate && typeof l3plSetDay === "function") l3plSetDay(s.date); }
    if (s.tab && typeof l3PalTab === "function") l3PalTab(s.tab);
    if (s.dock && typeof l3plDockToggle === "function" && !l3pl.dock) l3plDockToggle(true);
    if (typeof l3plRenderTab === "function") l3plRenderTab();
    // Kamera, snitt och synlighet som en sparad vy (utan att lägga den i listan).
    l3GoView({ ...s.v, name: "Startvy" }); // vyn läses in direkt, den läggs aldrig i listan
    if (typeof l3gmApply === "function") l3gmApply(true);
    l3Status("Startvyn är inläst.");
  } catch (e) { console.warn("Startvyn", e); }
}
