/* Redigera DXF-linjer direkt i lägesplanen (2D) (Victor 2026-11-05: "markera linjer, ändra längd på dom och justera lite smått i 2D/lägesplan").
   Ritning → Lager → DXF (CAD) → ✎ Redigera linjer…
   • Tryck på en linje för att markera den (Skift/Ctrl lägger till), dra en ruta för att markera flera (vänster → höger: bara det som ligger helt i rutan, höger → vänster: allt rutan nuddar).
     Högerknapp/mushjul drar planen som vanligt.
   • Ändra längd: skriv en ny längd (m) och välj vilken ände som ligger still (Start / Mitt / Slut), eller förläng/korta med ±m. Flera markerade linjer förlängs/kortas lika mycket vardera.
   • Hörnpunkter: en markerad linjes hörn syns som kvadrater – dra i dem (fäster mot andra ändpunkter, Skift = var 5:e grad från grannpunkten).
   • Flytta: dra den markerade linjen, skriv dX/dY, eller piltangenterna (0,1 m; Skift 1 m; Ctrl 0,01 m). Vrid runt markeringens mitt. Ta bort (Delete). Ctrl+Z / Ctrl+Y ångrar och gör om.
   • Spara som ny DXF: en ny fil (namn med datum och klockslag) i Trimble Connect och ett nytt CAD-lager i planen; originalet ändras aldrig – det släcks bara. */
const cde = { rec: null, ents: [], texts: [], sel: new Set(), ver: 0, paths: null, pathVer: -1, undo: [], redo: [], dirty: false, drag: null, box: null, next: 1, anchor: "start", tool: null, trimPrev: null, bar: null, keyH: null, ox: 0, oy: 0 };
const cdeActive = () => (cde.rec ? cde.rec.id : null);
const cdeLen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
const cdeFmt = v => (Math.round(v * 1000) / 1000).toString().replace(".", ",");
/* ---- Fart (Victor 2026-12-02: "väldigt segt … en klockren dxf-redigerare"): cachade listor, rutnätsindex för träffar och id-uppslag, så att ett klick kostar
   det som ligger nära pekaren i stället för alla linjer i filen. Cachen gäller tills något ändras (cde.ver, lagerval, antal). ---- */
let cdeEC = null;
function cdeEnts() {
  const n = cde.ents.length, sig = cde.rec ? cdeLaySig() : "";   // lagerval kan ändras utan att ver ökar: kontrolleras varje gång (billigt)
  if (cdeEC && cdeEC.ver === cde.ver && cdeEC.n === n && cdeEC.rid === (cde.rec && cde.rec.id) && cdeEC.sig === sig) return cdeEC.list;
  cdeEC = { ver: cde.ver, n, rid: cde.rec && cde.rec.id, sig, list: cde.ents.filter(e => !e.del && cde.layerOn(e.layer)), idx: null };
  return cdeEC.list;
}
/* Rutnät över linjernas rektanglar: ca 2 linjer per ruta, långa linjer i en egen lista. */
function cdeIdx() {
  const L = cdeEnts(); if (cdeEC.idx) return cdeEC.idx;
  const n = L.length, B = new Float64Array(n * 4); let gx0 = 1e18, gy0 = 1e18, gx1 = -1e18, gy1 = -1e18;
  for (let i = 0; i < n; i++) { const P = L[i].pts; let a = 1e18, b = 1e18, c = -1e18, d = -1e18; for (let j = 0; j < P.length; j++) { const q = P[j]; if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; } B[i * 4] = a; B[i * 4 + 1] = b; B[i * 4 + 2] = c; B[i * 4 + 3] = d; if (a < gx0) gx0 = a; if (b < gy0) gy0 = b; if (c > gx1) gx1 = c; if (d > gy1) gy1 = d; }
  if (!n) { gx0 = gy0 = 0; gx1 = gy1 = 1; }
  const w = Math.max(1e-6, gx1 - gx0), h = Math.max(1e-6, gy1 - gy0); let cs = Math.sqrt(w * h / Math.max(1, Math.min(60000, n / 2))) || Math.max(w, h);
  cs = Math.max(cs, w / 400, h / 400); const nx = Math.floor(w / cs) + 1, ny = Math.floor(h / cs) + 1, cells = new Array(nx * ny), big = [];
  for (let i = 0; i < n; i++) {
    const cx0 = Math.floor((B[i * 4] - gx0) / cs), cy0 = Math.floor((B[i * 4 + 1] - gy0) / cs), cx1 = Math.floor((B[i * 4 + 2] - gx0) / cs), cy1 = Math.floor((B[i * 4 + 3] - gy0) / cs);
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 64) { big.push(i); continue; }
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const k = cy * nx + cx; (cells[k] || (cells[k] = [])).push(i); }
  }
  const stamps = new Uint32Array(n); let st = 0;
  cdeEC.idx = { B, query(x0, y0, x1, y1) {
    const out = []; st++;
    const add = i => { if (stamps[i] !== st) { stamps[i] = st; if (B[i * 4] <= x1 && B[i * 4 + 2] >= x0 && B[i * 4 + 1] <= y1 && B[i * 4 + 3] >= y0) out.push(i); } };
    const cx0 = Math.max(0, Math.floor((x0 - gx0) / cs)), cy0 = Math.max(0, Math.floor((y0 - gy0) / cs)), cx1 = Math.min(nx - 1, Math.floor((x1 - gx0) / cs)), cy1 = Math.min(ny - 1, Math.floor((y1 - gy0) / cs));
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const c = cells[cy * nx + cx]; if (c) for (let q = 0; q < c.length; q++) add(c[q]); }
    for (let q = 0; q < big.length; q++) add(big[q]);
    return out.sort((a, b) => a - b);
  } };
  return cdeEC.idx;
}
const cdeQuery = (x0, y0, x1, y1) => cdeIdx().query(x0, y0, x1, y1);
/* id -> linje/text (för markeringen) */
let cdeIM = null;
function cdeById() { const k = cde.ver + "|" + cde.ents.length + "|" + cde.texts.length; if (cdeIM && cdeIM.k === k) return cdeIM.m; const m = new Map(); cde.ents.forEach(e => m.set(e.id, e)); cde.texts.forEach(t => m.set(t.id, t)); cdeIM = { k, m }; return m; }
/* Markeringens signatur (för cachad bakgrundsbild och banor) */
function cdeSelSig() { let h = 0; cde.sel.forEach(id => { const s = String(id); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; h = (h + 7) | 0; }); return cde.sel.size + ":" + h; }
let cdeRaf = 0;
function cdeSoon() { if (!cdeRaf) cdeRaf = requestAnimationFrame(() => { cdeRaf = 0; cdeRenderCanvas(); }); }
cde.layerOn = name => !cde.rec || cde.newLayers.has(name) || (typeof cadLayerOn === "function" ? cadLayerOn(cde.rec, name) : true);
cde.newLayers = new Map(); cde.curLayer = ""; cde.drawPts = null; cde.mouse = null; cde.hiLayers = new Set(); cde.hiSig = "";
const cdeLayerColor = (name, orig) => cde.newLayers.has(name) ? cde.newLayers.get(name) : (typeof cadLayerColor === "function" ? cadLayerColor(cde.rec, name, orig) : (orig || "#1d4ed8"));
const cdeLayerNames = () => cde.rec.layers.map(l => l.name).concat([...cde.newLayers.keys()]);

