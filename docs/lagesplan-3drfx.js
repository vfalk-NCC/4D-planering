/* Renderingsmotorn – effekter (Victor 2026-12-28: "Har vi detta i 3d-editorn, eller kan vi utveckla? … få in detta i renderingen").

   Ett lager till på renderingsmotorn (lagesplan-3drender.js). Precis som materialen (lagesplan-3drmat.js) finns det bara i den renderade bilden: editorns objekt rörs inte
   och allt läggs in när bilden ritas och tas bort efteråt.
   – Djup i berg (displacement): ytan delas i små trianglar och trycks in/ut efter materialets höjd, så att sprickorna blir riktig geometri med egna skuggor.
   – Växter: björk, gran, tall och buske växer fram som fraktaler (gren → mindre grenar), med löv, barr och ormbunkar som urklippta kort (alpha masking).
   – Urklippta nät: stängselnät, ställningsväv och gallerdurk (material i biblioteket). Kanterna löses upp slumpvis per delbild, så de blir mjuka när delbilderna läggs ihop.
   – Vatten: speglar scenen (planar reflection) och strömmar efter en flödeskarta (flow map) med skum mot stränder och pelare. Blöt mark får pölar som speglar.
   – Partiklar: damm, vattendimma, ånga/rök och svetsgnistor. Läget räknas ur tiden, så att filmen blir likadan varje gång.
   – Ljusstrålar (volumetric lighting): solens skuggkarta följs genom diset, så att strålar syns bakom stommar och under tak.
   – Belysningsmast, strålkastare och lykta som lyser upp marken och glöder (bloom). Tänds själva när solen står lågt.
   Data ligger i plan.render.fx: { disp, vol, refl, puddles, lamps, items: [{ id, k, p: [x, y, z], s, obj? }] }. Markytornas växter och ström ligger på ytan själv (veg, dens, flow, fdir).
   Prefix l3rx. */

const l3rx = { rasters: new Map(), disp: new Map(), attrIds: new WeakMap(), foot: new WeakMap(), attrN: 0, plants: new Map(), plantKey: "", plantGroup: null, water: new Map(), leafTex: new Map(), foam: null, refl: [], black: null, pick: null, J: { value: 0 }, T: { value: 0 }, quad: null, lampGeo: null };
const L3RX_DEF = { disp: 1, vol: 0, refl: true, puddles: true, lamps: "auto" };
const L3RX_KINDS = {
  bjork: { g: "Växter", name: "Björk", h: 9 }, gran: { g: "Växter", name: "Gran", h: 13 }, tall: { g: "Växter", name: "Tall", h: 14 }, buske: { g: "Växter", name: "Buske", h: 1.8 }, ormbunke: { g: "Växter", name: "Ormbunke", h: 0.8 }, tuva: { g: "Växter", name: "Grästuva", h: 0.5 },
  damm: { g: "Partiklar", name: "Damm" }, dimma: { g: "Partiklar", name: "Vattendimma" }, anga: { g: "Partiklar", name: "Ånga" }, rok: { g: "Partiklar", name: "Rök" }, gnistor: { g: "Partiklar", name: "Svetsgnistor" },
  mast: { g: "Belysning", name: "Belysningsmast", h: 9 }, stralkastare: { g: "Belysning", name: "Strålkastare", h: 2.2 }, lykta: { g: "Belysning", name: "Lykta", h: 3.2 }
};
const L3RX_VEG = { "": "Inga växter", skog: "Blandskog", bjork: "Björkar", gran: "Granar", tall: "Tallar", buske: "Buskar", ormbunke: "Ormbunkar", tuva: "Grästuvor" };
const L3RX_VEGN = { skog: 4, bjork: 4, gran: 5, tall: 4, buske: 14, ormbunke: 70, tuva: 160 };   // växter per 100 m²
const L3RX_DISP = { berg: 0.55, klippa: 0.8, kross: 0.06, natursten: 0.05, bark: 0.03 };           // djup i meter när reglaget står på 1
const L3RX_MAXTRI = 260000, L3RX_MAXPLANT = 900, L3RX_MAXLAMP = 6;
const l3rxNum = (v, a, b, d) => { const n = Number(v); return v !== null && v !== "" && Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
function l3rxData() { const d = l3rmData(); return d.fx || {}; }
function l3rxCfg(over = {}) { const f = { ...L3RX_DEF, ...l3rxData(), ...over }; return { ...f, disp: l3rxNum(f.disp, 0, 3, 1), vol: l3rxNum(f.vol, 0, 1, 0), items: Array.isArray(f.items) ? f.items : [] }; }
function l3rxSet(p) {
  const d = l3rmData(), f = d.fx = { ...(d.fx || {}) };
  ["disp", "vol", "refl", "puddles", "lamps"].forEach(k => { if (p[k] === undefined) return; if (p[k] === null || p[k] === L3RX_DEF[k]) delete f[k]; else f[k] = p[k]; });
  if (!Object.keys(f).length) delete d.fx; l3rmSave(); return l3rxCfg();
}
function l3rxAdd(k, p, o = {}) {
  if (!L3RX_KINDS[k]) throw new Error(`Okänd effekt "${k}". Välj bland: ${Object.keys(L3RX_KINDS).join(", ")}`);
  if (!o.obj && (!Array.isArray(p) || p.length < 2 || p.slice(0, 3).some(v => !Number.isFinite(Number(v))))) throw new Error("Ange punkten [x, y, z]");
  const d = l3rmData(), f = d.fx = d.fx || {}; f.items = f.items || [];
  const it = { id: l3rmId(), k, p: p ? [0, 1, 2].map(i => Math.round((Number(p[i]) || 0) * 1000) / 1000) : null, s: l3rxNum(o.s, 0.2, 5, 1) }; if (o.obj) it.obj = String(o.obj);
  f.items.push(it); l3rmSave(); return it;
}
function l3rxRemove(id) { const d = l3rmData(), f = d.fx; if (!f || !f.items) return 0; const n = f.items.length; f.items = id === "*" ? [] : f.items.filter(x => x.id !== id); const c = n - f.items.length; if (!f.items.length) delete f.items; if (!Object.keys(f).length) delete d.fx; if (c) l3rmSave(); return c; }
function l3rxAreaSet(id, o) {
  const a = l3rmData().ground.areas.find(x => x.id === id); if (!a) throw new Error("Hittar ingen markyta med det id:t");
  if (o.veg !== undefined) { if (o.veg && !L3RX_VEG[o.veg]) throw new Error(`Okänd växtlighet "${o.veg}"`); if (o.veg) a.veg = o.veg; else delete a.veg; }
  if (o.dens !== undefined) a.dens = l3rxNum(o.dens, 0.1, 4, 1); if (o.flow !== undefined) a.flow = l3rxNum(o.flow, 0, 3, 0.2); if (o.fdir !== undefined) { if (o.fdir === null) delete a.fdir; else a.fdir = l3rxNum(o.fdir, -720, 720, 0); }
  l3rmSave(); return a;
}
function l3rxRng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const l3rxHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/* Tröskel som byter mönster för varje delbild: urklippta kanter blir mjuka när delbilderna läggs ihop. */
const L3RX_DITHER = "uniform float uRxJ; float rxDither() { return clamp(fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uRxJ), 0.03, 0.97); }";

/* ============ 1. Djup (displacement) ============ */
function l3rxHeight(def) { let H = l3rx.rasters.get(def.id); if (!H) { const n = 256, r = l3rmRaster(def, n).H; let m = 0; for (let i = 0; i < r.length; i++) m += r[i]; H = { n, h: r, mean: m / r.length }; l3rx.rasters.set(def.id, H); } return H; }
function l3rxSample(H, u, v) {
  const n = H.n, x = (u - Math.floor(u)) * n - 0.5, y = (v - Math.floor(v)) * n - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = (a, b) => H.h[((b + n) % n) * n + ((a + n) % n)];
  return (i(x0, y0) * (1 - fx) + i(x0 + 1, y0) * fx) * (1 - fy) + (i(x0, y0 + 1) * (1 - fx) + i(x0 + 1, y0 + 1) * fx) * fy;
}
/* Delar trianglarna kant för kant tills de är mindre än L. Delningen beror bara på kantens längd, så grannar delar likadant och ytan blir tät. */
function l3rxTessellate(P, T, L, max) {
  for (let pass = 0; pass < 12; pass++) {
    const mid = new Map(), out = [], L2 = L * L; let split = 0;
    const d2 = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    const m = (a, b) => { const k = a < b ? a * 67108864 + b : b * 67108864 + a; let i = mid.get(k); if (i === undefined) { i = P.length / 3; P.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2); mid.set(k, i); } return i; };
    for (let t = 0; t < T.length; t += 3) {
      let a = T[t], b = T[t + 1], c = T[t + 2]; let ab = d2(a, b) > L2, bc = d2(b, c) > L2, ca = d2(c, a) > L2; const n = ab + bc + ca;
      if (!n) { out.push(a, b, c); continue; } split++;
      if (n === 3) { const x = m(a, b), y = m(b, c), z = m(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
      while (!(ab && (n === 1 || bc))) { [a, b, c] = [b, c, a]; [ab, bc, ca] = [bc, ca, ab]; }   // vrid så att den eller de långa kanterna ligger först
      const x = m(a, b); if (n === 1) out.push(a, x, c, x, b, c);
      else { const y = m(b, c); out.push(x, b, y); if (d2(a, y) < d2(x, c)) out.push(a, x, y, a, y, c); else out.push(a, x, c, x, y, c); }
    }
    T = out; if (!split || T.length / 3 > max) break;
  }
  return T;
}
const l3rxAttrId = a => { let i = l3rx.attrIds.get(a); if (!i) l3rx.attrIds.set(a, i = ++l3rx.attrN); return i + "v" + (a.version || 0); };
function l3rxDisplaced(mesh, def, rule, amp, upOnly) {
  const g = mesh.geometry, pa = g.attributes.position, ix = g.index && g.index.array, n = ix ? ix.length : pa.count; if (!n) return null;
  let h = 0; if (ix) for (let i = 0, st = Math.max(1, n >> 9); i < n; i += st) h = (Math.imul(h, 31) + ix[i]) | 0;
  mesh.updateWorldMatrix(true, false); const W = mesh.matrixWorld, sc = Number(rule.s) > 0 ? Number(rule.s) : 1, rot = (Number(rule.r) || 0) * Math.PI / 180;
  const key = [upOnly ? mesh.userData.rxKey : l3rxAttrId(pa), n, h, def.id, sc, rot.toFixed(3), amp.toFixed(3), W.elements.map(v => v.toFixed(3)).join(",")].join("|"), hit = l3rx.disp.get(key);
  if (hit) { l3rx.disp.delete(key); l3rx.disp.set(key, hit); return hit; }
  // hörnen svetsas ihop i världskoordinater
  const P = [], ids = new Map(), at = new Int32Array(pa.count).fill(-1), v = new THREE.Vector3(); let T = [];
  const id = i => { if (at[i] >= 0) return at[i]; v.fromBufferAttribute(pa, i).applyMatrix4(W); const k = Math.round(v.x * 1000) + "," + Math.round(v.y * 1000) + "," + Math.round(v.z * 1000); let j = ids.get(k); if (j === undefined) { j = P.length / 3; P.push(v.x, v.y, v.z); ids.set(k, j); } return at[i] = j; };
  let area = 0; const A = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; };
  for (let i = 0; i < n; i += 3) { const a = id(ix ? ix[i] : i), b = id(ix ? ix[i + 1] : i + 1), c = id(ix ? ix[i + 2] : i + 2); if (a === b || b === c || c === a) continue; T.push(a, b, c); area += Math.hypot(...A(a, b, c)) / 2; }
  const tile = def.size * sc, want = tile / 40, L = Math.max(want, Math.sqrt(area * 5 / L3RX_MAXTRI)); if (!T.length) return null;
  const k = amp * sc * Math.min(1, (tile / 10) / L);   // för stor yta för finheten: mindre djup hellre än taggar
  T = l3rxTessellate(P, T, L, L3RX_MAXTRI);
  const nv = P.length / 3, N = new Float32Array(nv * 3), H = l3rxHeight(def), cr = Math.cos(rot), sr = Math.sin(rot);
  const normals = (Q, out) => { out.fill(0); for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], wx = Q[c] - Q[a], wy = Q[c + 1] - Q[a + 1], wz = Q[c + 2] - Q[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const q of [a, b, c]) { out[q] += x; out[q + 1] += y; out[q + 2] += z; } } for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; } };
  normals(P, N); const Q = new Float32Array(P.length);
  const uv = (a, b, s) => [(cr * a - sr * b) / tile * s, (sr * a + cr * b) / tile * s];   // samma triplanara läge som ytans färg och relief
  for (let i = 0; i < nv; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let wx = nx ** 4, wy = ny ** 4, wz = nz ** 4; const ws = wx + wy + wz + 1e-6; wx /= ws; wy /= ws; wz /= ws;
    const f = s => { const a = uv(z, y, s), b = uv(x, z, s), c = uv(x, y, s); return (wx > 0.01 ? wx * l3rxSample(H, a[0], a[1]) : 0) + (wy > 0.01 ? wy * l3rxSample(H, b[0], b[1]) : 0) + (wz > 0.01 ? wz * l3rxSample(H, c[0], c[1]) : 0); };
    const d = k * (f(1) * 0.75 + f(0.31) * 0.5 - (upOnly ? 0.25 : H.mean * 1.25)); Q[i * 3] = x + nx * d; Q[i * 3 + 1] = y + ny * d; Q[i * 3 + 2] = z + nz * d;
  }
  normals(Q, N); const out = new THREE.BufferGeometry(), inv = W.clone().invert();
  out.setAttribute("position", new THREE.BufferAttribute(Q, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); out.setIndex(new THREE.BufferAttribute(new Uint32Array(T), 1)); out.applyMatrix4(inv); out.computeBoundingSphere(); out.computeBoundingBox();
  l3rx.disp.set(key, out); while (l3rx.disp.size > 24) { const [k0, g0] = l3rx.disp.entries().next().value; g0.dispose(); l3rx.disp.delete(k0); }
  return out;
}

