/* 3D-vyn – Till utskrift (Victor 2026-11-30: "jag vill kunna få in det jag ser i 3D-vyn i utskriftslayouten, det är så man jobbar i Tekla").

   Knappen "Utskrift" i 3D-editorns verktygsfält öppnar en panel: välj blad (en befintlig mall eller ett nytt blad med ram och ritningshuvud), namn på vyn,
   storlek (som 3D-vyn eller fyll bladets ritningsyta) och vit bakgrund. Med "Fyll bladet" visas en ram över 3D-vyn med det som kommer med på bladet.
   "Lägg på bladet" sparar kameran, snitt, dolda objekt, mått och punktmoln som en vy (finns även i Vyer och följer med om vyn sparas om), öppnar
   utskriftslayouten och lägger ett färdigt 3D-vy-element på bladet. Allt som visas i 3D-vyn kommer alltså med; bladet ritas av samma renderare. */

const l3pr = { open: false, tplId: "", size: "view", white: false, frame: true, name: "", tm: 0, scale: 0 };
const L3PR_SCALES = [50, 100, 200, 250, 500, 1000, 2000];
/* Skalan som parallellprojektionen ger på bladet: synlig höjd i modellen = L3_ORTHO_H / zoom, elementets höjd på papperet = h mm. */
const l3prZoomOf = (n, hMm) => L3_ORTHO_H * 1000 / (n * hMm);
const l3prScaleOf = (zoom, hMm) => (zoom > 0 && hMm > 0 ? Math.round(L3_ORTHO_H / zoom * 1000 / hMm) : null);
const L3PR_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><path d="M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/></svg>';

function l3prInject() {
  const bar = document.getElementById("v3PhotoBtn"); if (!bar || document.getElementById("v3PrintBtn")) return;
  const b = document.createElement("button"); b.type = "button"; b.id = "v3PrintBtn"; b.className = "v3-ghost"; b.title = "Till utskrift: lägg det du ser i 3D-vyn som en bild på ett utskriftsblad (ram, ritningshuvud, PDF)"; b.innerHTML = `${L3PR_ICON}<span>Utskrift</span>`;
  b.onclick = () => (l3pr.open ? l3prClose() : l3prOpen()); bar.parentNode.insertBefore(b, bar);
}
window.addEventListener("load", () => { if (typeof l3ToolsInit !== "function") return; const orig = l3ToolsInit; l3ToolsInit = function () { const r = orig.apply(this, arguments); try { l3prInject(); } catch (e) { /* */ } return r; }; });

const l3prTpls = () => (typeof printTpls === "function" ? printTpls() : []);
function l3prNextName() { const used = new Set((typeof l3SavedViews === "function" ? l3SavedViews() : []).map(v => v.name)); let i = 1; while (used.has(`Utskriftsvy ${i}`)) i++; return `Utskriftsvy ${i}`; }
/* Bladets ritningsyta (i bladets enheter, A3-bas 420 × 297): första ritningen i mallen, annars hela ytan innanför ramen. */
function l3prArea(tpl) { const m = tpl && (tpl.elements || []).find(e => e.type === "map"); if (m) return { x: m.x, y: m.y, w: Math.abs(m.w), h: Math.abs(m.h) }; return { x: 8, y: 8, w: 404, h: 212 }; }
function l3prCanvasAsp() { const c = l3.renderer.domElement; return Math.max(0.2, Math.min(5, (c.clientWidth || 1) / (c.clientHeight || 1))); }
/* Elementets ruta på bladet. */
function l3prBox(area) {
  const asp = l3prCanvasAsp(); if (l3pr.size === "fill") return { ...area };
  let w = area.w, h = w / asp; if (h > area.h) { h = area.h; w = h * asp; } return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}
