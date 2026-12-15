/* Riktig text och former som 3D-geometri i IFC (Victor 2026-12-15 om kommentarsskyltarna: "Ser fortfarande väldigt basic och ful ut").
   Streckfonten i ifc-writer.js har bara versaler och ett tunt streck. Här ritas texten (eller en ikon) med webbläsarens typsnitt på en canvas,
   konturerna spåras (marching squares), förenklas och trianguleras (THREE.ShapeUtils), och blir en sluten kropp (IfcTriangulatedFaceSet) med tjocklek.
   Allt i ett lokalt XY-plan (meter) med tjockleken i +Z, som ifcTextSolid – så det kan läggas på en skylt på samma sätt. */
const IFC_CT = { px: 48, font: '"Segoe UI", "Segoe UI Variable", Arial, "Helvetica Neue", sans-serif', tol: 1.0, smooth: 0 };   // 48 px per radhöjd och 1 px tolerans: skarp text och ungefär 150 kB per kommentar (Victor 2026-12-15: "minimera filstorleken")

function ifcCtFont(weight, px) { return `${weight || 400} ${px}px ${IFC_CT.font}`; }
let ifcCtCanvas = null;
function ifcCtCtx(w, h) {
  if (!ifcCtCanvas) ifcCtCanvas = document.createElement("canvas");
  ifcCtCanvas.width = Math.max(4, Math.ceil(w)); ifcCtCanvas.height = Math.max(4, Math.ceil(h));
  const g = ifcCtCanvas.getContext("2d", { willReadFrequently: true });
  g.clearRect(0, 0, ifcCtCanvas.width, ifcCtCanvas.height); g.fillStyle = "#000"; g.strokeStyle = "#000";
  return g;
}
/* Textens bredd i meter för en viss höjd (h = radhöjden, versalhöjd ≈ 0,7 h). */
function ifcCanvasTextWidth(text, h, weight) {
  const g = ifcCtCtx(8, 8); g.font = ifcCtFont(weight, IFC_CT.px);
  return g.measureText(String(text)).width * h / IFC_CT.px;
}

/* Konturer ur en binär bild (alpha > 127). Ger slutna slingor i pixelkoordinater (y nedåt). */
function ifcCtTrace(img, W, H) {
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && img[(y * W + x) * 4 + 3] > 127;
  // Kanter mellan celler: varje kant går från hörn till hörn med fylld yta till vänster. Hörn (x,y) i pixelhörn.
  const next = new Map(), key = (x, y) => y * (W + 2) + x;
  const add = (x0, y0, x1, y1) => { const k = key(x0, y0); if (!next.has(k)) next.set(k, []); next.get(k).push([x1, y1]); };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a = on(x, y), b = on(x + 1, y), c = on(x, y + 1);
    if (a !== b) { if (a) add(x + 1, y + 1, x + 1, y); else add(x + 1, y, x + 1, y + 1); }   // lodrät kant mellan (x,y) och (x+1,y)
    if (a !== c) { if (a) add(x, y + 1, x + 1, y + 1); else add(x + 1, y + 1, x, y + 1); }   // vågrät kant mellan (x,y) och (x,y+1)
  }
  const loops = [];
  for (const [k0, outs] of next) {
    while (outs.length) {
      const sx = k0 % (W + 2), sy = Math.floor(k0 / (W + 2)), loop = [[sx, sy]];
      let [cx, cy] = outs.pop(), prev = [sx, sy];
      let guard = 0;
      while (!(cx === sx && cy === sy) && guard++ < 1e6) {
        loop.push([cx, cy]);
        const o = next.get(key(cx, cy)); if (!o || !o.length) break;
        // Vid en korsning: välj den kant som svänger mest åt vänster (håller ihop diagonala pixlar rätt).
        let bi = 0;
        if (o.length > 1) { const dx = cx - prev[0], dy = cy - prev[1]; bi = o.findIndex(([nx, ny]) => (dx * (ny - cy) - dy * (nx - cx)) < 0); if (bi < 0) bi = 0; }
        prev = [cx, cy]; [cx, cy] = o.splice(bi, 1)[0];
      }
      if (loop.length >= 4) loops.push(loop);
    }
  }
  return loops;
}
/* Ramer–Douglas–Peucker på en sluten slinga. Slingan delas först vid sina ytterpunkter (minsta/största x och y), så att smala former
   (1–2 bildpunkter breda streck, t.ex. "l" och "i") behåller sin bredd i stället för att klappa ihop till en linje och försvinna. */
function ifcCtSimplify(pts, tol) {
  if (pts.length < 8) return pts;
  const n = pts.length, P = pts.concat([pts[0]]);
  const rdp = (a, b, out) => {
    let md = 0, mi = -1; const [x0, y0] = P[a], [x1, y1] = P[b], L = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((x1 - x0) * (y0 - P[i][1]) - (x0 - P[i][0]) * (y1 - y0)) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { rdp(a, mi, out); rdp(mi, b, out); } else out.push(P[b]);
  };
  let ix = [0, 0, 0, 0];
  for (let i = 1; i < n; i++) {
    if (pts[i][0] < pts[ix[0]][0]) ix[0] = i; if (pts[i][0] > pts[ix[1]][0]) ix[1] = i;
    if (pts[i][1] < pts[ix[2]][1]) ix[2] = i; if (pts[i][1] > pts[ix[3]][1]) ix[3] = i;
  }
  const A = [...new Set([0, ...ix, n])].sort((a, b) => a - b), out = [P[0]];
  for (let k = 0; k + 1 < A.length; k++) rdp(A[k], A[k + 1], out);
  if (out.length > 1 && out[out.length - 1][0] === out[0][0] && out[out.length - 1][1] === out[0][1]) out.pop();
  return out;
}
const ifcCtArea = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; };
const ifcCtInside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };

