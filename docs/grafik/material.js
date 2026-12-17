/* Materialbiblioteket i grafik-HTML:en: procedurella texturer (ritas i webbläsaren, inga bildfiler),
   materialdefinitioner och automatisk koppling från IFC-klass/materialnamn till material.
   UV i IFC-geometrin är lådprojektion i meter, så "scale" = hur många meter en textur täcker. */
import * as THREE from "three";

/* ---------- brus (sömlöst, periodiskt) ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function valueNoise(N, period, seed) { // N×N, sömlöst, värden 0–1
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(N * N), f = period / N, sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) {
    const fy = y * f, y0 = Math.floor(fy), ty = sm(fy - y0), y1 = (y0 + 1) % period;
    for (let x = 0; x < N; x++) {
      const fx = x * f, x0 = Math.floor(fx), tx = sm(fx - x0), x1 = (x0 + 1) % period;
      const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
      out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}
function fbm(N, base, oct, seed, gain = 0.5) {
  const out = new Float32Array(N * N); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const p = base << o; if (p > N) break;
    const v = valueNoise(N, p, seed + o * 7919);
    for (let i = 0; i < out.length; i++) out[i] += v[i] * amp;
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function worley(N, cells, seed) { // [avstånd till närmaste, id för cellen] – stenar, korn
  const r = rng(seed), pts = [];
  for (let i = 0; i < cells * cells; i++) pts.push([r(), r(), r()]);
  const d1 = new Float32Array(N * N), id = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * cells, v = y / N * cells, cx = Math.floor(u), cy = Math.floor(v);
    let best = 9, bid = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = (cx + i + cells) % cells, gy = (cy + j + cells) % cells, p = pts[gy * cells + gx];
      const dx = cx + i + p[0] - u, dy = cy + j + p[1] - v, d = dx * dx + dy * dy;
      if (d < best) { best = d; bid = p[2]; }
    }
    d1[y * N + x] = Math.sqrt(best); id[y * N + x] = bid;
  }
  return [d1, id];
}
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

/* ---------- generatorer: returnerar { alb: [r,g,b] per pixel 0–1 (Float32Array N*N*3), h: höjd 0–1, rough: 0–1 } ---------- */
const GEN = {
  betong(N) {
    const a = fbm(N, 4, 6, 11), b = fbm(N, 32, 4, 12), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N), r = rng(5);
    const pores = new Float32Array(N * N); for (let i = 0; i < 2600; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N), s = 1 + Math.floor(r() * 2); for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) pores[((y + j) % N) * N + (x + k) % N] = 1; }
    for (let i = 0; i < N * N; i++) {
      const v = 0.84 + (a[i] - 0.5) * 0.28 + (b[i] - 0.5) * 0.08 - pores[i] * 0.25;
      alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v * 0.99;
      h[i] = 0.5 + (b[i] - 0.5) * 0.6 - pores[i] * 0.5; ro[i] = clamp(0.82 + (a[i] - 0.5) * 0.2);
    }
    return { alb, h, rough: ro };
  },
  betongform(N) { // formsatt: skivskarvar och stagkonor, texturen = 2,4 × 2,4 m
    const o = GEN.betong(N), m = N / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, dx = Math.min(x % m, m - x % m), dy = Math.min(y % (N / 2), N / 2 - y % (N / 2));
      const seam = Math.min(dx, dy) < 1.2 ? 1 : 0;
      const cx = (x % (N / 4)) - N / 8, cy = (y % (N / 4)) - N / 8, cone = cx * cx + cy * cy < 9 ? 1 : 0;
      if (seam || cone) { o.alb[i * 3] *= 0.8; o.alb[i * 3 + 1] *= 0.8; o.alb[i * 3 + 2] *= 0.8; o.h[i] = seam ? 0.25 : 0.1; }
    }
    return o;
  },
  asfalt(N) {
    const a = fbm(N, 8, 5, 21), r = rng(22), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const s = r(), lite = s > 0.93 ? (s - 0.93) * 6 : 0, v = 0.55 + (a[i] - 0.5) * 0.25 + lite; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v; h[i] = r() * 0.6 + lite; ro[i] = 0.9 - lite * 0.3; }
    return { alb, h, rough: ro };
  },
  grus(N) {
    const [d, id] = worley(N, 22, 31), a = fbm(N, 8, 4, 32), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const s = id[i], t = 0.62 + s * 0.38, warm = (s * 13) % 1;
      const edge = clamp(d[i] * 2.2);
      const v = t * (1 - edge * 0.45) * (0.85 + a[i] * 0.3);
      alb[i * 3] = v * (0.95 + warm * 0.12); alb[i * 3 + 1] = v * (0.93 + warm * 0.05); alb[i * 3 + 2] = v * 0.88;
      h[i] = 1 - edge; ro[i] = 0.88;
    }
    return { alb, h, rough: ro };
  },
  jord(N) {
    const a = fbm(N, 4, 6, 41), b = fbm(N, 32, 3, 42), [d, id] = worley(N, 40, 43), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const stone = d[i] < 0.18 && id[i] > 0.7 ? 1 : 0, v = 0.55 + (a[i] - 0.5) * 0.5 + (b[i] - 0.5) * 0.2;
      alb[i * 3] = v * 0.52 + stone * 0.25; alb[i * 3 + 1] = v * 0.40 + stone * 0.25; alb[i * 3 + 2] = v * 0.30 + stone * 0.25;
      h[i] = b[i] * 0.6 + stone * 0.5; ro[i] = 0.95;
    }
    return { alb, h, rough: ro, baked: true };
  },
  gras(N) {
    const a = fbm(N, 4, 5, 51), b = fbm(N, 64, 2, 52), r = rng(53), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const s = r(), dry = clamp((a[i] - 0.45) * 2.5);
      const v = 0.55 + (b[i] - 0.5) * 0.6 + (s - 0.5) * 0.35;
      alb[i * 3] = v * (0.20 + dry * 0.28); alb[i * 3 + 1] = v * (0.34 + dry * 0.12); alb[i * 3 + 2] = v * (0.09 + dry * 0.05);
      h[i] = b[i] * 0.5 + s * 0.5; ro[i] = 0.96;
    }
    return { alb, h, rough: ro, baked: true };
  },
  sno(N) {
    const a = fbm(N, 4, 6, 61), r = rng(62), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const s = r() > 0.995 ? 0.4 : 0, v = 0.93 + (a[i] - 0.5) * 0.1; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v * 1.02; h[i] = a[i]; ro[i] = 0.7 - s; }
    return { alb, h, rough: ro };
  },
  tra(N) { // brädor längs u, 6 brädor per textur
    const a = fbm(N, 4, 5, 71), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N), r = rng(72), tone = [];
    for (let k = 0; k < 6; k++) tone.push(0.8 + r() * 0.35);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, k = Math.floor(y / (N / 6)), yy = y % (N / 6), gap = yy < 1.5 ? 1 : 0;
      const grain = 0.5 + 0.5 * Math.sin((y * 0.9 + a[i] * 40 + k * 17) * 0.8);
      const v = tone[k] * (0.82 + grain * 0.18) * (gap ? 0.45 : 1);
      alb[i * 3] = v; alb[i * 3 + 1] = v * 0.97; alb[i * 3 + 2] = v * 0.92; h[i] = gap ? 0 : 0.6 + grain * 0.2; ro[i] = 0.7;
    }
    return { alb, h, rough: ro };
  },
  plat(N) { // trapetsprofil, 4 vågor per textur
    const a = fbm(N, 16, 3, 81), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, p = (x / N * 4) % 1, prof = p < 0.3 ? 1 : p < 0.45 ? 1 - (p - 0.3) / 0.15 : p < 0.85 ? 0 : (p - 0.85) / 0.15;
      const v = 0.92 + (a[i] - 0.5) * 0.08; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v; h[i] = prof; ro[i] = 0.45 + a[i] * 0.1;
    }
    return { alb, h, rough: ro, bumpScale: 4 };
  },
  tegel(N) { // 8 skift per textur
    const a = fbm(N, 8, 4, 91), r = rng(92), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N), rows = 8, cols = 2, tone = [];
    for (let k = 0; k < rows * cols * 2; k++) tone.push(0.75 + r() * 0.35);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, row = Math.floor(y / (N / rows)), yy = y % (N / rows), off = row % 2 ? N / cols / 2 : 0, xx = (x + off) % (N / cols), col = Math.floor(((x + off) % N) / (N / cols));
      const mortar = yy < 3 || xx < 3;
      const v = mortar ? 0.75 : tone[row * cols + col] * (0.9 + a[i] * 0.2);
      alb[i * 3] = mortar ? v : v; alb[i * 3 + 1] = mortar ? v : v * 0.95; alb[i * 3 + 2] = mortar ? v * 0.95 : v * 0.9; h[i] = mortar ? 0.1 : 0.7 + a[i] * 0.2; ro[i] = 0.9;
    }
    return { alb, h, rough: ro };
  },
  puts(N) {
    const a = fbm(N, 16, 5, 101), b = fbm(N, 4, 3, 102), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const v = 0.93 + (b[i] - 0.5) * 0.08; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v; h[i] = a[i]; ro[i] = 0.9; }
    return { alb, h, rough: ro };
  },
  borstad(N) { // borstad metall: streck längs u
    const h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N), r = rng(111), line = new Float32Array(N);
    for (let y = 0; y < N; y++) line[y] = r();
    const a = fbm(N, 4, 3, 112);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, s = line[y] * 0.7 + r() * 0.3, v = 0.9 + (s - 0.5) * 0.12; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v; h[i] = s; ro[i] = 0.3 + s * 0.15 + a[i] * 0.1; }
    return { alb, h, rough: ro, bumpScale: 0.3 };
  },
  rost(N) {
    const a = fbm(N, 4, 6, 121), b = fbm(N, 32, 3, 122), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const v = 0.6 + (a[i] - 0.5) * 0.7, d = clamp((b[i] - 0.6) * 3); alb[i * 3] = v * 0.55 * (1 - d * 0.4); alb[i * 3 + 1] = v * 0.26 * (1 - d * 0.4); alb[i * 3 + 2] = v * 0.12; h[i] = b[i]; ro[i] = 0.85; }
    return { alb, h, rough: ro, baked: true };
  },
  lack(N) { // lätt ojämn lack/plast (nästan slät)
    const a = fbm(N, 16, 4, 131), h = new Float32Array(N * N), alb = new Float32Array(N * N * 3), ro = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const v = 0.97 + (a[i] - 0.5) * 0.04; alb[i * 3] = v; alb[i * 3 + 1] = v; alb[i * 3 + 2] = v; h[i] = a[i]; ro[i] = 0.9 + (a[i] - 0.5) * 0.1; }
    return { alb, h, rough: ro, bumpScale: 0.15 };
  },
};

