/* Riktig text och former som 3D-geometri i IFC (Victor 2026-12-15 om kommentarsskyltarna: "Ser fortfarande väldigt basic och ful ut").
   Streckfonten i ifc-writer.js har bara versaler och ett tunt streck. Här ritas texten (eller en ikon) med webbläsarens typsnitt på en canvas,
   konturerna spåras (marching squares), förenklas och trianguleras (THREE.ShapeUtils), och blir en sluten kropp (IfcTriangulatedFaceSet) med tjocklek.
   Allt i ett lokalt XY-plan (meter) med tjockleken i +Z, som ifcTextSolid – så det kan läggas på en skylt på samma sätt. */
const IFC_CT = { px: 48, font: '"Segoe UI", "Segoe UI Variable", Arial, "Helvetica Neue", sans-serif', tol: 0.5, smooth: 0, iso: true };   // 48 px per radhöjd och 1 px tolerans: skarp text och ungefär 150 kB per kommentar (Victor 2026-12-15: "minimera filstorleken")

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
/* Kanten på riktigt (Victor 2026-12-15: "liiite mer skarp"): pixelkantens trappsteg ersätts av den kurva där kantutjämningen går genom 50 %.
   Varje punkt (mitt på en pixelkant) flyttas längs normalen till där alfa (bilinjärt mellan pixelmitterna) passerar 0,5. Då ligger konturen
   på bråkdelar av en pixel, och förenklingen klarar sig med färre punkter för mjuka bågar och raka kanter. */
