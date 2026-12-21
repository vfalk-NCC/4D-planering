/* Lägesplan – CAD-underlag från DXF (Victors önskemål 2026-09-29).
   DXF-filen (exporterad från DWG) läses i webbläsaren och görs om till
   linjer och texter i modellens koordinater (samma system som modellen och
   ortofotona, t.ex. SWEREF), så den hamnar rätt utan kalibrering. Varje
   CAD-lager kan tändas/släckas. Geometrin sparas komprimerad i 4D-data
   (site_layers/<id>.cad.gz) och posten { type: "cad" } i site_layers.json. */

// ---------------------------------------------------------------------
// DXF-läsare
// ---------------------------------------------------------------------
/* AutoCAD Color Index -> #rrggbb (ungefärlig standardpalett). */
function aciColor(i) {
  const base = { 1: "#ff0000", 2: "#ffff00", 3: "#00ff00", 4: "#00ffff", 5: "#0000ff", 6: "#ff00ff", 7: "#000000", 8: "#808080", 9: "#c0c0c0" };
  if (base[i]) return base[i];
  if (i >= 250 && i <= 255) { const v = Math.round(51 + (i - 250) * 40.8); return "#" + [v, v, v].map(x => x.toString(16).padStart(2, "0")).join(""); }
  if (i < 10 || i > 249) return "#000000";
  const h = Math.floor((i - 10) / 10) * 15, r = (i - 10) % 10;
  const val = [1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.3, 0.3][r], sat = r % 2 ? 0.5 : 1;
  const c = val * sat, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = val - c;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}
const trueColor = v => "#" + (v & 0xffffff).toString(16).padStart(6, "0");