/* Texturerna skapas första gången de behövs och delas sedan (varje material får en klon med egen skala). */
const cache = new Map();
export function textures(gen, N = 512) {
  if (!gen || !GEN[gen]) return null;
  if (cache.has(gen)) return cache.get(gen);
  const o = GEN[gen](N), mk = (data, srgb) => {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const ctx = c.getContext("2d"), img = ctx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { img.data[i * 4] = data(i, 0); img.data[i * 4 + 1] = data(i, 1); img.data[i * 4 + 2] = data(i, 2); img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t;
  };
  // normal ur höjden (sömlöst)
  const H = o.h, bs = (o.bumpScale || 1) * 2.2, nrm = new Uint8Array(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = H[y * N + (x + N - 1) % N], r = H[y * N + (x + 1) % N], u = H[((y + N - 1) % N) * N + x], d = H[((y + 1) % N) * N + x];
    let nx = (l - r) * bs, ny = (d - u) * bs, nz = 1; const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * N + x) * 3; nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255;
  }
  const res = {
    map: mk((i, c) => Math.round(clamp(o.alb[i * 3 + c]) * 255), true),
    normalMap: mk((i, c) => nrm[i * 3 + c], false),
    roughnessMap: mk((i, c) => c === 1 ? Math.round(clamp(o.rough[i]) * 255) : 255, false), // three läser grön kanal
    baked: !!o.baked,
  };
  cache.set(gen, res);
  return res;
}

