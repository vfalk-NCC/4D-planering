/* 4D-planering – Placera i 3D (Victors önskemål 2026-10-08). Etableringsobjekt (bod, container,
   kran, staket …) placeras med ett tryck i modellen (viewer.onPicked) och justeras i panelen:
   mått, vridning, höjd över punkten, färg och 4D-period. Förhandsvisningen är medvetet snål med
   linjer (Trimble Connect laggar av många linjemarkeringar): bara objektet man jobbar med ritas
   som trådmodell, övriga ej sparade som en fotavtryck-ram (4 linjer), och sådant som redan finns
   i IFC-filen ritas inte alls. Linjerna ritas bara om när något ändras.
   Placeringarna sparas i projects/<id>/plan_placements.json (egen fil, rör inga andra filer) och
   blir en IFC-fil ("Spara som IFC") i Trimble Connect-mappen "4D Etablering". Varje sparning blir
   en ny fil med datum och klockslag i namnet (Victors önskemål 2026-10-08: tidigare exporter ska
   inte skrivas över). Varje objekt får ett fast IFC-id (från placeringens id), så objektens id:n
   och eventuella 4D-kopplingar är desamma i alla filerna. Koordinater i meter, modellens system (som manuella markeringar). */

const PLACE_TC_FOLDER = "4D Etablering";
const PLACE_MAX_LINES = 300; // tak för förhandsvisningen
const PLACE_LIB = {
  bod:       { group: "Etablering", label: "Bod",        L: 8.4,  B: 3,    H: 2.7,  color: "#f59e0b" },
  container: { group: "Etablering", label: "Container",  L: 6.06, B: 2.44, H: 2.59, color: "#2563eb" },
  upplag:    { group: "Etablering", label: "Upplag",     L: 10,   B: 5,    H: 1.3,  color: "#a16207" },
  stallning: { group: "Etablering", label: "Ställning",  L: 10,   B: 0.75, H: 10,   color: "#eab308", smart: true, smartKey: "stallning" },
  lada:      { group: "Etablering", label: "Egen låda",  L: 2,    B: 2,    H: 2,    color: "#7c3aed" },
  tornkran:  { group: "Maskiner",   label: "Tornkran",   L: 1.6,  B: 1.6,  H: 40,   R: 50, color: "#facc15" },
  mobilkran: { group: "Maskiner",   label: "Mobilkran",  L: 12,   B: 2.8,  H: 3.5,  R: 30, color: "#dc2626" },
  staket:    { group: "Säkerhet",   label: "Staket",     H: 2,    fence: true, color: "#16a34a", hidden: true },
  barriar:   { group: "Säkerhet",   label: "Barriär",    L: 4,    B: 0.5,  H: 0.8,  color: "#9ca3af", hidden: true },
};

/* Biblioteksposten för en typ – även egna modeller ("model:<id>", se place-models.js). */
function placeLib(type) {
  if (PLACE_LIB[type]) return PLACE_LIB[type];
  if (String(type || "").startsWith("mod:") && typeof modLib === "function") return modLib(type); // ritad geometri (lagesplan-3dmod.js)
  if (String(type || "").startsWith("crew:") && typeof crewLib === "function") return crewLib(type);
  if (String(type || "").startsWith("sm:") && typeof smartLib === "function") return smartLib(type);
  if (String(type || "").startsWith("model:")) {
    const a = typeof placeAssetOf === "function" ? placeAssetOf(type.slice(6)) : null;
    if (a && a.maskin) return { group: a.grupp, label: a.name, color: "#f59e0b", model: a, isModel: true };   // inbyggd maskin (place-maskiner.js)
    if (a && a.builtin) return { group: "Kranar", label: a.name, color: "#f59e0b", model: a, isModel: true, kran: a };   // inbyggd kran (place-kranar.js)
    return { group: "Egna modeller", label: a ? a.name : "Modell (saknas)", color: "#64748b", model: a || null, isModel: true };
  }
  return null;
}
const placeScale = p => (placeLib(p.type) || {}).model && placeLib(p.type).model.kind === "mesh" ? (Number(p.scale) || 1) : 1;

let placements = [];            // [{ id, type, name, x, y, z, L, B, H, R, rot, dz, color, pts, itemId, start, end, updated_at, ifc_at }]
let placeLoaded = false;
let placeActiveId = null;
let placeMode = null;           // null | { kind: "place", type } | { kind: "move" } | { kind: "aim" } | { kind: "fence" }
let placeShownIds = [];
let placeDrawSeq = 0, placeDrawTimer = null;
let placeDirty = new Set(), placeDeleted = new Set(), placeSaveTimer = null;
let placeUndoStack = [];

const placeNum = (v, d = 0) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : d; };
const placeR3 = v => Math.round(v * 1000) / 1000;
/* Underkantens Z i modellens koordinater (SWEREF 99 20 15 och modellens höjdsystem, Victor 2026-10-09:
   "så att jag vet i vilken höjd det ligger"): ytan objektet står på (z, eller staketets lägsta punkt)
   plus höjden över ytan (dz). Att ändra Z ändrar bara dz – punkten på ytan ligger kvar. */
function placeBaseZ(p) {
  const ground = p.pts && p.pts.length ? Math.min(...p.pts.map(q => Number(q[2]) || 0)) : Number(p.z) || 0;
  return placeR3(ground + (Number(p.dz) || 0));
}
function placeSetBaseZ(p, v) {
  const ground = p.pts && p.pts.length ? Math.min(...p.pts.map(q => Number(q[2]) || 0)) : Number(p.z) || 0;
  p.dz = placeR3(v - ground);
}
function placePath() { return `projects/${encodeURIComponent(projectId)}/plan_placements.json`; }
/* opts.fresh: läs om från GitHub även om vi nyss skrev filen själva (t.ex. när 3D-vyn i
   lägesplanen har sparat ändringar). */
async function place3dLoad(opts = {}) {
  if (!projectId) return;
  // Blocket i 4D-planering läser inte in det som gjorts i 3D-editorn (Victor 2026-10-24) – det visar bara objekt som placeras där. Sparningen slår ihop med filen (ändrar inget annat). 3D-editorn (opts.editor) läser som förut.
  if (opts.editor) {
    try { placements = (await ghReadJSON(settings.githubToken, placePath(), opts.fresh ? { fresh: true } : undefined)) || []; }
    catch (e) { placements = []; console.warn("Kunde inte läsa plan_placements.json", e); }
  } else if (!placeLoaded) placements = [];
  if (typeof placeAssetsLoad === "function") await placeAssetsLoad(opts);
  placeLoaded = true; placeDirty.clear(); placeDeleted.clear(); placeUndoStack = []; placeRedoStack = [];
  if (!placements.some(p => p.id === placeActiveId)) placeActiveId = null;
  renderPlacePanel(); placeRedraw();
}
const placeActive = () => placements.find(p => p.id === placeActiveId) || null;
const placeIsNew = p => !p.ifc_at || String(p.updated_at || "") > String(p.ifc_at);

// ---------------------------------------------------------------------
// Geometri: delar (raka prismor) i världskoordinater
// ---------------------------------------------------------------------
/* Lokal punkt (längs, tvärs) -> världens x/y kring insättningspunkten, vridet rot grader. */
function placeToWorld(p, a, b) {
  const t = (Number(p.rot) || 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return [p.x + a * c - b * s, p.y + a * s + b * c];
}
const placeRect = (p, a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => placeToWorld(p, a, b));
function placeCircle(p, r, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; out.push([p.x + r * Math.cos(t), p.y + r * Math.sin(t)]); }
  return out;
}
/* Delarna: { poly: [[x,y]…] moturs, z0, z1, role, transp } – z i meter. ringN = hörn i räckviddscirkeln. */
function placeParts(p, ringN = 48) {
  const z = (Number(p.z) || 0) + (Number(p.dz) || 0), H = Math.max(0.01, Number(p.H) || 0);
  const L = Math.max(0.01, Number(p.L) || 0), B = Math.max(0.01, Number(p.B) || 0), lib = placeLib(p.type) || {};
  const tr = Number(lib.transp) || 0;
  if (lib.mod && typeof modParts === "function") return modParts(p, z);
  if (lib.crew && typeof crewParts === "function") return crewParts(p, z);
  if (lib.smart && typeof smartParts === "function") return smartParts(p, z);
  if (lib.isModel) {
    // Egen modell: förhandsvisningen är modellens omslutande låda.
    const a = lib.model;
    if (!a || !a.bbox) return [];
    const k = placeScale(p), b = a.bbox;
    return [{ poly: placeRect(p, b.min[0] * k, b.max[0] * k, b.min[1] * k, b.max[1] * k), z0: z + b.min[2] * k, z1: z + b.max[2] * k, role: "body", transp: 0 }];
  }
  if ((p.type === "staket" || p.type === "barriar") && typeof detLegacy === "function") { const dp = detLegacy(p, z); if (dp) return dp; }   // gamla Staket och Barriär ritas som de smarta (place-detail.js)
  if (lib.fence) {
    const P = p.pts || [];
    const parts = [];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d < 0.01) continue;
      const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, w = 0.03;
      const z0 = Math.min(a[2] || 0, b[2] || 0) + (Number(p.dz) || 0);
      parts.push({ poly: [[a[0] + uy * w, a[1] - ux * w], [b[0] + uy * w, b[1] - ux * w], [b[0] - uy * w, b[1] + ux * w], [a[0] - uy * w, a[1] + ux * w]], z0, z1: z0 + H, role: "body", transp: tr });
    }
    return parts;
  }
  if (typeof detParts === "function") { const dp = detParts(p, z, ringN); if (dp) return dp; }   // detaljerade grundobjekt (place-detail.js)
  const body = { poly: placeRect(p, -L / 2, L / 2, -B / 2, B / 2), z0: z, z1: z + H, role: "body", transp: tr };
  const R = Number(p.R) || 0;
  if (p.type === "tornkran") {
    const parts = [body, { poly: placeRect(p, -R * 0.3, R, -0.6, 0.6), z0: z + H, z1: z + H + 1.8, role: "body", transp: tr }];
    if (R > 0) parts.push({ poly: placeCircle(p, R, ringN), z0: z, z1: z + 0.05, role: "reach", transp: 0.8 });
    return parts;
  }
  if (p.type === "mobilkran" && R > 0) return [body, { poly: placeCircle(p, R, ringN), z0: z, z1: z + 0.05, role: "reach", transp: 0.8 }];
  return typeof detSignParts === "function" ? detSignParts(p, z, [body]) : [body];
}

