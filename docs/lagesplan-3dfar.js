/* Ny fil långt bort från modellerna (Victor 2026-12-21: "När jag får in en dxf/dwg eller ifc som ligger långt bort från mina
   modeller, kan jag inte få upp meddelande om hur långt ifrån den ligger ungefär och att jag kan ställa in hur mycket den nya ska
   flyttas och också att du ger förslag på hur mycket den ska flyttas för att hamna rätt?").

   När en DXF/DWG (addDxfFiles) eller en IFC (l3bLoad) har lästs in jämförs dess omslutande låda med det som redan finns:
   de andra IFC-modellerna, de andra ritningarna och arbetsytans kalibrering. Ligger den längre bort än L3FAR_MIN meter visas en ruta med
   – ungefär hur långt bort och åt vilket håll den ligger,
   – ett förslag på flytt (dX, dY, dZ) som går att ändra innan man trycker Flytta,
   – och varför förslaget ser ut som det gör.
   Förslaget: skillnaden mellan mitten på den nya filen och mitten på det befintliga, avrundad till så "runda" tal som möjligt
   (100 km, 10 km, 1 km, 100 m, 10 m, 1 m) så länge filen då hamnar på modellerna. Ett runt tal betyder nästan alltid att filen ritats med
   avskurna koordinater (t.ex. utan 6 500 000 / 150 000) och att den då hamnar exakt rätt. Annars läggs den mitt på modellerna.
   Höjd: för IFC föreslås dZ om underkanten ligger mer än 20 m från de andra modellernas (t.ex. lokal höjd 0 mot RH 2000).
   "Låt den ligga" kommer ihåg valet (farOk på ritningen/modellen), så att frågan inte kommer igen.
   Prefix l3far. */

const L3FAR_MIN = 300;   // meter mellan lådorna innan vi frågar

/* ---- Lådor (absoluta koordinater, meter) ------------------------------------------------------------ */
function l3farBox() { return { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }; }
function l3farAdd(b, x, y, z) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); if (Number.isFinite(z)) { b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); } }
const l3farEmpty = b => !b || !Number.isFinite(b.x0);
const l3farHasZ = b => b && Number.isFinite(b.z0);
function l3farCadBox(r) {
  const b = typeof l3ssCadBox === "function" ? l3ssCadBox(r) : null; if (!b) return null;
  const o = l3farBox(); l3farAdd(o, b.x0, b.y0); l3farAdd(o, b.x1, b.y1); return o;
}
function l3farModelBox(m) {
  if (!m || !m.meshes || !m.meshes.length || typeof THREE === "undefined" || typeof l3 === "undefined" || !l3) return null;
  const B = new THREE.Box3(); m.meshes.forEach(x => { x.updateMatrixWorld(true); if (x.geometry) { if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); B.union(x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld)); } });
  if (B.isEmpty()) return null;
  const o = l3farBox(); l3farAdd(o, B.min.x + l3.O[0], B.min.y + l3.O[1], B.min.z + l3.O[2]); l3farAdd(o, B.max.x + l3.O[0], B.max.y + l3.O[1], B.max.z + l3.O[2]); return o;
}
/* Det som redan finns (utom det nya): IFC-modellerna, de tända ritningarna och arbetsytans kalibrering. zFrom = bara IFC (ritningarna är platta). */
function l3farRef(skip) {
  const b = l3farBox(), what = [];
  if (typeof l3b !== "undefined" && l3b.models) l3b.models.forEach(m => { if (skip.has(m.id) || m.visible === false) return; const x = l3farModelBox(m); if (x) { l3farAdd(b, x.x0, x.y0, x.z0); l3farAdd(b, x.x1, x.y1, x.z1); what.push("m"); } });
  if (typeof cads === "function") cads().forEach(r => { if (r.virtual || skip.has(r.id) || (typeof ls === "function" && !ls("cad:" + r.id).visible)) return; const x = l3farCadBox(r); if (x) { l3farAdd(b, x.x0, x.y0); l3farAdd(b, x.x1, x.y1); what.push("c"); } });
  if (typeof plan !== "undefined" && plan && plan.calib && plan.calib.model) { plan.calib.model.forEach(p => l3farAdd(b, p[0], p[1])); what.push("p"); }
  return l3farEmpty(b) ? null : { box: b, models: what.includes("m"), cads: what.includes("c"), plan: what.includes("p") };
}
function l3farGap(a, b) { const dx = Math.max(0, a.x0 - b.x1, b.x0 - a.x1), dy = Math.max(0, a.y0 - b.y1, b.y0 - a.y1); return Math.hypot(dx, dy); }
const l3farMid = b => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

