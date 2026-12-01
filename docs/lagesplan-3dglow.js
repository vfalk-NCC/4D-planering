/* 3D-vyn – Lysande stråk (Victor 2026-11-28: "en tjock lysande linje med glow som jag kan rita med i 3D-editorn om jag vill markera ut vägar mm i modellen,
   den ska gå att exportera som IFC och gå att göra om till pilar som visar riktning").

   Mät → Stråk: tryck ut linjen punkt för punkt (fäster mot punktmoln, modell och mark som övriga mått). Enter eller sista punkten igen öppnar panelen.
   Panelen: stil (Neonrör, Lysande band, Pilkedja, Korridor, Streckat), färg, bredd, glow, pilstorlek, avstånd, mjukhet, riktning, slutpil och "pilar längs linjen".
   Skapa: stråket blir ett vanligt objekt (stängt nät) som kan flyttas, färgas, döljas och exporteras till IFC med riktig geometri och färg.
   Glow är en visningseffekt i editorn (additiva ljusskal runt formen) och följer inte med till IFC – bara själva formen och färgen.
   Stråket kan öppnas igen (✎ Redigera stråket) och göras om, t.ex. från rör till pilkedja. */

const l3glow = { cur: null, seq: 0, kbd: null, last: null };
const L3GW_COLORS = ["#22d3ee", "#4ade80", "#facc15", "#3b82f6", "#e879f9", "#f87171", "#ffffff"];
const L3GW_STYLES = { tube: "Neonrör", band: "Lysande band", arrows: "Pilkedja", corridor: "Vägkorridor", dashed: "Streckat stråk" };
const L3GW_DEF = { style: "tube", color: "#22d3ee", width: 0.5, glow: 60, arrowSize: 2, gap: 4, smooth: 2, dir: "fwd", endArrow: true, arrowsOn: false, glowOn: true, lift: 0.1, thick: 0.2, round: true };
const l3gwStyleDef = { tube: { width: 0.5, gap: 4 }, band: { width: 2.5, gap: 4 }, arrows: { width: 1, gap: 3, arrowSize: 2 }, corridor: { width: 4, gap: 8, arrowSize: 1.6 }, dashed: { width: 1.2, gap: 1.4 } };

