/* 3D-vyn: verktyg som i SketchUp (Victors önskemål 2026-10-08). Allt sker punkt till punkt med
   fästpunkter:
   - Fästpunkter: Ändpunkt (grön), Mittpunkt (turkos), På kant (röd), På yta (blå), På marken; och
     axlar från baspunkten (röd X, grön Y, blå höjd) när markören ligger längs dem.
   - Flytta (M): tryck en punkt (t.ex. ett hörn) och sedan dit den ska. Gäller alla markerade objekt.
     Piltangenter låser axel (→ röd, ← grön, ↑ blå, ↓ släpp). Skriv ett avstånd + Enter.
   - Vrid (Q): vridpunkt, utgångsriktning, ny riktning. Fäster var 15:e grad; skriv en vinkel + Enter.
   - Rikta (A): två punkter på objektets kant och två på kanten det ska ligga mot.
   - Mät (T): två punkter; mätlinjen med avståndet ligger kvar tills man mäter igen eller trycker Esc.
   Ändringarna går via place3d.js (placeShift/placeRotateAbout, ångra, sparning). */

const L3_AX = { x: { v: [1, 0, 0], col: "#dc2626", name: "på röd axel" }, y: { v: [0, 1, 0], col: "#16a34a", name: "på grön axel" }, z: { v: [0, 0, 1], col: "#2563eb", name: "på blå axel" } };
const L3_SNAP = { center: ["Centrum", "#0d9488"], faceC: ["Ytcentrum", "#0d9488"], par: ["Parallellt", "#7c3aed"], tang: ["Tangent", "#ea580c"], inter: ["Skärning", "#16a34a"], perp: ["Vinkelrätt (kortaste vägen)", "#ea580c"], deg5: ["5°", "#7c3aed"], end: ["Ändpunkt", "#16a34a"], mid: ["Mittpunkt", "#06b6d4"], edge: ["På kant", "#dc2626"], face: ["På yta", "#2563eb"], ground: ["På marken", "#64748b"], grid: ["Rutnät", "#a855f7"], gridx: ["Rutnätskorsning", "#7c3aed"], gridl: ["På rutnätslinje", "#7c3aed"], pc: ["Punkt i molnet", "#0891b2"] };
/* Fästlägen (som Teklas fästverktygsrad): hörn, mittpunkter, kanter, axlar, orto, rutnät. */
const L3_SNAP_DEF = { end: true, mid: true, edge: true, perp: true, axis: true, ortho: false, grid: false, gstep: 1, pc: true, gridx: true, gridl: true };
function l3Snaps() { return { ...L3_SNAP_DEF, ...(l3Prefs().snaps || {}) }; }
function l3ToggleSnap(k) {
  const s = l3Snaps(); s[k] = !s[k]; l3SetPref("snaps", s); l3RenderSnapBar();
  const names = { gridx: "Fäst mot rutnätets korsningar", gridl: "Fäst längs rutnätets linjer", end: "Fäst mot hörn", mid: "Fäst mot mittpunkter", edge: "Fäst mot kanter", perp: "Vinkelrätt (kortaste vägen)", axis: "Fäst mot axlar", ortho: "Orto", grid: `Rutnät (${String(s.gstep).replace(".", ",")} m)`, pc: "Fäst mot punkter i punktmolnen" };
  l3Status(`${names[k]} ${s[k] ? "på" : "av"}.`);
}
function l3RenderSnapBar() {
  const host = document.getElementById("v3Canvas");
  if (!host || !l3) return;
  if (typeof l3spSync === "function") l3spSync();   // knappen för ritningspanelen
  if (typeof l3rbBoot === "function") l3rbBoot();   // sparad armering (experimentell)
  let bar = document.getElementById("v3SnapBar");
  if (!bar) { bar = document.createElement("div"); bar.id = "v3SnapBar"; bar.className = "v3-snapbar"; host.appendChild(bar); bar.onclick = e => e.stopPropagation(); }
  const s = l3Snaps(), m = l3Prefs().measure || "dist";
  // Fäst-menyn ligger i kommandoraden längst ner, bredvid "Fäst mot ytor" (Victor 2026-10-24); här uppe finns bara det verktygen behöver (Kopia, mätlägen).
  const rows = [["end", "Hörn", "Fäst mot hörn (ändpunkter)"], ["mid", "Mitt", "Fäst mot mittpunkter på kanter"], ["edge", "Kant", "Fäst mot närmaste punkt på en kant"], ["perp", "Vinkelrätt", "Vinkelrätt: på en kant fäster punkten där linjen från förra punkten möter kanten i rät vinkel – kortaste vägen över ett objekt"], ["axis", "Axlar", "Fäst mot röd/grön/blå axel från baspunkten"], ["ortho", "Orto", "Orto (O): bara i X-, Y- eller Z-led"], ["grid", "Rutnät", "Rutnät (G): fäst mot rutnätet på marken och ytor"]];
  if (typeof l3gd !== "undefined" && l3gd.list.length) rows.push(["gridx", "Rutnät ✕", "Fäst mot rutnätets korsningar (axelkryss)"], ["gridl", "Rutnät ─", "Fäst längs rutnätets linjer"]);
  if (typeof l3pc !== "undefined" && l3pc.clouds.length) rows.push(["pc", "Punktmoln", "Fäst mot punkter i punktmolnen (mått, flytta, rotationspunkt)"]);
  const foot = document.querySelector("#view3d .v3-foot"), lab = document.getElementById("v3Snap");
  if (foot && lab && !document.getElementById("v3SnapBtn")) {
    const dd = document.createElement("div"); dd.className = "v3-dd v3-snapdd";
    dd.innerHTML = `<button type="button" id="v3SnapBtn" class="v3-snapbtn" aria-haspopup="true" aria-expanded="false" title="Vad markören fäster mot när du flyttar, mäter och ritar"></button><div class="v3-pop v3-snappop hidden" id="v3SnapPop"></div>`;
    lab.closest("label").after(dd);
    const btn = dd.querySelector("#v3SnapBtn"), pop = dd.querySelector("#v3SnapPop");
    btn.onclick = e => { e.stopPropagation(); const open = pop.classList.contains("hidden"); l3HideMenus(); pop.classList.toggle("hidden", !open); btn.setAttribute("aria-expanded", open); };
    pop.onclick = e => e.stopPropagation();
  }
  const pop = document.getElementById("v3SnapPop"), sb = document.getElementById("v3SnapBtn");
  if (sb) sb.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg><span>Fäst</span><em>${rows.filter(r => s[r[0]]).length}</em><i>▴</i>`;
  if (pop) {
    pop.innerHTML = `<div class="v3-pop-l">Fäst mot</div>` + rows.map(([k, label, title]) => `<button type="button" data-snapk="${k}" class="v3-snaprow ${s[k] ? "on" : ""}" title="${title}" role="switch" aria-checked="${!!s[k]}"><span>${label}</span><i></i></button>${k === "grid" ? `<label class="v3-snapstep">Steg <select id="v3GridStep" title="Rutnätets steg">${[0.1, 0.5, 1, 2, 5, 10].map(v => `<option value="${v}" ${Number(s.gstep) === v ? "selected" : ""}>${String(v).replace(".", ",")} m</option>`).join("")}</select></label>` : ""}`).join("");
  }
  const tool = (l3.tool === "move" ? `<label class="v3-chk" title="Kopiera i stället för att flytta (tryck Ctrl)"><input type="checkbox" id="v3CopyMode" ${l3t.copyMode ? "checked" : ""} /> Kopia</label>` : "")
    + (l3.tool === "draw" || l3.tool === "model" ? l3dwBarHtml() : "")
    + (l3.tool === "measure" ? `<div class="v3-segs">${[["smart", "Smartmått"], ["surfvol", "Yta & volym"], ["profile", "Profil"], ["point", "Punkt"], ["dist", "Avstånd"], ["quick", "Snabbmått"], ["slope", "Lutning"], ["poly", "Polylinje"], ["angle", "Vinkel"], ["area", "Yta"], ["volume", "Volym"], ["road", "Byggväg"], ["wall", "Stödmur"], ["glow", "Stråk"]].map(([k, l]) => `<button type="button" data-mmode="${k}" class="${m === k ? "on" : ""}">${l}</button>`).join("")}</div>${m === "wall" && !(typeof l3sw !== "undefined" && l3sw.cur) ? `<button type="button" id="v3SwPaste" class="v3-ghost" title="Skriv eller klistra in X Y Z – pålarna placeras i koordinaterna">⎘ Klistra in pålkoordinater…</button>` : ""}${typeof l3mBarHtml === "function" ? l3mBarHtml() : ""}` : "");
  bar.innerHTML = tool; if (typeof l3dwBarBind === "function") l3dwBarBind(bar); bar.style.display = tool ? "" : "none"; host.style.setProperty("--v3-tb", tool ? Math.round(bar.offsetHeight + 8) + "px" : "0px"); // Originalvy/Layout-banner ligger under mätfältet
  if (typeof l3mBindBar === "function") l3mBindBar(bar); if (tool) requestAnimationFrame(() => host.style.setProperty("--v3-tb", Math.round(bar.offsetHeight + 8) + "px"));
  if (pop) pop.querySelectorAll("[data-snapk]").forEach(x => { x.onclick = () => l3ToggleSnap(x.dataset.snapk); });
  if (pop) pop.querySelector("#v3GridStep").onchange = e => { const v = { ...l3Snaps(), gstep: Number(e.target.value) }; l3SetPref("snaps", v); };
  const swp = bar.querySelector("#v3SwPaste"); if (swp) swp.onclick = () => { if (typeof l3swpPaste === "function") l3swpPaste(); };
  const cm = bar.querySelector("#v3CopyMode"); if (cm) cm.onchange = () => { l3t.copyMode = cm.checked; l3Status(cm.checked ? "Kopierar: punkten du trycker härnäst får en kopia." : "Flyttar."); };
  bar.querySelectorAll("[data-mmode]").forEach(x => { x.onclick = () => { l3SetPref("measure", x.dataset.mmode); if (typeof l3swClose === "function") l3swClose(); l3ToolCancel(); l3RenderSnapBar(); l3Status(L3_MEAS_START[x.dataset.mmode]); }; });
}
const L3_MEAS_START = { glow: "Lysande stråk: tryck ut linjen punkt för punkt (fäster mot punktmoln, modell och mark). Avsluta med Enter eller tryck på sista punkten igen – sedan väljer du stil, färg, bredd och glow.", bygg: "Byggdel: tryck ut linjen (väggens/kantens läge) eller rummets hörn punkt för punkt – Enter när du är klar, sedan väljer du typ och mått i panelen.", slope: "Lutning: tryck två punkter längs slänten/vägen/taket – du får vinkeln i grader, procent och förhållande (1:n).", quick: "Snabbmått: tryck två punkter – måttet visas tills du trycker igen eller Esc (sparas inte). F startar Snabbmått.", wall: "Stödmur: tryck ut murens fotlinje (framkanten längst ner) punkt för punkt – punkterna fäster mot punktmoln, modell och mark. Avsluta med Enter eller tryck på sista punkten igen.", smart: "Smartmått: håll över en yta – hela längden och bredden visas, djupet utgår från punkten. Snappa mot ett hörn och tryck för yta och volym.", point: "Mät punkt: tryck på en punkt – X, Y och Z visas och ligger kvar.", volume: "Mät volym: tryck ut området (hörnen i tur och ordning), avsluta med Enter eller första punkten. Sedan väljer du vad som ska mätas mot vad – punktmoln, modell, plan eller en yta du klickar ut.", dist: "Mät avstånd: tryck på första punkten.", poly: "Mät polylinje: tryck punkt för punkt längs vägen. Avsluta med Enter, dubbeltryck eller tryck på sista punkten igen.", angle: "Mät vinkel: tryck på första punkten, sedan hörnet (vinkelns spets) och sist den andra punkten.", area: "Mät yta: tryck hörnen i tur och ordning. Avsluta med Enter eller tryck på första punkten igen." };
let l3t = { step: 0, lock: null, vcb: "", last: null };
let l3HoverRaf = 0;

function l3ToolsInit() {
  const host = document.getElementById("v3Canvas");
  const mk = (cls) => { const d = document.createElement("div"); d.className = cls; d.style.display = "none"; host.appendChild(d); return d; };
  l3t.marker = mk("v3-snap");
  l3t.vcbEl = mk("v3-vcb");
  l3t.measEl = mk("v3-meas");
  l3.tool = "select";
  l3.renderer.domElement.addEventListener("pointermove", e => {
    if (!l3.tool || (l3.tool === "select" && !l3.addType && !l3.dlgPick && !l3.vPick && !l3.clipPick)) { l3.lastSnap = null; if (l3t.marker) l3t.marker.style.display = "none"; return; }
    l3t.ev = e;
    if (!l3HoverRaf) l3HoverRaf = requestAnimationFrame(() => { l3HoverRaf = 0; if (l3t.ev) l3ToolHover(l3t.ev); });
  });
  l3.orbit.addEventListener("change", l3PlaceMeasLabel);
  // Ctrl (tryckt och släppt utan annan tangent) växlar Kopia i Flytta – som i SketchUp.
  window.addEventListener("keydown", e => { l3t.ctrlClean = e.key === "Control"; }, true);
  // Ctrl användes till något annat (Ctrl + mitten = rotera, Ctrl + tryck/ruta, Ctrl + hjul) -> ingen växling.
  ["pointerdown", "wheel"].forEach(t => window.addEventListener(t, () => { l3t.ctrlClean = false; }, { capture: true, passive: true }));
  window.addEventListener("keyup", e => {
    if (e.key !== "Control" || !l3t.ctrlClean || !l3 || l3.tool !== "move") return;
    const b = document.getElementById("view3d"); if (!b || b.classList.contains("hidden")) return;
    l3t.copyMode = !l3t.copyMode; l3RenderSnapBar();
    l3Status(l3t.copyMode ? "Kopierar (Ctrl): punkten du trycker härnäst får en kopia. Efteråt: skriv *5 + Enter för 5 kopior i rad, /5 för 5 jämnt fördelade." : "Flyttar (Ctrl för att kopiera).");
  }, true);
  l3RenderSnapBar();
}

const L3_TOOL_START = {
  move: "Flytta: tryck på en punkt på objektet (t.ex. ett hörn) – den punkten flyttas dit du trycker härnäst.",
  rotate: "Vrid: tryck på vridpunkten (markera objektet först, eller tryck på det).",
  align: "Rikta: tryck på första punkten på objektets kant.",
  measure: "Mät: tryck på första punkten (fäster mot hörn och kanter).",
  draw: "Rita: välj figur i fältet ovan, tryck första punkten. Skriv mått och Enter, Esc avbryter.",
  model: "Modellera: välj Push/Pull eller Offset och tryck på en yta.",
  select: "",
};
function l3SetTool(t) {
  if (typeof l3dwSwitch === "function") l3dwSwitch(t);
  l3ToolCancel();
  // Ett påbörjat snitt (saxen) avbryts när man byter verktyg (Victor 2026-10-10: "låg kvar fast jag bytte till flytta").
  if (l3.clipPick) { l3.clipPick = false; l3.renderer.domElement.style.cursor = ""; }
  if (t !== "measure") l3ClearMeasure();
  if (t !== "move") l3t.copyMode = false;
  l3.tool = t; l3.addType = null; l3.fenceId = null;
  document.querySelectorAll("[data-v3tool]").forEach(b => b.classList.toggle("on", b.dataset.v3tool === t));
  if (typeof l3RenderLib === "function") l3RenderLib();
  l3RefreshSel();
  if (t !== "select") l3SetHover(null);
  l3Status(t === "measure" ? L3_MEAS_START[l3Prefs().measure || "dist"] : (L3_TOOL_START[t] || ""));
  l3RenderSnapBar();
  l3Render();
}
function l3ClearMeasure() { if (!l3) return; if (typeof l3mSegLabelsClear === "function") l3mSegLabelsClear("live:seg"); l3Clear(l3.groups.meas); l3.measLabel = null; if (l3t.measEl) l3t.measEl.style.display = "none"; l3Render(); }

// ---------------------------------------------------------------------
// Fästpunkter
// ---------------------------------------------------------------------
function l3Rect() { return l3.renderer.domElement.getBoundingClientRect(); }
function l3ToScreen(v) { const r = l3Rect(), p = v.clone().project(l3.camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, behind: p.z > 1 }; }
function l3MouseRay(e) {
  const r = l3Rect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), l3.camera);
  return rc.ray;
}
function l3PlaceIdOf(o) { while (o && !(o.userData && o.userData.placeId)) o = o.parent; return o ? o.userData.placeId : null; }
const l3GroundZ = () => (plan.calib.model[0][2] || 0) - l3.O[2];
/* Fästpunkt under markören: hörn/kantmitt/kant på den träffade triangeln, annars ytan eller marken. */
function l3Snap(e, exclude) {
  const s = l3SnapRaw(e, exclude), S = l3Snaps();
  const cl = typeof l3clSnap === "function" ? l3clSnap(e, s) : null;   // hjälplinjer (construction lines) fäster före rutnät och ytor
  if (cl) return cl;
  if (s && S.grid && (s.kind === "face" || s.kind === "ground")) {
    const g = Number(S.gstep) || 1, R = (v, o) => Math.round((v + o) / g) * g - o;
    return { ...s, point: new THREE.Vector3(R(s.point.x, l3.O[0]), R(s.point.y, l3.O[1]), s.point.z), kind: "grid" };
  }
  return s;
}
/* ---- Objektens riktiga kanter (Victor 2026-10-10: "snappa sömlöst längs hela kanten på ett objekt") ---
   En kant är där två ytor möts i vinkel (mer än ~20°) eller en fri kant – inte trianglarnas diagonaler.
   Räknas en gång per objekt (IFC-objekt i en bit, eller ett etableringsobjekts geometri) och sparas. */
const l3EdgeCache = new WeakMap();
function l3ObjEdges(mesh, ri) {
  let per = l3EdgeCache.get(mesh);
  if (!per) { per = new Map(); l3EdgeCache.set(mesh, per); }
  const key = ri == null ? -1 : ri;
  if (per.has(key)) return per.get(key);
  const g = mesh.geometry, pos = g.getAttribute("position");
  let tri;
  const u = mesh.userData.l3b;
  if (u && ri != null) { const r = u.ranges[ri], src = u.origIdx; tri = src.subarray ? src.subarray(r.idxStart, r.idxStart + r.idxCount) : src.slice(r.idxStart, r.idxStart + r.idxCount); }
  else tri = g.index ? g.index.array : null;
  const nTri = tri ? tri.length / 3 : pos.count / 3;
  if (nTri > 60000) { per.set(key, null); return null; } // för stort objekt – trianglarnas kanter får räcka
  const P = i => [pos.getX(i), pos.getY(i), pos.getZ(i)], q = v => Math.round(v * 1e4);
  const vk = p => `${q(p[0])},${q(p[1])},${q(p[2])}`;
  const edges = new Map();
  for (let t = 0; t < nTri; t++) {
    const ia = tri ? tri[t * 3] : t * 3, ib = tri ? tri[t * 3 + 1] : t * 3 + 1, ic = tri ? tri[t * 3 + 2] : t * 3 + 2;
    const a = P(ia), b = P(ib), c = P(ic);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-12) continue;
    nx /= nl; ny /= nl; nz /= nl;
    [[a, b], [b, c], [c, a]].forEach(([p0, p1]) => {
      const k0 = vk(p0), k1 = vk(p1), k = k0 < k1 ? k0 + "|" + k1 : k1 + "|" + k0, e = edges.get(k);
      if (e) e.n.push([nx, ny, nz]); else edges.set(k, { p0, p1, n: [[nx, ny, nz]] });
    });
  }
  const cosT = Math.cos(20 * Math.PI / 180), out = [];
  edges.forEach(e => {
    let sharp = e.n.length === 1;
    for (let i = 1; i < e.n.length && !sharp; i++) { const d = e.n[0][0] * e.n[i][0] + e.n[0][1] * e.n[i][1] + e.n[0][2] * e.n[i][2]; if (Math.abs(d) < cosT) sharp = true; }
    if (sharp) out.push(...e.p0, ...e.p1);
  });
  const arr = new Float32Array(out);
  per.set(key, arr);
  return arr;
}
/* Fästning mot hela kanter: hörn, mittpunkter och närmaste punkt längs kanten på objekten under och
   strax runt markören. Ger { point, kind } eller null. */
function l3EdgeSnap(e, S, hits, mx, my, exclude) {
  if (!(S.end || S.mid || S.edge)) return null;
  // Objekten: träffen under markören och – för att kunna fästa precis utanför kanten – runt omkring.
  const cand = [], seen = new Set();
  const add = h => {
    if (!h || !h.object || h.object === l3.planMesh) return;
    let o = h.object, ri = null;
    if (o.userData.l3bMain) o = o.userData.l3bMain;
    if (o.userData.l3b && typeof l3bsFromHit === "function") { const x = l3bsFromHit(h); if (!x) return; ri = x.ri; o = x.mesh; }
    const k = o.uuid + ":" + ri;
    if (seen.has(k)) return; seen.add(k); cand.push([o, ri]);
    const pid = ri == null && typeof l3PlaceIdOf === "function" ? l3PlaceIdOf(o) : null, grp = pid && l3.placeMeshes.get(pid); // detaljerat objekt (flera delar): alla delarnas kanter, så att yttersta hörnet finns med
    if (grp) grp.traverse(m => { if (m.isMesh && !m.userData.noHit && !m.userData.isSign && m !== o) { const k2 = m.uuid + ":null"; if (!seen.has(k2)) { seen.add(k2); cand.push([m, null]); } } });
  };
  hits.slice(0, 3).forEach(add);
  [[-9, 0], [9, 0], [0, -9], [0, 9]].forEach(([dx, dy]) => { const hs = l3Ray({ clientX: e.clientX + dx, clientY: e.clientY + dy }, l3Surfaces(exclude)); add(hs[0]); });
  if (!cand.length) return null;
  const ray = l3MouseRay(e), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), onSeg = new THREE.Vector3();
  let best = null;
  let curObj = null;
  const consider = (d, p, kind, lim, pri, seg) => { if (d < lim && (!best || pri < best.pri || (pri === best.pri && d < best.d))) best = { d, p: p.clone(), kind, pri, seg: seg ? [seg[0].clone(), seg[1].clone()] : null, obj: curObj }; };
  for (const [o, ri] of cand) {
    curObj = o;
    const E = l3ObjEdges(o, ri); if (!E) continue;
    o.updateMatrixWorld();
    const M = o.matrixWorld;
    for (let i = 0; i < E.length; i += 6) {
      v0.set(E[i], E[i + 1], E[i + 2]).applyMatrix4(M); v1.set(E[i + 3], E[i + 4], E[i + 5]).applyMatrix4(M);
      if (typeof l3NotClipped === "function" && !l3NotClipped(v0) && !l3NotClipped(v1)) continue;
      if (S.end) [v0, v1].forEach(v => { const s = l3ToScreen(v); if (!s.behind) consider(Math.hypot(s.x - mx, s.y - my), v, "end", 14, 0); });
      if (S.mid) { const m = v0.clone().add(v1).multiplyScalar(0.5), s = l3ToScreen(m); if (!s.behind) consider(Math.hypot(s.x - mx, s.y - my), m, "mid", 12, 1); }
      if (S.edge) {
        ray.distanceSqToSegment(v0, v1, null, onSeg);
        const s = l3ToScreen(onSeg);
        if (!s.behind) consider(Math.hypot(s.x - mx, s.y - my), onSeg, "edge", 10, 2, [v0, v1]);
      }
    }
  }
  return best ? { point: best.p, kind: best.kind, seg: best.seg, obj: best.obj } : null;
}

function l3SnapRaw(e, exclude) {
  const r = l3Rect(), mx = e.clientX - r.left, my = e.clientY - r.top, S = l3Snaps();
  const hits = l3Ray(e, l3Surfaces(exclude));
  // Punktmolnet (lagesplan-3dpc.js): punkten används när den ligger framför ytan/kanten.
  const pc = S.pc !== false && typeof l3pcPick === "function" ? l3pcPick(e) : null;
  const camD = p => l3.camera.position.distanceTo(p);
  // Objektens riktiga kanter först (hörn > mittpunkt > längs kanten); annars som förut.
  const es = l3EdgeSnap(e, S, hits, mx, my, exclude);
  if (pc && (!es || pc.distance < camD(es.point) - 0.05) && (!hits.length || pc.distance < hits[0].distance - 0.02)) return { point: pc.point, kind: "pc", placeId: null };
  // Objektet vars kant/hörn punkten fäste mot (kan vara ett grannobjekt intill markören).
  if (es) { const pid = (es.obj && l3PlaceIdOf(es.obj)) || (hits[0] ? l3PlaceIdOf(hits[0].object) : null); const { obj, ...rest } = es; return { ...rest, placeId: pid }; }
  if (hits.length) {
    const h = hits[0], o = h.object, pos = o.geometry.getAttribute("position");
    const placeId = l3PlaceIdOf(o);
    if (h.face && pos) {
      const W = i => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const vs = [W(h.face.a), W(h.face.b), W(h.face.c)], sc = vs.map(l3ToScreen);
      let best = null;
      if (S.end) vs.forEach((v, i) => { const d = Math.hypot(sc[i].x - mx, sc[i].y - my); if (d < 14 && (!best || d < best.d)) best = { d, p: v, kind: "end" }; });
      if (!best && (S.mid || S.edge)) {
        // Kanter – utom triangelns längsta (oftast diagonalen i en rektangel, ingen riktig kant).
        const E = [[0, 1], [1, 2], [2, 0]];
        const len = E.map(([a, b]) => vs[a].distanceTo(vs[b])), skip = len.indexOf(Math.max(...len));
        E.forEach(([a, b], k) => {
          if (k === skip && o !== l3.planMesh) return;
          const m = vs[a].clone().add(vs[b]).multiplyScalar(0.5), ms = l3ToScreen(m), dm = Math.hypot(ms.x - mx, ms.y - my);
          if (S.mid && dm < 12 && (!best || best.kind !== "mid" || dm < best.d)) best = { d: dm, p: m, kind: "mid" };
          if ((best && best.kind === "mid") || !S.edge) return;
          const ax = sc[b].x - sc[a].x, ay = sc[b].y - sc[a].y, l2 = ax * ax + ay * ay;
          if (!l2) return;
          const t = Math.max(0, Math.min(1, ((mx - sc[a].x) * ax + (my - sc[a].y) * ay) / l2));
          const d = Math.hypot(sc[a].x + ax * t - mx, sc[a].y + ay * t - my);
          if (d < 8 && (!best || d < best.d)) best = { d, p: vs[a].clone().lerp(vs[b], t), kind: "edge" };
        });
      }
      if (best) return { point: best.p, kind: best.kind, placeId };
    }
    // Ingen fästpunkt i 3D: DXF-linjerna i andra hand (Victor 2026-10-10: "snappa mot dxferna också men 3d i förstahand").
    const dx = typeof l3sDxfSnap === "function" ? l3sDxfSnap(e, S) : null;
    if (dx) return dx;
    return { point: h.point.clone(), kind: o === l3.planMesh ? "ground" : "face", placeId };
  }
  const dx = typeof l3sDxfSnap === "function" ? l3sDxfSnap(e, S) : null;
  if (dx) return dx;
  const ray = l3MouseRay(e), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -l3GroundZ()), p = new THREE.Vector3();
  return ray.intersectPlane(pl, p) ? { point: p, kind: "ground", placeId: null } : null;
}
/* Närmaste punkt på axeln genom base (riktning v) till markörens stråle. */
function l3AxisPoint(e, base, key) {
  const ray = l3MouseRay(e), v = new THREE.Vector3(...L3_AX[key].v), d = ray.direction;
  const w0 = base.clone().sub(ray.origin), b = v.dot(d), dd = v.dot(w0), ee = d.dot(w0), den = 1 - b * b;
  if (Math.abs(den) < 1e-9) return null;
  return base.clone().add(v.multiplyScalar((b * ee - dd) / den));
}
/* Målpunkt från base: låst axel, fästpunkt eller axel som markören ligger längs. */
function l3Target(e, base, exclude) {
  const s = l3Snap(e, exclude), r = l3Rect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  if (l3t.lock) {
    const v = new THREE.Vector3(...L3_AX[l3t.lock].v);
    const p = s && (s.kind === "end" || s.kind === "mid") ? base.clone().add(v.multiplyScalar(s.point.clone().sub(base).dot(v))) : l3AxisPoint(e, base, l3t.lock);
    return p ? { point: p, kind: "axis", axis: l3t.lock, locked: true } : s;
  }
  // Mät med Skift: riktningen hoppar 5° åt gången (Victor 2026-10-10).
  if (e.shiftKey && l3.tool === "measure" && typeof l3mShiftSnap === "function") return l3mShiftSnap(base, s);
  const S = l3Snaps();
  // Vinkelrätt (Victor 2026-10-10: "mäta … över objekt kortaste vägen"): på en kant fäster punkten i
  // fotpunkten – där linjen från baspunkten möter kanten i rät vinkel – när markören är i närheten.
  if (S.perp && s && s.seg && base) {
    const [a, b] = s.seg, ab = b.clone().sub(a), L2 = ab.lengthSq();
    if (L2 > 1e-10) {
      const t = Math.max(0, Math.min(1, base.clone().sub(a).dot(ab) / L2)), foot = a.clone().addScaledVector(ab, t), q = l3ToScreen(foot);
      if (t > 0 && t < 1 && !q.behind && Math.hypot(q.x - mx, q.y - my) < 40 && foot.distanceTo(base) > 1e-4) return { point: foot, kind: "perp" };
    }
  }
  if (S.ortho && s) {
    // Orto: bara längs X, Y eller Z från baspunkten (den riktning som ligger närmast).
    const d = s.point.clone().sub(base), k = ["x", "y", "z"].reduce((a, b) => Math.abs(d[b]) > Math.abs(d[a]) ? b : a, "x");
    if (d.length() < 1e-6) return s;
    const v = new THREE.Vector3(...L3_AX[k].v);
    return { point: base.clone().add(v.multiplyScalar(d[k])), kind: "axis", axis: k, ortho: true };
  }
  if (!s || s.kind === "end" || s.kind === "mid" || !S.axis) return s;
  let best = null;
  Object.keys(L3_AX).forEach(k => {
    const p = l3AxisPoint(e, base, k); if (!p) return;
    const q = l3ToScreen(p), d = Math.hypot(q.x - mx, q.y - my);
    if (d < 10 && p.distanceTo(base) > 0.01 && (!best || d < best.d)) best = { d, point: p, kind: "axis", axis: k };
  });
  return best || s;
}

// ---------------------------------------------------------------------
// Visning: fästmarkör, gummiband, gradskiva, VCB
// ---------------------------------------------------------------------
function l3ShowMarker(s) {
  const m = l3t.marker;
  l3.lastSnap = s ? s.point.clone() : null;
  if (!s) { m.style.display = "none"; return; }
  const q = l3ToScreen(s.point);
  const [txt0, col] = s.kind === "axis" ? [L3_AX[s.axis].name + (s.locked ? " (låst)" : s.ortho ? " (orto)" : ""), L3_AX[s.axis].col] : s.kind === "deg5" ? [`${s.deg}° (Skift)`, "#7c3aed"] : (s.label ? [s.label, (L3_SNAP[s.kind] || ["", "#111"])[1]] : (L3_SNAP[s.kind] || ["", "#111"]));
  const txt = s.dxf ? `${txt0} (DXF)` : txt0;
  m.style.display = "block"; m.style.left = q.x + "px"; m.style.top = q.y + "px";
  m.style.setProperty("--c", col);
  m.innerHTML = `<i class="${s.kind}"></i><span>${txt}</span>`;
}
function l3TmpLine(a, b, color, dashed, group) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const mat = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.4, gapSize: 0.25, depthTest: false }) : new THREE.LineBasicMaterial({ color, depthTest: false });
  const l = new THREE.Line(g, mat); if (dashed) l.computeLineDistances(); l.renderOrder = 10;
  (group || l3.groups.tmp).add(l); return l;
}
function l3Dot(p, color, group) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.03, l3PxSize(p) * 4), 12, 8), new THREE.MeshBasicMaterial({ color, depthTest: false }));
  s.position.copy(p); s.renderOrder = 11; (group || l3.groups.tmp).add(s); return s;
}
function l3Protractor(c, r) {
  const pts = [];
  for (let i = 0; i <= 64; i++) { const t = i / 64 * Math.PI * 2; pts.push(new THREE.Vector3(c.x + r * Math.cos(t), c.y + r * Math.sin(t), c.z)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2563eb, depthTest: false }));
  l.renderOrder = 10; l3.groups.tmp.add(l);
}
function l3ShowVcb(label, value) {
  const el = l3t.vcbEl;
  if (!label) { el.style.display = "none"; return; }
  el.style.display = "block";
  el.innerHTML = `<span>${label}</span><b>${l3t.vcb ? escHtml(l3t.vcb) + "<u>|</u>" : value}</b>`;
}
const l3Fmt = (v, d = 2) => Number(v).toLocaleString("sv-SE", { maximumFractionDigits: d, minimumFractionDigits: 0 });
function l3PlaceMeasLabel() {
  const el = l3t.measEl;
  if (!el || !l3 || !l3.measLabel) { if (el) el.style.display = "none"; return; }
  const q = l3ToScreen(l3.measLabel.at);
  el.style.display = q.behind ? "none" : "block"; el.style.left = q.x + "px"; el.style.top = q.y + "px";
  el.textContent = l3.measLabel.text;
}

// ---------------------------------------------------------------------
// Förhandsvisning (utan att ändra placeringarna förrän man trycker)
// ---------------------------------------------------------------------
function l3GrabAll(ids) {
  return ids.map(id => { const g = l3.placeMeshes.get(id); return g ? { id, g, pos: g.position.clone(), rot: g.rotation.z } : null; }).filter(Boolean);
}
function l3Preview(objs, { C = null, deg = 0, delta = null } = {}) {
  (objs || []).forEach(o => {
    const p = o.pos.clone();
    if (C && deg) { const t = deg * Math.PI / 180, dx = p.x - C.x, dy = p.y - C.y; p.x = C.x + dx * Math.cos(t) - dy * Math.sin(t); p.y = C.y + dx * Math.sin(t) + dy * Math.cos(t); }
    if (delta) p.add(delta);
    o.g.position.copy(p); o.g.rotation.z = o.rot + deg * Math.PI / 180;
  });
  l3.groups.sel.children.forEach(h => h.update && h.update());
}
function l3Restore(objs) { (objs || []).forEach(o => { if (o.g) { o.g.position.copy(o.pos); o.g.rotation.z = o.rot; } }); }
/* Under ett pågående verktygssteg tonas panelerna ned och släpper igenom tryck. */
function l3Busy(on) { ["v3Side", "v3Info"].forEach(id => { const el = document.getElementById(id); if (el) el.classList.toggle("v3-busy", !!on); }); }
function l3ToolCancel() {
  if (typeof l3dToolCancel === "function") l3dToolCancel(); // Flytta/Vrid i DXF-redigeringen
  if (l3t.volPick || document.getElementById("v3VolDlg")) { const d = document.getElementById("v3VolDlg"); if (d) d.remove(); l3t.volPick = null; }
  l3Busy(false);
  if (l3t.objs) l3Restore(l3t.objs);
  l3t = { ...l3t, step: 0, lock: null, vcb: "", last: null, objs: null, base: null, C: null, R: null, A1: null, A2: null, B1: null, M1: null, mp: null };
  if (l3 && l3.groups) { l3Clear(l3.groups.tmp); l3.groups.sel.children.forEach(h => h.update && h.update()); }
  if (l3t.marker) l3ShowMarker(null);
  if (l3t.vcbEl) l3ShowVcb(null);
  if (l3) l3Render();
}
/* Ändringen genomförs på placeringarna (meter i modellens system) och ritas om – ett steg i ångra. */
function l3Commit(fn) {
  const objs = l3t.objs || [];
  let list = objs.map(o => placements.find(x => x.id === o.id)).filter(Boolean);
  if (!list.length) return;
  if (list.some(p => p.locked)) { l3Restore(objs); l3LockWarn(list); list = list.filter(p => !p.locked); if (!list.length) { if (typeof l3ToolCancel === "function") l3ToolCancel(); return; } }
  l3Restore(objs);
  placeSnapshot();
  list.forEach(p => { fn(p); placeTouch(p); l3RebuildOne(p); });
  l3Changed();
  if (typeof l3RenderSide === "function") { const s = document.getElementById("v3Side"); if (s) s.dataset.id = ""; l3RenderSide(); }
}
const l3Ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const l3Norm = d => { d = ((d + 180) % 360 + 360) % 360 - 180; return Math.abs(d + 180) < 1e-9 ? 180 : d; };
/* Vilka objekt verktyget gäller: tryckt objekt (markeras om det inte redan är markerat) eller markeringen. */
function l3ToolTargets(s, e) {
  if (s && s.placeId && !l3.sel.has(s.placeId)) l3SelectIds(e && e.shiftKey ? [...l3.sel, s.placeId] : [s.placeId]);
  return [...l3.sel];
}

// ---------------------------------------------------------------------
// Hovring och tryck per verktyg
// ---------------------------------------------------------------------
function l3ToolHover(e) {
  l3Clear(l3.groups.tmp);
  if (typeof l3dwOn === "function" && l3dwOn() && l3dwHover(e)) { l3Render(); return; } // Rita / Modellera
  if (typeof l3dToolHover === "function" && l3dToolHover(e)) { l3Render(); return; }
  if (typeof l3mxHover === "function" && l3mxHover(e)) { l3Render(); return; } // 3-axlig laser och Profil
  const t = l3.tool, st = l3t.step;
  if (l3.addType || l3.vPick || l3.clipPick) { l3ShowMarker(l3Snap(e)); l3Render(); return; }
  if (l3.dlgPick) {
    const s = l3Snap(e); l3ShowMarker(s);
    const pts = l3.dlgPick.pts;
    if (s && pts.length) l3TmpLine(pts[pts.length - 1], s.point, "#7c3aed", true);
    l3Render(); return;
  }
  const ex = l3t.objs ? new Set(l3t.objs.map(o => o.id)) : undefined;
  if (t === "move") {
    if (st === 0) { l3ShowMarker(l3Snap(e)); l3ShowVcb("Avstånd", ""); }
    else {
      const s = l3Target(e, l3t.base, ex);
      l3ShowMarker(s);
      if (!s) return;
      l3t.last = s.point.clone();
      const delta = s.point.clone().sub(l3t.base);
      l3Preview(l3t.objs, { delta });
      l3TmpLine(l3t.base, s.point, s.kind === "axis" ? L3_AX[s.axis].col : "#111827", s.kind !== "axis");
      l3ShowVcb("Avstånd", l3Fmt(delta.length()) + " m");
    }
  } else if (t === "measure" && l3Prefs().measure === "smart") {
    l3ShowMarker(null); // Smart mått: trycket gäller hela objektet, ingen fästpunkt
    } else if (t === "measure" && (l3t.volPick || l3Prefs().measure === "point")) {
    const s = l3Snap(e); l3ShowMarker(s);
    if (s && l3t.volPick) { const h = s.point.z - l3t.volPick.z0; l3ShowVcb("Höjd", l3Fmt(h) + " m · " + l3Fmt(Math.abs(l3t.volPick.area * h)) + " m³"); }
    if (s && !l3t.volPick) l3ShowVcb("Z", l3Fmt(s.point.z + l3.O[2], 2) + " m");
  } else if (t === "measure" && !["dist", "quick", "slope"].includes(l3Prefs().measure || "dist")) {
    const mp = l3t.mp || [], s = mp.length ? l3Target(e, mp[mp.length - 1]) : l3Snap(e);
    l3ShowMarker(s);
    if (s) {
      const all = [...mp, s.point];
      for (let i = 1; i < all.length; i++) l3TmpLine(all[i - 1], all[i], "#dc2626", false);
      if ((l3Prefs().measure === "area" || l3Prefs().measure === "volume") && all.length >= 3) l3TmpLine(all[all.length - 1], all[0], "#dc2626", true);
      if (l3Prefs().measure === "angle" && mp.length === 2) l3ShowVcb("Vinkel", l3Fmt(l3Angle3(mp[0], mp[1], s.point), 1) + "°");
      if ((l3Prefs().measure === "area" || l3Prefs().measure === "volume") && all.length >= 3) l3ShowVcb(l3Prefs().measure === "volume" ? "Basyta" : "Yta", l3Fmt(l3PolyArea(all).area) + " m²");
      if (l3Prefs().measure === "poly" && all.length >= 2) l3ShowVcb("Längd", l3Fmt(l3PathLen(all)) + " m");
      if (typeof l3mSegLabelsClear === "function") { l3mSegLabelsClear("live:seg"); if (l3Prefs().measure === "poly" && all.length >= 3) { l3mSegLabels(all, "live:seg", false); l3mPlaceLabels(); } }
    }
  } else if (t === "measure") {
    const s = st === 1 ? l3Target(e, l3t.M1) : l3Snap(e);
    l3ShowMarker(s);
    if (st === 1 && s) {
      l3t.last = s.point.clone();
      l3TmpLine(l3t.M1, s.point, s.kind === "axis" ? L3_AX[s.axis].col : "#dc2626", false);
      l3ShowVcb("Avstånd", l3Fmt(l3t.M1.distanceTo(s.point)) + " m");
    } else l3ShowVcb("Avstånd", "");
  } else if (t === "rotate") {
    if (st === 0) { const s = l3Snap(e); l3ShowMarker(s); if (s) l3Protractor(s.point, l3ProtR(s.point)); l3ShowVcb("Vinkel", ""); }
    else {
      const s = l3Snap(e, ex); l3ShowMarker(s);
      const P = l3OnPlane(e, s, l3t.C);
      l3Protractor(l3t.C, l3ProtR(l3t.C));
      if (!P) return;
      if (st === 1) { l3TmpLine(l3t.C, P, "#111827", true); return; }
      const deg = l3SnapAngle(l3Norm(l3Ang(l3t.C, P) - l3Ang(l3t.C, l3t.R)), s);
      l3t.last = deg;
      l3TmpLine(l3t.C, l3t.R, "#111827", true); l3TmpLine(l3t.C, P, "#2563eb", false);
      l3Preview(l3t.objs, { C: l3t.C, deg });
      l3ShowVcb("Vinkel", l3Fmt(deg, 1) + "°");
    }
  } else if (t === "align") {
    const s = l3Snap(e, st >= 2 ? ex : undefined); l3ShowMarker(s);
    if (!s) return;
    if (st === 1) l3TmpLine(l3t.A1, s.point, "#dc2626", false);
    if (st === 2) l3Preview(l3t.objs, { delta: s.point.clone().sub(l3t.A1) });
    if (st === 3) {
      const deg = l3Norm(l3Ang(l3t.B1, s.point) - l3Ang(l3t.A1, l3t.A2));
      l3t.last = deg;
      l3Preview(l3t.objs, { C: l3t.A1, deg, delta: l3t.B1.clone().sub(l3t.A1) });
      l3TmpLine(l3t.B1, s.point, "#dc2626", false);
    }
  }
  l3Render();
}
const l3ProtR = c => Math.max(0.5, l3PxSize(c) * 70);
/* Punkten i vridplanet (horisontellt genom vridpunkten). */
function l3OnPlane(e, s, C) {
  if (s && (s.kind === "end" || s.kind === "mid")) return new THREE.Vector3(s.point.x, s.point.y, C.z);
  const p = new THREE.Vector3();
  return l3MouseRay(e).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -C.z), p) ? p : (s ? new THREE.Vector3(s.point.x, s.point.y, C.z) : null);
}
/* Fäster var 15:e grad när man är nära (inte när man siktar på en fästpunkt). */
function l3SnapAngle(deg, s) {
  if (s && (s.kind === "end" || s.kind === "mid")) return Math.round(deg * 10) / 10;
  const r = Math.round(deg / 15) * 15;
  return Math.abs(deg - r) < 3 ? r : Math.round(deg * 10) / 10;
}

/* Tryck med ett verktyg. true = hanterat. */
function l3ToolTap(e) {
  if (typeof l3dToolTap === "function" && l3dToolTap(e)) return true; // DXF-redigering: Flytta/Vrid gäller linjerna
  if (typeof l3roadTap === "function" && l3roadTap(e)) return true; // Byggväg: panelen är öppen
  if (typeof l3swTap === "function" && l3swTap(e)) return true; // Stödmur: panelen är öppen
  if (typeof l3glowTap === "function" && l3glowTap(e)) return true; // Lysande stråk: panelen är öppen
  if (typeof l3volTap === "function" && l3volTap(e)) return true; // Volym: nivå från en punkt / panelen är öppen
  if (typeof l3dwOn === "function" && l3dwOn() && l3dwTap(e)) return true; // Rita / Modellera
  const t = l3.tool, st = l3t.step;
  // Volym: höjden från en yta i modellen (efter att basytan ritats).
  if (t === "measure" && l3t.volPick) { const s = l3Snap(e); if (s) l3VolFinish(l3t.volPick, s.point.z - l3t.volPick.z0, true); return true; }
  if (typeof l3mxClick === "function" && l3mxClick(e)) return true; // 3-axlig laser och Profil
  // Smart (Victor 2026-10-13): bredd, höjd och volym på objektet med ett tryck.
  if (t === "measure" && l3Prefs().measure === "smart") { if (typeof l3SmartMeasure === "function") l3SmartMeasure(e); return true; }
  // Punkt (Victor 2026-10-10: "alternativet Punkt som ger mig xyz").
  if (t === "measure" && l3Prefs().measure === "point") {
    const s = l3Snap(e); if (!s) return true;
    const P = s.point, X = P.x + l3.O[0], Y = P.y + l3.O[1], Z = P.z + l3.O[2], f = v => l3Fmt(v, 2);
    l3Status(`Punkt X ${f(X)} m · Y ${f(Y)} m · Z ${f(Z)} m. Tryck en ny punkt för att mäta igen.`);
    if (typeof l3mAdd === "function") l3mAdd("point", [P.clone()], `X ${f(X)} m | Y ${f(Y)} m | Z ${f(Z)} m`, typeof l3mObjAt === "function" ? [l3mObjAt(e)] : []);
    return true;
  }
  if (t === "measure" && !["dist", "quick", "slope"].includes(l3Prefs().measure || "dist")) {
    const mode = l3Prefs().measure, mp = l3t.mp || (l3t.mp = []);
    const s = mp.length ? l3Target(e, mp[mp.length - 1]) : l3Snap(e);
    if (!s) return true;
    if (!mp.length) { l3ClearMeasure(); l3Busy(true); l3t.mpObjs = []; }
    // Yta: tryck på första punkten igen = klar.
    if ((mode === "area" || mode === "volume") && mp.length >= 3) { const a = l3ToScreen(mp[0]), b = l3ToScreen(s.point); if (Math.hypot(a.x - b.x, a.y - b.y) < 12) { mode === "volume" ? l3VolBase() : l3FinishArea(); return true; } }
    // Polylinje: tryck på sista punkten igen = klar.
    if ((mode === "poly" || mode === "road" || mode === "wall" || mode === "bygg" || mode === "glow") && mp.length >= 2) { const a = l3ToScreen(mp[mp.length - 1]), b = l3ToScreen(s.point); if (Math.hypot(a.x - b.x, a.y - b.y) < 12) { mode === "road" ? l3roadStart() : mode === "glow" ? l3glowStart() : mode === "wall" ? l3swStart() : l3FinishPoly(); return true; } }
    mp.push(s.point.clone()); l3Dot(s.point, 0xdc2626, l3.groups.meas);
    if (typeof l3mObjAt === "function") (l3t.mpObjs || (l3t.mpObjs = [])).push(l3mObjAt(e));
    if (mp.length > 1) l3TmpLine(mp[mp.length - 2], mp[mp.length - 1], "#dc2626", false, l3.groups.meas);
    if (mode === "angle" && mp.length === 3) {
      const ang = l3Angle3(mp[0], mp[1], mp[2]);
      l3.measLabel = { at: mp[1].clone(), text: `${l3Fmt(ang, 1)}°` }; l3PlaceMeasLabel();
      l3Status(`Vinkel ${l3Fmt(ang, 2)}° (vågrätt ${l3Fmt(l3Angle3(...mp.map(p => new THREE.Vector3(p.x, p.y, 0))), 2)}°). Tryck en ny punkt för att mäta igen.`);
      l3t.mp = null; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp);
      if (typeof l3mAdd === "function") { l3mAdd("angle", mp, `${l3Fmt(ang, 1)}°`, l3t.mpObjs); l3ClearMeasure(); } // ligger kvar
    } else l3Status(mode === "angle" ? (mp.length === 1 ? "Tryck på vinkelns spets (hörnet)." : "Tryck på den andra punkten.") : (mode === "poly" || mode === "road" || mode === "wall" || mode === "bygg" || mode === "glow") ? `${mp.length} punkter${mp.length > 1 ? `, ${l3Fmt(l3PathLen(mp))} m` : ""}. Fortsätt – avsluta med Enter eller tryck på sista punkten igen.` : `${mp.length} hörn. Fortsätt – avsluta med Enter eller tryck på första punkten.`);
    l3Render();
    return true;
  }
  if (t === "measure") {
    const s = st === 1 ? l3Target(e, l3t.M1) : l3Snap(e);
    if (!s) return true;
    if (st === 0) { l3ClearMeasure(); l3t.mObjs = typeof l3mObjAt === "function" ? [l3mObjAt(e)] : []; l3t.M1 = s.point.clone(); l3t.step = 1; l3Busy(true); l3Dot(l3t.M1, 0xdc2626, l3.groups.meas); l3Status("Mät: tryck på andra punkten. Piltangenter låser axel."); l3Render(); return true; }
    if (typeof l3mObjAt === "function") l3t.mObjs = [...(l3t.mObjs || []).slice(0, 1), l3mObjAt(e)];
    l3MeasureTo(s.point.clone());
    return true;
  }
  if (t === "move") {
    if (st === 0) {
      const s = l3Snap(e);
      if (!s) return true;
      const ids = l3ToolTargets(s, e);
      if (!ids.length) { l3Status("Tryck på ett etableringsobjekt (eller markera först) – den punkten är det som flyttas."); return true; }
      l3t.objs = l3GrabAll(ids); l3t.base = s.point.clone(); l3t.step = 1; l3t.vcb = ""; l3t.lock = null; l3Busy(true);
      l3Status(`Tryck dit punkten ska${ids.length > 1 ? ` (${ids.length} objekt flyttas)` : ""}. Piltangenter låser axel (→ röd, ← grön, ↑ blå, ↓ släpp). Skriv ett avstånd + Enter. Esc avbryter.`);
      return true;
    }
    const s = l3Target(e, l3t.base, new Set(l3t.objs.map(o => o.id)));
    if (s) l3MoveTo(s.point);
    return true;
  }
  if (t === "rotate") {
    if (st === 0) {
      const s = l3Snap(e);
      if (!s) return true;
      const ids = l3.sel.size ? [...l3.sel] : l3ToolTargets(s, e);
      if (!ids.length) { l3Status("Tryck på objektet som ska vridas, eller markera det först."); return true; }
      l3t.objs = l3GrabAll(ids); l3t.C = s.point.clone(); l3t.step = 1; l3Busy(true);
      l3Status("Tryck en punkt som visar utgångsriktningen (t.ex. längs objektets kant).");
      return true;
    }
    const s = l3Snap(e, new Set(l3t.objs.map(o => o.id))), P = l3OnPlane(e, s, l3t.C);
    if (!P) return true;
    if (st === 1) {
      if (Math.hypot(P.x - l3t.C.x, P.y - l3t.C.y) < 0.01) return true;
      l3t.R = P; l3t.step = 2; l3t.vcb = "";
      l3Status("Tryck den nya riktningen. Fäster var 15:e grad – eller skriv en vinkel (minus = medurs) och tryck Enter.");
      return true;
    }
    l3RotateBy(l3SnapAngle(l3Norm(l3Ang(l3t.C, P) - l3Ang(l3t.C, l3t.R)), s));
    return true;
  }
  if (t === "align") {
    const s = l3Snap(e, st >= 2 && l3t.objs ? new Set(l3t.objs.map(o => o.id)) : undefined);
    if (!s) return true;
    if (st === 0) {
      const id = s.placeId || (l3.sel.size === 1 ? [...l3.sel][0] : null);
      if (!id) { l3Status("Tryck på en punkt på etableringsobjektets kant."); return true; }
      l3SelectIds([id]); l3t.objs = l3GrabAll([id]); l3t.A1 = s.point.clone(); l3t.step = 1; l3Busy(true);
      l3Status("Tryck en andra punkt längs samma kant på objektet.");
    } else if (st === 1) {
      if (Math.hypot(s.point.x - l3t.A1.x, s.point.y - l3t.A1.y) < 0.01) return true;
      l3t.A2 = s.point.clone(); l3t.step = 2;
      l3Status("Tryck första punkten på kanten objektet ska ligga mot (dit första punkten hamnar).");
    } else if (st === 2) {
      l3t.B1 = s.point.clone(); l3t.step = 3;
      l3Status("Tryck en andra punkt längs den kanten – objektet vrids så att kanterna blir parallella.");
    } else {
      if (Math.hypot(s.point.x - l3t.B1.x, s.point.y - l3t.B1.y) < 0.01) return true;
      const deg = l3Norm(l3Ang(l3t.B1, s.point) - l3Ang(l3t.A1, l3t.A2)), A1 = l3t.A1, d = l3t.B1.clone().sub(A1);
      l3Commit(p => { placeRotateAbout(p, A1.x + l3.O[0], A1.y + l3.O[1], Math.round(deg * 10) / 10); placeShift(p, d.x, d.y, d.z); });
      l3Status(`Riktat: vridet ${l3Fmt(deg, 1)}° och flyttat ${l3Fmt(d.length())} m. Tryck för att rikta igen.`);
      l3ToolCancel();
    }
    return true;
  }
  return false;
}
function l3Angle3(a, v, b) {
  const p = a.clone().sub(v), q = b.clone().sub(v), d = p.length() * q.length();
  return d ? Math.acos(Math.max(-1, Math.min(1, p.dot(q) / d))) * 180 / Math.PI : 0;
}
/* Yta i plan (vågrätt) och omkrets för en polygon. */
function l3PolyArea(pts) {
  let a = 0, per = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; per += Math.hypot(q.x - p.x, q.y - p.y); }
  return { area: Math.abs(a) / 2, per };
}
/* Volym (Victor 2026-10-10: "mäta volym … klickar ut med polyline ytan sedan … vilken höjd det är på
   volymen eller att jag kan klicka i modellen på en plan yta som den ska mäta till"). Basytan ritas som
   en yta; sedan frågar en ruta efter höjden (skriv den) – eller tryck på en yta, då blir höjden skillnaden
   mot basytans medelhöjd. Volymen = basytan i plan × höjden (en lodrät prisma). */
function l3VolBase() { if (typeof l3volStart === "function") l3volStart(); else l3VolBaseOld(); } // ny volym mot yta (lagesplan-3dvol.js)
/* Enkel höjdvolym: basytan × en höjd som skrivs eller tas från en yta (prisma). Nås från volympanelen. */
function l3VolBaseOld() {
  const mp = l3t.mp || [];
  if (mp.length < 3) { l3Status("Basytan behöver minst tre hörn."); return; }
  const z0 = mp.reduce((s, p) => s + p.z, 0) / mp.length, area = l3PolyArea(mp).area;
  l3t.mp = null; l3ShowVcb(null); l3Clear(l3.groups.tmp);
  l3TmpLine(mp[mp.length - 1], mp[0], "#dc2626", false, l3.groups.meas);
  const host = l3.renderer.domElement.parentElement;
  let d = document.getElementById("v3VolDlg"); if (d) d.remove();
  d = document.createElement("div"); d.id = "v3VolDlg"; d.className = "v3-pop v3-voldlg";
  d.innerHTML = `<b>Volym</b><div class="v3-voldlg-a">Basyta ${l3Fmt(area)} m² · ${mp.length} hörn</div>
    <label>Höjd <input type="text" inputmode="decimal" id="v3VolH" placeholder="t.ex. 2,5" /> m</label>
    <div class="v3-voldlg-r"><button type="button" class="primary" id="v3VolOk">Räkna volymen</button><button type="button" id="v3VolPick" title="Tryck sedan på en plan yta – höjden blir skillnaden mot basytan">Tryck på en yta i modellen…</button><button type="button" id="v3VolX">Avbryt</button></div>`;
  ["pointerdown", "click", "keydown"].forEach(t => d.addEventListener(t, ev => ev.stopPropagation()));
  host.appendChild(d);
  const st = { mp: mp.map(p => p.clone()), z0, area, objs: l3t.mpObjs };
  const inp = d.querySelector("#v3VolH"); inp.focus();
  const ok = () => { const h = Number(String(inp.value).replace(/\s/g, "").replace(",", ".")); if (!Number.isFinite(h) || !h) { inp.focus(); l3Status("Skriv höjden i meter (minus = nedåt).", true); return; } l3VolFinish(st, h); };
  d.querySelector("#v3VolOk").onclick = ok;
  inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === "Enter") ok(); if (ev.key === "Escape") l3VolCancel(); };
  d.querySelector("#v3VolPick").onclick = () => { d.remove(); l3t.volPick = st; l3Busy(true); l3Status("Tryck på den plana yta volymen ska gå till (uppåt eller nedåt). Esc avbryter."); };
  d.querySelector("#v3VolX").onclick = l3VolCancel;
  l3Busy(true);
  l3Status(`Basyta ${l3Fmt(area)} m². Skriv höjden eller tryck på en yta i modellen.`);
  l3Render();
}
function l3VolCancel() { const d = document.getElementById("v3VolDlg"); if (d) d.remove(); l3t.volPick = null; l3t.mp = null; l3Busy(false); l3ShowVcb(null); l3ClearMeasure(); l3Status(L3_MEAS_START.volume); }
function l3VolFinish(st, h, picked) {
  const d = document.getElementById("v3VolDlg"); if (d) d.remove();
  l3t.volPick = null; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp);
  if (Math.abs(h) < 1e-4) { l3Status("Höjden blev 0 – tryck på en yta som ligger högre eller lägre än basytan.", true); l3ClearMeasure(); return; }
  const vol = Math.abs(st.area * h);
  l3Status(`Volym ${l3Fmt(vol)} m³ · basyta ${l3Fmt(st.area)} m² · höjd ${l3Fmt(h)} m${picked ? " (till ytan du tryckte på)" : ""}. Tryck en ny punkt för att mäta igen.`);
  if (typeof l3mAdd === "function") { const m = l3mAdd("volume", st.mp, `${l3Fmt(vol)} m³`, st.objs); m.h = Math.round(h * 1000) / 1000; l3mDraw(); l3ClearMeasure(); }
}
/* Polylinje (Victor 2026-10-10: "polyline mått"): längden längs punkterna. */
function l3PathLen(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += pts[i].distanceTo(pts[i - 1]); return s; }
function l3FinishPoly() {
  const mp = l3t.mp || [];
  if (mp.length < 2) { l3Status("Polylinjen behöver minst två punkter."); return; }
  const len = l3PathLen(mp), hz = mp.reduce((s, p, i) => (i ? s + Math.hypot(p.x - mp[i - 1].x, p.y - mp[i - 1].y) : 0), 0);
  l3Status(`Polylinje ${l3Fmt(len)} m · vågrätt ${l3Fmt(hz)} m · ${mp.length} punkter. Tryck en ny punkt för att mäta igen.`);
  l3t.mp = null; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp); l3Render();
  if (typeof l3mAdd === "function") { l3mAdd("poly", mp, `${l3Fmt(len)} m`, l3t.mpObjs); l3ClearMeasure(); } // ligger kvar
}
function l3FinishArea() {
  const mp = l3t.mp || [];
  if (mp.length < 3) { l3Status("Ytan behöver minst tre hörn."); return; }
  l3TmpLine(mp[mp.length - 1], mp[0], "#dc2626", false, l3.groups.meas);
  const { area, per } = l3PolyArea(mp);
  const shape = new THREE.Shape(mp.map(p => new THREE.Vector2(p.x, p.y)));
  const zAvg = mp.reduce((s, p) => s + p.z, 0) / mp.length;
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  fill.position.z = zAvg + 0.02; l3.groups.meas.add(fill);
  const c = mp.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / mp.length);
  l3.measLabel = { at: c, text: `${l3Fmt(area)} m²` }; l3PlaceMeasLabel();
  l3Status(`Yta ${l3Fmt(area)} m² (i plan) · omkrets ${l3Fmt(per)} m · ${mp.length} hörn. Tryck en ny punkt för att mäta igen.`);
  l3t.mp = null; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp); l3Render();
  if (typeof l3mAdd === "function") { l3mAdd("area", mp, `${l3Fmt(area)} m²`, l3t.mpObjs); l3ClearMeasure(); } // ligger kvar
}
function l3MeasureTo(b) {
  const objs = l3t.mObjs || []; l3t.mObjs = null;
  const a = l3t.M1, d = a.distanceTo(b), hz = Math.hypot(b.x - a.x, b.y - a.y), dz = b.z - a.z;
  l3TmpLine(a, b, "#dc2626", false, l3.groups.meas); l3Dot(b, 0xdc2626, l3.groups.meas);
  l3.measLabel = { at: a.clone().add(b).multiplyScalar(0.5), text: `${l3Fmt(d)} m` };
  l3PlaceMeasLabel();
  const slope = l3Prefs().measure === "slope";
  if (slope) { const T = l3SlopeText(a, b); l3TmpLine(a, new THREE.Vector3(b.x, b.y, a.z), "#f59e0b", true, l3.groups.meas); l3TmpLine(new THREE.Vector3(b.x, b.y, a.z), b, "#f59e0b", true, l3.groups.meas); l3.measLabel = { at: a.clone().add(b).multiplyScalar(0.5), text: T.text }; l3PlaceMeasLabel(); l3Status(`Lutning ${T.text} · vågrätt ${l3Fmt(hz)} m · höjdskillnad ${l3Fmt(dz)} m (${dz >= 0 ? "stigande" : "fallande"} mot andra punkten). Tryck en ny punkt för att mäta igen.`); }
  else l3Status(`Avstånd ${l3Fmt(d)} m · vågrätt ${l3Fmt(hz)} m · höjdskillnad ${l3Fmt(dz)} m. Tryck en ny punkt för att mäta igen.`);
  const quick = l3Prefs().measure === "quick";   // Snabbmått: syns tills nästa tryck/Esc, sparas inte
  if (quick) { l3.measLabel = { at: a.clone().add(b).multiplyScalar(0.5), text: `${l3Fmt(d)} m  (↔ ${l3Fmt(hz)} · ↕ ${l3Fmt(dz)})` }; l3PlaceMeasLabel(); }
  l3t = { ...l3t, step: 0, M1: null, lock: null, vcb: "", last: null }; l3Busy(false); l3ShowVcb(null); l3Clear(l3.groups.tmp); l3Render();
  if (slope && typeof l3mAdd === "function") { l3mAdd("slope", [a, b], l3SlopeText(a, b).text, objs); l3ClearMeasure(); }
  else if (!quick && typeof l3mAdd === "function") { l3mAdd("dist", [a, b], `${l3Fmt(d)} m`, objs); l3ClearMeasure(); } // ligger kvar
}
/* Lutning mellan två punkter: grader, procent och förhållande 1:n (1 höjdenhet per n vågräta). Victor 2026-11-12. */
function l3SlopeInfo(a, b) { const hz = Math.hypot(b.x - a.x, b.y - a.y), dz = Math.abs(b.z - a.z), deg = hz < 1e-9 ? (dz < 1e-9 ? 0 : 90) : Math.atan(dz / hz) * 180 / Math.PI, pct = hz < 1e-9 ? Infinity : dz / hz * 100, n = dz < 1e-9 ? Infinity : hz / dz; return { hz, dz, deg, pct, n }; }
function l3SlopeText(a, b) { const s = l3SlopeInfo(a, b), pc = Number.isFinite(s.pct) ? l3Fmt(s.pct, 1) + " %" : "lodrätt", rt = Number.isFinite(s.n) ? "1:" + l3Fmt(s.n, 2) : "plant"; return { ...s, text: `${l3Fmt(s.deg, 1)}° · ${pc} · ${rt}` }; }
function l3MoveTo(T) {
  const d = T.clone().sub(l3t.base), n = (l3t.objs || []).length;
  if (l3t.copyMode) {
    const src = (l3t.objs || []).map(o => o.id);
    l3Restore(l3t.objs);
    placeSnapshot();
    const made = l3MakeCopies(src, [d]);
    l3.lastArray = { src, d: d.clone(), made };
    l3SelectIds(made); l3Changed();
    l3Status(`${made.length} ${made.length === 1 ? "kopia" : "kopior"} ${l3Fmt(d.length())} m bort. Skriv *5 + Enter för 5 kopior i rad, eller /5 för 5 jämnt fördelade fram till punkten.`);
    l3ToolCancel(); return;
  }
  l3Commit(p => placeShift(p, d.x, d.y, d.z));
  l3Status(`Flyttat ${n > 1 ? n + " objekt " : ""}${l3Fmt(d.length())} m (X ${l3Fmt(d.x)}, Y ${l3Fmt(d.y)}, höjd ${l3Fmt(d.z)}). Tryck en ny punkt för att flytta igen.`);
  l3ToolCancel();
}
/* Kopior av src förskjutna med varje vektor i offs (meter, scenens system). Returnerar de nya id:na. */
function l3MakeCopies(src, offs) {
  const made = [];
  offs.forEach(o => src.forEach(id => {
    const p = placements.find(x => x.id === id); if (!p) return;
    const c = JSON.parse(JSON.stringify(p)); delete c.locked;
    Object.assign(c, { id: ghNewId(), created_at: new Date().toISOString(), by: settings.userName || null });
    delete c.ifc_at;
    c.name = placeNextName(p.name);
    placeShift(c, o.x, o.y, o.z); placements.push(c); placeTouch(c); l3AddPlacementMesh(c); made.push(c.id);
  }));
  return made;
}
/* *N = N kopior i rad med samma avstånd, /N = N kopior jämnt fördelade fram till punkten (som i SketchUp). */
function l3ArrayRepeat(op, n) {
  const A = l3.lastArray;
  if (!A || !(n >= 1) || n > 200) { l3Status("Skriv t.ex. *5 eller /5 (högst 200)."); return; }
  placeSnapshot();
  const del = new Set(A.made);
  placements = placements.filter(p => !del.has(p.id));
  del.forEach(id => { placeDeleted.add(id); placeDirty.delete(id); const g = l3.placeMeshes.get(id); if (g) l3.groups.places.remove(g); l3.placeMeshes.delete(id); });
  const offs = Array.from({ length: n }, (_, i) => A.d.clone().multiplyScalar(op === "/" ? (i + 1) / n : i + 1));
  A.made = l3MakeCopies(A.src, offs);
  placeScheduleSave(); l3SelectIds(A.made); l3Changed();
  l3Status(op === "/" ? `${n} kopior jämnt fördelade (${l3Fmt(A.d.length() / n)} m isär).` : `${n} kopior i rad (${l3Fmt(A.d.length())} m isär).`);
}
function l3RotateBy(deg) {
  const C = l3t.C;
  l3Commit(p => placeRotateAbout(p, C.x + l3.O[0], C.y + l3.O[1], deg));
  l3Status(`Vridet ${l3Fmt(deg, 1)}°. Tryck en ny vridpunkt för att vrida igen.`);
  l3ToolCancel();
}

/* Tangenter: verktyg (V M Q A T), axellås (pilar), mått (siffror + Enter), Esc. true = hanterat. */
function l3ToolKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const k = e.key, typing = l3.tool !== "select" && l3t.step > 0;
  const label = l3.tool === "rotate" ? "Vinkel" : "Avstånd (eller dx;dy;dz)";
  // Efter en kopia med Flytta: *N eller /N + Enter.
  if (l3.tool === "move" && l3t.step === 0 && l3.lastArray && ((!l3t.vcb && /^[*x/]$/.test(k)) || (l3t.vcb && /^[0-9]$/.test(k)))) { l3t.vcb += k; l3ShowVcb("Kopior", ""); e.preventDefault(); return true; }
  if (l3.tool === "move" && l3t.step === 0 && l3t.vcb && k === "Enter") {
    const m = /^([*x/])(\d+)$/.exec(l3t.vcb); l3t.vcb = ""; l3ShowVcb(null); e.preventDefault();
    if (m) l3ArrayRepeat(m[1] === "x" ? "*" : m[1], Number(m[2])); return true;
  }
  if (l3.tool === "move" && l3t.step === 0 && l3t.vcb && k === "Backspace") { l3t.vcb = l3t.vcb.slice(0, -1); l3ShowVcb("Kopior", ""); e.preventDefault(); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "quick" && k === "Escape" && l3.measLabel) { e.preventDefault(); l3ClearMeasure(); l3Status(L3_MEAS_START.quick); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "area" && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3FinishArea(); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "glow" && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3glowStart(); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "road" && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3roadStart(); return true; }
  if (l3.tool === "measure" && (l3Prefs().measure === "wall" || l3Prefs().measure === "bygg") && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3swStart(); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "poly" && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3FinishPoly(); return true; }
  if (l3.tool === "measure" && l3Prefs().measure === "volume" && k === "Enter" && (l3t.mp || []).length) { e.preventDefault(); l3VolBase(); return true; }
  if (typing && /^[0-9]$|^[.,;\- ]$/.test(k)) { l3t.vcb += k; l3ShowVcb(label, ""); e.preventDefault(); return true; }
  if (typing && k === "Backspace" && l3t.vcb) { l3t.vcb = l3t.vcb.slice(0, -1); l3ShowVcb(label, ""); e.preventDefault(); return true; }
  if (typing && k === "Enter") {
    const v = Number(l3t.vcb.trim().replace(",", "."));
    e.preventDefault();
    const parts = l3t.vcb.trim().split(/[;\s]+/).filter(Boolean);
    if (!l3t.vcb.trim() || (parts.length < 2 && !Number.isFinite(v))) { l3t.vcb = ""; l3ShowVcb(l3.tool === "rotate" ? "Vinkel" : "Avstånd", ""); return true; }
    if ((l3.tool === "move" || l3.tool === "measure") && parts.length >= 2) {
      // Relativa koordinater från baspunkten: dx;dy;dz (som Teklas numeriska läge).
      const base = l3.tool === "move" ? l3t.base : l3t.M1, d = parts.map(x => placeNum(x, 0));
      const T = base.clone().add(new THREE.Vector3(d[0] || 0, d[1] || 0, d[2] || 0));
      l3t.vcb = "";
      if (l3.tool === "move") l3MoveTo(T); else l3MeasureTo(T);
      return true;
    }
    if (l3.tool === "move" || l3.tool === "measure") {
      const base = l3.tool === "move" ? l3t.base : l3t.M1;
      const dir = l3t.lock ? new THREE.Vector3(...L3_AX[l3t.lock].v) : l3t.last ? l3t.last.clone().sub(base) : l3.lastSnap ? l3.lastSnap.clone().sub(base) : null;
      if (!dir || dir.length() < 1e-9) { l3Status("Peka först åt det håll det ska (eller lås en axel med piltangenterna), skriv sedan avståndet."); l3t.vcb = ""; return true; }
      const ref = l3t.last || l3.lastSnap;
      if (l3t.lock && ref && ref.clone().sub(base).dot(dir) < 0) dir.negate();
      const T = base.clone().add(dir.normalize().multiplyScalar(v));
      if (l3.tool === "move") l3MoveTo(T);
      else l3MeasureTo(T);
    } else if (l3.tool === "rotate" && l3t.step === 2) l3RotateBy(v);
    return true;
  }
  if ((l3.tool === "move" || l3.tool === "measure") && l3t.step === 1 && k.startsWith("Arrow")) {
    const ax = { ArrowRight: "x", ArrowLeft: "y", ArrowUp: "z", ArrowDown: null }[k];
    l3t.lock = ax && l3t.lock !== ax ? ax : null;
    l3Status(l3t.lock ? `Låst ${L3_AX[l3t.lock].name}. Tryck dit eller skriv ett avstånd och Enter.` : "Axellåset släppt.");
    if (l3t.ev) l3ToolHover(l3t.ev);
    e.preventDefault(); return true;
  }
  if (k === "Escape") {
    if (l3t.volPick || document.getElementById("v3VolDlg")) { l3VolCancel(); return true; }
    if (l3.tool === "measure" && (l3t.mp || []).length) { l3t.mp = null; l3ToolCancel(); l3ClearMeasure(); l3Status(L3_MEAS_START[l3Prefs().measure || "dist"]); return true; }
    if (l3.tool === "move" && l3t.vcb) { l3t.vcb = ""; l3ShowVcb(null); return true; }
    if (l3.tool !== "select" && l3t.step > 0) { l3ToolCancel(); l3Status(L3_TOOL_START[l3.tool]); return true; }
    if (l3.tool === "measure" && l3.measLabel) { l3ClearMeasure(); return true; }
    if (l3.tool !== "select") { l3SetTool("select"); return true; }
    return false;
  }
  const map = { m: "move", q: "rotate", a: "align", t: "measure", d: "draw", x: "model", " ": "select" };
  if (map[k.toLowerCase()] && !typing) { l3SetTool(map[k.toLowerCase()]); e.preventDefault(); return true; }
  return false;
}
