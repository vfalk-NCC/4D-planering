/* 3D-editorn – Montagesekvenser i Montageordningen (Victor 2026-12-21: "Skulle den kunna gå att använda för montagesekvenser också?
   Om jag t.ex vill köra fram med kranar och lyfta ett stålparti" + "koppla till datum och när jag flyttar modeller där ska det inte
   påverka min 3d-editor placering av modellerna").

   Varje steg i montageordningen kan få händelser på en egen klocka (minuter från stegets starttid, stegets datum gäller):
   – Kör in / Kör ut / Flytta: kranen kör längs en klickad bana. Kör in slutar där kranen står, kör ut börjar där.
   – Lyft: kroken sänks vid upplaget, lasten (stegets objekt eller egna) lyfts, svängs runt kranen och sänks på sin plats i modellen.
   – Lyft med flera kranar (ev.cr2): kranarna fördelas längs lasten och följs åt. Från upplaget eller senast kända läge (ev.from),
     till sin plats i modellen eller en punkt (ev.dest: mellanlager, förmontering).
   – Flytta material: stegets objekt följer en bana (ev.pts), med eller utan fordon (ev.crane).
   – Sväng: överdelen vrids till en vinkel. Vänta: inget händer (t.ex. bultning).
   Händelserna efter varandra, eller "samtidigt med föregående" (två kranar).
   Allt är bara visning: kranens placering i 3D-editorn (p.x, p.y, p.rot, p.slew) och modellernas objekt ändras aldrig. Kranens läge
   mellan stegen följer sekvensen: där den slutar i ett steg står den i nästa. Börjar kranens första händelse med Kör in syns den
   inte före det; efter Kör ut syns den inte igen förrän nästa Kör in. Händelserna sparas i stegen (st.ev) i plan_assembly_sequences.json. */

const L3SQ_KIND = { drive: ["Kör", "#0ea5e9"], lift: ["Lyft", "#f59e0b"], haul: ["Flytta material", "#16a34a"], slew: ["Sväng", "#8b5cf6"], wait: ["Vänta", "#64748b"] };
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
  if (/^(truck|loader|excavator|human)$/.test(L.mach || "")) return null;
  if (!(k || L.mach === "crane" || Number(L.R) > 0 || Number(p.R) > 0) || L.fence) return null;
  const sp = k && typeof placeKranSpets === "function" ? placeKranSpets(p) : null;   // spetsen följer bomvinkel, jibb och utskjut (place-rigg.js)
  const R = (sp && sp.R) || (k && Number(k.R)) || Number(p.R) || Number(L.R) || 30, top = sp && sp.z ? sp.z : k && k.bbox ? k.bbox.max[2] - 1.5 : p.type === "tornkran" ? (Number(p.H) || Number(L.H) || 40) : Math.max(Number(p.H) || Number(L.H) || 0, 25);
  return { p, k, R, top: Math.max(10, top), name: p.name || (k && k.name) || L.label || "Kran" };
}
/* Kran eller annat placerat objekt (lastbil, trailer, truck …) som kan köra och bära material. */
function l3sqMoverOf(p) {
  const c = l3sqCraneOf(p); if (c || !p) return c; const L = (typeof placeLib === "function" ? placeLib(p.type) : null) || {}; if (L.fence || L.path) return null;
  return { p, k: null, R: 0, top: 0, veh: true, name: p.name || L.label || "Fordon" };
}
const L3SQ_VEH = /bil|truck|trailer|lastare|dumper|traktor|släp|spmt|transport|loader|vagn/i;
const l3sqVehicles = () => (typeof placements === "undefined" ? [] : placements).filter(p => { if (l3sqCraneOf(p) && !/^mach:(truck|loader)$/.test(p.type)) return false; const L = (typeof placeLib === "function" ? placeLib(p.type) : null) || {}; return !L.fence && !L.path && (/truck|loader|dumper/.test(L.mach || "") || L3SQ_VEH.test(`${p.type} ${L.label || ""} ${p.name || ""}`)); }).map(p => ({ ...l3sqMoverOf(p), p }));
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
/* ---- Förflyttningar ---------------------------------------------------------------------------------------------------------------------------
   Ett objekts läge är en vridning kring z och en förskjutning från modellens läge: T = { a, x, y, z } (null = på plats i modellen). Sekvensen
   minns var varje objekt senast ställdes ("senast kända läge", Victor 2026-12-28 efter 4DX), så samma objekt kan lossas, flyttas, förmonteras
   och lyftas på plats i flera steg utan kopior av modellen. */
