/* Utrymningen i Visualisering: räkningen, i en egen tråd (sidan är lagesplan-visutr.js).
   1) utNat: modellens trianglar blir ett gångnät. Varje ruta i planet får de golv som går att stå på (fri höjd 1,8 m). Trappor och ramper kommer med av sig själva,
      eftersom rutor med liten höjdskillnad hänger ihop. Dörrblad räknas inte, så öppningen är fri.
   2) utFalt: kortaste tiden till en utgång från varje ruta. 3) utKor: varje person går för sig, håller avstånd till den framför och köar när det är trångt.
   Hela förloppet spelas in två gånger i sekunden, så att sidan kan spola fritt.
   Gånghastigheterna är riktvärdena i Boverkets BBRAD (BFS 2011:27, tabell 3): 1,5 m/s på plan mark, 0,6 uppför och 0,75 nedför trappa. Flödet genom en dörr är inställt mot ca 1,1 personer/s och meter. */
"use strict";
const UT_FRI = 1.8, UT_KLIV = 0.42, UT_STOR = 1e9;
const UT_TRAPPA = 1, UT_EGEN = 2, UT_UTE = 4, UT_MARK = 8, UT_SPARR = 16;
const UT_DX = [1, 1, 0, -1, -1, -1, 0, 1], UT_DY = [0, 1, 1, 1, 0, -1, -1, -1];

