/* 3D-objekten som DXF (Victors önskemål 2026-10-05): prickarna och aktivitetsnamnen i Lägesplan
   exporteras i modellens koordinater (samma som i Trimble Connect, i meter) så att de hamnar rätt
   mot andra ritningar. Det som syns följer med: valt datum (status), filter, släckta objekt och
   en markering per aktivitet. DXF R12 (läses av alla CAD-program), Windows-1252 för å/ä/ö.
   Lager: 4D-<STATUS> (punkt + cirkel i objektets mitt) och 4D-NAMN (objektets och aktivitetens namn, t.ex. "K10 - Pelare").
   Planritning (z = 0) med textstil och utbredning, så att filen öppnas på objekten. Texterna
   vrids så att de läses vågrätt i den vy man har i Lägesplan när man exporterar. */

const DXF_PHASE_LAYER = { planerad: "4D-PLANERAD", pagaende: "4D-PAGAENDE", forsenad: "4D-FORSENAD", klar: "4D-KLAR", pausad: "4D-PAUSAD", ingen: "4D-INGEN" };
/* Statusfärgen som AutoCAD-färg (ACI): efter färgton – gråaktiga färger blir grå. */
function dxfAci(hex) {
  const n = parseInt(String(hex || "#808080").slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (sat < 0.25 || d < 0.12) return l > 0.7 ? 9 : 8;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const hues = [[0, 1], [30, 30], [45, 40], [60, 2], [120, 3], [180, 4], [240, 5], [300, 6], [360, 1]];
  return hues.reduce((best, x) => (Math.abs(x[0] - h) < Math.abs(best[0] - h) ? x : best))[1];
}
/* Text till Windows-1252 (DXF R12 med $DWGCODEPAGE ANSI_1252). */
function dxfCp1252(str) {
  const map = { 0x20ac: 0x80, 0x201a: 0x82, 0x2026: 0x85, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97 };
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    out[i] = c < 0x80 || (c >= 0xa0 && c < 0x100) ? c : (map[c] || 0x3f);
  }
  return out;
}
const dxfNum = v => (Math.round(v * 1000) / 1000).toFixed(3);
const dxfText = s => String(s || "").replace(/[\r\n]+/g, " ").trim();
const DXF_TEXT_H = 1.0; // texthöjd i meter
/* Namnet som skrivs ut: bara objektets namn/kod, t.ex. "L12" (Victors val 2026-10-05) –
   aktiviteten om objektet saknar namn. */
function dxfItemName(it) {
  return dxfText(it.object_name) || dxfText(it.activity);
}
/* Namnet som det syns i vyn (Victors önskemål 2026-11-09): det visuella namnet (som skriver över aktiviteten, bara i lägesplanen) går före objektets
   namn och aktiviteten; namn man tryckt bort i vyn exporteras utan text. Hela texten (utan ... som kortar på skärmen). */
function exportVisibleName(it) {
  const h = typeof hiddenLabels === "function" ? hiddenLabels() : { ids: [], acts: [] };
  if (h.ids.includes(it.id) || h.acts.includes(String(it.activity || "").trim())) return "";
  return dxfText((plan && plan.dotNames && plan.dotNames[it.id]) || it.object_name || it.activity);
}
const exportVisNames = () => { const c = $("cadVisNames"); return !c || c.checked; };

/* Texternas vridning (grader, moturs i modellen) så att de läses vågrätt i den vy man har i
   Lägesplan just nu – med ritningens och vyns vridning (Victors önskemål 2026-10-05). */
function dxfTextRotation() {
  try {
    const r = $("viewport").getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
    const m = p => pdfToModel(toPdf(screenToStage(p)));
    const a = m([cx, cy]), b = m([cx + 100, cy]);
    const deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    return Number.isFinite(deg) ? (Math.round(deg * 100) / 100 + 360) % 360 : 0;
  } catch (e) { return 0; }
}

/* Markeringarna som exporteras (DXF och IFC): det som syns i Lägesplan – en per objekt, eller
   en per aktivitet när objekten slås ihop. x/y = mitten (eller den flyttade markeringen), zTop =
   objektens högsta punkt, ph = status för valt datum, name = "L12" (+ antal). */