function ifcCtIso(l, img, W, H) {
  const n = l.length, A = (x, y) => { // alfa 0–1 bilinjärt, pixel (i,j) har mitt i (i+0.5, j+0.5)
    const fx = x - 0.5, fy = y - 0.5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const a = (ii, jj) => (ii < 0 || jj < 0 || ii >= W || jj >= H) ? 0 : img[(jj * W + ii) * 4 + 3] / 255;
    return a(i, j) * (1 - u) * (1 - v) + a(i + 1, j) * u * (1 - v) + a(i, j + 1) * (1 - u) * v + a(i + 1, j + 1) * u * v;
  };
  const out = [];
  for (let k = 0; k < n; k++) {
    const p = l[k], q = l[(k + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    // normal till kanten (kanten går med fylld yta till vänster → normalen ut = höger)
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L;
    let best = 0, prev = A(mx - nx, my - ny), tPrev = -1;
    for (let t = -0.9; t <= 1.0001; t += 0.1) {
      const c = A(mx + nx * t, my + ny * t);
      if ((prev - 0.5) * (c - 0.5) <= 0 && prev !== c) { best = tPrev + (0.5 - prev) / (c - prev) * (t - tPrev); break; }
      prev = c; tPrev = t;
    }
    out.push([mx + nx * best, my + ny * best]);
  }
  return out;
}
/* Nästan vågräta/lodräta delar görs exakt vågräta/lodräta (raka staplar och stammar). */
function ifcCtAxis(l) {
  const n = l.length; if (n < 3) return l;
  for (let k = 0; k < n; k++) {
    const p = l[k], q = l[(k + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1];
    if (Math.abs(dy) < Math.abs(dx) * 0.06) { const m = (p[1] + q[1]) / 2; p[1] = m; q[1] = m; }
    else if (Math.abs(dx) < Math.abs(dy) * 0.06) { const m = (p[0] + q[0]) / 2; p[0] = m; q[0] = m; }
  }
  // Avfasade hörn (en kort sned bit mellan en vågrät och en lodrät del, från 50 %-kurvan i ett skarpt hörn) blir ett riktigt hörn.
  const ax = (p, q) => p[1] === q[1] ? "h" : p[0] === q[0] ? "v" : "";
  let out = l.slice();
  for (let pass = 0; pass < (IFC_CT.corner === false ? 0 : 2) && out.length > 4; pass++) {
    const r = []; const m = out.length; let skip = new Set();
    for (let k = 0; k < m; k++) {
      if (skip.has(k)) continue;
      const a = out[(k - 1 + m) % m], b = out[k], c = out[(k + 1) % m], d = out[(k + 2) % m];
      const e1 = ax(a, b), e2 = ax(c, d);
      if (e1 && e2 && e1 !== e2 && Math.hypot(c[0] - b[0], c[1] - b[1]) < 2.2 && !skip.has((k + 1) % m)) {
        r.push(e1 === "h" ? [c[0], b[1]] : [b[0], c[1]]); skip.add((k + 1) % m);
      } else r.push(b);
    }
    if (skip.has(0) && r.length) r.shift();
    out = r;
  }
  return out.length >= 3 ? out : l;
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
  // Nästlingen räknas på de förenklade pixelkonturerna (hörn i hela pixlar) och formen tas från 50 %-kurvan: punkterna på den ligger mitt på
  // pixelkanter och duger inte som provpunkter för inuti/utanför.
  // Varje slinga i tre utföranden: [0] 50 %-kurvan (snyggast), [1] förenklad pixelkontur, [2] pixelkonturen som den är. Förenklingen kan i
  // sällsynta fall få en lång smal slinga (t.ex. en tabells rutnät) att korsa sig själv, och då gav trianguleringen stora sneda trianglar
  // över bilden (Victor 2026-12-21, kommentarstavla med en krantabell). Varje form provas därför i tur och ordning tills ytan stämmer.
  const pairs = ifcCtTrace(img, W, H).map(l => { const r = ifcCtSimplify(smooth(l), tol || IFC_CT.tol); return [r, IFC_CT.iso ? ifcCtAxis(ifcCtSimplify(ifcCtIso(l, img, W, H), tol || IFC_CT.tol)) : ifcCtAxis(r), l]; })
    .filter(([r, l]) => r.length >= 3 && l.length >= 3 && Math.abs(ifcCtArea(r)) > 1.5);
  if (!pairs.length) return null;
  const raw = pairs.map(q => q[0]), loops = pairs.map(q => q[1]), pix = pairs.map(q => q[2]);
  // Nästling: djup = antal andra slingor som innehåller en punkt på slingan. Jämnt djup = yttre kontur, udda = hål.
  const depth = raw.map((l, i) => { const p = [l[0][0] + 0.25, l[0][1] + 0.25]; let d = 0; raw.forEach((m, j) => { if (j !== i && Math.abs(ifcCtArea(m)) > Math.abs(ifcCtArea(l)) && ifcCtInside(p, m)) d++; }); return d; });
  const toM = ([px, py]) => [x0 + (px - pad) / ppm, y0 - (py - pad) / ppm];
  const pts = [], tris = [];
  const V = (x, y, z) => { pts.push([x, y, z]); return pts.length; };   // 1-baserat i IFC
  loops.forEach((outer, i) => {
    if (depth[i] % 2) return;
    const hj = loops.map((h2, j) => j).filter(j => depth[j] === depth[i] + 1 && ifcCtInside([raw[j][0][0] + 0.25, raw[j][0][1] + 0.25], raw[i]));
    const v2 = l => l.map(p => { const [x, y] = toM(p); return new THREE.Vector2(x, y); });
    // Ytan som formen ska ha (bildpunkter²), från pixelkonturerna som aldrig korsar sig själva.
    const want = Math.abs(ifcCtArea(pix[i])) - hj.reduce((a, j) => a + Math.abs(ifcCtArea(pix[j])), 0), k2 = ppm * ppm;
    let c2, h2, faces;
    for (const lv of [loops, raw, pix]) {
      c2 = v2(lv === loops ? outer : lv[i]); h2 = hj.map(j => v2(lv[j]));
      if (THREE.ShapeUtils.isClockWise(c2)) c2 = c2.reverse();
      h2 = h2.map(hh => THREE.ShapeUtils.isClockWise(hh) ? hh : hh.reverse());
      faces = THREE.ShapeUtils.triangulateShape(c2, h2);
      const A = [c2, ...h2].flat(); let got = 0;
      faces.forEach(([a, b, c]) => { got += Math.abs((A[b].x - A[a].x) * (A[c].y - A[a].y) - (A[c].x - A[a].x) * (A[b].y - A[a].y)) / 2; });
      got *= k2;
      // Två prov: trianglarna ska täcka exakt slingornas egen yta (en självkorsning eller ett hål som korsar konturen ger fel där), och den
      // ytan ska ligga nära pixelytan (kantutjämningen flyttar 50 %-kurvan upp till en halv bildpunkt från pixelkanten, därav marginalen).
      const self = (Math.abs(THREE.ShapeUtils.area(c2)) - h2.reduce((a, hh) => a + Math.abs(THREE.ShapeUtils.area(hh)), 0)) * k2;
      const per = pix[i].length + hj.reduce((a, j) => a + pix[j].length, 0);
      if (Math.abs(got - self) <= self * 0.005 + 2 && Math.abs(got - want) <= want * 0.08 + per * 0.6 + 4) break;
    }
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