/* Listor som växer. */
class UtLista { constructor(T, n = 4096) { this.T = T; this.a = new T(n); this.n = 0; } push(v) { if (this.n === this.a.length) { const b = new this.T(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; } klar() { return this.a.subarray(0, this.n); } }
function utSlump(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---- 1. Gångnätet ---- */
function utGrid(b, marg, maxKol) {
  const w = b[2] - b[0] + marg * 2, d = b[3] - b[1] + marg * 2, cs = Math.max(0.15, Math.sqrt(w * d / maxKol));
  return { cs, x0: b[0] - marg - cs * 0.3713, y0: b[1] - marg - cs * 0.4391, nx: Math.ceil(w / cs) + 1, ny: Math.ceil(d / cs) + 1 };
}
/* Trianglarna blir stycken [z0, z1] per ruta, ett objekt i taget så att massiva delar fylls. */
function utSpann(G, delar, K) {
  const { cs, x0, y0, nx, ny } = G, S = { k: new UtLista(Int32Array, 1 << 16), a: new UtLista(Float32Array, 1 << 16), b: new UtLista(Float32Array, 1 << 16), t: new UtLista(Uint8Array, 1 << 16) }, trapp = { k: new UtLista(Int32Array), z: new UtLista(Float32Array) };
  const ZB = -2000, ut = (k, a, b, t) => { S.k.push(k); S.a.push(a); S.b.push(b); S.t.push(t); };
  let kors = new UtLista(Float64Array, 4096); const sk = new Map();
  /* Branta trianglar: alla rutor de nuddar, med höjden som hör till just den rutan. */
  const P = new Float64Array(64), Q = new Float64Array(64), R = new Float64Array(64);
  const klipp = (A, n, ax, v, tecken, U) => { let m = 0; for (let i = 0, j = n - 1; i < n; j = i++) { const di = tecken * (A[i * 3 + ax] - v), dj = tecken * (A[j * 3 + ax] - v); if ((di >= 0) !== (dj >= 0)) { const s = dj / (dj - di); for (let c = 0; c < 3; c++) U[m * 3 + c] = A[j * 3 + c] + (A[i * 3 + c] - A[j * 3 + c]) * s; m++; } if (di >= 0) { for (let c = 0; c < 3; c++) U[m * 3 + c] = A[i * 3 + c]; m++; } } return m; };
  const brant = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cs)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cs)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cs)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / cs));
    if (i1 < i0 || j1 < j0) return;
    for (let j = j0; j <= j1; j++) {
      P[0] = ax; P[1] = ay; P[2] = az; P[3] = bx; P[4] = by; P[5] = bz; P[6] = cx; P[7] = cy; P[8] = cz; let n = 3;
      if (j1 > j0) { n = klipp(P, n, 1, y0 + j * cs, 1, Q); n = klipp(Q, n, 1, y0 + (j + 1) * cs, -1, P); } if (n < 2) continue;
      let u0 = Infinity, u1 = -Infinity; for (let q = 0; q < n; q++) { if (P[q * 3] < u0) u0 = P[q * 3]; if (P[q * 3] > u1) u1 = P[q * 3]; }
      const a0 = Math.max(i0, Math.floor((u0 - x0) / cs)), a1 = Math.min(i1, Math.floor((u1 - x0) / cs));
      for (let i = a0; i <= a1; i++) { let m = klipp(P, n, 0, x0 + i * cs, 1, Q); m = klipp(Q, m, 0, x0 + (i + 1) * cs, -1, R); if (!m) continue; let z0 = Infinity, z1 = -Infinity; for (let q = 0; q < m; q++) { const z = R[q * 3 + 2]; if (z < z0) z0 = z; if (z > z1) z1 = z; } const k = j * nx + i, s = sk.get(k); if (!s) sk.set(k, [z0, z1]); else { if (z0 < s[0]) s[0] = z0; if (z1 > s[1]) s[1] = z1; } }
    }
  };
  /* Flacka trianglar: rutans mitt. */
  const flack = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-12) return;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / cs - 0.5)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cs - 0.5)), j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / cs - 0.5)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / cs - 0.5));
    for (let j = j0; j <= j1; j++) { const y = y0 + (j + 0.5) * cs; for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) * cs, u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D; if (u < 0 || v < 0 || u + v > 1) continue; const z = u * az + v * bz + (1 - u - v) * cz; kors.push((j * nx + i) * 4194304 + Math.round((z - ZB) * 1000)); } }
  };
  const slut = trappa => {
    if (kors.n) {
      const A = kors.klar().sort(); let i = 0;
      while (i < A.length) {
        const k = Math.floor(A[i] / 4194304), Z = []; while (i < A.length && Math.floor(A[i] / 4194304) === k) { const z = (A[i] - k * 4194304) / 1000 + ZB; i++; if (Z.length && z - Z[Z.length - 1] < 0.002) continue; Z.push(z); }
        if (Z.length % 2 === 0) for (let q = 0; q < Z.length; q += 2) ut(k, Z[q], Z[q + 1], 1); else for (const z of Z) ut(k, z - 0.04, z, 1);
        if (trappa) for (let q = Z.length % 2 ? 0 : 1; q < Z.length; q += Z.length % 2 ? 1 : 2) { trapp.k.push(k); trapp.z.push(Z[q]); }
      }
      kors.n = 0;
    }
    if (sk.size) { sk.forEach((s, k) => ut(k, s[0], s[1], 0)); sk.clear(); }
  };
  let nu = -1, nuT = false, raknat = 0;
  for (const d of delar) {
    const p = d.pos, X = d.idx, O = d.obj, F = d.trappa; nu = -1;
    for (let t = 0, n = X.length / 3; t < n; t++) {
      if (O[t] !== nu) { slut(nuT); nu = O[t]; nuT = !!F[nu]; }
      const a = X[t * 3] * 3, b = X[t * 3 + 1] * 3, c = X[t * 3 + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2], cx = p[c], cy = p[c + 1], cz = p[c + 2];
      const ux = (by - ay) * (cz - az) - (bz - az) * (cy - ay), uy = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), uz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = Math.sqrt(ux * ux + uy * uy + uz * uz); if (!(l > 1e-12)) continue;
      if (Math.abs(uz) / l > 0.6) flack(ax, ay, az, bx, by, bz, cx, cy, cz); else brant(ax, ay, az, bx, by, bz, cx, cy, cz);
      if ((++raknat & 262143) === 0 && K) K(raknat);
    }
    slut(nuT);
  }
  return { S, trapp };
}
/* Styckena slås ihop per ruta, och de ovansidor som går att stå på blir celler. */
function utCeller(G, sp, mark) {
  const N = G.nx * G.ny, S = sp.S, n = S.k.n, kk = S.k.a, st = new Int32Array(N + 1); for (let i = 0; i < n; i++) st[kk[i] + 1]++; for (let i = 0; i < N; i++) st[i + 1] += st[i];
  const plats = st.slice(0, N), ord = new Int32Array(n); for (let i = 0; i < n; i++) ord[plats[kk[i]]++] = i; const A = S.a.a, B = S.b.a, T = S.t.a, C = { k: new UtLista(Int32Array, 1 << 16), z: new UtLista(Float32Array, 1 << 16), tak: new UtLista(Float32Array, 1 << 16), f: new UtLista(Uint8Array, 1 << 16) };
  const cell = (k, z, tak, f) => { C.k.push(k); C.z.push(z); C.tak.push(tak); C.f.push(f); }, a = [], b = [], t = [], hs = new Int32Array(N + 1), ha = new UtLista(Float32Array, 1 << 16), hb = new UtLista(Float32Array, 1 << 16);
  for (let k = 0; k < N; k++) {
    const s = st[k], e = st[k + 1]; let m = 0;
    if (e > s) {
      for (let i = s + 1; i < e; i++) { const o = ord[i], z = A[o]; let j = i - 1; while (j >= s && A[ord[j]] > z) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = o; }
      for (let i = s; i < e; i++) { const o = ord[i], z0 = A[o], z1 = B[o], w = T[o];
        if (m && z0 <= b[m - 1] + 0.02) { if (z1 > b[m - 1] + 0.05) { t[m - 1] = w || (t[m - 1] && z1 - b[m - 1] <= 0.35) ? 1 : 0; b[m - 1] = z1; } else if (z1 > b[m - 1] - 0.05) { t[m - 1] |= w; if (z1 > b[m - 1]) b[m - 1] = z1; } }
        else { a[m] = z0; b[m] = z1; t[m] = w; if (m && !w && t[m - 1] && z1 - b[m - 1] <= 0.35) t[m] = 1; m++; } }
    }
    for (let i = 0; i < m; i++) { ha.push(a[i]); hb.push(b[i]); } hs[k + 1] = ha.n; let harMark = false;
    for (let i = 0; i < m; i++) { const tak = i + 1 < m ? a[i + 1] : UT_STOR; if (mark != null && a[i] < mark + 1.7 && b[i] > mark - 0.05) harMark = true; if (t[i] && tak - b[i] >= UT_FRI) { cell(k, b[i], tak, 0); if (mark != null && Math.abs(b[i] - mark) < 1.5) harMark = true; } }
    if (mark != null && !harMark) { let tak = UT_STOR; for (let i = 0; i < m; i++) if (a[i] >= mark + 1.7) { tak = a[i]; break; } cell(k, mark, tak, UT_MARK); }
  }
  utGlapp(G, C, hs, ha.a, hb.a); return C;
}
/* Smala glapp (upp till två rutor) mellan två golv på ungefär samma höjd går att kliva över: fogar, gallerdurk, öppna trappsteg. */
function utGlapp(G, C, hs, ha, hb) {
  const N = G.nx * G.ny, I = utIndex(C.k.klar(), N), n0 = C.k.n, E = [];
  const finns = (k, z) => { for (let q = I.s[k]; q < I.s[k + 1]; q++) if (Math.abs(C.z.a[I.o[q]] - z) < 0.3) return true; return false; }, tak = (k, z) => { let t = UT_STOR; for (let q = hs[k]; q < hs[k + 1]; q++) { if (hb[q] <= z + 0.12) continue; if (ha[q] < z + UT_FRI) return 0; t = Math.min(t, ha[q]); } return t; };
  for (let c = 0; c < n0; c++) { const k = C.k.a[c], i = k % G.nx, j = (k - i) / G.nx, z = C.z.a[c]; if (C.f.a[c] & UT_MARK) continue; for (let d = 0; d < 2; d++) { const st = d ? G.nx : 1, rum = d ? G.ny - 1 - j : G.nx - 1 - i; if (rum < 3 || finns(k + st, z)) continue; for (let m = 2; m <= 3; m++) { let e = -1; for (let q = I.s[k + st * m]; q < I.s[k + st * m + 1]; q++) if (Math.abs(C.z.a[I.o[q]] - z) <= UT_KLIV && !(C.f.a[I.o[q]] & UT_MARK)) { e = I.o[q]; break; } if (e < 0) continue; const h = C.z.a[e] - z; let fri = true; const L = []; for (let q = 1; q < m; q++) { const zz = z + h * q / m, t = tak(k + st * q, zz); if (!t || (q > 1 && finns(k + st * q, zz))) { fri = false; break; } L.push([k + st * q, zz, t]); } if (fri) E.push(...L); break; } } }
  const sett = new Set(); E.forEach(([k, z, t]) => { const y = k * 64 + Math.round(z * 2) % 64; if (sett.has(y)) return; sett.add(y); C.k.push(k); C.z.push(z); C.tak.push(t); C.f.push(0); });
}
/* Celler som läggs till för hand (trapptorn, utgång genom en vägg) eller av en trappa som går rakt genom ett bjälklag. */
function utTillagg(G, C, E) {
  const N = G.nx * G.ny; if (E.length) { const st = utIndex(C.k.klar(), N); for (const [k, z, f, tol] of E) { let har = -1; for (let q = st.s[k]; q < st.s[k + 1]; q++) { const c = st.o[q]; if (Math.abs(C.z.a[c] - z) < (tol == null ? 0.12 : tol)) { har = c; break; } } if (har >= 0) C.f.a[har] |= f; else { C.k.push(k); C.z.push(z); C.tak.push(UT_STOR); C.f.push(f); } } }
}
function utIndex(k, N) { const s = new Int32Array(N + 1); for (let i = 0; i < k.length; i++) s[k[i] + 1]++; for (let i = 0; i < N; i++) s[i + 1] += s[i]; const p = s.slice(0, N), o = new Int32Array(k.length); for (let i = 0; i < k.length; i++) o[p[k[i]]++] = i; return { s, o }; }
/* Färdigt nät: cellerna i ordning per ruta, med grannar åt åtta håll. */
function utLankar(G, C) {
  const N = G.nx * G.ny, k0 = C.k.klar(), I = utIndex(k0, N), n = k0.length, W = { G, n, s: I.s, k: new Int32Array(n), z: new Float32Array(n), tak: new Float32Array(n), f: new Uint8Array(n), g: new Int32Array(n * 8).fill(-1) };
  for (let i = 0; i < n; i++) { const o = I.o[i]; W.k[i] = k0[o]; W.z[i] = C.z.a[o]; W.tak[i] = C.tak.a[o]; W.f[i] = C.f.a[o]; }
  const { s, z, tak, f, g, k } = W, nx = G.nx, ny = G.ny;
  for (let c = 0; c < n; c++) { const i = k[c] % nx, j = (k[c] - i) / nx; for (let d = 0; d < 8; d += 2) { const a = i + UT_DX[d], b = j + UT_DY[d]; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const q = b * nx + a; let bast = -1, bd = 9; for (let e = s[q]; e < s[q + 1]; e++) { const h = Math.abs(z[e] - z[c]), eg = (f[e] | f[c]) & UT_EGEN; if (h > (eg ? 0.6 : UT_KLIV) || h >= bd) continue; if (!eg && Math.min(tak[e], tak[c]) - Math.max(z[e], z[c]) < 1.65) continue; bast = e; bd = h; } g[c * 8 + d] = bast; } }
  for (let c = 0; c < n; c++) for (let d = 0; d < 8; d += 2) { const e = g[c * 8 + d]; if (e >= 0 && g[e * 8 + (d ^ 4)] !== c) g[c * 8 + d] = -1; }
  for (let c = 0; c < n; c++) for (let d = 1; d < 8; d += 2) { const a = g[c * 8 + d - 1], b = g[c * 8 + ((d + 1) & 7)]; if (a >= 0 && b >= 0) { const e = g[a * 8 + ((d + 1) & 7)]; if (e >= 0 && e === g[b * 8 + d - 1]) g[c * 8 + d] = e; } }
  return W;
}
const utX = (W, c) => W.G.x0 + (W.k[c] % W.G.nx + 0.5) * W.G.cs, utY = (W, c) => W.G.y0 + (Math.floor(W.k[c] / W.G.nx) + 0.5) * W.G.cs;
function utKol(G, x, y) { const i = Math.floor((x - G.x0) / G.cs), j = Math.floor((y - G.y0) / G.cs); return i < 0 || j < 0 || i >= G.nx || j >= G.ny ? -1 : j * G.nx + i; }
/* Närmaste cell till en punkt, inom r meter i planet. */
function utNara(W, x, y, z, r = 0.6, dz = 0.8, krav = null) { const { cs } = W.G, m = Math.ceil(r / cs); let b = -1, bd = Infinity; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) * cs; if (d > r) continue; const k = utKol(W.G, x + i * cs, y + j * cs); if (k < 0) continue; for (let c = W.s[k]; c < W.s[k + 1]; c++) { const h = Math.abs(W.z[c] - z); if (h > dz || (krav && !krav(c))) continue; const v = d + h * 0.8; if (v < bd) { bd = v; b = c; } } } return b; }