/* Panelen till höger tar plats: ritningsytan byter storlek utan att zoom och läge ändras. */
function cdeResizeVp() { window.__keepViewOnResize = true; try { window.dispatchEvent(new Event("resize")); } finally { setTimeout(() => { window.__keepViewOnResize = false; }, 50); } }
async function cdeStart(id) {
  if (cde.rec) { if (cde.rec.id === id) return; if (!(await cdeEnd())) return; }
  const rec = cads().find(r => r.id === id); if (!rec) return;
  if (typeof layerState !== "undefined" && !ls("cad:" + id).visible) { ls("cad:" + id).visible = true; if (typeof saveLayerState === "function") saveLayerState(); }
  const g = await ensureCadGeom(rec), names = rec.layers.map(l => l.name);
  cde.ents = []; cde.texts = []; cde.sel = new Set(); cde.undo = []; cde.redo = []; cde.dirty = false; cde.next = 1; cde.ver++; cde.newLayers = new Map(); cde.curLayer = ""; cde.drawPts = null; cde.hiLayers = new Set(); cde.hiSig = "";
  g.groups.forEach(gr => {
    const layer = names[gr.l];
    (gr.raw || []).forEach(a => { const pts = []; for (let j = 0; j + 1 < a.length; j += 2) pts.push([g.origin[0] + a[j] / 1000, g.origin[1] + a[j + 1] / 1000]); if (pts.length > 1) cde.ents.push({ id: cde.next++, layer, color: gr.c, pts }); });
    (gr.texts || []).forEach(t => cde.texts.push(cdeMkText({ id: "t" + cde.next++, layer, color: gr.c, x: g.origin[0] + t[0] / 1000, y: g.origin[1] + t[1] / 1000, h: t[2] / 1000, rot: t[3] || 0, s: String(t[4] || ""), al: t[5] || "lb" })));
  });
  cde.rec = rec; cde.ox = g.origin[0]; cde.oy = g.origin[1];
  document.body.classList.add("cde-on"); cdeResizeVp(); cde.laySig = cdeLaySig(); cdeBar(); cdeBindKeys(); renderCad(); if (typeof renderZones === "function") renderZones();
  setSaveStatus(`✎ Redigerar ${rec.name}: tryck på en linje för att markera, dra en ruta för flera. Originalet ändras inte förrän du sparar som ny DXF.`);
}
async function cdeEnd(force) {
  if (!cde.rec) return true;
  if (!force && cde.dirty && !(await uiConfirm(`Avsluta redigeringen av ${cde.rec.name} utan att spara? Ändringarna försvinner (originalet är orört).`, { ok: "Avsluta utan att spara" }))) return false;
  const endName = cde.rec.name, endDirty = cde.dirty; document.body.classList.remove("cde-on"); cdeResizeVp(); cde.tool = null; cde.trimPrev = null; { const vp = document.getElementById("viewport"); if (vp) vp.style.cursor = ""; }
  cde.rec = null; cde.ents = []; cde.texts = []; cde.sel = new Set(); cde.paths = null; cde.dirty = false; cde.drag = null; cde.box = null; cde.drawPts = null; cde.hiLayers = new Set(); cde.hiSig = ""; if (typeof renderLayerPanel === "function") try { renderLayerPanel(); } catch (e) { /* */ }
  if (cde.bar) { cde.bar.remove(); cde.bar = null; } if (cde.keyH) { window.removeEventListener("keydown", cde.keyH, true); cde.keyH = null; }
  renderCad(); if (typeof renderZones === "function") renderZones();
  setSaveStatus(`✎ Lämnade redigeringsläget för ${endName}.${endDirty && !force ? " Ändringarna sparades inte (originalet är orört)." : ""}`); if (typeof toast === "function" && document.getElementById("toast")) toast(`Lämnade redigeringsläget för ${endName}`);
  return true;
}
/* ---- Geometri och träffar ---------------------------------------------------------------------------------------- */
const cdeToModel = p => pdfToModel(toPdf(p));
const cdeTolM = () => 7 / Math.max(1e-6, pxPerMeter());
function cdeSegDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py); }
function cdeHit(m) {
  const tol = cdeTolM(), L = cdeEnts(); let best = null, bd = tol;
  for (const i of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) { const e = L[i], P = e.pts; for (let j = 1; j < P.length; j++) { const d = cdeSegDist(m[0], m[1], P[j - 1], P[j]); if (d < bd) { bd = d; best = e; } } }
  return best;
}
/* Linjer på samma ställe (inom en tredjedels träffyta från den närmaste): översta först – för att växla mellan lager med samma geometri. */
function cdeHitCands(m) {
  const tol = cdeTolM(), out = [], L = cdeEnts();
  for (const idx of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) { const e = L[idx], P = e.pts; let md = 1e9; for (let i = 1; i < P.length; i++) { const d = cdeSegDist(m[0], m[1], P[i - 1], P[i]); if (d < md) md = d; } if (md < tol) out.push({ e, d: md, idx }); }
  if (!out.length) return []; const m0 = Math.min(...out.map(o => o.d));
  return out.filter(o => o.d <= m0 + tol * 0.3).sort((p, q) => (p.d - q.d > tol * 0.05 ? 1 : q.d - p.d > tol * 0.05 ? -1 : q.idx - p.idx)).map(o => o.e);
}
function cdeBoxSel(a, b, cross) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), inR = p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  const segX = (p, q) => { let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1]; const clip = (pp, qq) => { if (pp === 0) return qq >= 0; const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; }; return clip(-dx, p[0] - x0) && clip(dx, x1 - p[0]) && clip(-dy, p[1] - y0) && clip(dy, y1 - p[1]); };
  const L0 = cdeEnts(), lines = cdeQuery(x0, y0, x1, y1).map(i => L0[i]).filter(e => cross ? (e.pts.some(inR) || e.pts.some((p, i) => i && segX(e.pts[i - 1], p))) : e.pts.every(inR));
  const texts = cde.texts.filter(t => { if (t.del || !cde.layerOn(t.layer)) return false; const Q = cdeTextQuad(t); return cross ? (Q.some(inR) || Q.some((q, i) => segX(q, Q[(i + 1) % 4])) || cdeInPoly([x0, y0], Q)) : Q.every(inR); });
  return lines.concat(texts);
}
function cdeSnapPt(m, skip) {
  const tol = cdeTolM(), L = cdeEnts(); let best = null, bd = tol;
  for (const i of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) { const e = L[i]; if (skip && skip.has(e.id)) continue; for (const p of [e.pts[0], e.pts[e.pts.length - 1]]) { const d = Math.hypot(p[0] - m[0], p[1] - m[1]); if (d < bd) { bd = d; best = p; } } }
  return best;
}
/* ---- Ändringar med ångra ----------------------------------------------------------------------------------------- */
function cdeSnap(list) { return list.map(e => ({ id: e.id, pts: e.pts.map(p => p.slice()), del: !!e.del, ...(e.isText ? { rot: e.rot || 0 } : {}) })); }
function cdeApply(snap) { snap.forEach(s => { const e = cde.ents.find(x => x.id === s.id) || cde.texts.find(x => x.id === s.id); if (e) { e.pts = s.pts.map(p => p.slice()); e.del = s.del; if (s.rot != null) e.rot = s.rot; } }); cde.ver++; }
function cdeOp(label, fn, list = cdeSelAll()) {
  if (!list.length) return false;
  const before = cdeSnap(list); fn(list); const after = cdeSnap(list);
  if (JSON.stringify(before) === JSON.stringify(after)) return false;
  cde.undo.push({ label, before, after }); if (cde.undo.length > 100) cde.undo.shift(); cde.redo = []; cde.dirty = true; cde.ver++; cdeRefresh(); return true;
}
/* Allmän ändring (lägga till/ta bort linjer): redo/undo som funktioner. */
function cdeOp2(label, redo, undo) { redo(); cde.undo.push({ label, fn: { redo, undo } }); if (cde.undo.length > 100) cde.undo.shift(); cde.redo = []; cde.dirty = true; cde.ver++; cdeRefresh(); }
function cdeUndo() { const o = cde.undo.pop(); if (!o) return; cde.redo.push(o); if (o.fn) { o.fn.undo(); cde.ver++; } else cdeApply(o.before); cdeRefresh(); setSaveStatus("Ångrade: " + o.label); }
function cdeRedo() { const o = cde.redo.pop(); if (!o) return; cde.undo.push(o); if (o.fn) { o.fn.redo(); cde.ver++; } else cdeApply(o.after); cdeRefresh(); setSaveStatus("Gjorde om: " + o.label); }
const cdeSelEnts = () => { const m = cdeById(), out = []; cde.sel.forEach(id => { const e = m.get(id); if (e && !e.isText && !e.del) out.push(e); }); return out; };
/* Texter kan markeras, flyttas, vridas, kopieras, tas bort och byta lager (Victor 2026-11-30: "jag kan inte markera dessa, varken klick eller markera över"). En text har ett
   pseudo-fält pts = [[x, y]] så att flytt/vridning/ångra fungerar som för linjer. */