/* ============ 2–3. Växter: fraktala träd med urklippta löv ============ */
function l3rxLeafTex(kind) {
  let t = l3rx.leafTex.get(kind); if (t) return t; const n = 256, mk = () => { const c = document.createElement("canvas"); c.width = c.height = n; return c.getContext("2d", { willReadFrequently: true }); }, C = mk(), M = mk(), rnd = l3rxRng(l3rxHash(kind));
  const base = { bjork: [84, 100, 46], buske: [64, 84, 40], gran: [38, 66, 36], tall: [62, 88, 52], ormbunke: [72, 98, 44], tuva: [112, 132, 58] }[kind];
  C.fillStyle = `rgb(${base})`; C.fillRect(0, 0, n, n); M.fillStyle = "#000"; M.fillRect(0, 0, n, n); C.lineCap = M.lineCap = "round";
  const both = (f, col) => { C.fillStyle = C.strokeStyle = col; M.fillStyle = M.strokeStyle = "#fff"; f(C); f(M); }, tone = (k = 0.35) => { const q = 1 - k / 2 + rnd() * k; return `rgb(${base.map((v, i) => Math.min(255, Math.round(v * q * (i === 0 ? 0.92 + rnd() * 0.22 : 1))))})`; };
  const stroke = (x0, y0, x1, y1, w, col) => both(g => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, col);
  if (kind === "bjork" || kind === "buske") {   // kvist med små blad
    const leaf = (x, y, a, s) => both(g => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.55, -s * 0.5, s * 1.25, 0); g.quadraticCurveTo(s * 0.55, s * 0.5, 0, 0); g.fill(); g.restore(); }, tone());
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.36 + (rnd() - 0.5) * 0.2, L = n * (0.62 + rnd() * 0.22), x1 = n / 2 + Math.cos(a) * L * 0.62, y1 = n - 4 + Math.sin(a) * L; stroke(n / 2, n - 4, x1, y1, 2, "#5b4a35"); for (let i = 1; i <= 9; i++) { const u = i / 9.5, x = n / 2 + (x1 - n / 2) * u, y = n - 4 + (y1 - n + 4) * u; leaf(x, y, a + 0.8 + rnd() * 0.5, 15 + rnd() * 9); leaf(x, y, a - 0.8 - rnd() * 0.5, 15 + rnd() * 9); } leaf(x1, y1, a, 20); }
  } else if (kind === "gran" || kind === "tall") {   // kvist med barr
    const twig = (x0, y0, a, L, d) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; stroke(x0, y0, x1, y1, d ? 2 : 4, "#4a3a2a"); const m = Math.round(L / 3.2), nl = kind === "tall" ? 24 : 12; for (let i = 0; i < m; i++) { const u = i / m, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; for (const s of [-1, 1]) { const b = a + s * (0.75 + rnd() * 0.4), l = nl * (0.7 + rnd() * 0.5); stroke(x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, kind === "tall" ? 1.5 : 1.9, tone(0.6)); } } if (!d) for (let i = 1; i < 8; i++) for (const s of [-1, 1]) twig(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8, a + s * 0.85, L * 0.42 * (1.12 - i / 8), 1); };
    twig(n / 2, n - 3, -Math.PI / 2, n * 0.9, 0);
  } else if (kind === "ormbunke") {
    stroke(n / 2, n, n / 2, 6, 4, "#6b7a35"); for (let i = 0; i < 17; i++) { const u = i / 17, y = n - 12 - u * (n - 22), L = n * 0.46 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84)) + 5; for (const s of [-1, 1]) { const col = tone(); stroke(n / 2, y, n / 2 + s * L, y - L * 0.28, 2, col); for (let j = 1; j < 12; j++) { const w = j / 12, x = n / 2 + s * L * w, yy = y - L * 0.28 * w, l = 8.5 * (1.1 - w); stroke(x, yy, x + s * 2, yy - l * 0.62, 1.8, col); stroke(x, yy, x + s * 3, yy + l * 0.55, 1.8, col); } } }
  } else for (let i = 0; i < 44; i++) { const x = n * (0.28 + rnd() * 0.44), b = (rnd() - 0.5) * n * 0.75, h = n * (0.45 + rnd() * 0.5), col = tone(0.6); both(g => { g.beginPath(); g.moveTo(x - 3, n); g.quadraticCurveTo(x + b * 0.2, n - h * 0.6, x + b, n - h); g.quadraticCurveTo(x + b * 0.2 + 5, n - h * 0.55, x + 4, n); g.fill(); }, col); }
  const c = C.getImageData(0, 0, n, n).data, m = M.getImageData(0, 0, n, n).data, D = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (y * n + x) * 4, d = ((n - 1 - y) * n + x) * 4; D[d] = c[s]; D[d + 1] = c[s + 1]; D[d + 2] = c[s + 2]; D[d + 3] = m[s]; }
  t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; l3rx.leafTex.set(kind, t); return t;
}
/* En växt: { wood, leaf } i meter, z uppåt. Stammen delar sig i grenar som delar sig igen (depth nivåer); de sista bär löven. */
function l3rxPlant(kind, seed) {
  const key = kind + seed; let R = l3rx.plants.get(key); if (R) return R; const rnd = l3rxRng(l3rxHash(key)), V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 0, 1);
  const W = { p: [], n: [], u: [], i: [] }, F = { p: [], n: [], u: [], i: [] }, H = L3RX_KINDS[kind].h; let center = V(0, 0, H * 0.6);
  const frame = d => { const a = Math.abs(d.z) > 0.9 ? V(1, 0, 0) : up, s = V().crossVectors(d, a).normalize(); return [s, V().crossVectors(s, d).normalize()]; };
  const tube = (pts, r0, r1, sides) => { let v0 = 0; const base = W.p.length / 3; pts.forEach((p, k) => { const d = (k < pts.length - 1 ? pts[k + 1].clone().sub(p) : p.clone().sub(pts[k - 1])).normalize(), [a, b] = frame(d), r = r0 + (r1 - r0) * k / (pts.length - 1); if (k) v0 += p.distanceTo(pts[k - 1]); for (let j = 0; j <= sides; j++) { const t = j / sides * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), n = V(a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s); W.p.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); W.n.push(n.x, n.y, n.z); W.u.push(j / sides * Math.max(1, Math.round(r0 * 12)), v0 / 1.2); } }); for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < sides; j++) { const q = base + k * (sides + 1) + j, w = q + sides + 1; W.i.push(q, q + 1, w, q + 1, w + 1, w); } };
  const card = (p, d, side, w, h, bend = 0) => { const seg = bend ? 3 : 1, b = F.p.length / 3; let q = p.clone(), dir = d.clone(); for (let k = 0; k <= seg; k++) { for (const s of [-1, 1]) { const x = q.clone().addScaledVector(side, s * w / 2), n = x.clone().sub(center).normalize().multiplyScalar(0.8).add(V(0, 0, 0.45)).normalize(); F.p.push(x.x, x.y, x.z); F.n.push(n.x, n.y, n.z); F.u.push(s < 0 ? 0 : 1, k / seg); } q = q.clone().addScaledVector(dir, h / seg); dir = dir.clone().add(V(0, 0, -bend)).normalize(); } for (let k = 0; k < seg; k++) { const a = b + k * 2; F.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  const spin = (d, ang, tw) => { const [a, b] = frame(d); return d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(a, Math.sin(ang) * Math.cos(tw)).addScaledVector(b, Math.sin(ang) * Math.sin(tw)).normalize(); };
  if (kind === "bjork" || kind === "buske") {
    const maxD = kind === "bjork" ? 4 : 3, size = kind === "bjork" ? 0.95 : 0.5;
    const grow = (p, d, L, r, k) => {   // fraktalen: samma regel på varje nivå, i mindre skala
      const pts = [p.clone()], q = p.clone(), dir = d.clone(), ns = k ? 3 : 7; for (let i = 0; i < ns; i++) { dir.add(V((rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, k >= maxD - 1 && kind === "bjork" ? -0.13 : 0.05)).normalize(); q.addScaledVector(dir, L / ns); pts.push(q.clone()); }
      tube(pts, r, r * (k ? 0.45 : 0.3), k === 0 ? 9 : k < 2 ? 6 : 3);
      if (k >= maxD - 1) { const m = k === maxD ? 3 : 2; for (let i = 0; i < m; i++) { const at = pts[Math.min(pts.length - 1, 1 + i)], dd = spin(dir, 0.35 + rnd() * 0.5, rnd() * 6.283), s = frame(dd)[0]; if (rnd() < 0.5) s.applyAxisAngle(dd, 1.4); card(at, dd, s, size * (0.8 + rnd() * 0.5), size * (0.9 + rnd() * 0.5)); } if (k === maxD) return; }
      const c = k === 0 ? (kind === "bjork" ? 17 : 4) : 3; for (let i = 0; i < c; i++) { const u = k === 0 && kind === "bjork" ? 0.26 + 0.72 * i / (c - 1) : 0.45 + 0.55 * i / (c - 1), f = u * ns, j = Math.min(ns - 1, Math.floor(f)), at = pts[j].clone().lerp(pts[j + 1], f - j); grow(at, spin(dir, k === 0 ? (kind === "bjork" ? 0.95 - 0.5 * u : 0.6) : 0.55 + rnd() * 0.3, i * 2.4 + rnd() * 0.8), L * (k === 0 && kind === "bjork" ? 0.30 * (1.2 - 0.75 * u) : 0.62) * (0.85 + rnd() * 0.3), r * (k === 0 && kind === "bjork" ? 0.32 : 0.55) * (1.1 - 0.3 * u), k + 1); }
    };
    if (kind === "bjork") grow(V(0, 0, -0.1), V((rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1, 1).normalize(), H * 0.95, 0.13, 0); else { center = V(0, 0, 0.5); for (let i = 0; i < 5; i++) grow(V(0, 0, -0.05), spin(up, 0.25 + rnd() * 0.45, i * 1.257 + rnd()), 0.85, 0.025, 1); }
  } else if (kind === "gran") {
    tube([V(0, 0, -0.1), V(0.03, 0, H * 0.5), V(0, 0.02, H)], 0.19, 0.015, 8); const rows = 34;
    for (let k = 0; k < rows; k++) { const u = k / rows, z = 0.7 + (H - 0.9) * u, R0 = 2.5 * Math.pow(1 - u, 0.85) + 0.25, m = Math.round(9 - 4 * u); center = V(0, 0, z - 0.8); for (let j = 0; j < m; j++) { const a = j / m * 6.283 + k * 0.7 + rnd() * 0.4, r = R0 * (0.8 + rnd() * 0.35), d = V(Math.cos(a), Math.sin(a), 0.12 - 0.42 * (1 - u) + rnd() * 0.1).normalize(), s = V(-Math.sin(a), Math.cos(a), (rnd() - 0.5) * 0.6).normalize(); card(V(0, 0, z), d, s, r * 0.78, r, 0.07); if (k % 2 === 0) tube([V(0, 0, z), V(d.x * r * 0.6, d.y * r * 0.6, z + d.z * r * 0.6 - 0.03)], 0.028, 0.008, 3); } }
    center = V(0, 0, H - 1); for (let j = 0; j < 3; j++) card(V(0, 0, H - 0.75), up, V(Math.cos(j * 1.05), Math.sin(j * 1.05), 0), 0.5, 0.95);
  } else if (kind === "tall") {
    const top = V((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, H * 0.93), bow = V((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, H * 0.5); tube([V(0, 0, -0.1), bow.clone().multiplyScalar(0.5), bow, bow.clone().lerp(top, 0.5), top], 0.21, 0.05, 9); center = V(top.x, top.y, H * 0.72);
    const br = (p, d, L, r, k) => { const e = p.clone().addScaledVector(d, L * 0.55), q = e.clone().addScaledVector(d.clone().add(V(0, 0, 0.45)).normalize(), L * 0.45); tube([p, e, q], r, r * 0.4, 4); if (k === 2) { for (let i = 0; i < 4; i++) { const dd = spin(d.clone().add(V(0, 0, 0.6)).normalize(), 0.5 + rnd() * 0.5, i * 1.57 + rnd()); card(i % 2 ? q : e, dd, frame(dd)[0].applyAxisAngle(dd, rnd() * 3), 0.7, 0.95); } return; } for (let i = 0; i < 3; i++) br(i ? q : e, spin(d, 0.4 + rnd() * 0.45, i * 2.1 + rnd()), L * 0.55, r * 0.55, k + 1); };
    for (let i = 0; i < 15; i++) { const u = i / 14, a = i * 2.4 + rnd(), p = bow.clone().lerp(top, 0.12 + 0.88 * u); br(p, V(Math.cos(a), Math.sin(a), 0.15 + 0.7 * u).normalize(), 2.1 * (1.12 - 0.65 * u) * (0.8 + rnd() * 0.4), 0.06 * (1.2 - 0.6 * u), 0); }
  } else {
    center = V(0, 0, -0.6); const m = kind === "ormbunke" ? 11 : 5; for (let i = 0; i < m; i++) { const a = i / m * 6.283 + rnd() * 0.5, f = kind === "ormbunke", d = V(Math.cos(a), Math.sin(a), f ? 1.5 : 7).normalize(), s = V(-Math.sin(a), Math.cos(a), 0); card(V(0, 0, -0.02), d, s, (f ? 0.36 : 0.45) * (0.8 + rnd() * 0.4), H * (f ? 1.25 : 1) * (0.75 + rnd() * 0.4), f ? 0.42 : 0.06); }
  }
  const geo = B => { if (!B.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(B.u, 2)); g.setIndex(B.i); return g; };
  R = { wood: geo(W), leaf: geo(F) }; l3rx.plants.set(key, R); return R;
}
function l3rxBark(kind) {   // näverbark (björk) eller sprucken bark – ritas i koden och lindas runt stammen
  const k = "bark:" + kind; let m = l3rx.leafTex.get(k); if (m) return m; const n = 256, D = new Uint8Array(n * n * 4), birch = kind === "bjork";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = (y * n + x) * 4, f = rmF(u, v, 201, 4, 4); let c; if (birch) { const line = l3texNoise(u, v, 6, 90, 202), dark = rmSS(0.7, 0.82, line * 0.75 + 0.3 * l3texNoise(u, v, 5, 7, 203)); c = rmLerpC([214, 210, 200], [44, 40, 38], dark).map(q => q * (0.85 + 0.25 * f)); } else { const [d1, d2] = rmCell(u, v * 0.999, 9, 204), cr = rmSS(0, 0.16, d2 - d1), b = kind === "tall" ? [158, 98, 62] : [104, 84, 68]; c = rmLerpC(rmC(b, 0.35), b, cr).map(q => q * (0.7 + 0.5 * f)); } D[i] = Math.min(255, c[0]); D[i + 1] = Math.min(255, c[1]); D[i + 2] = Math.min(255, c[2]); D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, envMapIntensity: 0.5 }); m.userData.l3rm = true; l3rx.leafTex.set(k, m); return m;
}
function l3rxLeafMat(kind) {
  const k = "mat:" + kind; let m = l3rx.leafTex.get(k); if (m) return m; const t = l3rxLeafTex(kind);
  m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.6 }); m.userData.l3rm = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uRxJ = l3rx.J; sh.uniforms.uRxT = l3rx.T;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uRxT;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n { float w = instanceMatrix[3].x * 0.7 + instanceMatrix[3].y * 1.3; float a = 0.004 * position.z + 0.012; transformed.xy += a * vec2(sin(uRxT * 1.7 + w + position.z), cos(uRxT * 1.3 + w * 1.7 + position.x * 2.0)); }\n#endif");   // vind i filmen
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + L3RX_DITHER).replace("#include <map_fragment>", "#include <map_fragment>\n if (diffuseColor.a < mix(0.42, rxDither(), 0.55)) discard; diffuseColor.a = 1.0;").replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize(vNormal); geometryNormal = normal;").replace("#include <output_fragment>", "outgoingLight = totalDiffuse + totalSpecular * 0.3;\n#include <output_fragment>");   // bladet lyses lika på båda sidor
  };
  m.customProgramCacheKey = () => "l3rx-leaf-1";
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dm.onBeforeCompile = sh => { sh.uniforms.uRxJ = l3rx.J; sh.uniforms.tLeaf = { value: t }; sh.vertexShader = "varying vec2 vLf;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLf = uv;"); sh.fragmentShader = "varying vec2 vLf; uniform sampler2D tLeaf;\n" + L3RX_DITHER + "\n" + sh.fragmentShader.replace("#include <map_fragment>", "if (texture2D(tLeaf, vLf).a < 0.42) discard;"); };
  dm.customProgramCacheKey = () => "l3rx-leafd-1"; m.userData.depth = dm; l3rx.leafTex.set(k, m); return m;
}
const l3rxInside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
/* Fotavtryck av det som står i vägen (hus, bodar, maskiner): växter sätts inte där och vattnet delar sig runt dem. Lokala koordinater. */
function l3rxFoot(g) {   // rutan runt det som ligger under 1,5 m över objektets botten (en krans bom räknas inte)
  g.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(g); if (b.isEmpty()) return null; const key = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map(v => v.toFixed(2)).join(","), hit = l3rx.foot.get(g); if (hit && hit.key === key) return hit.box;
  const o = [1e9, 1e9, -1e9, -1e9, b.min.z, b.max.z], v = new THREE.Vector3(), top = b.min.z + 1.5; g.traverse(m => { const p = m.isMesh && m.geometry && m.geometry.attributes.position; if (!p) return; for (let q = m; q && q !== g; q = q.parent) if (!q.visible || q.userData.reach || q.userData.bmove || q.userData.noHit) return;   // räckviddsringar och dolda delar står inte i vägen
    const st = Math.max(1, Math.floor(p.count / 20000)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.z > top) continue; o[0] = Math.min(o[0], v.x); o[1] = Math.min(o[1], v.y); o[2] = Math.max(o[2], v.x); o[3] = Math.max(o[3], v.y); } });
  const box = o[0] > o[2] ? null : o; l3rx.foot.set(g, { key, box }); return box;
}
function l3rxObstacles() {
  const out = []; if (!l3.groups.places) return out; const own = new Set(l3rmData().ground.areas.map(a => a.src).filter(Boolean).map(id => l3.placeMeshes.get(id)));
  l3.groups.places.children.forEach(g => { if (!g.visible || own.has(g)) return; const b = l3rxFoot(g); if (b) out.push(b); }); return out;
}
function l3rxAreaLine(a) { return a.kind === "road" ? l3apiWallOutline(a.pts, a.width || 6, false) : a.pts; }
function l3rxPlantList(F, zg, obs) {   // → [kind, variant, x, y, z, skala, vridning] i scenens koordinater
  const L = []; F.items.forEach(it => { if (L3RX_KINDS[it.k].g !== "Växter" || !it.p) return; const r = l3rxRng(l3rxHash(it.id)); L.push([it.k, Math.floor(r() * 3), it.p[0] - l3.O[0], it.p[1] - l3.O[1], it.p[2] - l3.O[2], it.s * (0.9 + r() * 0.2), r() * 6.283]); });
  l3rmData().ground.areas.forEach(a => {
    if (!a.veg || !L3RX_VEG[a.veg]) return; const P = l3rxAreaLine(a).map(p => [p[0] - l3.O[0], p[1] - l3.O[1]]), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z = a.z != null ? a.z - l3.O[2] : zg;
    const rnd = l3rxRng(l3rxHash(a.id)), small = L3RX_KINDS[a.veg] && L3RX_KINDS[a.veg].h < 1; let step = Math.sqrt(100 / (L3RX_VEGN[a.veg] * (a.dens || 1))); step = Math.max(step, Math.sqrt((x1 - x0) * (y1 - y0) / (small ? 6000 : L3RX_MAXPLANT)));
    for (let y = y0 + step / 2; y < y1; y += step) for (let x = x0 + step / 2; x < x1; x += step) { const px = x + (rnd() - 0.5) * step * 0.9, py = y + (rnd() - 0.5) * step * 0.9, q = rnd(), s = 0.7 + rnd() * 0.55, v = Math.floor(rnd() * 3), rt = rnd() * 6.283, m = small ? 0.1 : 0.8; if (!l3rxInside(px, py, P) || obs.some(b => px > b[0] - m && px < b[2] + m && py > b[1] - m && py < b[3] + m && b[4] < z + 6 && b[5] > z)) continue; L.push([a.veg === "skog" ? (q < 0.45 ? "gran" : q < 0.75 ? "bjork" : q < 0.92 ? "tall" : "buske") : a.veg, v, px, py, z, s, rt]); }
  });
  return L;
}
function l3rxPlants(list, bare) {   // InstancedMesh per sort och variant; byggs om bara när något ändrats
  const key = JSON.stringify(list.map(p => p.slice(0, 2).concat(p.slice(2).map(v => Math.round(v * 100))))) + (bare ? "b" : ""); if (l3rx.plantKey === key && l3rx.plantGroup) return l3rx.plantGroup;
  if (l3rx.plantGroup) l3rx.plantGroup.children.forEach(m => m.dispose()); const G = new THREE.Group(), by = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1);
  list.forEach(p => { const k = p[0] + "|" + p[1]; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
  by.forEach((ps, k) => { const [kind, v] = k.split("|"), g = l3rxPlant(kind, +v); [["wood", g.wood], ["leaf", g.leaf]].forEach(([part, geo]) => { if (!geo || (part === "leaf" && bare && (kind === "bjork" || kind === "buske"))) return; const mat = part === "wood" ? l3rxBark(kind) : l3rxLeafMat(kind), m = new THREE.InstancedMesh(geo, mat, ps.length); ps.forEach((p, i) => { q.setFromAxisAngle(up, p[6]); M.compose(new THREE.Vector3(p[2], p[3], p[4]), q, new THREE.Vector3(p[5], p[5], p[5])); m.setMatrixAt(i, M); }); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.raycast = () => {}; m.userData = { noHit: true, l3rmTmp: true, rxPlant: kind }; if (part === "leaf") m.customDepthMaterial = mat.userData.depth; G.add(m); }); });
  l3rx.plantKey = key; l3rx.plantGroup = G; return G;
}

/* ============ 4. Urklippta nät (material med cut): samma mönster i skuggan ============ */
function l3rxCutDepth(mat) {
  if (mat.userData.depth) return mat.userData.depth; const U = mat.userData.rmU, dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, { uRxJ: l3rx.J }); sh.vertexShader = L3RM_VERT + "\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRmW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRmN = normalize(mat3(modelMatrix) * normal);"); sh.fragmentShader = L3RM_FRAG_PARS + "\n" + sh.fragmentShader.replace("#include <map_fragment>", "{ vec3 w = rmW(vRmN); if (rmCut(w) < rxDither()) discard; }"); };
  dm.customProgramCacheKey = () => "l3rx-cut-1"; return mat.userData.depth = dm;
}