/* Trappor: lutande stråk som tar sig minst en meter i höjd. */
function utTrappor(W) {
  const { n, g, z, f } = W, cs = W.G.cs, m = Math.max(1, Math.round(0.3 / cs)), T = new Uint8Array(n);
  for (let c = 0; c < n; c++) { if (f[c] & UT_TRAPPA) { T[c] = 1; continue; } for (let d = 0; d < 4; d += 2) { let a = c, b = c, i = 0, j = 0; while (i < m && g[a * 8 + d] >= 0) { a = g[a * 8 + d]; i++; } while (j < m && g[b * 8 + d + 4] >= 0) { b = g[b * 8 + d + 4]; j++; } if (i + j >= m && Math.abs(z[a] - z[b]) / ((i + j) * cs) > 0.3) { T[c] = 1; break; } } }
  const id = new Int32Array(n), lista = [null], ko = new Int32Array(n);
  for (let c = 0; c < n; c++) { if (!T[c] || id[c]) continue; let h = 0, t = 0, z0 = z[c], z1 = z[c], x = 0, y = 0; const nr = lista.length; id[c] = nr; ko[t++] = c; while (h < t) { const a = ko[h++]; if (z[a] < z0) z0 = z[a]; if (z[a] > z1) z1 = z[a]; x += utX(W, a); y += utY(W, a); for (let d = 0; d < 8; d++) { const e = g[a * 8 + d]; if (e >= 0 && T[e] && !id[e]) { id[e] = nr; ko[t++] = e; } } } if (z1 - z0 < 1) { for (let i = 0; i < t; i++) { id[ko[i]] = -1; } } else lista.push({ z0, z1, x: x / t, y: y / t, n: t }); }
  for (let c = 0; c < n; c++) if (id[c] < 0) id[c] = 0; for (let c = 0; c < n; c++) if (id[c]) f[c] |= UT_TRAPPA; else f[c] &= ~UT_TRAPPA;
  /* Samma trapphus: lopp som ligger ovanför varandra får samma nummer. */
  let nr = 0; lista.forEach(t => { if (t) t.torn = (W.torn || []).some(q => Math.hypot(q.x - t.x, q.y - t.y) < 2.4); }); lista.forEach((t, i) => { if (!t || t.torn) return; const o = lista.slice(1, i).find(u => u.nr && Math.hypot(u.x - t.x, u.y - t.y) < 4); t.nr = o ? o.nr : ++nr; }); nr++; lista.forEach(t => { if (t && t.torn) t.nr = nr; }); W.trappa = id; W.trappor = lista;
}
/* Ute: det som hänger ihop med kanten av området, i markhöjd och under bar himmel. */
function utUte(W, mark) {
  const { G, n, f, z, tak, g, k } = W, ko = new Int32Array(n); let h = 0, t = 0, tg = 0, tm = 0; for (let c = 0; c < n; c++) { f[c] &= ~UT_UTE; if (Math.abs(z[c] - mark) < 0.7 && tak[c] < UT_STOR) { if (f[c] & UT_MARK) tm++; else tg++; } }
  const golv = tg > tm * 0.5, ok = c => !(f[c] & UT_UTE) && !(f[c] & (UT_TRAPPA | UT_EGEN)) && Math.abs(z[c] - mark) < 2.5 && (tak[c] >= UT_STOR || (golv && (f[c] & UT_MARK)));
  for (let c = 0; c < n; c++) { const i = k[c] % G.nx, j = (k[c] - i) / G.nx; if ((i < 2 || j < 2 || i > G.nx - 3 || j > G.ny - 3) && ok(c)) { f[c] |= UT_UTE; ko[t++] = c; } }
  while (h < t) { const c = ko[h++]; for (let d = 0; d < 8; d += 2) { const e = g[c * 8 + d]; if (e >= 0 && ok(e)) { f[e] |= UT_UTE; ko[t++] = e; } } }
  /* Remsor under takfot, balkong och skärmtak hör till ute: allt som ligger inom två meter från bar himmel och slutar vid en dörr. */
  const m = Math.round(2 / G.cs), D = new Int16Array(n).fill(-1); let a = [], b = []; for (let i = 0; i < t; i++) for (let d = 0; d < 8; d += 2) { const e = g[ko[i] * 8 + d]; if (e >= 0 && !(f[e] & UT_UTE) && D[e] < 0) { D[e] = 0; a.push(e); } } for (let s = 1; s <= m && a.length; s++) { b = []; for (const c of a) for (let d = 0; d < 8; d += 2) { const e = g[c * 8 + d]; if (e >= 0 && D[e] < 0 && !(f[e] & UT_UTE)) { D[e] = s; b.push(e); } } a = b; }
  const sett = new Uint8Array(n); for (let c = 0; c < n; c++) { if (D[c] !== 0 || sett[c] || f[c] & (UT_UTE | UT_EGEN) || W.dorr[c]) continue; h = t = 0; sett[c] = 1; ko[t++] = c; let nara = true; while (h < t) { const x = ko[h++]; if (D[x] < 0 || f[x] & UT_TRAPPA) nara = false; for (let d = 0; d < 8; d += 2) { const e = g[x * 8 + d]; if (e >= 0 && !sett[e] && !(f[e] & (UT_UTE | UT_EGEN)) && !W.dorr[e]) { sett[e] = 1; ko[t++] = e; } } } if (nara) for (let i = 0; i < t; i++) f[ko[i]] |= UT_UTE; }
}
/* Sammanhängande delar: varje cell får ett nummer. */
function utDelar(W) { const { n, g } = W, D = new Int32Array(n).fill(-1), ko = new Int32Array(n), ut = []; for (let c = 0; c < n; c++) { if (D[c] >= 0) continue; let h = 0, t = 0; const nr = ut.length; let ute = false; D[c] = nr; ko[t++] = c; while (h < t) { const a = ko[h++]; if (W.f[a] & UT_UTE) ute = true; for (let d = 0; d < 8; d += 2) { const e = g[a * 8 + d]; if (e >= 0 && D[e] < 0) { D[e] = nr; ko[t++] = e; } } } ut.push({ n: t, ute }); } W.del = D; W.delar = ut; }
/* Utgångar: där man går från inne till ute. Rutor intill varandra blir en utgång. */
function utUtgangar(W, egna) {
  const { n, g, f } = W, id = new Int32Array(n), L = [null], E = []; for (let c = 0; c < n; c++) { if (!(f[c] & UT_UTE)) continue; for (let d = 0; d < 8; d++) { const e = g[c * 8 + d]; if (e >= 0 && !(f[e] & UT_UTE) && W.delar[W.del[e]].n * W.G.cs * W.G.cs > 4) { id[c] = -1; E.push(c); break; } } }
  for (const s of E) { if (id[s] !== -1) continue; const nr = L.length, ko = [s]; id[s] = nr; for (let h = 0; h < ko.length; h++) for (let d = 0; d < 8; d++) { const a = g[ko[h] * 8 + d]; if (a < 0) continue; if (id[a] === -1) { id[a] = nr; ko.push(a); } if (f[a] & UT_UTE) for (let q = 0; q < 8; q += 2) { const b = g[a * 8 + q]; if (b >= 0 && id[b] === -1) { id[b] = nr; ko.push(b); } } }
    let x = 0, y = 0, z = 0; ko.forEach(c => { x += utX(W, c); y += utY(W, c); z += W.z[c]; }); x /= ko.length; y /= ko.length; let m = ko[0], md = 1e9; ko.forEach(c => { const d = Math.hypot(utX(W, c) - x, utY(W, c) - y); if (d < md) { md = d; m = c; } });
    let nxr = 0, nyr = 0; ko.forEach(c => { for (let d = 0; d < 8; d += 2) { const e = g[c * 8 + d]; if (e >= 0 && !(f[e] & UT_UTE)) { nxr -= UT_DX[d]; nyr -= UT_DY[d]; } } }); const l = Math.hypot(nxr, nyr) || 1;
    if (ko.length * W.G.cs < 0.4) { ko.forEach(c => { id[c] = 0; }); continue; } L.push({ x: utX(W, m), y: utY(W, m), z: W.z[m], bredd: ko.length * W.G.cs, celler: ko, nx: nxr / l, ny: nyr / l, rak: l > ko.length * 0.75 && ko.length * W.G.cs < 6, egen: (egna || []).some(p => p.typ === "egen" && Math.hypot(p.x - x, p.y - y) < 2.5), antagen: (egna || []).some(p => p.typ === "antagen" && Math.hypot(p.x - x, p.y - y) < 2.5) }); }
  /* Det användaren lagt till numreras sist, så att de andra behåller sina nummer. */
  const T = W.torn || [], ny = u => u && (u.egen || T.some(t => Math.hypot(t.x - u.x, t.y - u.y) < 4)) ? 1 : 0, ord = L.map((u, i) => i).slice(1).sort((a, b) => ny(L[a]) - ny(L[b]) || a - b), nr = new Int32Array(L.length); ord.forEach((g, i) => { nr[g] = i + 1; }); for (let c = 0; c < n; c++) id[c] = id[c] > 0 ? nr[id[c]] : 0;
  W.utgang = id; W.utgangar = [null, ...ord.map(i => L[i])];
}
/* En fri väg rakt igenom det som står i vägen: skivor av golv i en korridor. */
function utKorridor(G, x0, y0, x1, y1, z0, z1, bredd) { const E = [], l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l, set = new Set(); for (let a = 0; a <= l; a += G.cs * 0.5) for (let b = -bredd / 2; b <= bredd / 2 + 1e-6; b += G.cs * 0.5) { const k = utKol(G, x0 + ux * a - uy * b, y0 + uy * a + ux * b); if (k < 0 || set.has(k)) continue; set.add(k); E.push([k, z0 + (z1 - z0) * a / l, UT_EGEN, 0.35]); } return E; }
/* Finns ingen väg ut ur modellen antas två utgångar i ytterväggen, en nära trappan och en så långt därifrån som möjligt. */
function utAntag(W, mark) {
  const { G, n, f, g, z } = W, A = W.delar.map((d, i) => ({ i, d, m: 0 })); for (let c = 0; c < n; c++) if (!(f[c] & UT_UTE) && Math.abs(z[c] - mark) < 0.9) A[W.del[c]].m++; const st = A.sort((a, b) => b.m - a.m)[0]; if (!st || st.d.ute || st.m * G.cs * G.cs < 6) return [];
  const K = [], max = Math.ceil(1 / G.cs); for (let c = 0; c < n; c++) { if (W.del[c] !== st.i || f[c] & (UT_UTE | UT_TRAPPA) || Math.abs(z[c] - mark) > 0.9) continue; for (let d = 0; d < 8; d += 2) { if (g[c * 8 + d] >= 0) continue; for (let q = 2; q <= max; q++) { const k = utKol(G, utX(W, c) + UT_DX[d] * q * G.cs, utY(W, c) + UT_DY[d] * q * G.cs); if (k < 0) break; let u = -1; for (let e = W.s[k]; e < W.s[k + 1]; e++) if (f[e] & UT_UTE && Math.abs(z[e] - z[c]) < 0.55) u = e; if (u >= 0) { K.push([c, u, d]); break; } } } }
  if (!K.length) return []; const T = W.trappor.filter(t => t && t.z0 < mark + 1.5), t = T.sort((a, b) => b.n - a.n)[0], mx = t ? t.x : K.reduce((s, q) => s + utX(W, q[0]), 0) / K.length, my = t ? t.y : K.reduce((s, q) => s + utY(W, q[0]), 0) / K.length, D = (q, x, y) => Math.hypot(utX(W, q[0]) - x, utY(W, q[0]) - y); let a = K[0], b = K[0]; for (const q of K) if (D(q, mx, my) < D(a, mx, my)) a = q; const ax = utX(W, a[0]), ay = utY(W, a[0]); for (const q of K) if (D(q, ax, ay) > D(b, ax, ay)) b = q;
  return (D(b, ax, ay) > 6 ? [a, b] : [a]).map(q => { const ux = UT_DX[q[2]], uy = UT_DY[q[2]], x0 = utX(W, q[0]) - ux * 0.3, y0 = utY(W, q[0]) - uy * 0.3, x1 = utX(W, q[1]) + ux * 0.2, y1 = utY(W, q[1]) + uy * 0.2; return { typ: "antagen", x: x1, y: y1, z: z[q[1]], E: utKorridor(G, x0, y0, x1, y1, z[q[0]], z[q[1]], 1.2) }; });
}
/* Trapptornet: två lopp per våning i en ruta på 4,4 × 2,6 m, och en brygga in till varje plan. Samma mått ritas i sidan. */
function utTorn(G, t, niva, mark) {
  const E = [], c = Math.cos(t.v || 0), s = Math.sin(t.v || 0), Z = [mark, ...niva.filter(z => z > mark + 1.5)], r = 4.2, set = m => { const L = []; for (let y = t.y - r; y <= t.y + r; y += G.cs) for (let x = t.x - r; x <= t.x + r; x += G.cs) { const k = utKol(G, x, y); if (k < 0) continue; const i = k % G.nx, j = (k - i) / G.nx, X = G.x0 + (i + 0.5) * G.cs - t.x, Y = G.y0 + (j + 0.5) * G.cs - t.y, u = X * c + Y * s, v = -X * s + Y * c; if (Math.abs(u) <= 2.2 + m && Math.abs(v) <= 1.3 + m) L.push([k, u, v]); } return L; };
  const inne = set(0), kring = set(1.3).filter(q => Math.abs(q[1]) > 2.2 || Math.abs(q[2]) > 1.3);
  for (let i = 0; i + 1 < Z.length; i++) { const a = Z[i], h = Z[i + 1] - a; for (const [k, u, v] of inne) { const p = Math.max(0, Math.min(1, (u + 1.2) / 2.4)); E.push([k, v < 0 ? a + h / 2 * p : a + h - h / 2 * p, UT_EGEN | UT_TRAPPA, 0.02]); } }
  for (const z of Z.slice(1)) for (const [k] of kring) E.push([k, z, UT_EGEN, 0.4]); return E;
}
/* Allt ihop. L är det som användaren har satt ut: egna utgångar, trapptorn, stängda utgångar, bränder och samlingsplats. */
function utNat(inp, L = {}, K) {
  const G = utGrid(inp.lada, 22, inp.maxKol || 900000), sp = inp.spann || (inp.spann = utSpann(G, inp.delar, K)); inp.delar = null; const mark = inp.mark, C0 = utCeller(G, sp, mark), E = [], ut = [];
  for (let i = 0; i < sp.trapp.k.n; i++) E.push([sp.trapp.k.a[i], sp.trapp.z.a[i], UT_EGEN | UT_TRAPPA, 0.12]);
  /* En trappa i modellen räknas som genomsläpplig bara där den annars tar i ett bjälklag: befintliga celler får inte flaggan för fria kliv. */
  const st = utIndex(C0.k.klar(), G.nx * G.ny), E1 = E.filter(([k, z]) => { for (let q = st.s[k]; q < st.s[k + 1]; q++) if (Math.abs(C0.z.a[st.o[q]] - z) < 0.35) return false; return true; }); utTillagg(G, C0, E1);
  (L.torn || []).forEach(t => {
    const T = utTorn(G, t, inp.niva, mark), H = new Map(); T.forEach(([k, z, f]) => { if (f & UT_TRAPPA) { const a = H.get(k); if (a) a.push(z); else H.set(k, [z]); } });
    for (let c = 0; c < C0.k.n; c++) { const a = H.get(C0.k.a[c]); if (a && a.some(z => z - C0.z.a[c] > 0.02 && z - C0.z.a[c] < UT_FRI)) C0.z.a[c] = -9999; }   // golvet under loppet är inte gångbart
    utTillagg(G, C0, T);
  });
  const lanka = () => { const W = utLankar(G, C0); W.torn = L.torn; return W; }; let W = lanka(); utTrappor(W); utDorrar(W, inp.dorrar || []); utUte(W, mark); utDelar(W); const B = [];
  (L.utgang || []).forEach(p => { const a = utNara(W, p.x, p.y, p.z, 2.5, 1, c => !(W.f[c] & UT_UTE)), b = utNara(W, p.x, p.y, p.z, 5, 1.2, c => !!(W.f[c] & UT_UTE)); if (a < 0 || b < 0) { ut.push(p); return; } const x0 = utX(W, a), y0 = utY(W, a), x1 = utX(W, b), y1 = utY(W, b), l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l; B.push({ typ: "egen", x: x1, y: y1, z: W.z[b], E: utKorridor(G, x0 - ux * 0.2, y0 - uy * 0.2, x1 + ux * 0.2, y1 + uy * 0.2, W.z[a], W.z[b], 1.2) }); });
  const om = () => { B.forEach(b => { if (b.E) { utTillagg(G, C0, b.E); b.E = null; } }); W = lanka(); utTrappor(W); utDorrar(W, inp.dorrar || []); utUte(W, mark); utDelar(W); }; if (B.length) om();
  utUtgangar(W, B); if (W.utgangar.length < 2) { const A = utAntag(W, mark); if (A.length) { B.push(...A); om(); utUtgangar(W, B); } }
  W.mark = mark; W.niva = inp.niva; W.utanfor = ut; utVaningar(W); utSparra(W, L); return W;
}
function utVaningar(W) { const N = W.niva, v = new Uint8Array(W.n); for (let c = 0; c < W.n; c++) { let i = 0; while (i + 1 < N.length && W.z[c] >= N[i + 1] - 0.5) i++; v[c] = i; } W.van = v; }
function utDorrar(W, D) { const id = new Int32Array(W.n), cs = W.G.cs; W.dorrar = [null]; D.forEach(d => { const r = Math.max(0.35, d.b / 2), m = Math.ceil(r / cs); let har = 0; const nr = W.dorrar.length; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { if (Math.hypot(i, j) * cs > r) continue; const k = utKol(W.G, d.x + i * cs, d.y + j * cs); if (k < 0) continue; for (let c = W.s[k]; c < W.s[k + 1]; c++) if (Math.abs(W.z[c] - d.z) < 0.5 && !id[c]) { id[c] = nr; har++; } } if (har) W.dorrar.push(d); }); W.dorr = id; }
/* Stängda utgångar och brand: cellerna går inte att beträda. Branden fyller rummet den står i, inte rummet bredvid. */
function utSparra(W, L) {
  const { f, g } = W; for (let c = 0; c < W.n; c++) f[c] &= ~UT_SPARR; W.utgangar.forEach(u => { if (!u) return; u.stangd = (L.stangd || []).some(p => Math.hypot(p.x - u.x, p.y - u.y) < 1.5); if (u.stangd) u.celler.forEach(c => { f[c] |= UT_SPARR; }); });
  (L.brand || []).forEach(p => { const s = utNara(W, p.x, p.y, p.z, 1, 1); if (s < 0) return; const ko = [s], sett = new Set(ko), r = p.r || 2.5; for (let h = 0; h < ko.length; h++) { f[ko[h]] |= UT_SPARR; for (let d = 0; d < 8; d += 2) { const e = g[ko[h] * 8 + d]; if (e >= 0 && !sett.has(e) && Math.hypot(utX(W, e) - p.x, utY(W, e) - p.y) < r) { sett.add(e); ko.push(e); } } } });
}

