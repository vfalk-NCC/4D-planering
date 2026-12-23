/* Planen som bygger sig själv: räknar ut tre förslag på etablering ur huset, arbetsområdet, infarten och några svar (prefix em).
   Bara räkning, inget rit- eller sparande (det gör lagesplan-3detab.js). Alla mått är schabloner som står i EM_REGLER och visas för användaren.
   Krantabellerna är exempel för storleksklassen, inte en tillverkares lastdiagram. Kranvalet ska alltid kontrolleras av en lyftkunnig person. */
const EM_REGLER = { persBod: 8, persWc: 15, vag: 4.5, vandplan: 16, husAvst: 2.5, kranAvstTorn: 4, kranAvstMobil: 3, brand: 4, uppAvst: 3, utnyttj: 0.8, staketAvst: 1 };
const EM_KRANAR = [
  { id: "t40", typ: "torn", namn: "Tornkran 40 m", R: 40, fot: 6, tab: [[3, 8], [15, 8], [20, 6], [30, 3.8], [40, 2.7]] },
  { id: "t50", typ: "torn", namn: "Tornkran 50 m", R: 50, fot: 6, tab: [[3, 10], [18, 10], [25, 7], [35, 4.6], [50, 2.8]] },
  { id: "t60", typ: "torn", namn: "Tornkran 60 m", R: 60, fot: 7, tab: [[3, 12], [20, 12], [30, 7.6], [45, 4.6], [60, 3]] },
  { id: "m60", typ: "mobil", namn: "Mobilkran 60 t", R: 36, fot: 9, tab: [[3, 60], [5, 42], [8, 28], [12, 17.5], [16, 11.5], [20, 8], [24, 5.8], [28, 4.2], [32, 3], [36, 2.2]] },
  { id: "m100", typ: "mobil", namn: "Mobilkran 100 t", R: 44, fot: 10, tab: [[3, 100], [8, 55], [12, 36], [16, 26], [20, 19], [24, 14], [28, 10.5], [32, 8], [36, 6], [44, 3.3]] },
  { id: "m160", typ: "mobil", namn: "Mobilkran 160 t", R: 50, fot: 11, tab: [[3, 160], [8, 84], [12, 56], [16, 42], [20, 32], [25, 23], [30, 17], [35, 12.5], [40, 9.5], [50, 5.2]] },
  { id: "m220", typ: "mobil", namn: "Mobilkran 220 t", R: 60, fot: 12, tab: [[3, 220], [8, 110], [12, 80], [16, 62], [20, 50], [25, 38], [30, 29], [40, 18], [50, 11], [60, 6.5]] },
  { id: "m400", typ: "mobil", namn: "Mobilkran 400 t", R: 60, fot: 13, tab: [[3, 400], [8, 225], [12, 155], [16, 118], [20, 92], [30, 55], [40, 36], [50, 24], [60, 16]] }
];
const EM_FORSLAG = [
  { id: "flode", namn: "Bäst flöde", kort: "Leveranser kör rakt fram till kranen och upplaget." },
  { id: "yta", namn: "Mest fri yta", kort: "Allt samlat nära infarten, resten av tomten lämnas fri." },
  { id: "gang", namn: "Gående för sig", kort: "Bodar och gångväg skilda från fordon och lyft." }
];