/* ============ 5. Vatten: spegling och flödeskarta ============ */
function l3rxFlowMap(a, z, obs) {   // riktning (RG), avstånd till strand (B), fart (A) i ett rutnät över ytan
  const loc = p => [p[0] - l3.O[0], p[1] - l3.O[1]], P = l3rxAreaLine(a).map(loc), C = a.kind === "road" ? a.pts.map(loc) : null, xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs) - 0.5, y0 = Math.min(...ys) - 0.5, sx = Math.max(...xs) + 0.5 - x0, sy = Math.max(...ys) + 0.5 - y0, n = 128, D = new Uint8Array(n * n * 4);
  const seg = (x, y, p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), ex = x - p[0] - t * dx, ey = y - p[1] - t * dy; return [Math.hypot(ex, ey), ex, ey, dx, dy]; };
  let dir = [1, 0]; if (a.fdir != null) dir = [Math.sin(a.fdir * Math.PI / 180), Math.cos(a.fdir * Math.PI / 180)]; else if (!C) { const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length; let xx = 0, yy = 0, xy = 0; P.forEach(p => { xx += (p[0] - mx) ** 2; yy += (p[1] - my) ** 2; xy += (p[0] - mx) * (p[1] - my); }); const t = 0.5 * Math.atan2(2 * xy, xx - yy); dir = [Math.cos(t), Math.sin(t)]; }
  const O = obs.filter(b => b[4] < z + 0.3 && b[5] > z - 0.3).map(b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 * 0.8, b]).filter(o => o[2] < Math.max(sx, sy) * 0.6), rim = C ? (a.width || 6) / 2 : Math.max(1, Math.min(sx, sy) / 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) / n * sx, y = y0 + (j + 0.5) / n * sy; let d = 1e9, nx = 0, ny = 0; for (let k = 0; k < P.length; k++) { const s = seg(x, y, P[k], P[(k + 1) % P.length]); if (s[0] < d) { d = s[0]; nx = s[1] / (d || 1); ny = s[2] / (d || 1); } } if (!l3rxInside(x, y, P)) d = 0;
    let vx = dir[0], vy = dir[1]; if (C) { let b = 1e9; vx = vy = 0; for (let k = 0; k < C.length - 1; k++) { const s = seg(x, y, C[k], C[k + 1]), l = Math.hypot(s[3], s[4]) || 1, w = 1 / (0.05 + s[0] * s[0] * s[0]); vx += s[3] / l * w; vy += s[4] / l * w; b = Math.min(b, s[0]); } const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l; if (a.fdir != null && vx * dir[0] + vy * dir[1] < 0) { vx = -vx; vy = -vy; } }
    const k = Math.max(0, 1 - d / rim), dn = vx * nx + vy * ny; vx -= nx * dn * k; vy -= ny * dn * k; let sp = 0.35 + 0.65 * Math.min(1, d / rim);   // längs stranden, långsammare intill den
    O.forEach(o => { const rx = x - o[0], ry = y - o[1], r = Math.max(o[2], Math.hypot(rx, ry)), q = o[2] * o[2] / (r * r), ux = rx / r, uy = ry / r, un = vx * ux + vy * uy; vx -= q * (2 * un * ux - vx); vy -= q * (2 * un * uy - vy); const b = o[3], ox = Math.max(b[0] - x, 0, x - b[2]), oy = Math.max(b[1] - y, 0, y - b[3]); d = Math.min(d, Math.hypot(ox, oy)); });   // delar sig runt pelare och fundament
    const l = Math.max(1, Math.hypot(vx, vy) / 1.4), e = (j * n + i) * 4; D[e] = 127.5 + 127.5 * vx * sp / l / 1.4; D[e + 1] = 127.5 + 127.5 * vy * sp / l / 1.4; D[e + 2] = 255 * Math.min(1, d / 2.5); D[e + 3] = 255 * sp;
  }
  const t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, box: new THREE.Vector4(x0, y0, sx, sy), data: D, n, obstacles: O.length };
}
function l3rxFoam() {
  if (l3rx.foam) return l3rx.foam; const n = 256, D = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, m = q => ((q % 1) + 1) % 1, wu = m(u + (rmF(u, v, 305, 6, 4) - 0.5) * 0.14), wv = m(v + (rmF(u, v, 306, 6, 4) - 0.5) * 0.14), [d1, d2] = rmCell(wu, wv, 14, 301), [e1, e2] = rmCell(wu, wv, 34, 302), f = rmF(u, v, 303, 4, 5), i = (y * n + x) * 4; D[i] = 255 * Math.min(1, (1 - rmSS(0, 0.4, d2 - d1)) * 0.35 + (1 - rmSS(0, 0.45, e2 - e1)) * 0.35 + rmF(u, v, 307, 24, 3) * 0.3); D[i + 1] = 255 * f; D[i + 2] = 255 * rmF(u, v, 304, 8, 4); D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return l3rx.foam = t;
}
const L3RX_REFL = "uniform sampler2D tRxR; uniform float uRxOn; uniform vec2 uRxS; vec3 rxMirror(vec2 off) { vec2 s = gl_FragCoord.xy / uRxS; s.x = 1.0 - s.x; return min(texture2D(tRxR, clamp(s + off, 0.002, 0.998)).rgb, vec3(12.0)); }";
function l3rxWaterMat(a, z, obs) {
  const flow = a.flow != null ? a.flow : a.kind === "road" ? 1 : 0.15, L = l3rxAreaLine(a).map(p => [p[0] - l3.O[0], p[1] - l3.O[1]]), hits = b => L.some(p => p[0] > b[0]) && L.some(p => p[0] < b[2]) && L.some(p => p[1] > b[1]) && L.some(p => p[1] < b[3]), near = obs.filter(b => b[4] < z + 0.3 && b[5] > z - 0.3 && hits(b)), key = JSON.stringify([a.pts, a.kind, a.width, a.fdir, z.toFixed(2), near.map(b => b.map(v => Math.round(v * 5)))]); let w = l3rx.water.get(a.id);
  if (!w) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.88, side: THREE.DoubleSide, envMapIntensity: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); m.userData.l3rm = true;   // vattnet ligger bara några mm över marken: förskjutningen hindrar att marken lyser igenom
    const U = { tRxR: { value: null }, uRxOn: { value: 0 }, uRxS: { value: new THREE.Vector2(1, 1) }, tFl: { value: null }, uFb: { value: new THREE.Vector4() }, tFo: { value: l3rxFoam() }, tNo: { value: l3rmTextures(l3rmDef("vatten")).nrm }, uFs: { value: 1 }, uRxT: l3rx.T, uTint: { value: new THREE.Color(1, 1, 1) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vWp; uniform sampler2D tFl, tFo, tNo; uniform vec4 uFb; uniform float uFs, uRxT; uniform vec3 uTint; vec3 rxN; float rxFoamV, rxShore; ${L3RX_REFL}
        vec2 rxNrm(vec2 p) { return texture2D(tNo, p * 0.31).xy * 2.0 - 1.0 + 0.7 * (texture2D(tNo, p.yx * 0.83 + 0.37).yx * 2.0 - 1.0); }
        float rxFo(vec2 p) { vec3 f = texture2D(tFo, p * 0.38).rgb; return f.r * (0.35 + f.g) * smoothstep(0.42, 0.66, texture2D(tFo, p * 0.09 + 0.2).b); }`)
        .replace("#include <map_fragment>", `vec4 fl = texture2D(tFl, (vWp.xy - uFb.xy) / uFb.zw); vec2 fv = (fl.rg * 2.0 - 1.0) * 1.4 * uFs; rxShore = fl.b;
          float p0 = fract(uRxT * 0.5), p1 = fract(uRxT * 0.5 + 0.5), pw = abs(1.0 - 2.0 * p0); vec2 q0 = vWp.xy - fv * (p0 - 0.5) * 2.0, q1 = vWp.xy - fv * (p1 - 0.5) * 2.0 + 4.7, dr = vec2(uRxT * 0.05, uRxT * 0.03);   // två faser som tonar in i varandra: mönstret följer strömmen utan att dras ut
          vec2 nn = mix(rxNrm(q0 + dr), rxNrm(q1 + dr), pw); float amp = 0.035 + 0.10 * clamp(length(fv), 0.0, 2.0); rxN = normalize(vec3(nn * amp, 1.0));
          float sp = clamp(length(fv), 0.0, 1.8), fo = mix(rxFo(q0), rxFo(q1), pw); rxFoamV = clamp(fo * (sp * 0.35 + sp * 2.4 * (1.0 - smoothstep(0.0, 0.42, rxShore))), 0.0, 1.0) * smoothstep(0.05, 0.3, sp);
          diffuseColor.rgb = mix(vec3(0.075, 0.12, 0.095), vec3(0.012, 0.042, 0.052), smoothstep(0.0, 1.0, rxShore)) * uTint; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.80, 0.82), rxFoamV); diffuseColor.a = max(mix(0.62, 0.99, smoothstep(0.0, 0.45, rxShore)), rxFoamV);`)
        .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(rxN, 0.0)).xyz);")
        .replace("#include <output_fragment>", "if (uRxOn > 0.5) { float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), F = (0.04 + 0.96 * pow(1.0 - nv, 4.0)) * (1.0 - 0.85 * rxFoamV); outgoingLight = totalDiffuse * (1.0 - F) + rxMirror(rxN.xy * vec2(-0.55, 0.9)) * F + reflectedLight.directSpecular; diffuseColor.a = max(diffuseColor.a, F); }\n#include <output_fragment>");
    };
    m.customProgramCacheKey = () => "l3rx-water-1"; m.userData.rxU = U; w = { m, U, key: "" }; l3rx.water.set(a.id, w);
  }
  if (w.key !== key) { if (w.map) w.map.t.dispose(); w.map = l3rxFlowMap(a, z, near); w.key = key; w.U.tFl.value = w.map.t; w.U.uFb.value.copy(w.map.box); }
  w.U.uFs.value = flow; w.U.uTint.value.set(/^#[0-9a-f]{6}$/i.test(a.tint || "") ? a.tint : "#ffffff"); return w;
}
/* Pölar på blöt mark: ingår alltid i markens material och styrs av uPud. (Three.js återanvänder en färdig shader utan att läsa in nya värden, så värdena måste höra till materialet från början.) */
const L3RX_PUD_PARS = "uniform sampler2D tFo; uniform float uPud; float rxPud = 0.0;\n" + L3RX_REFL;
const L3RX_PUD_MASK = "if (uPud > 0.0) { vec2 p = vRmW.xy; float n = texture2D(tFo, p * 0.031).g * 0.6 + texture2D(tFo, p * 0.093 + 0.4).b * 0.4; rxPud = smoothstep(0.60 - 0.16 * uPud, 0.64 - 0.13 * uPud, n) * step(0.8, vRmN.z) * uPud; diffuseColor.rgb *= 1.0 - 0.72 * rxPud; }";
const L3RX_PUD_OUT = "if (rxPud > 0.0) { float nv = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), F = 0.04 + 0.96 * pow(1.0 - nv, 4.0); vec3 mir = uRxOn > 0.5 ? rxMirror(vec2(0.0)) : totalSpecular; outgoingLight = mix(outgoingLight, totalDiffuse * (1.0 - F) + mir * F, rxPud); }";
function l3rxBlack() { if (!l3rx.black) { l3rx.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); l3rx.black.needsUpdate = true; } return l3rx.black; }
const l3rxPudU = () => ({ tFo: { value: l3rxFoam() }, uPud: { value: 0 }, tRxR: { value: l3rxBlack() }, uRxOn: { value: 0 }, uRxS: { value: new THREE.Vector2(1, 1) } });
/* Spegelbild i ett vågrätt plan: kameran speglas och allt under planet klipps bort. Bilden blir spegelvänd i sidled, vilket rxMirror vänder tillbaka. */
function l3rxMirror(r, scene, cam, z, rt, sky) {
  const vc = l3rx.vcam || (l3rx.vcam = new THREE.Camera()), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld); cam.matrixWorld.extractBasis(X, Y, Z);
  X.set(-X.x, -X.y, X.z); Y.z *= -1; Z.z *= -1; p.z = 2 * z - p.z; vc.matrixAutoUpdate = false; vc.matrix.makeBasis(X, Y, Z).setPosition(p); vc.isPerspectiveCamera = !!cam.isPerspectiveCamera; vc.isOrthographicCamera = !!cam.isOrthographicCamera; vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(true);
  const P = vc.projectionMatrix.copy(cam.projectionMatrix), e = P.elements; e[8] *= -1; e[12] *= -1;
  const pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(z + 0.015)).applyMatrix4(vc.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), inv = P.clone().invert(), cc = c.clone().applyMatrix4(inv.clone().transpose());
  const q = new THREE.Vector4(Math.sign(cc.x), Math.sign(cc.y), 1, 1).applyMatrix4(inv), k = 2 / c.dot(q); if (Number.isFinite(k)) { e[2] = c.x * k - e[3]; e[6] = c.y * k - e[7]; e[10] = c.z * k - e[11]; e[14] = c.w * k - e[15]; }   // snett främre klipplan (Lengyel)
  vc.projectionMatrixInverse.copy(P).invert(); const sp = sky && sky.position.clone(); if (sky) { sky.position.copy(p); sky.updateMatrixWorld(); }
  r.setRenderTarget(rt); r.clear(); r.render(scene, vc); if (sky) { sky.position.copy(sp); sky.updateMatrixWorld(); }
}

/* ============ 6. Partiklar ============ */
const L3RX_PART = {   // antal, livslängd s, startradie, fart utåt, fart upp, gravitation, storlek start→slut, täthet, färg, egen lyskraft
  damm: { n: 130, life: 6, r: 1.6, sp: 0.55, up: 0.38, g: 0, s0: 0.7, s1: 3.6, a: 0.34, c: [0.52, 0.43, 0.32], e: 0, w: 0.6 }, dimma: { n: 150, life: 3.2, r: 0.9, sp: 1.1, up: 1.7, g: 0.9, s0: 0.35, s1: 2.6, a: 0.15, c: [0.82, 0.87, 0.92], e: 0, w: 0.35 },
  anga: { n: 90, life: 5, r: 0.25, sp: 0.18, up: 1.25, g: 0, s0: 0.35, s1: 2.5, a: 0.18, c: [0.88, 0.89, 0.9], e: 0, w: 0.5 }, rok: { n: 110, life: 7, r: 0.3, sp: 0.2, up: 1.4, g: 0, s0: 0.45, s1: 3.4, a: 0.30, c: [0.09, 0.085, 0.08], e: 0, w: 0.7 },
  gnistor: { n: 260, life: 0.9, r: 0.03, sp: 2.2, up: 2.0, g: 9.8, s0: 0.035, s1: 0.015, a: 1, c: [1, 0.55, 0.16], e: 11, w: 0 }
};
function l3rxParticles(kind, seed) {
  const K = L3RX_PART[kind], g = new THREE.InstancedBufferGeometry(), rnd = l3rxRng(seed), S = new Float32Array(K.n * 4); for (let i = 0; i < S.length; i++) S[i] = rnd();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = K.n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: K.e ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 }, tFo: { value: l3rxFoam() }, uC: { value: new THREE.Vector3(...K.c) }, uL: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: `attribute vec4 aS; uniform float uT, uS; varying vec2 vQ; varying float vA; varying vec2 vR;
      void main() { float t = uT / ${K.life.toFixed(2)} + aS.x, age = fract(t), cy = floor(t), s = age * ${K.life.toFixed(2)}, h = fract(sin(cy * 12.9898 + aS.y * 78.233) * 43758.5453), a = 6.2831853 * fract(aS.y + h);
        vec3 o = vec3(cos(a), sin(a), 0.0); vec3 p = o * ${K.r.toFixed(3)} * sqrt(aS.z) + o * ${K.sp.toFixed(3)} * (0.3 + aS.w) * s + vec3(0.0, 0.0, ${K.up.toFixed(3)} * (0.45 + 1.1 * fract(aS.z + h))) * s - vec3(0.0, 0.0, ${(K.g / 2).toFixed(3)}) * s * s + vec3(0.8, 0.45, 0.0) * ${K.w.toFixed(3)} * s * age;
        ${K.g ? "p.z = p.z < 0.0 ? 0.12 * abs(sin(p.z * 3.0)) * (1.0 - age) : p.z;" : "p.z += 0.2;"}
        vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec4 mv = viewMatrix * vec4(c.xyz + p * uS, 1.0); float sz = mix(${K.s0.toFixed(3)}, ${K.s1.toFixed(3)}, sqrt(age)) * uS * (0.7 + 0.6 * aS.w); float ro = a + age * (aS.z - 0.5); vec2 q = mat2(cos(ro), sin(ro), -sin(ro), cos(ro)) * position.xy; mv.xy += q * sz * 0.5;
        vQ = position.xy; vR = aS.yz; vA = smoothstep(0.0, 0.08, age) * pow(1.0 - age, ${K.e ? "0.5" : "1.3"}); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D tFo; uniform vec3 uC, uL; varying vec2 vQ; varying float vA; varying vec2 vR;
      void main() { float d = dot(vQ, vQ); if (d > 1.0) discard; float k = pow(1.0 - d, 1.4); ${K.e ? `gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.55), uC, d) * ${K.e.toFixed(1)}, k * vA);` : `float n = texture2D(tFo, vQ * 0.16 + vR).g * 0.7 + texture2D(tFo, vQ * 0.4 + vR.yx).b * 0.3; gl_FragColor = vec4(uC * uL * (0.75 + 0.5 * n), clamp(k * vA * ${K.a.toFixed(3)} * smoothstep(0.25, 0.7, n) * 1.7, 0.0, 1.0));`} }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 50; q.raycast = () => {}; q.userData = { noHit: true, l3rmTmp: true, rxPart: kind }; return q;
}

