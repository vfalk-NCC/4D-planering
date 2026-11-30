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
  const mk = (cls, txt, title, pos, down, dbl) => { const el = document.createElement("button"); el.type = "button"; el.className = cls; if (txt) el.textContent = txt; el.title = title; el.onclick = e => e.stopPropagation(); el.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); down(e, el); }; if (dbl) { el.ondblclick = e => { e.stopPropagation(); dbl(); }; el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); dbl(); }; } host.appendChild(el); l3lh.els.push({ el, pos }); return el; };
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

/* ---- Smarta verktyg för en ritad linje (Victor 2026-11-30: "klickar ut en polyline som följer vägen … något smartare sätt … för detta är tidskrävande") ----
   ↯ Följ vägen: klicka ut några punkter grovt (eller bara start och slut) i en planvy, markera linjen och tryck Följ vägen. Linjen drar sig själv längs vägen mellan punkterna
     genom att följa det du ser i 3D-vyn (ortofoto/punktmoln): vägens färg tas från punkterna och en kortaste-väg-sökning (som magnetiskt lasso) följer den, bort från kanter.
   ⤓ Lägg på marken: punkterna får markens höjd (punktmoln eller modell) och långa sträckor delas så att linjen följer terrängen.
   Förenkla: tar bort onödiga punkter (Douglas–Peucker) inom valt avstånd – bra efter Följ vägen. Allt går att ångra. */
