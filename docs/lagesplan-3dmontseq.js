/* 3D-editorn – Montagesekvenser i Montageordningen (Victor 2026-12-21: "Skulle den kunna gå att använda för montagesekvenser också?
   Om jag t.ex vill köra fram med kranar och lyfta ett stålparti" + "koppla till datum och när jag flyttar modeller där ska det inte
   påverka min 3d-editor placering av modellerna").

   Varje steg i montageordningen kan få händelser på en egen klocka (minuter från stegets starttid, stegets datum gäller):
   – Kör in / Kör ut / Flytta: kranen kör längs en klickad bana. Kör in slutar där kranen står, kör ut börjar där.
   – Lyft: kroken sänks vid upplaget, lasten (stegets objekt eller egna) lyfts, svängs runt kranen och sänks på sin plats i modellen.
   – Sväng: överdelen vrids till en vinkel. Vänta: inget händer (t.ex. bultning).
   Händelserna efter varandra, eller "samtidigt med föregående" (två kranar).
   Allt är bara visning: kranens placering i 3D-editorn (p.x, p.y, p.rot, p.slew) och modellernas objekt ändras aldrig. Kranens läge
   mellan stegen följer sekvensen: där den slutar i ett steg står den i nästa. Börjar kranens första händelse med Kör in syns den
   inte före det; efter Kör ut syns den inte igen förrän nästa Kör in. Händelserna sparas i stegen (st.ev) i plan_assembly_sequences.json. */

const L3SQ_KIND = { drive: ["Kör", "#0ea5e9"], lift: ["Lyft", "#f59e0b"], slew: ["Sväng", "#8b5cf6"], wait: ["Vänta", "#64748b"] };
const L3SQ_DRIVE = { in: "Kör in", out: "Kör ut", move: "Flytta" };
const l3sq = { u: null, run: null, pick: null, G: null, hooks: new Map(), touched: new Map(), ov: new Map(), off: new Map(), sim: null, spd: 0.25, lastI: -1 };
const l3sqE = s => (typeof l3mtE === "function" ? l3mtE(s) : String(s == null ? "" : s));
const l3sqId = () => (typeof l3mtId === "function" ? l3mtId() : "e" + Math.random().toString(36).slice(2, 10));
const l3sqEase = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const l3sqSeg = (u, a, b) => l3sqEase((u - a) / (b - a));
const l3sqWrap = a => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
const l3sqClock = (t0, m) => { const [h, mi] = String(t0 || "07:00").split(":").map(Number), t = (h || 0) * 60 + (mi || 0) + Math.round(m); return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

/* ---- Kranarna ------------------------------------------------------------------------------------------------------------------------------ */
function l3sqCraneOf(p) {
  if (!p) return null; const L = (typeof placeLib === "function" ? placeLib(p.type) : null) || {}, k = typeof placeKranOf === "function" ? placeKranOf(p.type) : null;
  if (!(k || L.mach === "crane" || Number(L.R) > 0 || Number(p.R) > 0) || L.fence) return null;
  const sp = k && typeof placeKranSpets === "function" ? placeKranSpets(p) : null;   // spetsen följer bomvinkel, jibb och utskjut (place-rigg.js)
  const R = (sp && sp.R) || (k && Number(k.R)) || Number(p.R) || Number(L.R) || 30, top = sp && sp.z ? sp.z : k && k.bbox ? k.bbox.max[2] - 1.5 : p.type === "tornkran" ? (Number(p.H) || Number(L.H) || 40) : Math.max(Number(p.H) || Number(L.H) || 0, 25);
  return { p, k, R, top: Math.max(10, top), name: p.name || (k && k.name) || L.label || "Kran" };
}
const l3sqCranes = () => (typeof placements === "undefined" ? [] : placements).map(l3sqCraneOf).filter(Boolean);
const l3sqPl = id => (typeof placements === "undefined" ? null : placements.find(p => p.id === id));
function l3sqState0(cr) {
  const p = cr.p; return { x: Number(p.x), y: Number(p.y), rot: Number(p.rot) || 0, slew: cr.k && typeof placeKranSlew === "function" ? placeKranSlew(p) : 0, vis: true, r: cr.R, hz: null };
}

/* ---- Tider: händelsernas start och slut (minuter) i varje steg ------------------------------------------------------------------------------- */
function l3sqTimes(st) {
  let end = 0, prev = 0; const out = [];
  (st.ev || []).forEach(ev => { const d = Math.max(0, Number(ev.min) || 0), t0 = ev.par ? prev : end; out.push({ ev, t0, t1: t0 + d }); prev = t0; end = Math.max(end, t0 + d); });
  return { list: out, T: end };
}
/* Lastens geometri: lyftets egna objekt eller stegets. Räknas en gång per ändring. */
function l3sqLoad(sim, i, ev) {
  const key = i + "|" + ev.id; if (sim.loads.has(key)) return sim.loads.get(key);
  const C = sim.C, ents = ev.objs && ev.objs.length ? l3mtEntsOf(ev.objs) : (C.per[i] || []);
  let L = null;
  if (ents.length) { const b = l3mtBox(ents); if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()); L = { ents, box: b, c, z0: b.min.z, z1: b.max.z, h: b.max.z - b.min.z, ex: (b.max.x - b.min.x) / 2, ey: (b.max.y - b.min.y) / 2 }; } }
  sim.loads.set(key, L); return L;
}
/* Hela sekvensen: varje kranens läge när varje steg börjar. */
function l3sqSim() {
  const s = l3mt.cur, C = l3mtCache(); if (!s || !C) return null;
  const sig = C.sig + "|" + (typeof placements === "undefined" ? "" : placements.map(p => p.id + ":" + p.x + ":" + p.y + ":" + (p.rot || 0) + ":" + (p.slew || 0)).join(","));
  if (l3sq.sim && l3sq.sim.sig === sig) return l3sq.sim;
  const sim = { sig, C, loads: new Map(), steps: [], cranes: new Map() };
  const used = new Set(); s.steps.forEach(st => (st.ev || []).forEach(ev => { if (ev.crane) used.add(ev.crane); }));
  used.forEach(id => { const cr = l3sqCraneOf(l3sqPl(id)); if (cr) sim.cranes.set(id, cr); });
  const cur = new Map(); sim.cranes.forEach((cr, id) => {
    const st0 = l3sqState0(cr), first = s.steps.flatMap(st => st.ev || []).find(ev => ev.crane === id && ev.k === "drive");
    if (first && first.mode === "in" && s.steps.flatMap(st => st.ev || []).find(ev => ev.crane === id) === first) st0.vis = false;
    cur.set(id, st0);
  });
  l3sq.sim = sim;   // l3sqEval behöver sim (lastens geometri) medan stegen räknas
  s.steps.forEach((st, i) => {
    const tm = l3sqTimes(st), start = new Map([...cur].map(([id, v]) => [id, { ...v }]));
    sim.steps.push({ ...tm, start });
    tm.list.forEach(x => { const id = x.ev.crane, s0 = cur.get(id); if (!s0 && x.ev.k !== "wait") return; if (s0) cur.set(id, l3sqEval(sim, i, x.ev, s0, 1).s); });
  });
  return sim;
}