/* ============ 7. Belysning ============ */
function l3rxLampMesh(k) {
  l3rx.lampGeo = l3rx.lampGeo || {}; if (l3rx.lampGeo[k]) return l3rx.lampGeo[k]; const pole = [], glow = [], box = (l, x, y, z, a, b, c, rx = 0) => { const g = new THREE.BoxGeometry(a, b, c); if (rx) g.rotateX(rx); g.translate(x, y, z); l.push(g); }, cyl = (x, y, z, r0, r1, h) => { const g = new THREE.CylinderGeometry(r1, r0, h, 12); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); pole.push(g); };
  if (k === "mast") { box(pole, 0, 0, 0.35, 1.5, 1, 0.7); cyl(0, 0, 0.7, 0.1, 0.05, 8); box(pole, 0, 0, 8.6, 2, 0.08, 0.08); [-0.8, -0.27, 0.27, 0.8].forEach(x => { box(pole, x, -0.1, 8.75, 0.42, 0.14, 0.34, -0.7); box(glow, x, -0.16, 8.69, 0.36, 0.06, 0.28, -0.7); }); }
  else if (k === "stralkastare") { cyl(0.45, 0.3, 0, 0.02, 0.02, 1.4); cyl(-0.45, 0.3, 0, 0.02, 0.02, 1.4); cyl(0, -0.4, 0, 0.02, 0.02, 1.4); cyl(0, 0, 1.3, 0.03, 0.03, 0.7); box(pole, 0, 0, 1.35, 0.95, 0.75, 0.04); box(pole, 0, 0, 2.1, 0.6, 0.14, 0.38, -0.25); box(glow, 0, -0.08, 2.08, 0.52, 0.04, 0.3, -0.25); }
  else { cyl(0, 0, 0, 0.07, 0.045, 2.8); cyl(0, 0, 2.8, 0.05, 0.17, 0.06); cyl(0, 0, 3.24, 0.2, 0.03, 0.12); const g = new THREE.CylinderGeometry(0.15, 0.12, 0.36, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, 3.05); glow.push(g); }
  const join = L => { const p = [], n = [], ix = []; L.forEach(g => { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); ix.push(...Array.from(g.index.array, i => i + o)); g.dispose(); }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
  return l3rx.lampGeo[k] = { pole: join(pole), glow: join(glow) };
}
const L3RX_LAMP = { mast: { z: 8.6, y: -0.3, i: 5.5, d: 60, c: [1, 0.9, 0.74], ang: 1.05, dir: [0, -0.75, -1], glow: 16 }, stralkastare: { z: 2.08, y: -0.2, i: 4, d: 38, c: [1, 0.92, 0.8], ang: 0.75, dir: [0, -1, -0.24], glow: 14 }, lykta: { z: 3.05, y: 0, i: 1.7, d: 16, c: [1, 0.68, 0.34], glow: 11 } };