const emLast = (k, r) => { const T = k.tab; if (r > k.R + 1e-6) return 0; if (r <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (r <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (r - a) / (b - a); } return T[T.length - 1][1]; };
/* Längsta radie där kranen klarar t ton med marginalen i reglerna. */
const emRadie = (k, t) => { let r = 0; for (let q = 1; q <= k.R; q += 0.5) if (emLast(k, q) * EM_REGLER.utnyttj >= t) r = q; return r; };
const emIn = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const emYta = P => Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const emAv = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const emSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return { q: [a[0] + dx * t, a[1] + dy * t], d: Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) }; };
const emHull = L => { const P = L.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), k = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = S => { const H = []; for (const p of S) { while (H.length > 1 && k(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; }; return h(P).concat(h(P.reverse())); };
const emRund = v => Math.round(v * 10) / 10, emTal = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace(".", ",");
/* Hörnen på en rektangel: L längs vinkeln rot (grader), B tvärs. */
const emRekt = r => { const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [r.x + i * r.L / 2 * c - j * r.B / 2 * s, r.y + i * r.L / 2 * s + j * r.B / 2 * c]); };

/* ---- Rutnätet: 0 fritt, annars upptaget ---- */
class EmNat {
  constructor(area, hus) {
    const X = area.map(p => p[0]), Y = area.map(p => p[1]); this.x0 = Math.min(...X) - 2; this.y0 = Math.min(...Y) - 2; const bx = Math.max(...X) - this.x0 + 2, by = Math.max(...Y) - this.y0 + 2;
    this.g = Math.max(0.5, Math.max(bx, by) / 260); this.w = Math.ceil(bx / this.g); this.h = Math.ceil(by / this.g); const n = this.w * this.h; this.o = new Uint8Array(n); const kant = new Uint8Array(n), hs = new Uint8Array(n);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const [x, y] = this.p(i, j), k = j * this.w + i; if (!emIn(area, x, y)) { this.o[k] = 1; kant[k] = 1; } else if (hus.some(H => emIn(H, x, y))) { this.o[k] = 2; hs[k] = 1; } }
    this.dk = this.avst(kant); this.dh = this.avst(hs);
  }
  p(i, j) { return [this.x0 + (i + 0.5) * this.g, this.y0 + (j + 0.5) * this.g]; }
  k(x, y) { const i = Math.floor((x - this.x0) / this.g), j = Math.floor((y - this.y0) / this.g); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  avst(M) { // avstånd i meter till närmaste markerade ruta (två svep)
    const { w, h, g } = this, D = new Float32Array(w * h).fill(1e6), a = 1, b = 1.4142; for (let k = 0; k < D.length; k++) if (M[k]) D[k] = 0;
    const t = (k, q, c) => { if (D[q] + c < D[k]) D[k] = D[q] + c; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (i) t(k, k - 1, a); if (j) { t(k, k - w, a); if (i) t(k, k - w - 1, b); if (i < w - 1) t(k, k - w + 1, b); } }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (i < w - 1) t(k, k + 1, a); if (j < h - 1) { t(k, k + w, a); if (i < w - 1) t(k, k + w + 1, b); if (i) t(k, k + w - 1, b); } }
    for (let k = 0; k < D.length; k++) D[k] *= g; return D;
  }
  /* Får rektangeln plats med marginal m runt om? */
  ledig(r, m = 0) { const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), L = r.L / 2 + m, B = r.B / 2 + m, nx = Math.max(1, Math.ceil(2 * L / this.g / 1.2)), ny = Math.max(1, Math.ceil(2 * B / this.g / 1.2)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = -L + 2 * L * i / nx, v = -B + 2 * B * j / ny, k = this.k(r.x + u * c - v * s, r.y + u * s + v * c); if (k < 0 || this.o[k]) return false; } return true; }
  ta(r, m = 0, v = 3) { const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), L = r.L / 2 + m, B = r.B / 2 + m, R = Math.ceil(Math.hypot(L, B) / this.g) + 1, ci = Math.floor((r.x - this.x0) / this.g), cj = Math.floor((r.y - this.y0) / this.g); for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue; const [x, y] = this.p(i, j), dx = x - r.x, dy = y - r.y; if (Math.abs(dx * c + dy * s) <= L && Math.abs(-dx * s + dy * c) <= B) { const k = j * this.w + i; if (!this.o[k]) this.o[k] = v; } } }
  linje(P, b, v = 4) { for (let i = 1; i < P.length; i++) { const l = emAv(P[i - 1], P[i]); if (l < 0.01) continue; this.ta({ x: (P[i][0] + P[i - 1][0]) / 2, y: (P[i][1] + P[i - 1][1]) / 2, L: l + b * 0.6, B: b, rot: Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) * 180 / Math.PI }, 0, v); } }
  fri() { let n = 0; for (const v of this.o) if (!v) n++; return n * this.g * this.g; }
  /* Billigaste vägen (A*). fri(k) = ruta som får användas, pris(k) = extra kostnad. */
  vag(A, B, fri, pris = () => 0) {
    const { w, h } = this, s = this.k(...A), e = this.k(...B); if (s < 0 || e < 0) return null; const G = new Float32Array(w * h).fill(Infinity), F = new Int32Array(w * h).fill(-1), st = new Uint8Array(w * h), H = [], ex = e % w, ey = (e / w) | 0, hv = k => Math.hypot(k % w - ex, ((k / w) | 0) - ey);
    const upp = i => { while (i) { const q = (i - 1) >> 1; if (H[q][0] <= H[i][0]) break; [H[q], H[i]] = [H[i], H[q]]; i = q; } }, in_ = (f, k) => { H.push([f, k]); upp(H.length - 1); }, ut = () => { const r = H[0], q = H.pop(); if (H.length) { H[0] = q; let i = 0; for (;;) { let l = 2 * i + 1; if (l >= H.length) break; if (l + 1 < H.length && H[l + 1][0] < H[l][0]) l++; if (H[i][0] <= H[l][0]) break; [H[i], H[l]] = [H[l], H[i]]; i = l; } } return r; };
    G[s] = 0; in_(hv(s), s); while (H.length) { const [, k] = ut(); if (st[k]) continue; st[k] = 1; if (k === e) break; const x = k % w, y = (k / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (st[q] || (q !== e && !fri(q))) continue; const c = G[k] + Math.hypot(dx, dy) * (1 + pris(q)); if (c < G[q]) { G[q] = c; F[q] = k; in_(c + hv(q), q); } } }
    if (F[e] < 0 && s !== e) return null; const P = []; for (let k = e; k >= 0; k = F[k]) { P.push(this.p(k % w, (k / w) | 0)); if (k === s) break; } P.reverse(); P[0] = A.slice(); P[P.length - 1] = B.slice(); return this.rakare(P, fri);
  }
  rakare(P, fri) { const syn = (a, b) => { const n = Math.ceil(emAv(a, b) / this.g * 1.5); for (let i = 1; i < n; i++) { const k = this.k(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); if (k < 0 || !fri(k)) return false; } return true; }; const R = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !syn(P[i], P[j])) j--; R.push(P[j]); i = j; } return R; }
}
const emLangd = P => P.reduce((s, p, i) => i ? s + emAv(P[i - 1], p) : 0, 0), emTillVag = (p, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) m = Math.min(m, emSeg(p, P[i - 1], P[i]).d); return m; };