/* ---- En händelse vid u (0–1): kranens läge och lasten -------------------------------------------------------------------------------------- */
function l3sqPathAt(pts, u) {
  const seg = []; let tot = 0; for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push(d); tot += d; }
  if (!tot) return { x: pts[0][0], y: pts[0][1], h: null, len: 0 };
  let want = tot * u; for (let k = 0; k < seg.length; k++) { if (want <= seg[k] || k === seg.length - 1) { const f = seg[k] ? Math.min(1, want / seg[k]) : 0, a = pts[k], b = pts[k + 1]; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, h: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, len: tot }; } want -= seg[k]; }
  return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], h: null, len: tot };
}
function l3sqEval(sim, i, ev, s0, u) {
  const s = { ...s0 }, cr = sim.cranes.get(ev.crane), O = l3.O; let load = null;
  if (!cr) return { s, load };
  if (ev.k === "slew") { s.slew = s0.slew + l3sqWrap((Number(ev.to) || 0) - s0.slew) * l3sqEase(u); }
  else if (ev.k === "drive" && Array.isArray(ev.pts) && ev.pts.length >= 2) {
    const e = l3sqEase(u), q = l3sqPathAt(ev.pts, e), q0 = l3sqPathAt(ev.pts, 0.0001);
    s.x = q.x; s.y = q.y; s.vis = ev.mode === "out" ? u < 1 : true;
    const h0 = ev.mode === "in" ? q0.h : s0.rot, rEnd = ev.rot != null ? Number(ev.rot) : q.h != null ? q.h : s0.rot;
    // vänder mot färdriktningen i början, kör, vrids till slutvinkeln på slutet
    const hd = q.h == null ? rEnd : q.h, a = h0 == null ? hd : h0 + l3sqWrap(hd - h0) * l3sqSeg(u, 0, 0.08);
    s.rot = u > 0.9 ? a + l3sqWrap(rEnd - a) * l3sqSeg(u, 0.9, 1) : a;
  } else if (ev.k === "lift") {
    const L = l3sqLoad(sim, i, ev); if (!L || !ev.pick) return { s, load: null };
    const C = [s0.x - O[0], s0.y - O[1]], pk = [ev.pick[0] - O[0], ev.pick[1] - O[1], (ev.pick[2] != null ? ev.pick[2] - O[2] : (typeof l3GroundZ === "function" ? l3GroundZ() : 0)) + 0.05];
    const aP = Math.atan2(pk[1] - C[1], pk[0] - C[0]) * 180 / Math.PI, rP = Math.hypot(pk[0] - C[0], pk[1] - C[1]), aS = Math.atan2(L.c.y - C[1], L.c.x - C[0]) * 180 / Math.PI, rS = Math.hypot(L.c.x - C[0], L.c.y - C[1]);
    const sl = 2.2, topZ = cr.top + (typeof l3GroundZ === "function" ? l3GroundZ() : 0), cruise = Math.min(topZ - 2, Math.max(L.z1, pk[2] + L.h) + sl + 3);
    const slP = aP - s0.rot, slS = slP + l3sqWrap(aS - aP), slA = s0.slew + l3sqWrap(slP - s0.slew);
    const hz0 = s0.hz != null ? s0.hz : cruise, hookAt = bot => bot + L.h + sl;
    let ang, r, bottom, att = true, yaw;
    if (u < 0.15) { const f = l3sqSeg(u, 0, 0.15); s.slew = s0.slew + (slA - s0.slew) * f; r = s0.r + (rP - s0.r) * f; s.hz = hz0 + (hookAt(pk[2]) - hz0) * f; att = false; bottom = pk[2]; }
    else if (u < 0.25) { const f = l3sqSeg(u, 0.15, 0.25); s.slew = slA; r = rP; bottom = pk[2] + (cruise - L.h - sl - pk[2]) * f; s.hz = hookAt(bottom); }
    else if (u < 0.75) { const f = l3sqSeg(u, 0.25, 0.75); s.slew = slA + (slS - slP) * f; r = rP + (rS - rP) * f; bottom = cruise - L.h - sl; s.hz = hookAt(bottom); }
    else if (u < 0.92) { const f = l3sqSeg(u, 0.75, 0.92); s.slew = slA + (slS - slP); r = rS; bottom = (cruise - L.h - sl) + (L.z0 - (cruise - L.h - sl)) * f; s.hz = hookAt(bottom); }
    else { const f = l3sqSeg(u, 0.92, 1); s.slew = slA + (slS - slP); r = rS; bottom = L.z0; s.hz = hookAt(L.z0) + 3 * f; att = false; }
    s.r = r; ang = (s0.rot + s.slew) * Math.PI / 180;
    const hx = C[0] + r * Math.cos(ang), hy = C[1] + r * Math.sin(ang);
    yaw = l3sqWrap(s.rot + s.slew - (s0.rot + slS)) * Math.PI / 180;
    const placed = u >= 0.92, onPick = u < 0.15;
    if (u >= 1) load = null;
    else load = { L, done: placed, dx: (onPick ? pk[0] : placed ? L.c.x : hx) - L.c.x, dy: (onPick ? pk[1] : placed ? L.c.y : hy) - L.c.y, dz: bottom - L.z0, yaw: placed ? 0 : (onPick ? l3sqWrap(aP - aS) * Math.PI / 180 : yaw), att, hook: [hx, hy, s.hz] };
  }
  return { s, load };
}

