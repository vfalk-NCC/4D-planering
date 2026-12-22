/* 3D-editorn: rutan "Kran" i sidopanelen för en inbyggd kran (place-kranar.js, Victor 2026-12-16: "Jag vill också kunna vrida på kranarna").
   – Vrid överdelen: reglage och fält (grader, moturs sett ovanifrån) plus ±15°/0°-knappar. Undervagnen står still, överdelen med bom,
     jibb, linor och motvikt vrids kring svängaxeln. Ritas om direkt medan man drar (ingen ombyggnad), sparas som p.slew.
   – Arbetsläge: byt till samma kran i ett annat läge (montage, radier, maxhöjd). Läge, vridning och överdelens vridning behålls.
   – Arbetsradien som ring (räckvidden från lagesplan-3dreach.js, p.R = kranens radie i läget).
   – Kranens data ur IFC:n (bom, jibb, vinklar, radie, spetshöjd, motvikter). */

function l3kranGrp(p) { return typeof l3 !== "undefined" && l3 && l3.placeMeshes ? l3.placeMeshes.get(p.id) : null; }
/* Vrider överdelen i den ritade gruppen utan att bygga om den. */
function l3kranApplySlew(p) {
  const g = l3kranGrp(p); if (!g) return;
  g.children.forEach(o => { if (o.userData && o.userData.kranSlew) o.rotation.z = placeKranSlew(p) * Math.PI / 180; });
  if (typeof l3Render === "function") l3Render();
}
const l3kranFmt = v => String(Math.round(v * 10) / 10).replace(".", ",");

function l3kranHtml(p) {
  const k = placeKranOf(p.type); if (!k) return "";
  if (typeof L3SF_OPEN !== "undefined" && !L3SF_OPEN.includes("Kran")) L3SF_OPEN.push("Kran");   // avsnittet är öppet från början (lagesplan-3dpin.js)
  const esc = typeof escHtml === "function" ? escHtml : s => String(s), sl = placeKranSlew(p), fam = placeKranFamily(k);
  const ringOn = Number(p.R) > 0 && p.reachMode && p.reachMode !== "off", R = (placeKranSpets(p) || {}).R || k.R;
  return `<div class="v3-sec">Kran</div>
    <label class="v3-field" style="display:block;margin:6px 0;" title="Vrider överdelen (bom, jibb, linor och motvikt) kring svängaxeln. Undervagnen står kvar. Grader moturs sett ovanifrån."><span>Vrid överdelen</span>
      <div style="display:flex;gap:6px;align-items:center;"><input type="range" data-kran="slew" min="-180" max="180" step="1" value="${sl}" style="flex:1;" />
      <div class="v3-in" style="width:76px;"><input type="text" inputmode="decimal" data-kran="slewN" value="${l3kranFmt(sl)}" /><em>°</em></div></div></label>
    <div class="v3-kran-btns" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:2px 0 8px;"><button type="button" data-kran-step="-15" title="Vrid överdelen 15° medurs">↻ −15°</button><button type="button" data-kran-step="0" title="Överdelen rakt fram längs undervagnen (som i IFC:n)">0°</button><button type="button" data-kran-step="15" title="Vrid överdelen 15° moturs">↺ +15°</button><button type="button" data-kran-step="180" title="Vänd överdelen ett halvt varv">180°</button></div>
    ${fam.length > 1 ? `<label class="v3-field"><span>Arbetsläge</span><select data-kran="state">${fam.map(x => `<option value="${esc(x.id)}"${x.id === k.id ? " selected" : ""}>${esc(x.state)}</option>`).join("")}</select></label>` : ""}
    ${R ? `<label class="v3-chk" style="display:block;margin:6px 0;" title="Visar arbetsradien (${l3kranFmt(R)} m från svängaxeln till spetsen i kranens läge) som en ring på marken. Ringen följer bommen och jibben när de ställs. Färg och form ställs under Räckvidd."><input type="checkbox" data-kran="ring" ${ringOn ? "checked" : ""} /> Visa arbetsradien <span data-kran-r>${l3kranFmt(R)}</span> m som ring</label>` : ""}
    <div class="v3-sub" data-kran-info style="line-height:1.5;">${(typeof placeRiggInfo === "function" ? placeRiggInfo(p, k.info) : k.info).map(([a, b]) => `${esc(a)} <b>${esc(b)}</b>`).join(" · ")}</div>
    <div class="v3-sub" style="opacity:.75;">Källa: ${esc(k.src || k.ifc + ".ifc")} · samordningsmodell, inte lyftplan</div>`;
}