/* Ritar med draw(g, px) på en canvas (w×h meter, px pixlar per meter) och gör en sluten kropp av det som fylldes.
   Returnerar IFC-referensen till ett IfcTriangulatedFaceSet (eller null), med stil. x0,y0 = canvasens övre vänstra hörn i det lokala planet. */
function ifcCanvasSolid(doc, { w, h, ppm, x0, y0, t, style, draw, flat, tol }) {
  if (typeof THREE === "undefined" || !THREE.ShapeUtils || typeof document === "undefined") return null;
  const pad = 3, W = Math.ceil(w * ppm) + pad * 2, H = Math.ceil(h * ppm) + pad * 2;
  if (W * H > 24e6) return null;
  const g = ifcCtCtx(W, H); g.save(); g.translate(pad, pad); draw(g, ppm); g.restore();
  const img = g.getImageData(0, 0, W, H).data;
  // Trappstegen från pixelkanterna jämnas först (mittpunkt mellan grannhörn, två varv) – då räcker få punkter för mjuka bågar och raka kanter.
  const smooth = l => { for (let k = 0; k < (IFC_CT.smooth || 0); k++) l = l.map((q, i) => { const o = l[(i + 1) % l.length]; return [(q[0] + o[0]) / 2, (q[1] + o[1]) / 2]; }); return l; };
  const loops = ifcCtTrace(img, W, H).map(l => ifcCtSimplify(smooth(l), tol || IFC_CT.tol)).filter(l => l.length >= 3 && Math.abs(ifcCtArea(l)) > 1.5);
  if (!loops.length) return null;
  // Nästling: djup = antal andra slingor som innehåller en punkt på slingan. Jämnt djup = yttre kontur, udda = hål.
  const depth = loops.map((l, i) => { const p = [l[0][0] + 0.25, l[0][1] + 0.25]; let d = 0; loops.forEach((m, j) => { if (j !== i && Math.abs(ifcCtArea(m)) > Math.abs(ifcCtArea(l)) && ifcCtInside(p, m)) d++; }); return d; });
  const toM = ([px, py]) => [x0 + (px - pad) / ppm, y0 - (py - pad) / ppm];
  const pts = [], tris = [];
  const V = (x, y, z) => { pts.push([x, y, z]); return pts.length; };   // 1-baserat i IFC
  loops.forEach((outer, i) => {
    if (depth[i] % 2) return;
    const holes = loops.filter((h2, j) => depth[j] === depth[i] + 1 && ifcCtInside([h2[0][0] + 0.25, h2[0][1] + 0.25], outer));
    const v2 = l => l.map(p => { const [x, y] = toM(p); return new THREE.Vector2(x, y); });
    let c2 = v2(outer), h2 = holes.map(v2);
    if (THREE.ShapeUtils.isClockWise(c2)) c2 = c2.reverse();
    h2 = h2.map(hh => THREE.ShapeUtils.isClockWise(hh) ? hh : hh.reverse());
    const faces = THREE.ShapeUtils.triangulateShape(c2, h2);
    const all = [c2, ...h2].flat();
    // flat: bara framsidan (som SketchUp-bubblornas text) – en tredjedel av trianglarna, ligger på höjden t.
    const top = all.map(p => V(p.x, p.y, t));
    if (flat) { faces.forEach(([a, b, c]) => tris.push([top[a], top[b], top[c]])); return; }
    const bot = all.map(p => V(p.x, p.y, 0));
    faces.forEach(([a, b, c]) => { tris.push([top[a], top[b], top[c]]); tris.push([bot[a], bot[c], bot[b]]); });
    let off = 0;
    [c2, ...h2].forEach(ring => {
      for (let k = 0; k < ring.length; k++) {
        const a = off + k, b = off + (k + 1) % ring.length;
        tris.push([bot[a], bot[b], top[b]]); tris.push([bot[a], top[b], top[a]]);
      }
      off += ring.length;
    });
  });
  if (!tris.length) return null;
  const pl = doc.E(`IFCCARTESIANPOINTLIST3D((${pts.map(ifcPt).join(",")}))`);
  const mesh = doc.E(`IFCTRIANGULATEDFACESET(${pl},$,${flat ? ".F." : ".T."},(${tris.map(tr => `(${tr.join(",")})`).join(",")}),$)`);
  if (style) doc.E(`IFCSTYLEDITEM(${mesh},(${style}),$)`);
  return mesh;
}
/* En textrad: h = radhöjd i meter, (x0, yTop) = radens övre vänstra hörn. */
function ifcCanvasText(doc, text, { h, t, x0, yTop, weight = 400, style = null, flat = false }) {
  const s = String(text || ""); if (!s.trim()) return null;
  const ppm = IFC_CT.px / h, w = ifcCanvasTextWidth(s, h, weight) + h * 0.1;
  return ifcCanvasSolid(doc, { w, h: h * 1.25, ppm, x0, y0: yTop, t, style, flat, draw: (g, k) => { g.font = ifcCtFont(weight, IFC_CT.px); g.textBaseline = "alphabetic"; g.fillText(s, 0, IFC_CT.px * 0.92); } });
}