const l3sqGz = () => (typeof l3GroundZ === "function" ? l3GroundZ() : 0);
const l3sqEk = e => e.mesh.uuid + ":" + e.ri;
const l3sqTf = (c, dx, dy, dz, a) => { const cs = Math.cos(a || 0), sn = Math.sin(a || 0); return { a: a || 0, x: c.x + dx - (cs * c.x - sn * c.y), y: c.y + dy - (sn * c.x + cs * c.y), z: dz }; };
const l3sqAp = (T, x, y) => { if (!T) return [x, y]; const cs = Math.cos(T.a), sn = Math.sin(T.a); return [cs * x - sn * y + T.x, sn * x + cs * y + T.y]; };
const l3sqSameT = (a, b) => (!a && !b) || (!!a && !!b && Math.abs(a.a - b.a) < 1e-6 && Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4 && Math.abs(a.z - b.z) < 1e-4);
const l3sqRadWrap = a => l3sqWrap(a * 180 / Math.PI) * Math.PI / 180;
function l3sqEntBox(e) {
  if (!l3sq.boxC) l3sq.boxC = new Map(); e.mesh.updateMatrixWorld(true); const k = l3sqEk(e), sig = e.mesh.matrixWorld.elements.join(","), h = l3sq.boxC.get(k); if (h && h.sig === sig) return h.b;
  const b = l3mtBox([e]); l3sq.boxC.set(k, { sig, b }); return b;
}
/* Lastens geometri: händelsens egna objekt eller stegets. Räknas en gång per ändring. */
function l3sqLoad(sim, i, ev) {
  const key = i + "|" + ev.id; if (sim.loads.has(key)) return sim.loads.get(key);
  const C = sim.C, ents = ev.objs && ev.objs.length ? l3mtEntsOf(ev.objs) : (C.per[i] || []);
  let L = null;
  if (ents.length) {
    const b = new THREE.Box3(), eb = ents.map(e => { const x = l3sqEntBox(e); if (!x.isEmpty()) b.union(x); return x; });
    if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()); L = { ents, keys: ents.map(l3sqEk), ec: eb.map(x => (x.isEmpty() ? { x: c.x, y: c.y, z0: b.min.z } : { x: (x.min.x + x.max.x) / 2, y: (x.min.y + x.max.y) / 2, z0: x.min.z })), box: b, c, z0: b.min.z, z1: b.max.z, h: b.max.z - b.min.z, ex: (b.max.x - b.min.x) / 2, ey: (b.max.y - b.min.y) / 2 }; }
  }
  sim.loads.set(key, L); return L;
}
/* Kranarna (eller fordonet) som en händelse använder. */
const l3sqIds = ev => [ev.crane, ...(ev.k === "lift" && Array.isArray(ev.cr2) ? ev.cr2 : [])].filter((id, k, a) => id && a.indexOf(id) === k);
/* Förmontering: läggs en del på en plats och lyfts senare ihop med fler, hamnar den rätt i förhållande till de andra. */
function l3sqRef(sim, xs, n, L) {
  const own = new Set(L.keys);
  for (let k = n + 1; k < xs.length; k++) { const x = xs[k]; if (x.ev.k !== "lift" && x.ev.k !== "haul") continue; const M = l3sqLoad(sim, x.i, x.ev); if (!M || !M.keys.some(q => own.has(q))) continue; return M.keys.length > L.keys.length && L.keys.every(q => M.keys.includes(q)) ? M : L; }
  return L;
}
/* Var lasten är när händelsen börjar: senast kända läge, eller den klickade platsen. */
function l3sqStartOf(L, mats, pickT) {
  const kn = L.keys.map(k => mats.get(k)), any = kn.some(Boolean), Ts = kn.map(m => (m ? m.T : pickT || null)), rigid = Ts.every(T => l3sqSameT(T, Ts[0]));
  let P, bot, a = 0;
  if (rigid) { P = l3sqAp(Ts[0], L.c.x, L.c.y); bot = L.z0 + (Ts[0] ? Ts[0].z : 0); a = Ts[0] ? Ts[0].a : 0; }
  else { P = [0, 0]; bot = Infinity; L.ec.forEach((c, k) => { const q = l3sqAp(Ts[k], c.x, c.y); P[0] += q[0] / L.ec.length; P[1] += q[1] / L.ec.length; bot = Math.min(bot, c.z0 + (Ts[k] ? Ts[k].z : 0)); }); }
  return { any, Ts: rigid ? Ts.map(() => Ts[0]) : Ts, rigid, P, bot, a };
}
function l3sqPlanLift(sim, x, xs, n, mats) {
  const ev = x.ev, L = l3sqLoad(sim, x.i, ev), O = l3.O, ids = l3sqIds(ev).filter(id => x.s0.has(id)); if (!L || !ids.length) return null;
  const c0 = x.s0.get(ids[0]), C = [c0.x - O[0], c0.y - O[1]], gz = l3sqGz(), sl = 2.2;
  const last = ev.from === "last" && (L.keys.some(k => mats.has(k)) || !ev.pick); if (!last && !ev.pick) return null; if (last && !ev.dest && !L.keys.some(k => mats.has(k))) return null;
  let T1 = null; if (ev.dest) { const r = l3sqRef(sim, xs, n, L); T1 = l3sqTf(r.c, ev.dest[0] - O[0] - r.c.x, ev.dest[1] - O[1] - r.c.y, (ev.dest[2] != null ? ev.dest[2] - O[2] : gz) + 0.05 - r.z0, 0); }
  const D = [...l3sqAp(T1, L.c.x, L.c.y), L.z0 + (T1 ? T1.z : 0)];
  let T0 = null;
  if (!last) { const pk = [ev.pick[0] - O[0], ev.pick[1] - O[1], (ev.pick[2] != null ? ev.pick[2] - O[2] : gz) + 0.05], a = ids.length > 1 ? 0 : l3sqRadWrap(Math.atan2(pk[1] - C[1], pk[0] - C[0]) - Math.atan2(D[1] - C[1], D[0] - C[0])); T0 = l3sqTf(L.c, pk[0] - L.c.x, pk[1] - L.c.y, pk[2] - L.z0, a); }
  const S = last ? l3sqStartOf(L, mats, ev.pick ? l3sqTf(L.c, ev.pick[0] - O[0] - L.c.x, ev.pick[1] - O[1] - L.c.y, gz + 0.05 - L.z0, 0) : null) : { Ts: L.keys.map(() => T0), rigid: true, P: l3sqAp(T0, L.c.x, L.c.y), bot: L.z0 + T0.z, a: T0.a };
  // flera kranar: fästpunkter längs lastens längd, fördelade så att kranarna når så kort som möjligt
  const ax = L.ex >= L.ey, half = Math.max(L.ex, L.ey); let offs = ids.map((_, k) => { const f = ids.length === 1 ? 0 : -0.7 + 1.4 * k / (ids.length - 1); return ax ? [f * half, 0] : [0, f * half]; });
  const at = (o, a, P) => [P[0] + o[0] * Math.cos(a) - o[1] * Math.sin(a), P[1] + o[0] * Math.sin(a) + o[1] * Math.cos(a)], dist = (id, q) => { const s = x.s0.get(id); return Math.hypot(q[0] - s.x + O[0], q[1] - s.y + O[1]); };
  if (ids.length > 1 && ids.length <= 4) {
    const perm = a => (a.length < 2 ? [a] : a.flatMap((v, k) => perm(a.filter((_, j) => j !== k)).map(r => [v, ...r]))); let best = Infinity, bo = offs;
    perm(offs).forEach(o => { const w = o.reduce((s, q, k) => s + dist(ids[k], at(q, S.a, S.P)) + dist(ids[k], at(q, 0, D)), 0); if (w < best - 1e-6) { best = w; bo = o; } }); offs = bo;
  }
  const top = Math.min(...ids.map(id => sim.cranes.get(id).top)) + gz, cruise = Math.min(top - 2, Math.max(L.z1 + (T1 ? T1.z : 0), S.bot + L.h) + sl + 3);
  const reach = Math.max(...ids.map((id, k) => Math.max(dist(id, at(offs[k], S.a, S.P)), dist(id, at(offs[k], 0, D))) / sim.cranes.get(id).R));
  return { k: "lift", L, ids, offs, T0s: S.Ts, rigid: S.rigid, P: S.P, bot: S.bot, a: S.a, D, T1, cruise, sl, at, reach, fresh: !last };
}
/* Riktningen längs banan, mjuk i hörnen. */
function l3sqHead(pts, u, q) { const len = q.len || 1, d = Math.min(0.12, 4 / len), a = l3sqPathAt(pts, Math.max(0, u - d)), b = l3sqPathAt(pts, Math.min(1, u + d)); return Math.hypot(b.x - a.x, b.y - a.y) > 1e-3 ? Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI : q.h; }
function l3sqPlanHaul(sim, x, mats) {
  const ev = x.ev, L = l3sqLoad(sim, x.i, ev), O = l3.O, gz = l3sqGz(); if (!L || !Array.isArray(ev.pts) || !ev.pts.length) return null;
  const known = L.keys.some(k => mats.has(k)), veh = ev.crane && x.s0.has(ev.crane) ? ev.crane : "", loc = ev.pts.map(p => [p[0] - O[0], p[1] - O[1]]); if (!known && loc.length < 2) return null;
  const first = known ? null : l3sqTf(L.c, loc[0][0] - L.c.x, loc[0][1] - L.c.y, gz + 0.05 - L.z0, 0), S = l3sqStartOf(L, mats, first), pts = known ? [S.P, ...loc] : loc, len = l3sqPathAt(pts, 1).len; if (!len) return null;
  const ax = L.ex >= L.ey ? 0 : 90, h0 = l3sqPathAt(pts, 0).h || 0, flip = Math.abs(l3sqWrap(h0 - ax - S.a * 180 / Math.PI)) > 90 ? 180 : 0;
  const s0 = veh ? x.s0.get(veh) : null, near = !s0 || !known || Math.hypot(s0.x - O[0] - S.P[0], s0.y - O[1] - S.P[1]) < 2;
  const zb = gz + (veh ? 1.3 : 0.05), aEnd = veh ? (l3sqWrap(l3sqHead(pts, 1, l3sqPathAt(pts, 1)) - ax + flip) * Math.PI / 180) : S.a, E = pts[pts.length - 1];
  return { k: "haul", L, veh, pts, T0s: S.Ts, rigid: S.rigid, P: S.P, bot: S.bot, a: S.a, ax, flip, zb, u0: near ? 0 : 0.2, u1: near ? 0.06 : 0.28, known, len, T1: l3sqTf(L.c, E[0] - L.c.x, E[1] - L.c.y, zb - L.z0, aEnd), fresh: !known };
}
/* Delarnas läge när de ligger utspridda och samlas i lasten (f: 0 = där de ligger, 1 = samlade). */
function l3sqBlend(m, G, f) {
  if (f >= 1) return m.L.ents.map(() => G); if (f <= 0) return m.T0s;
  const mix = (T, c) => { const p = l3sqAp(T, c.x, c.y), q = l3sqAp(G, c.x, c.y), a0 = T ? T.a : 0, z0 = T ? T.z : 0; return l3sqTf(c, p[0] + (q[0] - p[0]) * f - c.x, p[1] + (q[1] - p[1]) * f - c.y, z0 + (G.z - z0) * f, a0 + l3sqRadWrap(G.a - a0) * f); };
  if (m.rigid) { const T = mix(m.T0s[0], m.L.c); return m.L.ents.map(() => T); } return m.L.ec.map((c, k) => mix(m.T0s[k], c));
}