function decodeDxfText(buf) {
  let t = new TextDecoder("utf-8").decode(buf);
  if (t.includes("�")) t = new TextDecoder("windows-1252").decode(buf);
  return t;
}
function cleanDxfString(s) {
  return String(s || "")
    .replace(/\\U\+([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/%%[cC]/g, "Ø").replace(/%%[dD]/g, "°").replace(/%%[pP]/g, "±").replace(/%%[uUoO]/g, "");
}
function cleanMText(s) {
  return cleanDxfString(s)
    .replace(/\\P/g, "\n").replace(/\\~/g, " ")
    .replace(/\\[ACcFfHhQTWp][^;\\]*;/g, "").replace(/\\S([^;]*);/g, (_, x) => x.replace(/[#^]/, "/"))
    .replace(/\\[LlOoKk]/g, "").replace(/[{}]/g, "").replace(/\\\\/g, "\\");
}

/* Läser DXF-texten till { layers: {namn: {color}}, blocks, entities, units }. */
function parseDxf(text) {
  const lines = text.split(/\r?\n/);
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([parseInt(lines[i], 10), lines[i + 1]]);
  let i = 0;
  const layers = {}, blocks = {}, header = {};
  const entities = [];
  const readEntity = () => { // pairs[i] = [0, TYP]
    const e = { type: pairs[i][1].trim(), g: [] };
    i++;
    while (i < pairs.length && pairs[i][0] !== 0) { e.g.push(pairs[i]); i++; }
    return e;
  };
  let section = null, curBlock = null, polyline = null;
  const push = e => {
    const list = curBlock ? curBlock.ents : entities;
    if (e.type === "POLYLINE") { polyline = e; e.verts = []; list.push(e); return; }
    if (e.type === "VERTEX" && polyline) { polyline.verts.push(e); return; }
    if (e.type === "SEQEND") { polyline = null; return; }
    // Attribut (ATTRIB) efter INSERT visas som text.
    list.push(e);
  };
  while (i < pairs.length) {
    const [c, v] = pairs[i];
    if (c !== 0) { i++; continue; }
    const t = v.trim();
    if (t === "SECTION") { i++; section = pairs[i] && pairs[i][1].trim(); i++; continue; }
    if (t === "ENDSEC") { section = null; i++; continue; }
    if (t === "EOF") break;
    if (section === "HEADER") { i++; continue; }
    if (section === "TABLES" && t === "LAYER") {
      const e = readEntity();
      const name = (e.g.find(p => p[0] === 2) || [])[1];
      if (name != null) {
        const col = parseInt((e.g.find(p => p[0] === 62) || [0, "7"])[1], 10);
        const tc = e.g.find(p => p[0] === 420);
        layers[name.trim()] = { color: tc ? trueColor(parseInt(tc[1], 10)) : aciColor(Math.abs(col) || 7), off: col < 0 };
      }
      continue;
    }
    if (section === "BLOCKS") {
      if (t === "BLOCK") {
        const e = readEntity();
        const name = (e.g.find(p => p[0] === 2) || [0, ""])[1].trim();
        const bx = parseFloat((e.g.find(p => p[0] === 10) || [0, 0])[1]) || 0, by = parseFloat((e.g.find(p => p[0] === 20) || [0, 0])[1]) || 0;
        curBlock = { name, base: [bx, by], baseZ: parseFloat((e.g.find(p => p[0] === 30) || [0, 0])[1]) || 0, ents: [] };
        blocks[name] = curBlock;
        continue;
      }
      if (t === "ENDBLK") { curBlock = null; i++; while (i < pairs.length && pairs[i][0] !== 0) i++; continue; }
      if (curBlock) { push(readEntity()); continue; }
      i++; continue;
    }
    if (section === "ENTITIES") { push(readEntity()); continue; }
    i++;
  }
  // Enheter ur headern ($INSUNITS)
  const hi = pairs.findIndex(p => p[0] === 9 && p[1].trim() === "$INSUNITS");
  if (hi >= 0 && pairs[hi + 1]) header.insunits = parseInt(pairs[hi + 1][1], 10);
  return { layers, blocks, entities, header };
}

/* Gör om entiteterna till polylinjer och texter i ritningens koordinater. */
function dxfToGeometry(dxf) {
  const out = []; // { layer, color, pts: [x,y,...], closed } | { layer, color, text, x, y, h, rot, align }
  const get = (e, code, def) => { const p = e.g.find(q => q[0] === code); return p ? p[1] : def; };
  const num = (e, code, def = 0) => { const v = parseFloat(get(e, code, def)); return Number.isFinite(v) ? v : def; };
  const all = (e, code) => e.g.filter(q => q[0] === code).map(q => parseFloat(q[1]));
  const colorOf = (e, layer, inherit) => {
    const tc = get(e, 420, null);
    if (tc != null) return trueColor(parseInt(tc, 10));
    const c = parseInt(get(e, 62, "256"), 10);
    if (c === 256) return (dxf.layers[layer] || {}).color || "#000000";
    if (c === 0) return inherit || "#000000";
    return aciColor(Math.abs(c));
  };
  const arcPts = (cx, cy, r, a0, a1, T) => { // grader, moturs
    let span = a1 - a0; while (span <= 0) span += 360;
    const n = Math.max(8, Math.ceil(span / 6));
    const p = [];
    for (let k = 0; k <= n; k++) { const a = (a0 + span * k / n) * Math.PI / 180; p.push(...T(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
    return p;
  };
  // Båge mellan två punkter (bulge = tan(vinkel/4), positiv = moturs).
  const bulgeSeg = (x1, y1, x2, y2, b, T, p) => {
    if (!b || (x1 === x2 && y1 === y2)) { p.push(...T(x2, y2)); return; }
    const th = 4 * Math.atan(b), c = (1 / b - b) / 2;
    const cx = (x1 + x2) / 2 - c * (y2 - y1) / 2, cy = (y1 + y2) / 2 + c * (x2 - x1) / 2;
    const r = Math.hypot(x1 - cx, y1 - cy), a0 = Math.atan2(y1 - cy, x1 - cx);
    const n = Math.max(4, Math.ceil(Math.abs(th) / (Math.PI / 30)));
    for (let k = 1; k <= n; k++) { const a = a0 + th * k / n; p.push(...T(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
  };
  const bspline = (ctrl, deg, knots, T) => {
    const n = ctrl.length - 1;
    if (n < deg || knots.length !== n + deg + 2) return ctrl.flatMap(q => T(q[0], q[1]));
    const p = [], lo = knots[deg], hi = knots[n + 1], steps = Math.max(16, ctrl.length * 8);
    for (let s = 0; s <= steps; s++) {
      const u = lo + (hi - lo) * s / steps - (s === steps ? 1e-9 : 0);
      let k = deg; while (k < n && knots[k + 1] <= u) k++;
      const d = [];
      for (let j = 0; j <= deg; j++) d[j] = ctrl[j + k - deg].slice();
      for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) {
        const den = knots[j + 1 + k - r] - knots[j + k - deg];
        const a = den ? (u - knots[j + k - deg]) / den : 0;
        d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]];
      }
      p.push(...T(d[deg][0], d[deg][1]));
    }
    return p;
  };
  const walk = (ents, M, inhLayer, inhColor, depth, Zt = [1, 0]) => {
    if (depth > 8) return;
    const T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]], Z = z => Zt[0] * z + Zt[1];
    const scaleM = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
    for (const e of ents) {
      let layer = (get(e, 8, "0") || "0").trim();
      if (layer === "0" && inhLayer) layer = inhLayer;
      const color = colorOf(e, layer, inhColor);
      // OCS spegling (extrusion 0,0,-1)
      const mir = num(e, 230, 1) < 0 ? -1 : 1;
      // zs = höjd per punkt (3D). Utan zs (och utan block-höjd) är linjen platt som förut.
      const zconst = z => (z || Zt[1] || Zt[0] !== 1 ? z : 0);
      const line = (pts, closed, zs) => { if (pts.length >= 4) out.push({ layer, color, pts, closed, ...(zs && zs.some(v => v) ? { zs } : {}) }); };
      const flat = (pts, z) => Array(pts.length / 2).fill(Z(z || 0));
      switch (e.type) {
        case "LINE": line([...T(num(e, 10), num(e, 20)), ...T(num(e, 11), num(e, 21))], false, [Z(num(e, 30)), Z(num(e, 31))]); break;
        case "LWPOLYLINE": {
          const xs = all(e, 10), ys = all(e, 20);
          const bul = []; let vi = -1;
          e.g.forEach(q => { if (q[0] === 10) { vi++; bul[vi] = 0; } else if (q[0] === 42 && vi >= 0) bul[vi] = parseFloat(q[1]) || 0; });
          const closed = (parseInt(get(e, 70, "0"), 10) & 1) === 1;
          const V = xs.map((x, k) => [x * mir, ys[k]]);
          if (!V.length) break;
          const p = T(V[0][0], V[0][1]);
          const segs = closed ? V.length : V.length - 1;
          for (let k = 0; k < segs; k++) { const a = V[k], b = V[(k + 1) % V.length]; bulgeSeg(a[0], a[1], b[0], b[1], bul[k] * mir, T, p); }
          line(p, closed, flat(p, num(e, 38)));
          break;
        }
        case "POLYLINE": {
          const flags = parseInt(get(e, 70, "0"), 10);
          if (flags & 16 || flags & 64) break; // nät
          const V = (e.verts || []).map(v => [num(v, 10) * mir, num(v, 20), num(v, 42) * mir, num(v, 30)]);
          if (!V.length) break;
          const closed = (flags & 1) === 1;
          const p = T(V[0][0], V[0][1]), zs = [Z(V[0][3])];
          const segs = closed ? V.length : V.length - 1;
          for (let k = 0; k < segs; k++) { const a = V[k], b = V[(k + 1) % V.length], n0 = p.length / 2; bulgeSeg(a[0], a[1], b[0], b[1], a[2], T, p); const m = p.length / 2 - n0; for (let j = 1; j <= m; j++) zs.push(Z(a[3] + (b[3] - a[3]) * j / m)); }
          line(p, closed, zs);
          break;
        }
        case "CIRCLE": { const p = arcPts(num(e, 10) * mir, num(e, 20), num(e, 40), 0, 360, T); line(p, true, flat(p, num(e, 30))); break; }
        case "ARC": {
          let a0 = num(e, 50), a1 = num(e, 51);
          if (mir < 0) { [a0, a1] = [180 - a1, 180 - a0]; }
          { const p = arcPts(num(e, 10) * mir, num(e, 20), num(e, 40), a0, a1, T); line(p, false, flat(p, num(e, 30))); }
          break;
        }
        case "ELLIPSE": {
          const cx = num(e, 10), cy = num(e, 20), mx = num(e, 11), my = num(e, 21), ratio = num(e, 40, 1);
          let t0 = num(e, 41, 0), t1 = num(e, 42, Math.PI * 2); if (t1 <= t0) t1 += Math.PI * 2;
          const n = Math.max(16, Math.ceil((t1 - t0) / (Math.PI / 36)));
          const p = [];
          for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; p.push(...T(cx + mx * Math.cos(t) - my * ratio * Math.sin(t), cy + my * Math.cos(t) + mx * ratio * Math.sin(t))); }
          line(p, false, flat(p, num(e, 30)));
          break;
        }
        case "SPLINE": {
          const fx = all(e, 11), fy = all(e, 21), fz = all(e, 31);
          const zAlong = (p, zz) => { const m = p.length / 2; if (!zz.length || zz.every(v => v === zz[0])) return flat(p, zz[0] || 0); return Array.from({ length: m }, (_, k) => { const u = m > 1 ? k / (m - 1) * (zz.length - 1) : 0, i0 = Math.floor(u), i1 = Math.min(zz.length - 1, i0 + 1); return Z(zz[i0] + (zz[i1] - zz[i0]) * (u - i0)); }); };
          if (fx.length >= 2) { const p = fx.flatMap((x, k) => T(x, fy[k])); line(p, false, zAlong(p, fz)); break; }
          const cx = all(e, 10), cy = all(e, 20), cz = all(e, 30);
          const p = bspline(cx.map((x, k) => [x, cy[k]]), parseInt(get(e, 71, "3"), 10), all(e, 40), T);
          line(p, false, zAlong(p, cz));
          break;
        }
        case "LEADER": { const xs = all(e, 10), ys = all(e, 20); line(xs.flatMap((x, k) => T(x, ys[k]))); break; }
        case "SOLID": case "TRACE": case "3DFACE": {
          const q = [[num(e, 10), num(e, 20), num(e, 30)], [num(e, 11), num(e, 21), num(e, 31)], [num(e, 13, num(e, 12)), num(e, 23, num(e, 22)), num(e, 33, num(e, 32))], [num(e, 12), num(e, 22), num(e, 32)]];
          const ring = e.type === "3DFACE" ? [q[0], q[1], q[3], q[2]] : q;   // 3DFACE: hörn 1-2-3-4 i ordning; SOLID/TRACE: 1-2-4-3
          const pts = ring.flatMap(v => T(v[0], v[1])), zs = ring.map(v => Z(v[2]));
          line(pts, true, zs);
          const W = ring.map((v, k) => [pts[k * 2], pts[k * 2 + 1], zs[k]]), tri = (a, b, c) => [...a, ...b, ...c];
          const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
          out.push({ layer, color, tris: same(W[2], W[3]) ? tri(W[0], W[1], W[2]) : [...tri(W[0], W[1], W[2]), ...tri(W[0], W[2], W[3])] });
          break;
        }
        case "TEXT": case "ATTRIB": case "MTEXT": {
          const isM = e.type === "MTEXT";
          let str = isM ? cleanMText(e.g.filter(q => q[0] === 3).map(q => q[1]).join("") + get(e, 1, "")) : cleanDxfString(get(e, 1, ""));
          if (!str.trim()) break;
          const h = num(e, 40, 1) * scaleM;
          let x = num(e, 10), y = num(e, 20), rot = num(e, 50);
          let align = "left", valign = "base";
          if (isM) {
            if (get(e, 11, null) != null) rot = Math.atan2(num(e, 21), num(e, 11)) * 180 / Math.PI;
            const ap = parseInt(get(e, 71, "1"), 10);
            align = ["left", "center", "right"][(ap - 1) % 3];
            valign = ["top", "middle", "bottom"][Math.floor((ap - 1) / 3)];
          } else {
            const ha = parseInt(get(e, 72, "0"), 10), va = parseInt(get(e, 73, "0"), 10);
            if ((ha || va) && get(e, 11, null) != null) { x = num(e, 11); y = num(e, 21); }
            align = ha === 1 || ha === 4 ? "center" : ha === 2 ? "right" : "left";
            valign = ha === 4 || va === 2 ? "middle" : va === 3 ? "top" : va === 1 ? "bottom" : "base";
          }
          const [px, py] = T(x * mir, y);
          const d = [M[0] * Math.cos(rot * Math.PI / 180) + M[2] * Math.sin(rot * Math.PI / 180), M[1] * Math.cos(rot * Math.PI / 180) + M[3] * Math.sin(rot * Math.PI / 180)];
          out.push({ layer, color, text: str, x: px, y: py, h, rot: Math.atan2(d[1], d[0]) * 180 / Math.PI, align, valign });
          break;
        }
        case "INSERT": case "DIMENSION": {
          const b = dxf.blocks[(get(e, 2, "") || "").trim()];
          if (!b) break;
          if (e.type === "DIMENSION") { walk(b.ents, M, layer, color, depth + 1, Zt); break; }
          const sx = num(e, 41, 1) * mir, sy = num(e, 42, 1), sz = num(e, 43, 1), r = num(e, 50) * Math.PI / 180, iz = num(e, 30);
          const ix = num(e, 10) * mir, iy = num(e, 20);
          const cols = Math.max(1, parseInt(get(e, 70, "1"), 10)), rows = Math.max(1, parseInt(get(e, 71, "1"), 10));
          const cs = num(e, 44), rs = num(e, 45);
          for (let ci = 0; ci < Math.min(cols, 50); ci++) for (let ri = 0; ri < Math.min(rows, 50); ri++) {
            const ox = ci * cs, oy = ri * rs;
            // blockets punkt -> skala -> rotera -> flytta (+ rutnät)
            const L = [Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy, 0, 0];
            L[4] = ix + Math.cos(r) * ox - Math.sin(r) * oy - (L[0] * b.base[0] + L[2] * b.base[1]);
            L[5] = iy + Math.sin(r) * ox + Math.cos(r) * oy - (L[1] * b.base[0] + L[3] * b.base[1]);
            walk(b.ents, mulAffine(M, L), layer, color, depth + 1, [Zt[0] * sz, Zt[0] * (iz - sz * (b.baseZ || 0)) + Zt[1]]);
          }
          break;
        }
      }
    }
  };
  walk(dxf.entities, [1, 0, 0, 1, 0, 0], null, null, 0, [1, 0]);
  return out;
}

// ---------------------------------------------------------------------
// Import och lagring
// ---------------------------------------------------------------------
const cads = () => siteItems.filter(x => x.type === "cad").concat(typeof ifc2dRecs !== "undefined" ? ifc2dRecs : []); // + IFC-snittet (virtuellt, lagesplan-ifc2d.js)
const cadGeom = new Map(); // id -> { origin, groups: [{ l, c, path: Path2D, segs, texts }] }
/* Enheter att pröva/välja: meter per ritningsenhet. */
const CAD_UNITS = [{ f: 1, n: "meter" }, { f: 0.1, n: "decimeter" }, { f: 0.01, n: "centimeter" }, { f: 0.001, n: "millimeter" }, { f: 0.0254, n: "tum" }, { f: 0.3048, n: "fot" }];
const unitName = f => (CAD_UNITS.find(u => Math.abs(u.f - f) < 1e-12) || { n: f + " m" }).n;
const INSUNITS_M = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 };

/* ---- DWG (experimentellt, Victor 2026-10-24): läses i webbläsaren med libredwg-web (WASM, hämtas första gången) och görs om till en
   enkel ASCII-DXF (linjer, polylinjer, cirklar, bågar, texter, lager) som sedan går samma väg som en vanlig DXF. Block (INSERT) hoppas över. */
const DWG_LIB_URL = "https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web/dist/libredwg-web.js";
let dwgLib = null;
let dwgSkipped = {};
async function dwgToDxfText(buf) {
  if (!dwgLib) { const mod = await import(DWG_LIB_URL); const LD = mod.LibreDwg || (mod.default && mod.default.LibreDwg); if (!LD) throw new Error("DWG-läsaren (libredwg-web) kunde inte laddas."); dwgLib = await LD.create(); }
  const data = dwgLib.dwg_read_data(buf, 0);
  if (!data) throw new Error("Filen kunde inte tolkas som DWG.");
  const db = dwgLib.convert(data); try { dwgLib.dwg_free(data); } catch (e) {}
  dwgSkipped = {};
  const o = [], g = (c, v) => o.push(String(c), String(v)), n = v => (isFinite(Number(v)) ? Number(v) : 0), P = (q, a = 10) => { q = q || {}; g(a, n(q.x)); g(a + 10, n(q.y)); g(a + 20, n(q.z)); };
  const lay = (db.tables && db.tables.LAYER && db.tables.LAYER.entries) || [];
  g(0, "SECTION"); g(2, "HEADER"); g(9, "$INSUNITS"); g(70, (db.header && db.header.INSUNITS) || 0); g(0, "ENDSEC");
  g(0, "SECTION"); g(2, "TABLES"); g(0, "TABLE"); g(2, "LAYER"); g(70, lay.length);
  lay.forEach(l => { g(0, "LAYER"); g(2, l.name || "0"); g(70, 0); g(62, (l.off || l.frozen ? -1 : 1) * (Math.abs(n(l.colorIndex)) || 7)); if (typeof l.color === "number" && l.color > 255 && l.color <= 0xffffff) g(420, l.color); g(6, "CONTINUOUS"); });
  g(0, "ENDTAB"); g(0, "ENDSEC");
  // Entiteter i 3D: z följer med (linjer, polylinjer, cirklar, bågar, ellipser, splines, 3DFACE, MESH) och block (INSERT) skrivs ut med sina skalor och höjder.
  const head = (type, e) => { g(0, type); g(8, e.layer || "0"); const ci = n(e.colorIndex); if (e.colorIndex != null && ci !== 256 && ci !== 0) g(62, ci); if (typeof e.color === "number" && e.color > 255 && e.color <= 0xffffff) g(420, e.color); };
  const face = (e, a, b, c, d, flag) => { head("3DFACE", e); P(a, 10); P(b, 11); P(c, 12); P(d || c, 13); g(70, flag || 0); };
  const writeEnt = e => {
    const t = String(e.type || "").toUpperCase();
    if (t === "LINE") { head("LINE", e); P(e.startPoint, 10); P(e.endPoint, 11); }
    else if (t === "LWPOLYLINE") { const V = e.vertices || []; if (V.length < 2) return; head("LWPOLYLINE", e); g(90, V.length); g(70, (n(e.flag) & 1) || e.closed ? 1 : 0); g(38, n(e.elevation)); V.forEach(v => { g(10, n(v.x)); g(20, n(v.y)); if (v.bulge) g(42, n(v.bulge)); }); }
    else if (t === "POLYLINE" || t === "POLYLINE2D" || t === "POLYLINE3D" || t === "3DPOLYLINE") { const V = e.vertices || []; if (V.length < 2) return; head("POLYLINE", e); g(66, 1); g(70, ((n(e.flag) & 1) || e.closed ? 1 : 0) | (t === "POLYLINE2D" || t === "POLYLINE" ? 0 : 8)); g(10, 0); g(20, 0); g(30, 0);
      V.forEach(v => { g(0, "VERTEX"); g(8, e.layer || "0"); g(10, n(v.x)); g(20, n(v.y)); g(30, n(v.z)); if (v.bulge) g(42, n(v.bulge)); g(70, t === "POLYLINE2D" || t === "POLYLINE" ? 0 : 32); }); g(0, "SEQEND"); g(8, e.layer || "0"); }
    else if (t === "CIRCLE") { head("CIRCLE", e); P(e.center, 10); g(40, n(e.radius)); }
    else if (t === "ARC") { head("ARC", e); P(e.center, 10); g(40, n(e.radius)); g(50, n(e.startAngle) * 180 / Math.PI); g(51, n(e.endAngle) * 180 / Math.PI); }
    else if (t === "ELLIPSE") { head("ELLIPSE", e); P(e.center, 10); P(e.majorAxisEndPoint || e.majorAxis, 11); g(40, n(e.axisRatio) || 1); g(41, n(e.startAngle)); g(42, e.endAngle == null ? Math.PI * 2 : n(e.endAngle)); }
    else if (t === "SPLINE") { const C = e.controlPoints || [], F = e.fitPoints || []; if (C.length < 2 && F.length < 2) return; head("SPLINE", e); g(70, n(e.flag) || 8); g(71, n(e.degree) || 3); const K = e.knots || []; g(72, K.length); g(73, C.length); g(74, F.length); K.forEach(k => g(40, n(k))); C.forEach(q => P(q, 10)); F.forEach(q => P(q, 11)); }
    else if (t === "3DFACE") { const c = [e.corner1 || e.firstCorner || (e.points || [])[0], e.corner2 || e.secondCorner || (e.points || [])[1], e.corner3 || e.thirdCorner || (e.points || [])[2], e.corner4 || e.fourthCorner || (e.points || [])[3]]; if (!c[0] || !c[1] || !c[2]) return; face(e, c[0], c[1], c[2], c[3], n(e.flag || e.edgeFlags)); }
    else if (t === "MESH" || t === "POLYFACE") { const V = e.vertices || [], F = e.faces || []; F.forEach(f => { let I = Array.isArray(f) ? f : (f.indices || f.vertices || []); if (I.length > 3 && I[0] === I.length - 1) I = I.slice(1); for (let k = 1; k + 1 < I.length; k++) { const a = V[I[0]], b = V[I[k]], c = V[I[k + 1]]; if (a && b && c) face(e, a, b, c, c, 6); } }); }
    else if (t === "TEXT" || t === "MTEXT") { const tx = String(e.text || e.textString || "").replace(/\\P/g, " ").replace(/[\r\n]+/g, " "); if (!tx) return; head(t, e); P(e.startPoint || e.insertionPoint, 10); g(40, n(e.textHeight || e.height) || 1); g(1, tx); g(50, n(e.rotation) * 180 / Math.PI); }
    else if (t === "INSERT") { const nm = e.name || e.blockName; if (!nm) return; head("INSERT", e); g(2, nm); P(e.insertionPoint, 10); g(41, e.xScale == null ? 1 : n(e.xScale)); g(42, e.yScale == null ? 1 : n(e.yScale)); g(43, e.zScale == null ? 1 : n(e.zScale)); g(50, n(e.rotation) * 180 / Math.PI); if (e.columnCount > 1) { g(70, n(e.columnCount)); g(44, n(e.columnSpacing)); } if (e.rowCount > 1) { g(71, n(e.rowCount)); g(45, n(e.rowSpacing)); } }
    else if (t === "DIMENSION") { const nm = e.name || e.blockName; if (nm) { head("DIMENSION", e); g(2, nm); } }
    else if (t) dwgSkipped[t] = (dwgSkipped[t] || 0) + 1;
  };
  const BR = (db.tables && db.tables.BLOCK_RECORD && db.tables.BLOCK_RECORD.entries) || [];
  g(0, "SECTION"); g(2, "BLOCKS");
  BR.forEach(b => { const nm = b.name; if (!nm || /^\*(Model_Space|Paper_Space)/i.test(nm) || !(b.entities || []).length) return; g(0, "BLOCK"); g(8, "0"); g(2, nm); g(70, 0); P(b.basePoint || b.origin, 10); g(3, nm); (b.entities || []).forEach(writeEnt); g(0, "ENDBLK"); g(8, "0"); });
  g(0, "ENDSEC");
  g(0, "SECTION"); g(2, "ENTITIES");
  (db.entities || []).forEach(writeEnt);
  g(0, "ENDSEC"); g(0, "EOF");
  if (o.length < 40) throw new Error("Hittade inget ritningsinnehåll i DWG-filen.");
  return o.join("\n") + "\n";
}

/* Flera filer i taget: läses och laddas upp en i taget. */
async function addDxfFiles(files, opts = {}) {
  const comp = f => /\.(dbf|prj|shx|cpg|qix|sbn|sbx)$/i.test(f.name);   // Shapefilens följeslagare läses tillsammans med .shp
  const list = files.filter(f => /\.(dxf|dwg)$/i.test(f.name) || (typeof cadvIsVector === "function" && cadvIsVector(f.name)));
  const skipped = files.filter(f => !list.includes(f) && !comp(f)).length;
  if (!list.length) { alert("Välj en eller flera filer: DXF, DWG (experimentellt), GeoJSON, KML, GPX, Shapefile (.shp med .dbf/.prj eller en .zip), SVG, CSV/TXT/XYZ med koordinater eller LandXML."); return; }
  if (!plan || !plan.calib) { alert("Kalibrera planen mot 3D (📐) först – CAD-ritningen placeras via modellens koordinater."); return; }
  const done = [];
  for (let i = 0; i < list.length; i++) {
    cadBatch = list.length > 1 ? `${i + 1}/${list.length} ` : "";
    if (await addDxfFile(list[i], opts, files)) done.push(list[i].name);
  }
  cadBatch = "";
  if (list.length > 1 || skipped) setSaveStatus(`📐 ${done.length} av ${list.length} DXF-filer inlagda${skipped ? ` (${skipped} filer var inte DXF och hoppades över)` : ""}.`);
}
let cadBatch = "";
async function addDxfFile(file, opts = {}, siblings = []) {
  if (!plan || !plan.calib) { alert("Kalibrera planen mot 3D (📐) först – CAD-ritningen placeras via modellens koordinater."); return false; }
  setBusy(`${cadBatch}Läser ${file.name}…`);
  try {
    let buf = await file.arrayBuffer();
    if (/\.dwg$/i.test(file.name)) { setBusy(`${cadBatch}Läser DWG ${file.name} (experimentellt)…`); try { buf = new TextEncoder().encode(await dwgToDxfText(buf)).buffer; } catch (e) { throw new Error("DWG: " + e.message + " Spara annars som DXF i CAD-programmet."); } }
    if (!/\.(dxf|dwg)$/i.test(file.name) && typeof cadvConvert === "function") {   // GeoJSON, KML, GPX, Shapefile, SVG, CSV, LandXML … görs om till DXF
      setBusy(`${cadBatch}Läser ${file.name}…`);
      const r = await cadvConvert(file, siblings, { anchor: plan.calib.model[0] });
      buf = new TextEncoder().encode(r.dxf).buffer;
      const info = [r.zone ? `koordinatsystem ${r.zone.name}` : r.crs && r.crs.kind === "local" ? "utan koordinater" : "", ...(r.notes || [])].filter(Boolean).join(" · ");
      if (info && typeof setSaveStatus === "function") setSaveStatus(`📐 ${file.name}: ${info}.`);
    }
    if (new TextDecoder().decode(buf.slice(0, 22)).startsWith("AutoCAD Binary DXF")) throw new Error("Binär DXF stöds inte – spara som ASCII-DXF.");
    await new Promise(r => setTimeout(r, 20));
    const dxf = parseDxf(decodeDxfText(buf));
    setBusy(`${cadBatch}Tolkar ${file.name}…`);
    await new Promise(r => setTimeout(r, 20));
    const geo = dxfToGeometry(dxf);
    if (!geo.length) throw new Error("Hittade inga linjer eller texter i filen.");
    // Enheter: $INSUNITS, annars den skala som lägger ritningen närmast planen.
    const pts = geo.filter(g => g.pts).slice(0, 5000).flatMap(g => [[g.pts[0], g.pts[1]]]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const m1 = plan.calib.model[0];
    // Extra test: filhuvudet anger ofta meter fast koordinaterna är i mm.
    // Om filens enhet lägger ritningen långt från planen men en annan skala
    // (mm/cm/dm) lägger den på plats används den i stället.
    const distOf = f => Math.hypot(cx * f - m1[0], cy * f - m1[1]);
    const best = CAD_UNITS.map(u => u.f).sort((a, b) => distOf(a) - distOf(b))[0];
    const declared = INSUNITS_M[dxf.header.insunits];
    let factor = declared || best, unitNote = "";
    if (declared && best !== declared && distOf(declared) > 2000 && distOf(best) < distOf(declared) / 20) {
      factor = best;
      unitNote = `Filen anger ${unitName(declared)} men hamnade ${Math.round(distOf(declared) / 1000)} km bort – tolkas som ${unitName(best)}.`;
    } else if (!declared) unitNote = `Ingen enhet i filen – tolkas som ${unitName(best)}.`;
    const dist = distOf(factor);
    if (dist > 20000 && !(typeof l3farBusy !== "undefined" && l3farBusy) && !await uiConfirm(`${file.name}: CAD-ritningen ligger ${Math.round(dist / 1000)} km från planens kalibreringspunkter. Ligger den verkligen i samma koordinatsystem som modellen? Lägg till ändå?`)) return false;
    // Kompakt lagring: mm-heltal relativt ett origo.
    const origin = [Math.round(cx * factor), Math.round(cy * factor)];
    const q = v => Math.round(v * factor * 1000);
    const ox = origin[0] * 1000, oy = origin[1] * 1000;
    const layerNames = [...new Set(geo.map(g => g.layer))].sort((a, b) => a.localeCompare(b, "sv"));
    const byKey = new Map(); let zMin = Infinity, has3d = false;
    const qz = v => { const m = Math.round(v * factor * 1000); if (m < zMin) zMin = m; if (m) has3d = true; return m; };
    geo.forEach(g => {
      const k = layerNames.indexOf(g.layer) + "|" + g.color;
      if (!byKey.has(k)) byKey.set(k, { l: layerNames.indexOf(g.layer), c: g.color, p: [], t: [], z: [], f: [] });
      const grp = byKey.get(k);
      if (g.pts) {
        const a = [];
        for (let j = 0; j < g.pts.length; j += 2) a.push(q(g.pts[j]) - ox, q(g.pts[j + 1]) - oy);
        if (g.closed) a.push(a[0], a[1]);
        grp.p.push(a);
        if (g.zs) { const z = g.zs.map(qz); if (g.closed) z.push(z[0]); grp.z.push(z); } else grp.z.push(null);   // höjd per punkt (3D) – platta linjer = null
      } else if (g.tris) {
        const a = []; for (let j = 0; j < g.tris.length; j += 3) a.push(q(g.tris[j]) - ox, q(g.tris[j + 1]) - oy, qz(g.tris[j + 2]));
        grp.f.push(a);
      } else grp.t.push([q(g.x) - ox, q(g.y) - oy, Math.round(g.h * factor * 1000), Math.round(g.rot * 10) / 10, g.text, g.align[0] + g.valign[0]]);
    });
    const groups3 = [...byKey.values()].map(gr => { if (!has3d) { delete gr.z; delete gr.f; } else { if (gr.z.every(v => v === null)) delete gr.z; if (!gr.f.length) delete gr.f; } return gr; });
    const data = { v: 1, origin, groups: groups3 };
    // 3D-ritning (t.ex. DWG med höjder): lägsta punkten läggs på planens nivå om höjderna ligger långt därifrån.
    let z3 = 0; if (has3d) { const m = zMin / 1000, ref = plan.calib.model[0][2] || 0; if (Math.abs(m - ref) > 30) { z3 = Math.round((ref - m) * 100) / 100; unitNote = (unitNote ? unitNote + " " : "") + `Höjderna i filen börjar på ${Math.round(m * 10) / 10} m – ritningen sänktes ${Math.abs(z3)} m så att den ligger vid planens nivå.`; } }
    setBusy(`${cadBatch}Laddar upp ${file.name}…`);
    await loadScript(PAKO_URL);
    const gz = pako.gzip(JSON.stringify(data));
    const id = ghNewId();
    const path = dataPath(`site_layers/${id}.cad.gz`);
    await ghUploadBinary(token, path, new Blob([gz], { type: "application/gzip" }), `Lägesplan: CAD ${file.name}`);
    const counts = {};
    geo.forEach(g => { counts[g.layer] = (counts[g.layer] || 0) + 1; });
    const rec = { id, type: "cad", name: file.name.replace(/\.(dxf|dwg)$/i, ""), path, factor, origin, unitNote: unitNote || null,
      layers: layerNames.map(n => ({ name: n, color: (dxf.layers[n] || {}).color || "#000000", n: counts[n], off: !!(dxf.layers[n] || {}).off })),
      stats: { lines: geo.filter(g => g.pts).length, texts: geo.filter(g => g.text).length, faces: geo.filter(g => g.tris).length, kb: Math.round(gz.length / 1024), ...(has3d ? { has3d: true } : {}) },
      ...(has3d && z3 ? { z3 } : {}),
      colorMode: "orig", color: "#1d4ed8", weight: 1, created_at: new Date().toISOString(), by: settings.userName || null };
    rec.layers.forEach(l => { if (l.off) ls(`cadl:${id}:${l.name}`).visible = false; });
    ls("cad:" + id).visible = true; saveLayerState();
    cadGeom.set(id, buildCadGeom(data));
    const sk = /\.dwg$/i.test(file.name) ? Object.entries(dwgSkipped) : []; if (sk.length) setTimeout(() => setSaveStatus(`DWG: ${sk.map(([t, c]) => c + " " + t).join(", ")} kunde inte läsas och ritas inte (t.ex. solider och snitt/fyllningar). Allt annat är med.`), 400);
    await saveSiteItem(rec, false, { record: false });
    buildCadSnap(); renderCad();
    setSaveStatus(`📐 ${rec.name}: ${rec.stats.lines} linjer, ${rec.stats.texts} texter${rec.stats.faces ? ", " + rec.stats.faces + " ytor" : ""} i ${rec.layers.length} lager. ${has3d ? "3D-form bevarad (höjder från filen)." : "Inga höjder i filen – ritningen är platt (2D)."}${unitNote ? " " + unitNote : ""}`);
    if (!opts.noTc && $("cadToTc") && $("cadToTc").checked) { // noTc: filen kom från Trimble Connect
      if (!window.opener || window.opener.closed) setSaveStatus("⚠ Originalet kunde inte sparas i Trimble Connect – öppna lägesplanen via 🗺️ i 4D-planering.");
      else askOpener("tcUpload", { folder: "Lägesplan", files: [file] }, 10 * 60 * 1000)
        .then(r => setSaveStatus(`☁ ${file.name} sparad i Trimble Connect (${r.folder || "Lägesplan"}).`))
        .catch(e => setSaveStatus("⚠ Kunde inte spara i Trimble Connect: " + e.message));
    }
    return true;
  } catch (e) {
    alert(`Kunde inte läsa ${file.name}: ` + e.message);
    return false;
  } finally {
    setBusy("");
  }
}
function buildCadGeom(data) {
  return {
    origin: data.origin,
    groups: data.groups.map(g => {
      const path = new Path2D();
      let segs = 0;
      g.p.forEach(a => { path.moveTo(a[0], a[1]); for (let j = 2; j < a.length; j += 2) path.lineTo(a[j], a[j + 1]); segs += a.length / 2 - 1; });
      return { l: g.l, c: g.c, path, raw: g.p, texts: g.t, segs, z: g.z || null, f: g.f || null };
    }),
  };
}
const cadLoading = new Map();
async function ensureCadGeom(rec) {
  if (cadGeom.has(rec.id)) return cadGeom.get(rec.id);
  if (!cadLoading.has(rec.id)) cadLoading.set(rec.id, (async () => {
    const key = "cad:" + rec.id, lbl = `Hämtar CAD-lagret ${rec.name || ""}`.trim();
    busyProgress(key, lbl, 0);
    await loadScript(PAKO_URL);
    const url = await ghReadBinaryUrl(token, rec.path, busyStep(key, lbl, 0.05, 0.8));
    const buf = await (await fetch(url)).arrayBuffer();
    URL.revokeObjectURL(url);
    busyProgress(key, lbl, 0.85);
    const g = buildCadGeom(JSON.parse(pako.ungzip(new Uint8Array(buf), { to: "string" })));
    if (typeof cadApplyShift === "function") cadApplyShift(rec, g); // förskjutning satt i 3D-vyn (rec.shift)
    cadGeom.set(rec.id, g);
    return g;
  })().finally(() => { cadLoading.delete(rec.id); busyProgress("cad:" + rec.id, "", null); }));
  return cadLoading.get(rec.id);
}
/* Flera DXF:er: sex åt gången i stället för en i taget (Victor 2026-10-07: optimera – 34 DXF:er
   hämtades efter varandra innan något kunde ritas). Fel för en fil stoppar inte de andra. */
async function ensureCadGeoms(list, conc = 6, onEach = null) {
  const queue = list.filter(r => !cadGeom.has(r.id));
  const worker = async () => { for (let r = queue.shift(); r; r = queue.shift()) { try { await ensureCadGeom(r); } catch (e) { console.warn("Kunde inte hämta CAD", r.name, e); } if (onEach) onEach(r); } };
  await Promise.all(Array.from({ length: Math.min(conc, queue.length) }, worker));
}
/* Skala om en inlagd ritning till en annan enhet (t.ex. om den hamnat fel
   för att filen var i mm). Geometrin räknas om och sparas på nytt. */
async function rescaleCad(rec, newFactor) {
  if (rec.virtual) return;
  const k = newFactor / (rec.factor || 1);
  if (!Number.isFinite(k) || Math.abs(k - 1) < 1e-9) return;
  setBusy(`Skalar om ${rec.name} till ${unitName(newFactor)}…`);
  try {
    const g = await ensureCadGeom(rec);
    const o = g.origin, no = [Math.round(o[0] * k), Math.round(o[1] * k)];
    // mm-heltal relativt origo: ny = (origo·1000 + gammal)·k − nytt origo·1000
    const tx = v => Math.round((o[0] * 1000 + v) * k - no[0] * 1000), ty = v => Math.round((o[1] * 1000 + v) * k - no[1] * 1000);
    const data = { v: 1, origin: no, groups: g.groups.map(gr => ({
      l: gr.l, c: gr.c,
      p: gr.raw.map(a => a.map((v, i) => i % 2 ? ty(v) : tx(v))),
      ...(gr.z ? { z: gr.z.map(a => a && a.map(v => Math.round(v * k))) } : {}),
      ...(gr.f ? { f: gr.f.map(a => a.map((v, i) => i % 3 === 0 ? tx(v) : i % 3 === 1 ? ty(v) : Math.round(v * k))) } : {}),
      t: gr.texts.map(([x, y, h, rot, str, al]) => [tx(x), ty(y), Math.round(h * k), rot, str, al]),
    })) };
    const m1 = plan && plan.calib ? plan.calib.model[0] : null;
    const dist = m1 ? Math.hypot(no[0] - m1[0], no[1] - m1[1]) : 0;
    if (dist > 20000 && !await uiConfirm(`Med ${unitName(newFactor)} hamnar ritningen ${Math.round(dist / 1000)} km från planen. Skala om ändå?`)) { renderCadSettings(); return; }
    await loadScript(PAKO_URL);
    const gz = pako.gzip(JSON.stringify(data));
    // Ny fil – originalet ligger kvar (skrivs aldrig över).
    const newPath = dataPath(`site_layers/${rec.id}.${ghNewId().slice(0, 8)}.cad.gz`);
    await ghUploadBinary(token, newPath, new Blob([gz], { type: "application/gzip" }), `Lägesplan: CAD ${rec.name} i ${unitName(newFactor)}`);
    cadGeom.set(rec.id, buildCadGeom(data));
    await saveSiteItem({ ...rec, path: newPath, prevPaths: [...(rec.prevPaths || []), rec.path], factor: newFactor, origin: no, shift: null, unitNote: `Omskalad till ${unitName(newFactor)}.`, stats: { ...rec.stats, kb: Math.round(gz.length / 1024) } }, false, { record: false });
    buildCadSnap(); renderCad();
    setSaveStatus(`📐 ${rec.name} är omskalad till ${unitName(newFactor)}.`);
  } catch (e) {
    alert("Kunde inte skala om ritningen: " + e.message);
    renderCadSettings();
  } finally { setBusy(""); }
}
async function deleteCad(rec) {
  if (rec.virtual) { if (typeof ifc2dClear === "function") ifc2dClear(); return; }
  if (!await uiConfirm(`Ta bort CAD-ritningen "${rec.name}" från lägesplanen?`)) return;
  cadGeom.delete(rec.id);
  await saveSiteItem(rec, true, { record: false });
  ghDeleteBinary(token, rec.path, "Lägesplan: ta bort CAD");
  buildCadSnap(); renderCad();
}

// ---------------------------------------------------------------------
// Rita
// ---------------------------------------------------------------------
const cadLayerOn = (rec, name) => ls(`cadl:${rec.id}:${name}`).visible;
/* Egna färger per lagernamn (Victors önskemål 2026-10-01): gäller alla DXF-
   ritningar med lagret, sparas för projektet i lagermetan. Går före både
   originalfärgen och "en färg för hela ritningen". cadColorPreview = medan
   man drar i färgväljaren (sparas när man släpper). */
const cadColorKey = name => String(name).trim().toUpperCase();
let cadColorPreview = null;
function cadColorOverride(name) {
  const k = cadColorKey(name);
  if (cadColorPreview && cadColorPreview.k === k) return cadColorPreview.c;
  const m = siteItems.find(x => x.id === "layermeta");
  return (m && m.cadColors && m.cadColors[k]) || null;
}
const cadShown = c => (c === "#000000" || c === "#ffffff" ? "#111827" : c);
function cadLayerColor(rec, name, orig) { return cadColorOverride(name) || (rec.colorMode === "mono" ? rec.color : cadShown(orig || "#000000")); }
async function setCadColor(name, color) {
  const m = layerMeta();
  m.cadColors = { ...(m.cadColors || {}) };
  if (color) m.cadColors[cadColorKey(name)] = color; else delete m.cadColors[cadColorKey(name)];
  cadColorPreview = null;
  await saveLayerMeta(m);
  renderCad();
}
/* Utskriftslayoutens val för DXF:erna i en ritning (Victors önskemål 2026-10-06), satta medan
   ritningen ritas: lw = linjetjocklek (×), minTextMm = minsta texthöjd på papperet (null = som
   på skärmen), hideText = inga texter, pxPerMm = canvas-px per mm på papperet. */
let cadPrintOpts = null;
/* Penntabell för utskriftslayouten (Victor 2026-12-01: "linjens färg ska styra tjockleken … tabell på alla färger"): el.pens = { "#rrggbb": mm på papperet }
   (0 = dölj färgen). Ritas via cadPrintOpts.pens; färgnyckeln är färgen som lagret faktiskt ritas i. */
const cadPenKey = c => String(c || "").trim().toLowerCase();
const cadPenOf = col => { const p = cadPrintOpts && cadPrintOpts.pens; if (!p) return null; const v = p[cadPenKey(col)]; return v == null || v === "" ? null : Number(v); };
const CAD_PRINT_TEXT_SKIP_MM = 0.3; // mindre än så blir bara en prick även i utskrift
/* Ritar alla tända CAD-ritningar. stageToCanvas = [a,b,c,d,e,f] från stage-px till ctx. */
function drawCad(ctx, stageToCanvas, pxScale = 1, only = null) {
  if (!plan || !plan.calib) return;
  const o0 = mToPx([0, 0]), ex = mToPx([1, 0]), ey = mToPx([0, 1]);
  const M = [ex[0] - o0[0], ex[1] - o0[1], ey[0] - o0[0], ey[1] - o0[1], o0[0], o0[1]]; // modell (m) -> stage-px
  cads().filter(r => ls("cad:" + r.id).visible && cadGeom.has(r.id) && (!only || r.id === only) && !(typeof cdeActive === "function" && cdeActive() === r.id)).forEach(r => {   // ritningen som redigeras ritas av lagesplan-cadedit.js
    const g = cadGeom.get(r.id);
    const G = mulAffine(stageToCanvas, mulAffine(M, [0.001, 0, 0, 0.001, g.origin[0], g.origin[1]]));
    const s = Math.hypot(G[0], G[1]);
    ctx.save();
    ctx.globalAlpha = layerOpacity("cad:" + r.id);
    ctx.setTransform(...G);
    ctx.lineWidth = Math.max(0.6, (Number(r.weight) || 1)) * (cadPrintOpts ? cadPrintOpts.lw || 1 : 1) * pxScale / s;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const names = r.layers.map(l => l.name);
    g.groups.forEach(gr => {
      if (!cadLayerOn(r, names[gr.l])) return;
      const col = cadLayerColor(r, names[gr.l], gr.c), pen = cadPenOf(col);
      if (pen === 0) return;                                              // färgen är dold i penntabellen
      ctx.strokeStyle = col;
      if (pen != null && cadPrintOpts.pxPerMm) { const w0 = ctx.lineWidth; ctx.lineWidth = pen * cadPrintOpts.pxPerMm / s; ctx.stroke(gr.path); ctx.lineWidth = w0; }   // tjocklek i mm på papperet
      else ctx.stroke(gr.path);
    });
    // Texter (hoppar över de som blir oläsligt små). I utskriften: på papperets mått, med minsta höjd.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const P = cadPrintOpts;
    g.groups.forEach(gr => {
      if (!gr.texts.length || !cadLayerOn(r, names[gr.l]) || (P && P.hideText)) return;
      ctx.fillStyle = cadLayerColor(r, names[gr.l], gr.c);
      gr.texts.forEach(([x, y, h, rot, str, al]) => {
        let hp = h * s;
        if (P && P.pxPerMm) {
          if (hp < CAD_PRINT_TEXT_SKIP_MM * P.pxPerMm && !P.minTextMm) return;
          if (P.minTextMm) hp = Math.max(hp, P.minTextMm * P.pxPerMm);
          if (hp < 1) return;
        } else if (hp < 3 * pxScale) return;
        const [px, py] = applyAffine(G, [x, y]);
        // Rotation: modellens vinkel genom transformen (y-axeln vänds).
        const a = rot * Math.PI / 180;
        const d = [G[0] * Math.cos(a) + G[2] * Math.sin(a), G[1] * Math.cos(a) + G[3] * Math.sin(a)];
        ctx.save();
        ctx.translate(px, py); ctx.rotate(Math.atan2(d[1], d[0]));
        ctx.font = `${hp}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = al[0] === "c" ? "center" : al[0] === "r" ? "right" : "left";
        ctx.textBaseline = { t: "top", m: "middle", b: "bottom" }[al[1]] || "alphabetic";
        const lines = String(str).split("\n");
        lines.forEach((ln, k) => ctx.fillText(ln, 0, k * hp * 1.25));
        ctx.restore();
      });
    });
    ctx.restore();
  });
}
/* Vad som ska ritas som vektorer i PDF-utskriften: de tända CAD-ritningarna
   och lagren just nu (anropas medan ritningsytans lagerval är aktivt). */
function cadVectorPlan() {
  if (!plan || !plan.calib) return [];
  return cads().filter(r => ls("cad:" + r.id).visible && cadGeom.has(r.id)).map(r => {
    const g = cadGeom.get(r.id), names = r.layers.map(l => l.name);
    return { rec: r, g, opacity: layerOpacity("cad:" + r.id), weight: Number(r.weight) || 1, lwMul: cadPrintOpts ? cadPrintOpts.lw || 1 : 1,
      minTextMm: cadPrintOpts ? cadPrintOpts.minTextMm : null, hideText: !!(cadPrintOpts && cadPrintOpts.hideText),
      groups: g.groups.filter(gr => cadLayerOn(r, names[gr.l])).map(gr => { const color = cadLayerColor(r, names[gr.l], gr.c); return { gr, color, pen: cadPenOf(color) }; }).filter(x => x.pen !== 0) };
  });
}
/* Ritar CAD-planen som vektorer i en jsPDF-sida. stageToPage: stage-px -> mm
   på sidan; clip = [x, y, w, h] (ritningsramen); lwPerWeight = linjebredd i
   mm per viktenhet (samma tjocklek som i bilden). */
function drawCadVectorsToPdf(doc, list, stageToPage, clip, lwPerWeight, ptMm) {
  if (!list.length) return;
  const o0 = mToPx([0, 0]), ex = mToPx([1, 0]), ey = mToPx([0, 1]);
  const M = [ex[0] - o0[0], ex[1] - o0[1], ey[0] - o0[0], ey[1] - o0[1], o0[0], o0[1]];
  const [cx, cy, cw, ch] = clip;
  doc.saveGraphicsState();
  doc.rect(cx, cy, cw, ch, null); doc.clip(); doc.discardPath();
  list.forEach(({ g, opacity, weight, groups, lwMul = 1, minTextMm = null, hideText = false }) => {
    const G = mulAffine(stageToPage, mulAffine(M, [0.001, 0, 0, 0.001, g.origin[0], g.origin[1]]));
    const s = Math.hypot(G[0], G[1]);
    doc.saveGraphicsState();
    if (opacity < 1 && doc.GState) doc.setGState(new doc.GState({ opacity, "stroke-opacity": opacity }));
    doc.setLineWidth(Math.max(0.6, weight) * lwMul * lwPerWeight);
    doc.setLineCap("round"); doc.setLineJoin("round");
    groups.forEach(({ gr, color, pen }) => {
      doc.setDrawColor(color);
      if (pen != null) doc.setLineWidth(pen);                              // penntabellen: mm på papperet
      else doc.setLineWidth(Math.max(0.6, weight) * lwMul * lwPerWeight);
      (gr.raw || []).forEach(a => {
        if (a.length < 4) return;
        const pts = [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i + 1 < a.length; i += 2) {
          const p = applyAffine(G, [a[i], a[i + 1]]);
          pts.push(p);
          if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
        }
        if (x1 < cx || x0 > cx + cw || y1 < cy || y0 > cy + ch) return; // utanför ramen
        const d = [];
        for (let i = 1; i < pts.length; i++) d.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
        doc.lines(d, pts[0][0], pts[0][1], [1, 1], "S", false);
      });
    });
    // Texter som riktig text (skarp och sökbar)
    groups.forEach(({ gr, color }) => {
      if (!gr.texts || !gr.texts.length || hideText) return;
      doc.setTextColor(color);
      gr.texts.forEach(([x, y, h, rot, str, al]) => {
        let hp = h * s;
        if (minTextMm) hp = Math.max(hp, minTextMm);
        else if (hp < CAD_PRINT_TEXT_SKIP_MM) return;
        const [px, py] = applyAffine(G, [x, y]);
        if (px < cx - 50 || px > cx + cw + 50 || py < cy - 50 || py > cy + ch + 50) return;
        const a = rot * Math.PI / 180;
        const dv = [G[0] * Math.cos(a) + G[2] * Math.sin(a), G[1] * Math.cos(a) + G[3] * Math.sin(a)];
        const angle = -Math.atan2(dv[1], dv[0]) * 180 / Math.PI;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(hp / ptMm);
        const align = al[0] === "c" ? "center" : al[0] === "r" ? "right" : "left";
        const baseline = { t: "top", m: "middle", b: "bottom" }[al[1]] || "alphabetic";
        String(str).split("\n").forEach((ln, k) => {
          const off = k * hp * 1.25, ox = -Math.sin(-angle * Math.PI / 180) * off, oy = Math.cos(-angle * Math.PI / 180) * off;
          doc.text(ln, px + ox, py + oy, { angle, align, baseline });
        });
      });
    });
    doc.restoreGraphicsState();
  });
  doc.restoreGraphicsState();
}
let cadTimer = 0, cadSeq = 0;
function scheduleCadRender() { clearTimeout(cadTimer); cadTimer = setTimeout(renderCad, 60); }
/* Varje DXF-fil ritas på en egen yta (canvas.cadfile) så att den kan ligga på sin egen nivå
   i ritordningen (lagerlistan, applyLayerOrder). */
function cadFileCanvas(key, create = true) {
  let c = document.querySelector(`#stage canvas.cadfile[data-key="${CSS.escape(key)}"]`);
  if (!c && create) {
    c = document.createElement("canvas"); c.className = "cadfile"; c.dataset.key = key; c.width = 0;
    const ref = $("cadCanvas"); ref.parentNode.insertBefore(c, ref);
  }
  return c;
}
async function renderCad() {
  const c0 = $("cadCanvas");
  if (!c0) return;
  const seq = ++cadSeq;
  const list = (plan && plan.calib && viewport) ? cads().filter(r => ls("cad:" + r.id).visible) : [];
  await ensureCadGeoms(list);
  if (seq !== cadSeq) return;
  if (list.some(r => cadGeom.has(r.id)) && !cadSnapIndex) buildCadSnap();
  const want = new Set(list.map(r => "cad:" + r.id));
  document.querySelectorAll("#stage canvas.cadfile").forEach(c => { if (!want.has(c.dataset.key)) c.remove(); });
  if (!list.length) return;
  const [x0, y0, x1, y1] = visibleStageBox();
  const dpr = window.devicePixelRatio || 1, s = view.scale * dpr;
  list.forEach(r => {
    const c = cadFileCanvas("cad:" + r.id);
    c.width = Math.ceil((x1 - x0) * s); c.height = Math.ceil((y1 - y0) * s);
    Object.assign(c.style, { display: "", left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    drawCad(ctx, [s, 0, 0, s, -x0 * s, -y0 * s], dpr, r.id);
  });
  if (typeof applyLayerOrder === "function") applyLayerOrder();
}
/* Export (PNG/PDF/video): ox, oy och scale som för ortofotot. only = en fil (ritordningen). */
function drawCadForExport(ctx, ox, oy, scale, only = null) {
  drawCad(ctx, [scale, 0, 0, scale, ox, oy], Math.max(1, scale), only);
}

// ---------------------------------------------------------------------
// Fästning mot CAD-linjerna
// ---------------------------------------------------------------------
let cadSnapIndex = null; // { cell, grid } i PDF-punkter
function buildCadSnap() {
  cadSnapIndex = null;
  if (!plan || !plan.calib) return;
  const cell = 25, grid = new Map();
  let n = 0;
  cads().filter(r => ls("cad:" + r.id).visible && cadGeom.has(r.id)).forEach(r => {
    const g = cadGeom.get(r.id), names = r.layers.map(l => l.name);
    const P = (x, y) => modelToPdf(g.origin[0] + x / 1000, g.origin[1] + y / 1000);
    g.groups.forEach(gr => {
      if (!cadLayerOn(r, names[gr.l])) return;
      gr.raw.forEach(a => {
        let prev = P(a[0], a[1]);
        for (let j = 2; j < a.length && n < 400000; j += 2) {
          const cur = P(a[j], a[j + 1]), sg = [prev, cur]; prev = cur; n++;
          const gx0 = Math.floor(Math.min(sg[0][0], sg[1][0]) / cell), gx1 = Math.floor(Math.max(sg[0][0], sg[1][0]) / cell);
          const gy0 = Math.floor(Math.min(sg[0][1], sg[1][1]) / cell), gy1 = Math.floor(Math.max(sg[0][1], sg[1][1]) / cell);
          if ((gx1 - gx0 + 1) * (gy1 - gy0 + 1) > 400) continue;
          for (let ix = gx0; ix <= gx1; ix++) for (let iy = gy0; iy <= gy1; iy++) { const k = ix + "," + iy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(sg); }
        }
      });
    });
  });
  if (n) cadSnapIndex = { cell, grid };
}

// ---------------------------------------------------------------------
// Lagerpanelen: en rad per DXF och (utfällt) en rad per CAD-lager
// ---------------------------------------------------------------------
function cadRowsHtml(r, opts) {
  const key = "cad:" + r.id;
  const open = layerState["cadopen:" + r.id] === true;
  const parent = layerRow(key, `<button class="cad-toggle" title="Visa CAD-lagren">${open ? "▾" : "▸"}</button><span class="cad-name" title="Dubbelklicka för att byta namn">📐 ${escHtml(r.name)}</span> <small>${r.layers.length} lager</small>${r.created_at ? `<span class="cad-date" title="Uppladdad ${escHtml(new Date(r.created_at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }))}${r.by ? " av " + escHtml(r.by) : ""}">${escHtml(String(r.created_at).slice(0, 10))}</span>` : ""}`, { del: true, ...opts });
  const kids = r.layers.map(l => {
    // Färgrutan är en färgväljare (Victors önskemål 2026-10-02): färgen gäller lagret i alla DXF-ritningar.
    const col = cadLayerColor(r, l.name, l.color), ov = cadColorOverride(l.name);
    const sw = `<label class="cad-sw ca-sw${ov ? " own" : ""}" style="background:${escHtml(col)}" title="Klicka för att byta färg på lagret (gäller alla DXF-ritningar med lagret)"><input type="color" class="cl-color" data-cname="${escHtml(l.name)}" value="${escHtml(/^#[0-9a-f]{6}$/i.test(col) ? col.toLowerCase() : "#111827")}" /></label>`;
    const reset = ov ? `<button type="button" class="ca-reset cl-reset" data-cname="${escHtml(l.name)}" title="Återställ originalfärgen från DXF:en">↺</button>` : "";
    return layerRow(`cadl:${r.id}:${l.name}`, `${sw}${escHtml(l.name)} <small>${l.n}</small>`, { side: reset, noOpacity: true, sub: true, inFolder: opts.inFolder, hidden: opts.hidden || !open, cadSub: true });
  });
  return parent + kids.join("");
}
function bindCadRows(el) {
  el.querySelectorAll('.layer-row[data-layer^="cad:"]').forEach(row => {
    const r = cads().find(x => "cad:" + x.id === row.dataset.layer);
    if (!r) return;
    row.querySelector(".cad-toggle").onclick = e => { e.stopPropagation(); layerState["cadopen:" + r.id] = layerState["cadopen:" + r.id] !== true; saveLayerState(); renderLayerPanel(); };
    row.querySelector(".cad-name").ondblclick = async () => {
      const name = (await uiPrompt("Namn på CAD-ritningen:", r.name) || "").trim();
      if (name && name !== r.name) await saveSiteItem({ ...r, name }, false, { record: false });
    };
    row.querySelector(".lr-del").onclick = () => deleteCad(r);
  });
  el.querySelectorAll(".cl-color").forEach(pick => {
    const sw = pick.closest(".ca-sw"), name = pick.dataset.cname;
    sw.addEventListener("click", e => e.stopPropagation());
    sw.addEventListener("mousedown", e => e.stopPropagation());
    pick.oninput = () => { cadColorPreview = { k: cadColorKey(name), c: pick.value }; sw.style.background = pick.value; renderCad(); };
    pick.onchange = () => setCadColor(name, pick.value);
  });
  el.querySelectorAll(".cl-reset").forEach(b => b.onclick = e => { e.stopPropagation(); setCadColor(b.dataset.cname, null); });
}
/* "Alla DXF-lager" (Victors önskemål 2026-10-01): lager med samma namn i
   flera DXF-filer slås ihop till en rad, så man kan tända/släcka t.ex. "TEXT"
   i alla ritningar på en gång. Namnen jämförs utan skillnad på stora/små
   bokstäver (som i AutoCAD). Visas när det finns minst två DXF-filer. */
function cadMergedLayers() {
  const map = new Map();
  cads().forEach(r => r.layers.forEach(l => {
    const k = String(l.name).trim().toUpperCase();
    if (!map.has(k)) map.set(k, { name: l.name, color: l.color, n: 0, keys: [] });
    const m = map.get(k);
    m.n += l.n || 0;
    m.keys.push(`cadl:${r.id}:${l.name}`);
  }));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "sv"));
}
function cadAllRowsHtml() {
  if (typeof cads !== "function" || cads().length < 2) return "";
  const merged = cadMergedLayers();
  const open = layerState["cadall-open"] === true;
  const files = cads(), nOn = files.filter(r => ls("cad:" + r.id).visible).length;
  const head = `<div class="layer-row cadall-row" data-cadall="1">
      <input type="checkbox" class="ca-vis"${nOn ? " checked" : ""} data-mixed="${nOn > 0 && nOn < files.length ? 1 : 0}" title="Tänd/släck alla DXF-ritningar" />
      <span class="ln"><button class="cad-toggle ca-toggle" title="Visa lagren">${open ? "▾" : "▸"}</button>📐 Alla DXF-lager <small>${merged.length} lager i ${files.length} ritningar</small></span>
    </div>`;
  const kids = merged.map((m, i) => {
    const on = m.keys.filter(k => ls(k).visible).length;
    const ov = cadColorOverride(m.name), col = ov || cadShown(m.color || "#000000");
    const sw = `<label class="cad-sw ca-sw${ov ? " own" : ""}" style="background:${escHtml(col)}" title="Klicka för att välja färg för lagret i alla DXF-ritningar"><input type="color" class="ca-color" value="${escHtml(/^#[0-9a-f]{6}$/i.test(col) ? col.toLowerCase() : "#111827")}" /></label>`;
    const reset = ov ? `<button type="button" class="ca-reset" title="Återställ originalfärgen från DXF:en">↺</button>` : "";
    return `<div class="layer-row cadall-sub" data-cadall-i="${i}">
      <input type="checkbox" class="ca-l"${on ? " checked" : ""} data-mixed="${on > 0 && on < m.keys.length ? 1 : 0}" title="Tänd/släck lagret i alla DXF-ritningar" />
      <span class="ln" title="${escHtml(m.name)}">${sw}${escHtml(m.name)} <small>${m.keys.length > 1 ? `i ${m.keys.length} ritningar` : "1 ritning"}</small>${reset}</span>
    </div>`;
  });
  return head + (open ? `<div class="cadall-list">${kids.join("")}</div>` : "");
}
function bindCadAllRows(el) {
  const head = el.querySelector(".cadall-row");
  if (!head) return;
  const merged = cadMergedLayers();
  const redraw = () => { saveLayerState(); buildCadSnap(); renderCad(); renderLayerPanel(); };
  const vis = head.querySelector(".ca-vis");
  vis.indeterminate = vis.dataset.mixed === "1";
  vis.onchange = () => { cads().forEach(r => { ls("cad:" + r.id).visible = vis.checked; }); redraw(); };
  head.querySelector(".ca-toggle").onclick = e => { e.stopPropagation(); layerState["cadall-open"] = layerState["cadall-open"] !== true; saveLayerState(); renderLayerPanel(); };
  el.querySelectorAll(".cadall-sub").forEach(row => {
    const m = merged[Number(row.dataset.cadallI)], c = row.querySelector(".ca-l");
    c.indeterminate = c.dataset.mixed === "1";
    c.onchange = () => { m.keys.forEach(k => { ls(k).visible = c.checked; }); redraw(); };
    const pick = row.querySelector(".ca-color"), sw = row.querySelector(".ca-sw");
    // Visa direkt medan man väljer, spara när färgväljaren stängs.
    pick.oninput = () => { cadColorPreview = { k: cadColorKey(m.name), c: pick.value }; sw.style.background = pick.value; renderCad(); };
    pick.onchange = () => setCadColor(m.name, pick.value);
    const rs = row.querySelector(".ca-reset");
    if (rs) rs.onclick = e => { e.stopPropagation(); setCadColor(m.name, null); };
  });
}
function renderCadSettings() {
  const box = $("cadSettings");
  if (!box) return;
  const list = cads();
  box.classList.toggle("hidden", !list.length);
  if (!list.length) return;
  const sel = $("cadSel"), cur = sel.value;
  sel.innerHTML = list.map(r => `<option value="${escHtml(r.id)}">${escHtml(r.name)}</option>`).join("");
  if (list.some(r => r.id === cur)) sel.value = cur;
  const r = list.find(x => x.id === sel.value) || list[0];
  $("cadColorMode").value = r.colorMode || "orig";
  $("cadColor").value = r.color || "#1d4ed8";
  $("cadColor").disabled = r.colorMode !== "mono";
  $("cadWeight").value = r.weight || 1;
  const us = $("cadUnit");
  us.innerHTML = CAD_UNITS.map(u => `<option value="${u.f}"${Math.abs(u.f - (r.factor || 1)) < 1e-12 ? " selected" : ""}>${u.n}</option>`).join("");
  $("cadInfo").textContent = `${r.stats.lines} linjer · ${r.stats.texts} texter · ${r.layers.length} lager · ${r.stats.kb} kB${r.unitNote ? " · " + r.unitNote : ""}`;
}
async function updateCadSetting(patch) {
  const r = cads().find(x => x.id === $("cadSel").value);
  if (!r) return;
  await saveSiteItem({ ...r, ...patch }, false, { record: false });
  renderCad();
}
function bindCad() {
  $("btnAddDxf").onclick = () => $("dxfInput").click();
  if ($("btnCadEdit")) $("btnCadEdit").onclick = () => { const id = $("cadSel").value; if (id && typeof cdeStart === "function") cdeStart(id).catch(e => alert("Kunde inte starta redigeringen: " + e.message)); };
  $("dxfInput").onchange = e => { const f = [...e.target.files]; e.target.value = ""; if (f.length) addDxfFiles(f); };
  $("cadSel").onchange = renderCadSettings;
  $("cadColorMode").onchange = e => updateCadSetting({ colorMode: e.target.value });
  $("cadColor").onchange = e => updateCadSetting({ color: e.target.value });
  $("cadWeight").onchange = e => updateCadSetting({ weight: Number(e.target.value) || 1 });
  $("cadUnit").onchange = e => { const r = cads().find(x => x.id === $("cadSel").value); if (r) rescaleCad(r, Number(e.target.value)); };
}
bindCad();