/* ---- geometri ---- */
/* Mjuka böjar: Chaikin-förfining (n varv) och därefter jämna steg längs linjen. */
function l3gwPath(pts, smooth, step) {
  let P = pts.map(p => p.slice(0, 3));
  for (let k = 0; k < Math.round(smooth); k++) { if (P.length < 3) break; const Q = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1], 0.75 * a[2] + 0.25 * b[2]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1], 0.25 * a[2] + 0.75 * b[2]]); } Q.push(P[P.length - 1]); P = Q; }
  const out = [P[0]]; let carry = 0;
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (L < 1e-9) continue; let d = step - carry; while (d <= L) { const t = d / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); d += step; } carry = L - (d - step); }
  const last = P[P.length - 1], e = out[out.length - 1]; if (Math.hypot(last[0] - e[0], last[1] - e[1], last[2] - e[2]) > 1e-3) out.push(last.slice());
  return out;
}
const l3gwLen = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); return s; };
/* Punkt och riktning (vågrät) på sträckan s längs linjen. */
function l3gwAt(P, s) {
  let acc = 0; for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); if (acc + L >= s || i === P.length - 1) { const t = L > 1e-9 ? Math.max(0, Math.min(1, (s - acc) / L)) : 0, a = P[i - 1], b = P[i]; let dx = b[0] - a[0], dy = b[1] - a[1]; const h = Math.hypot(dx, dy) || 1; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, dx: dx / h, dy: dy / h }; } acc += L; }
  const a = P[0]; return { x: a[0], y: a[1], z: a[2], dx: 1, dy: 0 };
}
/* Mesh-byggare: sluten prisma över en konvex polygon (2D) mellan z0 och z1, och rör längs en bana. */
function l3gwMesh() { return { pos: [], idx: [] }; }
/* Triangulering av valfri (även konkav) polygon, alla trianglar moturs sedda uppifrån. */
function l3gwCap(poly) { const tr = THREE.ShapeUtils.triangulateShape(poly.map(q => new THREE.Vector2(q[0], q[1])), []); return tr.map(t => { const a = poly[t[0]], b = poly[t[1]], c = poly[t[2]]; return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0 ? [t[0], t[2], t[1]] : t; }); }
let l3gwRoundR = 0, l3gwOut = 0;   // l3gwOut > 0: alla prismor förskjuts utåt (glow-skal)   // > 0: runda kanter (radie) på alla prismor tills bygget är klart
function l3gwPrism(M, poly, z0, z1) {
  if (l3gwOut > 0) { let A = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length]; A += a[0] * c[1] - c[0] * a[1]; } if (A < 0) poly = poly.slice().reverse(); poly = l3gwOutset(poly, l3gwOut); }
  if (l3gwRoundR > 0 && z1 - z0 > 1e-4) return l3gwRoundPrism(M, poly, z0, z1, Math.min(l3gwRoundR, (z1 - z0) / 2));
  const n = poly.length, b = M.pos.length / 3; poly.forEach(q => M.pos.push(q[0], q[1], z0)); poly.forEach(q => M.pos.push(q[0], q[1], z1));
  { let A = 0; for (let i = 0; i < n; i++) { const a = poly[i], c = poly[(i + 1) % n]; A += a[0] * c[1] - c[0] * a[1]; } const cw = A < 0; l3gwCap(poly).forEach(t => { M.idx.push(b + n + t[0], b + n + t[1], b + n + t[2]); M.idx.push(b + t[0], b + t[2], b + t[1]); }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; cw ? M.idx.push(b + i, b + n + j, b + j, b + i, b + n + i, b + n + j) : M.idx.push(b + i, b + j, b + n + j, b + i, b + n + j, b + n + i); } }
}
/* Konvex polygon inåt d (raka kanter förskjutna d, hörn i bisektrisen). */
function l3gwInset(poly, d) { const n = poly.length; return poly.map((q, i) => { const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n]; let e1x = q[0] - a[0], e1y = q[1] - a[1], e2x = b[0] - q[0], e2y = b[1] - q[1]; const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2; const n1 = [-e1y, e1x], n2 = [-e2y, e2x], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; let vx = (n1[0] + n2[0]) / Math.max(0.2, k) * d, vy = (n1[1] + n2[1]) / Math.max(0.2, k) * d; const vl = Math.hypot(vx, vy), mx = Math.abs(d) * 1.25; if (vl > mx) { vx *= mx / vl; vy *= mx / vl; } return [q[0] + vx, q[1] + vy]; }); }
/* Förskjuter en moturs polygon utåt d med rundade hörn (cirkelbåge runt varje utåtvänt hörn, hörnspets inåt vid inåtvända hörn). */
function l3gwOutset(poly, d) {
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i + n - 1) % n], q = poly[i], b = poly[(i + 1) % n]; let e1x = q[0] - a[0], e1y = q[1] - a[1], e2x = b[0] - q[0], e2y = b[1] - q[1]; const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
    const n1 = [e1y, -e1x], n2 = [e2y, -e2x], cr = e1x * e2y - e1y * e2x;
    if (cr > 1e-6) { const a1 = Math.atan2(n1[1], n1[0]), da = Math.atan2(cr, e1x * e2x + e1y * e2y), st = Math.max(2, Math.ceil(Math.abs(da) / (Math.PI / 9))); for (let k = 0; k <= st; k++) { const an = a1 + da * k / st; out.push([q[0] + Math.cos(an) * d, q[1] + Math.sin(an) * d]); } }
    else { const k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; let vx = (n1[0] + n2[0]) / Math.max(0.2, k) * d, vy = (n1[1] + n2[1]) / Math.max(0.2, k) * d; const vl = Math.hypot(vx, vy), mx = d * 1.6; if (vl > mx) { vx *= mx / vl; vy *= mx / vl; } out.push([q[0] + vx, q[1] + vy]); }
  }
  return out;
}
/* Prisma med rundade över- och underkanter: ringar som krymper in mot kanten (kvartscirkel), skarvlöst i sidled. */
function l3gwRoundPrism(M, poly, z0, z1, r) {
  let A = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A < 0) poly = poly.slice().reverse();
  let minE = 1e9; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; minE = Math.min(minE, Math.hypot(b[0] - a[0], b[1] - a[1])); }
  r = Math.min(r, minE * 0.3); const N = 4, rings = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; rings.push([l3gwInset(poly, r * (1 - Math.sin(a))), z0 + r * (1 - Math.cos(a))]); }
  for (let i = N; i >= 0; i--) { const a = i / N * Math.PI / 2; rings.push([l3gwInset(poly, r * (1 - Math.sin(a))), z1 - r * (1 - Math.cos(a))]); }
  const n = poly.length, b = M.pos.length / 3; rings.forEach(([P, z]) => P.forEach(q => M.pos.push(q[0], q[1], z)));
  { const t = b + (rings.length - 1) * n; l3gwCap(rings[0][0]).forEach(tr => { M.idx.push(b + tr[0], b + tr[2], b + tr[1]); M.idx.push(t + tr[0], t + tr[1], t + tr[2]); }); }
  for (let ri = 0; ri + 1 < rings.length; ri++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a0 = b + ri * n + i, a1 = b + ri * n + j, c0 = b + (ri + 1) * n + i, c1 = b + (ri + 1) * n + j; M.idx.push(a0, a1, c1, a0, c1, c0); }
}
/* Band med rundad profil (rundad rektangel) som sveps längs banan. */
function l3gwProfileSweep(M, P, halfW, th, lift, r) {
  r = Math.max(0.001, Math.min(r, th / 2, halfW * 0.9)); const prof = [], arc = (cx, cu, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + k / 4 * Math.PI / 2; prof.push([cx + Math.cos(a) * r, cu + Math.sin(a) * r]); } };
  arc(halfW - r, r, -Math.PI / 2); arc(halfW - r, th - r, 0); arc(-halfW + r, th - r, Math.PI / 2); arc(-halfW + r, r, Math.PI);
  const rings = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const h = Math.hypot(dx, dy) || 1; dx /= h; dy /= h; return prof.map(([sd, up]) => [q[0] - dy * sd, q[1] + dx * sd, q[2] + lift + up]); });
  const m = prof.length, b0 = M.pos.length / 3; rings.forEach(R => R.forEach(q => M.pos.push(q[0], q[1], q[2])));
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < m; k++) { const k2 = (k + 1) % m, a = b0 + i * m + k, b = b0 + i * m + k2, c = b0 + (i + 1) * m + k2, d = b0 + (i + 1) * m + k; M.idx.push(a, c, b, a, d, c); }
  const cap = (i, rev) => { for (let k = 1; k + 1 < m; k++) { const a = b0 + i * m, b = b0 + i * m + k, c = b0 + i * m + k + 1; rev ? M.idx.push(a, c, b) : M.idx.push(a, b, c); } };
  cap(0, true); cap(rings.length - 1, false);
}
function l3gwTube(M, P, r, seg) {
  seg = seg || 10; const rings = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let sx = -ty, sy = tx, sz = 0; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;   // sida (vågrät)
    const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;   // upp = T × S
    const ring = []; for (let k = 0; k < seg; k++) { const an = k / seg * Math.PI * 2, c = Math.cos(an) * r, s = Math.sin(an) * r; ring.push([P[i][0] + sx * c + ux * s, P[i][1] + sy * c + uy * s, P[i][2] + sz * c + uz * s]); }
    rings.push(ring);
  }
  const base = M.pos.length / 3; rings.forEach(R => R.forEach(q => M.pos.push(q[0], q[1], q[2])));
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg, a = base + i * seg + k, b = base + i * seg + k2, c = base + (i + 1) * seg + k2, d = base + (i + 1) * seg + k; M.idx.push(a, b, c, a, c, d); }
  const cap = (i, rev) => { const ci = M.pos.length / 3, c = P[i]; M.pos.push(c[0], c[1], c[2]); for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg, a = base + i * seg + k, b = base + i * seg + k2; rev ? M.idx.push(ci, b, a) : M.idx.push(ci, a, b); } };
  cap(0, false); cap(rings.length - 1, true);
}
/* Kon (slutpil på röret): bas vid p, spets i riktning d (enhetsvektor). */
function l3gwCone(M, p, d, r, len, seg) {
  seg = seg || 12; let sx = -d[1], sy = d[0]; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl; const ux = d[1] * 0 - d[2] * sy, uy = d[2] * sx - d[0] * 0, uz = d[0] * sy - d[1] * sx;
  const b = M.pos.length / 3; M.pos.push(p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len, p[0], p[1], p[2]);
  for (let k = 0; k < seg; k++) { const an = k / seg * Math.PI * 2, c = Math.cos(an) * r, s = Math.sin(an) * r; M.pos.push(p[0] + sx * c + ux * s, p[1] + sy * c + uy * s, p[2] + uz * s); }
  for (let k = 0; k < seg; k++) { const a = b + 2 + k, c = b + 2 + (k + 1) % seg; M.idx.push(b, c, a); M.idx.push(b + 1, a, c); }
}
/* Platt band längs banan (stängd prisma): bredd w, tjocklek th, underkant z + lift. */
function l3gwRibbon(M, P, halfW, th, lift, off) {
  off = off || 0; const L = [], R = [];
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const h = Math.hypot(dx, dy) || 1; dx /= h; dy /= h; const sx = -dy, sy = dx; L.push([P[i][0] + sx * (halfW + off), P[i][1] + sy * (halfW + off), P[i][2] + lift]); R.push([P[i][0] - sx * (halfW - off), P[i][1] - sy * (halfW - off), P[i][2] + lift]); }
  const b0 = M.pos.length / 3, n = P.length; [L, R].forEach(A => A.forEach(q => M.pos.push(q[0], q[1], q[2]))); [L, R].forEach(A => A.forEach(q => M.pos.push(q[0], q[1], q[2] + th)));
  const iL = i => b0 + i, iR = i => b0 + n + i, tL = i => b0 + 2 * n + i, tR = i => b0 + 3 * n + i;
  for (let i = 0; i + 1 < n; i++) { M.idx.push(tL(i), tR(i), tR(i + 1), tL(i), tR(i + 1), tL(i + 1)); M.idx.push(iL(i), iR(i + 1), iR(i), iL(i), iL(i + 1), iR(i + 1)); M.idx.push(iL(i), tL(i + 1), tL(i), iL(i), iL(i + 1), tL(i + 1)); M.idx.push(iR(i), tR(i), tR(i + 1), iR(i), tR(i + 1), iR(i + 1)); }
  M.idx.push(iL(0), tL(0), tR(0), iL(0), tR(0), iR(0)); M.idx.push(iL(n - 1), iR(n - 1), tR(n - 1), iL(n - 1), tR(n - 1), tL(n - 1));
}
/* Platt pil i planet: spets mot (dx,dy), längd len, bredd wid. */
function l3gwFlatArrow(M, x, y, z, dx, dy, len, wid, th) {
  const sx = -dy, sy = dx, P = (f, s) => [x + dx * f + sx * s, y + dy * f + sy * s], hl = len * 0.45, sw = wid * 0.18;
  l3gwPrism(M, [P(-len / 2, -sw), P(len / 2 - hl, -sw), P(len / 2 - hl, -wid / 2), P(len / 2, 0), P(len / 2 - hl, wid / 2), P(len / 2 - hl, sw), P(-len / 2, sw)], z, z + th);   // en enda pil (skaft + huvud)
}
/* Stadionform (rundade ändar, som en kapsel sedd uppifrån), extruderad till tjocklek th. */
function l3gwStadium(M, x, y, z, dx, dy, len, wid, th) { const sx = -dy, sy = dx, r = Math.min(wid / 2, len / 2), P = (f, s) => [x + dx * f + sx * s, y + dy * f + sy * s], poly = [], n = 7;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; poly.push(P(len / 2 - r + Math.cos(a) * r, Math.sin(a) * wid / 2)); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; poly.push(P(-len / 2 + r + Math.cos(a) * r, Math.sin(a) * wid / 2)); }
  l3gwPrism(M, poly, z, z + th); }
