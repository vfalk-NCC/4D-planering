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
cde.newLayers = new Map(); cde.curLayer = ""; cde.drawPts = null; cde.mouse = null; cde.hiLayers = new Set(); cde.hiSig = ""; cde.locked = new Set(); cde.sh = null;
const cdeLayerColor = (name, orig) => cde.newLayers.has(name) ? cde.newLayers.get(name) : (typeof cadLayerColor === "function" ? cadLayerColor(cde.rec, name, orig) : (orig || "#1d4ed8"));
const cdeLayerNames = () => cde.rec.layers.map(l => l.name).concat([...cde.newLayers.keys()]);

/* Panelen till höger tar plats: ritningsytan byter storlek utan att zoom och läge ändras. */
function cdeResizeVp() { window.__keepViewOnResize = true; try { window.dispatchEvent(new Event("resize")); } finally { setTimeout(() => { window.__keepViewOnResize = false; }, 50); } }
async function cdeStart(id) {
  if (cde.rec) { if (cde.rec.id === id) return; if (!(await cdeEnd())) return; }
  const rec = cads().find(r => r.id === id); if (!rec) return;
  if (typeof layerState !== "undefined" && !ls("cad:" + id).visible) { ls("cad:" + id).visible = true; if (typeof saveLayerState === "function") saveLayerState(); }
  const g = await ensureCadGeom(rec), names = rec.layers.map(l => l.name);
  cde.ents = []; cde.texts = []; cde.sel = new Set(); cde.undo = []; cde.redo = []; cde.dirty = false; cde.next = 1; cde.ver++; cde.newLayers = new Map(); cde.curLayer = ""; cde.drawPts = null; cde.hiLayers = new Set(); cde.hiSig = ""; cde.locked = new Set(); cde.sh = null; cde.locked = new Set(); cde.sh = null;
  g.groups.forEach(gr => {
    const layer = names[gr.l];
    (gr.raw || []).forEach(a => { const pts = []; for (let j = 0; j + 1 < a.length; j += 2) pts.push([g.origin[0] + a[j] / 1000, g.origin[1] + a[j + 1] / 1000]); if (pts.length > 1) cde.ents.push({ id: cde.next++, layer, color: gr.c, pts }); });
    (gr.texts || []).forEach(t => cde.texts.push(cdeMkText({ id: "t" + cde.next++, layer, color: gr.c, x: g.origin[0] + t[0] / 1000, y: g.origin[1] + t[1] / 1000, h: t[2] / 1000, rot: t[3] || 0, s: String(t[4] || ""), al: t[5] || "lb" })));
  });
  cde.rec = rec; cde.ox = g.origin[0]; cde.oy = g.origin[1];
  document.body.classList.add("cde-on"); cdeResizeVp(); cde.laySig = cdeLaySig(); cdeBar(); cdeBindKeys(); renderCad(); if (typeof renderZones === "function") renderZones();
  setSaveStatus(`Redigerar ${rec.name}: klicka på en linje eller dra en ruta. Ctrl+S sparar.`);
}
async function cdeEnd(force) {
  if (!cde.rec) return true;
  if (!force && cde.dirty && !(await uiConfirm(`Avsluta redigeringen av ${cde.rec.name} utan att spara? Ändringarna försvinner (originalet är orört).`, { ok: "Avsluta utan att spara" }))) return false;
  const endName = cde.rec.name, endDirty = cde.dirty; document.body.classList.remove("cde-on"); cdeResizeVp(); cde.tool = null; cde.trimPrev = null; { const vp = document.getElementById("viewport"); if (vp) vp.style.cursor = ""; }
  cde.rec = null; cde.typed = ""; cde.fast = null; cde.ents = []; cde.texts = []; cde.sel = new Set(); cde.paths = null; cde.dirty = false; cde.drag = null; cde.box = null; cde.drawPts = null; cde.hiLayers = new Set(); cde.hiSig = ""; cde.locked = new Set(); cde.sh = null; if (typeof renderLayerPanel === "function") try { renderLayerPanel(); } catch (e) { /* */ }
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
  for (const i of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) { const e = L[i], P = e.pts; if (cde.locked.has(e.layer)) continue; for (let j = 1; j < P.length; j++) { const d = cdeSegDist(m[0], m[1], P[j - 1], P[j]); if (d < bd) { bd = d; best = e; } } }
  return best;
}
/* Linjer på samma ställe (inom en tredjedels träffyta från den närmaste): översta först – för att växla mellan lager med samma geometri. */
function cdeHitCands(m) {
  const tol = cdeTolM(), out = [], L = cdeEnts();
  for (const idx of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) { const e = L[idx], P = e.pts; if (cde.locked.has(e.layer)) continue; let md = 1e9; for (let i = 1; i < P.length; i++) { const d = cdeSegDist(m[0], m[1], P[i - 1], P[i]); if (d < md) md = d; } if (md < tol) out.push({ e, d: md, idx }); }
  if (!out.length) return []; const m0 = Math.min(...out.map(o => o.d));
  return out.filter(o => o.d <= m0 + tol * 0.3).sort((p, q) => (p.d - q.d > tol * 0.05 ? 1 : q.d - p.d > tol * 0.05 ? -1 : q.idx - p.idx)).map(o => o.e);
}
/* Fönsterval i SKÄRMENS (stage-) koordinater – samma rektangel som ritas. Förut jämfördes i modellens koordinater med två hörn som axelparallell ruta, så en ritning som är vriden
   mot modellen fick en större ruta och linjer långt utanför markerades (Victor 2026-12-02). Fönster (vänster → höger) = helt inuti; kors (höger → vänster) = berör rutan. */