/* ---------- materialbiblioteket ---------- */
// scale = meter per textur, bump = normalstyrka, color = färgton (vit = texturens egen färg)
export const MATS = [
  { id: "original", name: "Modellens färg", cat: "Grund", gen: null, rough: 0.6, metal: 0, keepColor: true },
  { id: "betong", name: "Betong", cat: "Betong", gen: "betong", color: "#b9b6ae", rough: 0.85, scale: 3, bump: 0.6 },
  { id: "betongform", name: "Betong formsatt", cat: "Betong", gen: "betongform", color: "#bdbab3", rough: 0.85, scale: 2.4, bump: 0.5 },
  { id: "betongprefab", name: "Betong prefab (slät)", cat: "Betong", gen: "puts", color: "#c8c6c0", rough: 0.7, scale: 2, bump: 0.25 },
  { id: "betongmork", name: "Betong mörk/våt", cat: "Betong", gen: "betong", color: "#7d7b76", rough: 0.55, scale: 3, bump: 0.6 },
  { id: "stal", name: "Stål målat", cat: "Metall", gen: "lack", color: "keep", rough: 0.45, metal: 0.15, scale: 2, bump: 0.2, clearcoat: 0.3 },
  { id: "stalgrund", name: "Stål grundmålat grått", cat: "Metall", gen: "lack", color: "#8e9399", rough: 0.55, metal: 0.2, scale: 2, bump: 0.2 },
  { id: "galv", name: "Stål galvat", cat: "Metall", gen: "borstad", color: "#b8bcc0", rough: 0.35, metal: 0.95, scale: 1, bump: 0.15 },
  { id: "rostfritt", name: "Rostfritt borstat", cat: "Metall", gen: "borstad", color: "#d4d7da", rough: 0.22, metal: 1, scale: 0.6, bump: 0.1 },
  { id: "corten", name: "Rost / Corten", cat: "Metall", gen: "rost", color: "#ffffff", rough: 0.85, metal: 0.1, scale: 2, bump: 0.7 },
  { id: "plat", name: "Trapetsplåt", cat: "Metall", gen: "plat", color: "keep", rough: 0.4, metal: 0.4, scale: 1.1, bump: 1 },
  { id: "aluminium", name: "Aluminium", cat: "Metall", gen: "borstad", color: "#c9ccd0", rough: 0.3, metal: 1, scale: 1, bump: 0.08 },
  { id: "tra", name: "Trä (brädor)", cat: "Trä", gen: "tra", color: "#c89a64", rough: 0.7, scale: 1.2, bump: 0.5 },
  { id: "tralasyr", name: "Trä mörklaserat", cat: "Trä", gen: "tra", color: "#6b4a30", rough: 0.6, scale: 1.2, bump: 0.5 },
  { id: "glas", name: "Glas klart", cat: "Glas", gen: null, color: "#a9c4cc", rough: 0.03, metal: 0, opacity: 0.28, glass: true },
  { id: "glastonat", name: "Glas tonat", cat: "Glas", gen: null, color: "#3d4f58", rough: 0.03, metal: 0.1, opacity: 0.55, glass: true },
  { id: "asfalt", name: "Asfalt", cat: "Mark", gen: "asfalt", color: "#5a5a5a", rough: 0.9, scale: 2, bump: 0.6 },
  { id: "grus", name: "Grus / makadam", cat: "Mark", gen: "grus", color: "#b2aca1", rough: 0.9, scale: 1.5, bump: 1 },
  { id: "jord", name: "Jord", cat: "Mark", gen: "jord", color: "#ffffff", rough: 0.95, scale: 4, bump: 0.7 },
  { id: "gras", name: "Gräs", cat: "Mark", gen: "gras", color: "#ffffff", rough: 0.95, scale: 4, bump: 0.6 },
  { id: "sno", name: "Snö", cat: "Mark", gen: "sno", color: "#ffffff", rough: 0.65, scale: 6, bump: 0.4 },
  { id: "tegel", name: "Tegel", cat: "Fasad", gen: "tegel", color: "#a65a40", rough: 0.9, scale: 1.3, bump: 0.7 },
  { id: "puts", name: "Puts", cat: "Fasad", gen: "puts", color: "#e8e3d8", rough: 0.92, scale: 2, bump: 0.4 },
  { id: "lack", name: "Lack / plast", cat: "Fasad", gen: "lack", color: "keep", rough: 0.35, metal: 0, scale: 2, bump: 0.1, clearcoat: 0.5 },
  { id: "gummi", name: "Gummi", cat: "Fasad", gen: "lack", color: "#1d1f21", rough: 0.9, scale: 1, bump: 0.2 },
  { id: "lampa", name: "Ljus / lysande", cat: "Fasad", gen: null, color: "#fff2d6", rough: 0.5, emissive: 3 },
];
export const MAT = Object.fromEntries(MATS.map(m => [m.id, m]));

