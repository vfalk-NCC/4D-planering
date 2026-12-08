/* 3D-editorn – hämta sparade vyer från Trimble Connect (Victor 2026-12-08: "få in mina vyer från TC till 3d-editorn").
   4D-planering i TC läser vyerna (app.js: tcViewsList / tcViewRead) – TC visar en vy i taget, så varje vald vy aktiveras kort i visaren
   och det den visar läses av: kamera (position och blickpunkt) och dolda objekt (IFC-id). Den vy som var aktiv i TC återställs efteråt.
   Vyerna läggs som vanliga sparade vyer i 3D-editorn (Vyer › Sparade vyer): kameran och det som var dolt. Snitt i TC-vyn läggs inte över. Färgerna läggs på modellen när vyn öppnas och tas bort när du går till en annan vy. Samma namn skriver över en tidigare importerad vy. */

/* TC-vyns kamera och dolda objekt → sparad vy i editorn. TC:s koordinater är samma som editorns (modellerna ligger där TC placerar dem). */
function l3TcViewToSaved(r) {
  const cam = r && r.camera || {}, P = cam.position, T = cam.lookAt || cam.target;
  const ok = q => q && [q.x, q.y, q.z].every(Number.isFinite);
  if (!ok(P) || !ok(T)) return null;
  const v = { name: String(r.name || "TC-vy").slice(0, 40), p: [P.x, P.y, P.z], t: [T.x, T.y, T.z], ortho: false, zoom: 1, asp: 0, parts: [], at: new Date().toISOString(), from: "tc" };
  if ((r.dolda || []).length) { v.parts = ["dolt"]; v.hid = { place: [], objs: [], guids: r.dolda.slice(0, 20000), iso: false, bldg: true, obj: true }; }
  if ((r.farger || []).length) { let left = 20000; v.tcColors = r.farger.map(f => { const g = (f.guids || []).slice(0, Math.max(0, left)); left -= g.length; return { color: f.color, guids: g }; }).filter(f => f.guids.length); if (v.tcColors.length) v.parts = [...v.parts, "farg"]; else delete v.tcColors; }
  return v;
}
/* Läser de valda vyerna ur TC och sparar dem. ids = [{ id, name }]. Löser med antalet sparade. */
async function l3TcViewsGet(ids, onProg) {
  const out = [], bad = [];
  for (let i = 0; i < ids.length; i++) {
    if (onProg) onProg(i, ids.length, ids[i].name);
    try {
      const r = await askOpener("tcViewRead", { id: ids[i].id, name: ids[i].name }, 180000), v = l3TcViewToSaved({ ...r, name: r.name || ids[i].name });
      if (v) out.push(v); else bad.push(`${ids[i].name}: kameran saknas`);
    } catch (e) { bad.push(`${ids[i].name}: ${e.message}`); }
  }
  if (out.length) {
    const list = l3SavedViews().slice();
    out.forEach(v => { const k = list.findIndex(x => x.name.toLowerCase() === v.name.toLowerCase()); if (k >= 0) list[k] = v; else list.push(v); });
    l3StoreViews(list.slice(-60), out.length === 1 ? { upsert: out[0] } : undefined);
    l3RenderSavedViews();
  }
  return { saved: out.length, bad };
}
/* Färger från en TC-vy: tillfälliga (u.vtint) – de rör inte de sparade utseendena (ifc_looks) eller statusfärgerna, och tas bort när man går till en annan vy. */
function l3TcColorsClear() { let any = false; (typeof l3b !== "undefined" ? l3b.models : []).forEach(m => m.meshes.forEach(x => { const u = x.userData.l3b; if (u && ((u.vtint && u.vtint.size) || (u.vAlpha && u.vAlpha.size))) { u.vtint = null; u.vAlpha = null; any = true; } })); return any; }
function l3TcColorsApply(v) {
  const had = l3TcColorsClear(); let n = 0;
  // En TC-vy visar objekt utan egen färg med sina IFC-färger (som i TC) – inte statusfärgerna från planeringen. Gäller bara medan vyn är aktiv.
  const tcv = !!(v && v.from === "tc"), flip = tcv !== !!(typeof l3b !== "undefined" && l3b.tcView); if (typeof l3b !== "undefined") l3b.tcView = tcv;
  if (v && Array.isArray(v.tcColors) && v.tcColors.length && typeof l3b !== "undefined") {
    const byGuid = new Map();
    v.tcColors.forEach(f => { const h = String(f.color || "").replace("#", ""); if (h.length < 6) return; const rgb = [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16) / 255); if (rgb.some(x => !Number.isFinite(x))) return; const al = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1; (f.guids || []).forEach(g => byGuid.set(String(g), { rgb, al: Number.isFinite(al) ? al : 1 })); });
    l3b.models.forEach(m => m.meshes.forEach(x => { const u = x.userData.l3b; if (!u) return; u.ranges.forEach((r, ri) => { const c = r.guid && byGuid.get(String(r.guid)); if (c) { (u.vtint || (u.vtint = new Map())).set(ri, c.rgb); if (c.al < 0.98) (u.vAlpha || (u.vAlpha = new Map())).set(ri, Math.max(0.05, c.al)); n++; } }); }));
  }
  if (had || n || flip) { if (typeof l3bRecolor === "function") l3bRecolor(); if (typeof l3Render === "function") l3Render(); }
  return n;
}
window.addEventListener("load", () => {
  if (typeof l3GoView !== "function" || l3GoView.__tc) return;
  const o = l3GoView; l3GoView = function (i) { const v = i && typeof i === "object" ? i : l3SavedViews()[i], r = o.apply(this, arguments); try { const n = l3TcColorsApply(v); if (n && typeof l3Status === "function") l3Status(`Vy: ${v.name} – ${n.toLocaleString("sv-SE")} objekt färgade som i Trimble Connect.`); } catch (e) { console.warn("TC-färger", e); } return r; };
  l3GoView.__tc = true;
});