function cdeBoxSelStage(a, b, cross) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), inR = p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  const segX = (p, q) => { let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1]; const clip = (pp, qq) => { if (pp === 0) return qq >= 0; const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; }; return clip(-dx, p[0] - x0) && clip(dx, x1 - p[0]) && clip(-dy, p[1] - y0) && clip(dy, y1 - p[1]); };
  const M = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(cdeToModel), mx0 = Math.min(...M.map(q => q[0])), mx1 = Math.max(...M.map(q => q[0])), my0 = Math.min(...M.map(q => q[1])), my1 = Math.max(...M.map(q => q[1]));
  const L0 = cdeEnts(), lines = cdeQuery(mx0, my0, mx1, my1).map(i => L0[i]).filter(e => !cde.locked.has(e.layer)).filter(e => { const S = e.pts.map(mToPx); return cross ? (S.some(inR) || S.some((p, i) => i && segX(S[i - 1], p))) : S.every(inR); });
  const texts = cde.texts.filter(t => { if (t.del || !cde.layerOn(t.layer) || cde.locked.has(t.layer)) return false; const Q = cdeTextQuad(t).map(mToPx); return cross ? (Q.some(inR) || Q.some((q, i) => segX(q, Q[(i + 1) % 4])) || cdeInPoly([x0, y0], Q)) : Q.every(inR); });
  return lines.concat(texts);
}
function cdeBoxSel(a, b, cross) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), inR = p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  const segX = (p, q) => { let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1]; const clip = (pp, qq) => { if (pp === 0) return qq >= 0; const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; }; return clip(-dx, p[0] - x0) && clip(dx, x1 - p[0]) && clip(-dy, p[1] - y0) && clip(dy, y1 - p[1]); };
  const L0 = cdeEnts(), lines = cdeQuery(x0, y0, x1, y1).map(i => L0[i]).filter(e => !cde.locked.has(e.layer)).filter(e => cross ? (e.pts.some(inR) || e.pts.some((p, i) => i && segX(e.pts[i - 1], p))) : e.pts.every(inR));
  const texts = cde.texts.filter(t => { if (t.del || !cde.layerOn(t.layer) || cde.locked.has(t.layer)) return false; const Q = cdeTextQuad(t); return cross ? (Q.some(inR) || Q.some((q, i) => segX(q, Q[(i + 1) % 4])) || cdeInPoly([x0, y0], Q)) : Q.every(inR); });
  return lines.concat(texts);
}
const cdeSnapPt = (m, skip) => { const f = cdeFast(m, null, skip); return f ? f.p : null; };   // fästpunkterna: lagesplan-cadverktyg.js
/* ---- Ändringar med ångra ----------------------------------------------------------------------------------------- */
function cdeSnap(list) { return list.map(e => ({ id: e.id, pts: e.pts.map(p => p.slice()), del: !!e.del, ...(e.isText ? { rot: e.rot || 0 } : {}) })); }
function cdeApply(snap) { const M = new Map(); cde.ents.forEach(e => M.set(e.id, e)); cde.texts.forEach(e => M.set(e.id, e)); snap.forEach(s => { const e = M.get(s.id); if (e) { e.pts = s.pts.map(p => p.slice()); e.del = s.del; if (s.rot != null) e.rot = s.rot; } }); cde.ver++; }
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
    if (t.del || !cde.layerOn(t.layer) || cde.locked.has(t.layer)) continue;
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