/* Egen färg på pricken (plan.dotColors, "byta färg manuellt") går alltid före statusfärgen – exporten följer exakt färgen som syns i vyn. */
/* Namnens färg i exporterna: mörkgul (syns mot både ljust och mörkt underlag – svart var svårt att läsa). */
const EXPORT_TEXT_COL = "#e6b32a";
const exportDotColor = c => (/^#[0-9a-f]{6}$/i.test(c || "") ? String(c).toLowerCase() : null);
const exportAciOf = hex => (typeof l3pmAci === "function" ? l3pmAci([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))) : dxfAci(hex));
/* Markeringarna som hamnar i filerna: punkter på 0,0 (saknar läge) utelämnas – de hamnade långt bort från allt annat när filen lästes in i 3D-editorn. */
const exportIsOrigin = m => Math.abs(m.x) < 1e-6 && Math.abs(m.y) < 1e-6;
function objExportFileMarkers() {
  const all = objExportMarkers(), ok = all.filter(m => !exportIsOrigin(m)), skipped = all.length - ok.length;
  if (skipped && typeof setSaveStatus === "function") setSaveStatus(`⚠ ${skipped} ${skipped === 1 ? "punkt" : "punkter"} på 0,0 (saknar läge) utelämnades ur exporten – justera dem i ✎ Justera höjder & kommentarer.`);
  return ok;
}
function objExportMarkers() {
  const objs = (typeof objectShapesInPdf === "function" ? objectShapesInPdf() : null) || [];   // Excel-planeringens punkter tas med även när inga Powerproject-objekt syns
  const at = $("dateInput").value || todayIso();
  const warn = Number.isFinite(settings.warningDaysBeforeEnd) ? settings.warningDaysBeforeEnd : 7;
  const byId = new Map(positions.map(p => [p.id, p]));
  const out = [];
  objs.forEach(o => {
    const members = o.members && o.members.length ? o.members : [o.it];
    const ps = members.map(m => byId.get(m.id)).filter(Boolean);
    if (!ps.length) return;
    const ph = members.length > 1 ? zonePhase(members, at) : (computeItemPhase(o.it, at, warn) || fallbackPhase(o.it));
    let x = ps.reduce((a, p) => a + p.x, 0) / ps.length, y = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    if (o.moved && typeof objMarkPos === "function") { const m = objMarkPos(o.fam); if (m) [x, y] = m; } // flyttad markering
    const zTop = Math.max(...ps.map(p => Number.isFinite(p.z1) ? p.z1 : p.z0 || 0));
    const nm = exportVisNames() ? exportVisibleName(o.it) : dxfItemName(o.it);
    out.push({ x, y, zTop, zAuto: zTop, ph, color: exportDotColor(typeof objDotColor === "function" ? objDotColor(o) : null), members, it: o.it, key: "pp:" + (o.fam || o.it.id), src: "Powerproject", name: nm && members.length > 1 ? `${nm} (${members.length})` : nm });
  });
  // Excel-planeringens punkter (ringarna i PP-lägesplanen) som syns i vyn tas med (Victor 2026-11-13: "Den ska ta med alla texter och punkter som är synliga i vyn just nu").
  if (typeof xlsActive === "function" && xlsActive() && typeof layerVisible === "function" && layerVisible("xls") && typeof xlsShown === "function" && xls.items && xls.positions) {
    const xp = new Map(xls.positions.map(p => [p.id, p]));
    xlsShown().forEach(o => {
      const p = xp.get(o.it.id); if (!p) return; const zTop = Number.isFinite(p.z1) ? p.z1 : p.z0 || 0, nm = exportVisNames() ? exportVisibleName(o.it) : dxfItemName(o.it);
      out.push({ x: p.x, y: p.y, zTop, zAuto: zTop, ph: xlsPhase(o.it), color: exportDotColor(plan && plan.dotColors && plan.dotColors[o.it.id]), members: [o.it], it: o.it, key: "xl:" + o.it.id, src: "Excel-planeringen", name: nm });
    });
  }
  // Inga dubbletter (Victor 2026-11-13): samma objekt som finns både i Powerproject- och Excel-planeringen (samma namn, samma plats) exporteras en gång – Powerproject-markeringen går före.
  { const norm = t => String(t || "").trim().toLowerCase(), seen = [];
    for (let i = 0; i < out.length; i++) { const m = out[i], nm = norm(m.name || m.it.object_name || m.it.activity); if (!nm) continue;
      const dup = seen.find(q => q.nm === nm && Math.hypot(q.x - m.x, q.y - m.y) < (q.src !== m.src ? 12 : 1));   // samma namn från Powerproject och Excel inom 12 m (positionerna skiljer några meter) = samma objekt
      if (dup) { if (dup.src === "Powerproject" || m.src !== "Powerproject") { out.splice(i, 1); i--; continue; } const k = out.indexOf(dup.m); out.splice(k, 1); i--; seen.splice(seen.indexOf(dup), 1); }
      seen.push({ nm, x: m.x, y: m.y, src: m.src, m }); } }
  // Manuella justeringar (plushöjd och kommentar, lagesplan-exportadj.js) läggs på sist.
  if (typeof exportAdjApply === "function") exportAdjApply(out);
  return out;
}