/* ============ 8. Ljusstrålar: läggs på när delbilden läggs till summan ============ */
const L3RX_VOL = `uniform sampler2D t, tAcc, tD, tSm; uniform float w, uDen, uZ, uJit, uMax, uOrt; uniform mat4 iP, cW, sM; uniform vec3 uSd, uSc, uAm; uniform int uLn; uniform vec4 uLp[${L3RX_MAXLAMP}], uLd[${L3RX_MAXLAMP}]; uniform vec3 uLc[${L3RX_MAXLAMP}]; varying vec2 vUv;
  float unp(vec4 v) { return dot(v, (255.0 / 256.0) / vec4(16777216.0, 65536.0, 256.0, 1.0)); }
  float lit(vec3 p) { vec4 q = sM * vec4(p, 1.0); if (q.x < 0.002 || q.x > 0.998 || q.y < 0.002 || q.y > 0.998 || q.z > 1.0) return 1.0; return step(q.z - 0.0008, unp(texture2D(tSm, q.xy))); }
  void main() {
    vec4 c = texture2D(t, vUv); float z = texture2D(tD, vUv).r; vec4 v = iP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v /= v.w; vec4 a = iP * vec4(vUv * 2.0 - 1.0, -1.0, 1.0); a /= a.w;
    vec3 ro = (cW * vec4(uOrt > 0.5 ? a.xyz : vec3(0.0), 1.0)).xyz, e = (cW * vec4(v.xyz, 1.0)).xyz, rd = e - ro; float L = length(rd); rd /= max(L, 1e-4); L = min(L, uMax);
    const int N = 24; float dt = L / float(N), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJit), T = 1.0; vec3 S = vec3(0.0);
    float cs = dot(rd, uSd), ph = 0.10 + 0.51 / pow(1.49 - 1.4 * cs, 1.5) * 0.35;                 // framåtspridning: starkast mot solen
    for (int i = 0; i < N; i++) { vec3 p = ro + rd * (float(i) + jit) * dt; float d = uDen * exp(-max(p.z - uZ, 0.0) / 14.0); if (d < 1e-6) continue; vec3 l = uAm + uSc * ph * lit(p);
      for (int k = 0; k < ${L3RX_MAXLAMP}; k++) { if (k >= uLn) break; vec3 q = p - uLp[k].xyz; float r = length(q), f = max(0.0, 1.0 - r / uLp[k].w), co = uLd[k].w < -0.5 ? 1.0 : smoothstep(uLd[k].w, uLd[k].w + 0.25, dot(q / max(r, 0.01), uLd[k].xyz)); l += uLc[k] * co * f * f / (0.6 + 0.06 * r * r); }
      float x = exp(-d * dt); S += T * (1.0 - x) * l; T *= x; }
    gl_FragColor = vec4(texture2D(tAcc, vUv).rgb + (c.rgb * T + S) * w, 1.0); }`;