/* ---- 2. Tiden till målet ---- */
const UT_V = 1.5, UT_NED = 0.5, UT_UPP = 0.4;   // 0,75/1,5 och 0,6/1,5
function utHinder(W) { if (W.hind) return W.hind; const { n, g } = W, H = new Uint8Array(n); for (let c = 0; c < n; c++) for (let d = 0; d < 8; d++) if (g[c * 8 + d] < 0) { H[c] = 2; break; } for (let c = 0; c < n; c++) if (!H[c]) for (let d = 0; d < 8; d++) if (H[g[c * 8 + d]] === 2) { H[c] = 1; break; } return W.hind = H; }
/* Dijkstra med hinkar, i hundradels sekunder. port: väntetiden framför varje dörr, trappa och utgång. mal: cellerna man vill till. ute: får vägen gå utomhus? */
function utFalt(W, mal, ute, port) {
  const { n, g, f, z } = W, D = new Int32Array(n).fill(0x7fffffff), nasta = new Int32Array(n).fill(-1), H = utHinder(W), M = port ? 32768 : 4096, hink = Array.from({ length: M }, () => []), bas = W.G.cs / UT_V * 100; let kvar = 0;
  for (const c of mal) if (!(f[c] & UT_SPARR)) { D[c] = 0; hink[0].push(c); kvar++; }
  for (let d = 0; kvar > 0; d++) { const h = hink[d % M]; for (let i = 0; i < h.length; i++) { const c = h[i]; kvar--; if (D[c] !== d) continue; for (let q = 0; q < 8; q++) { const e = g[c * 8 + q]; if (e < 0 || f[e] & UT_SPARR || (!ute && f[e] & UT_UTE)) continue; let k = bas * (q & 1 ? 1.4142 : 1); if (f[e] & UT_TRAPPA) k /= z[e] > z[c] ? UT_NED : UT_UPP; k *= H[e] === 2 ? 1.6 : H[e] ? 1.2 : 1; if (port && port.id[c] && port.id[c] !== port.id[e]) k += port.vant[port.id[c]]; const v = d + Math.max(1, Math.min(M - 2, Math.round(k))); if (v < D[e]) { D[e] = v; nasta[e] = c; hink[v % M].push(e); kvar++; } } } h.length = 0; }
  return { D, nasta, sikt: new Int32Array(n).fill(-1) };
}
/* Rak väg mellan två celler, steg för steg genom grannarna. */
function utFri(W, a, b) { const nx = W.G.nx, x0 = W.k[a] % nx, y0 = Math.floor(W.k[a] / nx), x1 = W.k[b] % nx, y1 = Math.floor(W.k[b] / nx), m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2; let c = a, i = x0, j = y0; for (let q = 1; q <= m; q++) { const u = Math.round(x0 + (x1 - x0) * q / m), v = Math.round(y0 + (y1 - y0) * q / m); if (u === i && v === j) continue; const e = W.g[c * 8 + utRikt(u - i, v - j)]; if (e < 0 || W.f[e] & UT_SPARR) return false; c = e; i = u; j = v; } return c === b; }
const UT_R = [[5, 6, 7], [4, -1, 0], [3, 2, 1]], utRikt = (dx, dy) => UT_R[dy + 1][dx + 1];
function utSikte(W, F, c) { if (F.sikt[c] >= 0) return F.sikt[c]; let m = c, t = c; const max = Math.round((W.f[c] & UT_TRAPPA ? 0.6 : 1.6) / W.G.cs); for (let i = 0; i < max; i++) { t = F.nasta[t]; if (t < 0) break; if (i > 0 && !utFri(W, c, t)) break; m = t; } return F.sikt[c] = m; }