/* Namnens placering (Victors önskemål 2026-10-05: snyggt): i läsriktningens ram provas höger om
   pricken, vänster, ovanför och under – första platsen som inte krockar med ett annat namn eller
   en annan prick väljs (annars höger). Returnerar per markering { da, dc }: textens vänsterkant
   längs läsriktningen och dess underkant tvärs, i meter från markeringen. */
function objLabelLayout(marks, { h, r, gap, widthOf }) {
  const rr = dxfTextRotation() * Math.PI / 180, rx = Math.cos(rr), ry = Math.sin(rr);
  const P = marks.map(mk => [mk.x * rx + mk.y * ry, -mk.x * ry + mk.y * rx]);
  // Hinder: zonernas namn (om zonerna syns) – objektnamnen läggs inte över dem.
  const placed = typeof zoneCadLabelBoxes === "function" ? zoneCadLabelBoxes() : [], pad = h * 0.2;
  const ov = (b, q) => Math.max(0, Math.min(b[2], q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[3], q[3]) - Math.max(b[1], q[1]));
  // Krock = överlappande yta mot andra namn och andra prickar (med lite luft).
  const cost = (b, self) => {
    const bb = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    let c = 0;
    placed.forEach(q => { c += ov(bb, q); });
    P.forEach((d, j) => { if (j !== self) c += 2 * ov(bb, [d[0] - r, d[1] - r, d[0] + r, d[1] + r]); });
    return c;
  };
  return marks.map((mk, i) => {
    const [a, c] = P[i], w = mk.name ? widthOf(mk.name) : 0, d = r * 0.75;
    // Höger, vänster, ovanför, under och de fyra diagonalerna (vänsterkant, underkant).
    const cands = [[a + r + gap, c - h / 2], [a - r - gap - w, c - h / 2], [a - w / 2, c + r + gap], [a - w / 2, c - r - gap - h],
      [a + d, c + d], [a + d, c - d - h], [a - d - w, c + d], [a - d - w, c - d - h]];
    const box = ([sa, bc]) => [sa, bc, sa + w, bc + h];
    let pick = cands[0], best = Infinity;
    for (const cd of cands) { const k = cost(box(cd), i); if (k < best - 1e-9) { best = k; pick = cd; } if (k === 0) break; }
    placed.push(box(pick));
    return { da: pick[0] - a, dc: pick[1] - c };
  });
}