function l3prTemplate() {
  if (l3pr.tplId === "__new" || !l3pr.tplId) return null; return l3prTpls().find(t => t.id === l3pr.tplId) || null;
}
function l3prNewTemplate() {
  const t = JSON.parse(JSON.stringify(defaultTemplate())), m = t.elements.find(e => e.type === "map");
  if (m) t.elements = t.elements.filter(e => e.id !== m.id && e.mapId !== m.id);   // ingen ritning: 3D-vyn tar ritningens plats
  t.id = ghNewId(); t.name = "3D-vy " + (l3prTpls().filter(x => /^3D-vy/.test(x.name || "")).length + 1); t.__area = m ? { x: m.x, y: m.y, w: Math.abs(m.w), h: Math.abs(m.h) } : { x: 8, y: 8, w: 404, h: 212 };
  return t;
}

function l3prOpen() {
  if (!l3 || !l3.renderer) return;
  if (typeof plan === "undefined" || !plan || !plan.calib) { uiAlert("Arbetsytan måste vara kalibrerad mot 3D-modellen för att 3D-vyn ska kunna läggas på ett blad."); return; }
  l3pr.open = true; if (!l3pr.name) l3pr.name = l3prNextName(); if (!l3pr.tplId) l3pr.tplId = "__new";
  l3prPanel(); l3prFrame(); clearInterval(l3pr.tm); l3pr.tm = setInterval(l3prFrame, 300);
  const b = document.getElementById("v3PrintBtn"); if (b) b.classList.add("on");
}
function l3prClose() {
  l3pr.open = false; clearInterval(l3pr.tm); const el = document.getElementById("v3PrintPanel"); if (el) el.remove(); const f = document.getElementById("v3PrFrame"); if (f) f.remove();
  const b = document.getElementById("v3PrintBtn"); if (b) b.classList.remove("on");
}
/* Ram över 3D-vyn med det som kommer med på bladet (bara när bladets yta har annat bildförhållande än 3D-vyn). */
function l3prFrame() {
  const host = document.getElementById("v3Canvas"); if (!host || !l3pr.open) return; let f = document.getElementById("v3PrFrame");
  const tpl = l3prTemplate() || { elements: [] }, area = l3prTemplate() ? l3prArea(tpl) : { x: 8, y: 8, w: 404, h: 212 };
  if (!l3pr.frame || l3pr.size !== "fill") { if (f) f.remove(); return; }
  const c = l3.renderer.domElement, r = c.getBoundingClientRect(), hr = host.getBoundingClientRect(), asp = area.w / area.h; let w = r.width, h = w / asp; if (h > r.height) { h = r.height; w = h * asp; }
  if (!f) { f = document.createElement("div"); f.id = "v3PrFrame"; f.style.cssText = "position:absolute;pointer-events:none;border:2px solid #2f7bff;box-shadow:0 0 0 9999px rgba(15,23,42,.38);z-index:6;border-radius:2px"; host.appendChild(f); }
  f.style.left = (r.left - hr.left + (r.width - w) / 2) + "px"; f.style.top = (r.top - hr.top + (r.height - h) / 2) + "px"; f.style.width = w + "px"; f.style.height = h + "px";
}