function cdeMkText(t) { t.isText = true; Object.defineProperty(t, "pts", { get() { return [[this.x, this.y]]; }, set(v) { this.x = v[0][0]; this.y = v[0][1]; }, enumerable: false, configurable: true }); return t; }
const cdeSelTexts = () => { const m = cdeById(), out = []; cde.sel.forEach(id => { const t = m.get(id); if (t && t.isText && !t.del && cde.layerOn(t.layer)) out.push(t); }); return out; };
const cdeSelAll = () => cdeSelEnts().concat(cdeSelTexts());
let cdeMeasCtx = null;
const cdeWMemo = new Map();
function cdeTextW(line) { let w = cdeWMemo.get(line); if (w === undefined) { if (!cdeMeasCtx) cdeMeasCtx = document.createElement("canvas").getContext("2d"); cdeMeasCtx.font = '100px "Segoe UI", Arial'; w = cdeMeasCtx.measureText(line).width / 100; if (cdeWMemo.size > 20000) cdeWMemo.clear(); cdeWMemo.set(line, w); } return w; }   // minne: samma textrad mäts bara en gång
/* Textens rektangel i modellkoordinater (4 hörn), med förankring (al = "lb", "cm" …), radavstånd 1,25 × höjd och vinkel. */
const cdeQCache = new WeakMap();
function cdeTextQuad(t) {
  const sig = t.x + "|" + t.y + "|" + t.h + "|" + (t.rot || 0) + "|" + t.s + "|" + (t.al || "lb"), c = cdeQCache.get(t);
  if (c && c.sig === sig) return c.Q;
  const Q = cdeTextQuadRaw(t); let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const q of Q) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  cdeQCache.set(t, { sig, Q, x0, y0, x1, y1 }); return Q;
}
function cdeTextQuadRaw(t) {
  const lines = String(t.s).split("\n"), w = Math.max(0.2, ...lines.map(l => cdeTextW(l))) * t.h, nL = lines.length, al = t.al || "lb", u0 = -w * ({ l: 0, c: 0.5, r: 1 }[al[0]] || 0), vsh = { b: 0, m: -t.h / 2, t: -t.h }[al[1]] || 0, v0 = -(nL - 1) * 1.25 * t.h + vsh - t.h * 0.2, v1 = t.h + vsh + t.h * 0.1, a = (t.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  return [[u0, v0], [u0 + w, v0], [u0 + w, v1], [u0, v1]].map(([u, v]) => [t.x + u * c - v * sn, t.y + u * sn + v * c]);
}
const cdeInPoly = (m, Q) => { let ins = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { if ((Q[i][1] > m[1]) !== (Q[j][1] > m[1]) && m[0] < (Q[j][0] - Q[i][0]) * (m[1] - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) ins = !ins; } return ins; };
/* Textträff: bara texter vars ruta ligger nära pekaren räknas (cachade rutor – går snabbt även med tusentals texter). Ligger pekaren inuti flera väljs den minsta rutan
   (den texten som är "överst"), annars den närmaste kanten inom träffytan. */
function cdeTextHit(m) {
  const tol = cdeTolM() * 0.6; let best = null, bs = Infinity;
  for (const t of cde.texts) {
    if (t.del || !cde.layerOn(t.layer)) continue;
    const Q = cdeTextQuad(t), b = cdeQCache.get(t);
    if (m[0] < b.x0 - tol || m[0] > b.x1 + tol || m[1] < b.y0 - tol || m[1] > b.y1 + tol) continue;
    let sc;
    if (cdeInPoly(m, Q)) sc = (b.x1 - b.x0) * (b.y1 - b.y0);
    else { let d = Infinity; for (let i = 0; i < 4; i++) d = Math.min(d, cdeSegDist(m[0], m[1], Q[i], Q[(i + 1) % 4])); if (d >= tol) continue; sc = 1e12 + d; }
    if (sc < bs) { bs = sc; best = t; }
  }
  return best;
}
function cdeCenter(list) { const P = list.flatMap(e => e.pts); const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
/* Sätter längden på en linje: Start/Slut ligger still eller Mitt (linjens mitt ligger still). Polylinjer skalas runt ankaret. */
function cdeSetLen(e, T, anchor) {
  const L = cdeLen(e.pts); if (!(L > 1e-9) || !(T > 0)) return; const k = T / L, P = e.pts;
  let c; if (anchor === "end") c = P[P.length - 1]; else if (anchor === "mid") { let d = L / 2; c = P[0]; for (let i = 1; i < P.length; i++) { const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= s || i === P.length - 1) { const t = s ? d / s : 0; c = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; break; } d -= s; } } else c = P[0];
  e.pts = P.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
}
const cdeR = v => Math.round(v * 1e4) / 1e4;
function cdeRound(e) { e.pts = e.pts.map(p => [cdeR(p[0]), cdeR(p[1])]); }
function cdeDoLen(T) { cdeOp("ändrad längd", L => L.forEach(e => { cdeSetLen(e, T, cde.anchor); cdeRound(e); }), cdeSelEnts()); }
function cdeDoGrow(d) { cdeOp(d >= 0 ? "förlängt" : "kortat", L => L.forEach(e => { const l0 = cdeLen(e.pts); cdeSetLen(e, Math.max(0.001, l0 + d), cde.anchor); cdeRound(e); }), cdeSelEnts()); }
function cdeDoMove(dx, dy) { cdeOp("flyttat", L => L.forEach(e => { e.pts = e.pts.map(p => [cdeR(p[0] + dx), cdeR(p[1] + dy)]); })); }
function cdeDoRotate(deg) { const L = cdeSelAll(); if (!L.length) return; const C = cdeCenter(L), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); cdeOp("vridet", LL => LL.forEach(e => { if (e.isText) e.rot = ((e.rot || 0) + deg) % 360; e.pts = e.pts.map(p => { const x = p[0] - C[0], y = p[1] - C[1]; return [cdeR(C[0] + x * c - y * s), cdeR(C[1] + x * s + y * c)]; }); })); }
function cdeDoDelete() { cdeOp("borttaget", L => L.forEach(e => { e.del = true; })); cde.sel = new Set(); cdeRefresh(); }

/* Trimma: tryck på den del av en linje som ska bort (som i AutoCAD) – delen mellan närmaste skärningar tas bort (lagesplan-dxftrim.js). */
function cdeTrim(hit, m) {
  const r = dxfTrimCompute(cdeEnts(), hit, m); if (!r.ok) { setSaveStatus("✂ " + r.reason); return false; }
  const adds = r.pieces.map(pts => ({ id: cde.next++, layer: hit.layer, color: hit.color, pts: pts.map(p => [cdeR(p[0]), cdeR(p[1])]) })), was = cde.sel.has(hit.id);
  cdeOp2("trimmat", () => { hit.del = true; cde.ents.push(...adds); cde.sel.delete(hit.id); }, () => { hit.del = false; const a = new Set(adds); cde.ents = cde.ents.filter(e => !a.has(e)); if (was) cde.sel.add(hit.id); });
  setSaveStatus(`✂ Trimmade bort ${cdeFmt(r.removedLen)} m.`); return true;
}
/* Extend: tryck på en linje nära den ände som ska förlängas – den dras ut i sin riktning till närmaste andra linje. */
function cdeExtend(hit, m) {
  const r = dxfExtendCompute(cdeEnts(), hit, m); if (!r.ok) { setSaveStatus("⇥ " + r.reason); return false; }
  const old = hit.pts.map(p => p.slice()), nw = r.newPts.map(p => [cdeR(p[0]), cdeR(p[1])]);
  cdeOp2("förlängt till linje", () => { hit.pts = nw.map(p => p.slice()); }, () => { hit.pts = old.map(p => p.slice()); });
  setSaveStatus(`⇥ Förlängde ${cdeFmt(r.added)} m till närmaste linje.`); return true;
}
/* ---- Pekare ---------------------------------------------------------------------------------------------------- */
function cdePointerDown(e) {
  if (!cde.rec || e.button !== 0 || !plan || !plan.calib || !e.target.closest || !e.target.closest("#viewport") || e.target.closest("#cdeBar")) return false;
  const sp = stagePoint(e), m = cdeToModel(sp), tol = cdeTolM(), sel = cdeSelEnts(), selAll = cdeSelAll();
  e.preventDefault();
  if (cde.tool === "cont" && !cde.contSel) {
    let best = null, bd = tol * 2; cdeEnts().forEach(en => { if (en.pts.length < 2) return; [["start", en.pts[0]], ["end", en.pts[en.pts.length - 1]]].forEach(([w, q]) => { const d = Math.hypot(q[0] - m[0], q[1] - m[1]); if (d < bd) { bd = d; best = { en, end: w, q }; } }); });
    if (!best) { setSaveStatus("✎ Klicka nära änden av en linje (en ändpunkt) för att fortsätta på den."); return true; }
    cde.contSel = { en: best.en, end: best.end }; cde.drawPts = [best.q.slice()]; cde.sel = new Set([best.en.id]); cdeRefresh(); cdeSoon(); setSaveStatus(`✎ Fortsätter på linjen (lagret ${best.en.layer}): klicka nästa punkt. Enter, dubbelklick eller samma punkt igen avslutar, Esc avbryter.`); return true;
  }
  if (cde.tool === "draw" || cde.tool === "cont") { const sn = cdeSnapPt(m), pt = sn ? sn.slice() : [cdeR(m[0]), cdeR(m[1])], A = cde.drawPts || (cde.drawPts = []), last = A[A.length - 1];
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < tol * 0.6) { cdeFinishDraw(); return true; }
    A.push(pt); if (e.detail >= 2 && A.length >= 2) { cdeFinishDraw(); return true; } setSaveStatus(`✎ Punkt ${A.length}. Klicka nästa punkt – Enter, dubbelklick eller samma punkt igen avslutar, Backsteg tar bort senaste, Esc avbryter.`); cdeSoon(); return true; }
  if (cde.tool === "extend") { const h = cdeHit(m); if (h) cdeExtend(h, m); else setSaveStatus("⇥ Tryck på en linje nära den ände som ska förlängas."); cde.trimPrev = null; return true; }
  if (cde.tool === "trim") { const h = cdeHit(m); if (h) cdeTrim(h, m); else setSaveStatus("✂ Tryck på den del av en linje som ska bort."); cde.trimPrev = null; return true; }
  // + mitt på en sträcka (markerad linje): ny hörnpunkt som går att dra direkt (Victor 2026-11-30)
  if (sel.length && sel.length <= 6) for (const en of sel) for (let i = 1; i < en.pts.length; i++) { const a = en.pts[i - 1], b = en.pts[i], mid = [cdeR((a[0] + b[0]) / 2), cdeR((a[1] + b[1]) / 2)]; if (Math.hypot(mid[0] - m[0], mid[1] - m[1]) < tol * 1.2 && Math.hypot(b[0] - a[0], b[1] - a[1]) > tol * 5) {
    const before = cdeSnap([en]); en.pts.splice(i, 0, mid); cde.ver++; cde.drag = { kind: "grip", en, i, before, moved: true }; cdeRefresh(); setSaveStatus("✎ Ny hörnpunkt – dra den dit den ska ligga (Ctrl+Z ångrar)."); return true; } }
  // hörnpunkt på en markerad linje
  if (sel.length && sel.length <= 6) for (const en of sel) for (let i = 0; i < en.pts.length; i++) { if (Math.hypot(en.pts[i][0] - m[0], en.pts[i][1] - m[1]) < tol * 1.2) { cde.drag = { kind: "grip", en, i, before: cdeSnap([en]), moved: false }; return true; } }
  let hit = cdeHit(m), cycNote = ""; { const th = cdeTextHit(m); if (th && (!hit || !cde.sel.has(hit.id))) hit = th; }   // text under pekaren går före linjer
  if (hit && !hit.isText && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
    const cands = cdeHitCands(m);
    if (cands.length > 1) { const same = cde.cyc && Math.hypot(e.clientX - cde.cyc.x, e.clientY - cde.cyc.y) < 5 && cde.cyc.ids.join() === cands.map(x => x.id).join(), i = same ? (cde.cyc.i + 1) % cands.length : 0; cde.cyc = { x: e.clientX, y: e.clientY, ids: cands.map(x => x.id), i }; hit = cands[i]; cycNote = ` – ${cands.length} linjer ligger här (lager: ${[...new Set(cands.map(x => x.layer))].join(", ")}). Klicka igen för att växla.`; if (same || !cde.sel.has(hit.id)) { cde.sel = new Set([hit.id]); cdeRefresh(); setSaveStatus(`✎ Markerade linje på lagret ${hit.layer}${cycNote}`); return true; } }
    else cde.cyc = null;
  }
  if (hit && cde.sel.has(hit.id) && !e.shiftKey && !e.ctrlKey && !e.metaKey) { cde.drag = { kind: "move", m0: m, before: cdeSnap(selAll), moved: false, list: selAll, sx: e.clientX, sy: e.clientY }; return true; }
  if (hit) { if (e.shiftKey || e.ctrlKey || e.metaKey) { if (cde.sel.has(hit.id)) cde.sel.delete(hit.id); else cde.sel.add(hit.id); } else cde.sel = new Set([hit.id]); cdeRefresh(); return true; }
  cde.drag = { kind: "box", a: sp, m0: m, add: e.shiftKey || e.ctrlKey || e.metaKey, moved: false, sx: e.clientX, sy: e.clientY }; return true;
}
window.addEventListener("mousemove", e => {
  if (cde.rec && (cde.tool === "draw" || cde.tool === "cont") && cde.drawPts && cde.drawPts.length && e.target && e.target.closest && e.target.closest("#viewport")) { const m = cdeToModel(stagePoint(e)), sn = cdeSnapPt(m); cde.mouse = sn ? sn.slice() : m; cdeSoon(); }
  if (cde.rec && (cde.tool === "trim" || cde.tool === "extend") && !cde.drag && e.target && e.target.closest && e.target.closest("#viewport")) { const m = cdeToModel(stagePoint(e)), h = cdeHit(m), r = h ? (cde.tool === "trim" ? dxfTrimCompute(cdeEnts(), h, m) : dxfExtendCompute(cdeEnts(), h, m)) : null, np = r && r.ok ? (cde.tool === "trim" ? r.cut : [r.from, r.to]) : null; if ((np ? 1 : 0) !== (cde.trimPrev ? 1 : 0) || np) { cde.trimPrev = np; cdeSoon(); } return; }
  const d = cde.drag; if (!d || !cde.rec) return;
  if (!d.moved && Math.hypot(e.clientX - (d.sx != null ? d.sx : 0), e.clientY - (d.sy != null ? d.sy : 0)) < 3 && d.kind !== "grip") return;
  d.moved = true; const sp = stagePoint(e); let m = cdeToModel(sp);
  if (d.kind === "grip") {
    const sn = cdeSnapPt(m, new Set([d.en.id])); if (sn) m = sn.slice(); else if (e.shiftKey) { const nb = d.en.pts[d.i ? d.i - 1 : 1], dx = m[0] - nb[0], dy = m[1] - nb[1], L = Math.hypot(dx, dy), st = Math.PI / 36, a = Math.round(Math.atan2(dy, dx) / st) * st; m = [nb[0] + Math.cos(a) * L, nb[1] + Math.sin(a) * L]; }
    d.en.pts[d.i] = [cdeR(m[0]), cdeR(m[1])];   // ver ökar först när draget släpps (cachen för icke-markerat behålls medan man drar)
  } else if (d.kind === "move") {
    let dx = m[0] - d.m0[0], dy = m[1] - d.m0[1]; if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    d.list.forEach((en, i) => { en.pts = d.before[i].pts.map(p => [cdeR(p[0] + dx), cdeR(p[1] + dy)]); });
  } else if (d.kind === "box") { d.b = sp; cde.box = { a: d.a, b: sp }; }
  cdeSoon();
});
window.addEventListener("mouseup", e => {
  const d = cde.drag; if (!d) return; cde.drag = null; cde.box = null;
  if (!cde.rec) return;
  if (d.kind === "box") {
    if (!d.moved) { if (!d.add) cde.sel = new Set(); }
    else { const a = cdeToModel(d.a), b = cdeToModel(stagePoint(e)), cross = stagePoint(e)[0] < d.a[0], hit = cdeBoxSel(a, b, cross); cde.sel = d.add ? new Set([...cde.sel, ...hit.map(x => x.id)]) : new Set(hit.map(x => x.id)); }
    cdeRefresh(); return;
  }
  if (!d.moved) return;
  const list = d.kind === "grip" ? [d.en] : d.list, after = cdeSnap(list), before = d.before;
  if (JSON.stringify(before) === JSON.stringify(after)) { cdeRefresh(); return; }
  cde.undo.push({ label: d.kind === "grip" ? "flyttad hörnpunkt" : "flyttat", before, after }); cde.redo = []; cde.dirty = true; cde.ver++; cdeRefresh();
});
/* ---- Ritning ---------------------------------------------------------------------------------------------------- */
function cdeBuildPaths() {
  const lsig = cde.rec.layers.map(l => (cde.layerOn(l.name) ? 1 : 0) + cdeLayerColor(l.name, l.color)).join("") + [...cde.newLayers.keys()].join(",");   // lagrens synlighet och färg   // släckta/tända lager bygger om banorna
  // Bara det som ligger i bild (+ marginal) byggs: inzoomad i en stor fil kostar det synliga, inte alla linjer.
  const vb = cdeViewBoxM(), mg = vb ? Math.max(vb[2] - vb[0], vb[3] - vb[1]) * 0.05 : 0, vk = vb ? [vb[0], vb[1], vb[2], vb[3]].map(v => Math.round(v * 10)).join(",") : "";
  const sSig = cdeSelSig(); if (cde.paths && cde.pathVer === cde.ver && cde.pathSig === lsig && cde.pathSel === sSig && cde.pathView === vk) return cde.paths;
  const by = new Map(), L = cdeEnts(), cand = vb ? cdeQuery(vb[0] - mg, vb[1] - mg, vb[2] + mg, vb[3] + mg) : null, n = cand ? cand.length : L.length;
  for (let q = 0; q < n; q++) {
    const e = L[cand ? cand[q] : q]; if (cde.sel.has(e.id)) continue; const col = cdeLayerColor(e.layer, e.color); let p = by.get(col); if (!p) by.set(col, p = new Path2D());
    p.moveTo(e.pts[0][0] - cde.ox, e.pts[0][1] - cde.oy); for (let i = 1; i < e.pts.length; i++) p.lineTo(e.pts[i][0] - cde.ox, e.pts[i][1] - cde.oy);
  }
  cde.paths = by; cde.pathVer = cde.ver; cde.pathSig = lsig; cde.pathSel = sSig; cde.pathView = vk; return by;
}
/* part: "base" = allt utom markeringen (cachas som bild), "dyn" = markering, hörnpunkter, verktygsförhandsvisning och ruta, annars allt. */
function cdeDraw(ctx, fontPx, part) {
  if (!cde.rec || !plan || !plan.calib) return;
  const o0 = mToPx([0, 0]), ex = mToPx([1, 0]), ey = mToPx([0, 1]), M = [ex[0] - o0[0], ex[1] - o0[1], ey[0] - o0[0], ey[1] - o0[1], o0[0], o0[1]], s = Math.hypot(M[0], M[1]) || 1;
  ctx.save(); ctx.transform(...M); ctx.translate(cde.ox, cde.oy); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.6, Number(cde.rec.weight) || 1) * 1.4 / s * (view.scale ? 1 / Math.max(view.scale, 0.05) * 0.8 : 1);
  if (part !== "dyn") cdeBuildPaths().forEach((p, col) => { ctx.strokeStyle = col; ctx.stroke(p); });
  // markerade: orange
  const sel = cdeSelEnts(); if (sel.length && part !== "base") { ctx.strokeStyle = "#f59e0b"; ctx.lineWidth *= 2.2; ctx.beginPath(); sel.forEach(e => { ctx.moveTo(e.pts[0][0] - cde.ox, e.pts[0][1] - cde.oy); for (let i = 1; i < e.pts.length; i++) ctx.lineTo(e.pts[i][0] - cde.ox, e.pts[i][1] - cde.oy); }); ctx.stroke(); }
  ctx.restore();
  // texter (oförändrade)
  ctx.save(); const names = cde.rec.layers.map(l => l.name); void names; ctx.textBaseline = "alphabetic";
  const vb = cdeViewBoxM(), tcol = new Map();   // synlig yta i modellmeter: texter utanför ritas inte
  cde.texts.forEach(t => { if (t.del || !cde.layerOn(t.layer)) return; const isSel = cde.sel.has(t.id); if (isSel ? part === "base" : part === "dyn") return; if (vb && !isSel) { const r = t.h * (1 + String(t.s).length * 0.8); if (t.x < vb[0] - r || t.x > vb[2] + r || t.y < vb[1] - r || t.y > vb[3] + r) return; } if (isSel) { const Q = cdeTextQuad(t).map(q => mToPx(q)); ctx.save(); ctx.strokeStyle = "#f59e0b"; ctx.fillStyle = "rgba(245,158,11,.18)"; ctx.lineWidth = Math.max(1.5, s * 0.02); ctx.beginPath(); Q.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } const p = mToPx([t.x, t.y]), h = t.h * s; if (h < 3) return; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-(t.rot || 0) * Math.PI / 180); ctx.font = `${Math.max(3, h)}px "Segoe UI", Arial`; let fc = tcol.get(t.layer + "|" + t.color); if (fc === undefined) { fc = typeof cadLayerColor === "function" ? cadLayerColor(cde.rec, t.layer, t.color) : "#1d4ed8"; tcol.set(t.layer + "|" + t.color, fc); } ctx.fillStyle = fc; ctx.fillText(t.s.split("\n")[0], 0, 0); ctx.restore(); });
  ctx.restore();
  // hörnpunkter och längdetiketter
  if (part !== "base" && sel.length && sel.length <= 6) sel.forEach(e => { e.pts.forEach(p => { const q = mToPx(p), r = Math.max(3, fontPx * 0.28); ctx.fillStyle = "#fff"; ctx.strokeStyle = "#7c3aed"; ctx.lineWidth = Math.max(1.5, r / 3); ctx.beginPath(); ctx.rect(q[0] - r, q[1] - r, r * 2, r * 2); ctx.fill(); ctx.stroke(); });
    for (let i = 1; i < e.pts.length; i++) { const a2 = mToPx(e.pts[i - 1]), b2 = mToPx(e.pts[i]), px = (a2[0] + b2[0]) / 2, py = (a2[1] + b2[1]) / 2, r = Math.max(3, fontPx * 0.26); if (Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) < r * 5) continue; ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1.2, r / 3); ctx.beginPath(); ctx.moveTo(px - r * 0.55, py); ctx.lineTo(px + r * 0.55, py); ctx.moveTo(px, py - r * 0.55); ctx.lineTo(px, py + r * 0.55); ctx.stroke(); }   // + mitt på varje sträcka: lägg till en punkt
    const a = mToPx(e.pts[0]), b = mToPx(e.pts[e.pts.length - 1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, txt = `${cdeFmt(cdeLen(e.pts))} m`; ctx.font = `700 ${fontPx}px "Segoe UI", Arial`; const w = ctx.measureText(txt).width + fontPx * 0.8;
    ctx.fillStyle = "#7c3aed"; ctx.fillRect(mx - w / 2, my - fontPx * 1.9, w, fontPx * 1.3); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, mx, my - fontPx * 1.25); });
  if (part !== "base" && (cde.tool === "draw" || cde.tool === "cont") && cde.drawPts && cde.drawPts.length) { ctx.save(); ctx.strokeStyle = "#7c3aed"; ctx.lineWidth = Math.max(2.5, fontPx * 0.22); ctx.setLineDash([fontPx * 0.5, fontPx * 0.3]); ctx.beginPath(); const P = cde.drawPts.concat(cde.mouse ? [cde.mouse] : []); P.forEach((p, i) => { const q = mToPx(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.setLineDash([]); cde.drawPts.forEach((p, i) => { const q = mToPx(p); ctx.fillStyle = i ? "#7c3aed" : "#dc2626"; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(4, fontPx * (i ? 0.28 : 0.4)), 0, 7); ctx.fill(); }); ctx.restore(); }
  if (part !== "base" && cde.trimPrev) { ctx.save(); ctx.strokeStyle = cde.tool === "extend" ? "#16a34a" : "#dc2626"; ctx.lineWidth = Math.max(3, fontPx * 0.3); ctx.setLineDash([fontPx * 0.5, fontPx * 0.3]); ctx.beginPath(); cde.trimPrev.forEach((p, i) => { const q = mToPx(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.restore(); }
  if (part !== "base" && cde.box) { const a = cde.box.a, b = cde.box.b, cross = b[0] < a[0]; ctx.save(); ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.strokeStyle = cross ? "#16a34a" : "#2563eb"; ctx.fillStyle = cross ? "rgba(22,163,74,.1)" : "rgba(37,99,235,.1)"; ctx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); ctx.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); ctx.restore(); }
}
/* ---- Verktygsrad och tangenter ------------------------------------------------------------------------------------- */
/* Markerade linjers lager lyfts fram i lagerlistan (Victor 2026-11-30): raden får orange kant, DXF:ens lagerlista fälls ut och scrollas dit. */
function cdeHiSync() {
  if (!cde.rec) return; const S = new Set(cdeSelAll().map(e => `cadl:${cde.rec.id}:${e.layer}`)), sig = [...S].sort().join("|"); if (sig === cde.hiSig) return;
  cde.hiSig = sig; cde.hiLayers = S; if (S.size && layerState["cadopen:" + cde.rec.id] !== true) layerState["cadopen:" + cde.rec.id] = true;
  if (typeof renderLayerPanel === "function") try { renderLayerPanel(); } catch (e) { /* */ }
  if (S.size) setTimeout(() => { const r = document.querySelector(".layer-row.cde-hi"); if (r && r.scrollIntoView) r.scrollIntoView({ block: "nearest" }); }, 30);
}
function cdeLayerOpts(cur) { const esc = typeof escHtml === "function" ? escHtml : x => x; return cdeLayerNames().map(n => `<option value="${esc(n)}" ${n === cur ? "selected" : ""}>${esc(n)}</option>`).join("") + `<option value="__new">＋ Nytt lager…</option>`; }
function cdeDoLayer(name) {
  const list = cdeSelAll(); if (!list.length) { cde.curLayer = name; setSaveStatus(`Nya linjer ritas på lagret ${name}.`); return; }
  const old = list.map(e => [e, e.layer, e.color]), col = cde.newLayers.has(name) ? cde.newLayers.get(name) : ((cde.rec.layers.find(l => l.name === name) || {}).color || null);
  cdeOp2(`byt lager till ${name}`, () => old.forEach(([e]) => { e.layer = name; if (col) e.color = col; }), () => old.forEach(([e, l, c]) => { e.layer = l; e.color = c; }));
  cde.curLayer = name;
}
function cdeDoCopy(dx, dy) {
  const list = cdeSelAll(); if (!list.length) return; if (!dx && !dy) { dx = 1; dy = 1; }
  const copies = list.map(e => e.isText ? cdeMkText({ ...e, id: "t" + cde.next++, x: cdeR(e.x + dx), y: cdeR(e.y + dy) }) : ({ id: cde.next++, layer: e.layer, color: e.color, pts: e.pts.map(p => [cdeR(p[0] + dx), cdeR(p[1] + dy)]) })), prev = new Set(cde.sel);
  cdeOp2("kopierat", () => { copies.forEach(c => { const L = c.isText ? cde.texts : cde.ents; if (!L.includes(c)) L.push(c); }); cde.sel = new Set(copies.map(c => c.id)); }, () => { cde.ents = cde.ents.filter(e => !copies.includes(e)); cde.texts = cde.texts.filter(e => !copies.includes(e)); cde.sel = prev; });
  setSaveStatus(`Kopierade ${copies.length} linje${copies.length > 1 ? "r" : ""} ${cdeFmt(Math.hypot(dx, dy))} m bort.`);
}
function cdeFinishDraw() {
  const pts = cde.drawPts; cde.drawPts = null; cde.mouse = null;
  if (cde.tool === "cont") {
    const c = cde.contSel; cde.contSel = null; if (!c || !pts || pts.length < 2) { cdeSoon(); if (c) setSaveStatus("✎ Rita minst en punkt till efter linjens ände."); return; }
    const old = c.en.pts.map(q => q.slice()), add = pts.slice(1).map(q => [cdeR(q[0]), cdeR(q[1])]), en0 = c.en, now = c.end === "end" ? old.concat(add) : add.slice().reverse().concat(old);
    cdeOp2("fortsatt linje", () => { en0.pts = now.map(q => q.slice()); cde.sel = new Set([en0.id]); }, () => { en0.pts = old.map(q => q.slice()); });
    setSaveStatus(`✎ Linjen fortsatte ${add.length} punkt${add.length > 1 ? "er" : ""} (${cdeFmt(cdeLen(en0.pts))} m totalt). Klicka nära en ände för att fortsätta igen, eller Esc.`); return;
  } if (!pts || pts.length < 2) { cdeSoon(); return; }
  const layer = cde.curLayer || (cde.rec.layers[0] || {}).name || "0", col = cde.newLayers.has(layer) ? cde.newLayers.get(layer) : ((cde.rec.layers.find(l => l.name === layer) || {}).color || "#1d4ed8"), en = { id: cde.next++, layer, color: col, pts: pts.map(p => [cdeR(p[0]), cdeR(p[1])]) };
  cdeOp2("ritad linje", () => { if (!cde.ents.includes(en)) cde.ents.push(en); cde.sel = new Set([en.id]); }, () => { cde.ents = cde.ents.filter(e => e !== en); cde.sel = new Set(); });
  setSaveStatus(`Linje ritad på lagret ${layer}: ${cdeFmt(cdeLen(en.pts))} m. Rita fler eller tryck Esc.`);
}
function cdeRefresh() { cdeHiSync(); cdeBarSync(); cdeRenderCanvas(); }   // bara DXF-duken ritas om (zoner, objekt och etablering rörs inte av en DXF-ändring)
function cdeBar() {
  if (cde.bar) return;
  const b = document.createElement("div"); b.id = "cdeBar";   // högerpanel (stilen i lagesplan.html: #cdeBar)
  const inp = (id, ph, t = "text") => `<input type="${t}" id="${id}" placeholder="${ph}">`;
  b.innerHTML = `<div class="cb-head"><span class="cb-badge" title="Du är i redigeringsläge – originalet ändras inte förrän du sparar som ny DXF">✎ REDIGERAR DXF</span><span id="cdeState"></span></div>
    <div class="cb-name" title="${escHtml(cde.rec.name)}">${escHtml(cde.rec.name)}</div>
    <div id="cdeInfo" class="cb-info">inget markerat</div>
    <div class="cb-sec">Markerat</div>
    <div class="cb-row"><label>Längd</label>${inp("cdeLen", "m")}<select id="cdeAnc" title="Vilken ände som ligger still"><option value="start">Start still</option><option value="mid">Mitten still</option><option value="end">Slut still</option></select><button type="button" id="cdeLenGo" title="Ändra längden till det du skrev">Sätt</button></div>
    <div class="cb-row"><label>±</label>${inp("cdeGrow", "m")}<button type="button" id="cdeGrowGo" title="Lägg till (eller dra ifrån med minus) så många meter på varje markerad linje">Förläng/korta</button></div>
    <div class="cb-row"><label>dX</label>${inp("cdeDx", "m")}<label>dY</label>${inp("cdeDy", "m")}<button type="button" id="cdeMove" title="Flytta de markerade (eller piltangenterna: 0,1 m, Skift 1 m, Ctrl 0,01 m)">Flytta</button></div>
    <div class="cb-row"><label>Vrid</label>${inp("cdeRot", "°")}<button type="button" id="cdeRotGo" title="Vrid runt markeringens mitt (grader, moturs)">Vrid</button></div>
    <div class="cb-row"><label>Lager</label><select id="cdeLayer" title="Byt lager på de markerade linjerna – eller välj vilket lager nya linjer ritas på">${cdeLayerOpts("")}</select></div>
    <div class="cb-sec">Verktyg</div>
    <div class="cb-grid"><button type="button" id="cdeCopy" title="Kopiera de markerade linjerna dX/dY meter bort (1 m om inget anges)">⧉ Kopiera</button><button type="button" id="cdeCont" title="Fortsätt på en befintlig linje: klicka nära linjens ände och rita vidare – punkterna läggs till på samma linje (Enter eller dubbelklick avslutar)">⤳ Fortsätt</button><button type="button" id="cdeDraw" title="Rita en ny linje punkt för punkt (fäster mot ändpunkter). Enter, dubbelklick eller samma punkt igen avslutar, Esc avbryter.">✎ Rita linje</button><button type="button" id="cdeTrim" title="Trimma: tryck på den del av en linje som ska bort (mellan närmaste skärningar). Esc eller knappen igen avslutar verktyget.">✂ Trimma</button><button type="button" id="cdeExt" title="Extend: tryck på en linje nära den ände som ska förlängas – änden dras ut till närmaste andra linje. Esc eller knappen igen avslutar verktyget.">⇥ Extend</button><button type="button" id="cdeDel" title="Delete">Ta bort</button><button type="button" id="cdeUndo" title="Ångra (Ctrl+Z)">↶</button><button type="button" id="cdeRedo" title="Gör om (Ctrl+Y)">↷</button></div>
    <div class="cb-sec">Spara</div>
    <div class="cb-grid"><button type="button" id="cdeSave" class="cb-primary" title="Sparar en ny DXF (originalet ändras aldrig) och lägger den som nytt lager">Spara som ny DXF</button><button type="button" id="cdeDl" title="Ladda ner den redigerade DXF:en som en fil till datorn (inget sparas i projektet)">⤓ Ladda ner DXF</button><button type="button" id="cdeEnd" title="Avsluta redigeringen">Avsluta</button></div>`;
  document.body.appendChild(b); cde.bar = b;
  const q = s => b.querySelector(s), num = s => { const v = parseFloat(String(q(s).value).replace(",", ".")); return isFinite(v) ? v : null; };
  b.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { const t = e.target.id; if (t === "cdeLen") q("#cdeLenGo").click(); else if (t === "cdeGrow") q("#cdeGrowGo").click(); else if (t === "cdeRot") q("#cdeRotGo").click(); else q("#cdeMove").click(); } });
  q("#cdeAnc").onchange = e => { cde.anchor = e.target.value; };
  q("#cdeLenGo").onclick = () => { const v = num("#cdeLen"); if (v == null || v <= 0) { setSaveStatus("⚠ Skriv en längd i meter."); return; } cdeDoLen(v); };
  q("#cdeGrowGo").onclick = () => { const v = num("#cdeGrow"); if (v == null || v === 0) { setSaveStatus("⚠ Skriv hur många meter (minus = korta)."); return; } cdeDoGrow(v); };
  q("#cdeMove").onclick = () => { const dx = num("#cdeDx") || 0, dy = num("#cdeDy") || 0; if (dx || dy) cdeDoMove(dx, dy); };
  q("#cdeRotGo").onclick = () => { const v = num("#cdeRot"); if (v) cdeDoRotate(v); };
  q("#cdeLayer").onchange = async ev => { let v = ev.target.value; if (v === "__new") { const nm = await uiPrompt("Namn på det nya lagret", ""); if (!nm || !nm.trim()) { ev.target.value = cde.curLayer || ""; return; } v = nm.trim(); if (!cdeLayerNames().includes(v)) cde.newLayers.set(v, "#e11d48"); ev.target.innerHTML = cdeLayerOpts(v); }
    cdeDoLayer(v); cdeBarSync(); };
  q("#cdeCopy").onclick = () => cdeDoCopy(num("#cdeDx") || 0, num("#cdeDy") || 0);
  q("#cdeDl").onclick = () => cdeDownload();
  q("#cdeCont").onclick = () => { cde.tool = cde.tool === "cont" ? null : "cont"; cde.trimPrev = null; cde.drawPts = null; cde.contSel = null; cdeBarSync(); cdeSoon(); if (cde.tool === "cont") setSaveStatus("✎ Fortsätt linje: klicka nära änden av en linje, rita sedan vidare. Enter, dubbelklick eller samma punkt igen avslutar, Esc avbryter."); };
  q("#cdeDraw").onclick = () => { cde.tool = cde.tool === "draw" ? null : "draw"; cde.trimPrev = null; cde.drawPts = null; cde.contSel = null; cdeBarSync(); cdeSoon(); if (cde.tool === "draw") setSaveStatus("✎ Rita linje: klicka punkt för punkt. Enter, dubbelklick eller samma punkt igen avslutar, Esc avbryter."); };
  q("#cdeTrim").onclick = () => { cde.tool = cde.tool === "trim" ? null : "trim"; cde.trimPrev = null; cdeBarSync(); cdeSoon(); };
  q("#cdeExt").onclick = () => { cde.tool = cde.tool === "extend" ? null : "extend"; cde.trimPrev = null; cdeBarSync(); cdeSoon(); };
  q("#cdeDel").onclick = cdeDoDelete; q("#cdeUndo").onclick = cdeUndo; q("#cdeRedo").onclick = cdeRedo;
  q("#cdeSave").onclick = async () => { const bt = q("#cdeSave"); bt.disabled = true; try { await cdeSave(); } catch (e) { alert("Kunde inte spara: " + e.message); } if (bt.isConnected) bt.disabled = false; };
  q("#cdeEnd").onclick = () => cdeEnd();
  cdeBarSync();
}
function cdeBarSync() {
  const b = cde.bar; if (!b) return; { const st = b.querySelector("#cdeState"); if (st) { st.textContent = cde.dirty ? "● Osparade ändringar" : "✓ Inga ändringar"; st.style.background = cde.dirty ? "#f59e0b" : "rgba(255,255,255,.18)"; st.style.color = cde.dirty ? "#1f2937" : "#fff"; st.title = cde.dirty ? "Du har ändringar som inte är sparade – Spara som ny DXF eller ladda ner. Originalet ändras aldrig." : "Inga ändringar gjorda ännu."; } } const LA = cdeSelAll(), L = cdeSelEnts(), info = b.querySelector("#cdeInfo");
  info.textContent = LA.length && LA.length !== L.length ? `${L.length ? L.length + " linjer och " : ""}${LA.length - L.length} ${LA.length - L.length === 1 ? "text" : "texter"} markerade${LA.length === 1 ? " · " + LA[0].s.split("\n")[0].slice(0, 30) + " · " + LA[0].layer : ""}` : !L.length ? `${cdeEnts().length} linjer – tryck på en linje eller dra en ruta` : L.length === 1 ? `1 linje · ${cdeFmt(cdeLen(L[0].pts))} m · ${L[0].pts.length} punkter · ${L[0].layer}` : `${L.length} linjer · totalt ${cdeFmt(L.reduce((a, e) => a + cdeLen(e.pts), 0))} m`;
  const len = b.querySelector("#cdeLen"); if (document.activeElement !== len) len.value = L.length === 1 ? cdeFmt(cdeLen(L[0].pts)) : "";
  b.querySelector("#cdeLen").disabled = L.length !== 1; [...b.querySelectorAll("#cdeMove,#cdeRotGo,#cdeDel")].forEach(x => { x.disabled = !LA.length; x.style.opacity = LA.length ? 1 : .45; }); [...b.querySelectorAll("#cdeLenGo,#cdeGrowGo")].forEach(x => { x.disabled = !L.length; x.style.opacity = L.length ? 1 : .45; }); b.querySelector("#cdeLenGo").disabled = L.length !== 1;
  { const t = b.querySelector("#cdeTrim"); if (t) { t.style.background = cde.tool === "trim" ? "#dc2626" : "#334155"; } { const x = b.querySelector("#cdeExt"); if (x) x.style.background = cde.tool === "extend" ? "#16a34a" : "#334155"; } const vp = document.getElementById("viewport"); if (vp) vp.style.cursor = cde.tool ? "crosshair" : ""; }
  { const d = b.querySelector("#cdeDraw"); if (d) d.style.background = cde.tool === "draw" ? "#7c3aed" : "#334155"; const cn = b.querySelector("#cdeCont"); if (cn) cn.style.background = cde.tool === "cont" ? "#7c3aed" : "#334155"; const c = b.querySelector("#cdeCopy"); if (c) { c.disabled = !LA.length; c.style.opacity = LA.length ? 1 : .45; }
    const ls2 = b.querySelector("#cdeLayer"); if (ls2 && document.activeElement !== ls2) { const want = LA.length && LA.every(x => x.layer === LA[0].layer) ? LA[0].layer : (LA.length ? "" : (cde.curLayer || "")); const html = cdeLayerOpts(want); if (ls2.innerHTML !== html) ls2.innerHTML = html; ls2.value = want || ls2.value; if (!want) ls2.selectedIndex = -1; } }
  b.querySelector("#cdeUndo").disabled = !cde.undo.length; b.querySelector("#cdeRedo").disabled = !cde.redo.length;
}
function cdeBindKeys() {
  if (cde.keyH) return;
  cde.keyH = e => {
    if (!cde.rec) return; const t = e.target && e.target.tagName; if (/^(INPUT|TEXTAREA|SELECT)$/.test(t || "")) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { stop(); cdeUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { stop(); cdeRedo(); return; }
    if ((cde.tool === "draw" || cde.tool === "cont") && e.key === "Enter") { stop(); cdeFinishDraw(); return; }
    if ((cde.tool === "draw" || cde.tool === "cont") && e.key === "Backspace" && cde.drawPts && cde.drawPts.length) { stop(); cde.drawPts.pop(); if (!cde.drawPts.length) { cde.drawPts = null; cde.contSel = null; } cdeSoon(); return; }
    if (e.key === "Delete" || e.key === "Backspace") { if (cdeSelAll().length) { stop(); cdeDoDelete(); } return; }
    if (e.key === "Escape") { stop(); if (cde.drawPts && cde.drawPts.length) { cde.drawPts = null; cde.contSel = null; cde.mouse = null; cdeSoon(); setSaveStatus("Linjen avbröts."); return; } if (cde.tool) { cde.tool = null; cde.trimPrev = null; cdeBarSync(); cdeSoon(); return; } if (cde.sel.size) { cde.sel = new Set(); cdeRefresh(); } else cdeEnd(); return; }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (arrows[e.key] && cdeSelAll().length) { stop(); const st = e.ctrlKey || e.metaKey ? 0.01 : e.shiftKey ? 1 : 0.1; cdeDoMove(arrows[e.key][0] * st, arrows[e.key][1] * st); }
  };
  window.addEventListener("keydown", cde.keyH, true);
}
/* ---- Spara som ny DXF ---------------------------------------------------------------------------------------------- */
function cdeDxfText() {
  const rec = cde.rec, aciOf = {}; rec.layers.forEach(l => { aciOf[l.name] = dxfAci(l.color || "#000000"); }); cde.newLayers.forEach((c, n) => { aciOf[n] = dxfAci(c); });
  const ents = cde.ents.filter(e => !e.del).map(e => { const lc = cde.newLayers.has(e.layer) ? cde.newLayers.get(e.layer) : (rec.layers.find(l => l.name === e.layer) || {}).color; return { t: "PLINE", layer: e.layer, pts: e.pts, aci: lc && e.color && e.color.toLowerCase() !== String(lc).toLowerCase() ? dxfAci(e.color) : 0 }; });
  cde.texts.forEach(t => { if (t.del) return; const ha = { l: 0, c: 1, r: 2 }[t.al[0]] || 0, va = { b: 0, m: 2, t: 3 }[t.al[1]] || 0, a = (t.rot || 0) * Math.PI / 180;
    String(t.s).split("\n").forEach((ln, k) => { if (!ln.trim()) return; const d = k * t.h * 1.25; ents.push({ t: "TEXT", layer: t.layer, x: t.x + d * Math.sin(a), y: t.y - d * Math.cos(a), z: 0, h: t.h || 0.25, s: ln, rot: t.rot || 0, ha, va }); }); });
  const off = {}; rec.layers.forEach(l => { if (!cde.layerOn(l.name)) off[l.name] = true; });   // släckta lager förblir släckta i filen
  return dxfWrite(ents, cdeLayerNames(), aciOf, {}, off);
}
async function cdeSave() {
  const rec = cde.rec; if (!rec) return null;
  if (!cde.dirty && !(await uiConfirm("Inget är ändrat. Spara ändå som en ny DXF?"))) return null;
  const d = new Date(), p2 = x => String(x).padStart(2, "0");
  const name = `${rec.name} redigerad ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} kl ${p2(d.getHours())}.${p2(d.getMinutes())}.${p2(d.getSeconds())}.dxf`.replace(/[\\/:*?"<>|]/g, "-");
  const file = new File([dxfCp1252(cdeDxfText())], name, { type: "application/dxf" }), key = "cdesave"; busyProgress(key, `Sparar ${name}`, 0.1);
  try {
    let tc = ""; if (window.opener && !window.opener.closed) { try { const up = await askOpener("tcUpload", { folder: "Lägesplan", files: [file] }, 10 * 60 * 1000); tc = ` och i Trimble Connect (${(up && up.folder) || "Lägesplan"})`; } catch (e) { tc = ` – men inte i Trimble Connect (${e.message})`; } }
    busyProgress(key, `Sparar ${name}`, 0.6);
    const before = new Set(cads().map(r => r.id)); await addDxfFiles([file], { noTc: true });
    const added = cads().find(r => !before.has(r.id)); busyProgress(key, "", null);
    if (!added) throw new Error("den nya ritningen kunde inte läggas in i planen");
    ls("cad:" + rec.id).visible = false; if (typeof saveLayerState === "function") saveLayerState();
    await cdeEnd(true); if (typeof renderCadSettings === "function") renderCadSettings(); if (typeof renderLayerPanel === "function") try { renderLayerPanel(); } catch (e) { /* */ }
    setSaveStatus(`✎ Sparad som ny DXF: ${name}${tc}. Originalet ${rec.name} är orört (släckt).`);
    return { name, id: added.id };
  } catch (e) { busyProgress(key, "", null); throw e; }
}

/* Klick på ett lager i lagerlistan under DXF-redigering markerar alla linjer på lagret (Victor 2026-11-30). Skift/Ctrl lägger till eller tar bort; klick igen släpper. */
function cdeSelectLayer(name, add) {
  if (!cde.rec) return; const ids = cdeEnts().filter(e => e.layer === name).map(e => e.id);
  if (!ids.length) { setSaveStatus(`Lagret ${name} har inga synliga linjer att markera.`); return; }
  const all = ids.every(id => cde.sel.has(id));
  if (add) ids.forEach(id => all ? cde.sel.delete(id) : cde.sel.add(id)); else cde.sel = all && cde.sel.size === ids.length ? new Set() : new Set(ids);
  cdeRefresh(); setSaveStatus(cde.sel.size ? `✎ ${ids.length} linjer på lagret ${name} markerade (${cde.sel.size} markerade totalt).` : `✎ Lagret ${name} avmarkerades.`);
}
document.addEventListener("click", e => {
  if (!cde.rec || !e.target.closest) return; const row = e.target.closest(".layer-row[data-layer^='cadl:']"); if (!row) return;
  if (e.target.closest("input,button,label,select")) return; const k = row.dataset.layer, pre = `cadl:${cde.rec.id}:`; if (!k.startsWith(pre)) return;
  e.stopImmediatePropagation(); e.preventDefault(); cdeSelectLayer(k.slice(pre.length), e.shiftKey || e.ctrlKey || e.metaKey);
}, true);

/* Släckta/tända lager syns direkt när man klickar i bocken (Victor 2026-11-30): ritar om redigeringsbanorna utan att man behöver trycka i bilden. */
const cdeLaySig = () => cde.rec.layers.map(l => (cde.layerOn(l.name) ? 1 : 0) + cdeLayerColor(l.name, l.color)).join("") + "|" + ls("cad:" + cde.rec.id).visible;
function cdeLayerSync() {
  if (!cde.rec) return; const sig = cdeLaySig(); if (sig === cde.laySig) return; cde.laySig = sig;
  cde.ver++; if (typeof renderCad === "function") renderCad(); if (typeof renderZones === "function") renderZones();
}
["click", "change", "input"].forEach(t => document.addEventListener(t, () => { if (cde.rec) { setTimeout(cdeLayerSync, 0); setTimeout(cdeLayerSync, 120); } }, true));

/* Redigeringsritningen får en egen duk över hela synliga ytan (Victor 2026-11-30: "dwgen ska inte skäras av"): zondukarna är begränsade till PDF-sidan, så linjer utanför
   ritningsytan klipptes. Här ritas de som de vanliga CAD-dukarna, över hela det synliga området. */
function cdeCanvasEl(create) {
  let c = document.getElementById("cdeCanvas");
  if (!c && create) { c = document.createElement("canvas"); c.id = "cdeCanvas"; c.style.cssText = "position:absolute;pointer-events:none;z-index:99990"; const st = document.getElementById("stage"); if (!st) return null; st.appendChild(c); }
  return c;
}
/* Synliga ytan i modellmeter (för att hoppa över texter utanför bilden) */
function cdeViewBoxM() {
  try { const [x0, y0, x1, y1] = visibleStageBox(), P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => pdfToModel(toPdf(q))); return [Math.min(...P.map(q => q[0])), Math.min(...P.map(q => q[1])), Math.max(...P.map(q => q[0])), Math.max(...P.map(q => q[1]))]; } catch (e) { return null; }
}
function cdeRenderCanvas() {
  const c = cdeCanvasEl(!!cde.rec); if (!cde.rec) { if (c) c.remove(); return; }
  if (!c || !plan || !plan.calib || !viewport) return;
  const [x0, y0, x1, y1] = visibleStageBox(), dpr = window.devicePixelRatio || 1, s = view.scale * dpr, w = Math.max(1, Math.ceil((x1 - x0) * s)), h = Math.max(1, Math.ceil((y1 - y0) * s));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  Object.assign(c.style, { left: x0 + "px", top: y0 + "px", width: (x1 - x0) + "px", height: (y1 - y0) + "px" });
  const ctx = c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
  // Bakgrunden (allt utom markeringen) cachas som bild: markering, drag, ruta och verktygsförhandsvisning ritar bara det dynamiska ovanpå.
  const key = [w, h, x0, y0, s, cde.ver, cdeSelSig(), cdeLaySig(), view.rot || 0].join("|");
  if (!cde.baseCv || cde.baseKey !== key) {
    const bc = cde.baseCv && cde.baseCv.width === w && cde.baseCv.height === h ? cde.baseCv : (cde.baseCv = document.createElement("canvas"), cde.baseCv.width = w, cde.baseCv.height = h, cde.baseCv), bx = bc.getContext("2d");
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, w, h); bx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); cdeDraw(bx, planFontPx(), "base"); cde.baseKey = key;
  }
  ctx.drawImage(cde.baseCv, 0, 0);
  ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); cdeDraw(ctx, planFontPx(), "dyn");
}
window.addEventListener("load", () => { if (typeof renderCad !== "function") return; const orig = renderCad; renderCad = async function () { const r = await orig.apply(this, arguments); try { cdeRenderCanvas(); } catch (e) { /* */ } return r; }; });