/* Text som linjer (streckfont ur ifc-writer.js) på höjden z – följer höjden även i visare som lägger TEXT-objekt platt. Läsriktning rr (radianer), nedre vänstra hörnet i (x, y). */
function dxfTextLines(ents, layer, text, x, y, z, h, rr) {
  const T = typeof ifcTextStrokes === "function" ? ifcTextStrokes(text) : null; if (!T) { ents.push({ t: "TEXT", layer, x, y, z, h, rot: rr * 180 / Math.PI, s: text }); return; }
  const k = h / 6, c = Math.cos(rr), sn = Math.sin(rr), P = ([u, v]) => [x + (u * c - v * sn) * k, y + (u * sn + v * c) * k];
  T.strokes.forEach(pl => { for (let i = 1; i < pl.length; i++) { const a = P(pl[i - 1]), b = P(pl[i]); ents.push({ t: "LINE", layer, x: a[0], y: a[1], z, x2: b[0], y2: b[1], z2: z }); } });
}
/* Bygger DXF-texten. Returnerar { text, n } eller null om inga objekt syns. */
function buildObjectsDxf() {
  const marks = objExportFileMarkers();
  if (!marks.length) return null;
  const ents = [], used = new Set(["4D-NAMN"]), layerAciX = {};
  const rot = dxfTextRotation(), rr = rot * Math.PI / 180, asLines = !$("cadTextLines") || $("cadTextLines").checked;   // texten som linjer på plushöjden (TEXT följer inte höjden i alla visare)
  // Namnen placeras fritt från varandra (objLabelLayout) – i läsriktningen.
  const along = (dx, dy) => [dx * Math.cos(rr) - dy * Math.sin(rr), dx * Math.sin(rr) + dy * Math.cos(rr)];
  const lay = objLabelLayout(marks, { h: DXF_TEXT_H, r: 0.4, gap: 0.25, widthOf: n => 1.0 * DXF_TEXT_H * n.length });
  marks.forEach((mk, i) => {
    const layer = mk.color ? `4D-EGEN-${mk.color.slice(1).toUpperCase()}` : DXF_PHASE_LAYER[mk.ph] || "4D-INGEN", x = mk.x, y = mk.y;
    used.add(layer); if (mk.color) layerAciX[layer] = exportAciOf(mk.color);
    const z = Number.isFinite(mk.zTop) ? mk.zTop : 0; // på plushöjden (objektets högsta punkt, eller din egna höjd) – prickarna hamnade på nollnivån när modellen ligger på +400 (Victor 2026-11-13)
    ents.push({ t: "POINT", layer, x, y, z, rgb: mk.color });
    ents.push({ t: "DISC", layer, x, y, z, r: 0.4, rgb: mk.color });       // fylld ring av 3DFACE-trianglar (visas fylld i alla visare, även de som inte ritar bredd på polylinjer)       // fylld prick i statusfärg (som i Lägesplan)
    for (let q = 1; q <= 9; q++) ents.push({ t: "CIRCLE", layer, x, y, z, r: 0.4 * q / 10, rgb: mk.color });   // koncentriska ringar i samma färg: fyller skivan även i visare som bara ritar kanter/ljusare ytor
    ents.push({ t: "CIRCLE", layer: "4D-NAMN", x, y, z, r: 0.4 }); // tunn ring runt (syns mot mörka underlag)
    // Inga fotavtryck (Victors val 2026-10-05): Trimble Connect ger bara en rak låda i modellens
    // axelriktning, så vridna fundament blev fel vridna och för stora. Mittpunkten stämmer.
    const [ox, oy] = along(lay[i].da, lay[i].dc);
    if (mk.name) { if (asLines) dxfTextLines(ents, "4D-NAMN", mk.name, x + ox, y + oy, z, DXF_TEXT_H, rr); else ents.push({ t: "TEXT", layer: "4D-NAMN", x: x + ox, y: y + oy, z, h: DXF_TEXT_H, rot, s: mk.name }); }
    if (mk.adj && mk.adj.comment) { const [cx, cy] = along(lay[i].da, lay[i].dc - DXF_TEXT_H * 1.2); if (asLines) dxfTextLines(ents, "4D-KOMMENTAR", dxfText(mk.adj.comment), x + cx, y + cy, z, DXF_TEXT_H * 0.8, rr); else ents.push({ t: "TEXT", layer: "4D-KOMMENTAR", x: x + cx, y: y + cy, z, h: DXF_TEXT_H * 0.8, rot, s: dxfText(mk.adj.comment) }); used.add("4D-KOMMENTAR"); }
  });
  if (!ents.length) return null;
  const layerAci = { "4D-NAMN": 7, "4D-KOMMENTAR": 7, ...layerAciX };   // text och siffror svarta (ACI 7) i DXF – gult används bara i IFC (Victor 2026-11-13)
  Object.entries(DXF_PHASE_LAYER).forEach(([ph, l]) => { layerAci[l] = dxfAci(phaseColor(ph)); });
  return { text: dxfWrite(ents, [...used], layerAci), n: marks.length };
}