/* Händelserna i tidsordning: varje händelses utgångsläge (kranar, fordon och material), räknat som om det tidigare är klart. */
function l3sqChain(sim, xs, onX) {
  const cur = new Map(), mats = new Map(); sim.start0 = new Map();
  // Börjar kranen/fordonet med att köra in (eller med en leverans) syns det inte innan dess.
  const first = new Map(), seen = new Set();
  xs.forEach(x => { const keys = x.ev.k === "lift" || x.ev.k === "haul" ? (l3sqLoad(sim, x.i, x.ev) || { keys: [] }).keys : []; l3sqIds(x.ev).forEach(id => { if (!first.has(id)) first.set(id, (x.ev.k === "drive" && x.ev.mode === "in") || (x.ev.k === "haul" && (x.ev.pts || []).length > 1 && !keys.some(k => seen.has(k)))); }); keys.forEach(k => seen.add(k)); });
  sim.cranes.forEach((cr, id) => { const s = l3sqState0(cr); if (first.get(id)) s.vis = false; cur.set(id, s); sim.start0.set(id, { ...s }); });
  xs.forEach((x, n) => {
    if (onX) onX(x, cur); x.s0 = new Map(l3sqIds(x.ev).filter(id => cur.has(id)).map(id => [id, { ...cur.get(id) }]));
    x.m = x.ev.k === "lift" ? l3sqPlanLift(sim, x, xs, n, mats) : x.ev.k === "haul" ? l3sqPlanHaul(sim, x, mats) : null;
    x.s1 = l3sqEval(sim, x, 1).s; x.s1.forEach((v, id) => cur.set(id, v));
    if (x.m) x.m.L.keys.forEach((k, j) => { if (x.m.T1) mats.set(k, { e: x.m.L.ents[j], T: x.m.T1 }); else mats.delete(k); });
  });
  if (onX) onX(null, cur); return xs;
}
/* Hela sekvensen: varje kranens läge när varje steg börjar. */
function l3sqSim() {
  const s = l3mt.cur, C = l3mtCache(); if (!s || !C) return null;
  const sig = C.sig + "|" + (typeof placements === "undefined" ? "" : placements.map(p => p.id + ":" + p.x + ":" + p.y + ":" + (p.rot || 0) + ":" + (p.slew || 0) + (p.led ? JSON.stringify(p.led) : "")).join(","));
  if (l3sq.sim && l3sq.sim.sig === sig) return l3sq.sim;
  const sim = { sig, C, loads: new Map(), steps: [], cranes: new Map(), xs: [] };
  const used = new Set(); s.steps.forEach(st => (st.ev || []).forEach(ev => l3sqIds(ev).forEach(id => used.add(id))));
  used.forEach(id => { const cr = l3sqMoverOf(l3sqPl(id)); if (cr) sim.cranes.set(id, cr); });
  s.steps.forEach((st, i) => { const tm = l3sqTimes(st); sim.steps.push({ ...tm, start: null }); tm.list.forEach(x => { x.i = i; sim.xs.push(x); }); });
  let at = 0; const snap = (i, cur) => { while (at <= i) sim.steps[at++].start = new Map([...cur].map(([id, v]) => [id, { ...v }])); };
  l3sqChain(sim, sim.xs, (x, cur) => snap(x ? x.i : sim.steps.length - 1, cur));
  return (l3sq.sim = sim);
}