/* Högerklick på en hörnpunkt på en markerad linje tar bort punkten (Victor 2026-11-30). */
document.addEventListener("contextmenu", e => {
  if (!cde.rec || !plan || !plan.calib || !e.target.closest || !e.target.closest("#viewport") || e.target.closest("#cdeBar")) return;
  const sel = cdeSelEnts(); if (!sel.length || sel.length > 6) return; const m = cdeToModel(stagePoint(e)), tol = cdeTolM() * 1.2;
  for (const en of sel) for (let i = 0; i < en.pts.length; i++) if (Math.hypot(en.pts[i][0] - m[0], en.pts[i][1] - m[1]) < tol) {
    e.preventDefault(); e.stopImmediatePropagation(); if (en.pts.length <= 2) { setSaveStatus("En linje behöver minst två punkter – ta bort hela linjen med Delete."); return; }
    cdeOp("borttagen hörnpunkt", L => { L[0].pts = L[0].pts.filter((_, j) => j !== i); }, [en]); setSaveStatus("✎ Hörnpunkten borttagen (Ctrl+Z ångrar)."); return;
  }
}, true);

/* Ladda ner den redigerade DXF:en till datorn (Victor 2026-11-30). */
function cdeDownload() {
  const rec = cde.rec; if (!rec) return; const d = new Date(), p2 = x => String(x).padStart(2, "0");
  const name = `${rec.name} redigerad ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} kl ${p2(d.getHours())}.${p2(d.getMinutes())}.${p2(d.getSeconds())}.dxf`.replace(/[\\/:*?"<>|]/g, "-");
  downloadBlob(new Blob([dxfCp1252(cdeDxfText())], { type: "application/dxf" }), name); setSaveStatus(`✎ Nedladdad: ${name}${cde.dirty ? "" : " (inga ändringar gjorda ännu)"}`);
}
