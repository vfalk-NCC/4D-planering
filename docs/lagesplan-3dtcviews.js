/* 3D-editorn – hämta sparade vyer från Trimble Connect (Victor 2026-12-08: "få in mina vyer från TC till 3d-editorn").
   4D-planering i TC läser vyerna (app.js: tcViewsList / tcViewRead) – TC visar en vy i taget, så varje vald vy aktiveras kort i visaren
   och det den visar läses av: kamera (position och blickpunkt) och dolda objekt (IFC-id). Den vy som var aktiv i TC återställs efteråt.
   Vyerna läggs som vanliga sparade vyer i 3D-editorn (Vyer › Sparade vyer): kameran och det som var dolt. Färger och snitt i TC-vyn läggs inte över
   (färgerna sparas med vyn men används inte ännu). Samma namn skriver över en tidigare importerad vy. */

/* TC-vyns kamera och dolda objekt → sparad vy i editorn. TC:s koordinater är samma som editorns (modellerna ligger där TC placerar dem). */
function l3TcViewToSaved(r) {
  const cam = r && r.camera || {}, P = cam.position, T = cam.lookAt || cam.target;
  const ok = q => q && [q.x, q.y, q.z].every(Number.isFinite);
  if (!ok(P) || !ok(T)) return null;
  const v = { name: String(r.name || "TC-vy").slice(0, 40), p: [P.x, P.y, P.z], t: [T.x, T.y, T.z], ortho: false, zoom: 1, asp: 0, parts: [], at: new Date().toISOString(), from: "tc" };
  if ((r.dolda || []).length) { v.parts = ["dolt"]; v.hid = { place: [], objs: [], guids: r.dolda.slice(0, 20000), iso: false, bldg: true, obj: true }; }
  if ((r.farger || []).length) v.tcColors = r.farger.map(f => ({ color: f.color, n: (f.guids || []).length }));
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
async function l3TcViews() {
  l3HideMenus();
  let list = [];
  try { l3Status("Hämtar vyerna från Trimble Connect…"); const r = await askOpener("tcViewsList", {}, 30000); list = (r && r.views) || []; }
  catch (e) { l3Status("Kunde inte hämta vyerna från Trimble Connect: " + e.message, true); return; }
  if (!list.length) { l3Status("Det finns inga sparade vyer i Trimble Connect-projektet."); return; }
  list.sort((a, b) => String(a.name).localeCompare(String(b.name), "sv", { numeric: true }));
  const ov = document.createElement("div"); ov.className = "v3-svd-ov"; ov.id = "v3TcvDlg";
  ov.innerHTML = `<div class="v3-svd" role="dialog" aria-label="Hämta vyer från Trimble Connect"><h3>Vyer från Trimble Connect</h3><div class="v3-svd-sub">Vilka vyer vill du ha i 3D-editorn? Kamera och dolda objekt följer med.</div>
    <div style="max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin:6px 0">${list.map(v => `<label class="v3-svd-r"><input type="checkbox" data-tcv="${escHtml(v.id)}"> <span>${escHtml(v.name || v.id)}</span></label>`).join("")}</div>
    <div class="v3-svd-b"><button type="button" data-tcvall>Alla</button><button type="button" data-svc>Avbryt</button><button type="button" class="v3-primary" data-tcvok>Hämta</button></div><div class="v3-pal-hint" id="v3TcvInfo">TC visar en vy i taget – de aktiveras kort i TC och din aktuella vy återställs efteråt.</div></div>`;
  document.body.appendChild(ov);
  const done = () => ov.remove();
  ov.addEventListener("click", async e => {
    if (e.target === ov || e.target.closest("[data-svc]")) return done();
    if (e.target.closest("[data-tcvall]")) { const all = [...ov.querySelectorAll("[data-tcv]")]; const on = !all.every(c => c.checked); all.forEach(c => { c.checked = on; c.closest("label").classList.toggle("on", on); }); return; }
    if (!e.target.closest("[data-tcvok]")) return;
    const sel = list.filter(v => ov.querySelector(`[data-tcv="${CSS.escape(String(v.id))}"]`)?.checked);
    if (!sel.length) { ov.querySelector("#v3TcvInfo").textContent = "Välj minst en vy."; return; }
    ov.querySelectorAll("button").forEach(b => { b.disabled = true; });
    const r = await l3TcViewsGet(sel, (i, n, nm) => { ov.querySelector("#v3TcvInfo").textContent = `Läser vy ${i + 1} av ${n}: ${nm}…`; });
    done();
    const msg = `${r.saved} vyer hämtade från Trimble Connect – de finns under Vyer › Sparade vyer.${r.bad.length ? " Men: " + r.bad.join("; ") : ""}`;
    l3Status(msg, !r.saved || !!r.bad.length); if (r.saved && typeof l3Toast === "function") l3Toast(msg);
  });
  ["pointerdown", "wheel", "contextmenu"].forEach(t => ov.addEventListener(t, e => e.stopPropagation()));
  ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") done(); });
}