/* Linjer till förhandsvisningen. full = trådmodell (aktivt objekt), annars bara fotavtrycket. */
function placeSegments(p, full) {
  const segs = [];
  const ring = (poly, z) => poly.forEach((q, i) => { const r = poly[(i + 1) % poly.length]; segs.push([[q[0], q[1], z], [r[0], r[1], z]]); });
  const parts = placeParts(p, 24);
  if (!full) {
    if ((placeLib(p.type) || {}).fence) parts.forEach(pt => { const [a, b] = [pt.poly[0], pt.poly[1]]; segs.push([[a[0], a[1], pt.z0], [b[0], b[1], pt.z0]]); });
    else if (parts[0]) ring(parts[0].poly, parts[0].z0);
    return segs;
  }
  if ((placeLib(p.type) || {}).fence) {
    // Staket: underkant, överkant och en stolpe i varje punkt (mittlinjen räcker).
    const P = p.pts || [], dz = Number(p.dz) || 0, H = Number(p.H) || 0;
    P.forEach((a, i) => {
      const z0 = (a[2] || 0) + dz;
      segs.push([[a[0], a[1], z0], [a[0], a[1], z0 + H]]);
      if (i) { const b = P[i - 1], zb = (b[2] || 0) + dz; segs.push([[b[0], b[1], zb], [a[0], a[1], z0]], [[b[0], b[1], zb + H], [a[0], a[1], z0 + H]]); }
    });
    return segs;
  }
  const L0 = placeLib(p.type) || {};
  if (L0.isModel && L0.model && Array.isArray(L0.model.outline) && L0.model.outline.length && parts[0]) {
    // Egen modell: förenklad konturbild (de längsta raka kanterna, högst ~36 linjer) + fotavtryck.
    const k = placeScale(p), z = (Number(p.z) || 0) + (Number(p.dz) || 0);
    const w = q => { const [x, y] = placeToWorld(p, q[0] * k, q[1] * k); return [x, y, z + q[2] * k]; };
    L0.model.outline.forEach(([a, b]) => segs.push([w(a), w(b)]));
    ring(parts[0].poly, parts[0].z0);
    return segs;
  }
  parts.forEach(pt => {
    if (pt.role === "reach") { ring(pt.poly, pt.z0); return; }
    ring(pt.poly, pt.z0); ring(pt.poly, pt.z1);
    pt.poly.forEach(q => segs.push([[q[0], q[1], pt.z0], [q[0], q[1], pt.z1]]));
  });
  return segs;
}

// ---------------------------------------------------------------------
// Förhandsvisning (få linjer, bara vid ändring)
// ---------------------------------------------------------------------
function placeRedraw() {
  clearTimeout(placeDrawTimer);
  placeDrawTimer = setTimeout(placeDrawNow, 120);
}
function placePreviewLines() {
  const toMm = q => ({ positionX: q[0] * 1000, positionY: q[1] * 1000, positionZ: (q[2] || 0) * 1000 });
  const grey = { r: 107, g: 114, b: 128, a: 255 };
  const lines = [];
  const act = placeActive();
  if (act) { const c = hexToRgbaObj(act.color || "#7c3aed"); placeSegments(act, true).forEach(([a, b]) => lines.push({ start: toMm(a), end: toMm(b), color: c })); }
  if (placeMode && placeMode.pts && placeMode.pts.length) {
    const red = { r: 220, g: 38, b: 38, a: 255 }, P = placeMode.pts, d = 0.3;
    P.forEach(q => { lines.push({ start: toMm([q[0] - d, q[1], q[2]]), end: toMm([q[0] + d, q[1], q[2]]), color: red }, { start: toMm([q[0], q[1] - d, q[2]]), end: toMm([q[0], q[1] + d, q[2]]), color: red }); });
    for (let i = 1; i < P.length; i++) lines.push({ start: toMm(P[0]), end: toMm(P[i]), color: red });
  }
  for (const p of placements) {
    if (p === act || !placeIsNew(p)) continue;
    const segs = placeSegments(p, false);
    if (lines.length + segs.length > PLACE_MAX_LINES) break;
    segs.forEach(([a, b]) => lines.push({ start: toMm(a), end: toMm(b), color: grey }));
  }
  return lines;
}
async function placeDrawNow() {
  // Inga linjer i Trimble Connects vy (Victor 2026-10-24): de gjorde TC trögt. Förhandsvisningen i TC är borttagen; bara det som låg kvar rensas.
  if (typeof API === "undefined" || !API || !API.markup) return;
  { const old0 = placeShownIds; placeShownIds = []; ++placeDrawSeq; if (old0.length) await clearMarkupIds(old0); return; }
  const am = placeActive() && (placeLib(placeActive().type) || {}).model;
  if (am && !am._meshFailed && (am.kind === "ifc" ? !(am.meshPath && am.outline) : !am.outline) && typeof placeEnsureOutline === "function") placeEnsureOutline(am);
  const seq = ++placeDrawSeq;
  const lines = placePreviewLines();
  const old = placeShownIds; placeShownIds = [];
  // Nya först, sedan bort med de gamla (mindre blink). Inga linjer = bara bort.
  let ids = [];
  if (lines.length) {
    try { const added = await API.markup.addLineMarkups(lines); ids = await addedLineIds(lines, added); }
    catch (e) { console.warn("Placera i 3D: kunde inte rita förhandsvisningen", e); }
  }
  await clearMarkupIds(old);
  if (seq !== placeDrawSeq) { await clearMarkupIds(ids); return; }
  placeShownIds = ids;
}

// ---------------------------------------------------------------------
// Ändringar, ångra och sparning
// ---------------------------------------------------------------------
let placeRedoStack = [];
function placeSnapshot() {
  placeUndoStack.push(JSON.stringify(placements));
  if (placeUndoStack.length > 60) placeUndoStack.shift();
  placeRedoStack = []; // en ny ändring gör att "gör om" inte längre gäller
}
function placeTouch(p) { p.updated_at = new Date().toISOString(); placeDirty.add(p.id); placeDeleted.delete(p.id); placeScheduleSave(); }
function placeUndo() {
  const prev = placeUndoStack.pop();
  if (!prev) return;
  placeRedoStack.push(JSON.stringify(placements));
  placeRestoreState(prev);
}
/* Gör om det som senast ångrades. */
function placeRedo() {
  const next = placeRedoStack.pop();
  if (!next) return;
  placeUndoStack.push(JSON.stringify(placements));
  placeRestoreState(next);
}
/* Återställer listan till ett sparat läge och markerar skillnaden för sparning. */
function placeRestoreState(json) {
  const before = JSON.parse(json), keep = new Set(before.map(p => p.id));
  placements.forEach(p => { if (!keep.has(p.id)) { placeDeleted.add(p.id); placeDirty.delete(p.id); } });
  placements = before;
  placements.forEach(p => { placeDirty.add(p.id); placeDeleted.delete(p.id); });
  if (!placements.some(p => p.id === placeActiveId)) placeActiveId = null;
  placeMode = null;
  placeScheduleSave(); renderPlacePanel(); placeRedraw();
}
function placeScheduleSave() {
  clearTimeout(placeSaveTimer);
  placeSaveTimer = setTimeout(placeSaveNow, 900);
}
async function placeSaveNow() {
  clearTimeout(placeSaveTimer); placeSaveTimer = null;
  if (!placeDirty.size && !placeDeleted.size) return;
  const dirty = new Set(placeDirty), del = new Set(placeDeleted);
  placeDirty.clear(); placeDeleted.clear();
  const mine = placements.filter(p => dirty.has(p.id)).map(p => JSON.parse(JSON.stringify(p)));
  try {
    // Bara de egna, ändrade posterna skrivs – kollegors placeringar i filen lämnas orörda.
    await ghWriteJSON(settings.githubToken, placePath(), arr => {
      const out = (arr || []).filter(p => !del.has(p.id)).map(p => (dirty.has(p.id) ? mine.find(m => m.id === p.id) : p));
      mine.forEach(m => { if (!out.some(p => p.id === m.id)) out.push(m); });
      return out;
    }, `Placera i 3D (${mine.length + del.size} ändring${mine.length + del.size === 1 ? "" : "ar"})`);
    setPlaceStatus("Sparat.");
  } catch (e) {
    dirty.forEach(id => placeDirty.add(id)); del.forEach(id => placeDeleted.add(id));
    setPlaceStatus("Kunde inte spara placeringarna: " + e.message + " – försöker igen vid nästa ändring.", true);
  }
}

/* Flyttar ett objekt (och staketets punkter) dx/dy/dz meter. */
function placeShift(p, dx, dy, dz = 0) {
  p.x = placeR3(p.x + dx); p.y = placeR3(p.y + dy);
  if (dz) p.dz = placeR3((Number(p.dz) || 0) + dz);
  if (p.pts) p.pts = p.pts.map(a => [placeR3(a[0] + dx), placeR3(a[1] + dy), a[2] || 0]);
}
/* Vrider ett objekt deg grader kring punkten (cx, cy) i plan: läget flyttas runt punkten och
   objektets egen vridning ökar lika mycket (staketets punkter vrids med). */