/* ---- 3. Folket ---- */
/* Dörrar, utgångar och trapplopp släpper igenom ett visst antal i sekunden: 1,1 per meter fri bredd, 1,0 i trappa. */
const UT_FLODE = 1.1, UT_FLODE_T = 1.0;
function utPortar(W) {
  const n = W.n, id = new Int32Array(n), L = [null], cs = W.G.cs, ny = b => { L.push({ takt: b, kvar: 1 }); return L.length - 1; };
  W.dorrar.forEach(d => { if (d) d.port = ny(Math.max(0.6, d.b - 0.1) * UT_FLODE); }); W.trappor.forEach(t => { if (t) t.port = ny(Math.max(0.6, Math.min(8, t.n * cs * cs / Math.max(0.5, (t.z1 - t.z0) / 0.6))) * UT_FLODE_T); }); W.utgangar.forEach(u => { if (u) u.port = ny(Math.max(0.6, u.bredd) * UT_FLODE); });
  for (let c = 0; c < n; c++) id[c] = W.utgang[c] > 0 ? W.utgangar[W.utgang[c]].port : W.trappa[c] ? W.trappor[W.trappa[c]].port : W.dorr[c] ? W.dorrar[W.dorr[c]].port : 0; return { id, L, sist: 0 };
}
const UT_VANTAR = 0, UT_GAR = 1, UT_KO = 2, UT_FAST = 3, UT_UTEST = 4, UT_INGEN = 5;
function utPlatser(W, takPlan) {
  const cs2 = W.G.cs * W.G.cs, stor = W.delar.map(d => d.n * cs2 > 8), P = W.niva.map(() => []); for (let c = 0; c < W.n; c++) { if (W.f[c] & (UT_UTE | UT_TRAPPA | UT_SPARR | UT_EGEN) || !stor[W.del[c]]) continue; const v = W.van[c]; if (Math.abs(W.z[c] - W.niva[v]) > 0.6 && !(v === 0 && W.f[c] & UT_MARK)) continue; if (W.dorr[c]) continue; P[v].push(c); } W.platser = P; W.ytor = P.map(p => p.length * cs2);
  /* Ett plan under bar himmel (yttertaket) har ingen på sig från början. */
  W.himmel = P.map(p => { let o = 0; p.forEach(c => { if (W.tak[c] >= UT_STOR) o++; }); return p.length ? o / p.length > 0.9 : false; }); void takPlan; return P;
}
function utKor(W, o, sand) {
  const rnd = utSlump(o.fro || 7), D0 = 0.1, P = W.platser, vikt = P.map((p, i) => (o.plan ? o.plan[i] : !W.himmel[i]) ? p.length : 0), sum = vikt.reduce((a, b) => a + b, 0), N = sum ? Math.min(o.antal, 4000) : 0, cs = W.G.cs;
  const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float32Array(N), C = new Int32Array(N), S = new Uint8Array(N), V0 = new Float32Array(N), ST = new Float32Array(N), SN = new Float32Array(N).fill(1), KO = new Float32Array(N), FRO = new Float32Array(N), UTT = new Float32Array(N).fill(-1), VAG = new Int16Array(N), HAL = new Float32Array(N), BD = new Float64Array(N), BT = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), BET = new Int32Array(N), DC = new Int32Array(N), DYN = new Uint8Array(N), START = new Uint8Array(N);
  const tagen = new Set(); let q = 0; for (let i = 0; i < N; i++) { while (true) { const r = rnd() * sum; let a = 0, v = 0; for (; v < vikt.length - 1; v++) { a += vikt[v]; if (r < a) break; } if (!vikt[v]) continue; const c = P[v][Math.floor(rnd() * P[v].length)], nyck = c; if (tagen.has(nyck) && q++ < N * 20) continue; tagen.add(nyck); for (let d = 0; d < 8 && q < N * 10; d++) if (W.g[c * 8 + d] >= 0) tagen.add(W.g[c * 8 + d]); C[i] = c; START[i] = v; break; } X[i] = utX(W, C[i]) + (rnd() - 0.5) * cs * 0.8; Y[i] = utY(W, C[i]) + (rnd() - 0.5) * cs * 0.8; Z[i] = W.z[C[i]]; const u1 = rnd(), u2 = rnd(); V0[i] = Math.max(0.8, Math.min(2.1, UT_V + 0.2 * Math.sqrt(-2 * Math.log(u1 + 1e-9)) * Math.cos(6.283 * u2))); FRO[i] = rnd(); ST[i] = (o.reaktion || 0) * (0.35 + 1.3 * rnd() * rnd() + 0.35 * rnd()); }
  /* Målen: utgångarna, och därefter samlingsplatsen. */
  const mal = []; W.utgangar.forEach(u => { if (u && !u.stangd) mal.push(...u.celler); }); let F0 = utFalt(W, mal, false), F1 = F0, FS = null, saml = o.saml; const oppna = W.utgangar.filter(u => u && !u.stangd);
  if (oppna.length && !saml) { const b = [...oppna].sort((a, c) => Math.min(c.bredd, 4) - Math.min(a.bredd, 4) || a.x - c.x)[0]; saml = { x: b.x + b.nx * 14, y: b.y + b.ny * 14, auto: true }; }
  if (saml) { const s = utNara(W, saml.x, saml.y, W.mark, 8, 2.5, c => !!(W.f[c] & UT_UTE)); if (s >= 0) { saml = { x: utX(W, s), y: utY(W, s), z: W.z[s], auto: saml.auto }; FS = utFalt(W, [s], true); } }
  for (let i = 0; i < N; i++) if (F0.D[C[i]] === 0x7fffffff) S[i] = UT_INGEN;
  const PO = utPortar(W), hs = 0.8, hnx = Math.ceil(W.G.nx * cs / hs) + 1, hny = Math.ceil(W.G.ny * cs / hs) + 1, hh = new Int32Array(hnx * hny).fill(-1), hn = new Int32Array(N), HK = new Int32Array(N), H = utHinder(W), ringR = 1 + Math.sqrt(N) * 0.42, anvant = new Uint32Array(W.n), trangt = new Uint32Array(W.n), kladd = [], per = oppna.map(() => 0), vanTom = W.niva.map(() => 0);
  const hash = i => HK[i] = Math.floor((Y[i] - W.G.y0) / hs) * hnx + Math.floor((X[i] - W.G.x0) / hs), in1 = i => { const k = hash(i); hn[i] = hh[k]; hh[k] = i; };
  let kvar = 0; for (let i = 0; i < N; i++) if (S[i] !== UT_INGEN) kvar++; const gar = kvar, RUT = 0.5, maxT = o.maxT || 3600; let t = 0, sista = 0, nastaRek = 0, efter = 0, nastaF = 12, fInt = 12, rutor = [], koer = [], sandT = 0, slutT = 0, rorT = 0, tick = 0; const x00 = W.G.x0 + W.G.nx * cs / 2, y00 = W.G.y0 + W.G.ny * cs / 2;
  const skicka = klar => { if (rutor.length || klar) { sand({ typ: "rutor", rutor, koer, t, kvar, gar }, rutor.map(r => r.buffer)); rutor = []; koer = []; } };
  const spela = () => {
    const r = new Int16Array(N * 4); for (let i = 0; i < N; i++) { r[i * 4] = Math.round((X[i] - x00) * 100); r[i * 4 + 1] = Math.round((Y[i] - y00) * 100); r[i * 4 + 2] = Math.round((Z[i] - W.mark) * 50); r[i * 4 + 3] = S[i]; } rutor.push(r);
    /* Var köar man? Följ vägen framåt till första dörr, trappa eller utgång. */
    const M = new Map(); for (let i = 0; i < N; i++) { if (S[i] !== UT_KO && S[i] !== UT_FAST) continue; const F = DYN[i] ? F1 : F0; let c = C[i], k = ""; for (let s = 0, m = Math.round(14 / cs); s < m && c >= 0; s++) { if (W.utgang[c] > 0) { k = "u" + W.utgang[c]; break; } if (W.trappa[c]) { k = "t" + W.trappor[W.trappa[c]].nr + ":" + W.van[c]; break; } if (W.dorr[c]) { k = "d" + W.dorr[c]; break; } c = F.nasta[c]; } if (!k) k = "p" + W.van[C[i]]; const a = M.get(k); if (a) { a[0]++; a[1] += X[i]; a[2] += Y[i]; if (a[0] % 3 === 1) a[3] = Z[i]; } else M.set(k, [1, X[i], Y[i], Z[i]]); } koer.push([...M].filter(e => e[1][0] > 2).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, a]) => [k, a[0], a[1] / a[0], a[2] / a[0], a[3]]));
  };
  while (t < maxT) {
    if (t >= nastaRek - 1e-6) { spela(); nastaRek += RUT; if (Date.now() - sandT > 180) { sandT = Date.now(); skicka(); } }
    if (!kvar) { if (!slutT) slutT = t; efter += D0; if (efter > 20) break; } else if (t - rorT > 150) break;
    if (t >= nastaF && kvar && oppna.length > 1) {
      /* Hur lång är kön framför varje port? Den som står långt bak byter väg om en annan går fortare. */
      const nP = PO.L.length, ant = new Int32Array(nP), langst = new Float32Array(nP).fill(1), pn = new Int32Array(N), pd = new Float32Array(N); for (let i = 0; i < N; i++) { if (S[i] === UT_INGEN || UTT[i] >= 0) continue; let c = C[i], p = 0, q = 0; const p0 = PO.id[c], F = DYN[i] ? F1 : F0; for (const m = Math.round(20 / cs); q < m && c >= 0; q++) { if (PO.id[c] && PO.id[c] !== p0) { p = PO.id[c]; break; } c = F.nasta[c]; } pn[i] = p; pd[i] = q * cs; if (p && (S[i] === UT_KO || S[i] === UT_FAST)) { ant[p]++; if (pd[i] > langst[p]) langst[p] = pd[i]; } }
      const vant = new Float32Array(nP); for (let p = 1; p < nP; p++) vant[p] = Math.min(30000, ant[p] / PO.L[p].takt * 100); const a = Date.now(); F1 = utFalt(W, mal, false, { id: PO.id, vant }); fInt = Math.max(10, Math.min(60, (Date.now() - a) / 8)); nastaF = t + fInt;
      for (let i = 0; i < N; i++) { if (S[i] === UT_INGEN || UTT[i] >= 0) continue; const c = C[i], egen = F0.D[c] + vant[pn[i]] * Math.min(1, pd[i] / langst[pn[i]]), ny = F1.D[c] + 800 < egen ? 1 : 0; if (ny !== DYN[i] && rnd() < 0.5) { DYN[i] = ny; BD[i] = 1e12; BT[i] = t; } }
    }
    for (let p = 1; p < PO.L.length; p++) { const a = PO.L[p]; a.kvar = Math.min(Math.max(1.2, a.takt * D0 * 2), a.kvar + a.takt * D0); }
    hh.fill(-1); for (let i = 0; i < N; i++) if (S[i] !== UT_INGEN && !HAL[i]) in1(i);
    for (let i = 0; i < N; i++) {
      if (S[i] === UT_INGEN || HAL[i] || t < ST[i]) continue; const lugn = KO[i] > 2 && UTT[i] < 0; if (lugn && (tick + i) % 3) continue; const DT = lugn ? D0 * 3 : D0, ute = UTT[i] >= 0, c = C[i], F = ute ? FS : DYN[i] ? F1 : F0; if (S[i] === UT_VANTAR) { S[i] = UT_GAR; BD[i] = 1e12; BT[i] = t; } if (!F) { HAL[i] = 1; continue; }
      const rakt = KO[i] > 4 && i % 2 === (tick >> 5) % 2, m = rakt && F.nasta[c] >= 0 ? F.nasta[c] : utSikte(W, F, c); let ex, ey; if (m === c) { ex = utX(W, c) - X[i]; ey = utY(W, c) - Y[i]; } else { const sp = H[c] || rakt ? 0 : (FRO[i] - 0.5) * 0.9; ex = utX(W, m) - X[i]; ey = utY(W, m) - Y[i]; const l0 = Math.hypot(ex, ey) || 1; ex += -ey / l0 * sp; ey += ex / l0 * sp; } let l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l; if (ute && FS && l < 0.4 && m === c) { HAL[i] = 1; continue; }
      /* Avståndet till den framför avgör farten (den som är närmast målet går alltid först, så att ingen låser någon annan), och de närmaste skjuter en åt sidan. */
      const LK = KO[i] > 20 ? 0.14 : KO[i] > 6 ? 0.24 : 0.32, pt = W.f[c] & UT_TRAPPA, dia = ute || (pt && LK > 0.28) ? 0.28 : LK; let rx = 0, ry = 0; const hx = Math.floor((X[i] - W.G.x0) / hs), hy = Math.floor((Y[i] - W.G.y0) / hs); kladd.length = 0;
      for (let b = Math.max(0, hy - 1); b <= Math.min(hny - 1, hy + 1); b++) for (let a = Math.max(0, hx - 1); a <= Math.min(hnx - 1, hx + 1); a++) for (let j = hh[b * hnx + a]; j >= 0; j = hn[j]) { if (j === i || Math.abs(Z[j] - Z[i]) > 0.9) continue; const dx = X[j] - X[i], dy = Y[j] - Y[i], d2 = dx * dx + dy * dy; if (d2 > 1.1) continue; const d = Math.sqrt(d2) || 0.01; if ((DC[j] < DC[i] || (DC[j] === DC[i] && j < i)) && VX[j] * ex + VY[j] * ey > -0.2) kladd.push(dx, dy, d); const s = 2.6 * Math.exp((dia - d) / 0.13); rx -= dx / d * s; ry -= dy / d * s; }
      const rl = Math.hypot(rx, ry); if (rl > 1.6) { rx *= 1.6 / rl; ry *= 1.6 / rl; } let gx = ex + rx, gy = ey + ry; if (KO[i] > 3) { const w = (rnd() - 0.5) * 1.6; gx += -ey * w; gy += ex * w; } l = Math.hypot(gx, gy) || 1; gx /= l; gy /= l;
      let s = 9; for (let a = 0; a < kladd.length; a += 3) { const dx = kladd[a], dy = kladd[a + 1], fr = gx * dx + gy * dy; if (fr <= 0 || Math.abs(gx * dy - gy * dx) > dia * 0.9) continue; if (kladd[a + 2] < s) s = kladd[a + 2]; }
      const tr = W.f[c] & UT_TRAPPA, v0 = V0[i] * (tr ? (W.z[m] <= W.z[c] ? UT_NED : UT_UPP) : 1); let v = Math.min(v0, Math.max(0, (s - dia) / (ute || pt ? 0.35 : 0.55)));
      let ax = X[i] + gx * v * DT, ay = Y[i] + gy * v * DT, e = utFlytt(W, c, ax, ay); if (e < 0) { e = utFlytt(W, c, ax, Y[i]); if (e >= 0) ay = Y[i]; else { e = utFlytt(W, c, X[i], ay); if (e >= 0) ax = X[i]; else { ax = X[i] + (utX(W, c) - X[i]) * 0.2; ay = Y[i] + (utY(W, c) - Y[i]) * 0.2; e = c; } } }
      /* Porten är full just nu: stå kvar framför den. */
      if (!ute && W.f[e] & UT_UTE && !(W.utgang[e] > 0)) { let q = c; for (let u = 0; u < 5 && q >= 0 && !(W.utgang[q] > 0); u++) q = F.nasta[q]; if (q >= 0 && W.utgang[q] > 0) { e = q; ax = utX(W, q); ay = utY(W, q); } else { ax = X[i]; ay = Y[i]; e = c; } } if (!ute && e !== c && PO.id[e] && PO.id[e] !== PO.id[c] && PO.id[e] !== BET[i]) { const p = PO.L[PO.id[e]]; if (p.kvar < 1) { ax = X[i]; ay = Y[i]; e = c; } else { p.kvar -= 1; PO.sist = t; BET[i] = PO.id[e]; } }
      VX[i] = ex; VY[i] = ey; DC[i] = F.D[e]; const gatt = Math.hypot(ax - X[i], ay - Y[i]) / DT; X[i] = ax; Y[i] = ay; if (e !== c) { C[i] = e; anvant[e]++; } Z[i] += (W.z[e] - Z[i]) * Math.min(1, DT * 7); SN[i] += (Math.min(1.2, gatt / v0) - SN[i]) * DT / 0.9;
      if (!ute) {
        if (SN[i] < 0.38) { KO[i] += DT; trangt[e]++; } else KO[i] = Math.max(0, KO[i] - DT * 4); if (F.D[e] < BD[i] - 30) { BD[i] = F.D[e]; BT[i] = t; } S[i] = t - BT[i] > 60 && t - PO.sist > 45 ? UT_FAST : KO[i] > 1.2 ? UT_KO : UT_GAR;
        if (W.utgang[e] > 0 || W.f[e] & UT_UTE) { UTT[i] = t; S[i] = UT_UTEST; VAG[i] = W.utgang[e]; rorT = t; kvar--; sista = t; if (t > vanTom[START[i]]) vanTom[START[i]] = t; KO[i] = 0; const u = oppna.findIndex(u => u === W.utgangar[VAG[i]]); if (u >= 0) per[u]++; }
      } else if (FS && saml && Math.hypot(ax - saml.x, ay - saml.y) < ringR * Math.sqrt(0.05 + 0.95 * FRO[i])) HAL[i] = 1;
    }
    t += D0; tick++;
  }
  spela(); skicka(true); const ytt = c => [utX(W, c), utY(W, c), W.z[c]];
  /* Kartorna: var man gått och var man stått still, utjämnade en gång över grannarna. */
  const karta = A => { const B = new Float32Array(W.n), c2 = Float32Array.from(A); for (let r = 0; r < 2; r++) { const F = r ? B.slice() : c2; for (let c = 0; c < W.n; c++) { let s = F[c] * 2, w = 2; for (let d = 0; d < 8; d++) { const e = W.g[c * 8 + d]; if (e >= 0) { s += F[e]; w++; } } B[c] = s / w; } } const L = new UtLista(Float32Array); let mx = 0; for (let c = 0; c < W.n; c++) if (B[c] > mx) mx = B[c]; for (let c = 0; c < W.n; c++) if (B[c] > Math.max(0.15, mx * 0.01)) { const [x, y, z] = ytt(c); L.push(x); L.push(y); L.push(z); L.push(B[c]); } return { a: L.klar().slice(), max: mx }; };
  const S1 = trangt.map(x => x / 10), st = karta(anvant), tj = karta(S1), van = W.niva.map((_, i) => ({ n: 0, ut: 0, tom: vanTom[i] })); for (let i = 0; i < N; i++) { van[START[i]].n++; if (UTT[i] >= 0) van[START[i]].ut++; }
  /* Gångvägen från varje utgång till samlingsplatsen. */
  const vagar = []; if (FS) W.utgangar.forEach((u, i) => { if (!u || u.stangd || !per[oppna.indexOf(u)]) return; let c = u.celler[u.celler.length >> 1]; const L = [ytt(c)]; for (let q = 0; q < 4000; q++) { const m = utSikte(W, FS, c); if (m === c || m < 0) break; c = m; L.push(ytt(c)); } if (L.length > 1) vagar.push(L); });
  const tider = Array.from(UTT).filter(x => x >= 0).sort((a, b) => a - b); sand({ typ: "klar", N, x00, y00, tid: sista, ut: tider.length, ingen: N - gar, fast: kvar, per: oppna.map((u, i) => ({ nr: W.utgangar.indexOf(u), n: per[i] })), van, tider: Float32Array.from(tider), strak: st, trangsel: tj, saml, vagar, median: tider[tider.length >> 1] || 0, start: START }, []);
}
/* Kan man gå från cell c till punkten? Svarar med den nya cellen, eller -1 om något är i vägen. */
function utFlytt(W, c, x, y) { const G = W.G, i = Math.floor((x - G.x0) / G.cs), j = Math.floor((y - G.y0) / G.cs), a = W.k[c] % G.nx, b = (W.k[c] - a) / G.nx, dx = i - a, dy = j - b; if (!dx && !dy) return c; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { const mx = G.x0 + (a + 0.5 + dx / 2) * G.cs, my = G.y0 + (b + 0.5 + dy / 2) * G.cs, m = Math.abs(dx) + Math.abs(dy) < 5 ? utFlytt1(W, c, Math.sign(dx), Math.sign(dy)) : -1; void mx; void my; return m < 0 ? -1 : utFlytt(W, m, x, y); } return utFlytt1(W, c, dx, dy); }
function utFlytt1(W, c, dx, dy) { const e = W.g[c * 8 + utRikt(dx, dy)]; return e < 0 || W.f[e] & UT_SPARR ? -1 : e; }