/* Automatisk koppling IFC -> material (ändras av Victor genom att dra material; det sparas och vinner). */
export function autoMat(slot) {
  const m = (slot.mat || "").toLowerCase(), c = (slot.cls || "").toUpperCase(), s = m + " " + c.toLowerCase();
  if (slot.alpha < 0.7 || /glas|glass|glazing/.test(s) || c === "IFCWINDOW" && slot.alpha < 0.95) return "glas";
  if (/armering|rebar|b500|k500|ks\d\d/.test(m) || c.startsWith("IFCREINFORC")) return "corten";
  if (/asfalt|asphalt/.test(s)) return "asfalt";
  if (/grus|makadam|gravel|bärlager|förstärkningslager|krossmaterial/.test(s)) return "grus";
  if (/jord|soil|fyll|morän|lera/.test(s)) return "jord";
  if (/gräs|grass|vegetation/.test(s) || c === "IFCGEOGRAPHICELEMENT") return "gras";
  if (/betong|concrete|^c\d{2}\/\d{2}|\bc\d{2}\/\d{2}|^k\d{2}|^b\d{2}|håldäck|hdf|prefab|grout|gjut/.test(m)) return c === "IFCWALL" || c === "IFCWALLSTANDARDCASE" ? "betongform" : "betong";
  if (/^s\d{3}|stål|steel|hea|heb|ipe|vkr|kkr|upe|^s235|^s355/.test(m)) return "stal";
  if (/galv|zink|zinc/.test(m)) return "galv";
  if (/rostfri|stainless|ss\d{4}/.test(m)) return "rostfritt";
  if (/alu/.test(m)) return "aluminium";
  if (/trä|timber|wood|^c\d{2}$|^gl\d|kerto|lvl|plywood|osb|limträ/.test(m)) return "tra";
  if (/plåt|sheet|trapets|^tp\d|profilplåt/.test(m) || c === "IFCROOF") return "plat";
  if (/tegel|brick/.test(m)) return "tegel";
  if (/puts|plaster|render/.test(m)) return "puts";
  if (/isoler|insulat|mineralull|cellplast|eps|xps/.test(m)) return "puts";
  if (c === "IFCPLATE" && /plåt|sheet/.test(m)) return "plat";
  if (["IFCBEAM", "IFCCOLUMN", "IFCMEMBER"].includes(c) && !m) return "stal";
  if (["IFCSLAB", "IFCFOOTING", "IFCPILE"].includes(c) && !m) return "betong";
  return "original";
}