/* ============ Kopplingen till motorn ============ */
/* Växter och lampor utanför modellen ska rymmas i djup- och skuggområdet. */
function l3rxExpand(bb) {
  const F = l3rxCfg(), add = (x, y, z, r, h) => { bb.expandByPoint(new THREE.Vector3(x - r, y - r, z)); bb.expandByPoint(new THREE.Vector3(x + r, y + r, z + h)); };
  F.items.forEach(it => { const K = L3RX_KINDS[it.k]; if (K && it.p) add(it.p[0] - l3.O[0], it.p[1] - l3.O[1], it.p[2] - l3.O[2], 3, (K.h || 5) * it.s); });
  l3rmData().ground.areas.forEach(a => { const w = a.mat === "vatten"; if (!a.veg && !w) return; const z = a.z != null ? a.z - l3.O[2] : bb.isEmpty() ? 0 : bb.min.z, h = a.veg ? (L3RX_KINDS[a.veg] || { h: 14 }).h : 0.1; a.pts.forEach(p => add(p[0] - l3.O[0], p[1] - l3.O[1], z, a.kind === "road" ? (a.width || 6) / 2 : 0.5, h)); });
}
/* Körs en gång per bild, när material, mark, himmel och sol är på plats. Returnerar { frame(i, cam) , quad(rtS) , end() }. */
function l3rxBegin(S, C) {
  const F = l3rxCfg(C.opt.fx || {}), { r, scene, E, sun, skyMesh, live } = C, time = C.time || 0, X = { on: false, planes: [], parts: [], lamps: [], stats: { displaced: 0, tris: 0, plants: 0, water: 0, puddles: 0, particles: 0, lamps: 0, volume: 0 } }; l3rx.T.value = time;
  l3rx.stats = X.stats; const mats = C.opt.materials !== false, zg = l3rmGroundZ(), obs = l3rxObstacles(), add = o => { scene.add(o); S.restore.push(() => scene.remove(o)); };
  // djup i berget, och skuggor med hål för näten
  if (mats) scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.material || Array.isArray(o.material) || !o.material.userData.rmDef) return; const m = o.material, def = m.userData.rmDef;
    if (def.cut) { const was = o.customDepthMaterial, cs = o.castShadow; o.customDepthMaterial = l3rxCutDepth(m); o.castShadow = true; S.restore.push(() => { o.customDepthMaterial = was; o.castShadow = cs; }); }
    const amp = (L3RX_DISP[def.id] || 0) * F.disp; if (!amp || o.userData.l3rmBase) return; const up = !!o.userData.l3rmArea; if (up) o.userData.rxKey = JSON.stringify([o.userData.l3rmArea.pts, o.userData.l3rmArea.width || 0]);
    const g = l3rxDisplaced(o, def, m.userData.rmO || {}, amp, up); if (!g) return; const g0 = o.geometry; o.geometry = g; if (up) { const cs = o.castShadow; o.castShadow = true; S.restore.push(() => { o.castShadow = cs; }); } S.restore.push(() => { o.geometry = g0; }); X.stats.displaced++; X.stats.tris += g.index.count / 3;
  });
  // vatten och pölar
  const reflect = F.refl !== false && !C.pano, planes = new Map(), plane = (z, U, m) => { const k = Math.round(z * 50); if (!planes.has(k)) planes.set(k, { z, U: [], hide: [] }); const p = planes.get(k); p.U.push(U); if (m) p.hide.push(m); };
  const wet = F.puddles !== false && E.wet > 0.05 ? E.wet : 0;
  if (mats) scene.traverse(o => {
    if (!o.isMesh || !(o.userData.l3rmArea || o.userData.l3rmBase)) return; const a = o.userData.l3rmArea, def = o.material.userData.rmDef;
    if (a && a.mat === "vatten") { const z = o.geometry.attributes.position.getZ(0), w = l3rxWaterMat(a, z, obs); o.material = w.m; if (reflect) plane(z, w.U, o); else w.U.uRxOn.value = 0; X.stats.water++; }
    else if (wet && def && !L3RX_DISP[def.id] && def.op >= 1) { const z = o.userData.l3rmBase ? o.position.z : o.geometry.attributes.position.getZ(0), U = o.material.userData.rmU; if (!U.uPud) return; if (!U.uPud.value) S.restore.push(() => { U.uPud.value = 0; }); U.uPud.value = wet; if (reflect) plane(z, U, o); X.stats.puddles++; }
  });
  // samma spegelbild räcker för ytor som ligger nära varandra i höjd; högst två plan
  const pl = [...planes.values()].sort((a, b) => b.hide.length - a.hide.length); pl.forEach(p => { const near = X.planes.find(q => Math.abs(q.z - p.z) < 0.08); if (near) { near.U.push(...p.U); near.hide.push(...p.hide); } else if (X.planes.length < 2) X.planes.push(p); });
  const RW = Math.max(2, live ? C.TW >> 1 : C.TW), RH = Math.max(2, live ? C.TH >> 1 : C.TH);
  X.planes.forEach((p, i) => { let rt = l3rx.refl[i]; if (!rt || rt.width !== RW || rt.height !== RH) { if (rt) rt.dispose(); rt = l3rx.refl[i] = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, depthTexture: new THREE.DepthTexture(RW, RH, THREE.UnsignedIntType) }); } p.rt = rt; });
  // växter
  if (mats) { const L = l3rxPlantList(F, zg, obs); X.stats.plants = L.length; if (L.length) add(l3rxPlants(L, E.snow > 0.4)); }
  // solens och himlens ljus, för partiklar och dis
  const sc = new THREE.Vector3(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity), dayl = 1 - (E.night || 0) * 0.94, am = new THREE.Vector3(0.42, 0.5, 0.62).multiplyScalar(dayl);
  const pos = it => { if (it.obj) { const g = l3.placeMeshes.get(it.obj); if (!g || !g.visible) return null; const b = new THREE.Box3().setFromObject(g); return b.isEmpty() ? null : new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, L3RX_KINDS[it.k].g === "Belysning" || it.k === "damm" || it.k === "dimma" ? b.min.z : b.max.z); } return new THREE.Vector3(it.p[0] - l3.O[0], it.p[1] - l3.O[1], it.p[2] - l3.O[2]); };
  F.items.forEach(it => { if (!L3RX_PART[it.k]) return; const p = pos(it); if (!p) return; const q = l3rxParticles(it.k, l3rxHash(it.id)); q.position.copy(p); q.material.uniforms.uS.value = it.s; q.material.uniforms.uL.value.copy(sc).multiplyScalar(0.55).add(am); X.parts.push(q); add(q); S.restore.push(() => { q.geometry.dispose(); q.material.dispose(); }); });
  X.stats.particles = X.parts.length;
  // lampor: lyser när solen står lågt, det är natt eller alltid
  const lit = F.lamps === "on" || (F.lamps !== "off" && ((E.night || 0) > 0.2 || (E.el != null && E.el < 9))), lampPole = l3rx.poleMat || (l3rx.poleMat = (() => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.22, 0.23, 0.24), roughness: 0.5, metalness: 0.4 }); m.userData.l3rm = true; return m; })());
  F.items.forEach(it => {
    const K = L3RX_LAMP[it.k]; if (!K) return; const p = pos(it); if (!p) return; const g = l3rxLampMesh(it.k), G = new THREE.Group(), rot = (Number(it.r) || 0) * Math.PI / 180; G.position.copy(p); G.rotation.z = -rot; G.scale.setScalar(it.s);
    const gm = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.8, 0.8, 0.78), roughness: 0.4 }); gm.userData.l3rm = true; if (lit) { gm.emissive.setRGB(...K.c); gm.emissiveIntensity = K.glow; } const a = new THREE.Mesh(g.pole, lampPole), b = new THREE.Mesh(g.glow, gm); a.castShadow = a.receiveShadow = true; [a, b].forEach(m => { m.raycast = () => {}; m.userData = { noHit: true, l3rmTmp: true }; G.add(m); }); add(G); S.restore.push(() => gm.dispose()); X.stats.lamps++;
    if (!lit || X.lamps.length >= L3RX_MAXLAMP) return; const at = new THREE.Vector3(0, K.y, K.z).multiplyScalar(it.s).applyAxisAngle(new THREE.Vector3(0, 0, 1), -rot).add(p), col = new THREE.Color(...K.c), dist = K.d * Math.sqrt(it.s); let l, dir = null;
    if (K.dir) { dir = new THREE.Vector3(...K.dir).normalize().applyAxisAngle(new THREE.Vector3(0, 0, 1), -rot); l = new THREE.SpotLight(col, K.i, dist, K.ang, 0.6, 2); l.target.position.copy(at).addScaledVector(dir, 5); add(l.target); l.target.updateMatrixWorld(); if (X.lamps.filter(q => q.l.castShadow).length < 2) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.camera.near = 0.4; } } else l = new THREE.PointLight(col, K.i, dist, 2);
    l.position.copy(at); add(l); S.restore.push(() => { if (l.shadow && l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }); X.lamps.push({ l, at, dir, cos: dir ? Math.cos(K.ang) : -1, dist, c: new THREE.Vector3(...K.c).multiplyScalar(K.i * 2.2) });
  });
  // ljusstrålar
  const vol = !C.pano && F.vol > 0; X.stats.volume = vol ? F.vol : 0; let vq = null;
  if (vol) { const pad = (f, z) => Array.from({ length: L3RX_MAXLAMP }, (_, i) => (X.lamps[i] ? f(X.lamps[i]) : z())); vq = l3rnQuad(L3RX_VOL, { t: { value: null }, tAcc: { value: null }, tD: { value: null }, tSm: { value: null }, w: { value: C.w }, uDen: { value: 0.002 * F.vol + 0.014 * F.vol * F.vol }, uZ: { value: zg }, uJit: { value: 0 }, uMax: { value: Math.max(45, C.R * 1.7) }, uOrt: { value: 0 }, iP: { value: new THREE.Matrix4() }, cW: { value: new THREE.Matrix4() }, sM: { value: new THREE.Matrix4() }, uSd: { value: C.sunV.clone() }, uSc: { value: sc.clone().multiplyScalar(1.25) }, uAm: { value: am.clone().multiplyScalar(0.22) }, uLn: { value: X.lamps.length }, uLp: { value: pad(q => new THREE.Vector4(q.at.x, q.at.y, q.at.z, q.dist), () => new THREE.Vector4()) }, uLd: { value: pad(q => new THREE.Vector4(q.dir ? q.dir.x : 0, q.dir ? q.dir.y : 0, q.dir ? q.dir.z : -1, q.cos), () => new THREE.Vector4()) }, uLc: { value: pad(q => q.c, () => new THREE.Vector3()) } }); }
  l3rxBlack();
  const bind = (p, tex, on) => p.U.forEach(U => { U.tRxR.value = tex; U.uRxOn.value = on; U.uRxS.value.set(C.TW, C.TH); }); pl.forEach(p => bind(p, l3rx.black, 0)); const auto0 = r.shadowMap.autoUpdate;
  /* Före delbild i: slumpmönster, rörelseoskärpa på partiklarna och spegelbilderna. */
  X.frame = (i, cam) => {
    l3rx.J.value = (i * 0.61803399) % 1; X.parts.forEach(q => { q.material.uniforms.uT.value = 40 + time + ((i * 0.7548777) % 1) / 48; });
    if (!X.planes.length) return; const hid = []; X.planes.forEach(p => p.hide.forEach(m => { if (m.visible && m.userData.l3rmArea) { hid.push(m); m.visible = false; } }));
    X.planes.forEach((p, k) => { bind(p, l3rx.black, 0); l3rxMirror(r, scene, cam, p.z, p.rt, skyMesh); r.shadowMap.autoUpdate = false; });   // skuggkartan räcker för alla vyer i samma delbild
    hid.forEach(m => { m.visible = true; }); X.planes.forEach(p => bind(p, p.rt.texture, 1));
  };
  X.after = () => { r.shadowMap.autoUpdate = auto0; };
  X.quad = (addQ, rtS, cam, i) => { if (!vq || !rtS.depthTexture || !sun.shadow.map) return addQ; const u = vq.mat.uniforms; u.t.value = rtS.texture; u.tAcc.value = addQ.mat.uniforms.tAcc.value; u.tD.value = rtS.depthTexture; u.tSm.value = sun.shadow.map.texture; u.sM.value.copy(sun.shadow.matrix); u.iP.value.copy(cam.projectionMatrixInverse); u.cW.value.copy(cam.matrixWorld); u.uOrt.value = cam.isOrthographicCamera ? 1 : 0; u.uJit.value = (i * 0.61803399) % 1; return vq; };
  X.end = () => { r.shadowMap.autoUpdate = auto0; if (vq) { vq.mesh.geometry.dispose(); vq.mat.dispose(); } pl.forEach(p => bind(p, l3rx.black, 0)); if (!live && !(typeof l3rv !== "undefined" && l3rv.on)) l3rx.refl.splice(0).forEach(t => t.dispose()); };
  return X;
}
function l3rxFree() { l3rx.refl.splice(0).forEach(t => t.dispose()); l3rx.disp.forEach(g => g.dispose()); l3rx.disp.clear(); }