/* Linjer som kan korsa en linje (eller dess förlängning från änden närmast m): rutnätet i stället för hela filen. */
function cdeNara(e, m) {
  let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; const P = e.pts, in1 = p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }; P.forEach(in1);
  if (m) { const slut = Math.hypot(P[P.length - 1][0] - m[0], P[P.length - 1][1] - m[1]) <= Math.hypot(P[0][0] - m[0], P[0][1] - m[1]), a = slut ? P[P.length - 1] : P[0], b = slut ? P[P.length - 2] : P[1], L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; in1([a[0] + (a[0] - b[0]) / L * 1000, a[1] + (a[1] - b[1]) / L * 1000]); }
  const A = cdeEnts(), ut = cdeQuery(x0 - 1e-6, y0 - 1e-6, x1 + 1e-6, y1 + 1e-6).map(i => A[i]); if (!ut.includes(e)) ut.push(e); return ut;
}
/* Trimma: tryck på den del av en linje som ska bort (som i AutoCAD) – delen mellan närmaste skärningar tas bort (lagesplan-dxftrim.js). */
function cdeTrim(hit, m) {
  const r = dxfTrimCompute(cdeNara(hit), hit, m); if (!r.ok) { setSaveStatus("✂ " + r.reason); return false; }
  const adds = r.pieces.map(pts => ({ id: cde.next++, layer: hit.layer, color: hit.color, pts: pts.map(p => [cdeR(p[0]), cdeR(p[1])]) })), was = cde.sel.has(hit.id);
  cdeOp2("trimmat", () => { hit.del = true; cde.ents.push(...adds); cde.sel.delete(hit.id); }, () => { hit.del = false; const a = new Set(adds); cde.ents = cde.ents.filter(e => !a.has(e)); if (was) cde.sel.add(hit.id); });
  setSaveStatus(`✂ Trimmade bort ${cdeFmt(r.removedLen)} m.`); return true;
}
/* Extend: tryck på en linje nära den ände som ska förlängas – den dras ut i sin riktning till närmaste andra linje. */
function cdeExtend(hit, m) {
  const r = dxfExtendCompute(cdeNara(hit, m), hit, m); if (!r.ok) { setSaveStatus("⇥ " + r.reason); return false; }
  const old = hit.pts.map(p => p.slice()), nw = r.newPts.map(p => [cdeR(p[0]), cdeR(p[1])]);
  cdeOp2("förlängt till linje", () => { hit.pts = nw.map(p => p.slice()); }, () => { hit.pts = old.map(p => p.slice()); });
  setSaveStatus(`⇥ Förlängde ${cdeFmt(r.added)} m till närmaste linje.`); return true;
}
/* ---- Pekare ---------------------------------------------------------------------------------------------------- */
function cdePointerDown(e) {
  if (!cde.rec || e.button !== 0 || !plan || !plan.calib || !e.target.closest || !e.target.closest("#viewport") || e.target.closest("#cdeBar, #cdeVerk, #cdeRad, #zoomCtl")) return false;
  const sp = stagePoint(e), m = cdeToModel(sp), tol = cdeTolM(), sel = cdeSelEnts(), selAll = cdeSelAll();
  e.preventDefault();
  { const ae = document.activeElement; if (ae && ae !== document.body && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) { if (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA") ae.dispatchEvent(new Event("change", { bubbles: true })); ae.blur(); } }   // klick i ritningen tar tangentbordet från ett fält/en lista i panelen (annars gick Delete, Ångra och genvägarna till fältet)
  if (typeof cdeToolDown === "function" && cdeToolDown(e, m)) return true;   // rektangel, cirkel, förskjut, spegla (lagesplan-cadedittools.js)
  if (cde.tool === "cont" && !cde.contSel) {
    let best = null, bd = tol * 2; cdeEnts().forEach(en => { if (en.pts.length < 2) return; [["start", en.pts[0]], ["end", en.pts[en.pts.length - 1]]].forEach(([w, q]) => { const d = Math.hypot(q[0] - m[0], q[1] - m[1]); if (d < bd) { bd = d; best = { en, end: w, q }; } }); });
    if (!best) { setSaveStatus("✎ Klicka nära änden av en linje (en ändpunkt) för att fortsätta på den."); return true; }
    cde.contSel = { en: best.en, end: best.end }; cde.drawPts = [best.q.slice()]; cde.sel = new Set([best.en.id]); cdeRefresh(); cdeSoon(); setSaveStatus(`✎ Fortsätter på linjen (lagret ${best.en.layer}): klicka nästa punkt. Enter, dubbelklick eller samma punkt igen avslutar, Esc avbryter.`); return true;
  }
  if (cde.tool === "draw" || cde.tool === "cont") { cdeRitPunkt(cdePt(m, cde.drawPts && cde.drawPts[cde.drawPts.length - 1], e), e.detail >= 2); return true; }
  if (cde.tool === "extend" || (cde.tool === "trim" && e.shiftKey)) { const h = cdeHit(m); if (h) cdeExtend(h, m); else setSaveStatus("⇥ Tryck på en linje nära den ände som ska förlängas."); cde.trimPrev = null; return true; }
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
  if (cde.rec && cde.sh && typeof cdeToolMove === "function") cdeToolMove(e);
  if (cde.rec && (cde.tool === "draw" || cde.tool === "cont") && cde.drawPts && cde.drawPts.length && e.target && e.target.closest && e.target.closest("#viewport")) { const m = cdeToModel(stagePoint(e)); cde.mouse = cdePt(m, cde.drawPts[cde.drawPts.length - 1], e); cdeSoon(); }
  if (cde.rec && (cde.tool === "trim" || cde.tool === "extend") && !cde.drag && e.target && e.target.closest && e.target.closest("#viewport")) { const m = cdeToModel(stagePoint(e)), h = cdeHit(m), r = h ? (cde.tool === "trim" ? dxfTrimCompute(cdeNara(h), h, m) : dxfExtendCompute(cdeNara(h, m), h, m)) : null, np = r && r.ok ? (cde.tool === "trim" ? r.cut : [r.from, r.to]) : null; if ((np ? 1 : 0) !== (cde.trimPrev ? 1 : 0) || np) { cde.trimPrev = np; cdeSoon(); } return; }
  const d = cde.drag; if (!d || !cde.rec) return;
  if (!d.moved && Math.hypot(e.clientX - (d.sx != null ? d.sx : 0), e.clientY - (d.sy != null ? d.sy : 0)) < 3 && d.kind !== "grip") return;
  d.moved = true; const sp = stagePoint(e); let m = cdeToModel(sp);
  if (d.kind === "grip") {
    const nb0 = d.en.pts[d.i ? d.i - 1 : 1], sn = e.altKey ? null : cdeFast(m, nb0, new Set([d.en.id])); cde.fast = sn; if (sn) m = sn.p.slice(); else if (cde.rakt && !e.shiftKey) m = cdeRakt(m, nb0); else if (e.shiftKey) { const nb = d.en.pts[d.i ? d.i - 1 : 1], dx = m[0] - nb[0], dy = m[1] - nb[1], L = Math.hypot(dx, dy), st = Math.PI / 36, a = Math.round(Math.atan2(dy, dx) / st) * st; m = [nb[0] + Math.cos(a) * L, nb[1] + Math.sin(a) * L]; }
    d.en.pts[d.i] = [cdeR(m[0]), cdeR(m[1])];   // ver ökar först när draget släpps (cachen för icke-markerat behålls medan man drar)
  } else if (d.kind === "move") {
    let dx = m[0] - d.m0[0], dy = m[1] - d.m0[1]; if (!!e.shiftKey !== !!cde.rakt) { const q = cdeRakt(m, d.m0); dx = q[0] - d.m0[0]; dy = q[1] - d.m0[1]; }
    d.list.forEach((en, i) => { en.pts = d.before[i].pts.map(p => [cdeR(p[0] + dx), cdeR(p[1] + dy)]); });
  } else if (d.kind === "box") { d.b = sp; cde.box = { a: d.a, b: sp }; }
  cdeSoon();
});
window.addEventListener("mouseup", e => {
  const d = cde.drag; if (!d) return; cde.drag = null; cde.box = null; cde.fast = null;
  if (!cde.rec) return;
  if (d.kind === "box") {
    if (!d.moved) { if (!d.add) cde.sel = new Set(); }
    else { const sp2 = stagePoint(e), cross = sp2[0] < d.a[0], hit = cdeBoxSelStage(d.a, sp2, cross); cde.sel = d.add ? new Set([...cde.sel, ...hit.map(x => x.id)]) : new Set(hit.map(x => x.id)); }
    cdeRefresh(); return;
  }
  if (!d.moved) return;
  const list = d.kind === "grip" ? [d.en] : d.list, after = cdeSnap(list), before = d.before;
  if (JSON.stringify(before) === JSON.stringify(after)) { cdeRefresh(); return; }
  if (cde.undo.length >= 100) cde.undo.shift(); cde.undo.push({ label: d.kind === "grip" ? "flyttad hörnpunkt" : "flyttat", before, after }); cde.redo = []; cde.dirty = true; cde.ver++; cdeRefresh();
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
  const sel = cdeSelEnts(); if (sel.length && part !== "base") { ctx.strokeStyle = "#f59e0b"; ctx.lineWidth *= 1.7; ctx.beginPath(); sel.forEach(e => { ctx.moveTo(e.pts[0][0] - cde.ox, e.pts[0][1] - cde.oy); for (let i = 1; i < e.pts.length; i++) ctx.lineTo(e.pts[i][0] - cde.ox, e.pts[i][1] - cde.oy); }); ctx.stroke(); }
  ctx.restore();
  // texter (oförändrade)
  ctx.save(); const names = cde.rec.layers.map(l => l.name); void names; ctx.textBaseline = "alphabetic";
  const vb = cdeViewBoxM(), tcol = new Map();   // synlig yta i modellmeter: texter utanför ritas inte
  cde.texts.forEach(t => { if (t.del || !cde.layerOn(t.layer)) return; const isSel = cde.sel.has(t.id); if (isSel ? part === "base" : part === "dyn") return; if (vb && !isSel) { const r = t.h * (1 + String(t.s).length * 0.8); if (t.x < vb[0] - r || t.x > vb[2] + r || t.y < vb[1] - r || t.y > vb[3] + r) return; } if (isSel) { const Q = cdeTextQuad(t).map(q => mToPx(q)); ctx.save(); ctx.strokeStyle = "#f59e0b"; ctx.fillStyle = "rgba(245,158,11,.18)"; ctx.lineWidth = cdeFont() * 0.12; ctx.beginPath(); Q.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } const p = mToPx([t.x, t.y]), h = t.h * s; if (h < 3) return; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-(t.rot || 0) * Math.PI / 180); ctx.font = `${Math.max(3, h)}px "Segoe UI", Arial`; let fc = tcol.get(t.layer + "|" + t.color); if (fc === undefined) { fc = typeof cadLayerColor === "function" ? cadLayerColor(cde.rec, t.layer, t.color) : "#1d4ed8"; tcol.set(t.layer + "|" + t.color, fc); } ctx.fillStyle = fc; ctx.fillText(t.s.split("\n")[0], 0, 0); ctx.restore(); });
  ctx.restore();
  // hörnpunkter och längdetiketter
  if (part !== "base" && sel.length && sel.length <= 6) sel.forEach(e => { e.pts.forEach(p => { const q = mToPx(p), r = fontPx * 0.34; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#7a3fc4"; ctx.lineWidth = fontPx * 0.13; ctx.beginPath(); ctx.rect(q[0] - r, q[1] - r, r * 2, r * 2); ctx.fill(); ctx.stroke(); });
    for (let i = 1; i < e.pts.length; i++) { const a2 = mToPx(e.pts[i - 1]), b2 = mToPx(e.pts[i]), px = (a2[0] + b2[0]) / 2, py = (a2[1] + b2[1]) / 2, r = fontPx * 0.4; if (Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) < r * 5) continue; ctx.fillStyle = "#7a3fc4"; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = r / 3; ctx.beginPath(); ctx.moveTo(px - r * 0.55, py); ctx.lineTo(px + r * 0.55, py); ctx.moveTo(px, py - r * 0.55); ctx.lineTo(px, py + r * 0.55); ctx.stroke(); }   // + mitt på varje sträcka: lägg till en punkt
    const a = mToPx(e.pts[0]), b = mToPx(e.pts[e.pts.length - 1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, txt = `${cdeFmt(cdeLen(e.pts))} m`; ctx.font = `600 ${fontPx}px "Open Sans", "Segoe UI", Arial`; const w = ctx.measureText(txt).width + fontPx * 0.8;
    ctx.fillStyle = "#7a3fc4"; ctx.fillRect(mx - w / 2, my - fontPx * 1.9, w, fontPx * 1.3); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, mx, my - fontPx * 1.25); });
  if (part !== "base" && (cde.tool === "draw" || cde.tool === "cont") && cde.drawPts && cde.drawPts.length) { ctx.save(); ctx.strokeStyle = "#7a3fc4"; ctx.lineWidth = fontPx * 0.15; ctx.setLineDash([fontPx * 0.5, fontPx * 0.3]); ctx.beginPath(); const P = cde.drawPts.concat(cde.mouse ? [cde.mouse] : []); P.forEach((p, i) => { const q = mToPx(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.setLineDash([]); cde.drawPts.forEach((p, i) => { const q = mToPx(p); ctx.fillStyle = i ? "#7a3fc4" : "#dc2626"; ctx.beginPath(); ctx.arc(q[0], q[1], fontPx * (i ? 0.28 : 0.36), 0, 7); ctx.fill(); }); ctx.restore(); }
  if (part !== "base" && cde.trimPrev) { ctx.save(); ctx.strokeStyle = cde.tool === "extend" ? "#16a34a" : "#dc2626"; ctx.lineWidth = fontPx * 0.25; ctx.setLineDash([fontPx * 0.5, fontPx * 0.3]); ctx.beginPath(); cde.trimPrev.forEach((p, i) => { const q = mToPx(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.restore(); }
  if (part !== "base" && typeof cdeToolDraw === "function") cdeToolDraw(ctx, fontPx);
  if (part !== "base" && cde.fast) cdeFastRita(ctx, fontPx);
  if (part !== "base" && cde.box) { const a = cde.box.a, b = cde.box.b, cross = b[0] < a[0], px = 1 / Math.max(view.scale, 0.02), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]); ctx.save(); ctx.fillStyle = cross ? "rgba(22,163,74,.07)" : "rgba(37,99,235,.07)"; ctx.fillRect(x, y, w, h); ctx.lineWidth = 1 * px; ctx.strokeStyle = cross ? "#16a34a" : "#2563eb"; if (cross) ctx.setLineDash([5 * px, 3.5 * px]); ctx.strokeRect(x, y, w, h); ctx.restore(); }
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
  cdeOp2("kopierat", () => { const har = new Set([...cde.ents, ...cde.texts]); copies.forEach(c => { if (!har.has(c)) (c.isText ? cde.texts : cde.ents).push(c); }); cde.sel = new Set(copies.map(c => c.id)); }, () => { const C = new Set(copies); cde.ents = cde.ents.filter(e => !C.has(e)); cde.texts = cde.texts.filter(e => !C.has(e)); cde.sel = prev; });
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
/* Panelen (cdeBar, cdeBarSync) ligger i lagesplan-cadeditpanel.js */
function cdeBindKeys() {
  if (cde.keyH) return;
  cde.keyH = e => {
    if (!cde.rec || document.querySelector(".ui-dlg-wrap, #n2Meny")) return; const t = e.target && e.target.tagName; if (/^(TEXTAREA|SELECT)$/.test(t || "") || (t === "INPUT" && !/^(checkbox|radio|button|range)$/.test(e.target.type))) return;
    const v3 = document.getElementById("view3d"); if (v3 && !v3.classList.contains("hidden")) return;   // 3D ligger framme: tangenterna hör dit
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (cdeTangent(e)) { stop(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "s") { stop(); const b = document.getElementById("cdeSaveOver"); if (b && !b.disabled) b.click(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { stop(); if (cde.drawPts && cde.drawPts.length > 1) { cde.drawPts.pop(); cdeSoon(); setSaveStatus("Senaste punkten togs bort."); } else cdeUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { stop(); cdeRedo(); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && CDEP_KEYS[e.key.toLowerCase()]) { stop(); cdeSetTool(CDEP_KEYS[e.key.toLowerCase()]); return; }   // genvägar som i AutoCAD (L, F, R, C, O, M, T, E)
    if ((cde.tool === "draw" || cde.tool === "cont") && e.key === "Enter") { stop(); cdeFinishDraw(); return; }
    if ((cde.tool === "draw" || cde.tool === "cont") && e.key === "Backspace" && cde.drawPts && cde.drawPts.length) { stop(); cde.drawPts.pop(); if (!cde.drawPts.length) { cde.drawPts = null; cde.contSel = null; } cdeSoon(); return; }
    if (e.key === "Delete" || e.key === "Backspace") { if (cdeSelAll().length) { stop(); cdeDoDelete(); } return; }
    if (e.key === "Escape") { stop(); if (cde.drawPts && cde.drawPts.length) { cde.drawPts = null; cde.contSel = null; cde.mouse = null; cdeSoon(); setSaveStatus("Linjen avbröts."); return; } if (cde.sh) { cde.sh = null; cde.mouse = null; cde.fast = null; cdeSoon(); setSaveStatus(CDEP_HINT[cde.tool] || "Avbrutet."); return; } if (cde.tool) { cde.tool = null; cde.sh = null; cde.mouse = null; cde.fast = null; cde.trimPrev = null; cdeBarSync(); cdeSoon(); return; } if (cde.sel.size) { cde.sel = new Set(); cdeRefresh(); } else setSaveStatus("Klicka på Avsluta när du är klar med ritningen."); return; }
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

/* Spara (Victor 2026-12-02): skriver redigeringen till samma ritning i stället för en ny. Den gamla datafilen ligger kvar (prevPaths + GitHub-historiken),
   precis som vid omskalning. 3D-ritningar (höjder/ytor) sparas bara som ny DXF eftersom redigeraren är 2D. */
async function cdeSaveOver() {
  const rec = cde.rec; if (!rec) return null;
  if (rec.stats && (rec.stats.has3d || rec.stats.faces)) { alert("Den här ritningen har höjder eller ytor (3D). Redigeraren är 2D och skulle tappa dem – använd Spara som ny DXF."); return null; }
  if (!cde.dirty) { setSaveStatus(`✎ Inga ändringar att spara i ${rec.name}.`); return null; }
  const key = "cdesaveover"; busyProgress(key, `Sparar ${rec.name}`, 0.1);
  try {
    const ox = cde.ox, oy = cde.oy, names = cdeLayerNames(), groups = new Map(); let nLines = 0, nTexts = 0; const cnt = {};
    const grp = (layer, c) => { const k = names.indexOf(layer) + "|" + JSON.stringify(c); if (!groups.has(k)) groups.set(k, { l: names.indexOf(layer), c, p: [], t: [], z: [], f: [] }); return groups.get(k); };
    cde.ents.forEach(e => { if (e.del || !e.pts || e.pts.length < 2) return; const a = []; e.pts.forEach(q => a.push(Math.round((q[0] - ox) * 1000), Math.round((q[1] - oy) * 1000))); grp(e.layer, e.color).p.push(a); nLines++; cnt[e.layer] = (cnt[e.layer] || 0) + 1; });
    cde.texts.forEach(t => { if (t.del) return; grp(t.layer, t.color).t.push([Math.round((t.x - ox) * 1000), Math.round((t.y - oy) * 1000), Math.round((t.h || 0.25) * 1000), Math.round((t.rot || 0) * 10) / 10, String(t.s), t.al || "lb"]); nTexts++; cnt[t.layer] = (cnt[t.layer] || 0) + 1; });
    const data = { v: 1, origin: rec.origin || [ox, oy], groups: [...groups.values()].map(g => { delete g.z; delete g.f; return g; }) };
    if (!data.groups.length) throw new Error("ritningen skulle bli tom – ångra borttagningen eller avsluta utan att spara");
    await loadScript(PAKO_URL);
    const gz = pako.gzip(JSON.stringify(data));
    busyProgress(key, `Sparar ${rec.name}`, 0.4);
    const newPath = dataPath(`site_layers/${rec.id}.${ghNewId().slice(0, 8)}.cad.gz`);
    await ghUploadBinary(token, newPath, new Blob([gz], { type: "application/gzip" }), `Lägesplan: CAD ${rec.name} (redigerad)`);
    const layers = names.map(n => { const o = rec.layers.find(l => l.name === n); return { name: n, color: o ? o.color : cde.newLayers.get(n) || "#000000", n: cnt[n] || 0, off: o ? !!o.off : false }; });
    const upd = { ...rec, path: newPath, prevPaths: [...(rec.prevPaths || []), rec.path], layers, stats: { ...rec.stats, lines: nLines, texts: nTexts, kb: Math.round(gz.length / 1024) }, edited_at: new Date().toISOString() };
    const id = rec.id;
    cadGeom.set(id, buildCadGeom(data));
    await saveSiteItem(upd, false, { record: false });
    busyProgress(key, "", null);
    await cdeEnd(true);                       // tömmer utkastet och släpper 3D-redigeringen
    await cdeStart(id);                       // och fortsätter redigera den sparade versionen
    if (typeof renderCadSettings === "function") renderCadSettings();
    setSaveStatus(`✎ Sparad: ${upd.name} (${nLines} linjer, ${nTexts} texter). Förra versionen finns kvar i historiken. Originalfilen i Trimble Connect är orörd.`);
    return { id };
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
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, w, h); bx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); cdeDraw(bx, cdeFont(), "base"); cde.baseKey = key;
  }
  ctx.drawImage(cde.baseCv, 0, 0);
  ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); cdeDraw(ctx, cdeFont(), "dyn");
}
window.addEventListener("load", () => { if (typeof renderCad !== "function") return; const orig = renderCad; renderCad = async function () { const r = await orig.apply(this, arguments); try { cdeRenderCanvas(); } catch (e) { /* */ } return r; }; });

/* Högerklick på en hörnpunkt på en markerad linje tar bort punkten (Victor 2026-11-30). */
document.addEventListener("contextmenu", e => {
  if (!cde.rec || !plan || !plan.calib || !e.target.closest || !e.target.closest("#viewport") || e.target.closest("#cdeBar, #cdeVerk")) return;
  if (typeof n2 !== "undefined" && n2.on) { e.preventDefault(); e.stopImmediatePropagation(); cdeMeny(e); return; }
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