function placeRotateAbout(p, cx, cy, deg) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const rot = (x, y) => [placeR3(cx + (x - cx) * c - (y - cy) * s), placeR3(cy + (x - cx) * s + (y - cy) * c)];
  [p.x, p.y] = rot(p.x, p.y);
  if (p.pts) p.pts = p.pts.map(q => [...rot(q[0], q[1]), q[2] || 0]);
  if (!(placeLib(p.type) || {}).fence) p.rot = Math.round((((Number(p.rot) || 0) + deg) % 360 + 360) % 360 * 10) / 10;
}
/* Objektets längd längs och tvärs (meter), för kopiornas avstånd. */
function placeExtent(p) {
  const l = placeLib(p.type) || {};
  if (l.isModel) { const b = l.model && l.model.bbox, k = placeScale(p); return b ? [(b.max[0] - b.min[0]) * k, (b.max[1] - b.min[1]) * k] : [1, 1]; }
  if (l.fence) { const P = p.pts || []; const xs = P.map(q => q[0]), ys = P.map(q => q[1]); return P.length ? [Math.max(...xs) - Math.min(...xs) || 1, Math.max(...ys) - Math.min(...ys) || 1] : [1, 1]; }
  return [Number(p.L) || 1, Number(p.B) || 1];
}
/* Nästa lediga namn "Bas N": ett högre nummer än alla befintliga med samma bas (aldrig en dubblett,
   även när objekt tagits bort emellan). extra = namn som just skapats men inte lagts till än. */