/* En DXF R12-fil (meter) av entiteterna: POINT, CIRCLE, DOT (fylld prick, r), TEXT (rot, mid =
   centrerad), POLY (sluten polylinje, pts [[x, y]], aci = egen färg, w = linjebredd i meter).
   layerLtype: lager -> "DASHED" för streckad linje. Lagren med färg (ACI). Utbredning,
   textstil och vy så att filen öppnas på innehållet. Används av objekt- och zonexporten. */
/* layerOff: { lagernamn: true } = lagret är släckt i filen (negativt färgnummer i LAYER-tabellen, som i AutoCAD) – så att släckta lager förblir släckta efter export. */
function dxfWrite(ents, layers, layerAci, layerLtype = {}, layerOff = {}) {
  const out = [];
  const g = (code, v) => out.push(String(code), String(v));
  // Utbredning (så att filen öppnas på innehållet, inte vid nollpunkten).
  // Utan Math.min(...lista): stora ritningar (hundratusentals punkter) spräcker annars anropsstacken.
  let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
  const ext = (x, y) => { if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y; };
  ents.forEach(e => { if (e.pts) e.pts.forEach(([x, y]) => ext(x, y)); else ext(e.x, e.y); });
  if (!Number.isFinite(mnx)) { mnx = mny = 0; mxx = mxy = 0; }
  const x0 = mnx - 25, y0 = mny - 25, x1 = mxx + 25, y1 = mxy + 25;
  // HEADER
  g(0, "SECTION"); g(2, "HEADER");
  g(9, "$ACADVER"); g(1, "AC1009");
  g(9, "$DWGCODEPAGE"); g(3, "ANSI_1252");
  g(9, "$INSUNITS"); g(70, 6); // meter
  g(9, "$MEASUREMENT"); g(70, 1);
  g(9, "$EXTMIN"); g(10, dxfNum(x0)); g(20, dxfNum(y0)); g(30, "0.0");
  g(9, "$EXTMAX"); g(10, dxfNum(x1)); g(20, dxfNum(y1)); g(30, "0.0");
  g(9, "$LIMMIN"); g(10, dxfNum(x0)); g(20, dxfNum(y0));
  g(9, "$LIMMAX"); g(10, dxfNum(x1)); g(20, dxfNum(y1));
  g(9, "$TEXTSTYLE"); g(7, "STANDARD");
  g(9, "$TEXTSIZE"); g(40, dxfNum(DXF_TEXT_H));
  g(0, "ENDSEC");
  // TABLES: vy (öppnas på objekten), linjetyp, textstil och lagren med färg
  g(0, "SECTION"); g(2, "TABLES");
  g(0, "TABLE"); g(2, "VPORT"); g(70, 1);
  g(0, "VPORT"); g(2, "*ACTIVE"); g(70, 0); g(10, "0.0"); g(20, "0.0"); g(11, "1.0"); g(21, "1.0");
  g(12, dxfNum((x0 + x1) / 2)); g(22, dxfNum((y0 + y1) / 2)); g(13, "0.0"); g(23, "0.0"); g(14, "1.0"); g(24, "1.0"); g(15, "0.0"); g(25, "0.0");
  g(16, "0.0"); g(26, "0.0"); g(36, "1.0"); g(17, "0.0"); g(27, "0.0"); g(37, "0.0");
  g(40, dxfNum(Math.max(y1 - y0, (x1 - x0) / 1.6) * 1.1)); g(41, "1.6"); g(42, "50.0"); g(43, "0.0"); g(44, "0.0"); g(50, "0.0"); g(51, "0.0");
  g(71, 0); g(72, 100); g(73, 1); g(74, 3); g(75, 0); g(76, 0); g(77, 0); g(78, 0);
  g(0, "ENDTAB");
  g(0, "TABLE"); g(2, "LTYPE"); g(70, 2);
  g(0, "LTYPE"); g(2, "CONTINUOUS"); g(70, 0); g(3, "Solid line"); g(72, 65); g(73, 0); g(40, "0.0");
  g(0, "LTYPE"); g(2, "DASHED"); g(70, 0); g(3, "__ __ __ __"); g(72, 65); g(73, 2); g(40, "3.0"); g(49, "2.0"); g(49, "-1.0"); // 2 m streck, 1 m mellanrum
  g(0, "ENDTAB");
  g(0, "TABLE"); g(2, "STYLE"); g(70, 1);
  g(0, "STYLE"); g(2, "STANDARD"); g(70, 0); g(40, "0.0"); g(41, "1.0"); g(50, "0.0"); g(71, 0); g(42, dxfNum(DXF_TEXT_H)); g(3, "txt"); g(4, "");
  g(0, "ENDTAB");
  g(0, "TABLE"); g(2, "LAYER"); g(70, layers.length);
  layers.forEach(l => { g(0, "LAYER"); g(2, l); g(70, 0); g(62, (layerOff[l] ? -1 : 1) * Math.abs(layerAci[l] || 7)); g(6, layerLtype[l] || "CONTINUOUS"); });
  g(0, "ENDTAB");
  g(0, "ENDSEC");
  // ENTITIES
  g(0, "SECTION"); g(2, "ENTITIES");
  ents.forEach(e => {
    if (e.t === "POINT") { g(0, "POINT"); g(8, e.layer); if (e.rgb) g(420, parseInt(e.rgb.slice(1), 16)); g(10, dxfNum(e.x)); g(20, dxfNum(e.y)); g(30, dxfNum(e.z)); }
    else if (e.t === "CIRCLE") { g(0, "CIRCLE"); g(8, e.layer); if (e.rgb) g(420, parseInt(e.rgb.slice(1), 16)); g(10, dxfNum(e.x)); g(20, dxfNum(e.y)); g(30, dxfNum(e.z)); g(40, dxfNum(e.r)); }
    else if (e.t === "TEXT") {
      g(0, "TEXT"); g(8, e.layer); g(10, dxfNum(e.x)); g(20, dxfNum(e.y)); g(30, dxfNum(e.z || 0)); g(40, dxfNum(e.h)); g(1, e.s);
      if (e.rot) g(50, dxfNum(e.rot));
      g(7, "STANDARD");
      if (e.mid) { g(72, 4); g(11, dxfNum(e.x)); g(21, dxfNum(e.y)); g(31, dxfNum(e.z || 0)); } // centrerad (Middle)
      else if (e.ha || e.va) { if (e.ha) g(72, e.ha); g(11, dxfNum(e.x)); g(21, dxfNum(e.y)); g(31, dxfNum(e.z || 0)); if (e.va) g(73, e.va); } // justering (DXF-redigeringen)
    }
    else if (e.t === "LINE") { g(0, "LINE"); g(8, e.layer); g(10, dxfNum(e.x)); g(20, dxfNum(e.y)); g(30, dxfNum(e.z || 0)); g(11, dxfNum(e.x2)); g(21, dxfNum(e.y2)); g(31, dxfNum(e.z2 || 0)); }
    else if (e.t === "DISC") {   // fylld skiva: solfjäder av 3DFACE
      const N = 16; for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, p = [[e.x, e.y], [e.x + Math.cos(a0) * e.r, e.y + Math.sin(a0) * e.r], [e.x + Math.cos(a1) * e.r, e.y + Math.sin(a1) * e.r]];
        g(0, "3DFACE"); g(8, e.layer); if (e.rgb) g(420, parseInt(e.rgb.slice(1), 16)); p.forEach(([px, py], j) => { g(10 + j, dxfNum(px)); g(20 + j, dxfNum(py)); g(30 + j, dxfNum(e.z || 0)); }); g(13, dxfNum(p[2][0])); g(23, dxfNum(p[2][1])); g(33, dxfNum(e.z || 0)); } }
    else if (e.t === "DOT") {
      // Fylld prick: sluten polylinje av två halvcirklar med bredd = radien.
      g(0, "POLYLINE"); g(8, e.layer); if (e.rgb) g(420, parseInt(e.rgb.slice(1), 16)); g(66, 1); g(10, "0.0"); g(20, "0.0"); g(30, dxfNum(e.z || 0)); g(70, 1); g(40, dxfNum(e.r)); g(41, dxfNum(e.r));
      [[e.x - e.r / 2, e.y], [e.x + e.r / 2, e.y]].forEach(([x, y]) => { g(0, "VERTEX"); g(8, e.layer); g(10, dxfNum(x)); g(20, dxfNum(y)); g(30, dxfNum(e.z || 0)); g(42, "1.0"); });
      g(0, "SEQEND"); g(8, e.layer);
    }
    else if (e.t === "PLINE") { // öppen eller sluten linje (DXF-redigeringen i 3D)
      g(0, "POLYLINE"); g(8, e.layer); if (e.aci) g(62, e.aci); g(66, 1); g(10, "0.0"); g(20, "0.0"); g(30, "0.0"); g(70, e.closed ? 1 : 0);
      e.pts.forEach(([x, y]) => { g(0, "VERTEX"); g(8, e.layer); g(10, dxfNum(x)); g(20, dxfNum(y)); g(30, "0.0"); });
      g(0, "SEQEND"); g(8, e.layer);
    }
    else if (e.t === "POLY") {
      g(0, "POLYLINE"); g(8, e.layer); if (e.aci) g(62, e.aci); g(66, 1); g(10, "0.0"); g(20, "0.0"); g(30, "0.0"); g(70, 1);
      if (e.w) { g(40, dxfNum(e.w)); g(41, dxfNum(e.w)); }
      e.pts.forEach(([x, y]) => { g(0, "VERTEX"); g(8, e.layer); g(10, dxfNum(x)); g(20, dxfNum(y)); g(30, "0.0"); });
      g(0, "SEQEND"); g(8, e.layer);
    }
  });
  g(0, "ENDSEC");
  g(0, "EOF");
  return out.join("\r\n") + "\r\n";
}