function l3lhSideHtml(p) {
  if (!p || !p.m || p.m.k !== "curve" || p.glowSrc) return "";
  const tol = Number(l3lh.tol) || 0.5;
  return `<div class="v3-sec">Linje</div>
    <button type="button" class="v3-wide v3-primary" data-lhact="trace" title="Klicka ut några punkter grovt längs vägen (i en planvy) och tryck här – linjen följer vägen i bilden (ortofoto eller punktmoln) mellan punkterna">↯ Följ vägen</button>
    <button type="button" class="v3-wide" data-lhact="drape" title="Punkterna får markens höjd (punktmoln eller modell) och långa sträckor delas så att linjen följer terrängen">⤓ Lägg på marken</button>
    <div class="v3-grid"><label><span>Förenkla (m)</span><div class="v3-in"><input type="text" inputmode="decimal" id="v3LhTol" value="${String(tol).replace(".", ",")}" /><em>m</em></div></label><button type="button" data-lhact="simplify" title="Tar bort onödiga punkter inom avståndet (Douglas–Peucker)">Förenkla</button></div>`;
}
function l3lhSet(T, pts, label) {
  T.pts = pts; l3lhCommit(T); if (label) l3Status(label);
}
/* Förenkla (Douglas–Peucker i plan, höjden följer punkterna). */
function l3lhSimplify(P, tol, closed) {
  if (P.length < 3) return P.slice(); const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t)); };
  const st = [[0, P.length - 1]]; while (st.length) { const [a, b] = st.pop(); let m = -1, md = tol; for (let i = a + 1; i < b; i++) { const d = dist(P[i], P[a], P[b]); if (d > md) { md = d; m = i; } } if (m >= 0) { keep[m] = 1; st.push([a, m], [m, b]); } }
  return P.filter((q, i) => keep[i]);
}
/* Markhöjd: samma ytor som Byggväg ("den högsta ytan gäller"). */
async function l3lhGround(pts) {
  const srcs = typeof l3rDefaultSrc === "function" ? l3rDefaultSrc() : []; if (!srcs.length) return null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), m = 4, bd = { x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, y0: Math.min(...ys) - m, y1: Math.max(...ys) + m }, area = (bd.x1 - bd.x0) * (bd.y1 - bd.y0), cell = Math.max(0.25, Math.sqrt(area / 160000)), grids = [];
  for (const k of srcs) { const g = l3dfGrid(bd, cell); if (l3dfBuild(k, g)) { if (typeof l3dfFill === "function") l3dfFill(g, 6); grids.push(g); } await new Promise(r => setTimeout(r, 0)); }
  if (!grids.length) return null;
  return (x, y) => { let best = null; for (const g of grids) { const z = l3volGridZ(g, x, y); if (z !== null && Number.isFinite(z) && Math.abs(z) < 1e9 && (best === null || z > best)) best = z; } return best; };
}
async function l3lhDrape(T) {
  l3Status("Läser marken …"); const gz = await l3lhGround(T.pts); if (!gz) { l3Status("Hittar ingen mark att lägga linjen på – tänd ett punktmoln eller en 3D-modell.", true); return; }
  const out = [], step = 2, P = T.pts, n = P.length, closed = !!T.p.m.closed, N = closed ? n : n - 1; let hit = 0;
  for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / step)); for (let j = 0; j < k; j++) { const t = j / k, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = gz(x, y); if (z !== null) hit++; out.push([placeR3(x), placeR3(y), placeR3(z !== null ? z : a[2] + (b[2] - a[2]) * t)]); } }
  if (!closed) { const e = P[n - 1], z = gz(e[0], e[1]); out.push([e[0], e[1], placeR3(z !== null ? z : e[2])]); }
  l3lhSet(T, out, `Linjen ligger på marken (${out.length} punkter, ${hit} av dem med känd markhöjd).`);
}
/* Bilden av 3D-vyn utan markeringar, för spårningen. */
function l3lhSnapshot(p) {
  const dom = l3.renderer.domElement, g = l3.placeMeshes.get(p.id), gz = l3.gizmo && l3.gizmo.visible, vis = [];
  if (g) { vis.push([g, g.visible]); g.visible = false; }
  [l3.groups.tmp, l3.groups.meas, l3lh.prev].forEach(x => { if (x) { vis.push([x, x.visible]); x.visible = false; } });
  if (l3.gizmo) l3.gizmo.visible = false;
  const sc = Math.min(1, 1400 / dom.width), w = Math.max(2, Math.round(dom.width * sc)), h = Math.max(2, Math.round(dom.height * sc)), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  try { if (typeof l3pcRenderScene === "function") l3pcRenderScene(); else l3.renderer.render(l3.scene, l3.camera); cv.getContext("2d").drawImage(dom, 0, 0, w, h); } finally { vis.forEach(([o, v]) => { o.visible = v; }); if (l3.gizmo) l3.gizmo.visible = gz; }
  const im = cv.getContext("2d").getImageData(0, 0, w, h); l3Render(); return { w, h, d: im.data, sx: w / dom.clientWidth, sy: h / dom.clientHeight };
}
/* Kortaste-väg-sökning i en korridor kring sträckan a–b (bildpunkter). cost: kostnad per pixel. */
function l3lhLive(cost, W, H, a, b, R) {
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + R)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + R)), bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, inCorr = (x, y) => { const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t)) <= R; };
  const dist = new Float32Array(bw * bh).fill(Infinity), prev = new Int32Array(bw * bh).fill(-1), done = new Uint8Array(bw * bh), heap = [], push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const sx = Math.round(a[0]) - x0, sy = Math.round(a[1]) - y0, ex = Math.round(b[0]) - x0, ey = Math.round(b[1]) - y0; if (sx < 0 || sy < 0 || sx >= bw || sy >= bh || ex < 0 || ey < 0 || ex >= bw || ey >= bh) return null;
  dist[sy * bw + sx] = 0; push(sy * bw + sx, 0); const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]], target = ey * bw + ex;
  while (heap.length) { const [d, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === target) break; const kx = k % bw, ky = (k / bw) | 0; for (const [ox, oy, w] of N8) { const nx = kx + ox, ny = ky + oy; if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue; const nk = ny * bw + nx; if (done[nk] || !inCorr(nx + x0, ny + y0)) continue; const nd = d + w * cost[(ny + y0) * W + nx + x0]; if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nk, nd); } } }
  if (prev[target] < 0 && target !== sy * bw + sx) return null;
  const path = []; for (let k = target; k >= 0; k = prev[k]) { path.push([k % bw + x0, ((k / bw) | 0) + y0]); if (k === sy * bw + sx) break; } return path.reverse();
}
async function l3lhTrace(T) {
  const p = T.p, P = T.pts; if (P.length < 2) { l3Status("Linjen behöver minst två punkter.", true); return; }
  if (!l3.camera.isOrthographicCamera) l3Status("Tips: spårningen fungerar bäst i en planvy (Vyer → Uppifrån, parallell).");
  l3Status("Följer vägen i bilden …"); await new Promise(r => setTimeout(r, 30));
  const S = l3lhSnapshot(p), W = S.w, H = S.h, d = S.d, scr = q => { const v = l3ToScreen(new THREE.Vector3(q[0] - l3.O[0], q[1] - l3.O[1], q[2] - l3.O[2])); return v.behind ? null : [v.x * S.sx, v.y * S.sy]; };
  const sp = P.map(scr); if (sp.some(q => !q)) { l3Status("Linjens punkter måste synas i vyn.", true); return; }
  // vägens färg = medel av en liten ruta runt klickpunkterna
  const ref = [0, 0, 0]; let nRef = 0; sp.forEach(q => { for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) { const x = Math.round(q[0]) + ox, y = Math.round(q[1]) + oy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const o = (y * W + x) * 4; ref[0] += d[o]; ref[1] += d[o + 1]; ref[2] += d[o + 2]; nRef++; } });
  if (!nRef) { l3Status("Punkterna ligger utanför bilden.", true); return; } ref[0] /= nRef; ref[1] /= nRef; ref[2] /= nRef;
  const gray = new Float32Array(W * H); for (let i = 0; i < W * H; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const cost = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, o = i * 4, dc = Math.hypot(d[o] - ref[0], d[o + 1] - ref[1], d[o + 2] - ref[2]) / 441, gx = x > 0 && x < W - 1 ? gray[i + 1] - gray[i - 1] : 0, gy = y > 0 && y < H - 1 ? gray[i + W] - gray[i - W] : 0, ed = Math.min(1, Math.hypot(gx, gy) / 180); cost[i] = 0.15 + 4 * dc * dc + 2.5 * ed; }
  const ray = new THREE.Raycaster(), dom = l3.renderer.domElement, cw = dom.clientWidth, ch = dom.clientHeight, plane = new THREE.Plane(), pt = new THREE.Vector3();
  const unproj = (q, z) => { const nx = (q[0] / S.sx) / cw * 2 - 1, ny = -((q[1] / S.sy) / ch * 2 - 1); ray.setFromCamera(new THREE.Vector2(nx, ny), l3.camera); plane.set(new THREE.Vector3(0, 0, 1), -(z - l3.O[2])); return ray.ray.intersectPlane(plane, pt) ? [placeR3(pt.x + l3.O[0]), placeR3(pt.y + l3.O[1]), placeR3(z)] : null; };
  // klickpunkterna dras till vägens mitt: lägsta kostnaden inom några pixlar
  const snap = q => { let best = q, bc = Infinity; for (let oy = -10; oy <= 10; oy++) for (let ox = -10; ox <= 10; ox++) { const x = Math.round(q[0]) + ox, y = Math.round(q[1]) + oy; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue; const c = cost[y * W + x] + 0.01 * Math.hypot(ox, oy); if (c < bc) { bc = c; best = [x, y]; } } return best; };
  const sq = sp.map(snap), wp = sq.map((q, i) => unproj(q, P[i][2]) || P[i].slice()), out = [wp[0]]; let failed = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const a = sq[i], b = sq[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), R = Math.max(25, Math.min(120, len * 0.35)), path = l3lhLive(cost, W, H, a, b, R);
    await new Promise(r => setTimeout(r, 0));
    if (!path || path.length < 2) { failed++; out.push(wp[i + 1]); continue; }
    const simp = l3lhSimplify(path.map(q => [q[0], q[1], 0]), 1.5), total = path.length;
    simp.forEach((q, j) => { if (j === 0 || j === simp.length - 1) return; const f = path.findIndex(r => r[0] === q[0] && r[1] === q[1]) / Math.max(1, total - 1), w = unproj(q, P[i][2] + (P[i + 1][2] - P[i][2]) * f); if (w) out.push(w); });
    out.push(wp[i + 1]);
  }
  const fin = l3lhSimplify(out, 0.3);
  l3lhSet(T, fin, `Linjen följer vägen: ${fin.length} punkter${failed ? ` (${failed} sträcka${failed > 1 ? "r" : ""} gick inte att följa och är kvar som raka linjer)` : ""}. Justera med ringarna, eller Förenkla/Lägg på marken.`);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-lhact]"); if (!b) return; e.stopPropagation(); const T = l3lhTarget(); if (!T) { l3Status("Markera en ritad linje först.", true); return; }
  const a = b.dataset.lhact, ti = document.getElementById("v3LhTol"); if (ti) l3lh.tol = Number(String(ti.value).replace(",", ".")) || 0.5;
  if (a === "trace") l3lhTrace(T).catch(err => l3Status("Kunde inte följa vägen: " + err.message, true));
  else if (a === "drape") l3lhDrape(T).catch(err => l3Status("Kunde inte lägga på marken: " + err.message, true));
  else if (a === "simplify") { const out = l3lhSimplify(T.pts, l3lh.tol || 0.5, !!T.p.m.closed); if (out.length === T.pts.length) l3Status("Inga punkter att ta bort inom det avståndet."); else l3lhSet(T, out, `Förenklad: ${T.pts.length} → ${out.length} punkter.`); }
}, true);