function l3gwOffset(P, off) { return P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const h = Math.hypot(dx, dy) || 1; return [q[0] - dy / h * off, q[1] + dx / h * off, q[2]]; }); }
function l3gwFlatRect(M, x, y, z, dx, dy, len, wid, th) { const sx = -dy, sy = dx, P = (f, s) => [x + dx * f + sx * s, y + dy * f + sy * s]; l3gwPrism(M, [P(-len / 2, -wid / 2), P(len / 2, -wid / 2), P(len / 2, wid / 2), P(-len / 2, wid / 2)], z, z + th); }
/* Hela stråket som ett nät (positioner relativt org, index). grow>1 ger ett större skal till glow. */
function l3gwBuild(src, org, grow) {
  grow = grow || 1; const M = l3gwMesh(), st = src.style, W = Math.max(0.05, Number(src.width) || 0.5), AS = Math.max(0.2, Number(src.arrowSize) || 2), GAP = Math.max(0.3, Number(src.gap) || 4), LIFT = Math.max(0, Number(src.lift) || 0), TH = Math.max(0.01, Number(src.thick) || 0.2) * (1 + (grow - 1) * 0.6), RND = src.round !== false;
  const GS = st === "tube" ? grow : 1, U = Math.max(0.08, Math.min(0.6, (st === "arrows" || st === "corridor" ? 0.1 * AS : 0.2 * W))), OUT = grow > 1 && st !== "tube" ? (grow - 1) * U * 2 : 0;   // glow på platta former: förskjuten kontur (inte förstorad kopia)
  l3gwRoundR = RND && st !== "tube" && grow <= 1 ? TH / 2 : 0; l3gwOut = OUT;
  const abs = src.pts.map(p => [p[0] - org[0], p[1] - org[1], p[2] - org[2]]);
  const step = Math.max(0.25, Math.min(1, W / 2 * (st === "tube" ? 1 : 2)));
  let P = l3gwPath(abs, src.smooth, step); if (P.length < 2) { l3gwRoundR = 0; l3gwOut = 0; return M; }
  const fwd = src.dir !== "rev", both = src.dir === "both", Ltot = l3gwLen(P);
  const arrowsAlong = (off, rev, z0, size, alt) => { let k = 0; for (let s = GAP / 2; s < Ltot - size * 0.3; s += GAP, k++) { const q = l3gwAt(P, s), flip = rev !== (alt && k % 2 === 1), sg = flip ? -1 : 1, sx = -q.dy, sy = q.dx; l3gwFlatArrow(M, q.x + sx * off, q.y + sy * off, q.z + z0, q.dx * sg, q.dy * sg, size * GS, size * 0.75 * GS, TH); } };
  const endArrow = (z0, len, wid) => { const ends = []; if (fwd || both) ends.push(["end", 1]); if (!fwd || both) ends.push(["start", -1]); ends.forEach(([w, sg]) => { const q = l3gwAt(P, w === "end" ? Ltot : 0); l3gwFlatArrow(M, q.x, q.y, q.z + z0, q.dx * sg, q.dy * sg, len, wid, TH); }); };
  if (st === "tube") {
    const r = W / 2 * GS; let Q = P; const cl = W * 3, doEnd = src.endArrow !== false;
    if (doEnd) { let s0 = 0, s1 = Ltot; if (fwd || both) s1 = Math.max(Ltot * 0.5, Ltot - cl); if (!fwd || both) s0 = Math.min(Ltot * 0.5, cl); const a = l3gwAt(P, s0), b = l3gwAt(P, s1); Q = [[a.x, a.y, a.z]]; for (let s = s0 + step; s < s1; s += step) { const q = l3gwAt(P, s); Q.push([q.x, q.y, q.z]); } Q.push([b.x, b.y, b.z]); }
    Q = Q.map(p => [p[0], p[1], p[2] + LIFT + W / 2]); l3gwTube(M, Q, r, 10);
    if (doEnd) { const ends = []; if (fwd || both) ends.push(1); if (!fwd || both) ends.push(-1); ends.forEach(sg => { const q = l3gwAt(P, sg > 0 ? Ltot - cl : cl), base = [q.x, q.y, q.z + LIFT + W / 2]; l3gwCone(M, base, [q.dx * sg, q.dy * sg, 0], r * 2.4, cl, 14); }); }
  } else if (st === "band") {
    const doEnd = src.endArrow !== false, hl = W * 1.3; let Q = P;
    if (doEnd) { const s0 = !fwd || both ? hl : 0, s1 = fwd || both ? Ltot - hl : Ltot; if (s1 > s0 + step) { Q = [[...(l3gwPt(P, s0))]]; for (let s = s0 + step; s < s1; s += step) Q.push(l3gwPt(P, s)); Q.push(l3gwPt(P, s1)); } }
    if (RND) l3gwProfileSweep(M, Q, W / 2 * GS + OUT, TH, LIFT, TH / 2); else l3gwRibbon(M, Q, W / 2 * GS + OUT, TH, LIFT); if (doEnd) endArrow(LIFT, hl * GS * 1.15, W * 1.7 * GS);
  } else if (st === "arrows") {
    arrowsAlong(0, !fwd, LIFT, AS, both);
  } else if (st === "corridor") {
    if (RND) { const r = Math.max(0.06, TH / 2) + OUT; [W / 2, -W / 2].forEach(o => l3gwTube(M, l3gwOffset(P, o).map(q => [q[0], q[1], q[2] + LIFT + r]), r, 8)); } else { const e = Math.max(0.12, TH) * GS + 2 * OUT; l3gwRibbon(M, P, e / 2, TH, LIFT, W / 2); l3gwRibbon(M, P, e / 2, TH, LIFT, -W / 2); }
    if (both) { arrowsAlong(W / 4, false, LIFT, AS, false); arrowsAlong(-W / 4, true, LIFT, AS, false); } else arrowsAlong(0, !fwd, LIFT, AS, false);
  } else if (st === "dashed") {
    const dl = Math.max(0.5, W * 2.2); let s = 0; const stop = (src.endArrow !== false) ? Ltot - W * 1.6 : Ltot;
    while (s + dl <= stop + 1e-6) { const q = l3gwAt(P, s + dl / 2); (RND ? l3gwStadium : l3gwFlatRect)(M, q.x, q.y, q.z + LIFT, q.dx, q.dy, dl * GS, W * GS, TH); s += dl + GAP; }
    if (src.endArrow !== false) endArrow(LIFT, W * 1.8 * GS, W * 2 * GS);
  }
  if (src.arrowsOn && st !== "arrows" && st !== "corridor") arrowsAlong(0, !fwd, LIFT + (st === "tube" ? W : 0.06), Math.min(AS, st === "tube" ? Math.max(W * 3, 0.6) : W * 0.9), both);
  l3gwRoundR = 0; l3gwOut = 0; return M;
}
const l3gwPt = (P, s) => { const q = l3gwAt(P, s); return [q.x, q.y, q.z]; };