function exportObjectsDxf() {
  if (!plan) return;
  if (!$("showObjects").checked) { alert("Tänd 3D-objekten (Visa objekten på ritningen) först – exporten tar med det som syns."); return; }
  const r = buildObjectsDxf();
  if (!r) { alert("Inga 3D-objekt syns på planen (kalibrera och hämta positioner, eller ändra filtret)."); return; }
  const name = `3D-objekt ${plan.name} ${$("dateInput").value}.dxf`;
  const bytes = dxfCp1252(r.text);
  downloadBlob(new Blob([bytes], { type: "application/dxf" }), name); // alltid en lokal kopia
  setSaveStatus(`📐 ${r.n} objekt exporterade som DXF (meter, modellens koordinater).`);
  // Även till Trimble Connect (via 4D-planering, som har behörigheten) – Victors önskemål 2026-10-05.
  const tc = $("cadExportToTc");
  if (!tc || !tc.checked) return;
  if (!window.opener || window.opener.closed) {
    setSaveStatus(`📐 ${r.n} objekt nedladdade. ⚠ Inte sparad i Trimble Connect – öppna lägesplanen via 🗺️ i 4D-planering för det.`);
    return;
  }
  const file = new File([bytes], name, { type: "application/dxf" });
  setSaveStatus(`📐 ${r.n} objekt nedladdade – sparar i Trimble Connect…`);
  return askOpener("tcUpload", { folder: DXF_TC_FOLDER, files: [file] }, 5 * 60 * 1000)
    .then(res => setSaveStatus(`📐 ${r.n} objekt nedladdade och sparade i Trimble Connect (${res.folder || DXF_TC_FOLDER}).`))
    .catch(e => setSaveStatus(`📐 ${r.n} objekt nedladdade. ⚠ Kunde inte spara i Trimble Connect: ${e.message}`));
}
const DXF_TC_FOLDER = "Lägesplan export";

document.addEventListener("DOMContentLoaded", () => {
  const b = $("btnObjDxf");
  if (b) b.onclick = exportObjectsDxf;
  // Valet "Spara även i Trimble Connect" (gäller alla CAD-exporter) sparas i webbläsaren, på från början.
  const vn = $("cadVisNames");
  if (vn) { try { vn.checked = localStorage.getItem("lagesplan-cadexport-visnames") !== "0"; } catch (e) {} vn.onchange = () => { try { localStorage.setItem("lagesplan-cadexport-visnames", vn.checked ? "1" : "0"); } catch (e) {} }; }
  const tc = $("cadExportToTc");
  if (tc) {
    try { tc.checked = localStorage.getItem("lagesplan-cadexport-tc") !== "0"; } catch (e) {}
    tc.onchange = () => { try { localStorage.setItem("lagesplan-cadexport-tc", tc.checked ? "1" : "0"); } catch (e) {} };
  }
});