/* ---- Listan i Vyer-menyn: TC-vyerna kommer automatiskt när 3D-editorn öppnas; tryck på en för att hämta in den och gå dit (som med Organizer-grupperna). ---- */
const l3tcv = { list: null, loading: false, err: "", busy: false };
const l3tcvAvail = () => typeof bridgeWin === "function" && !!bridgeWin();
async function l3TcViewsFetch(force) {
  if (l3tcv.loading || (l3tcv.list && !force)) return;
  if (!l3tcvAvail()) { l3tcv.err = "Trimble Connect är inte ansluten (öppna lägesplanen via 4D-planering i Trimble Connect för att läsa/uppdatera TC-vyerna)."; l3TcViewsRender(); return; }
  l3tcv.loading = true; l3tcv.err = ""; l3TcViewsRender();
  try { const r = await askOpener("tcViewsList", {}, 20000); l3tcv.list = ((r && r.views) || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), "sv", { numeric: true })); }
  catch (e) { l3tcv.err = /Inget svar/.test(e.message) ? "4D-planering i Trimble Connect svarade inte på vyförfrågan – panelen där kan vara en äldre version. Ladda om Trimble Connect (Ctrl+Skift+R), öppna 3D-vyn igen och tryck ↻." : "Kunde inte hämta vyerna från Trimble Connect: " + e.message; l3tcv.list = null; }
  l3tcv.loading = false; l3TcViewsRender();
}
function l3TcViewsRender() {
  const host = document.getElementById("v3TcViews"); if (!host) return;
  const nm = x => String(x || "").slice(0, 40).toLowerCase();
  const saved = new Map(l3SavedViews().filter(v => v.from === "tc").map(v => [nm(v.name), v]));
  if (!l3tcv.list && !l3tcv.loading && !l3tcv.err && !l3tcv.tried) { l3tcv.tried = true; setTimeout(() => l3TcViewsFetch(false), 0); }
  // Raderna: TC-vyerna (när TC svarar) plus de som redan är hämtade – hämtade vyer ligger kvar som sparade och öppnas utan TC (Victor 2026-12-08).
  const rows = []; const seen = new Set();
  (l3tcv.list || []).forEach(v => { rows.push({ name: v.name || v.id, tc: v, have: saved.get(nm(v.name)) || null }); seen.add(nm(v.name)); });
  saved.forEach((v, k) => { if (!seen.has(k)) rows.push({ name: v.name, tc: null, have: v }); });
  rows.sort((a, b) => String(a.name).localeCompare(String(b.name), "sv", { numeric: true }));
  const live = !!l3tcv.list;
  const head = l3tcv.loading ? `<div class="v3-pop-hint">Hämtar vyerna från Trimble Connect…</div>` : l3tcv.err ? `<div class="v3-pop-hint">${escHtml(l3tcv.err)}${rows.length ? " Hämtade vyer finns kvar nedan." : ""}</div>` : !l3tcv.list && !rows.length ? `<div class="v3-pop-hint">Läser TC-vyerna…</div>` : "";
  host.innerHTML = head + (rows.length ? rows.map((r, i) => `<div class="v3-sv"><button type="button" data-tcvgo="${i}" title="${r.have ? "Öppna den hämtade vyn (kamera, dolda objekt och färger) – ingen kontakt med Trimble Connect behövs" : "Hämta in vyn från Trimble Connect (kamera, dolda objekt och färger), spara den och gå dit"}">${escHtml(r.name)}${r.have ? ` <em>✓ sparad${r.have.upd || r.have.at ? " " + String(r.have.upd || r.have.at).slice(0, 10) : ""}</em>` : ""}</button>${r.have && r.tc ? `<button type="button" class="v3-sv-x" data-tcvup="${i}" title="Uppdatera vyn från Trimble Connect (läser om kamera, dolda objekt och färger)">↻</button>` : ""}</div>`).join("")
    : l3tcv.list ? `<div class="v3-pop-hint">Inga sparade vyer i Trimble Connect-projektet.</div>` : "");
  l3tcv.rows = rows;
  host.querySelectorAll("[data-tcvgo]").forEach(b => { b.onclick = () => { const r = rows[+b.dataset.tcvgo]; if (r.have) { l3HideMenus(); l3GoView(r.have); } else l3TcViewOne(r.tc, true); }; });
  host.querySelectorAll("[data-tcvup]").forEach(b => { b.onclick = e => { e.stopPropagation(); const r = rows[+b.dataset.tcvup]; l3TcViewOne(r.tc, false); }; });
  const sm = document.querySelector("#v3TcvD > summary"); if (sm && sm.firstChild) sm.firstChild.nodeValue = "Vyer från Trimble Connect" + (rows.length ? ` (${rows.length})` : "");
  const stop = e => { e.preventDefault(); e.stopPropagation(); };   // knapparna ligger i rubriken – de ska inte fälla ihop/ut avsnittet
  const r = document.getElementById("v3TcvRef"); if (r) { r.title = "Läs om listan från Trimble Connect"; r.onclick = e => { stop(e); l3tcv.tried = true; l3TcViewsFetch(true); }; }
  const a = document.getElementById("v3TcvAll"); if (a) { a.textContent = "Uppdatera alla"; a.title = "Läs om alla TC-vyer från Trimble Connect och spara dem (skriver över tidigare hämtade)"; a.onclick = e => { stop(e); l3TcViewAll(); }; }
}
/* go = gå till vyn när den är hämtad (nytt tryck); annars bara uppdatera den sparade. */
async function l3TcViewOne(v, go) {
  if (!v || l3tcv.busy) return; l3tcv.busy = true; l3HideMenus();
  try {
    l3Status(`${go ? "Hämtar" : "Uppdaterar"} vyn ${v.name} från Trimble Connect…`);
    const r = await l3TcViewsGet([v]);
    if (r.saved) {
      const saved = l3SavedViews().find(x => x.from === "tc" && x.name.toLowerCase() === String(v.name).slice(0, 40).toLowerCase());
      if (go && saved) l3GoView(saved); else l3Status(`Vyn ${v.name} är uppdaterad från Trimble Connect.`);
    } else l3Status("Kunde inte hämta vyn: " + (r.bad[0] || "okänt fel"), true);
  } finally { l3tcv.busy = false; l3TcViewsRender(); }
}
async function l3TcViewAll() {
  if (!l3tcv.list || !l3tcv.list.length || l3tcv.busy) { if (!l3tcv.list) l3Status("Trimble Connect svarar inte just nu – kan inte uppdatera vyerna. Hämtade vyer ligger kvar.", true); return; } l3tcv.busy = true;
  try {
    const r = await l3TcViewsGet(l3tcv.list, (i, n, nm) => l3Status(`Hämtar vy ${i + 1} av ${n}: ${nm}…`));
    const msg = `${r.saved} vyer hämtade från Trimble Connect – de finns under Sparade vyer.${r.bad.length ? " Men: " + r.bad.join("; ") : ""}`;
    l3Status(msg, !r.saved || !!r.bad.length); if (r.saved && typeof l3Toast === "function") l3Toast(msg);
  } finally { l3tcv.busy = false; l3TcViewsRender(); }
}
