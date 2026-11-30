/* 3D-vyn – dragbara punkter på ritade linjer (Victor 2026-11-30: "jag vill ha handtag att dra linjerna jag ritar i 3D i, ska anpassa en linje efter en väg").
   Markera en ritad linje (Rita → Linje/Polylinje/Båge/Frihand): en ring visas vid varje punkt och ett + mitt på varje sträcka.
   Dra en ring – punkten fäster mot ytor (punktmoln, modell, mark) och linjen visas om medan du drar; släpp = linjen ändras (Ctrl+Z ångrar).
   + lägger till en punkt på sträckan, dubbelklick på en ring tar bort punkten (minst två kvar). Prefix l3lh. */
const l3lh = { els: [], sig: "", drag: false, work: null };
function l3lhClear() { l3lh.els.forEach(h => h.el.remove()); l3lh.els = []; l3lh.sig = ""; if (l3lh.prev) { l3Clear(l3lh.prev); } }
const l3lhRot = p => { const r = (Number(p.rot) || 0) * Math.PI / 180; return [Math.cos(r), Math.sin(r)]; };
/* Lokala punkter → världskoordinater och tillbaka (ankaret = objektets läge, vridning och "över ytan"). */
function l3lhWorld(p, q) { const [c, s] = l3lhRot(p); return [(Number(p.x) || 0) + q[0] * c - q[1] * s, (Number(p.y) || 0) + q[0] * s + q[1] * c, (Number(p.z) || 0) + (Number(p.dz) || 0) + (q[2] || 0)]; }
function l3lhLocal(p, w) { const [c, s] = l3lhRot(p), dx = w[0] - (Number(p.x) || 0), dy = w[1] - (Number(p.y) || 0); return [placeR3(dx * c + dy * s), placeR3(-dx * s + dy * c), placeR3(w[2] - (Number(p.z) || 0) - (Number(p.dz) || 0))]; }
function l3lhTarget() {
  const sel = typeof l3SelList === "function" ? l3SelList() : [];
  if (sel.length === 1 && sel[0].m && sel[0].m.k === "curve" && !sel[0].glowSrc && !(l3.hidden && l3.hidden.has(sel[0].id))) {
    const p = sel[0], key = [p.id, p.x, p.y, p.z, p.dz, p.rot, p.m.rev, (p.m.pts || []).length].join("|");
    if (!l3lh.work || l3lh.work.key !== key) l3lh.work = { key, p, pts: (p.m.pts || []).map(q => l3lhWorld(p, q)) };
    return l3lh.work;
  }
  l3lh.work = null; return null;
}
function l3lhPreview(T) {
  if (!l3lh.prev) { l3lh.prev = new THREE.Group(); l3.scene.add(l3lh.prev); } l3Clear(l3lh.prev); const O = l3.O, P = T.pts.slice(); if (T.p.m.closed && P.length > 2) P.push(P[0]);
  const g = new THREE.BufferGeometry().setFromPoints(P.map(q => new THREE.Vector3(q[0] - O[0], q[1] - O[1], q[2] - O[2] + 0.03)));
  const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xf59e0b, depthTest: false })); ln.renderOrder = 9; ln.raycast = () => {}; ln.userData.noHit = true; l3lh.prev.add(ln);
}
function l3lhCommit(T) {
  const p = T.p, loc = T.pts.map(q => l3lhLocal(p, q));
  modEdit(p, m => { m.pts = loc; }); l3lh.work = null; l3lhClear(); if (l3lh.prev) l3Clear(l3lh.prev);
  l3Status(`Linjen har ${loc.length} punkter. Dra en ring för att flytta, + lägger till, dubbelklick tar bort (Ctrl+Z ångrar).`);
}
function l3lhBuild(T) {
  l3lhClear(); if (!T || !l3 || !l3.renderer) return; const host = l3.renderer.domElement.parentElement, pts = T.pts, closed = !!T.p.m.closed; l3lh.sig = T.key;
  const mk = (cls, txt, title, pos, down, dbl) => { const el = document.createElement("button"); el.type = "button"; el.className = cls; if (txt) el.textContent = txt; el.title = title; el.onclick = e => e.stopPropagation(); el.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); down(e, el); }; if (dbl) el.ondblclick = e => { e.stopPropagation(); dbl(); }; host.appendChild(el); l3lh.els.push({ el, pos }); return el; };
  pts.forEach((pt, vi) => mk("v3-mhandle", "", "Dra för att flytta punkten (fäster mot ytor) – dubbelklick tar bort den", () => pts[vi], (e, el) => {
    el.classList.add("drag"); l3lh.drag = true; el.setPointerCapture && el.setPointerCapture(e.pointerId);
    const mv = ev => { const s2 = l3Snap(ev); if (s2) { pts[vi] = [placeR3(s2.point.x + l3.O[0]), placeR3(s2.point.y + l3.O[1]), placeR3(s2.point.z + l3.O[2])]; l3lhPreview(T); l3lhPlace(); l3Render(); } }, up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); l3lh.drag = false; if (JSON.stringify(pts) !== JSON.stringify((T.p.m.pts || []).map(q => l3lhWorld(T.p, q)))) l3lhCommit(T); else l3lhClear(); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); }, () => { if (pts.length > 2) { pts.splice(vi, 1); l3lhCommit(T); } }));
  const n = closed ? pts.length : pts.length - 1;
  for (let vi = 0; vi < n; vi++) mk("v3-mplus", "+", "Lägg till en punkt här", () => { const a = pts[vi], b = pts[(vi + 1) % pts.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }, () => { const a = pts[vi], b = pts[(vi + 1) % pts.length]; pts.splice(vi + 1, 0, [placeR3((a[0] + b[0]) / 2), placeR3((a[1] + b[1]) / 2), placeR3((a[2] + b[2]) / 2)]); l3lhCommit(T); });
  l3lhPlace();
}
/* Anropas vid varje bild (renderkroken): bygger om ringarna när målet ändrats och placerar dem på skärmen. */
function l3lhPlace() {
  if (!l3 || !l3.renderer) return;
  if (!l3lh.drag) { const T = l3lhTarget(), sig = T ? T.key : ""; if (sig !== l3lh.sig) { if (T) { l3lhBuild(T); return; } l3lhClear(); return; } }
  const O = l3.O; l3lh.els.forEach(h => { const p = h.pos(); if (!p) { h.el.style.display = "none"; return; } const q = l3ToScreen(new THREE.Vector3(p[0] - O[0], p[1] - O[1], p[2] - O[2] + 0.1)); h.el.style.display = q.behind ? "none" : "block"; h.el.style.left = q.x + "px"; h.el.style.top = q.y + "px"; });
}