/* ---- En händelse vid u (0–1): kranarnas läge och lasten -------------------------------------------------------------------------------------- */
function l3sqPathAt(pts, u) {
  const seg = []; let tot = 0; for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push(d); tot += d; }
  if (!tot) return { x: pts[0][0], y: pts[0][1], h: null, len: 0 };
  let want = tot * u; for (let k = 0; k < seg.length; k++) { if (want <= seg[k] || k === seg.length - 1) { const f = seg[k] ? Math.min(1, want / seg[k]) : 0, a = pts[k], b = pts[k + 1]; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, h: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, len: tot }; } want -= seg[k]; }
  return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], h: null, len: tot };
}
function l3sqEval(sim, x, u) {
  const ev = x.ev, out = new Map(), O = l3.O, rad = Math.PI / 180; let load = null;
  if (ev.k === "lift") {
    const m = x.m; if (!m) return { s: out, load }; const L = m.L, one = m.ids.length === 1, hookAt = b => b + L.h + m.sl, up = m.cruise - L.h - m.sl;
    const f = l3sqSeg(u, 0.25, 0.75), bottom = u < 0.15 ? m.bot : u < 0.25 ? m.bot + (up - m.bot) * l3sqSeg(u, 0.15, 0.25) : u < 0.75 ? up : u < 0.92 ? up + (m.D[2] - up) * l3sqSeg(u, 0.75, 0.92) : m.D[2];
    let P = [m.P[0] + (m.D[0] - m.P[0]) * f, m.P[1] + (m.D[1] - m.P[1]) * f]; const yaw = m.a + l3sqRadWrap(-m.a) * f, hooks = [];
    m.ids.forEach((id, k) => {
      const s0 = x.s0.get(id), s = { ...s0 }, cx = s0.x - O[0], cy = s0.y - O[1], pq = m.at(m.offs[k], m.a, m.P), rP = Math.hypot(pq[0] - cx, pq[1] - cy), aP = Math.atan2(pq[1] - cy, pq[0] - cx) / rad, slA = s0.slew + l3sqWrap(aP - s0.rot - s0.slew);
      if (one) { const rS = Math.hypot(m.D[0] - cx, m.D[1] - cy), aS = Math.atan2(m.D[1] - cy, m.D[0] - cx) / rad, turn = l3sqWrap(aS - aP); s.slew = slA + turn * f; s.r = rP + (rS - rP) * f; const a = (s0.rot + s.slew) * rad; P = [cx + s.r * Math.cos(a), cy + s.r * Math.sin(a)]; }
      else { const q = m.at(m.offs[k], yaw, P); s.r = Math.hypot(q[0] - cx, q[1] - cy); s.slew = slA + l3sqWrap(Math.atan2(q[1] - cy, q[0] - cx) / rad - aP); }
      if (u < 0.15) { const g = l3sqSeg(u, 0, 0.15); s.slew = s0.slew + (slA - s0.slew) * g; s.r = s0.r + (rP - s0.r) * g; const hz0 = s0.hz != null ? s0.hz : m.cruise; s.hz = hz0 + (hookAt(m.bot) - hz0) * g; }
      else s.hz = hookAt(bottom) + (u > 0.92 ? 3 * l3sqSeg(u, 0.92, 1) : 0);
      const a = (s0.rot + s.slew) * rad; hooks.push([cx + s.r * Math.cos(a), cy + s.r * Math.sin(a), s.hz]); out.set(id, s);
    });
    if (u < 1) {
      const G = l3sqTf(L.c, P[0] - L.c.x, P[1] - L.c.y, bottom - L.z0, yaw), att = u >= 0.15 && u < 0.92;
      load = { L, Ts: u >= 0.92 ? L.ents.map(() => m.T1) : u < 0.15 ? m.T0s : m.rigid ? L.ents.map(() => G) : l3sqBlend(m, G, l3sqSeg(u, 0.15, 0.25)), G, att, hooks, offs: m.offs, ids: m.ids };
    }
    return { s: out, load };
  }
  if (ev.k === "haul") {
    const m = x.m; if (!m) return { s: out, load }; const e = l3sqEase((u - m.u1) / (1 - m.u1)), q = l3sqPathAt(m.pts, e), h = l3sqHead(m.pts, e, q);
    if (m.veh) {
      const s0 = x.s0.get(m.veh), s = { ...s0, vis: true }, x0 = m.pts[0][0] + O[0], y0 = m.pts[0][1] + O[1];
      if (u < m.u0) { const g = l3sqSeg(u, 0, m.u0), d = Math.atan2(y0 - s0.y, x0 - s0.x) / rad; s.x = s0.x + (x0 - s0.x) * g; s.y = s0.y + (y0 - s0.y) * g; s.rot = s0.rot + l3sqWrap(d - s0.rot) * l3sqSeg(u, 0, m.u0 * 0.3) ; const r1 = s.rot; s.rot = r1 + l3sqWrap(h - r1) * l3sqSeg(u, m.u0 * 0.8, m.u0); }
      else { s.x = q.x + O[0]; s.y = q.y + O[1]; s.rot = h; }
      out.set(m.veh, s);
    }
    if (u < 1) { const G = l3sqTf(m.L.c, q.x - m.L.c.x, q.y - m.L.c.y, m.zb - m.L.z0, m.veh ? l3sqWrap(h - m.ax + m.flip) * rad : m.a); load = { L: m.L, Ts: m.known ? l3sqBlend(m, G, l3sqSeg(u, m.u0, m.u1)) : m.L.ents.map(() => G), G, att: false, hooks: [], ids: [] }; }
    return { s: out, load };
  }
  const id = ev.crane, s0 = x.s0.get(id); if (!s0) return { s: out, load }; const s = { ...s0 }; out.set(id, s);
  if (ev.k === "slew") s.slew = s0.slew + l3sqWrap((Number(ev.to) || 0) - s0.slew) * l3sqEase(u);
  else if (ev.k === "drive" && Array.isArray(ev.pts) && ev.pts.length >= 2) {
    const e = l3sqEase(u), q = l3sqPathAt(ev.pts, e), q0 = l3sqPathAt(ev.pts, 0.0001);
    s.x = q.x; s.y = q.y; s.vis = ev.mode === "out" ? u < 1 : true;
    const h0 = ev.mode === "in" ? q0.h : s0.rot, rEnd = ev.rot != null ? Number(ev.rot) : q.h != null ? q.h : s0.rot;
    // vänder mot färdriktningen i början, kör, vrids till slutvinkeln på slutet
    const hd = q.h == null ? rEnd : l3sqHead(ev.pts, e, q), a = h0 == null ? hd : h0 + l3sqWrap(hd - h0) * l3sqSeg(u, 0, 0.08);
    s.rot = u > 0.9 ? a + l3sqWrap(rEnd - a) * l3sqSeg(u, 0.9, 1) : a;
  }
  return { s: out, load };
}