/* ---- Förslaget ----------------------------------------------------------------------------------------- */
function l3farSuggest(item, ref) {
  const [ix, iy] = l3farMid(item), [rx, ry] = l3farMid(ref), dx = rx - ix, dy = ry - iy;
  const pad = Math.max(20, Math.hypot(ref.x1 - ref.x0, ref.y1 - ref.y0) * 0.1), R = { x0: ref.x0 - pad, x1: ref.x1 + pad, y0: ref.y0 - pad, y1: ref.y1 + pad };
  const hits = (sx, sy) => l3farGap({ x0: item.x0 + sx, x1: item.x1 + sx, y0: item.y0 + sy, y1: item.y1 + sy }, R) === 0;
  let s = null;
  for (const u of [100000, 10000, 1000, 100, 10, 1]) { const sx = Math.round(dx / u) * u, sy = Math.round(dy / u) * u; if ((sx || sy) && hits(sx, sy)) { s = { dx: sx, dy: sy, u }; break; } }
  if (!s) s = { dx: Math.round(dx * 100) / 100, dy: Math.round(dy * 100) / 100, u: 0 };
  let dz = 0;
  if (l3farHasZ(item) && l3farHasZ(ref)) { const d = ref.z0 - item.z0; if (Math.abs(d) > 20) dz = Math.abs(d) > 200 ? Math.round(d / 10) * 10 : Math.round(d); }
  s.dz = dz;
  s.why = s.u >= 10 ? `Flytten är ett runt tal (${l3farLen(Math.max(Math.abs(s.dx), Math.abs(s.dy)))}) – filen är troligen ritad med avskurna koordinater och hamnar då exakt rätt.`
    : "Ingen rund förskjutning passade – förslaget lägger filen mitt på modellerna. Justera sedan med flyttpilarna.";
  if (dz) s.why += ` Höjden: underkanten ligger ${l3farLen(Math.abs(dz))} ${dz > 0 ? "under" : "över"} de andra modellerna (t.ex. lokal höjd mot RH 2000).`;
  return s;
}
function l3farLen(m) { m = Math.abs(m); return m >= 1000 ? `${(m / 1000).toLocaleString("sv-SE", { maximumFractionDigits: m >= 10000 ? 0 : 1 })} km` : `${Math.round(m).toLocaleString("sv-SE")} m`; }
function l3farDir(item, ref) {
  const [ix, iy] = l3farMid(item), [rx, ry] = l3farMid(ref), a = Math.atan2(iy - ry, ix - rx) * 180 / Math.PI;
  const names = ["öster", "nordost", "norr", "nordväst", "väster", "sydväst", "söder", "sydost"];
  return names[((Math.round(a / 45) % 8) + 8) % 8];
}
const l3farNum = v => String(Math.round(v * 1000) / 1000).replace(".", ",");
const l3farParse = s => { const v = Number(String(s == null ? "" : s).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : null; };

/* ---- Rutan --------------------------------------------------------------------------------------------- */
/* Returnerar { dx, dy, dz } att flytta, eller null (låt ligga / stäng). */
function l3farAsk(name, kind, item, ref) {
  const gap = l3farGap(item, ref.box), s = l3farSuggest(item, ref.box), [ix, iy] = l3farMid(item), [rx, ry] = l3farMid(ref.box);
  const center = { dx: Math.round((rx - ix) * 100) / 100, dy: Math.round((ry - iy) * 100) / 100 };
  const refTxt = ref.models ? "dina modeller" : ref.cads ? "de andra ritningarna" : "arbetsytan";
  const esc = typeof uiEsc === "function" ? uiEsc : (t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  return new Promise(res => {
    const wrap = document.createElement("div"); wrap.className = "ui-dlg-wrap"; wrap.id = "l3FarDlg";
    const f = (k, l, v) => `<label style="display:flex;flex-direction:column;font-size:12px;gap:3px">${l}<input type="text" inputmode="decimal" data-fk="${k}" value="${l3farNum(v)}" class="ui-dlg-in" style="margin:0"></label>`;
    wrap.innerHTML = `<div class="ui-dlg" role="dialog" aria-modal="true" style="max-width:460px">
      <div class="ui-dlg-main"><div class="ui-dlg-title">${esc(name)} ligger långt bort</div>
      <div class="ui-dlg-body"><b>${kind}</b> ligger ungefär <b data-fgap>${l3farLen(gap)}</b> ${l3farDir(item, ref.box)} om ${refTxt} (mitt till mitt ${l3farLen(Math.hypot(ix - rx, iy - ry))}).<br><br>
        <b>Förslag:</b> flytta ${l3farLen(Math.hypot(s.dx, s.dy))}${s.dz ? ` och ${l3farLen(s.dz)} i höjd` : ""}.<br><span style="opacity:.8;font-size:12px">${esc(s.why)}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0">${f("dx", "Flytta X (m)", s.dx)}${f("dy", "Flytta Y (m)", s.dy)}${f("dz", "Flytta Z (m)", s.dz)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;font-size:12px"><button type="button" data-fa="sugg">Förslaget</button><button type="button" data-fa="center" title="Filens mitt läggs på mitten av ${refTxt}">Mitt på ${refTxt}</button><button type="button" data-fa="zero">Nollställ</button></div>
      <div class="ui-dlg-btns"><button type="button" class="ui-dlg-cancel" data-fa="keep" title="Filen ligger kvar där den är. Frågan kommer inte igen för den här filen.">Låt den ligga</button><button type="button" class="ui-dlg-ok" data-fa="ok">Flytta</button></div></div></div>`;
    document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("in"));
    const set = (dx, dy, dz) => { const put = (k, v) => { if (v != null) wrap.querySelector(`[data-fk="${k}"]`).value = l3farNum(v); }; put("dx", dx); put("dy", dy); put("dz", dz); };
    const done = v => { wrap.classList.add("out"); setTimeout(() => wrap.remove(), 120); res(v); };
    const read = () => { const o = {}; for (const k of ["dx", "dy", "dz"]) { const v = l3farParse(wrap.querySelector(`[data-fk="${k}"]`).value); if (v == null) return null; o[k] = v; } return o; };
    wrap.querySelectorAll("[data-fa]").forEach(b => { b.onclick = () => {
      const a = b.dataset.fa;
      if (a === "sugg") set(s.dx, s.dy, s.dz); else if (a === "center") set(center.dx, center.dy, null); else if (a === "zero") set(0, 0, 0);
      else if (a === "keep") done(null);
      else if (a === "ok") { const v = read(); if (!v) { wrap.querySelector(".ui-dlg-body").insertAdjacentHTML("beforeend", "<br><b style='color:#b91c1c'>Skriv tal i fälten (t.ex. 1,5).</b>"); return; } done(v.dx || v.dy || v.dz ? v : null); }
    }; });
    wrap.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") done(null); else if (e.key === "Enter") { const v = read(); if (v) done(v.dx || v.dy || v.dz ? v : null); } });
    const first = wrap.querySelector("[data-fk]"); if (first) first.focus();
  });
}

/* ---- DXF/DWG ------------------------------------------------------------------------------------------- */
async function l3farCheckCad(rec) {
  if (!rec || rec.virtual || rec.farOk) return;
  const item = l3farCadBox(rec); if (!item) return;
  const ref = l3farRef(new Set([rec.id])); if (!ref) return;
  if (l3farGap(item, ref.box) < L3FAR_MIN) return;
  const v = await l3farAsk(rec.name, "Ritningen", item, ref);
  const r = cads().find(x => x.id === rec.id) || rec;
  if (!v) { r.farOk = true; if (typeof saveSiteItem === "function") saveSiteItem(r, false, { record: false }).catch(() => {}); return; }
  const sh = typeof cadShiftOf === "function" ? cadShiftOf(r) : [0, 0], z3 = (Number(r.z3) || 0) + v.dz;
  if (typeof l3ssCadMove === "function" && typeof l3 !== "undefined" && l3) { l3ssCadMove(r, [sh[0] + v.dx, sh[1] + v.dy], z3); }
  else {   // bara 2D: samma fält som 3D-panelen (rec.shift, rec.z3)
    const s2 = [Math.round((sh[0] + v.dx) * 1000) / 1000, Math.round((sh[1] + v.dy) * 1000) / 1000];
    if (s2[0] || s2[1]) r.shift = s2; else delete r.shift; if (z3) r.z3 = Math.round(z3 * 1000) / 1000; else delete r.z3;
    if (typeof cadApplyShift === "function") cadApplyShift(r, cadGeom.get(r.id));
    if (typeof buildCadSnap === "function") try { buildCadSnap(); } catch (e) { /* */ }
    if (typeof scheduleCadRender === "function") scheduleCadRender(); else if (typeof renderCad === "function") renderCad();
    if (typeof saveSiteItem === "function") saveSiteItem(r, false, { record: false }).catch(e => typeof setSaveStatus === "function" && setSaveStatus("⚠ Kunde inte spara ritningens läge: " + e.message));
  }
  const msg = `${r.name}: flyttad ${l3farNum(v.dx)} / ${l3farNum(v.dy)} m${v.dz ? `, ${l3farNum(v.dz)} m i höjd` : ""}.`;
  if (typeof l3Toast === "function" && typeof l3 !== "undefined" && l3) l3Toast(msg + " Ctrl+Z ångrar."); else if (typeof setSaveStatus === "function") setSaveStatus("📐 " + msg);
}

/* ---- IFC ------------------------------------------------------------------------------------------------ */
async function l3farCheckModels(ids) {
  for (const id of ids) {
    const m = l3b.models.find(x => x.id === id), w = m && m.src; if (!m || !w || w.farOk) continue;
    const item = l3farModelBox(m); if (!item) continue;
    const ref = l3farRef(new Set(ids)); if (!ref) continue;
    if (l3farGap(item, ref.box) < L3FAR_MIN) continue;
    const v = await l3farAsk(m.name || w.name || "Modellen", "Modellen", item, ref);
    if (!v) { w.farOk = true; if (typeof l3bRemember === "function") l3bRemember(w, true); continue; }
    const a = { x: 0, y: 0, z: 0, rot: 0, ...(w.adj || {}) };
    w.adj = { ...a, x: Math.round((a.x + v.dx) * 1000) / 1000, y: Math.round((a.y + v.dy) * 1000) / 1000, z: Math.round((a.z + v.dz) * 1000) / 1000 };
    if (typeof l3bRemember === "function") l3bRemember(w, true);
    while (l3b.busy) await new Promise(r => setTimeout(r, 200));
    await l3bLoad([w], { replace: true, farDone: true });
    if (typeof l3Toast === "function") l3Toast(`${m.name || w.name}: flyttad ${l3farNum(v.dx)} / ${l3farNum(v.dy)} m${v.dz ? `, ${l3farNum(v.dz)} m i höjd` : ""}. Ändra under Lager → ↔ Placera.`);
  }
}

/* ---- Krokar: efter inläsning ---------------------------------------------------------------------------- */
(function () {
  const wrap = (name, fn) => { const f0 = window[name]; if (typeof f0 !== "function" || f0._far) return false; const f1 = function () { return fn(f0, this, arguments); }; f1._far = true; window[name] = f1; return true; };
  const bind = () => {
    let ok = true;
    if (typeof window.addDxfFiles === "function") wrap("addDxfFiles", async (f, t, a) => {
      const before = new Set(typeof cads === "function" ? cads().map(r => r.id) : []);
      l3farBusy = true; let out; try { out = await f.apply(t, a); } finally { l3farBusy = false; }
      const fresh = typeof cads === "function" ? cads().filter(r => !before.has(r.id) && !r.virtual) : [];
      for (const r of fresh) { try { await l3farCheckCad(r); } catch (e) { console.warn("Långt bort (DXF)", e); } }
      return out;
    }); else ok = false;
    if (typeof window.l3bLoad === "function") wrap("l3bLoad", async (f, t, a) => {
      const opts = a[1] || {}, before = new Set(l3b.models.map(m => m.id));
      const out = await f.apply(t, a);
      if (!opts.replace && !opts.farDone) { const fresh = l3b.models.filter(m => !before.has(m.id)).map(m => m.id); if (fresh.length) l3farCheckModels(fresh).catch(e => console.warn("Långt bort (IFC)", e)); }
      return out;
    }); else ok = false;
    if (!ok) setTimeout(bind, 500);
  };
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind); else bind(); }
})();
/* Under inläsningen tar den här rutan över varningen "ligger X km från planens kalibreringspunkter" i lagesplan-cad.js. */
var l3farBusy = false;