/* ---- visning: ljusa material och glow-skal ---- */
function l3gwGeom(M) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(M.pos, 3)); g.setIndex(M.idx); g.computeVertexNormals(); return g; }
/* Lägger solid form och glow-skal i en grupp. org = scenens position för formens origo. */
function l3gwFill(grp, src, org, placeId) {
  const col = new THREE.Color(src.color || "#22d3ee"), M = l3gwBuild(src, org, 1);
  if (!M.idx.length) return;
  const solid = new THREE.Mesh(l3gwGeom(M), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, side: THREE.DoubleSide })); if (placeId) solid.userData.placeId = placeId; else solid.raycast = () => {}; grp.add(solid);
  const G = src.glowOn === false ? 0 : Math.max(0, Math.min(100, Number(src.glow) || 0)) / 100;
  if (G > 0) { const N = 9, K = src.style === "tube" ? 3.2 : 2.6, o = Math.min(0.1, 0.07 * G * 1.6);   // många tunna skal: jämn, mjuk toning utåt
    for (let i = N; i >= 1; i--) { const k = 1 + (K - 1) * i / N, h = new THREE.Mesh(l3gwGeom(l3gwBuild(src, org, k)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); h.renderOrder = 6; h.raycast = () => {}; h.userData.glowHalo = true; grp.add(h); } }
}
/* Objektets grupp (efter att lagesplan-3d.js byggt den): ersätt innehållet med ljusa material och glow. */
window.addEventListener("load", function () {
  if (typeof l3PlacementGroup !== "function") return;
  const orig = l3PlacementGroup;
  l3PlacementGroup = function (p) {
    const grp = orig.apply(this, arguments);
    if (!p || !p.glowSrc) return grp;
    try { while (grp.children.length) { const o = grp.children[0]; grp.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); } l3gwFill(grp, { ...p.glowSrc, color: p.color || p.glowSrc.color }, [p.glowSrc.org[0], p.glowSrc.org[1], p.glowSrc.org[2]], p.id); } catch (e) { /* visas som vanligt nät */ }
    return grp;
  };
});