/* ============ Placera med klick i 3D ============ */
function l3rxPickStart(k) {
  if (l3rx.pick && l3rx.pick.k === k) { l3rxPickEnd(); return; } l3rxPickEnd(); const host = l3.renderer.domElement;
  l3rx.pick = { k }; host.style.cursor = "crosshair";
  l3Status(`${L3RX_KINDS[k].name}: klicka i 3D där den ska stå. Klicka igen för fler, Esc avslutar.`); l3rxUiMark();
}
function l3rxPickEnd() { const p = l3rx.pick; if (!p) return; l3.renderer.domElement.style.cursor = ""; l3rx.pick = null; l3rxUiMark(); }
function l3rxKey(e) { /* anropas av 3D-vyns tangenthanterare (l3Key) */ if (!l3rx.pick || e.key !== "Escape") return false; e.preventDefault(); l3rxPickEnd(); l3Status("Klart."); return true; }
function l3rxPickTap(e) {
  const hit = l3Ray(e, l3Surfaces())[0]; let pt = hit && hit.point; if (!pt) { const c = l3.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - c.left) / c.width * 2 - 1, -(e.clientY - c.top) / c.height * 2 + 1), l3.camera); pt = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -l3rmGroundZ()), new THREE.Vector3()); }
  if (!pt) { l3Status("Klicka på marken eller på ett objekt (Esc avslutar).", true); return true; }
  const k = l3rx.pick.k; l3rxAdd(k, [pt.x + l3.O[0], pt.y + l3.O[1], pt.z + l3.O[2]], { s: l3rx.size || 1 }); l3Status(`${L3RX_KINDS[k].name} placerad. Klicka för fler, Esc avslutar.`); return true;
}
function l3rxUiMark() { document.querySelectorAll("#v3Render [data-rx]").forEach(b => b.classList.toggle("on", !!l3rx.pick && l3rx.pick.k === b.dataset.rx)); }