/* Bästa lediga platsen för en rektangel. poang(r) ska vara lågt; null = får inte ligga där. */
function emPlats(N, L, B, vinklar, m, poang, steg = 2) {
  let b = null; const s = Math.max(1, Math.round(steg / N.g)); for (let j = 0; j < N.h; j += s) for (let i = 0; i < N.w; i += s) { if (N.o[j * N.w + i]) continue; const [x, y] = N.p(i, j); for (const rot of vinklar) { const r = { x, y, L, B, rot }, p = poang(r); if (p == null || (b && p >= b.p) || !N.ledig(r, m)) continue; b = { ...r, p }; } } return b;
}

/* ---- Ett förslag ---- */
function emEtt(inn, F, last = {}) {
  const R = EM_REGLER, { area, hus, pers, tyngst, hojd } = inn, N = new EmNat(area, hus), alla = hus.flat(), varn = [], D = [], lagg = (k, o) => { D.push({ k, ...o, last: !!last[k] }); return o; };
  const mitt = [alla.reduce((s, p) => s + p[0], 0) / alla.length, alla.reduce((s, p) => s + p[1], 0) / alla.length];
  let lk = [0, 0]; hus.forEach(H => H.forEach((a, i) => { const b = H[(i + 1) % H.length]; if (emAv(a, b) > emAv(...(Array.isArray(lk[0]) ? lk : [[0, 0], [0, 0]]))) lk = [a, b]; })); const hv = Math.atan2(lk[1][1] - lk[0][1], lk[1][0] - lk[0][0]) * 180 / Math.PI, vink = [hv, hv + 90];
  // Infart: närmaste punkten på gränsen
  let g = null; area.forEach((a, i) => { const b = area[(i + 1) % area.length], q = emSeg(inn.infart, a, b); if (!g || q.d < g.d) { const l = emAv(a, b), m = Math.min(4, l / 2), t = Math.max(m, Math.min(l - m, emAv(a, q.q))); g = { d: q.d, i, q: [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l], u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; } });
  let n = [-g.u[1], g.u[0]]; if (!emIn(area, g.q[0] + n[0] * 1.5, g.q[1] + n[1] * 1.5)) n = n.map(v => -v); const inne = [g.q[0] + n[0] * (R.vag / 2 + 2), g.q[1] + n[1] * (R.vag / 2 + 2)], bredd = R.vag + 1.5;
  lagg("grind", { x: g.q[0], y: g.q[1], L: bredd, B: 0.2, rot: Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI, namn: "Infart", motiv: `${emTal(bredd, 1)} m bred, så att en lastbil kan svänga in.` });
  let dU = null; const vagFri = m => { const M = new Uint8Array(N.o.length); for (let k = 0; k < M.length; k++) M[k] = N.o[k] > 2 && N.o[k] !== 4 ? 1 : 0; dU = N.avst(M); return vagFri0(m, dU); }, vagFri0 = (m, dU) => k => (!N.o[k] || N.o[k] === 4) && dU[k] >= R.vag / 2 + 0.3 && N.dk[k] >= R.vag / 2 + R.staketAvst && N.dh[k] >= R.vag / 2 + m;

  // Det som är flyttat för hand hålls ledigt åt sig från början, så att resten får rätta sig efter det
  const upA = Math.max(0, inn.upplag), upB = Math.max(4, Math.sqrt(upA / 2)), upL = upA ? upA / upB : 0, nB = Math.ceil(pers / R.persBod), bodF = [[Math.min(nB, nB > 4 ? Math.ceil(nB / 2) : nB), nB > 4 ? 2 : 1], [Math.ceil(nB / 2), 2], [Math.ceil(nB / 3), 3]], egna = {};
  [["upplag", upA ? [upL, upB] : null], ["bodar", nB ? [bodF[0][0] * 3, 8.4] : null], ["avfall", [12.5, 2.4]], ["samling", [6, 6]]].forEach(([k, m], i) => { const l = last[k]; if (!l || !m) return; const q = { x: l.x, y: l.y, L: m[0], B: m[1], rot: l.rot == null ? hv : l.rot }; if (N.ledig(q, 0)) { egna[k] = { q, v: 20 + i }; N.ta(q, 0.3, 20 + i); } });
  const egen = (k, namn) => { const e = egna[k]; if (e) { for (let i = 0; i < N.o.length; i++) if (N.o[i] === e.v) N.o[i] = 0; return e.q; } if (last[k]) varn.push(`${namn} får inte plats där du ställde ${/na$|en$/.test(namn) && namn !== "Samlingsplatsen" ? "dem" : /et$/.test(namn) ? "det" : "den"}, så platsen valdes om.`); return null; };

  // Kran
  let kran = null; const klass = EM_KRANAR.filter(k => inn.kran === "torn" ? k.typ === "torn" : inn.kran === "mobil" ? k.typ === "mobil" : k.typ === (tyngst > 6 || pers <= 12 ? "mobil" : "torn"));
  const kranPlats = (k, last0, mal = alla) => { const f = k.fot, m = (k.typ === "torn" ? R.kranAvstTorn : R.kranAvstMobil) + f / 2, rL = emRadie(k, tyngst), bed = (x, y) => { const rm = Math.max(...mal.map(p => emAv(p, [x, y]))); return { rm, ok: rm <= Math.min(k.R, rL) }; }; if (last0) { const r = { x: last0.x, y: last0.y, L: f, B: f, rot: hv }; if (!N.ledig(r, 0)) return null; const b = bed(r.x, r.y); return { ...r, ...b, p: b.rm }; }
    const b0 = emPlats(N, f, f, [hv], 1, r => { const q = N.k(r.x, r.y); if (N.dh[q] < m) return null; const b = bed(r.x, r.y); if (!b.ok) return null; const v = emAv([r.x, r.y], inne); return b.rm + (F.id === "flode" ? v * 0.12 : F.id === "yta" ? v * 0.3 + N.dh[q] * 0.5 : v * 0.02) + N.dh[q] * 0.3; }); return b0 && { ...b0, ...bed(b0.x, b0.y) }; };
  if (inn.kran !== "ingen") {
    for (const k of klass) { const r = kranPlats(k, last.kran); if (r && (r.ok || !last.kran)) { kran = { ...r, k }; break; } }
    if (!kran && last.kran) { const k = klass[klass.length - 1], r = kranPlats(k, last.kran); if (r) { kran = { ...r, k }; varn.push(`Där du ställde kranen når den inte alla lyft på ${emTal(tyngst, 1)} ton.`); } else { varn.push("Kranen får inte plats där du ställde den, så den flyttades."); const { kran: bort, ...rest } = last; return emEtt(inn, F, rest).lagg(varn); } }
    let fler = []; if (!kran) { // dela huset på längden mellan två till fyra kranar
      const c = Math.cos(hv * Math.PI / 180), s = Math.sin(hv * Math.PI / 180), u = p => (p[0] - mitt[0]) * c + (p[1] - mitt[1]) * s, U = alla.map(u), u0 = Math.min(...U), u1 = Math.max(...U), kors = v => hus.flatMap(H => H.flatMap((a, i) => { const b = H[(i + 1) % H.length], x = u(a) - v, y = u(b) - v; if (x * y >= 0) return []; const t = x / (x - y); return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]; }));
      ut: for (let n = 2; n <= 4; n++) for (const k of klass) { const sp = N.o.slice(), A = []; for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, M = alla.filter(p => u(p) >= a - 1e-6 && u(p) <= b + 1e-6).concat(kors(a), kors(b)), q = kranPlats(k, null, M); if (!q) break; A.push({ ...q, k, del: n }); N.ta(q, 1); } if (A.length === n) { kran = A[0]; fler = A.slice(1); break ut; } N.o = sp; } }
    if (kran) {
      const k = kran.k, te = Math.max(kran.rm, 0), cap = emLast(k, te), ar = k.typ === "torn", H = Math.ceil(hojd + 12), txt = q => `Når ${kran.del ? "sin del av huset" : "hela huset"}, längst ${emTal(q.rm)} m. Där klarar den ${emTal(emLast(k, q.rm), 1)} ton enligt exempeltabellen, och ditt tyngsta lyft är ${emTal(tyngst, 1)} ton.${ar ? ` Krokhöjd ${H} m, 12 m över huset.` : " Kontrollera att bommen går fri från huset."}`;
      lagg("kran", { x: kran.x, y: kran.y, L: kran.L, B: kran.B, rot: hv, R: k.R, H: ar ? H : 3.5, typ: k.typ, namn: k.namn + (fler.length ? " 1" : ""), motiv: txt(kran), rm: te, cap }); N.ta(kran, 1);
      fler.forEach((q, i) => lagg("kran" + (i + 2), { x: q.x, y: q.y, L: q.L, B: q.B, rot: hv, R: k.R, H: ar ? H + 6 * (i + 1) : 3.5, typ: k.typ, namn: `${k.namn} ${i + 2}`, motiv: txt(q) + (ar ? " Högre än grannen, så att svängen går fri." : "") })); if (fler.length) varn.push(`Ingen kran i listan når hela huset ensam, därför ${["", "två", "tre", "fyra"][fler.length]}.`);
    } else varn.push(`Ingen kran i listan klarar ${emTal(tyngst, 1)} ton över hela huset från platserna som är lediga. Minska lyftet, öka området eller välj "Ingen kran" och planera lyften för sig.`);
  }

  // Upplag väljs efter vägen, men vägens mål är platsen där det ryms bäst intill kranen
  const rT = kran ? Math.min(kran.k.R, emRadie(kran.k, Math.max(0.5, tyngst))) : 1e9;
  const malP = kran ? [kran.x, kran.y] : mitt; let upp = null, vag = null, runt = false;
  const uppP = (r, tv) => { const c = [r.x, r.y], d = emAv(c, malP); if (kran && Math.max(...emRekt(r).map(p => emAv(p, malP))) > rT) return null; if (N.dh[N.k(...c)] < r.B / 2 + R.uppAvst) return null; return d * (F.id === "yta" ? 0.5 : 1) + (F.id === "yta" ? emAv(c, inne) * 0.6 : emAv(c, inne) * 0.15) + (tv ? Math.abs(tv(c) - (R.vag / 2 + 1 + r.B / 2)) * 1.5 : 0); };
  if (F.id === "flode") { // runt huset om det går
    const H = emHull(alla), off = R.vag / 2 + R.husAvst + 1.5, W = H.map((p, i) => { const a = H[(i + H.length - 1) % H.length], b = H[(i + 1) % H.length], e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2), n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2], bi = [n1[0] + n2[0], n1[1] + n2[1]], q = off / Math.max(0.35, (bi[0] * n1[0] + bi[1] * n1[1])); return [p[0] + bi[0] * q, p[1] + bi[1] * q]; });
    const fri = vagFri(R.husAvst); let s = 0; W.forEach((p, i) => { if (emAv(p, inne) < emAv(W[s], inne)) s = i; }); const V = W.slice(s).concat(W.slice(0, s)); let P = [g.q, inne], ok = V.every(p => { const k = N.k(...p); return k >= 0 && fri(k); }); for (const p of V.concat([V[0]])) { if (!ok) break; const q = N.vag(P[P.length - 1], p, fri, k => N.dh[k] > 14 ? 0.3 : 0); if (!q) ok = false; else P.push(...q.slice(1)); } if (ok && emLangd(P) < 1.3 * (emLangd(V.concat([V[0]])) + emAv(g.q, V[0]))) { vag = P; runt = true; }
  }
  if (!vag) {
    if (egna.upplag) upp = egna.upplag.q; else if (upA) upp = emPlats(N, upL, upB + R.vag + 2, vink, 0.5, r => uppP(r)); // plats för både upplag och väg bredvid
    const mal = upp ? [upp.x, upp.y] : malP, fri = vagFri(R.husAvst); let e = null; const V = R.vandplan; const vp = emPlats(N, V, V, vink, 0, r => { const d = emAv([r.x, r.y], mal), k = N.k(r.x, r.y); if (N.dk[k] < V / 2 + 0.5 || d < 6) return null; if (upp && Math.abs(r.x - upp.x) < (V + 6) / 2 && Math.abs(r.y - upp.y) < (V + 6) / 2) return null; return d + emAv([r.x, r.y], inne) * (F.id === "yta" ? 0.8 : 0.25); });
    if (vp) { e = [vp.x, vp.y]; vag = N.vag(inne, e, fri, k => (N.dh[k] < 6 ? 0.4 : 0)); if (vag) { vag = [g.q, ...vag]; lagg("vand", { x: vp.x, y: vp.y, L: V, B: V, rot: vp.rot, namn: "Vändplan", motiv: `${V} × ${V} m, så att en lastbil kan vända i stället för att backa ut.` }); N.ta(vp, 0, 4); } }
    if (!vag) { const k = emPlats(N, 5, 5, [hv], 0, r => fri(N.k(r.x, r.y)) ? emAv([r.x, r.y], mal) : null); if (k) vag = N.vag(inne, [k.x, k.y], fri); if (vag) { vag = [g.q, ...vag]; varn.push("Det finns inte plats för en vändplan. Lastbilar måste backa, planera för signalman."); } }
    upp = null;
  }
  if (vag) { N.linje(vag, R.vag); lagg("vag", { P: vag, B: R.vag, namn: "Byggväg", runt, motiv: runt ? `Går runt hela huset, så att ingen behöver backa. ${emTal(emLangd(vag))} m lång.` : `Kortaste vägen från infarten till lossningen, ${emTal(emLangd(vag))} m.` }); } else varn.push("Ingen väg på 4,5 m får plats från infarten. Prova en annan infart eller ett större område.");
  const tv = vag ? c => emTillVag(c, vag) : null;
  if (upA) { // upplag intill vägen inom kranens räckvidd, delas eller krymps om det inte ryms
    upp = egen("upplag", "Upplaget"); if (upp && kran && Math.max(...emRekt(upp).map(p => emAv(p, malP))) > rT) varn.push(`Kranen klarar inte ${emTal(tyngst, 1)} ton över hela upplaget där du ställde det.`);
    let L = [[upL, upB, 1]]; if (!upp) L = L.concat([[upL * 1.6, upB / 1.6, 1], [upL / 1.42, upB / 1.42, 2], [upL * 0.7, upB * 0.7, 1], [upL * 0.5, upB * 0.5, 1]]); const U = []; if (upp) U.push(upp);
    for (const [l, b, antal] of L) { if (U.length) break; const sp = N.o.slice(); for (let i = 0; i < antal; i++) { const r = emPlats(N, l, b, vink, 0.5, r => uppP(r, tv)); if (!r) break; U.push(r); N.ta(r, 0.5); } if (U.length < antal) { U.length = 0; N.o = sp; } }
    U.forEach((r, i) => { N.ta(r, 0.5); const ln = kran ? Math.max(...emRekt(r).map(p => emAv(p, malP))) : 0, dv = tv ? tv([r.x, r.y]) - r.B / 2 - R.vag / 2 : 0; lagg(i ? "upplag2" : "upplag", { x: r.x, y: r.y, L: r.L, B: r.B, rot: r.rot, namn: "Upplag" + (U.length > 1 ? " " + (i + 1) : ""), motiv: `${emTal(r.L * r.B)} m².${kran ? ` Hela ytan ligger inom ${emTal(ln)} m från kranen, som klarar ${emTal(emLast(kran.k, ln), 1)} ton där.` : ""}${dv < 6 && tv ? " Intill vägen, så att lastbilen lossar direkt." : tv ? ` ${emTal(Math.max(0, dv))} m från vägen.` : ""}` }); });
    const got = U.reduce((s, r) => s + r.L * r.B, 0); if (!U.length) varn.push("Upplaget får inte plats inom kranens räckvidd."); else if (got < upA * 0.95) varn.push(`Bara ${emTal(got)} av ${emTal(upA)} m² upplag får plats inom kranens räckvidd.`);
  }

  // Bodar
  if (nB) {
    const kor = D.filter(d => d.k.startsWith("kran")).map(d => [d.x, d.y, d.R]), under = r => kor.some(([x, y, q]) => emRekt(r).some(p => emAv(p, [x, y]) < q)), Up = D.filter(d => d.k.startsWith("upplag")), P = r => { const c = [r.x, r.y], k = N.k(...c); if (N.dh[k] < r.B / 2 + R.brand + 1) return null; if (Up.some(u => emAv(c, [u.x, u.y]) < (r.B + u.B) / 2 + R.brand)) return null; const v = tv ? tv(c) : 0, i = emAv(c, inne); return F.id === "gang" ? (under(r) ? 60 : 0) + i * 0.4 - Math.min(30, v) : F.id === "yta" ? i + N.dk[k] * 2 : i * 0.7 + (under(r) ? 12 : 0) + N.dk[k] * 0.6; };
    let r = null, van = 1; const forsok = bodF; r = egen("bodar", "Bodarna"); if (r) van = forsok[0][1];
    for (const [a, v] of forsok) { if (r) break; r = emPlats(N, a * 3, 8.4, vink.concat(Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI), 1, P); van = v; }
    if (r) { N.ta(r, 1, 6); const a = Math.round(r.L / 3), ov = under(r), c = [r.x, r.y]; lagg("bodar", { x: r.x, y: r.y, L: r.L, B: r.B, rot: r.rot, antal: nB, rad: a, van, under: ov, namn: `${nB} ${nB > 1 ? "bodar" : "bod"}`, motiv: `${nB} ${nB > 1 ? "bodar" : "bod"} för ${pers} personer (${R.persBod} per bod)${van > 1 ? `, i ${van} våningar` : ""}. ${emTal(emAv(c, inne))} m från infarten.${kran ? ov ? " Ligger inom kranens räckvidd: spärra svängen över bodarna." : " Utanför kranens räckvidd, inga laster går över dem." : ""}` });
      if (ov) varn.push(F.id === "gang" ? "Det finns ingen plats för bodarna utanför kranens räckvidd." : "Bodarna ligger inom kranens räckvidd. Spärra svängen över dem.");
      const nW = Math.max(1, Math.ceil(pers / R.persWc)), w = emPlats(N, nW * 1.5, 1.4, [r.rot], 0.3, q => emAv([q.x, q.y], c) + (tv && tv([q.x, q.y]) < 4 ? 5 : 0), 1); if (w) { N.ta(w, 0.3); lagg("wc", { x: w.x, y: w.y, L: w.L, B: w.B, rot: w.rot, antal: nW, namn: nW > 1 ? `${nW} toaletter` : "Toalett", motiv: `En per ${R.persWc} personer, ${emTal(emAv([w.x, w.y], c))} m från bodarna.` }); }
      if (F.id === "gang" && vag) { const s = [-1, 1].map(t => [g.q[0] + g.u[0] * t * (bredd / 2 + 1.5), g.q[1] + g.u[1] * t * (bredd / 2 + 1.5)]).sort((p, q) => emAv(p, c) - emAv(q, c)).find(p => { const k = N.k(p[0] + n[0] * 1.5, p[1] + n[1] * 1.5); return k >= 0 && N.o[k] !== 1; });
        if (s) { const i = [s[0] + n[0] * 1.2, s[1] + n[1] * 1.2], fri = k => !N.o[k] || N.o[k] === 6, kors = k => N.o[k] === 4; let P2 = N.vag(i, c, fri), kr = false; if (!P2) { P2 = N.vag(i, c, k => fri(k) || kors(k), k => kors(k) ? 6 : 0); kr = !!P2; } if (P2) { const m = Math.min(r.L, r.B) / 2 + 0.6, e = P2[P2.length - 2], l = emAv(e, c); if (l > m) P2[P2.length - 1] = [c[0] + (e[0] - c[0]) * m / l, c[1] + (e[1] - c[1]) * m / l]; lagg("gang", { P: [s, ...P2], B: 1.5, namn: "Gångväg", motiv: kr ? "Egen gångväg till bodarna. Korsar byggvägen på ett ställe, märk upp övergången." : `Egen gångväg till bodarna, ${emTal(emLangd(P2))} m, utan att korsa byggvägen.` }); lagg("ggrind", { x: s[0], y: s[1], L: 1.4, B: 0.2, rot: Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI, namn: "Grind för gående", motiv: "Skild från infarten, så att ingen går in bland fordonen." }); N.linje(P2, 1.5, 5); } } }
    } else varn.push(`${nB} bodar får inte plats, inte ens i tre våningar. Lägg dem utanför området.`);
  }
  // Avfall och samlingsplats
  { let r = egen("avfall", "Containrarna"); r = r || (vag && emPlats(N, 12.5, 2.4, vink.concat([hv + 45]), 0.5, q => { const vp = D.find(d => d.k === "vand"), d = Math.min(tv([q.x, q.y]), vp ? Math.max(3, emAv([q.x, q.y], [vp.x, vp.y]) - 6) : 1e9); return d > 12 || N.dh[N.k(q.x, q.y)] < R.brand + 1.2 ? null : d + emAv([q.x, q.y], inne) * 0.15; })); if (r) { N.ta(r, 0.5); lagg("avfall", { x: r.x, y: r.y, L: r.L, B: r.B, rot: r.rot, namn: "Avfall, två containrar", motiv: `${tv && tv([r.x, r.y]) > 22 ? "Långt från vägen, svårt att byta dem där." : "Intill vägen eller vändplanen, så att de kan bytas."} Minst ${R.brand} m från huset.` }); } else if (vag) varn.push("Ingen plats för avfallscontainrar intill vägen."); }
  { let r = egen("samling", "Samlingsplatsen"); r = r || emPlats(N, 6, 6, [hv], 0.5, q => { const c = [q.x, q.y]; return emAv(c, inne) * 0.6 + (kran && emAv(c, [kran.x, kran.y]) < kran.k.R + 4 ? 40 : 0) - Math.min(20, N.dh[N.k(...c)]) * 0.5; }); if (r) { N.ta(r, 0.3); const u = kran && emAv([r.x, r.y], [kran.x, kran.y]) < kran.k.R + 4; lagg("samling", { x: r.x, y: r.y, L: 6, B: 6, rot: r.rot, namn: "Samlingsplats", motiv: `Nära infarten, ${emTal(N.dh[N.k(r.x, r.y)])} m från huset${kran ? u ? ", men inom kranens räckvidd" : " och utanför kranens räckvidd" : ""}.` }); } }
  // Staket med öppning vid grindarna
  { const G = D.filter(d => d.k === "grind" || d.k === "ggrind"), a = area[g.i], S = []; const hal = G.map(q => { const t = emAv(a, [q.x, q.y]); return [t - q.L / 2, t + q.L / 2]; }).sort((x, y) => x[0] - y[0]), pt = t => [a[0] + g.u[0] * t, a[1] + g.u[1] * t]; const varv = []; for (let i = 1; i <= area.length; i++) varv.push(area[(g.i + i) % area.length]); S.push([pt(hal[hal.length - 1][1]), ...varv, pt(hal[0][0])]); for (let i = 1; i < hal.length; i++) if (hal[i][0] - hal[i - 1][1] > 0.3) S.push([pt(hal[i - 1][1]), pt(hal[i][0])]); lagg("staket", { S, H: 2, namn: "Staket", motiv: `${emTal(S.reduce((s, P) => s + emLangd(P), 0))} m runt arbetsområdet, 2 m högt.` }); }
  const tot = emYta(area) - hus.reduce((s, H) => s + emYta(H), 0), bod = D.find(d => d.k === "bodar"), ut = { id: F.id, namn: F.namn, kort: F.kort, delar: D, varn, matt: { fri: Math.round(100 * N.fri() / Math.max(1, tot)), vag: vag ? Math.round(emLangd(vag)) : 0, kran: kran ? kran.k.namn : "Ingen", gang: bod ? Math.round(emAv([bod.x, bod.y], inne)) : 0 } };
  ut.lagg = v => { ut.varn.unshift(...v); return ut; }; return ut;
}
/* inn: { area:[[x,y]…], hus:[[[x,y]…]…], infart:[x,y], pers, tyngst (ton), hojd (m), upplag (m²), kran:"auto"|"torn"|"mobil"|"ingen" }; last: { forslagsid: { del: {x,y,rot} } } */
function emForslag(inn, last = {}, bara) { return EM_FORSLAG.filter(F => !bara || F.id === bara).map(F => { const r = emEtt(inn, F, last[F.id] || {}); delete r.lagg; return r; }); }
if (typeof module !== "undefined") module.exports = { emForslag, emEtt, EM_FORSLAG, EM_REGLER, EM_KRANAR, emRekt, emIn, emAv, emSeg, emLast, emRadie, emTillVag, emHull, emYta, EmNat };