function l3kranBind(side, p) {
  const k = placeKranOf(p.type); if (!k) return;
  let snap = false, t = 0;
  const start = () => { if (typeof l3rkStoppa === "function") l3rkStoppa(p.id); if (!snap) { if (typeof placeSnapshot === "function") placeSnapshot(); snap = true; } };
  const save = () => { clearTimeout(t); t = setTimeout(() => { if (typeof placeTouch === "function") placeTouch(p); if (typeof l3Changed === "function") l3Changed(); }, 120); };
  const rng = side.querySelector('[data-kran="slew"]'), num = side.querySelector('[data-kran="slewN"]');
  const show = () => { const v = placeKranSlew(p); if (rng && document.activeElement !== rng) rng.value = v; if (num && document.activeElement !== num) num.value = l3kranFmt(v); };
  const set = v => { start(); p.slew = Math.round(placeKranSlew({ slew: v }) * 10) / 10; if (!p.slew) delete p.slew; l3kranApplySlew(p); show(); save(); };
  if (rng) { rng.oninput = () => { set(Number(rng.value)); rng.value = placeKranSlew(p); if (num) num.value = l3kranFmt(placeKranSlew(p)); }; rng.onchange = () => { snap = false; }; }
  if (num) num.onchange = () => { const v = Number(String(num.value).replace(",", ".")); if (isFinite(v)) set(v); snap = false; show(); };
  side.querySelectorAll("[data-kran-step]").forEach(b => { b.onclick = () => { const d = Number(b.dataset.kranStep); if (typeof l3rkStoppa === "function") l3rkStoppa(p.id); set(d === 0 ? 0 : d === 180 ? placeKranSlew(p) + 180 : placeKranSlew(p) + d); snap = false; }; });
  const st = side.querySelector('[data-kran="state"]');
  if (st) st.onchange = () => {
    const nk = placeKranById.get(st.value); if (!nk || nk.id === k.id) return;
    start();
    const oldName = p.name;
    const folj = l3kranRingFoljer(p, k);
    p.type = `model:${nk.id}`; delete p.led;   // det nya läget har egna leder och utgångsvärden
    if (folj) { p.R = nk.R || p.R; p.Rkran = 1; }   // ringen följer med till det nya läget
    if (!oldName || oldName.startsWith(k.name)) p.name = nk.name + (oldName || "").slice(k.name.length);   // "… R19,5 1" → "… R34,6 1"
    if (typeof placeTouch === "function") placeTouch(p);
    if (typeof l3RebuildOne === "function") l3RebuildOne(p);
    if (typeof l3Changed === "function") l3Changed();
    if (typeof l3Status === "function") l3Status(`${nk.family}: ${nk.state}.`);
    snap = false; side.dataset.id = ""; if (typeof l3RenderSide === "function") l3RenderSide();
  };
  const ring = side.querySelector('[data-kran="ring"]');
  if (ring) ring.onchange = () => {
    start();
    if (ring.checked) { p.R = (placeKranSpets(p) || {}).R || k.R; p.Rkran = 1; p.reachMode = p.reachMode === "cyl" ? "cyl" : "ring"; } else p.reachMode = "off";
    if (typeof placeTouch === "function") placeTouch(p);
    if (typeof l3RebuildOne === "function") l3RebuildOne(p);
    if (typeof l3Changed === "function") l3Changed();
    snap = false; side.dataset.id = ""; if (typeof l3RenderSide === "function") l3RenderSide();
  };
}

/* Ringen följer kranens radie om den slogs på här (p.Rkran) eller står på bibliotekets radie (äldre placeringar). */
function l3kranRingFoljer(p, k) {
  if (!(Number(p.R) > 0) || !p.reachMode || p.reachMode === "off") return false;
  return !!p.Rkran || (k && Math.abs(Number(p.R) - (Number(k.R) || 0)) < 0.01);
}
/* Anropas av rutan Rörliga delar (lagesplan-3drigg.js) när bommen, jibben eller utskjutet ställts: ringen och radien följer med. */
function l3kranRiggMoved(p, side) {
  const k = placeKranOf(p.type), sp = k && placeKranSpets(p); if (!sp || !sp.rigg) return;
  const el = side && side.querySelector("[data-kran-r]"); if (el) el.textContent = l3kranFmt(sp.R);
  if (!l3kranRingFoljer(p, k) || Math.abs(Number(p.R) - sp.R) < 0.005) return;
  p.R = sp.R; p.Rkran = 1;
  const g = l3kranGrp(p); if (g && typeof l3reachApply === "function") l3reachApply(g, p);
}