/* Bygger ett three-material från en inställning { mat, color, rough, metal, scale, bump, opacity, emissive }. */
export function buildMaterial(set, slotColor = "#cccccc", side = THREE.DoubleSide) {
  const def = MAT[set.mat] || MAT.original;
  const col = set.color || (def.keepColor || def.color === "keep" ? slotColor : def.color || slotColor);
  const p = { color: new THREE.Color(col), roughness: set.rough ?? def.rough ?? 0.6, metalness: set.metal ?? def.metal ?? 0, side, envMapIntensity: 1 };
  const m = new THREE.MeshPhysicalMaterial(p);
  const cc = set.clearcoat ?? def.clearcoat; if (cc) { m.clearcoat = cc; m.clearcoatRoughness = 0.25; }
  const tx = textures(def.gen);
  if (tx) {
    const sc = set.scale ?? def.scale ?? 2, bump = set.bump ?? def.bump ?? 0.5;
    const cl = t => { const c = t.clone(); c.repeat.set(1 / sc, 1 / sc); c.needsUpdate = true; return c; };
    m.map = cl(tx.map); m.roughnessMap = cl(tx.roughnessMap); m.normalMap = cl(tx.normalMap); m.normalScale.set(bump, bump);
  }
  const op = set.opacity ?? def.opacity;
  if (op !== undefined && op < 1) { m.transparent = true; m.opacity = op; m.depthWrite = false; }
  if (def.glass) { m.envMapIntensity = 1.6; m.specularIntensity = 1; m.ior = 1.5; }
  const em = set.emissive ?? def.emissive;
  if (em) { m.emissive = new THREE.Color(col); m.emissiveIntensity = em; }
  m.userData.set = set;
  return m;
}