/* Läget i steg i vid minut m: kranarna och lasterna som ska ritas. */
function l3sqPose(i, m) {
  const sim = l3sqSim(); if (!sim || !sim.steps[i]) return null;
  const S = sim.steps[i], cr = new Map([...S.start].map(([id, v]) => [id, { ...v }])), loads = [], hooks = new Map();
  S.list.forEach(x => {
    const id = x.ev.crane, s0 = cr.get(id);
    if (x.ev.k === "lift") { const L = l3sqLoad(sim, i, x.ev); if (!L || !s0) return; if (m < x.t0) { loads.push({ L, dx: x.ev.pick ? x.ev.pick[0] - l3.O[0] - L.c.x : 0, dy: x.ev.pick ? x.ev.pick[1] - l3.O[1] - L.c.y : 0, dz: (x.ev.pick && x.ev.pick[2] != null ? x.ev.pick[2] - l3.O[2] : (typeof l3GroundZ === "function" ? l3GroundZ() : 0)) + 0.05 - L.z0, yaw: 0, att: false, wait: true }); return; } }
    if (!s0 || m < x.t0) return;
    const u = x.t1 > x.t0 ? Math.min(1, (m - x.t0) / (x.t1 - x.t0)) : 1, r = l3sqEval(sim, i, x.ev, s0, u);
    cr.set(id, r.s); if (r.load) { loads.push(r.load); if (r.load.att || u < 1) hooks.set(id, r.load.hook); }
  });
  return { cranes: cr, loads, hooks, sim };
}