/* Läget när varje händelse är till fn(x): null = inte aktuell än, "wait" = steget har börjat, 0–1 = pågår, 1 = klar. */
function l3sqPoseOf(sim, xs, fn) {
  const cr = new Map([...sim.start0].map(([id, v]) => [id, { ...v }])), mats = new Map(), loads = [], hooks = new Map(), now = [];
  xs.forEach(x => {
    const u = fn(x); if (u == null) return; const m = x.m;
    if (u === "wait") { if (m && m.fresh) m.L.keys.forEach((k, j) => { if (!mats.has(k)) mats.set(k, { e: m.L.ents[j], T: m.T0s[j] }); }); return; }
    const r = u >= 1 ? { s: x.s1, load: null } : l3sqEval(sim, x, u); r.s.forEach((v, id) => { cr.set(id, { ...v }); hooks.delete(id); });
    if (u < 1) now.push(x);
    if (!m) return;
    if (r.load) { loads.push(r.load); m.L.keys.forEach((k, j) => mats.set(k, { e: m.L.ents[j], T: r.load.Ts[j] })); r.load.ids.forEach((id, k) => hooks.set(id, r.load.hooks[k])); }
    else m.L.keys.forEach((k, j) => { if (m.T1) mats.set(k, { e: m.L.ents[j], T: m.T1 }); else mats.delete(k); });
  });
  return { cranes: cr, mats, loads, hooks, now, sim };
}
/* Läget i steg i vid minut m: kranarna och lasterna som ska ritas. */
function l3sqPose(i, m) {
  const sim = l3sqSim(); if (!sim || !sim.steps[i]) return null;
  const P = l3sqPoseOf(sim, sim.xs, x => (x.i < i ? 1 : x.i > i ? null : m < x.t0 ? "wait" : x.t1 > x.t0 ? Math.min(1, (m - x.t0) / (x.t1 - x.t0)) : 1));
  P.show = sim.steps[i].list; return P;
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
function l3sqDraw(i, m) { const P = l3sqPose(i, m); if (P) { l3sqPaint(P); l3sq.lastI = i; } }
function l3sqPaint(P) {
  const O = l3.O, rad = Math.PI / 180;
  P.cranes.forEach((st, id) => l3sqCraneSet(id, st));
  // materialet: originalen döljs, en kopia ritas där det är (delar med samma förflyttning ritas ihop)
  const want = new Map(), offW = new Map(), grp = new Map();
  P.mats.forEach(({ e, T }) => { if (!T) return; let g = grp.get(e.mesh); if (!g) grp.set(e.mesh, g = new Map()); const sg = `${T.a.toFixed(6)},${T.x.toFixed(4)},${T.y.toFixed(4)},${T.z.toFixed(4)}`; if (!g.has(sg)) g.set(sg, { T, ris: [] }); g.get(sg).ris.push(e.ri); });
  grp.forEach((g, mesh) => { const off = new Set(); offW.set(mesh, off); g.forEach(({ T, ris }) => { ris.sort((a, b) => a - b).forEach(ri => off.add(ri)); want.set(mesh.uuid + "|" + ris.join(","), { mesh, ris, T }); }); });
  l3sq.ov.forEach((ov, k) => { if (!want.has(k)) { l3sqDropOv(ov); l3sq.ov.delete(k); } });
  const Mi = new THREE.Matrix4(), W = new THREE.Matrix4();
  want.forEach(({ mesh, ris, T }, k) => {
    let ov = l3sq.ov.get(k); if (!ov) { ov = l3sqOverlay(mesh, ris); if (!ov) return; l3sq.ov.set(k, ov); }
    W.makeRotationZ(T.a); W.setPosition(T.x, T.y, T.z);
    mesh.updateMatrixWorld(true); Mi.copy(mesh.matrixWorld).invert(); ov.matrix.multiplyMatrices(Mi, W).multiply(mesh.matrixWorld); ov.matrixWorldNeedsUpdate = true;
  });
  const meshes = new Set([...l3sq.off.keys(), ...offW.keys()]);
  meshes.forEach(mesh => { const u = mesh.userData.l3b, w = offW.get(mesh) || new Set(), was = u.animOff || new Set(); if (w.size !== was.size || [...w].some(ri => !was.has(ri))) { u.animOff = w; l3bApplyHidden(mesh); } if (w.size) l3sq.off.set(mesh, true); else l3sq.off.delete(mesh); });
  // linor, krok, slingor, körvägar och upplag
  if (!l3sq.G) { l3sq.G = new THREE.Group(); l3sq.G.userData.noHit = true; l3sq.G.userData.noIfc = true; l3.scene.add(l3sq.G); }
  const G = l3sq.G, seg = [], col = [], push = (a, b, c) => { seg.push(a[0], a[1], a[2], b[0], b[1], b[2]); const q = new THREE.Color(c); col.push(q.r, q.g, q.b, q.r, q.g, q.b); };
  const usedHooks = new Set();
  P.cranes.forEach((st, id) => {
    const cr = P.sim.cranes.get(id); if (!cr || cr.veh || st.vis === false) return; const gz = typeof l3GroundZ === "function" ? l3GroundZ() : 0;
    const a = (st.rot + st.slew) * rad, cx = st.x - O[0], cy = st.y - O[1], tip = [cx + cr.R * Math.cos(a), cy + cr.R * Math.sin(a), gz + cr.top];
    const hk = P.hooks.get(id) || [cx + (st.r || cr.R) * Math.cos(a), cy + (st.r || cr.R) * Math.sin(a), st.hz != null ? st.hz : gz + cr.top * 0.55];
    push(tip, hk, "#1f2937"); usedHooks.add(id);
    let h = l3sq.hooks.get(id); if (!h) { h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xf59e0b })); h.userData.noHit = true; h.raycast = () => {}; G.add(h); l3sq.hooks.set(id, h); }
    h.visible = true; h.position.set(hk[0], hk[1], hk[2] - 0.45);
  });
  l3sq.hooks.forEach((h, id) => { if (!usedHooks.has(id)) h.visible = false; });
  P.loads.forEach(ld => { // slingor från varje krok till sin del av lasten
    if (!ld.att) return; const L = ld.L, top = L.z1 + ld.G.z, n = ld.hooks.length, lx = L.ex >= L.ey;
    ld.hooks.forEach((hk, k) => { [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => { const o = n === 1 ? [sx * L.ex * 0.8, sy * L.ey * 0.8] : [ld.offs[k][0] + sx * L.ex * (lx ? 0.12 : 0.8), ld.offs[k][1] + sy * L.ey * (lx ? 0.8 : 0.12)], q = l3sqAp(ld.G, L.c.x + o[0], L.c.y + o[1]); push(hk, [q[0], q[1], top], "#facc15"); }); });
  });
  (P.show || []).forEach(x => {
    const line = (pts, c) => { for (let k = 1; k < pts.length; k++) push([pts[k - 1][0], pts[k - 1][1], l3sqGz() + 0.15], [pts[k][0], pts[k][1], l3sqGz() + 0.15], c); }, sq = (px, py, z, c) => { const d = 1.5, q = [[-d, -d], [d, -d], [d, d], [-d, d]]; q.forEach((v, k) => { const w = q[(k + 1) % 4]; push([px + v[0], py + v[1], z], [px + w[0], py + w[1], z], c); }); };
    if (x.ev.k === "drive" && Array.isArray(x.ev.pts)) line(x.ev.pts.map(p => [p[0] - O[0], p[1] - O[1]]), "#0ea5e9");
    if (x.ev.k === "haul" && x.m) line(x.m.pts, "#16a34a");
    if (x.ev.k === "lift" && x.m) { sq(x.m.P[0], x.m.P[1], x.m.bot + 0.05, "#f59e0b"); if (x.ev.dest) sq(x.ev.dest[0] - O[0], x.ev.dest[1] - O[1], (x.ev.dest[2] != null ? x.ev.dest[2] - O[2] : l3sqGz()) + 0.1, "#16a34a"); }
  });
  let ln = G.userData.ln; if (!ln) { ln = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true })); ln.frustumCulled = false; ln.userData.noHit = true; ln.raycast = () => {}; ln.renderOrder = 6; G.add(ln); G.userData.ln = ln; }
  ln.geometry.dispose(); ln.geometry.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3)); ln.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); ln.geometry.computeBoundingSphere();
  G.visible = true;
}
/* Tillbaka: kranarna där de står i 3D-editorn, objekten på sin plats. */
function l3sqRestore() {
  l3sqStop(); l3sq.touched.forEach(T => { const g = T.g; g.position.x = T.x; g.position.y = T.y; g.rotation.z = T.rz; g.visible = T.vis; T.sl.forEach(([o, r]) => { o.rotation.z = r; }); if (T.j) T.j[0].rotation.z = T.j[1]; }); l3sq.touched.clear();
  l3sq.ov.forEach(l3sqDropOv); l3sq.ov.clear(); l3sq.off.forEach((_, mesh) => { const u = mesh.userData.l3b; if (u.animOff && u.animOff.size) { u.animOff = new Set(); l3bApplyHidden(mesh); } }); l3sq.off.clear();
  if (l3sq.G) { if (l3sq.G.parent) l3sq.G.parent.remove(l3sq.G); l3sq.G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); l3sq.G = null; l3sq.hooks.clear(); }
  l3sq.sim = null; l3sq.boxC = null; l3sq.u = null; l3sq.lastI = -1;
}
const l3sqHasEv = s => !!(s && s.steps.some(st => (st.ev || []).length));
/* Anropas när montageordningen visar steg i (l3mtApply): läget vid stegets slut, eller vid den valda minuten. */
function l3sqShow(i) {
  const s = l3mt.cur; if (!s || typeof THREE === "undefined" || !l3 || !l3.scene) return;
  if (!l3sqHasEv(s)) { if (l3sq.touched.size || l3sq.ov.size || l3sq.G) l3sqRestore(); return; }
  if (typeof l3m4On === "function" && l3m4On()) { l3m4Draw(); return; }   // kalendern styr läget (lagesplan-3dmont4d.js)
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
  const s = l3mt.cur, st = s && s.steps[l3mt.i]; if (!st || !(st.ev || []).length || (typeof l3m4On === "function" && l3m4On())) return "";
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
  const cr = l3sqMoverOf(l3sqPl(ev.crane)), n = cr ? cr.name : "kran", more = (ev.cr2 || []).map(id => l3sqCraneOf(l3sqPl(id))).filter(Boolean).map(c => " + " + c.name).join("");
  if (ev.k === "drive") return `${L3SQ_DRIVE[ev.mode] || "Kör"} ${n}`; if (ev.k === "lift") return `Lyft ${ev.name || "lasten"} med ${n}${more}`; if (ev.k === "haul") return `Flytta ${ev.name || "material"}${ev.crane && cr ? " med " + n : ""}`; if (ev.k === "slew") return `Sväng ${n} till ${Math.round(Number(ev.to) || 0)}°`; return ev.name || "Vänta";
}
function l3sqEdHtml(st, i) {
  const E = l3sqE, crs = l3sqCranes(), vhs = l3sqVehicles(), ev = st.ev || [], tm = l3sqTimes(st), sim = l3sqSim();
  const crSel = (e) => `<select data-sqf="crane" data-sqi="${e.id}">${e.k === "haul" ? `<option value="">Utan fordon</option>` : ""}${(e.k === "haul" ? vhs : e.k === "drive" ? crs.concat(vhs) : crs).map(c => `<option value="${E(c.p.id)}"${c.p.id === e.crane ? " selected" : ""}>${E(c.name)}</option>`).join("")}${e.crane && !crs.concat(vhs).some(c => c.p.id === e.crane) ? `<option selected value="${E(e.crane)}">(kranen finns inte)</option>` : ""}</select>`;
  const rows = tm.list.map(({ ev: e, t0, t1 }, k) => {
    const K = L3SQ_KIND[e.k] || ["?", "#999"], mat = e.k === "lift" || e.k === "haul", L = mat && sim ? l3sqLoad(sim, i, e) : null, X = sim ? sim.xs.find(x => x.ev === e) : null, m = X && X.m;
    const warn = !mat ? "" : !L ? "inga objekt" : !m ? (e.k === "haul" ? "rita en bana" : "välj var lasten ligger") : m.reach > 1.02 ? `kranen når inte (${Math.round(m.reach * 100)} % av räckvidden)` : "";
    const objBtn = `<button type="button" data-sq="lobj" data-sqi="${e.id}" title="Lastens objekt = markeringen i 3D (tomt = stegets objekt)">${(e.objs || []).length ? `${e.objs.length} obj` : "Stegets obj"}</button>${warn ? `<em class="v3-sq-warn">${warn}</em>` : ""}`;
    const extra = e.k === "drive" ? `<select data-sqf="mode" data-sqi="${e.id}">${Object.entries(L3SQ_DRIVE).map(([v, t]) => `<option value="${v}"${e.mode === v ? " selected" : ""}>${t}</option>`).join("")}</select><button type="button" data-sq="path" data-sqi="${e.id}" title="Klicka bana i 3D">Rita bana${(e.pts || []).length ? ` (${e.pts.length} p)` : ""}</button>`
      : e.k === "lift" ? `${[...(e.cr2 || []), ""].slice(0, 3).map((id, q) => (id || crs.length > 1 + q ? `<select data-sqf="cr2" data-n="${q}" data-sqi="${e.id}" title="Fler kranar i samma lyft. De fördelas längs lasten och följs åt"><option value="">${id ? "Ta bort kranen" : "+ kran"}</option>${crs.filter(c => c.p.id === id || !l3sqIds(e).includes(c.p.id)).map(c => `<option value="${E(c.p.id)}"${c.p.id === id ? " selected" : ""}>+ ${E(c.name)}</option>`).join("")}</select>` : "")).join("")}<input data-sqf="name" data-sqi="${e.id}" value="${E(e.name || "")}" placeholder="Last, t.ex. Stålparti 3" style="width:130px"><label class="v3-sq-in">från <select data-sqf="from" data-sqi="${e.id}" title="Senast kända läge: där ett tidigare steg ställde lasten. Har den inte flyttats än gäller upplaget"><option value="">upplaget</option><option value="last"${e.from === "last" ? " selected" : ""}>senast kända läge</option></select></label><button type="button" data-sq="pick" data-sqi="${e.id}" title="Klicka var lasten ligger (upplag)">Upplag${e.pick ? " ✓" : ""}</button><label class="v3-sq-in">till <select data-sqf="dest" data-sqi="${e.id}"><option value="">sin plats i modellen</option><option value="p"${e.dest ? " selected" : ""}>en punkt (mellanlager, förmontering)</option></select></label>${e.dest ? `<button type="button" data-sq="dest" data-sqi="${e.id}" title="Klicka var lasten ska ställas">Välj punkt ✓</button>` : ""}${objBtn}`
      : e.k === "haul" ? `<input data-sqf="name" data-sqi="${e.id}" value="${E(e.name || "")}" placeholder="Material, t.ex. Bågar" style="width:130px"><button type="button" data-sq="path" data-sqi="${e.id}" title="Klicka banan i 3D. Har materialet flyttats förut börjar banan där det ligger">Rita bana${(e.pts || []).length ? ` (${e.pts.length} p)` : ""}</button>${objBtn}`
      : e.k === "slew" ? `<label class="v3-sq-in"><input type="number" data-sqf="to" data-sqi="${e.id}" value="${E(Math.round(Number(e.to) || 0))}" step="5" style="width:64px">°</label>`
      : `<input data-sqf="name" data-sqi="${e.id}" value="${E(e.name || "")}" placeholder="T.ex. bultning" style="width:130px">`;
    return `<div class="v3-sq-ev"><i class="v3-sq-dot" style="background:${K[1]}"></i><span class="v3-sq-t">${l3sqClock(st.t0, t0)}–${l3sqClock(st.t0, t1)}</span><b>${K[0]}</b>${e.k !== "wait" ? crSel(e) : ""}${extra}<label class="v3-sq-in"><input type="number" min="1" data-sqf="min" data-sqi="${e.id}" value="${E(e.min)}" style="width:52px"> min</label><label class="v3-chk" title="Börjar samtidigt som föregående händelse (t.ex. två kranar)"><input type="checkbox" data-sqf="par" data-sqi="${e.id}"${e.par ? " checked" : ""}${k ? "" : " disabled"}> samtidigt</label><span class="sp"></span><button type="button" data-sq="up" data-sqi="${e.id}"${k ? "" : " disabled"} title="Tidigare">↑</button><button type="button" data-sq="del" data-sqi="${e.id}" class="dng" title="Ta bort">✕</button></div>`;
  }).join("");
  const noCr = !crs.length ? `<div class="v3-mt-hint">Placera en kran först (Bibliotek → Kranar, eller Etablering → Maskiner) så kan den köra och lyfta här.</div>` : "";
  return `<div class="v3-sq"><div class="v3-sq-h"><b>Händelser i steget</b><small>kranen kör, svänger och lyfter · bara visning, placeringen i 3D ändras inte</small><label class="v3-sq-in">Start kl <input type="time" data-sqf="t0" value="${E(st.t0 || "07:00")}"></label><span class="v3-sq-sum">${tm.T ? `${l3sqClock(st.t0, 0)}–${l3sqClock(st.t0, tm.T)} (${Math.round(tm.T)} min)` : ""}</span></div>${noCr}${rows}
    <div class="v3-sq-add">${crs.length ? `<button type="button" data-sq="add" data-k="drive" data-mode="in">${l3mtPlus} Kör in</button><button type="button" data-sq="add" data-k="lift">${l3mtPlus} Lyft</button><button type="button" data-sq="add" data-k="slew">${l3mtPlus} Sväng</button><button type="button" data-sq="add" data-k="drive" data-mode="move">${l3mtPlus} Flytta kran</button><button type="button" data-sq="add" data-k="drive" data-mode="out">${l3mtPlus} Kör ut</button>` : ""}<button type="button" data-sq="add" data-k="haul" title="Material kör längs en bana, med eller utan fordon">${l3mtPlus} Flytta material</button>${vhs.length ? `<button type="button" data-sq="add" data-k="drive" data-mode="in" data-veh="1">${l3mtPlus} Kör in fordon</button>` : ""}<button type="button" data-sq="add" data-k="wait">${l3mtPlus} Vänta</button></div></div>`;
}
/* Kranens läge när en ny händelse läggs sist i steget. */
function l3sqStateAt(i, craneId) { l3sq.sim = null; const sim = l3sqSim(); if (!sim) return null; const S = sim.steps[i]; if (!S) return null; let s = S.start.get(craneId); S.list.forEach(x => { if (x.s1.has(craneId)) s = x.s1.get(craneId); }); if (!s) { const cr = l3sqMoverOf(l3sqPl(craneId)); s = cr ? l3sqState0(cr) : null; } return s; }
function l3sqDefaultCrane(st) { const last = (st.ev || []).slice().reverse().find(e => e.crane && l3sqCraneOf(l3sqPl(e.crane))); if (last) return last.crane; const crs = l3sqCranes(); const C = l3mtCache(), ents = C ? C.per[l3mt.sel] : []; if (ents && ents.length && crs.length > 1) { const c = l3mtBox(ents).getCenter(new THREE.Vector3()); crs.sort((a, b) => Math.hypot(a.p.x - l3.O[0] - c.x, a.p.y - l3.O[1] - c.y) - Math.hypot(b.p.x - l3.O[0] - c.x, b.p.y - l3.O[1] - c.y)); } return crs[0] ? crs[0].p.id : ""; }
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
    const kind = b.dataset.k, vh = l3sqVehicles()[0], crane = kind === "wait" ? "" : kind === "haul" || b.dataset.veh ? (vh ? vh.p.id : "") : l3sqDefaultCrane(st), ne = { id: l3sqId(), k: kind, crane, min: kind === "lift" ? 20 : kind === "haul" ? 15 : kind === "slew" ? 3 : kind === "wait" ? 15 : 10 };
    st.ev = st.ev || []; if (l3mt.sel !== l3mt.i) l3mtGo(l3mt.sel);
    if (kind === "drive") { ne.mode = b.dataset.mode; const s0 = l3sqStateAt(l3mt.sel, crane), p = l3sqPl(crane); if (s0) { if (ne.mode === "in") { ne.pts = [[s0.x - 40 * Math.cos((s0.rot) * Math.PI / 180), s0.y - 40 * Math.sin(s0.rot * Math.PI / 180)], [s0.x, s0.y]]; ne.rot = s0.rot; } else { ne.pts = [[s0.x, s0.y], [s0.x + 40 * Math.cos(s0.rot * Math.PI / 180), s0.y + 40 * Math.sin(s0.rot * Math.PI / 180)]]; } } if (!p) ne.pts = []; }
    if (kind === "slew") { const s0 = l3sqStateAt(l3mt.sel, crane); ne.to = s0 ? Math.round(l3sqWrap(s0.slew + 90)) : 90; }
    st.ev.push(ne);
    if (kind === "lift") { l3sq.sim = null; ne.from = "last"; ne.pick = l3sqDefaultPick(l3mt.sel, ne); }
    if (kind === "drive") { const len = l3sqPathAt(ne.pts.length >= 2 ? ne.pts : [[0, 0], [0, 0]], 1).len; ne.min = Math.max(5, Math.round(len / 15)); }
    l3sq.u = null; touch();
    if (kind === "drive" || kind === "haul") l3sqPickStart(ne, "path");
    return true;
  }
  if (!ev) return true;
  if (k === "del") { st.ev = st.ev.filter(x => x !== ev); touch(); }
  else if (k === "up") { const j = st.ev.indexOf(ev); if (j > 0) { st.ev.splice(j, 1); st.ev.splice(j - 1, 0, ev); } touch(); }
  else if (k === "path") l3sqPickStart(ev, "path");
  else if (k === "pick" || k === "dest") l3sqPickStart(ev, k);
  else if (k === "lobj") { const tg = l3mtSelTargets(); ev.objs = tg; if (!tg.length) l3mt.msg = "Lasten är stegets objekt (markera objekt i 3D för en egen last)."; touch(); }
  return true;
}
function l3sqField(t) {
  if (!t.dataset.sqf) return false; const s = l3mt.cur, st = s && s.steps[l3mt.sel]; if (!st) return true; const f = t.dataset.sqf;
  if (f === "t0") { st.t0 = t.value || "07:00"; l3mt.dirty = true; l3mtRender(); return true; }
  const ev = (st.ev || []).find(x => x.id === t.dataset.sqi); if (!ev) return true;
  if (f === "min") ev.min = Math.max(1, Number(t.value) || 1); else if (f === "par") ev.par = t.checked; else if (f === "to") ev.to = l3sqWrap(Number(t.value) || 0);
  else if (f === "crane") { ev.crane = t.value; if (ev.cr2) { ev.cr2 = ev.cr2.filter(id => id !== t.value); if (!ev.cr2.length) delete ev.cr2; } if (ev.k === "lift") { l3sq.sim = null; ev.pick = l3sqDefaultPick(l3mt.sel, ev); } }
  else if (f === "cr2") { const n = Number(t.dataset.n), l = [...(ev.cr2 || [])]; if (t.value) l[n] = t.value; else l.splice(n, 1); ev.cr2 = l.filter(Boolean); if (!ev.cr2.length) delete ev.cr2; }
  else if (f === "from") { if (t.value) ev.from = t.value; else delete ev.from; }
  else if (f === "dest") { if (!t.value) delete ev.dest; else { const s0 = l3sqStateAt(l3mt.sel, ev.crane), cr = l3sqCraneOf(l3sqPl(ev.crane)), a = s0 ? (s0.rot + s0.slew + 40) * Math.PI / 180 : 0, r = cr ? cr.R * 0.7 : 0; ev.dest = s0 ? [s0.x + r * Math.cos(a), s0.y + r * Math.sin(a), l3sqGz() + l3.O[2]] : [l3.O[0], l3.O[1], l3sqGz() + l3.O[2]]; l3mtTouch(); l3sq.sim = null; l3mtRender(); l3sqPickStart(ev, "dest"); return true; } }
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

/* Där materialet ligger när transporten börjar (null = det har inte flyttats förut). */
function l3sqHaulFrom(x) {
  const sim = l3sq.sim, L = x && sim ? l3sqLoad(sim, x.i, x.ev) : null; if (!L) return null; const mats = new Map();
  for (const y of sim.xs) { if (y === x) break; if (y.m) y.m.L.keys.forEach((k, j) => { if (y.m.T1) mats.set(k, { e: y.m.L.ents[j], T: y.m.T1 }); else mats.delete(k); }); }
  if (!L.keys.some(k => mats.has(k))) return null; const S = l3sqStartOf(L, mats, null); return [S.P[0] + l3.O[0], S.P[1] + l3.O[1]];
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
    if (mode === "pick" || mode === "dest") { ev[mode] = q; if (mode === "pick") delete ev.from; l3sqPickEnd(true); return; }
    P.pts.push([q[0], q[1]]); l3sqPickPreview();
  };
  P.click = e => { e.stopPropagation(); e.preventDefault(); };
  P.dbl = e => { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(true); };
  P.key = e => { /* anropas av 3D-vyns tangenthanterare (l3sqKey) */ if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(false); } else if (e.key === "Enter") { e.stopPropagation(); e.preventDefault(); l3sqPickEnd(true); } };
  P.ctx = e => { e.preventDefault(); e.stopPropagation(); };
  el.addEventListener("pointerdown", P.pd, true); el.addEventListener("pointerup", P.pu, true); el.addEventListener("click", P.click, true); el.addEventListener("dblclick", P.dbl, true); el.addEventListener("contextmenu", P.ctx, true);
  const s0 = l3sqStateAt(l3mt.sel, ev.crane);
  const hx = ev.k === "haul" ? (() => { l3sq.sim = null; const S = l3sqSim(); return S && S.xs.find(x => x.ev === ev); })() : null;
  if (ev.k === "haul") { P.head = l3sqHaulFrom(hx); if (P.head) P.pts.push(P.head); P.end = null; }
  else if (mode === "path") { if (s0 && ev.mode !== "in") P.pts.push([s0.x, s0.y]); P.end = ev.mode === "in" && s0 ? [s0.x, s0.y] : null; }
  if (typeof l3Status === "function") l3Status(mode === "dest" ? "Klicka där lasten ska ställas. Esc avbryter." : ev.k === "haul" ? (P.head ? "Klicka banan från där materialet ligger. Dubbelklicka eller Enter för att avsluta, Esc avbryter." : "Klicka banan: första punkten är där materialet kommer ifrån. Dubbelklicka eller Enter för att avsluta, Esc avbryter.") : mode === "pick" ? "Klicka där lasten ligger (upplaget). Esc avbryter." : ev.mode === "in" ? "Klicka kranens körväg in från infarten – den slutar där kranen står. Dubbelklicka eller Enter för att avsluta, Esc avbryter." : "Klicka kranens körväg. Dubbelklicka eller Enter för att avsluta, Esc avbryter.");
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
    if (P.ev.k === "haul") { const all = P.pts.filter((q, k, a) => !k || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 0.3), pts = P.head ? all.slice(1) : all; if (pts.length >= (P.head ? 1 : 2)) { P.ev.pts = pts; P.ev.min = Math.max(5, Math.round(l3sqPathAt(all, 1).len / 15)); } }
    else { const pts = P.pts.concat(P.end ? [P.end] : []).filter((q, k, a) => !k || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 0.3);
    if (pts.length >= 2) { P.ev.pts = pts; if (P.ev.mode === "in") { const s0 = l3sqStateAt(l3mt.sel, P.ev.crane); P.ev.rot = s0 ? s0.rot : P.ev.rot; } else delete P.ev.rot; P.ev.min = Math.max(5, Math.round(l3sqPathAt(pts, 1).len / 15)); } }
  }
  if (typeof l3Status === "function") l3Status("");
  if (ok) { l3mtTouch(); l3sq.sim = null; l3sq.u = null; l3sqShow(l3mt.i); l3mtRender(); if (typeof l3Render === "function") l3Render(); }
}