function l3prPanel() {
  if (!l3pr.open) return; const host = document.getElementById("v3Canvas"); if (!host) return;
  let el = document.getElementById("v3PrintPanel");
  if (!el) { el = document.createElement("div"); el.id = "v3PrintPanel"; el.className = "v3-vp v3-gl"; host.appendChild(el); ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown", "keyup"].forEach(t => el.addEventListener(t, e => e.stopPropagation())); }
  const esc = typeof escHtml === "function" ? escHtml : s => String(s), tpls = l3prTpls(), tpl = l3prTemplate(), area = tpl ? l3prArea(tpl) : { x: 8, y: 8, w: 404, h: 212 }, box = l3prBox(area);
  const fmtName = tpl ? tpl.format || "A3" : "A3", k = (typeof PRINT_FORMATS !== "undefined" && PRINT_FORMATS[fmtName] ? PRINT_FORMATS[fmtName].w / 420 : 1), mm = v => Math.round(v * k);
  const layoutOpen = typeof pr !== "undefined" && pr && !document.getElementById("printModal").classList.contains("hidden");
  const cam = l3.camera, cur = { ortho: !!cam.isOrthographicCamera }, curScale = cur.ortho ? l3prScaleOf(cam.zoom, box.h * k) : null;
  el.innerHTML = `<div class="v3-vp-h"><b>Till utskrift</b><span>${fmtName} · ${mm(box.w)} × ${mm(box.h)} mm</span><button type="button" data-prb="x" title="Stäng">✕</button></div>
    <label class="v3-gl-sl"><span>Blad</span><select id="v3PrTpl" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit"><option value="__new" ${l3pr.tplId === "__new" ? "selected" : ""}>＋ Nytt blad (ram och ritningshuvud)</option>${tpls.map(t => `<option value="${esc(t.id)}" ${l3pr.tplId === t.id ? "selected" : ""}>${esc(t.name || "Mall")} (${esc(t.format || "A3")})</option>`).join("")}</select></label>
    <label class="v3-gl-sl"><span>Vyns namn</span><input type="text" id="v3PrName" value="${esc(l3pr.name)}" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit" /></label>
    <div class="v3-gl-row"><span class="lbl">Storlek</span><div class="seg"><button type="button" data-prs="view" class="${l3pr.size === "view" ? "on" : ""}" title="Bilden får samma bildförhållande som 3D-vyn du ser nu">Som 3D-vyn</button><button type="button" data-prs="fill" class="${l3pr.size === "fill" ? "on" : ""}" title="Bilden fyller bladets ritningsyta – ramen visar vad som kommer med">Fyll bladet</button></div></div>
    <label class="v3-gl-sl"><span>Skala${cur.ortho && !l3pr.scale ? ` <b>≈ 1:${curScale}</b>` : ""}</span><select id="v3PrScale" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit"><option value="0" ${!l3pr.scale ? "selected" : ""}>${cur.ortho ? "Som i 3D-vyn" : "Som i 3D-vyn (perspektiv, ingen skala)"}</option>${L3PR_SCALES.map(n => `<option value="${n}" ${l3pr.scale === n ? "selected" : ""}>1:${n}</option>`).join("")}</select></label>
    ${l3pr.scale && !cur.ortho ? `<div class="v3-vq-note">Skala kräver parallellprojektion (ortho). Vyn läggs på bladet i ortho med samma riktning och mittpunkt.</div>` : ""}
    <div class="v3-gl-sl" id="v3PrGridBox">${l3gridControlsHtml("v3Pr").replace('<label style="margin-top:8px;">Rikta efter rutnät</label>', '<span>Rikta efter rutnät</span>')}</div>
    <div class="v3-gl-row"><span>Vit bakgrund</span><button type="button" data-prsw="white" class="v3-gl-sw ${l3pr.white ? "on" : ""}" aria-pressed="${l3pr.white}"></button></div>
    ${l3pr.size === "fill" ? `<div class="v3-gl-row"><span>Visa ram i 3D</span><button type="button" data-prsw="frame" class="v3-gl-sw ${l3pr.frame ? "on" : ""}" aria-pressed="${l3pr.frame}"></button></div>` : ""}
    <div class="v3-vq-foot"><button type="button" class="primary" data-prb="go">${layoutOpen ? "Lägg till på öppet blad" : "Lägg på bladet"}</button><button type="button" data-prb="x" class="v3-gl-cancel">Avbryt</button></div>
    <div class="v3-vq-note">Kamera, snitt, dolda objekt, mått och punktmoln följer med. Vyn sparas också i Vyer och uppdateras på bladet om du sparar om den.</div>`;
  const q = a => el.querySelectorAll(a);
  el.querySelector("#v3PrTpl").onchange = e => { l3pr.tplId = e.target.value; l3prPanel(); l3prFrame(); };
  el.querySelector("#v3PrName").oninput = e => { l3pr.name = e.target.value; };
  l3gridControlsBind("v3Pr", () => l3prPanel());
  if (typeof l3gdLoad === "function" && !l3gd.loaded) l3gdLoad().then(() => { if (l3pr.open) l3prPanel(); });
  el.querySelector("#v3PrScale").onchange = e => { l3pr.scale = Number(e.target.value) || 0; l3prPanel(); };
  q("[data-prs]").forEach(b => { b.onclick = () => { l3pr.size = b.dataset.prs; l3prPanel(); l3prFrame(); }; });
  q("[data-prsw]").forEach(b => { b.onclick = () => { l3pr[b.dataset.prsw] = !l3pr[b.dataset.prsw]; l3prPanel(); l3prFrame(); }; });
  q("[data-prb]").forEach(b => { b.onclick = () => { if (b.dataset.prb === "go") l3prGo(); else l3prClose(); }; });
}

async function l3prGo() {
  const name = String(l3pr.name || "").trim() || l3prNextName();
  let v; try { v = l3MakeView(name); } catch (e) { uiAlert("Kunde inte läsa 3D-kameran."); return; }
  const layoutOpen = typeof pr !== "undefined" && pr && !document.getElementById("printModal").classList.contains("hidden");
  const picked = l3prTemplate(), newTpl = picked ? null : l3prNewTemplate();
  const fmt0 = layoutOpen ? pr.tpl.format || "A3" : picked ? picked.format || "A3" : "A3", k0 = typeof PRINT_FORMATS !== "undefined" && PRINT_FORMATS[fmt0] ? PRINT_FORMATS[fmt0].w / 420 : 1;
  if (picked) { try { localStorage.setItem("lagesplan-printtpl", picked.id); } catch (e) { /* */ } }
  const area = layoutOpen ? l3prArea(pr.tpl) : picked ? l3prArea(picked) : newTpl.__area, box = l3prBox(area);
  if (l3pr.scale) { v.ortho = true; v.zoom = l3prZoomOf(l3pr.scale, box.h * k0); }   // vald skala: parallellprojektion med rätt zoom för elementets höjd
  // sparad vy (finns i Vyer, bladet kan följa den)
  const list = (typeof l3SavedViews === "function" ? l3SavedViews() : []).slice(), i = list.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
  if (i >= 0) list[i] = JSON.parse(JSON.stringify(v)); else list.push(JSON.parse(JSON.stringify(v)));
  if (typeof l3StoreViews === "function") l3StoreViews(list.slice(-60)); if (typeof l3RenderSavedViews === "function") l3RenderSavedViews();
  if (!layoutOpen) { await openPrint(); if (!pr) return; }
  if (newTpl && !layoutOpen) { delete newTpl.__area; pr.tpl = migrateTpl(newTpl); pr.saved = false; }
  else if (newTpl && layoutOpen) { /* öppet blad: använd det */ }
  document.getElementById("printModal").classList.add("from3d");   // layouten ligger över 3D-vyn (som annars ligger överst)
  pushUndo();
  const el = { id: ghNewId(), type: "view3d", x: box.x, y: box.y, w: box.w, h: box.h, border: true, view: JSON.parse(JSON.stringify(v)), viewRef: name, ...(l3pr.white ? { bg3d: "white" } : {}) };
  pr.tpl.elements.push(el); pr.dirty = true; setSel([el.id]);
  prCmdLog(`Lade till 3D-vyn "${name}" från 3D-editorn.`);
  renderPrintPanel(); drawPrintPage();
  l3prClose(); l3Status(`Vyn "${name}" ligger på bladet. Dubbelklicka bilden för att ställa in den med 3D-kameran.`);
}

window.addEventListener("load", () => { if (typeof closePrint !== "function") return; const orig = closePrint; closePrint = async function () { const r = await orig.apply(this, arguments); const m = document.getElementById("printModal"); if (m && m.classList.contains("hidden")) m.classList.remove("from3d"); try { if (typeof l3 !== "undefined" && l3 && l3.renderer && !document.getElementById("view3d").classList.contains("hidden")) { l3Resize(); l3Render(); } } catch (e) { /* */ } return r; }; });

/* ---- Rikta vyn efter ett rutnät (Victor 2026-11-30: "rutnät", som i Tekla): planvy i parallellprojektion där rutnätets x-axel ligger vågrätt på bladet.
   Rutnätets vridning (g.rot, grader moturs från x-axeln) ger riktningen; ↺/↻ vrider i steg om 90°. Kameran läggs rakt ovanför med en minimal förskjutning åt
   rätt håll, så att "uppåt" i bilden blir rutnätets y-axel (samma sätt som standardvyn Uppifrån, där norr är uppåt). Norrpilen på bladet följer med. */
const l3grid = { id: "", q: 0 };
const l3gridList = () => (typeof l3gd !== "undefined" && l3gd.list ? l3gd.list : []);
const l3gridName = (g, i) => g.name || `Rutnät ${i + 1}`;
function l3AlignGrid(id, q) {
  const g = l3gridList().find(x => x.id === id); if (!g || !l3 || !l3.camera) return false;
  l3grid.id = id; l3grid.q = ((q % 4) + 4) % 4; const r = ((Number(g.rot) || 0) + 90 * l3grid.q) * Math.PI / 180;
  l3StopFly(); if (!l3.camera.isOrthographicCamera) l3SetProjection(true);
  const cam = l3.camera, tgt = l3.orbit.target.clone(), d = Math.max(50, cam.position.distanceTo(tgt)), dir = new THREE.Vector3(Math.sin(r) * 1e-4, -Math.cos(r) * 1e-4, 1).normalize();
  cam.up.set(0, 0, 1); cam.position.copy(tgt).addScaledVector(dir, d); l3.orbit.update(); cam.updateProjectionMatrix(); l3Render();
  l3Status(`Vyn är riktad efter rutnätet "${l3gridName(g, l3gridList().indexOf(g))}" (${Math.round(((Number(g.rot) || 0) + 90 * l3grid.q) % 360)}°).`);
  return true;
}
function l3gridControlsHtml(idp) {
  const L = l3gridList(), esc = typeof escHtml === "function" ? escHtml : x => String(x);
  if (!L.length) return `<div class="hint" style="margin-top:8px;">Rikta efter rutnät: inga rutnät i projektet ännu. Skapa ett under <b>Rutnät</b> i 3D-editorn.</div>`;
  return `<label style="margin-top:8px;">Rikta efter rutnät</label><div class="row" style="flex-wrap:nowrap;gap:6px;"><select id="${idp}Grid" style="flex:1;min-width:0;" title="Planvy där rutnätets x-axel ligger vågrätt på bladet"><option value="">Välj rutnät…</option>${L.map((g, i) => `<option value="${esc(g.id)}" ${l3grid.id === g.id ? "selected" : ""}>${esc(l3gridName(g, i))} (${Math.round(Number(g.rot) || 0)}°)</option>`).join("")}</select><button type="button" id="${idp}GridL" title="Vrid vyn 90° åt vänster" ${l3grid.id ? "" : "disabled"}>↺</button><button type="button" id="${idp}GridR" title="Vrid vyn 90° åt höger" ${l3grid.id ? "" : "disabled"}>↻</button></div>`;
}
function l3gridControlsBind(idp, after) {
  const g = id => document.getElementById(id), done = () => { if (after) after(); };
  if (g(idp + "Grid")) g(idp + "Grid").onchange = e => { if (e.target.value) { l3AlignGrid(e.target.value, 0); done(); } };
  if (g(idp + "GridL")) g(idp + "GridL").onclick = () => { if (l3grid.id) { l3AlignGrid(l3grid.id, l3grid.q - 1); done(); } };
  if (g(idp + "GridR")) g(idp + "GridR").onclick = () => { if (l3grid.id) { l3AlignGrid(l3grid.id, l3grid.q + 1); done(); } };
}
/* I layoutens "Ställ in vyn" (lagesplan-print3d.js). */
function p3dGridHtml() { if (typeof l3gdLoad === "function" && !l3gd.loaded) l3gdLoad().then(() => { if (typeof renderPrintProps === "function" && typeof p3d !== "undefined" && p3d.live) { p3d.live.sig = ""; renderPrintProps(); } }); return l3gridControlsHtml("prV3"); }
function p3dGridBind() { l3gridControlsBind("prV3", () => { if (p3d.live) { p3d.live.sig = ""; renderPrintProps(); } }); }