/* ---- Ritning: kranarna flyttas (bara visning), lasten är en kopia av objektens geometri ------------------------------------------------------- */
function l3sqCraneSet(id, st) {
  const g = l3.placeMeshes && l3.placeMeshes.get(id), p = l3sqPl(id); if (!g || !p) return;
  if (!l3sq.touched.has(id) || l3sq.touched.get(id).g !== g) l3sq.touched.set(id, { g, x: g.position.x, y: g.position.y, rz: g.rotation.z, vis: g.visible, sl: g.children.filter(o => o.userData && o.userData.kranSlew).map(o => [o, o.rotation.z]), j: p.type === "tornkran" && g.children[1] ? [g.children[1], g.children[1].rotation.z] : null });
  const T = l3sq.touched.get(id), rad = Math.PI / 180;
  g.position.x = st.x - l3.O[0]; g.position.y = st.y - l3.O[1]; g.rotation.z = st.rot * rad; g.visible = st.vis !== false && !(l3.hidden && l3.hidden.has(id));
  T.sl.forEach(([o]) => { o.rotation.z = st.slew * rad; }); if (T.j) T.j[0].rotation.z = T.j[1] + (st.slew - (Number(p.slew) || 0)) * rad;
}
function l3sqOverlay(mesh, ris) {
  const src = mesh.userData.l3b.origIdx, rs = ris.map(ri => l3bsIdx(mesh, ri)), n = rs.reduce((a, r) => a + r[1], 0); if (!n) return null;
  const idx = new Uint32Array(n); let o = 0; rs.forEach(([st, c]) => { idx.set(src.subarray(st, st + c), o); o += c; });
  const g = new THREE.BufferGeometry(); ["position", "normal", "color"].forEach(k => { const at = mesh.geometry.getAttribute(k); if (at) g.setAttribute(k, at); });
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const ov = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); ov.userData.noHit = true; ov.userData.noIfc = true; ov.raycast = () => {}; ov.matrixAutoUpdate = false; ov.frustumCulled = false; mesh.add(ov);
  return ov;
}
function l3sqDropOv(ov) { if (ov.parent) ov.parent.remove(ov); ov.geometry.attributes = {}; ov.geometry.dispose(); ov.material.dispose(); }
function l3sqDraw(i, m) {
  const P = l3sqPose(i, m); if (!P) return; const O = l3.O, rad = Math.PI / 180;
  P.cranes.forEach((st, id) => l3sqCraneSet(id, st));
  // lasterna: originalen döljs, kopian ritas där lasten är
  const want = new Map(), offW = new Map();
  P.loads.forEach(ld => { const byMesh = new Map(); ld.L.ents.forEach(e => { if (!byMesh.has(e.mesh)) byMesh.set(e.mesh, []); byMesh.get(e.mesh).push(e.ri); }); byMesh.forEach((ris, mesh) => { const k = mesh.uuid + "|" + ris.join(","); want.set(k, { mesh, ris, ld }); if (!offW.has(mesh)) offW.set(mesh, new Set()); ris.forEach(ri => offW.get(mesh).add(ri)); }); });
  l3sq.ov.forEach((ov, k) => { if (!want.has(k)) { l3sqDropOv(ov); l3sq.ov.delete(k); } });
  const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), W = new THREE.Matrix4(), T1 = new THREE.Matrix4(), Rz = new THREE.Matrix4(), T2 = new THREE.Matrix4();
  want.forEach(({ mesh, ris, ld }, k) => {
    let ov = l3sq.ov.get(k); if (!ov) { ov = l3sqOverlay(mesh, ris); if (!ov) return; l3sq.ov.set(k, ov); }
    const c = ld.L.c; T1.makeTranslation(c.x + ld.dx, c.y + ld.dy, c.z + ld.dz); Rz.makeRotationZ(ld.yaw || 0); T2.makeTranslation(-c.x, -c.y, -c.z); W.multiplyMatrices(T1, Rz).multiply(T2);
    mesh.updateMatrixWorld(true); M.copy(mesh.matrixWorld); Mi.copy(M).invert(); ov.matrix.multiplyMatrices(Mi, W).multiply(M); ov.matrixWorldNeedsUpdate = true;
  });
  const meshes = new Set([...l3sq.off.keys(), ...offW.keys()]);
  meshes.forEach(mesh => { const u = mesh.userData.l3b, w = offW.get(mesh) || new Set(), was = u.animOff || new Set(); if (w.size !== was.size || [...w].some(ri => !was.has(ri))) { u.animOff = w; l3bApplyHidden(mesh); } if (w.size) l3sq.off.set(mesh, true); else l3sq.off.delete(mesh); });
  // linor, krok, slingor, körvägar och upplag
  if (!l3sq.G) { l3sq.G = new THREE.Group(); l3sq.G.userData.noHit = true; l3sq.G.userData.noIfc = true; l3.scene.add(l3sq.G); }
  const G = l3sq.G, seg = [], col = [], push = (a, b, c) => { seg.push(a[0], a[1], a[2], b[0], b[1], b[2]); const q = new THREE.Color(c); col.push(q.r, q.g, q.b, q.r, q.g, q.b); };
  const usedHooks = new Set();
  P.cranes.forEach((st, id) => {
    const cr = P.sim.cranes.get(id); if (!cr || st.vis === false) return; const gz = typeof l3GroundZ === "function" ? l3GroundZ() : 0;
    const a = (st.rot + st.slew) * rad, cx = st.x - O[0], cy = st.y - O[1], tip = [cx + cr.R * Math.cos(a), cy + cr.R * Math.sin(a), gz + cr.top];
    const hk = P.hooks.get(id) || [cx + (st.r || cr.R) * Math.cos(a), cy + (st.r || cr.R) * Math.sin(a), st.hz != null ? st.hz : gz + cr.top * 0.55];
    push(tip, hk, "#1f2937"); usedHooks.add(id);
    let h = l3sq.hooks.get(id); if (!h) { h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xf59e0b })); h.userData.noHit = true; h.raycast = () => {}; G.add(h); l3sq.hooks.set(id, h); }
    h.visible = true; h.position.set(hk[0], hk[1], hk[2] - 0.45);
  });
  l3sq.hooks.forEach((h, id) => { if (!usedHooks.has(id)) h.visible = false; });
  P.loads.forEach(ld => { if (!ld.att) return; const L = ld.L, cs = Math.cos(ld.yaw || 0), sn = Math.sin(ld.yaw || 0), top = L.z1 + ld.dz, cx = L.c.x + ld.dx, cy = L.c.y + ld.dy; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => { const px = sx * L.ex * 0.8, py = sy * L.ey * 0.8; push(ld.hook, [cx + px * cs - py * sn, cy + px * sn + py * cs, top], "#facc15"); }); });
  const S = P.sim.steps[i]; (S ? S.list : []).forEach(x => {
    if (x.ev.k === "drive" && Array.isArray(x.ev.pts)) for (let k = 1; k < x.ev.pts.length; k++) { const gz = (typeof l3GroundZ === "function" ? l3GroundZ() : 0) + 0.15, a = x.ev.pts[k - 1], b = x.ev.pts[k]; push([a[0] - O[0], a[1] - O[1], gz], [b[0] - O[0], b[1] - O[1], gz], "#0ea5e9"); }
    if (x.ev.k === "lift" && x.ev.pick) { const z = (x.ev.pick[2] != null ? x.ev.pick[2] - O[2] : (typeof l3GroundZ === "function" ? l3GroundZ() : 0)) + 0.1, px = x.ev.pick[0] - O[0], py = x.ev.pick[1] - O[1], d = 1.5; push([px - d, py - d, z], [px + d, py - d, z], "#f59e0b"); push([px + d, py - d, z], [px + d, py + d, z], "#f59e0b"); push([px + d, py + d, z], [px - d, py + d, z], "#f59e0b"); push([px - d, py + d, z], [px - d, py - d, z], "#f59e0b"); }
  });
  let ln = G.userData.ln; if (!ln) { ln = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true })); ln.frustumCulled = false; ln.userData.noHit = true; ln.raycast = () => {}; ln.renderOrder = 6; G.add(ln); G.userData.ln = ln; }
  ln.geometry.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3)); ln.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); ln.geometry.computeBoundingSphere();
  G.visible = true; l3sq.lastI = i;
}
/* Tillbaka: kranarna där de står i 3D-editorn, objekten på sin plats. */
function l3sqRestore() {
  l3sqStop(); l3sq.touched.forEach(T => { const g = T.g; g.position.x = T.x; g.position.y = T.y; g.rotation.z = T.rz; g.visible = T.vis; T.sl.forEach(([o, r]) => { o.rotation.z = r; }); if (T.j) T.j[0].rotation.z = T.j[1]; }); l3sq.touched.clear();
  l3sq.ov.forEach(l3sqDropOv); l3sq.ov.clear(); l3sq.off.forEach((_, mesh) => { const u = mesh.userData.l3b; if (u.animOff && u.animOff.size) { u.animOff = new Set(); l3bApplyHidden(mesh); } }); l3sq.off.clear();
  if (l3sq.G) { if (l3sq.G.parent) l3sq.G.parent.remove(l3sq.G); l3sq.G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); l3sq.G = null; l3sq.hooks.clear(); }
  l3sq.sim = null; l3sq.u = null; l3sq.lastI = -1;
}
const l3sqHasEv = s => !!(s && s.steps.some(st => (st.ev || []).length));
/* Anropas när montageordningen visar steg i (l3mtApply): läget vid stegets slut, eller vid den valda minuten. */
function l3sqShow(i) {
  const s = l3mt.cur; if (!s || typeof THREE === "undefined" || !l3 || !l3.scene) return;
  if (!l3sqHasEv(s)) { if (l3sq.touched.size || l3sq.ov.size || l3sq.G) l3sqRestore(); return; }
  if (l3sq.run && l3sq.run.i !== i) l3sqStop();
  if (l3sq.lastI !== i && !l3sq.run) l3sq.u = null;
  const sim = l3sqSim(); if (!sim || !sim.steps[i]) return; const T = sim.steps[i].T;
  l3sqDraw(i, l3sq.u == null ? T : Math.min(T, l3sq.u));
}
/* ---- Uppspelning av stegets händelser ------------------------------------------------------------------------------------------------------ */
function l3sqStop() { if (l3sq.run) { cancelAnimationFrame(l3sq.run.raf); const cb = l3sq.run.done; l3sq.run = null; if (cb) cb(false); } }
function l3sqRun(i, done) {
  l3sqStop(); const sim = l3sqSim(); if (!sim || !sim.steps[i] || !sim.steps[i].T) { if (done) done(true); return false; }
  const T = sim.steps[i].T, dur = Math.max(3, Math.min(40, T * l3sq.spd)) * 1000, t0 = performance.now();
  const R = l3sq.run = { i, raf: 0, done };
  const tick = () => {
    if (l3sq.run !== R) return; const f = Math.min(1, (performance.now() - t0) / dur); l3sq.u = f * T; l3sqDraw(i, l3sq.u); l3sqBarSync(); if (typeof l3Render === "function") l3Render();
    if (f < 1) R.raf = requestAnimationFrame(tick); else { l3sq.run = null; l3sqBarSync(); if (done) done(true); }
  };
  R.raf = requestAnimationFrame(tick); return true;
}