/* ---- verktyget ---- */
function l3glowStart() {
  const mp = l3t.mp || []; if (mp.length < 2) { l3Status("Stråket behöver minst två punkter.", true); return; }
  const pts = mp.map(p => [p.x + l3.O[0], p.y + l3.O[1], p.z + l3.O[2]].map(v => Math.round(v * 1000) / 1000));
  l3t.mp = null; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp); if (typeof l3ClearMeasure === "function") l3ClearMeasure();
  l3glowOpen({ spec: { ...L3GW_DEF, ...(l3glow.last || {}), pts }, editId: null });
}
function l3glowOpen(cur) {
  l3glowClose(true); l3glow.cur = cur; l3glow.seq++;
  if (!l3glow.kbd) { l3glow.kbd = e => { if (e.key === "Escape" && l3glow.cur && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || "")) { e.stopPropagation(); l3glowClose(); } }; window.addEventListener("keydown", l3glow.kbd, true); }
  l3glowPanel(); l3glowDraw();
}
function l3glowClose(keep) {
  const el = document.getElementById("v3GlowPanel"); if (el) el.remove();
  const c = l3glow.cur; if (c) { const { pts, ...rest } = c.spec; l3glow.last = rest; if (c.editId) { const g = l3.placeMeshes.get(c.editId); if (g) g.visible = !(l3.hidden && l3.hidden.has(c.editId)); } }
  l3glow.cur = null; l3glow.seq++;
  if (l3.groups.glow) l3Clear(l3.groups.glow);
  if (!keep) { if (l3glow.kbd) { window.removeEventListener("keydown", l3glow.kbd, true); l3glow.kbd = null; } l3Render(); }
}
function l3glowTap() {
  if (!l3glow.cur || l3.tool !== "measure" || l3Prefs().measure !== "glow") return false;
  l3Status("Stråket är öppet – skapa det eller stäng panelen (Esc) för att rita ett nytt.", true); return true;
}
/* Förhandsvisning av det som ritas (samma geometri som det färdiga objektet). */
function l3glowDraw(spec) {
  if (!l3.groups.glow) { l3.groups.glow = new THREE.Group(); l3.scene.add(l3.groups.glow); } const g = l3.groups.glow; l3Clear(g);
  const c = l3glow.cur; if (!c && !spec) return; const s = spec || c.spec, org = s.pts[0], grp = new THREE.Group();
  l3gwFill(grp, s, org, null); grp.position.set(org[0] - l3.O[0], org[1] - l3.O[1], org[2] - l3.O[2]); g.add(grp); l3Render();
}
function l3glowMake() {
  const c = l3glow.cur; if (!c) return; const s = c.spec, org = s.pts[0].slice(), M = l3gwBuild(s, org, 1);
  if (!M.idx.length) { l3Status("Stråket blev tomt – öka bredd eller förkorta avståndet.", true); return; }
  const r3 = v => Math.round(v * 1000) / 1000, pts = []; for (let i = 0; i < M.pos.length; i += 3) pts.push([r3(M.pos[i]), r3(M.pos[i + 1]), r3(M.pos[i + 2])]);
  const faces = []; for (let i = 0; i < M.idx.length; i += 3) faces.push([M.idx[i] + 1, M.idx[i + 1] + 1, M.idx[i + 2] + 1]);
  const len = l3gwLen(s.pts.map(p => p.slice())), name = `Stråk – ${L3GW_STYLES[s.style]} ${Math.round(len)} m`;
  const oldName = c.editId ? ((placements.find(x => x.id === c.editId) || {}).name) : null;
  placeSnapshot();
  if (c.editId) { const q = placements.find(x => x.id === c.editId); if (q) { placements = placements.filter(x => x.id !== c.editId); placeDeleted.add(c.editId); placeDirty.delete(c.editId); const g = l3.placeMeshes.get(c.editId); if (g) { if (l3.gizmo.object === g) l3.gizmo.detach(); l3.groups.places.remove(g); } l3.placeMeshes.delete(c.editId); } }
  const p = modCreate({ k: "mesh", pts, faces, closed: true }, org, { name: oldName && !/^Stråk – /.test(oldName) ? oldName : name, color: s.color, snapshot: false });
  const { pts: srcPts, ...rest } = s; p.glowSrc = { ...rest, pts: s.pts.map(q => q.slice()), org: org.slice() };
  l3RebuildOne(p);
  l3glowClose(); l3SelectIds([p.id]); l3Changed();
  l3Toast(`${name} skapad. Glow syns i editorn; IFC får formen och färgen. Ctrl+Z ångrar.`);
}
/* Öppna ett skapat stråk igen (punkterna följer med om objektet flyttats). */
function l3glowEdit(p) {
  if (!p || !p.glowSrc) return; const S = p.glowSrc, dx = p.x - S.org[0], dy = p.y - S.org[1], dz = p.z - S.org[2];
  const g = l3.placeMeshes.get(p.id); if (g) g.visible = false;
  l3glowOpen({ spec: { ...S, color: p.color || S.color, pts: S.pts.map(q => [r3g(q[0] + dx), r3g(q[1] + dy), r3g(q[2] + dz)]) }, editId: p.id });
}
const r3g = v => Math.round(v * 1000) / 1000;
document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-gtog]"); if (t) { e.stopPropagation(); const sel = typeof l3SelList === "function" ? l3SelList() : []; sel.filter(q => q.glowSrc).forEach(q => { placeSnapshot(); q.glowSrc.glowOn = q.glowSrc.glowOn === false; placeTouch(q); l3RebuildOne(q); }); if (typeof l3Changed === "function") l3Changed(); if (typeof l3RefreshSel === "function") l3RefreshSel(); return; } const b = e.target.closest && e.target.closest("[data-gedit]"); if (!b) return; e.stopPropagation(); const sel = typeof l3SelList === "function" ? l3SelList() : []; if (sel.length) l3glowEdit(sel[0]); }, true);