/* ---- 4. Prata med sidan ---- */
if (typeof self !== "undefined" && typeof module === "undefined") {
  let inp = null, W = null, L = {}, natK = "";
  const nat = () => { W = utNat(inp, L, n => self.postMessage({ typ: "steg", n })); utPlatser(W); const s = W.s.slice(), z = W.z.slice(), f = W.f.slice(); self.postMessage({ typ: "nat", G: W.G, s, z, f, mark: W.mark, ytor: W.ytor, himmel: W.himmel, celler: W.n, utanfor: W.utanfor.length, utgangar: W.utgangar.map(u => u && { x: u.x, y: u.y, z: u.z, bredd: u.bredd, nx: u.nx, ny: u.ny, rak: u.rak, stangd: u.stangd, egen: u.egen, antagen: u.antagen }), trappor: W.trappor.map(t => t && { x: t.x, y: t.y, z0: t.z0, z1: t.z1, nr: t.nr, torn: t.torn }), dorrar: W.dorrar.map(d => d && { namn: d.namn, x: d.x, y: d.y, z: d.z }) }, [s.buffer, z.buffer, f.buffer]); };
  self.onmessage = e => { const m = e.data; try { if (m.typ === "modell") { inp = m.inp; W = null; natK = ""; } if (m.L) L = m.L; const k = JSON.stringify([L.utgang, L.torn]); if (!W || k !== natK) { natK = k; nat(); } else { utSparra(W, L); utPlatser(W); self.postMessage({ typ: "utgangar", stangd: W.utgangar.map(u => u && u.stangd) }); } if (m.o) utKor(W, { ...m.o, saml: L.saml }, (d, t) => self.postMessage({ ...d, kor: m.kor }, t)); } catch (x) { self.postMessage({ typ: "fel", text: String(x && x.message || x) }); } };
}
if (typeof module !== "undefined") module.exports = { utNat, utPlatser, utKor, utFalt, utNara, utX, utY, UT_UTE, UT_TRAPPA };