/* ---- Panelen: stegets klocka i spelraden och händelserna i stegets redigering ------------------------------------------------------------------- */
function l3sqBarHtml() {
  const s = l3mt.cur, st = s && s.steps[l3mt.i]; if (!st || !(st.ev || []).length) return "";
  const tm = l3sqTimes(st), m = l3sq.u == null ? tm.T : Math.min(tm.T, l3sq.u), E = l3sqE;
  const chips = tm.list.map(x => { const K = L3SQ_KIND[x.ev.k] || ["?", "#999"]; return `<i style="left:${tm.T ? x.t0 / tm.T * 100 : 0}%;width:${tm.T ? Math.max(1, (x.t1 - x.t0) / tm.T * 100) : 100}%;background:${K[1]}" title="${E(l3sqLabel(x.ev))} ${l3sqClock(st.t0, x.t0)}–${l3sqClock(st.t0, x.t1)}"></i>`; }).join("");
  return `<div class="v3-sq-bar"><b>${typeof uiIcon === "function" ? uiIcon("calendar") : ""} Sekvens</b><button type="button" data-sq="run" class="${l3sq.run ? "on" : ""}">${l3sq.run ? "❚❚" : "▶"} Spela steget</button><span class="v3-sq-tl">${chips}<input type="range" id="sqSlider" min="0" max="${tm.T}" step="0.5" value="${m}"></span><span class="v3-sq-day">${E(l3sqDay())}</span><span class="v3-sq-clk">${l3sqClock(st.t0, m)}</span><span class="v3-sq-now">${E(l3sqNowText(st, tm, m))}</span><select id="sqSpd" title="Uppspelningens fart">${[[0.5, "Lugn"], [0.25, "Normal"], [0.1, "Snabb"]].map(([v, t]) => `<option value="${v}"${l3sq.spd === v ? " selected" : ""}>${t}</option>`).join("")}</select></div>`;
}
function l3sqDay() { const C = l3mtCache(), v = C && C.views[l3mt.i]; return v && v.s ? new Date(v.s + "T00:00:00Z").toLocaleDateString("sv-SE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }) : ""; }
function l3sqNowText(st, tm, m) { const x = tm.list.filter(y => m >= y.t0 && m < y.t1).pop() || (m >= tm.T ? null : tm.list.find(y => y.t0 > m)); return x ? l3sqLabel(x.ev) : "Klart"; }
function l3sqBarSync() {
  const d = document.getElementById("v3MontDock"); if (!d) return; const s = l3mt.cur, st = s && s.steps[l3mt.i]; const bar = d.querySelector(".v3-sq-bar"); if (!st || !bar) return;
  const tm = l3sqTimes(st), m = l3sq.u == null ? tm.T : Math.min(tm.T, l3sq.u), sl = bar.querySelector("#sqSlider");
  if (sl && document.activeElement !== sl) sl.value = m; bar.querySelector(".v3-sq-clk").textContent = l3sqClock(st.t0, m); bar.querySelector(".v3-sq-now").textContent = l3sqNowText(st, tm, m);
  const b = bar.querySelector('[data-sq="run"]'); if (b) { b.classList.toggle("on", !!l3sq.run); b.textContent = (l3sq.run ? "❚❚" : "▶") + " Spela steget"; }
}
function l3sqLabel(ev) {
  const cr = l3sqCraneOf(l3sqPl(ev.crane)), n = cr ? cr.name : "kran";
  if (ev.k === "drive") return `${L3SQ_DRIVE[ev.mode] || "Kör"} ${n}`; if (ev.k === "lift") return `Lyft ${ev.name || "lasten"} med ${n}`; if (ev.k === "slew") return `Sväng ${n} till ${Math.round(Number(ev.to) || 0)}°`; return ev.name || "Vänta";
}
function l3sqEdHtml(st, i) {
  const E = l3sqE, crs = l3sqCranes(), ev = st.ev || [], tm = l3sqTimes(st);
  const crSel = (e) => `<select data-sqf="crane" data-sqi="${e.id}">${crs.map(c => `<option value="${E(c.p.id)}"${c.p.id === e.crane ? " selected" : ""}>${E(c.name)}</option>`).join("")}${e.crane && !crs.some(c => c.p.id === e.crane) ? `<option selected value="${E(e.crane)}">(kranen finns inte)</option>` : ""}</select>`;
  const rows = tm.list.map(({ ev: e, t0, t1 }, k) => {
    const K = L3SQ_KIND[e.k] || ["?", "#999"], sim = e.k === "lift" ? l3sqSim() : null, L = sim ? l3sqLoad(sim, i, e) : null;
    const extra = e.k === "drive" ? `<select data-sqf="mode" data-sqi="${e.id}">${Object.entries(L3SQ_DRIVE).map(([v, t]) => `<option value="${v}"${e.mode === v ? " selected" : ""}>${t}</option>`).join("")}</select><button type="button" data-sq="path" data-sqi="${e.id}" title="Klicka bana i 3D">Rita bana${(e.pts || []).length ? ` (${e.pts.length} p)` : ""}</button>`
      : e.k === "lift" ? `<input data-sqf="name" data-sqi="${e.id}" value="${E(e.name || "")}" placeholder="Last, t.ex. Stålparti 3" style="width:130px"><button type="button" data-sq="pick" data-sqi="${e.id}" title="Klicka var lasten ligger (upplag)">Upplag${e.pick ? " ✓" : ""}</button><button type="button" data-sq="lobj" data-sqi="${e.id}" title="Lastens objekt = markeringen i 3D (tomt = stegets objekt)">${(e.objs || []).length ? `${e.objs.length} obj` : "Stegets obj"}</button>${L ? "" : `<em class="v3-sq-warn">inga objekt</em>`}`
      : e.k === "slew" ? `<label class="v3-sq-in"><input type="number" data-sqf="to" data-sqi="${e.id}" value="${E(Math.round(Number(e.to) || 0))}" step="5" style="width:64px">°</label>`
      : `<input data-sqf="name" data-sqi="${e.id}" value="${E(e.name || "")}" placeholder="T.ex. bultning" style="width:130px">`;
    return `<div class="v3-sq-ev"><i class="v3-sq-dot" style="background:${K[1]}"></i><span class="v3-sq-t">${l3sqClock(st.t0, t0)}–${l3sqClock(st.t0, t1)}</span><b>${K[0]}</b>${e.k !== "wait" ? crSel(e) : ""}${extra}<label class="v3-sq-in"><input type="number" min="1" data-sqf="min" data-sqi="${e.id}" value="${E(e.min)}" style="width:52px"> min</label><label class="v3-chk" title="Börjar samtidigt som föregående händelse (t.ex. två kranar)"><input type="checkbox" data-sqf="par" data-sqi="${e.id}"${e.par ? " checked" : ""}${k ? "" : " disabled"}> samtidigt</label><span class="sp"></span><button type="button" data-sq="up" data-sqi="${e.id}"${k ? "" : " disabled"} title="Tidigare">↑</button><button type="button" data-sq="del" data-sqi="${e.id}" class="dng" title="Ta bort">✕</button></div>`;
  }).join("");
  const noCr = !crs.length ? `<div class="v3-mt-hint">Placera en kran först (Bibliotek → Kranar, eller Etablering → Maskiner) så kan den köra och lyfta här.</div>` : "";
  return `<div class="v3-sq"><div class="v3-sq-h"><b>Händelser i steget</b><small>kranen kör, svänger och lyfter · bara visning, placeringen i 3D ändras inte</small><label class="v3-sq-in">Start kl <input type="time" data-sqf="t0" value="${E(st.t0 || "07:00")}"></label><span class="v3-sq-sum">${tm.T ? `${l3sqClock(st.t0, 0)}–${l3sqClock(st.t0, tm.T)} (${Math.round(tm.T)} min)` : ""}</span></div>${noCr}${rows}
    <div class="v3-sq-add">${crs.length ? `<button type="button" data-sq="add" data-k="drive" data-mode="in">${l3mtPlus} Kör in</button><button type="button" data-sq="add" data-k="lift">${l3mtPlus} Lyft</button><button type="button" data-sq="add" data-k="slew">${l3mtPlus} Sväng</button><button type="button" data-sq="add" data-k="drive" data-mode="move">${l3mtPlus} Flytta kran</button><button type="button" data-sq="add" data-k="drive" data-mode="out">${l3mtPlus} Kör ut</button>` : ""}<button type="button" data-sq="add" data-k="wait">${l3mtPlus} Vänta</button></div></div>`;
}
/* Kranens läge när en ny händelse läggs sist i steget. */
function l3sqStateAt(i, craneId) { l3sq.sim = null; const sim = l3sqSim(); if (!sim) return null; const S = sim.steps[i]; if (!S) return null; let s = S.start.get(craneId); S.list.forEach(x => { if (x.ev.crane === craneId && s) s = l3sqEval(sim, i, x.ev, s, 1).s; }); if (!s) { const cr = l3sqCraneOf(l3sqPl(craneId)); s = cr ? l3sqState0(cr) : null; } return s; }
function l3sqDefaultCrane(st) { const last = (st.ev || []).slice().reverse().find(e => e.crane); if (last) return last.crane; const crs = l3sqCranes(); const C = l3mtCache(), ents = C ? C.per[l3mt.sel] : []; if (ents && ents.length && crs.length > 1) { const c = l3mtBox(ents).getCenter(new THREE.Vector3()); crs.sort((a, b) => Math.hypot(a.p.x - l3.O[0] - c.x, a.p.y - l3.O[1] - c.y) - Math.hypot(b.p.x - l3.O[0] - c.x, b.p.y - l3.O[1] - c.y)); } return crs[0] ? crs[0].p.id : ""; }
/* Upplaget: närmaste upplag/leverans inom räckvidd, annars en punkt vid sidan av montageplatsen. */
function l3sqDefaultPick(i, ev) {
  const s0 = l3sqStateAt(i, ev.crane), cr = l3sqCraneOf(l3sqPl(ev.crane)); if (!s0 || !cr) return null;
  const up = (typeof placements === "undefined" ? [] : placements).filter(p => { const t = String(p.type || ""), L = (typeof placeLib === "function" ? placeLib(t) : null) || {}; return t === "upplag" || /upplag|leverans/i.test(`${t} ${L.label || ""} ${p.name || ""}`); }).map(p => ({ p, d: Math.hypot(p.x - s0.x, p.y - s0.y) })).filter(x => x.d <= cr.R * 1.15).sort((a, b) => a.d - b.d)[0];
  if (up) return [up.p.x, up.p.y];
  const L = l3sqLoad(l3sqSim(), i, ev), a = L ? Math.atan2(L.c.y + l3.O[1] - s0.y, L.c.x + l3.O[0] - s0.x) - Math.PI / 2 : 0, r = cr.R * 0.75;
  return [s0.x + r * Math.cos(a), s0.y + r * Math.sin(a)];
}
async function l3sqClick(e) {
  const b = e.target.closest("[data-sq]"); if (!b) return false; const k = b.dataset.sq, s = l3mt.cur, st = s && s.steps[l3mt.sel]; if (!st && k !== "run") return true;
  const ev = st && b.dataset.sqi ? (st.ev || []).find(x => x.id === b.dataset.sqi) : null, touch = () => { l3mtTouch(); l3sq.sim = null; l3sqShow(l3mt.i); l3mtRender(); };
  if (k === "run") { if (l3sq.run) { l3sqStop(); l3sqBarSync(); return true; } if (l3mt.play) l3mtPlay(false); l3sq.u = 0; l3sqRun(l3mt.i); l3sqBarSync(); return true; }
  if (k === "add") {
    const kind = b.dataset.k, crane = kind === "wait" ? "" : l3sqDefaultCrane(st), ne = { id: l3sqId(), k: kind, crane, min: kind === "lift" ? 20 : kind === "slew" ? 3 : kind === "wait" ? 15 : 10 };
    st.ev = st.ev || []; if (l3mt.sel !== l3mt.i) l3mtGo(l3mt.sel);
    if (kind === "drive") { ne.mode = b.dataset.mode; const s0 = l3sqStateAt(l3mt.sel, crane), p = l3sqPl(crane); if (s0) { if (ne.mode === "in") { ne.pts = [[s0.x - 40 * Math.cos((s0.rot) * Math.PI / 180), s0.y - 40 * Math.sin(s0.rot * Math.PI / 180)], [s0.x, s0.y]]; ne.rot = s0.rot; } else { ne.pts = [[s0.x, s0.y], [s0.x + 40 * Math.cos(s0.rot * Math.PI / 180), s0.y + 40 * Math.sin(s0.rot * Math.PI / 180)]]; } } if (!p) ne.pts = []; }
    if (kind === "slew") { const s0 = l3sqStateAt(l3mt.sel, crane); ne.to = s0 ? Math.round(l3sqWrap(s0.slew + 90)) : 90; }
    st.ev.push(ne);
    if (kind === "lift") { l3sq.sim = null; ne.pick = l3sqDefaultPick(l3mt.sel, ne); }
    if (kind === "drive") { const len = l3sqPathAt(ne.pts.length >= 2 ? ne.pts : [[0, 0], [0, 0]], 1).len; ne.min = Math.max(5, Math.round(len / 15)); }
    l3sq.u = null; touch();
    if (kind === "drive") l3sqPickStart(ne, "path");
    return true;
  }
  if (!ev) return true;
  if (k === "del") { st.ev = st.ev.filter(x => x !== ev); touch(); }
  else if (k === "up") { const j = st.ev.indexOf(ev); if (j > 0) { st.ev.splice(j, 1); st.ev.splice(j - 1, 0, ev); } touch(); }
  else if (k === "path") l3sqPickStart(ev, "path");
  else if (k === "pick") l3sqPickStart(ev, "pick");
  else if (k === "lobj") { const tg = l3mtSelTargets(); ev.objs = tg; if (!tg.length) l3mt.msg = "Lasten är stegets objekt (markera objekt i 3D för en egen last)."; touch(); }
  return true;
}
function l3sqField(t) {
  if (!t.dataset.sqf) return false; const s = l3mt.cur, st = s && s.steps[l3mt.sel]; if (!st) return true; const f = t.dataset.sqf;
  if (f === "t0") { st.t0 = t.value || "07:00"; l3mt.dirty = true; l3mtRender(); return true; }
  const ev = (st.ev || []).find(x => x.id === t.dataset.sqi); if (!ev) return true;
  if (f === "min") ev.min = Math.max(1, Number(t.value) || 1); else if (f === "par") ev.par = t.checked; else if (f === "to") ev.to = l3sqWrap(Number(t.value) || 0);
  else if (f === "crane") { ev.crane = t.value; if (ev.k === "lift") { l3sq.sim = null; ev.pick = l3sqDefaultPick(l3mt.sel, ev); } }
  else if (f === "mode") { ev.mode = t.value; if (Array.isArray(ev.pts) && ev.pts.length >= 2) ev.pts.reverse(); }
  else if (f === "name") { ev.name = t.value; l3mt.dirty = true; return true; }
  l3mtTouch(); l3sq.sim = null; l3sq.u = null; l3sqShow(l3mt.i); l3mtRender(); return true;
}
function l3sqInput(t) {
  if (t.id === "sqSlider") { l3sqStop(); l3sq.u = Number(t.value); l3sqDraw(l3mt.i, l3sq.u); l3sqBarSync(); if (typeof l3Render === "function") l3Render(); return true; }
  if (t.id === "sqSpd") { l3sq.spd = Number(t.value) || 0.25; return true; }
  if (t.dataset.sqf === "name") { const st = l3mt.cur && l3mt.cur.steps[l3mt.sel], ev = st && (st.ev || []).find(x => x.id === t.dataset.sqi); if (ev) { ev.name = t.value; l3mt.dirty = true; } return true; }
  return false;
}

/* ---- Klicka i 3D: körväg (flera punkter, dubbelklick/Enter avslutar) eller upplag (en punkt) -------------------------------------------------- */
function l3sqPickStart(ev, mode) {
  l3sqPickEnd(); const el = l3.renderer && l3.renderer.domElement; if (!el) return;
  const P = l3sq.pick = { ev, mode, pts: [], el, down: null };
  const pt = e => { const s = typeof l3Snap === "function" ? l3Snap(e) : null; return s && s.point ? [s.point.x + l3.O[0], s.point.y + l3.O[1], s.point.z + l3.O[2]] : null; };
  P.pd = e => { if (e.button !== 0) return; P.down = [e.clientX, e.clientY]; };
  P.pu = e => {
    if (e.button === 2 && mode === "path") { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(true); return; }
    if (e.button !== 0 || !P.down || Math.hypot(e.clientX - P.down[0], e.clientY - P.down[1]) > 5) return; e.stopPropagation(); e.preventDefault();
    const q = pt(e); if (!q) return;
    if (mode === "pick") { ev.pick = q; l3sqPickEnd(true); return; }
    P.pts.push([q[0], q[1]]); l3sqPickPreview();
  };
  P.click = e => { e.stopPropagation(); e.preventDefault(); };
  P.dbl = e => { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(true); };
  P.key = e => { /* anropas av 3D-vyns tangenthanterare (l3sqKey) */ if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(false); } else if (e.key === "Enter") { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(true); } };
  P.ctx = e => { e.preventDefault(); e.stopPropagation(); };
  el.addEventListener("pointerdown", P.pd, true); el.addEventListener("pointerup", P.pu, true); el.addEventListener("click", P.click, true); el.addEventListener("dblclick", P.dbl, true); el.addEventListener("contextmenu", P.ctx, true);
  const s0 = l3sqStateAt(l3mt.sel, ev.crane);
  if (mode === "path") { if (s0 && ev.mode !== "in") P.pts.push([s0.x, s0.y]); P.end = ev.mode === "in" && s0 ? [s0.x, s0.y] : null; }
  if (typeof l3Status === "function") l3Status(mode === "pick" ? "Klicka där lasten ligger (upplaget). Esc avbryter." : ev.mode === "in" ? "Klicka kranens körväg in från infarten – den slutar där kranen står. Dubbelklicka eller Enter för att avsluta, Esc avbryter." : "Klicka kranens körväg. Dubbelklicka eller Enter för att avsluta, Esc avbryter.");
  l3sqPickPreview();
}
function l3sqKey(e) { if (!l3sq.pick || e.type !== "keydown" || (e.key !== "Escape" && e.key !== "Enter")) return false; l3sq.pick.key(e); return true; }
function l3sqPickPreview() {
  const P = l3sq.pick; if (!P || P.mode !== "path") return; const pts = P.pts.concat(P.end ? [P.end] : []), O = l3.O, gz = (typeof l3GroundZ === "function" ? l3GroundZ() : 0) + 0.2;
  if (!P.line) { P.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x0ea5e9 })); P.line.frustumCulled = false; P.line.userData.noHit = true; P.line.raycast = () => {}; l3.scene.add(P.line); }
  P.line.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap(q => [q[0] - O[0], q[1] - O[1], gz]), 3)); if (typeof l3Render === "function") l3Render();
}
function l3sqPickEnd(ok) {
  const P = l3sq.pick; if (!P) return; l3sq.pick = null; const el = P.el;
  el.removeEventListener("pointerdown", P.pd, true); el.removeEventListener("pointerup", P.pu, true); el.removeEventListener("click", P.click, true); el.removeEventListener("dblclick", P.dbl, true); el.removeEventListener("contextmenu", P.ctx, true);
  if (P.line) { l3.scene.remove(P.line); P.line.geometry.dispose(); P.line.material.dispose(); }
  if (ok && P.mode === "path") {
    const pts = P.pts.concat(P.end ? [P.end] : []).filter((q, k, a) => !k || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 0.3);
    if (pts.length >= 2) { P.ev.pts = pts; if (P.ev.mode === "in") { const s0 = l3sqStateAt(l3mt.sel, P.ev.crane); P.ev.rot = s0 ? s0.rot : P.ev.rot; } else delete P.ev.rot; P.ev.min = Math.max(5, Math.round(l3sqPathAt(pts, 1).len / 15)); }
  }
  if (typeof l3Status === "function") l3Status("");
  if (ok) { l3mtTouch(); l3sq.sim = null; l3sq.u = null; l3sqShow(l3mt.i); l3mtRender(); if (typeof l3Render === "function") l3Render(); }
}