/* ---- panel (högermenyn) ---- */
function l3glowPanel() {
  const c = l3glow.cur; if (!c) return; const host = document.getElementById("v3Canvas"); if (!host) return;
  let el = document.getElementById("v3GlowPanel");
  if (!el) { el = document.createElement("div"); el.id = "v3GlowPanel"; el.className = "v3-vp v3-gl"; host.appendChild(el); ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown", "keyup"].forEach(t => el.addEventListener(t, ev => ev.stopPropagation())); }
  const s = c.spec, st = s.style, len = l3gwLen(s.pts.map(p => p.slice())), f = v => String(Math.round(v * 10) / 10).replace(".", ",");
  const ico = {
    tube: '<svg viewBox="0 0 48 28"><path d="M3 22 C 14 22 16 8 28 8 L 38 8" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M36 2 L46 8 L36 14 Z" fill="currentColor"/></svg>',
    band: '<svg viewBox="0 0 48 28"><path d="M3 22 C 14 22 16 8 28 8 L 36 8" stroke="currentColor" stroke-width="9" fill="none"/><path d="M34 0 L47 8 L34 16 Z" fill="currentColor"/></svg>',
    arrows: '<svg viewBox="0 0 48 28" fill="currentColor"><path d="M2 22 l8 -3 l-3 7 z M14 18 l8 -3 l-3 7 z M26 12 l8 -2 l-3 6 z M38 8 l8 -1 l-4 6 z"/></svg>',
    corridor: '<svg viewBox="0 0 48 28"><path d="M3 18 C 14 18 18 6 44 6 M3 26 C 14 26 22 14 44 14" stroke="currentColor" stroke-width="2.5" fill="none"/><path d="M18 14 l6 -2 l-2 5 z" fill="currentColor"/></svg>',
    dashed: '<svg viewBox="0 0 48 28" fill="currentColor"><rect x="2" y="18" width="8" height="5" rx="2"/><rect x="14" y="14" width="8" height="5" rx="2"/><rect x="26" y="10" width="8" height="5" rx="2"/><path d="M37 5 L47 11 L37 17 Z"/></svg>'
  };
  const sl = (key, label, min, max, stp, unit, fmt) => `<label class="v3-gl-sl"><span>${label}<b>${fmt ? fmt(s[key]) : key === "thick" ? f(Number(s[key]) * 100) + " cm" : f(Number(s[key])) + " " + unit}</b></span><input type="range" min="${min}" max="${max}" step="${stp}" value="${Number(s[key])}" data-gs="${key}"></label>`;
  const hasW = st !== "arrows", hasAS = st === "arrows" || st === "corridor" || s.arrowsOn, hasGap = st === "arrows" || st === "corridor" || st === "dashed" || s.arrowsOn, hasThick = st !== "tube", hasEnd = st === "tube" || st === "band" || st === "dashed";
  el.innerHTML = `<div class="v3-vp-h"><b>Lysande stråk</b><span>${f(len)} m · ${s.pts.length} punkter</span><button type="button" data-gb="x" title="Stäng (Esc)">✕</button></div>
    <div class="v3-gl-tiles">${Object.keys(L3GW_STYLES).map(k => `<button type="button" data-gst="${k}" class="${st === k ? "on" : ""}" title="${L3GW_STYLES[k]}">${ico[k]}<em>${L3GW_STYLES[k]}</em></button>`).join("")}</div>
    <div class="v3-gl-col">${L3GW_COLORS.map(cl => `<button type="button" data-gc="${cl}" class="${String(s.color).toLowerCase() === cl ? "on" : ""}" style="--c:${cl}" title="${cl}"></button>`).join("")}<input type="color" value="${esc3g(s.color)}" data-gcc title="Egen färg"></div>
    ${hasW ? sl("width", st === "corridor" ? "Vägbredd" : "Bredd", 0.1, 12, 0.1, "m") : ""}
    ${hasThick ? sl("thick", "Tjocklek (solid)", 0.02, 1.5, 0.02, "m") : ""}
    <div class="v3-gl-row"><span>Glow</span><button type="button" data-gsw="glowOn" class="v3-gl-sw ${s.glowOn !== false ? "on" : ""}" aria-pressed="${s.glowOn !== false}" title="Slå av eller på ljusskenet runt stråket"></button></div>
    ${s.glowOn !== false ? sl("glow", "Glow-styrka", 0, 100, 5, "%", v => Math.round(Number(v))) : ""}
    ${hasAS ? sl("arrowSize", "Pilstorlek", 0.4, 8, 0.1, "m") : ""}
    ${hasGap ? sl("gap", st === "dashed" ? "Mellanrum" : "Pilavstånd", 0.4, 40, 0.2, "m") : ""}
    ${sl("smooth", "Mjuka böjar", 0, 3, 1, "", v => Math.round(Number(v)))}
    <div class="v3-gl-row"><span class="lbl">Riktning</span><div class="seg"><button type="button" data-gd="fwd" class="${s.dir === "fwd" ? "on" : ""}" title="Framåt">▶</button><button type="button" data-gd="rev" class="${s.dir === "rev" ? "on" : ""}" title="Bakåt">◀</button><button type="button" data-gd="both" class="${s.dir === "both" ? "on" : ""}" title="Båda hållen">⇄</button></div></div>
    ${hasEnd ? `<div class="v3-gl-row"><span>Slutpil</span><button type="button" data-gsw="endArrow" class="v3-gl-sw ${s.endArrow !== false ? "on" : ""}" aria-pressed="${s.endArrow !== false}"></button></div>` : ""}
    ${st !== "tube" ? `<div class="v3-gl-row"><span>${st === "corridor" || st === "dashed" ? "Rund form (rör / kapslar)" : "Runda kanter"}</span><button type="button" data-gsw="round" class="v3-gl-sw ${s.round !== false ? "on" : ""}" aria-pressed="${s.round !== false}"></button></div>` : ""}
    ${st !== "arrows" && st !== "corridor" ? `<div class="v3-gl-row"><span>Pilar längs linjen</span><button type="button" data-gsw="arrowsOn" class="v3-gl-sw ${s.arrowsOn ? "on" : ""}" aria-pressed="${!!s.arrowsOn}"></button></div>` : ""}
    <div class="v3-vq-foot"><button type="button" class="primary" data-gb="make">${c.editId ? "Uppdatera stråket" : "Skapa stråk"}</button><button type="button" data-gb="x" class="v3-gl-cancel">Avbryt</button></div>
    <div class="v3-vq-note">Glow är en visningseffekt i editorn. Exporten till IFC får själva formen och färgen som riktig 3D-geometri.</div>`;
  const q = a => el.querySelectorAll(a), redraw = () => { l3glowDraw(); };
  q("[data-gst]").forEach(b => { b.onclick = () => { const k = b.dataset.gst, d = l3gwStyleDef[k] || {}; s.style = k; if (d.width) s.width = d.width; if (d.gap) s.gap = d.gap; if (d.arrowSize) s.arrowSize = d.arrowSize; l3glowPanel(); redraw(); }; });
  q("[data-gc]").forEach(b => { b.onclick = () => { s.color = b.dataset.gc; l3glowPanel(); redraw(); }; });
  q("[data-gcc]").forEach(i => { i.oninput = () => { s.color = i.value; redraw(); }; i.onchange = () => { s.color = i.value; l3glowPanel(); }; });
  q("[data-gs]").forEach(i => { i.oninput = () => { s[i.dataset.gs] = Number(i.value); const b = i.parentNode.querySelector("b"); if (b) { const k = i.dataset.gs; b.textContent = (k === "thick" ? f(s[k] * 100) + " cm" : k === "glow" ? Math.round(s[k]) + " %" : k === "smooth" ? Math.round(s[k]) + " " : f(s[k]) + " m"); } redraw(); }; });
  q("[data-gd]").forEach(b => { b.onclick = () => { s.dir = b.dataset.gd; l3glowPanel(); redraw(); }; });
  q("[data-gsw]").forEach(b => { b.onclick = () => { const k = b.dataset.gsw; s[k] = k === "endArrow" ? !(s.endArrow !== false) : k === "round" ? !(s.round !== false) : k === "glowOn" ? !(s.glowOn !== false) : !s[k]; l3glowPanel(); redraw(); }; });
  q("[data-gb]").forEach(b => { b.onclick = () => { if (b.dataset.gb === "make") l3glowMake(); else l3glowClose(); }; });
}
const esc3g = c => /^#[0-9a-f]{6}$/i.test(c) ? c : "#22d3ee";

/* ---- dragbara punkter (Victor 2026-11-28: "gör stråket redigerbart med dragbara punkter") ----
   Öppen panel: punkterna på det som ritas. Markerat stråk: punkterna på objektet; släpp = objektet byggs om (Ångra går). Dra en ring flyttar punkten (fäster mot ytor),
   + mellan ringarna lägger till en punkt, dubbelklick på en ring tar bort den. */
const l3gwH = { els: [], sig: "", drag: false, work: null };
function l3gwHClear() { l3gwH.els.forEach(h => h.el.remove()); l3gwH.els = []; l3gwH.sig = ""; }
function l3gwHTarget() {
  if (l3glow.cur) return { spec: l3glow.cur.spec, edit: false, key: "A" + l3glow.seq };
  const sel = typeof l3SelList === "function" ? l3SelList() : [];
  if (sel.length === 1 && sel[0].glowSrc && !(l3.hidden && l3.hidden.has(sel[0].id))) {
    const p = sel[0], S = p.glowSrc, key = "B" + [p.id, p.x, p.y, p.z, p.glowSrc.pts.length].join("|");
    if (!l3gwH.work || l3gwH.work.key !== key) { const dx = p.x - S.org[0], dy = p.y - S.org[1], dz = p.z - S.org[2]; l3gwH.work = { key, p, spec: { ...S, color: p.color || S.color, pts: S.pts.map(q => [r3g(q[0] + dx), r3g(q[1] + dy), r3g(q[2] + dz)]) } }; }
    return { spec: l3gwH.work.spec, edit: true, key, p };
  }
  l3gwH.work = null; return null;
}
function l3gwHBuild(T) {
  l3gwHClear(); if (!T || !l3 || !l3.renderer) return; const host = l3.renderer.domElement.parentElement, pts = T.spec.pts; l3gwH.sig = T.key + "|" + pts.length;
  const preview = () => { if (T.edit) { const g = l3.placeMeshes.get(T.p.id); if (g) g.visible = false; l3glowDraw(T.spec); } else l3glowDraw(); };
  const done = () => { if (T.edit) { l3glow.cur = { spec: T.spec, editId: T.p.id }; l3gwH.work = null; l3glowMake(); } else { l3glowPanel(); l3gwHBuild(l3gwHTarget()); } };
  const mk = (cls, txt, title, pos, down, dbl) => { const el = document.createElement("button"); el.type = "button"; el.className = cls; if (txt) el.textContent = txt; el.title = title; el.onclick = e => e.stopPropagation(); el.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); down(e, el); }; if (dbl) { el.ondblclick = e => { e.stopPropagation(); dbl(); }; el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); dbl(); }; } host.appendChild(el); l3gwH.els.push({ el, pos }); return el; };
  pts.forEach((pt, vi) => mk("v3-mhandle", "", "Dra för att flytta punkten – dubbelklick tar bort den", () => pts[vi], (e, el) => {
    el.classList.add("drag"); l3gwH.drag = true; el.setPointerCapture && el.setPointerCapture(e.pointerId);
    const mv = ev => { const s2 = l3Snap(ev); if (s2) { pts[vi] = [r3g(s2.point.x + l3.O[0]), r3g(s2.point.y + l3.O[1]), r3g(s2.point.z + l3.O[2])]; preview(); l3glowPlace(); } }, up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); l3gwH.drag = false; done(); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); }, () => { if (pts.length > 2) { pts.splice(vi, 1); preview(); done(); } }));
  for (let vi = 0; vi + 1 < pts.length; vi++) mk("v3-mplus", "+", "Lägg till en punkt här", () => { const a = pts[vi], b = pts[vi + 1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }, () => { const a = pts[vi], b = pts[vi + 1]; pts.splice(vi + 1, 0, [r3g((a[0] + b[0]) / 2), r3g((a[1] + b[1]) / 2), r3g((a[2] + b[2]) / 2)]); preview(); done(); });
  // Plus utanför ändarna: förläng stråket (en ny punkt en bit bortom änden i samma riktning, som sedan dras dit man vill) – Victor 2026-12-01: "plustecken och insättningspunkter som vanligt"
  if (pts.length >= 2) {
    const ext = (i0, i1) => { const a = pts[i0], b = pts[i1], d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, s = Math.max(2, Math.min(8, L * 0.2)); return [r3g(a[0] + d[0] / L * s), r3g(a[1] + d[1] / L * s), r3g(a[2] + d[2] / L * s)]; };
    mk("v3-mplus", "+", "Förläng stråket här", () => ext(pts.length - 1, pts.length - 2), () => { pts.push(ext(pts.length - 1, pts.length - 2)); preview(); done(); });
    mk("v3-mplus", "+", "Förläng stråket här", () => ext(0, 1), () => { pts.unshift(ext(0, 1)); preview(); done(); });
  }
  l3glowPlace();
}
/* Anropas vid varje bild (renderkroken): bygger om ringarna när målet ändrats och placerar dem på skärmen. */
function l3glowPlace() {
  if (!l3 || !l3.renderer) return;
  if (!l3gwH.drag) { const T = l3gwHTarget(), sig = T ? T.key + "|" + T.spec.pts.length : ""; if (sig !== l3gwH.sig) { if (T) { l3gwHBuild(T); return; } l3gwHClear(); return; } }
  const O = l3.O; l3gwH.els.forEach(h => { const p = h.pos(); if (!p) { h.el.style.display = "none"; return; } const q = l3ToScreen(new THREE.Vector3(p[0] - O[0], p[1] - O[1], p[2] - O[2] + 0.15)); h.el.style.display = q.behind ? "none" : "block"; h.el.style.left = q.x + "px"; h.el.style.top = q.y + "px"; });
}

/* Panelen för ett placerat stråk: hur punkterna redigeras och en knapp för stil, tjocklek och glow */
function l3glowSideHtml(p) {
  if (!p || !p.glowSrc) return "";
  return `<div class="v3-sec">Stråk</div><div class="v3-sub">Dra punkterna i vyn · + mellan punkterna eller utanför ändarna lägger till en punkt · dubbelklick (eller högerklick) på en punkt tar bort den.</div><button type="button" class="v3-wide" data-gsd="edit" title="Öppna stråkverktyget på det här stråket: stil, tjocklek och glow">✎ Redigera stråket (stil, tjocklek, glow)</button>`;
}
function l3glowSideBind(side, p) { const b = side.querySelector('[data-gsd="edit"]'); if (b && p && p.glowSrc) b.onclick = () => l3glowEdit(p); }