function placeNextName(name, extra = []) {
  const base = String(name || "").replace(/\s+\d+$/, "").trim() || "Objekt";
  const re = new RegExp("^" + base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+(\\d+)$");
  let max = 0;
  for (const n of [...placements.map(p => p.name), ...extra]) { const m = re.exec(String(n || "").trim()); if (m) max = Math.max(max, Number(m[1])); }
  return `${base} ${max + 1}`;
}
/* n kopior av p i rad, avstånd step meter längs (along) eller tvärs objektet. Returnerar kopiorna. */
function placeCopies(p, n, step, along = true) {
  const t = (Number(p.rot) || 0) * Math.PI / 180;
  const ux = along ? Math.cos(t) : -Math.sin(t), uy = along ? Math.sin(t) : Math.cos(t);
  const base = p.name.replace(/\s+\d+$/, "");
  const out = [];
  for (let i = 1; i <= n; i++) {
    const c = JSON.parse(JSON.stringify(p)); delete c.locked;
    Object.assign(c, { id: ghNewId(), created_at: new Date().toISOString(), by: settings.userName || null });
    delete c.ifc_at;
    c.name = placeNextName(base, out.map(o => o.name));
    placeShift(c, ux * step * i, uy * step * i);
    out.push(c);
  }
  return out;
}
let placeNudgeAt = 0;
/* Finjustering (knappar/piltangenter): ett steg i ångra per sekvens. */
function placeNudge(dx, dy, dz, drot) {
  const act = placeActive();
  if (!act) return;
  if (act.locked) { setPlaceStatus("Objektet är låst på sin plats – lås upp det i 3D-editorn innan du flyttar det.", true); return; }
  if (Date.now() - placeNudgeAt > 1200) placeSnapshot();
  placeNudgeAt = Date.now();
  placeShift(act, dx, dy, dz);
  if (drot) act.rot = Math.round((((Number(act.rot) || 0) + drot) % 360 + 360) % 360 * 10) / 10;
  placeTouch(act); placeRedraw();
  const box = document.getElementById("placePanel");
  const r = box && box.querySelector('[data-pf="rot"]'); if (r && document.activeElement !== r) r.value = act.rot;
  const z = box && box.querySelector('[data-pf="dz"]'); if (z && document.activeElement !== z) z.value = act.dz;
  const za = box && box.querySelector('[data-pf="zAbs"]'); if (za && document.activeElement !== za) za.value = placeBaseZ(act);
  placeRefreshLight();
}
function placeStep() { try { return Number(localStorage.getItem("4dplan-place-step")) || 0.5; } catch (e) { return 0.5; } }

function placeStart(type) {
  if (typeof API === "undefined" || !API || !API.markup) { alert("Trimble Connect stöder inte förhandsvisning i den här vyn."); return; }
  if (!projectId) { alert("Inget projekt är inläst än."); return; }
  placeMode = (placeLib(type) || {}).fence ? { kind: "fence", type, id: null } : { kind: "place", type };
  renderPlacePanel();
}
function placeNew(type, pt) {
  const lib = placeLib(type);
  const p = { id: ghNewId(), type, name: placeNextName(lib.label), x: placeR3(pt[0]), y: placeR3(pt[1]), z: placeR3(pt[2] || 0),
    L: lib.L || 0, B: lib.B || 0, H: lib.H, R: lib.R || 0, rot: 0, dz: 0, color: lib.color,
    created_at: new Date().toISOString(), by: settings.userName || null };
  if (lib.fence) p.pts = [[p.x, p.y, p.z]];
  if (lib.smart && typeof smartInit === "function") smartInit(p);
  if (lib.crew) { p.count = 4; p.comment = ""; if (typeof crewSync === "function") crewSync(p); }
  if (lib.isModel) { p.scale = (lib.model && lib.model.scale) || 1; p.L = 0; p.B = 0; p.H = 0; p.color = "#64748b";
    const { slew, ...led } = (lib.model && lib.model.start) || {}; if (slew) p.slew = slew; if (Object.keys(led).length) p.led = led; }   // ställningen modellen kopierades i
  return p;
}

/* Anropas från onWorkspaceEvent. true = händelsen är hanterad. */
function place3dEvent(event, data) {
  if (!placeMode) return false;
  const d = data && data.data !== undefined ? data.data : data;
  if (event === "viewer.onPicked") {
    const q = d && (d.position || d.point || d.hitPoint);
    if (!q || q.x === undefined) return true;
    const pt = [q.x, q.y, q.z || 0];
    const m = placeMode, act = placeActive();
    placeSnapshot();
    if (m.kind === "place") {
      const p = placeNew(m.type, pt);
      placements.push(p); placeActiveId = p.id; placeMode = null; placeTouch(p);
    } else if (m.kind === "fence") {
      let p = m.id && placements.find(x => x.id === m.id);
      if (!p) { p = placeNew(m.type, pt); placements.push(p); m.id = p.id; placeActiveId = p.id; }
      else p.pts.push(pt.map(placeR3));
      placeTouch(p);
    } else if (m.kind === "move" && act) {
      const dx = pt[0] - act.x, dy = pt[1] - act.y, dzz = pt[2] - act.z;
      if (act.pts) act.pts = act.pts.map(a => [placeR3(a[0] + dx), placeR3(a[1] + dy), placeR3((a[2] || 0) + dzz)]);
      Object.assign(act, { x: placeR3(pt[0]), y: placeR3(pt[1]), z: placeR3(pt[2]) });
      placeMode = null; placeTouch(act);
    } else if (m.kind === "p2p" && act) {
      // Punkt till punkt: första trycket på objektet (t.ex. ett hörn), andra dit punkten ska.
      m.pts.push(pt);
      if (m.pts.length === 2) {
        const [a, b] = m.pts;
        placeShift(act, b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        placeMode = null; placeTouch(act);
        setPlaceStatus(`Flyttat ${(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])).toLocaleString("sv-SE", { maximumFractionDigits: 2 })} m. Spara som IFC för att se objektet på det nya stället.`);
      } else placeUndoStack.pop(); // ett steg i ångra för hela flytten
    } else if (m.kind === "rot3" && act) {
      // Vrid kring punkt: vridpunkt, utgångsriktning, ny riktning (fäster var 15:e grad när man är nära).
      m.pts.push(pt);
      if (m.pts.length === 3) {
        const [c, r, t] = m.pts;
        let deg = (Math.atan2(t[1] - c[1], t[0] - c[0]) - Math.atan2(r[1] - c[1], r[0] - c[0])) * 180 / Math.PI;
        deg = ((deg + 180) % 360 + 360) % 360 - 180;
        const snap = Math.round(deg / 15) * 15;
        deg = Math.abs(deg - snap) < 2 ? snap : Math.round(deg * 10) / 10;
        placeRotateAbout(act, c[0], c[1], deg);
        placeMode = null; placeTouch(act);
        setPlaceStatus(`Vridet ${deg.toLocaleString("sv-SE")}° kring punkten. Spara som IFC för att se objektet på det nya stället.`);
      } else placeUndoStack.pop();
    } else if (m.kind === "aim" && act) {
      const dx = pt[0] - act.x, dy = pt[1] - act.y;
      if (Math.hypot(dx, dy) > 0.05) { act.rot = Math.round(Math.atan2(dy, dx) * 180 / Math.PI * 10) / 10; placeTouch(act); }
      placeMode = null;
    } else placeMode = null;
    renderPlacePanel(); placeRedraw();
    return true;
  }
  // Tryck i modellen ska inte markera/koppla objekt medan man placerar.
  if (event === "viewer.onSelectionChanged" || event === "extension.onSelectionChanged") return true;
  return false;
}

// ---------------------------------------------------------------------
// IFC
// ---------------------------------------------------------------------
/* Fast IFC-GUID (22 tecken) från placeringens id, så att en ny filversion behåller objektens id. */
function placeGuid(id, salt = "") {
  let hex = String(id).replace(/[^0-9a-f]/gi, "").toLowerCase();
  if (hex.length !== 32 || salt) {
    // FNV-1a i fyra varv -> 128 bitar
    hex = "";
    for (let k = 0; k < 4; k++) {
      let h = 0x811c9dc5 ^ k;
      for (const ch of `${id}|${salt}|${k}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
      hex += h.toString(16).padStart(8, "0");
    }
  }
  let n = BigInt("0x" + hex), out = "";
  for (let i = 0; i < 22; i++) { out = IFC_GUID_CHARS[Number(n & 63n)] + out; n >>= 6n; }
  return out;
}
/* Ett rakt prisma (moturs polygon) som IfcTriangulatedFaceSet, lokalt kring o. */
function placePrismMesh(doc, poly, z0, z1, o) {
  const n = poly.length;
  const pts = [...poly.map(q => [q[0] - o[0], q[1] - o[1], z0 - o[2]]), ...poly.map(q => [q[0] - o[0], q[1] - o[1], z1 - o[2]])];
  const faces = [];
  for (let k = 1; k + 1 < n; k++) faces.push([1, k + 2, k + 1], [n + 1, n + k + 1, n + k + 2]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i + 1, j + 1, j + n + 1], [i + 1, j + n + 1, i + n + 1]); }
  const pl = doc.E(`IFCCARTESIANPOINTLIST3D((${pts.map(ifcPt).join(",")}))`);
  return doc.E(`IFCTRIANGULATEDFACESET(${pl},$,.T.,(${faces.map(f => `(${f.join(",")})`).join(",")}),$)`);
}
function placeTrisMesh(doc, tr, o) {
  const pl = doc.E(`IFCCARTESIANPOINTLIST3D((${tr.pts.map(q => ifcPt([q[0] - o[0], q[1] - o[1], q[2] - o[2]])).join(",")}))`);
  return doc.E(`IFCTRIANGULATEDFACESET(${pl},$,.T.,(${tr.faces.map(f => `(${f.join(",")})`).join(",")}),$)`);
}
/* Ring (yttre och inre cirkel, höjd z0–z1). caps = false: ett rör utan lock och botten (en burk utan lock och botten) – räckviddscylindern i IFC (Victor 2026-12-01: "en cylinder fast en ring utan något i mitten"): en solid cylinder skymmer maskinen i läsare som inte visar genomskinlighet, ett tunt rör gör det inte. */
function placeRingMesh(doc, outer, inner, z0, z1, o, caps = true) {
  const n = outer.length, pts = [];
  [outer, inner].forEach(poly => [z0, z1].forEach(z => poly.forEach(q => pts.push([q[0] - o[0], q[1] - o[1], z - o[2]]))));
  const O0 = i => i + 1, O1 = i => n + i + 1, I0 = i => 2 * n + i + 1, I1 = i => 3 * n + i + 1, faces = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (caps) { faces.push([O1(i), O1(j), I1(j)], [O1(i), I1(j), I1(i)]); faces.push([O0(i), I0(j), O0(j)], [O0(i), I0(i), I0(j)]); }   // ovan- och undersida (bara för ringen, inte för cylindern)
    faces.push([O0(i), O0(j), O1(j)], [O0(i), O1(j), O1(i)]);       // yttre kant
    faces.push([I0(i), I1(j), I0(j)], [I0(i), I1(i), I1(j)]);       // inre kant
  }
  const pl = doc.E(`IFCCARTESIANPOINTLIST3D((${pts.map(ifcPt).join(",")}))`);
  return doc.E(`IFCTRIANGULATEDFACESET(${pl},$,.F.,(${faces.map(f => `(${f.join(",")})`).join(",")}),$)`);
}
/* Objekten som en placering blir i IFC-filen: [{ guid, i, v }]. Ett objekt, eller ett per synlig våning (v = placeRiggVaningar, i = alternativets nummer, 0 = delar som är
   gemensamma för våningarna). GUID:en följer placeringens id och alternativets nummer – ändra inte nyckeln, då tappas kopplingarna till redan exporterade filer. */
function placeIfcObjekt(p) {
  const v = typeof placeRiggVaningar === "function" ? placeRiggVaningar(p) : null;
  if (!v || !v.synliga.some(i => i > 0)) return [{ guid: placeGuid(p.id, ""), i: 0, v: null }];
  return v.synliga.map(i => ({ guid: placeGuid(p.id, i ? `våning|${i}` : ""), i, v }));
}
/* Biblioteksmappen som objektet ligger i (Kategori i egenskapsgruppen Filter). Mapparna är 3D-editorns (l3lib); i 4D-planering läses samma fil före exporten. */
let placeMappar = [];
async function placeMapparLoad() {
  if (typeof l3libLoad === "function") { await l3libLoad(); return; }
  try { const a = await ghReadJSON(settings.githubToken, `projects/${encodeURIComponent(projectId)}/plan_libfolders.json`); placeMappar = Array.isArray(a) ? a : []; }
  catch (e) { console.warn("Kunde inte läsa bibliotekets mappar", e); }
}
function placeKategori(p, lib) {
  const rader = typeof l3lib !== "undefined" ? l3libArr(l3lib) : placeMappar, namn = id => (rader.find(x => x && x.id === id && x.name) || {}).name;
  const grund = lib.model && lib.model.grupp === "Kranar" ? "Kranar" : lib.group || "Övrigt", vald = (rader.find(x => x && x.t === p.type && x.f) || {}).f;
  return (vald && (namn(vald) || (/^g:/.test(vald) && vald.slice(2)))) || namn("g:" + grund) || grund;
}
/* Typen = modellens namn utan löpnummer. Ritade objekt har ingen modell: där gäller objektets eget namn utan löpnummer, delnummer ("1/3") och Revit-id (":10271346"),
   och bultar ("BV001 ⌀25") blir en typ per serie och diameter ("BV ⌀25") – annars skulle varje bult få ett eget lager. */
const PLACE_BULT = /^(\p{L}{1,6})(\d+)(\s+[⌀Øø])/u;
function placeTyp(p, lib) {
  if (!lib.mod) return lib.label;
  return String(p.name || "").replace(/\s+\d+(\/\d+)?$/, "").replace(/:\d+$/, "").replace(PLACE_BULT, "$1$3").trim() || lib.label;
}
function placeItemOf(p) { return p.itemId && typeof items !== "undefined" ? items.find(x => x.id === p.itemId) || null : null; }
const placeLitet = s => s.charAt(0).toLowerCase() + s.slice(1);   // "Våning 1" mitt i en text
function buildPlacementsIfc(projName, only) {
  // Egna IFC-modeller blir egna filer (se placeModelIfcFiles); GLB-modeller följer med här.
  const list = placements.filter(p => {
    if (only && !only.has(p.id)) return false; // Exportera markerade: bara urvalet
    const l = placeLib(p.type) || {};
    if (l.isModel) return !!(l.model && l.model.kind === "mesh" && typeof placeMeshReady === "function" && placeMeshReady(l.model.id));
    return placeParts(p).length;
  });
  if (!list.length) return null;
  const doc = ifcDoc("4D-planering – " + (projName || "etablering"), "Placerade objekt från 4D-planering", "4D-planering"), E = doc.E;
  const elems = [];
  list.forEach(p => {
    const lib = placeLib(p.type) || { label: p.type };
    const parts = placeParts(p).filter(pt => !pt.deco); // markeringar (streck, pilar, markanspråk) hör till 3D-editorn – de blev tusentals kanter i Trimble Connect
    const o = [Math.round(p.x), Math.round(p.y), placeR3((Number(p.z) || 0) + (Number(p.dz) || 0))];
    const it = placeItemOf(p);
    const start = p.start || (it && it.startDate) || "", end = p.end || (it && it.endDate) || "";
    const typ = placeTyp(p, lib), lopnr = /\s(\d+)(?:\/\d+)?$/.exec(String(p.name || "")) || (lib.mod && PLACE_BULT.exec(String(p.name || "")) || []).slice(1), nr = lopnr[1] ? Number(lopnr[1]) : null;
    // Egenskapsgruppen "Filter": lika på alla objekt och med rena tal, så att datatabellen i Trimble Connect kan gruppera, sortera och filtrera (Victor 2026-12-22).
    const filter = (el, zz, objTyp, ob) => {
      const plan = ob && ob.i ? [["Våning", ob.v.namn(ob.i)], ["Våning nr", { int: ob.v.nr(ob.i) }]] : [], niva = zz[1] >= zz[0] ? [["Underkant nivå m", zz[0]], ["Överkant nivå m", zz[1]], ["Höjd m", zz[1] - zz[0]]] : [];
      doc.props(el, [["Kategori", placeKategori(p, lib)], ["Typ", objTyp], ["Objekt", p.name || lib.label], ...(nr !== null ? [["Nr", { int: nr }]] : []), ...plan, ...niva], "Filter");
    };
    const mk = (role, name, salt, ob = null) => {
      const zz = [Infinity, -Infinity], zUt = (z, dz = 0) => { if (z + dz < zz[0]) zz[0] = z + dz; if (z + dz > zz[1]) zz[1] = z + dz; };   // formens lägsta och högsta nivå
      const vaning = ob && ob.i ? ob.v.namn(ob.i) : "", objTyp = role === "reach" ? `${typ} räckvidd` : typ;
      // Animerade maskiner: exakt som i 3D-editorn – maskinens delar i den ställning de har nu, en yta per färg (inte en låda); lagesplan-3dmachpose.js.
      // Ytorna är öppna (inte slutna kroppar): .F. som i det låsta fordonets export – med .T. ritar läsarna baksidorna svarta.
      const mg = lib.mach && role === "body" && typeof l3machIfcGroups === "function" ? l3machIfcGroups(p) : null;
      const meshes = mg && mg.length ? mg.map(G => {
        G.pts.forEach(q => zUt(q[2]));
        const pl = E(`IFCCARTESIANPOINTLIST3D((${G.pts.map(q => ifcPt([q[0] - o[0], q[1] - o[1], q[2] - o[2]])).join(",")}))`), m = E(`IFCTRIANGULATEDFACESET(${pl},$,.F.,(${G.faces.map(f => `(${f.join(",")})`).join(",")}),$)`);
        E(`IFCSTYLEDITEM(${m},(${doc.style(`${G.hex}:${G.tr}`, G.hex, `${lib.label} ${G.hex}`, G.tr)}),$)`); return m; })   // varje färg egen stilnamn: Trimble Connect slår ihop stilar med samma namn (alla delar blev då den första färgen, mörkgrå)
        : lib.isModel ? (role === "body" ? placeModelMeshes(doc, p, o, { zz, med: ob && ob.v ? d => ob.v.av(d) === ob.i : null }) : []) : (lib.crew || lib.smart) && typeof crewMergeGroups === "function" ? (role === "body" ? crewMergeGroups(parts, o).map(G => {
        G.pts.forEach(q => zUt(q[2], o[2]));
        const pl = E(`IFCCARTESIANPOINTLIST3D((${G.pts.map(ifcPt).join(",")}))`), m = E(`IFCTRIANGULATEDFACESET(${pl},$,.T.,(${G.faces.map(f => `(${f.join(",")})`).join(",")}),$)`);
        E(`IFCSTYLEDITEM(${m},(${doc.style(`${G.color}:${G.transp}`, G.color, `${lib.label} ${G.color}`, G.transp)}),$)`); return m; }) : []) : parts.filter(pt => pt.role === role).map(pt => {
        if (pt.tris) pt.tris.pts.forEach(q => zUt(q[2])); else { zUt(pt.z0); zUt(pt.z1); }
        const m = pt.tris ? placeTrisMesh(doc, pt.tris, o) : placePrismMesh(doc, pt.poly, pt.z0, pt.z1, o);
        const col = pt.color || p.color || lib.color || "#888888";
        E(`IFCSTYLEDITEM(${m},(${doc.style(`${col}:${pt.transp}`, col, `${lib.label} ${col}`, pt.transp)}),$)`);
        return m;
      });
      if (!meshes.length) return null;
      const ent = lib.mod && typeof modIfcEntity === "function" ? modIfcEntity(p) : "IFCBUILDINGELEMENTPROXY", pileT = ent === "IFCPILE" ? (/^(BORED|DRIVEN|JETGROUTING|COHESION|FRICTION|SUPPORT)$/.test(String(p.m && p.m.pile)) ? p.m.pile : "NOTDEFINED") : "NOTDEFINED";
      const plan = vaning ? doc.storey(vaning, ob.v.nr(ob.i)) : null;
      const el = E(`${ent}('${ob ? ob.guid : placeGuid(p.id, salt)}',$,${ifcStr(vaning ? `${name} – ${placeLitet(vaning)}` : name)},${ifcStr("Placerad i 4D-planering")},${ifcStr(lib.label)},${plan ? doc.place(o, plan.pl) : doc.place(o)},${doc.shape(meshes.join(","), "Tessellation", vaning ? `${objTyp}, ${placeLitet(vaning)}` : objTyp)},${ifcStr(p.id)},.${pileT}.${ent === "IFCPILE" ? ",$" : ""})`);
      if (plan) { plan.elems.push(el); plan.z = Math.min(plan.z, zz[0]); } else elems.push(el);
      filter(el, zz, objTyp, ob);
      return el;
    };
    const kroppar = placeIfcObjekt(p).map(ob => ({ ob, el: mk("body", p.name || lib.label, "", ob) })).filter(k => k.el);
    const props = [["Typ", lib.kran ? "Kran" : lib.model && lib.model.maskin ? lib.group : lib.isModel ? "Egen modell" : lib.label], ["Namn", p.name || ""]];
    if (lib.kran) {   // inbyggd kran (place-kranar.js): kranens data och överdelens vridning
      const a = lib.kran;
      props.push(["Kran", a.family], ["Arbetsläge", a.state], ["Källa", a.src || a.ifc + ".ifc"], ...(typeof placeRiggInfo === "function" ? placeRiggInfo(p, a.info) : a.info), ["Vridning grader", Number(p.rot) || 0], ["Överdelens vridning grader", placeKranSlew(p)]);
      p = { ...p, H: a.bbox.max[2] - a.bbox.min[2] };
    } else if (lib.isModel) {
      const a = lib.model, b = a.bbox, k = placeScale(p);
      props.push(["Modell", a.name || ""], ["Källa", a.source || ""], ["Upphov", a.author || ""], ["Licens", a.license || ""], ["Länk", a.url || ""], ...(typeof placeRiggInfo === "function" ? placeRiggInfo(p) : []),
        ["Skala", k], ["Vridning grader", Number(p.rot) || 0], ["Bredd m", placeR3((b.max[0] - b.min[0]) * k)], ["Djup m", placeR3((b.max[1] - b.min[1]) * k)]);
      p = { ...p, H: (typeof placeRiggHojd === "function" && placeRiggHojd(p)) || (b.max[2] - b.min[2]) * k };
    } else if (lib.smart) props.push(...smartProps(p), ["Längd m", placeR3(Number(p.L) || 0)], ["Bredd m", placeR3(Number(p.B) || 0)], ["Vridning grader", Number(p.rot) || 0]);
    else if (lib.crew) props.push(["Entreprenör", lib.contractor || ""], ["Antal personer (YA)", Number(p.count) || 1], ["Gäller datum", typeof smDateText === "function" ? smDateText(p) : ""], ["Område", typeof crewArea === "function" ? crewArea(p) : ""], ["Aktivitet på skylten", typeof crewActivity === "function" ? crewActivity(p) : ""], ["Kommentar", p.comment || ""], ["Vridning grader", Number(p.rot) || 0]);
    else if (lib.mod && typeof modProps === "function") props.push(...modProps(p));
    else if (!lib.fence) props.push(["Längd m", placeR3(Number(p.L) || 0)], ["Bredd m", placeR3(Number(p.B) || 0)], ["Vridning grader", Number(p.rot) || 0]);
    else props.push(["Längd m", placeR3(parts.reduce((s, pt) => s + Math.hypot(pt.poly[1][0] - pt.poly[0][0], pt.poly[1][1] - pt.poly[0][1]), 0))]);
    props.push(["Höjd m", placeR3(Number(p.H) || 0)]);
    if (Number(p.R) > 0) props.push(["Räckvidd m", placeR3(Number(p.R))]);
    props.push(["Start", start], ["Slut", end], ["Aktivitet", it ? (it.objectName || it.activity || "") : ""], ["4D-ID", p.itemId || ""], ["Placerad av", p.by || ""], ["Placerings-ID", p.id]);
    // Uppdelad modell: valet ("Alla våningar") byts mot objektets egen våning, så att de två grupperna säger samma sak.
    kroppar.forEach(({ ob, el }) => doc.props(el, ob.i ? props.map(([n, v]) => (n === ob.v.led.namn ? [n, ob.v.namn(ob.i)] : [n, v])) : props));
    const reach = placeNameOpt.reach ? mk("reach", `${p.name || lib.label} – räckvidd`, "reach") : null; // räckviddsringar följer bara med om man bockar i det
    if (reach) doc.props(reach, [["Typ", `${lib.label} räckvidd`], ["Räckvidd m", placeR3(Number(p.R) || 0)], ["Start", start], ["Slut", end], ["Placerings-ID", p.id]]);
    // Räckvidd som cylinder (valt i 3D-editorn): följer alltid med, med vald höjd, färg och opacitet (utan toningseffekten).
    if (p.reachMode === "cyl" && Number(p.R) > 0 && !lib.isModel) {
      const h = Number(p.reachH) > 0 ? Number(p.reachH) : Number(p.H) || Number(lib.H) || 10, col = /^#[0-9a-f]{6}$/i.test(p.reachCol || "") ? p.reachCol : (p.color || lib.color || "#38bdf8"), op = Number.isFinite(Number(p.reachOp)) && p.reachOp !== undefined && p.reachOp !== "" ? Math.max(3, Math.min(100, Number(p.reachOp))) : 22, tr = Math.round((1 - op / 100) * 100) / 100;
      // Räckvidden skrivs som ett tunt rör (cylinder utan lock och botten, vägg 0,15–0,5 m) – inte som solid cylinder: många läsare (bl.a. Trimble Connect) visar genomskinliga volymer solida och de döljer då maskinen.
      const R0 = Number(p.R), w = Math.max(0.15, Math.min(0.5, R0 * 0.01)), m = placeRingMesh(doc, placeCircle(p, R0, 128), placeCircle(p, Math.max(0.1, R0 - w), 128), o[2], o[2] + h, o, false); E(`IFCSTYLEDITEM(${m},(${doc.style(`${col}:${tr}`, col, lib.label, tr)}),$)`);
      const cy = E(`IFCBUILDINGELEMENTPROXY('${placeGuid(p.id, "reachcyl")}',$,${ifcStr(`${p.name || lib.label} – räckviddscylinder`)},${ifcStr("Placerad i 4D-planering")},${ifcStr(lib.label)},${doc.place(o)},${doc.shape(m, "Tessellation", `${typ} räckviddscylinder`)},${ifcStr(p.id)},.NOTDEFINED.)`);
      elems.push(cy); filter(cy, [o[2], o[2] + h], `${typ} räckviddscylinder`); doc.props(cy, [["Typ", `${lib.label} räckviddscylinder`], ["Radie m", placeR3(Number(p.R))], ["Höjd m", placeR3(h)], ["Väggtjocklek m", placeR3(w)], ["Start", start], ["Slut", end], ["Placerings-ID", p.id]]);
    }
  });
  return { text: doc.finish(elems, `Etablering ${projName || ""}.ifc`), n: list.length };
}
/* opts.ids: bara de markerade placeringarna (Exportera markerade som IFC i 3D-vyn) – en ny fil med urvalet; ingen 4D-koppling
   och inget tänds/släcks i TC. Utan opts: alla placeringar som förut. */
/* Namnet på den sparade filen: autonamn eller eget (rutorna under Spara-knappen; sparas här så att de överlever omritning av panelen). */
const placeNameOpt = { custom: false, text: "", stamp: true, local: false, reach: false };
function placeNameHtml() {
  const o = placeNameOpt, ch = v => v ? " checked" : "";
  return `<div class="row place-namerow"><label class="place-chk" title="Av = autonamn (Etablering + projekt + datum och klockslag). På = skriv ett eget namn på filen."><input type="checkbox" id="placeNameOn"${ch(o.custom)}> Eget namn</label><input type="text" id="placeNameTxt" placeholder="Skriv eget namn på filen…" maxlength="80" autocomplete="off" value="${String(o.text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"${o.custom ? "" : " disabled"}><label class="place-chk" title="Lägger datum och klockslag sist i namnet så att filen alltid blir ny"><input type="checkbox" id="placeNameStamp"${ch(o.stamp)}${o.custom ? "" : " disabled"}> + datum &amp; klockslag</label><label class="place-chk" title="Hämtar också en kopia av filen till datorn"><input type="checkbox" id="placeLocal"${ch(o.local)}> Spara även på datorn</label><label class="place-chk" title="Av (rekommenderat): räckviddsringar och körvägsstreck följer inte med i IFC:n – de blir bara linjer som tynger Trimble Connect"><input type="checkbox" id="placeReach"${ch(o.reach)}> Med räckviddsringar</label></div>`;
}
async function placeSaveIfc(opts = {}) {
  const only = Array.isArray(opts.ids) && opts.ids.length ? new Set(opts.ids) : null;
  await placeSaveNow();
  let projName = "";
  try { projName = ((await API.project.getProject()) || {}).name || ""; } catch (e) { /* utan namn */ }
  // Egna modeller: GLB-geometrin hämtas in, IFC-modellerna blir egna (flyttade) filer.
  if (typeof placeModelsPrepare === "function") await placeModelsPrepare();
  await placeMapparLoad();
  const r = buildPlacementsIfc(projName, only);
  const stamp = placeStamp();
  const extra = typeof placeModelIfcFiles === "function" ? await placeModelIfcFiles(stamp, only) : [];
  if (!r && !extra.length) { alert("Det finns inga placerade objekt att spara. Välj ett objekt och tryck i modellen."); return null; }
  // Ny fil varje gång (datum + klockslag) – en tidigare export skrivs aldrig över. Eget namn (rutan i panelen) gäller helhetsexporten.
  const nm = placeNameOpt, custom = !only && nm.custom && String(nm.text || "").replace(/\.ifc$/i, "").trim();
  if (!only && nm.custom && !custom) { setPlaceStatus("Skriv ett eget namn – eller bocka ur Eget namn för autonamn.", true); return null; }
  if (custom && !nm.stamp && !confirm(`Du har valt ett eget namn utan datum och klockslag ("${custom}.ifc").\n\nFinns det redan en fil med exakt det namnet i "${PLACE_TC_FOLDER}" blir den nya filen en NY VERSION av den filen i Trimble Connect.\n\nFortsätta ändå?`)) return null;
  const given = String(opts.fileName || "").replace(/\.ifc(zip)?$/i, "").trim(); // namnet från dialogen i 3D-editorn
  let name = (given ? `${given} ${stamp}.ifc` : custom ? `${custom}${nm.stamp ? " " + stamp : ""}.ifc` : `Etablering${only ? ` urval ${only.size} objekt` : ""} ${projName || "4D-planering"} ${stamp}.ifc`).replace(/[\\/:*?"<>|]/g, "-");
  let files = [...(r ? [new File([new TextEncoder().encode(r.text)], name, { type: "application/x-step" })] : []), ...extra];
  if (opts.fmt === "ifczip") { files = await Promise.all(files.map(f => ifcOutFile(f, { fmt: opts.fmt }))); if (r) name = files[0].name; }   // valt i 3D-editorn
  if (nm.local && !only) files.forEach(f => { try { const url = URL.createObjectURL(f), a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); } catch (e) { /* ingen kopia på datorn */ } });
  const n = (r ? r.n : 0) + extra.length;
  setPlaceStatus(`Sparar ${n} objekt som IFC i Trimble Connect…`);
  let upRes = null;
  try {
    upRes = await tcUploadFiles(files, PLACE_TC_FOLDER);
  } catch (e) {
    // Reserv: en lokal kopia, så att inget arbete går förlorat.
    files.forEach(f => {
      const url = URL.createObjectURL(f);
      const a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
    setPlaceStatus(`Kunde inte spara i Trimble Connect (${e.message}). Filerna laddades ned i stället.`, true);
    return { n, name, tc: null, error: e.message };
  }
  const at = new Date().toISOString();
  placements.forEach(p => { if (placeIsNew(p) && (!only || only.has(p.id))) { p.ifc_at = at; placeDirty.add(p.id); } });
  await placeSaveNow();
  const etabId = r && !only ? placeUploadedId(upRes, name) : null;
  const shown = only ? false : await placeShowUploaded(upRes);
  const coupled = r && etabId ? await placeCouple4D(etabId) : { n: 0 };
  setPlaceStatus(`✓ ${n} objekt sparade i mappen "${PLACE_TC_FOLDER}" (${files.map(f => f.name).join(", ")}).${shown ? " Den nya filen visas i 3D-vyn och den förra är släckt." : " Öppna filen i 3D-vyn för att se dem."}${coupled.n ? ` ${coupled.n} ${coupled.n === 1 ? "objekt kopplat" : "objekt kopplade"} till sina aktiviteter (4D).` : ""}`);
  renderPlacePanel(); placeRedraw();
  return { n, name, files: files.map(f => f.name), coupled: coupled.n, link: (upRes && upRes.link) || null, folder: (upRes && upRes.folder) || PLACE_TC_FOLDER };
}

/* Urvalet av etableringsobjekt som IFC4-text, för att läggas in i en annan IFC-fil (Exportera markerade tillsammans med
   IFC-objekt, se ifcGraft). { text, n }: text = null om inget av dem har någon form (egna IFC-modeller blir egna filer). */
async function placeIfcTextFor(ids) {
  await placeSaveNow();
  let projName = "";
  try { projName = ((await API.project.getProject()) || {}).name || ""; } catch (e) { /* utan namn */ }
  if (typeof placeModelsPrepare === "function") await placeModelsPrepare();
  await placeMapparLoad();
  const only = new Set((ids || []).map(String));
  const r = only.size ? buildPlacementsIfc(projName, only) : null;
  return { text: r ? r.text : null, n: r ? r.n : 0 };
}
/* Trimble Connect-id för en uppladdad fil (från files/fs/commit), eller null. */
function placeUploadedId(upRes, name) {
  const f = upRes && Array.isArray(upRes.files) ? upRes.files.find(x => x.name === name) : null;
  const r = f && f.res;
  return r ? String(r.id || r.fileId || (r.file && r.file.id) || "") || null : null;
}
const placeLastKey = () => `4dplan-place-lastfiles-${projectId}`;
/* Tänder de nya filerna i 3D-vyn och släcker de som förra sparningen tände (så att objekten inte
   syns dubbelt). Best-effort: Trimble Connect kan behöva bearbeta filen först. */
async function placeShowUploaded(upRes) {
  const ids = (upRes && Array.isArray(upRes.files) ? upRes.files : []).map(f => placeUploadedId(upRes, f.name)).filter(Boolean);
  if (!ids.length || typeof API === "undefined" || !API || !API.viewer || !API.viewer.toggleModel) return false;
  let prev = [];
  try { prev = JSON.parse(localStorage.getItem(placeLastKey()) || "[]"); } catch (e) {}
  let ok = false;
  for (const id of ids) { try { await API.viewer.toggleModel(id, true); ok = true; } catch (e) { console.warn("Kunde inte tända", id, e); } }
  if (ok) for (const id of prev.filter(x => !ids.includes(x))) { try { await API.viewer.toggleModel(id, false); } catch (e) { /* redan släckt/borta */ } }
  try { localStorage.setItem(placeLastKey(), JSON.stringify(ids)); } catch (e) {}
  return ok;
}
/* 4D: placeringar som är kopplade till en aktivitet kopplas också som 3D-objekt i planeringen
   (objektets fasta IFC-id i den nya filen), så att de färgas/visas på tidslinjen som andra
   objekt. Finns kopplingen redan (samma IFC-id) flyttas den bara till den nya filen. */
async function placeCouple4D(fileId) {
  if (typeof items === "undefined" || typeof coupleItemToModelObjects !== "function" || typeof isBackendConfigured === "function" && !isBackendConfigured()) return { n: 0 };
  const todo = placements.filter(p => p.itemId && items.some(it => it.id === p.itemId) && placeParts(p).length &&
    !(((placeLib(p.type) || {}).model || {}).kind === "ifc"));
  const move = [];
  let n = 0;
  for (const p of todo) {
    const guids = placeIfcObjekt(p).map(k => k.guid), rowOf = g => items.find(it => String(it.objectId) === g), saknas = guids.filter(g => !rowOf(g));
    guids.map(rowOf).forEach(row => { if (row && row.modelId !== fileId) move.push(row); });
    // Modellen var ett enda objekt i förra filen men är nu delad per våning: den gamla kopplingen tar över en av våningarna, resten kopplas nedan.
    const hel = placeGuid(p.id, ""), gammal = guids.includes(hel) ? null : rowOf(hel);
    if (gammal && saknas.length) { gammal.objectId = saknas.shift(); move.push(gammal); }
    if (saknas.length) await coupleItemToModelObjects(items.find(it => it.id === p.itemId), saknas.map(g => ({ modelId: fileId, objectId: g })));
    n++;
  }
  // Etablering (t.ex. mobilkran) står en viss tid: aktiviteten blir Temporär – syns i 3D bara mellan
  // start och slut – om ingen valt något annat (Victor 2026-10-09). Ett eget val (true/false) rörs inte.
  try {
    const coupled = items.filter(it => todo.some(p => p.itemId === it.id) || todo.some(p => placeIfcObjekt(p).some(k => k.guid === String(it.objectId))));
    const groups = new Set(coupled.map(it => it.groupId).filter(Boolean));
    const mark = items.filter(it => it.temporary === undefined && (coupled.includes(it) || (it.groupId && groups.has(it.groupId))));
    if (mark.length) {
      const ids = new Set(mark.map(it => it.id));
      mark.forEach(it => { it.temporary = true; });
      await ghWriteJSON(settings.githubToken, itemsPath(), arr => arr.map(r => (ids.has(r.id) && typeof r.temporary !== "boolean" ? { ...r, temporary: true } : r)), `Placera i 3D: etableringen temporär (${mark.length} objekt)`);
      if (typeof renderItemList === "function") renderItemList();
    }
  } catch (e) { setPlaceStatus("Kunde inte markera etableringen som temporär: " + e.message, true); }
  if (move.length) {
    const ids = new Map(move.map(r => [r.id, String(r.objectId)]));
    move.forEach(r => { r.modelId = fileId; });
    try {
      await ghWriteJSON(settings.githubToken, itemsPath(), arr => arr.map(r => (ids.has(r.id) ? { ...r, model_id: fileId, object_id: ids.get(r.id) } : r)), `Placera i 3D: ${move.length} kopplingar till den nya IFC-filen`);
    } catch (e) { setPlaceStatus("Kunde inte flytta 4D-kopplingarna till den nya filen: " + e.message, true); }
    if (typeof renderItemList === "function") renderItemList();
  }
  return { n };
}

// ---------------------------------------------------------------------
// Panelen
// ---------------------------------------------------------------------
function setPlaceStatus(text, bad) {
  const el = document.getElementById("placeStatus");
  if (el) { el.textContent = text || ""; el.classList.toggle("place-bad", !!bad); }
}
function placeModeText() {
  if (!placeMode) return "";
  const lib = placeLib(placeMode.type) || {};
  return { place: `Tryck i modellen där ${lib.label ? lib.label.toLowerCase() : "objektet"} ska stå.`,
    fence: "Tryck punkter längs staketet. Tryck Klar när det är färdigt.",
    move: "Tryck i modellen dit objektet ska flyttas.",
    aim: "Tryck en punkt längs väggen/kanten – objektet vrids så att långsidan pekar dit.",
    p2p: (placeMode.pts || []).length ? "Tryck dit punkten ska (t.ex. hörnet på fundamentet eller väggen)." : "Tryck på en punkt på objektet, t.ex. ett hörn (den IFC-fil som är tänd i 3D-vyn går att trycka på).",
    rot3: ["Tryck på vridpunkten.", "Tryck en punkt som visar utgångsriktningen (t.ex. längs objektets kant).", "Tryck den nya riktningen – fäster var 15:e grad när du är nära."][(placeMode.pts || []).length] || "" }[placeMode.kind];
}
function placeListHtml() {
  const esc = typeof escapeHtml === "function" ? escapeHtml : s => String(s);
  return placements.map(p => {
    const l = placeLib(p.type) || { label: p.type };
    const dims = l.isModel ? placeModelDims(p) : l.fence ? `${Math.max(0, (p.pts || []).length - 1)} sträckor, h ${p.H} m` : `${p.L}×${p.B}×${p.H} m${Number(p.R) > 0 ? `, r ${p.R} m` : ""}`;
    return `<div class="place-row ${p.id === placeActiveId ? "on" : ""}" data-place-id="${esc(p.id)}"><i style="background:${p.color || l.color}"></i>
      <span class="pn">${esc(p.name || l.label)}</span><span class="hint">${dims}</span>
      <span class="place-state ${placeIsNew(p) ? "new" : ""}">${placeIsNew(p) ? "ej i IFC" : "i IFC"}</span></div>`;
  }).join("") || `<div class="hint">Inga placerade objekt än. Välj ett objekt ovan och tryck i modellen.</div>`;
}
/* Storleken på en egen modell (omslutande låda × skala). */
function placeModelDims(p) {
  const a = (placeLib(p.type) || {}).model;
  if (!a || !a.bbox) return "modellen saknas";
  const k = placeScale(p), b = a.bbox, f = v => Math.round(v * k * 10) / 10;
  return `${f(b.max[0] - b.min[0])}×${f(b.max[1] - b.min[1])}×${f(b.max[2] - b.min[2])} m${a.kind === "ifc" ? " (IFC)" : ""}`;
}
/* Datum och klockslag för filnamnet, t.ex. "2026-10-08 kl 21.45.07" (lokal tid, inga kolon). */
function placeStamp(d = new Date()) {
  const z = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} kl ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}`;
}
function placeSaveLabel() { const n = placements.filter(placeIsNew).length; return `Spara som IFC i Trimble Connect${n ? ` (${n} nya/ändrade)` : ""}`; }
/* Efter en ändring i ett fält: bara listan och knapparna – inte hela panelen (fokus och klick
   på nästa knapp ska inte tappas). */
function placeRefreshLight() {
  const box = document.getElementById("placePanel");
  if (!box) return;
  const list = box.querySelector(".place-list");
  if (list) { list.innerHTML = placeListHtml(); bindPlaceRows(box); }
  const u = box.querySelector("#placeUndo"); if (u) u.disabled = !placeUndoStack.length;
  const sv = box.querySelector("#placeSaveIfc"); if (sv) { sv.textContent = placeSaveLabel(); sv.disabled = !placements.length; }
}
function bindPlaceRows(box) {
  box.querySelectorAll("[data-place-id]").forEach(r => { r.onclick = () => { placeActiveId = r.dataset.placeId === placeActiveId ? null : r.dataset.placeId; placeMode = null; renderPlacePanel(); placeRedraw(); }; });
}
function renderPlacePanel() {
  const box = document.getElementById("placePanel");
  if (!box) return;
  const groups = {};
  Object.entries(PLACE_LIB).forEach(([k, l]) => { (groups[l.group] = groups[l.group] || []).push([k, l]); });
  const act = placeActive();
  const esc = typeof escapeHtml === "function" ? escapeHtml : s => String(s);
  const assets = typeof placeAssets !== "undefined" ? placeAssets : [];
  if (typeof PLACE_KRANAR !== "undefined" && PLACE_KRANAR.length) groups["Kranar"] = PLACE_KRANAR.map(a => [`model:${a.id}`, { label: a.name, color: "#f59e0b", title: `${a.title} · ${a.info.map(r => r.join(" ")).join(" · ")}` }]);
  if (typeof PLACE_MASKINER !== "undefined") PLACE_MASKINER.forEach(a => { (groups[a.grupp] = groups[a.grupp] || []).push([`model:${a.id}`, { label: a.name, color: "#f59e0b", title: a.title }]); });
  groups["Egna modeller"] = assets.map(a => [`model:${a.id}`, { label: a.name, color: a.kind === "ifc" ? "#0e7490" : "#64748b", title: [a.kind === "ifc" ? "IFC-fil" : "3D-modell", a.author ? `av ${a.author}` : "", a.license || ""].filter(Boolean).join(" · ") }]);
  const lib = Object.entries(groups).map(([g, list]) => `<div class="place-group"><span class="place-gl">${g}</span>${list.map(([k, l]) =>
    `<button type="button" data-place-type="${esc(k)}" class="${placeMode && placeMode.type === k ? "active" : ""}" ${l.title ? `title="${esc(l.title)}"` : ""}><i style="background:${l.color}"></i>${esc(l.label)}</button>`).join("")}${g === "Egna modeller" ? `<button type="button" id="placeOpenBrowser" class="place-add">+ Hämta modell</button>` : ""}</div>`).join("");
  const mode = placeMode ? `<div class="place-mode"><b>${esc(placeModeText())}</b>
      ${placeMode.kind === "fence" ? `<button type="button" id="placeFenceDone" class="primary">Klar</button>` : ""}
      <button type="button" id="placeModeCancel">Avbryt</button></div>` : "";
  let edit = "";
  if (act) {
    const L = placeLib(act.type) || {};
    const A = L.isModel ? L.model : null;
    const mH = A && A.bbox ? Math.round((A.bbox.max[2] - A.bbox.min[2]) * placeScale(act) * 100) / 100 : "";
    const f = (k, label, step = "0.1") => `<label>${label}<input type="number" step="${step}" data-pf="${k}" value="${act[k] ?? ""}" /></label>`;
    const itemOpts = typeof items !== "undefined" ? [...new Map(items.map(it => [it.id, it])).values()].slice(0, 2000) : [];
    edit = `<div class="place-edit">
      <div class="place-edit-head"><input type="text" data-pf="name" value="${esc(act.name || "")}" title="Namn" />
        ${L.isModel ? "" : `<input type="color" data-pf="color" value="${act.color || L.color || "#888888"}" title="Färg" />`}</div>
      ${L.isModel ? `<div class="hint">${esc(A ? `${A.name}${A.author ? ` av ${A.author}` : ""}${A.license ? ` (${A.license})` : ""}` : "Modellen finns inte längre i biblioteket")} · ${placeModelDims(act)}</div>` : ""}
      <div class="place-grid">
        ${L.isModel ? (A && A.kind === "mesh" ? `<label>Höjd m<input type="number" step="0.1" data-pf="mH" value="${mH}" title="Skalar modellen så att den blir så här hög" /></label>` + f("scale", "Skala", "0.01") : "")
          : L.fence ? f("H", "Höjd m") : f("L", "Längd m") + f("B", "Bredd m") + f("H", "Höjd m")}
        ${L.R ? f("R", "Räckvidd m", "1") : ""}
        ${L.fence ? "" : f("rot", "Vrid °", "1")}
        ${f("dz", "Höjd över punkten m")}
        <label title="Underkant i modellens koordinater (SWEREF 99 20 15, modellens höjdsystem)">Z underkant m<input type="number" step="0.01" data-pf="zAbs" value="${placeBaseZ(act)}" /></label>
      </div>
      ${L.fence ? "" : `<div class="row place-rot">
        <button type="button" data-rot="-15">↺ 15°</button><button type="button" data-rot="15">↻ 15°</button>
        <button type="button" data-rot="90">90°</button><button type="button" id="placeNorth" title="Långsidan i nord–sydlig riktning (modellens Y)">Norr</button>
        <button type="button" id="placeAim" title="Tryck en punkt längs en vägg eller kant">Rikta mot kant</button></div>`}
      <div class="place-grid">
        <label class="wide">Koppla till aktivitet (4D)<select data-pf="itemId"><option value="">– ingen –</option>${itemOpts.map(it =>
          `<option value="${esc(it.id)}" ${it.id === act.itemId ? "selected" : ""}>${esc(it.objectName || it.activity || it.id)}${it.startDate ? ` (${it.startDate} – ${it.endDate || ""})` : ""}</option>`).join("")}</select></label>
        <label>Start<input type="date" data-pf="start" value="${act.start || ""}" /></label>
        <label>Slut<input type="date" data-pf="end" value="${act.end || ""}" /></label>
      </div>
      <div class="place-nudge">
        <span class="place-gl">Finjustera</span>
        <select id="placeStepSel" title="Steglängd">${[0.1, 0.5, 1, 5].map(v => `<option value="${v}" ${v === placeStep() ? "selected" : ""}>${String(v).replace(".", ",")} m</option>`).join("")}</select>
        <button type="button" data-nudge="-1,0,0" title="Väster (X−) · ←">X−</button><button type="button" data-nudge="1,0,0" title="Öster (X+) · →">X+</button>
        <button type="button" data-nudge="0,1,0" title="Norr (Y+) · ↑">Y+</button><button type="button" data-nudge="0,-1,0" title="Söder (Y−) · ↓">Y−</button>
        <button type="button" data-nudge="0,0,1" title="Upp · Page Up">Upp</button><button type="button" data-nudge="0,0,-1" title="Ned · Page Down">Ned</button>
        ${L.fence ? "" : `<button type="button" data-nudge-rot="-1" title="Vrid 1° · ,">↺ 1°</button><button type="button" data-nudge-rot="1" title="Vrid 1° · .">↻ 1°</button>`}
      </div>
      <div class="hint place-keys">På datorn: piltangenterna flyttar, Page Up/Down höjer/sänker, , och . vrider (Skift = 10 gånger större steg).</div>
      <div class="place-nudge">
        <span class="place-gl">Kopiera</span>
        <label class="place-inl">Antal<input type="number" id="placeArrN" min="1" max="50" step="1" value="1" /></label>
        <label class="place-inl">Avstånd m<input type="number" id="placeArrD" step="0.1" value="${Math.round((placeExtent(act)[0] + 0.5) * 10) / 10}" /></label>
        <select id="placeArrDir"><option value="along">längs</option><option value="across">tvärs</option></select>
        <button type="button" id="placeCopy">Skapa kopior</button>
      </div>
      <div class="place-nudge">
        <span class="place-gl">Exakt</span>
        <button type="button" id="placeP2P" title="Som Flytta i SketchUp: tryck en punkt på objektet (t.ex. ett hörn på den tända IFC-filen) och sedan dit den ska">Punkt till punkt</button>
        ${L.fence ? "" : `<button type="button" id="placeRot3" title="Som Vrid i SketchUp: vridpunkt, utgångsriktning och ny riktning">Vrid kring punkt</button>`}
      </div>
      <div class="row"><button type="button" id="placeMove">Flytta (tryck ny punkt)</button>
        ${L.fence ? `<button type="button" id="placeFenceMore">Lägg till punkter</button>` : ""}
        <button type="button" id="placeDone">Klar</button>
        <button type="button" id="placeDelete" class="danger-text">Ta bort</button></div>
    </div>`;
  }
  box.innerHTML = `<div class="place-lib">${lib}</div>${mode}${edit}
    <div class="place-list">${placeListHtml()}</div>
    <div class="row"><button type="button" id="placeUndo" ${placeUndoStack.length ? "" : "disabled"}>↶ Ångra</button>
      <button type="button" id="placeSaveIfc" class="primary" ${placements.length ? "" : "disabled"}>${placeSaveLabel()}</button></div>
    ${placeNameHtml()}
    <div class="hint">Sparas i mappen "${PLACE_TC_FOLDER}". Varje sparning blir en ny fil med datum och klockslag – tidigare filer skrivs inte över.</div>`;
  bindPlacePanel(box, act);
}
function bindPlacePanel(box, act) {
  box.querySelectorAll("[data-place-type]").forEach(b => { b.onclick = () => placeStart(b.dataset.placeType); });
  bindPlaceRows(box);
  const on = (id, fn) => { const el = box.querySelector("#" + id); if (el) el.onclick = fn; };
  on("placeModeCancel", () => { placeMode = null; renderPlacePanel(); });
  on("placeFenceDone", () => { placeMode = null; renderPlacePanel(); placeRedraw(); });
  on("placeUndo", placeUndo);
  on("placeOpenBrowser", () => { if (typeof placeBrowserToggle === "function") placeBrowserToggle(true); });
  { const g = id => box.querySelector("#" + id), onCb = g("placeNameOn"), txt = g("placeNameTxt"), st = g("placeNameStamp"), loc = g("placeLocal");
    if (onCb) onCb.onchange = () => { placeNameOpt.custom = onCb.checked; if (txt) txt.disabled = !onCb.checked; if (st) st.disabled = !onCb.checked; if (onCb.checked && txt) txt.focus(); };
    if (txt) { txt.oninput = () => { placeNameOpt.text = txt.value; }; txt.onkeydown = e => e.stopPropagation(); }
    if (st) st.onchange = () => { placeNameOpt.stamp = st.checked; };
    if (loc) loc.onchange = () => { placeNameOpt.local = loc.checked; }; const rc = g("placeReach"); if (rc) rc.onchange = () => { placeNameOpt.reach = rc.checked; };  }
  on("placeSaveIfc", () => { placeSaveIfc().catch(e => setPlaceStatus("Kunde inte spara som IFC: " + e.message, true)); });
  if (!act) return;
  const change = (fn, live) => { if (!live) placeSnapshot(); fn(act); placeTouch(act); placeRedraw(); };
  box.querySelectorAll("[data-pf]").forEach(inp => {
    const k = inp.dataset.pf;
    const apply = a => {
      if (k === "name" || k === "color" || k === "start" || k === "end") a[k] = inp.value;
      else if (k === "itemId") {
        a.itemId = inp.value || null;
        const it = placeItemOf(a);
        if (it) { a.start = it.startDate || a.start || ""; a.end = it.endDate || a.end || ""; }
      } else {
        const v = placeNum(inp.value, a[k]);
        if (k === "mH") { const A = (placeLib(a.type) || {}).model, h = A && A.bbox ? A.bbox.max[2] - A.bbox.min[2] : 0; if (h > 0 && v > 0) a.scale = Math.round(v / h * 10000) / 10000; return; }
        if (k === "scale") { a.scale = Math.max(0.0001, v); return; }
        if (k === "zAbs") { placeSetBaseZ(a, placeNum(inp.value, placeBaseZ(a))); return; }
        a[k] = k === "rot" ? ((v % 360) + 360) % 360 : k === "dz" ? v : Math.max(k === "R" ? 0 : 0.01, v);
      }
    };
    // Mått: förhandsvisningen följer med medan man skriver; ett steg i ångra per ändring.
    if (inp.type === "number") { inp.onfocus = () => placeSnapshot(); inp.oninput = () => change(apply, true); inp.onchange = placeRefreshLight; }
    else inp.onchange = () => { change(apply); if (k === "itemId") renderPlacePanel(); else placeRefreshLight(); };
  });
  box.querySelectorAll("[data-rot]").forEach(b => { b.onclick = () => { change(a => { a.rot = (((Number(a.rot) || 0) + Number(b.dataset.rot)) % 360 + 360) % 360; }); renderPlacePanel(); }; });
  on("placeNorth", () => { change(a => { a.rot = 90; }); renderPlacePanel(); });
  on("placeAim", () => { placeMode = { kind: "aim" }; renderPlacePanel(); });
  on("placeMove", () => { placeMode = { kind: "move" }; renderPlacePanel(); });
  on("placeP2P", () => { placeMode = { kind: "p2p", pts: [] }; renderPlacePanel(); placeRedraw(); });
  on("placeRot3", () => { placeMode = { kind: "rot3", pts: [] }; renderPlacePanel(); placeRedraw(); });
  on("placeFenceMore", () => { placeMode = { kind: "fence", type: act.type, id: act.id }; renderPlacePanel(); });
  const stepSel = box.querySelector("#placeStepSel");
  if (stepSel) stepSel.onchange = () => { try { localStorage.setItem("4dplan-place-step", stepSel.value); } catch (e) {} };
  box.querySelectorAll("[data-nudge]").forEach(b => { b.onclick = () => { const [x, y, z] = b.dataset.nudge.split(",").map(Number), st = placeStep(); placeNudge(x * st, y * st, z * st, 0); }; });
  box.querySelectorAll("[data-nudge-rot]").forEach(b => { b.onclick = () => placeNudge(0, 0, 0, Number(b.dataset.nudgeRot)); });
  const arrD = box.querySelector("#placeArrD"), arrDir = box.querySelector("#placeArrDir");
  if (arrDir) arrDir.onchange = () => { const e = placeExtent(act); arrD.value = Math.round(((arrDir.value === "along" ? e[0] : e[1]) + 0.5) * 10) / 10; };
  on("placeCopy", () => {
    const n = Math.max(1, Math.min(50, Math.round(placeNum(box.querySelector("#placeArrN").value, 1))));
    const d = placeNum(arrD.value, placeExtent(act)[0] + 0.5);
    placeSnapshot();
    const cs = placeCopies(act, n, d, arrDir.value === "along");
    placements.push(...cs); cs.forEach(placeTouch);
    setPlaceStatus(`${n} ${n === 1 ? "kopia" : "kopior"} av "${act.name}" skapade.`);
    renderPlacePanel(); placeRedraw();
  });
  on("placeDone", () => { placeActiveId = null; placeMode = null; renderPlacePanel(); placeRedraw(); });
  on("placeDelete", () => {
    const ifcFile = ((placeLib(act.type) || {}).model || {}).kind === "ifc" && act.ifc_at;
    if (!confirm(`Ta bort "${act.name}"?${ifcFile ? `\n\nDen sparade IFC-filen i "${PLACE_TC_FOLDER}" ligger kvar i Trimble Connect – ta bort den där om den inte ska synas.` : ""}`)) return;
    placeSnapshot();
    placements = placements.filter(p => p.id !== act.id);
    placeDeleted.add(act.id); placeDirty.delete(act.id); placeActiveId = null; placeMode = null;
    placeScheduleSave(); renderPlacePanel(); placeRedraw();
  });
}
document.addEventListener("DOMContentLoaded", () => renderPlacePanel());
/* Piltangenter m.m. för det aktiva objektet (bara i Design-vyn och inte när man skriver i ett fält). */
document.addEventListener("keydown", e => {
  if (!placeActive() || placeMode || !document.body.classList.contains("tab-design")) return;
  const t = e.target, tag = t && t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable) || e.ctrlKey || e.metaKey || e.altKey) return;
  const st = placeStep() * (e.shiftKey ? 10 : 1), r = e.shiftKey ? 10 : 1;
  const m = { ArrowLeft: [-st, 0, 0, 0], ArrowRight: [st, 0, 0, 0], ArrowUp: [0, st, 0, 0], ArrowDown: [0, -st, 0, 0],
    PageUp: [0, 0, st, 0], PageDown: [0, 0, -st, 0], ",": [0, 0, 0, -r], ".": [0, 0, 0, r], ";": [0, 0, 0, -r], ":": [0, 0, 0, r] }[e.key];
  if (!m) return;
  e.preventDefault();
  placeNudge(...m);
});