/* ============ Fliken Effekter i Rendera ============ */
function l3rxTab(body, el) {
  const F = l3rxCfg(), D = l3rmData(), esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), groups = [...new Set(Object.values(L3RX_KINDS).map(k => k.g))], obj = id => { const p = placements.find(q => q.id === id); return p ? p.name : "borttaget objekt"; };
  body.innerHTML = `<div class="rn-g"><label title="Ljuset syns i diset: strålar bakom stommar, under tak och runt lampor">Ljusstrålar i diset <input id="xVol" type="range" min="0" max="1" step="0.05" value="${F.vol}" /></label><label title="Sprickorna i materialen Berg, Klippa, Krossmaterial, Natursten och Bark blir riktig geometri">Djup i berg <input id="xDisp" type="range" min="0" max="2" step="0.1" value="${F.disp}" /></label></div>
    <div class="rn-fchips" style="margin-top:8px"><label class="rn-fchip"><input id="xRefl" type="checkbox" ${F.refl !== false ? "checked" : ""} />Vatten speglar</label><label class="rn-fchip"><input id="xPud" type="checkbox" ${F.puddles !== false ? "checked" : ""} />Pölar på blöt mark</label></div>
    <div class="rn-row" style="margin-top:8px"><label>Lampor<select id="xLamp"><option value="auto">Tänds när solen står lågt</option><option value="on">Alltid tända</option><option value="off">Släckta</option></select></label></div>
    ${groups.map(g => `<div class="rn-sub">${g}</div><div class="rn-chips">${Object.entries(L3RX_KINDS).filter(([, k]) => k.g === g).map(([id, k]) => `<button type="button" class="rn-chip${l3rx.pick && l3rx.pick.k === id ? " on" : ""}" data-rx="${id}">${k.name}</button>`).join("")}</div>`).join("")}
    <div class="rn-row"><label>Storlek på nästa <input id="xSize" type="range" min="0.3" max="3" step="0.1" value="${l3rx.size || 1}" /></label></div>
    <div class="rn-help">Välj en sort och klicka i 3D. Är ett objekt markerat hamnar partiklar och lampor på objektet och följer med när det flyttas i filmen.</div>
    <div class="rn-sub">Placerat (${F.items.length})<button type="button" id="xClear" ${F.items.length ? "" : "disabled"}>Rensa alla</button></div>
    <div class="rn-rules">${F.items.slice(0, 60).map(it => `<div class="rn-rule"><span><b>${esc((L3RX_KINDS[it.k] || { name: it.k }).name)}</b><small>${it.obj ? "På " + esc(obj(it.obj)) : "I modellen"}</small></span>${L3RX_LAMP[it.k] && L3RX_LAMP[it.k].dir ? `<input type="number" data-xr="${esc(it.id)}" title="Riktning i grader från norr" min="0" max="359" step="15" value="${Math.round(((it.r || 0) + 180) % 360)}" style="width:58px" />` : ""}<input type="range" data-xs="${esc(it.id)}" title="Storlek" min="0.3" max="3" step="0.1" value="${it.s}" style="width:74px" /><button type="button" data-xd="${esc(it.id)}" title="Ta bort">✕</button></div>`).join("")}</div>
    <div class="rn-sub">Markytor (${D.ground.areas.length})</div>
    ${D.ground.areas.length ? "" : '<div class="rn-help">Gör en markyta i fliken Mark, så kan den fyllas med skog här. Ytor med materialet Vatten får ström och skum.</div>'}
    <div class="rn-rules">${D.ground.areas.map(a => a.mat === "vatten" ? `<div class="rn-rule"><span><b>${esc(a.name)}</b><small>Vatten · ström</small></span><input type="range" data-xf="${esc(a.id)}" title="Strömmens fart" min="0" max="2" step="0.05" value="${a.flow != null ? a.flow : a.kind === "road" ? 1 : 0.15}" style="width:90px" /><input type="number" data-xq="${esc(a.id)}" title="Riktning i grader från norr (tomt = längs ytan)" min="0" max="359" step="15" value="${a.fdir != null ? a.fdir : ""}" placeholder="°" style="width:58px" /></div>` : `<div class="rn-rule"><span><b>${esc(a.name)}</b><small>${esc((l3rmDef(a.mat) || {}).name || a.mat)}</small></span><select data-xv="${esc(a.id)}">${Object.entries(L3RX_VEG).map(([k, n]) => `<option value="${k}"${(a.veg || "") === k ? " selected" : ""}>${n}</option>`).join("")}</select><input type="range" data-xn="${esc(a.id)}" title="Täthet" min="0.2" max="3" step="0.1" value="${a.dens || 1}" style="width:74px" ${a.veg ? "" : "disabled"} /></div>`).join("")}</div>`;
  const q = s => body.querySelector(s), each = (s, f) => body.querySelectorAll(s).forEach(f); q("#xLamp").value = F.lamps;
  q("#xVol").onchange = e => l3rxSet({ vol: +e.target.value }); q("#xDisp").onchange = e => l3rxSet({ disp: +e.target.value }); q("#xRefl").onchange = e => l3rxSet({ refl: e.target.checked }); q("#xPud").onchange = e => l3rxSet({ puddles: e.target.checked }); q("#xLamp").onchange = e => l3rxSet({ lamps: e.target.value }); q("#xSize").oninput = e => { l3rx.size = +e.target.value; };
  each("[data-rx]", b => { b.onclick = () => { const k = b.dataset.rx, sel = l3rnSel().filter(id => placements.some(p => p.id === id)); if (sel.length && L3RX_KINDS[k].g !== "Växter") { sel.forEach(id => l3rxAdd(k, null, { obj: id, s: l3rx.size || 1 })); l3Status(`${L3RX_KINDS[k].name} sitter nu på ${sel.length === 1 ? obj(sel[0]) : sel.length + " objekt"}.`); } else l3rxPickStart(k); }; });
  each("[data-xd]", b => { b.onclick = () => l3rxRemove(b.dataset.xd); }); q("#xClear").onclick = () => l3rxRemove("*");
  const item = (id, f) => { const it = (l3rxData().items || []).find(x => x.id === id); if (it) { f(it); l3rmSave(); } };
  each("[data-xs]", i => { i.onchange = () => item(i.dataset.xs, it => { it.s = +i.value; }); }); each("[data-xr]", i => { i.onchange = () => item(i.dataset.xr, it => { it.r = ((+i.value || 0) + 180) % 360; }); });
  each("[data-xv]", s => { s.onchange = () => l3rxAreaSet(s.dataset.xv, { veg: s.value }); }); each("[data-xn]", i => { i.onchange = () => l3rxAreaSet(i.dataset.xn, { dens: +i.value }); }); each("[data-xf]", i => { i.onchange = () => l3rxAreaSet(i.dataset.xf, { flow: +i.value }); }); each("[data-xq]", i => { i.onchange = () => l3rxAreaSet(i.dataset.xq, { fdir: i.value === "" ? null : +i.value }); });
}
