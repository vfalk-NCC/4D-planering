/* 3D-vyn – markera DXF:er och arbetsytans PDF i bilden (Victor 2026-10-10: "markera pdfer och dxfer i
   3d-vyn och få upp en meny likt när jag trycker på 3D-objekt där jag kan se info och justera dess
   position").

   – Tryck på en DXF-linje: hela DXF:en markeras (orange) och panelen till höger visar uppgifter, synlighet,
     genomskinlighet, Redigera och läget. Läget är en förskjutning i plan (gäller både 2D och 3D – sparas i
     lagret som rec.shift, meter) och en höjd över marken som bara gäller 3D (rec.z3).
   – Tryck på marken (ritningen) när inget annat är markerat: arbetsytans PDF markeras (orange ram). Läget
     ändras genom att kalibreringen mot 3D-modellen förskjuts/vrids – det som ritats på PDF:en (zoner m.m.)
     följer med; etablering, byggnad, DXF och mått ligger kvar i sina koordinater. Ctrl+Z ångrar.
   – Markerad DXF/DWG får samma flytthandtag (pilar i X, Y och Z) som IFC-modellerna (Victor 2026-12-21: "kan jag flytta
     dxfer i xyz i 3d-editorn som jag kan med ifc-modellerna"). Draget visas direkt; när man släpper sparas det som
     förskjutning i plan (rec.shift) och höjd i 3D (rec.z3), precis som fälten i panelen. Ctrl+Z ångrar.
   – Esc eller ✕ avmarkerar. */

const l3ss = { sel: null, ring: null };

/* ---- DXF:ernas förskjutning (gäller överallt: 2D, utskrift, fästning, 3D) ---------------------------- */
function cadShiftOf(rec) { return Array.isArray(rec && rec.shift) ? rec.shift : [0, 0]; }
/* Läggs på geometrins origo när DXF:en läses in, och flyttas när förskjutningen ändras. */
function cadApplyShift(rec, g) {
  if (!rec || !g) return;
  const want = cadShiftOf(rec), had = g.shiftApplied || [0, 0];
  if (want[0] === had[0] && want[1] === had[1]) return;
  g.origin = [g.origin[0] + want[0] - had[0], g.origin[1] + want[1] - had[1]];
  g.shiftApplied = want.slice();
  rec._snap = null; // fästindexet i 3D byggs om
}

/* ---- Markera ------------------------------------------------------------------------------------ */
/* DXF:en under markören (inom 8 px från en linje), eller null. */
function l3ssCadAt(e) {
  if (!l3 || typeof cads !== "function" || !plan || !plan.calib || typeof l3sDxfIndex !== "function") return null;
  const recs = cads().filter(r => !r.virtual && ls("cad:" + r.id).visible && cadGeom.has(r.id) && !(typeof l3d !== "undefined" && l3d.rec && l3d.rec.id === r.id));
  if (!recs.length) return null;
  const R = l3.renderer.domElement.getBoundingClientRect(), mx = e.clientX - R.left, my = e.clientY - R.top;
  let best = null;
  recs.forEach(r => {
    if (r.stats && r.stats.has3d) {   // 3D-ritning: träff i bilden (linjer inom 8 px, ytor via stråle)
      const W = R.width, H = R.height, v = new THREE.Vector3(); let bd = Infinity;
      const proj = (o, x, y, z) => { v.set(x, y, z).applyMatrix4(o.matrixWorld).project(l3.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
      l3s.cad.forEach(o => {
        if (o.userData.cadId !== r.id || !o.visible) return; o.updateMatrixWorld();
        if (o.isLineSegments) { const p = o.geometry.attributes.position;
          for (let i = 0; i + 1 < p.count; i += 2) { const A = proj(o, p.getX(i), p.getY(i), p.getZ(i)), B = proj(o, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); if (A[2] > 1 || B[2] > 1) continue;
            const dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((mx - A[0]) * dx + (my - A[1]) * dy) / l2)) : 0, d = Math.hypot(A[0] + t * dx - mx, A[1] + t * dy - my); if (d < bd) bd = d; } }
        else if (o.isMesh) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(mx / W * 2 - 1, -(my / H) * 2 + 1), l3.camera); const hits = []; THREE.Mesh.prototype.raycast.call(o, rc, hits); if (hits.length) bd = Math.min(bd, 6); }
      });
      if (bd < 8 && (!best || bd / 8 < best.d)) best = { d: bd / 8, r };
      return;
    }
    const z = l3sZ() + 0.03 + (Number(r.z3) || 0);
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(mx / R.width * 2 - 1, -(my / R.height) * 2 + 1), l3.camera);
    const gp = rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3());
    if (!gp) return;
    const q0 = l3ToScreen(gp), q1 = l3ToScreen(gp.clone().add(new THREE.Vector3(1, 0, 0))), q2 = l3ToScreen(gp.clone().add(new THREE.Vector3(0, 1, 0)));
    const ppm = Math.max(1e-6, Math.max(Math.hypot(q1.x - q0.x, q1.y - q0.y), Math.hypot(q2.x - q0.x, q2.y - q0.y))), rad = 8 / ppm;
    const P = [gp.x + l3.O[0], gp.y + l3.O[1]], ix = l3sDxfIndex(r); if (!ix) return;
    const c0x = Math.floor((P[0] - rad) / ix.C), c1x = Math.floor((P[0] + rad) / ix.C), c0y = Math.floor((P[1] - rad) / ix.C), c1y = Math.floor((P[1] + rad) / ix.C);
    for (let cx = c0x; cx <= c1x; cx++) for (let cy = c0y; cy <= c1y; cy++) (ix.cells.get(cx + "," + cy) || []).forEach(([x0, y0, x1, y1]) => {
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((P[0] - x0) * dx + (P[1] - y0) * dy) / l2)) : 0;
      const d = Math.hypot(x0 + t * dx - P[0], y0 + t * dy - P[1]);
      if (d < rad && (!best || d / rad < best.d)) best = { d: d / rad, r };
    });
  });
  return best ? best.r : null;
}
/* Anropas från 3D-vyns tryck när inget objekt träffades. hadSel: något var markerat före trycket. */
function l3ssTap(e, hadSel) {
  const r = l3ssCadAt(e);
  if (r) { l3ssSelect({ kind: "cad", id: r.id }); return true; }
  // Punktmoln: tryck på ett moln markerar det (Victor 2026-11-13: "jag vill kunna klicka på molnen så att dom markeras").
  const ok = typeof l3peOvPick === "function" ? l3peOvPick(e) : null, pk0 = typeof l3pcPick === "function" ? l3pcPick(e) : null;
  if (ok && !(pk0 && pk0.cloud && pk0.distance < 0)) { l3ssSelect({ kind: "pc", id: ok.cloud.id, k: ok.k }); l3ssFlash({ kind: "pc", id: ok.cloud.id, k: ok.k }); return true; }
  const pk = pk0; if (pk && pk.cloud) { l3ssSelect({ kind: "pc", id: pk.cloud.id }); l3ssFlash({ kind: "pc", id: pk.cloud.id }); return true; }
  // Marken = PDF:en bara med mus (på pekskärm är tryck på marken till för att zooma och avmarkera).
  if (!hadSel && !l3ss.sel && e.pointerType !== "touch" && !(typeof l3IsTouch === "function" && l3IsTouch() && !e.pointerType) && l3.planMesh && l3.planMesh.visible && l3Ray(e, [l3.planMesh])[0]) { l3ssSelect({ kind: "pdf" }); return true; }
  if (l3ss.sel) l3ssSelect(null);
  return false;
}
function l3ssSelect(sel, quiet) {
  l3ss.sel = sel; l3ss.noGlow = null;
  if (!(sel && sel.kind === "cad")) l3ssCadGizmoOff();
  if (sel) { if (typeof l3SelectIds === "function" && l3.sel.size) l3SelectIds([]); if (typeof l3bsClear === "function" && l3bs.sel.length) l3bsClear(); }
  l3ssHighlight();
  if (!quiet && typeof l3RenderSide === "function") l3RenderSide();
  if (typeof l3LayersRender === "function") l3LayersRender();
  if (sel) l3Status(sel.kind === "pc" ? `${sel.k != null ? "Bortklippt lager" : "Punktmoln"} markerat: ${(l3pc.clouds.find(x => x.id === sel.id) || {}).name || ""}. Esc avmarkerar.` : sel.kind === "cad" ? `DXF markerad: ${(l3ssRec() || {}).name || ""}. Esc avmarkerar.` : "Arbetsytans ritning (PDF) markerad. Esc avmarkerar.");
}
/* Ljussken runt det markerade (från sidomenyn): en orange ruta runt ritningen/PDF:en som tonar ut. */
function l3ssFlash(sel) {
  if (!l3 || !sel) return;
  const box = new THREE.Box3();
  if (sel.kind === "pc") { const b = l3ssPcBox(sel.id, sel.k); if (b) box.copy(b); }
  else if (sel.kind === "cad") { if (typeof l3s !== "undefined" && l3s.cad) l3s.cad.forEach(o => { if (o.userData.cadId === sel.id && o.visible) box.expandByObject(o); }); }
  else if (l3.planMesh) box.expandByObject(l3.planMesh);
  if (box.isEmpty()) return;
  const pad = Math.max(1, box.getSize(new THREE.Vector3()).length() * 0.01); box.expandByScalar(pad);
  const h = new THREE.Box3Helper(box, 0xf59e0b); h.material.transparent = true; h.material.depthTest = false; h.renderOrder = 14; h.userData.noHit = true; h.raycast = () => {};
  l3.scene.add(h); const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 1800); h.material.opacity = (1 - k) * (0.6 + 0.4 * Math.abs(Math.cos(k * Math.PI * 4))); l3Render(); if (k < 1) requestAnimationFrame(step); else { l3.scene.remove(h); h.geometry.dispose(); h.material.dispose(); l3Render(); } };
  requestAnimationFrame(step);
}
/* Molnets omslutande låda i 3D-vyns koordinater. */
function l3ssPcBox(id, k) { const c = l3pc.clouds.find(x => x.id === id); if (!c) return null; const O = l3.O, dz = c.dz || 0; let i = c.info; if (k != null && c.edits && c.edits[k] && c.edits[k].bb) { const b = c.edits[k].bb; i = { min: b.slice(0, 3), max: b.slice(3) }; } return new THREE.Box3(new THREE.Vector3(i.min[0] - O[0], i.min[1] - O[1], i.min[2] + dz - O[2]), new THREE.Vector3(i.max[0] - O[0], i.max[1] - O[1], i.max[2] + dz - O[2])); }
const l3ssRec = () => (l3ss.sel && l3ss.sel.kind === "cad" && typeof cads === "function" ? cads().find(r => r.id === l3ss.sel.id) || null : null);
/* Markeringen syns: DXF:ens linjer orange, PDF:en med en orange ram. Anropas också när linjerna byggts om. */
function l3ssHighlight() {
  if (!l3) return;
  if (l3ss.ring) { l3ss.ring.parent && l3ss.ring.parent.remove(l3ss.ring); l3ss.ring.geometry.dispose(); l3ss.ring.material.dispose(); l3ss.ring = null; }
  if (typeof l3s !== "undefined" && l3s.cad) l3s.cad.forEach(obj => {
    const on = l3ss.sel && l3ss.sel.kind === "cad" && obj.userData.cadId === l3ss.sel.id && l3ss.noGlow !== l3ss.sel.id;
    if (on) { if (!obj.userData.l3ssCol) obj.userData.l3ssCol = obj.material.color.getHex(); obj.material.color.set(0xf59e0b); }
    else if (obj.userData.l3ssCol != null) { obj.material.color.setHex(obj.userData.l3ssCol); obj.userData.l3ssCol = null; }
  });
  if (l3ss.sel && l3ss.sel.kind === "pdf" && l3.planMesh) {
    const p = l3.planMesh.geometry.getAttribute("position"), pts = [0, 1, 2, 3, 0].map(i => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i) + 0.05));
    l3ss.ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf59e0b, depthTest: false }));
    l3ss.ring.renderOrder = 12; l3ss.ring.userData.noHit = true; l3ss.ring.raycast = () => {};
    l3.scene.add(l3ss.ring);
  }
  if (l3ss.sel && l3ss.sel.kind === "pc") { const b = l3ssPcBox(l3ss.sel.id, l3ss.sel.k); if (b) { const h = new THREE.Box3Helper(b, 0xf59e0b); h.material.depthTest = false; h.renderOrder = 12; h.userData.noHit = true; h.raycast = () => {}; l3ss.ring = h; l3.scene.add(h); } }
  l3Render();
}

/* ---- Panelen ------------------------------------------------------------------------------------ */
const l3ssFmt = v => String(Math.round(v * 1000) / 1000).replace(".", ",");
const l3ssNum = s => { const v = Number(String(s == null ? "" : s).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : null; };
function l3ssCadBox(r) {
  const g = cadGeom.get(r.id); if (!g) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  g.groups.forEach(gr => (gr.raw || []).forEach(a => { for (let j = 0; j < a.length; j += 2) { const x = a[j], y = a[j + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }));
  if (!Number.isFinite(x0)) return null;
  return { x0: g.origin[0] + x0 / 1000, y0: g.origin[1] + y0 / 1000, x1: g.origin[0] + x1 / 1000, y1: g.origin[1] + y1 / 1000 };
}
function l3ssRenderSide(side) {
  const esc = escHtml, I = L3_ICO;
  const f = (k, label, val, unit = "m", title = "") => `<label title="${esc(title)}"><span>${label}</span><div class="v3-in"><input type="text" inputmode="decimal" data-ssf="${k}" value="${val}" /><em>${unit}</em></div></label>`;
  const row = (k, v) => v || v === 0 ? `<tr><td>${k}</td><td>${esc(String(v))}</td></tr>` : "";
  if (l3ss.sel.kind === "pc") {
    const c = l3pc.clouds.find(x => x.id === l3ss.sel.id); if (!c) { l3ssSelect(null); return; }
    if (l3ss.sel.k != null && c.edits && c.edits[l3ss.sel.k]) {   // ett bortklippt lager
      const k = l3ss.sel.k, e = c.edits[k], key = c.id + "|" + k, fm = v => Number(v).toLocaleString("sv-SE"), nm = l3peLabel(e, k);
      side.dataset.id = "site:pcl:" + key;
      side.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:#f59e0b"></i><b title="${esc(nm)}">${esc(nm)}</b><button type="button" class="v3-x" id="v3SsClose" title="Avmarkera (Esc)">✕</button></div>
        <div class="v3-sub">Bortklippt lager i ${esc(c.name)}</div>
        <div class="v3-acts"><button type="button" class="v3-act" id="v3SsZoom">${I.focus}<span>Zooma</span></button><button type="button" class="v3-act" id="v3SsHide">${I.eyeOff}<span>Släck</span></button><button type="button" class="v3-act" id="v3LName" title="Byt namn">${I.edit}<span>Namn</span></button><button type="button" class="v3-act" id="v3LDel" title="Ta bort lagret">${I.trash || "🗑"}<span>Ta bort</span></button></div>
        <div class="v3-acts" style="margin-top:6px"><button type="button" class="v3-act" id="v3LExp">${I.upload || I.edit}<span>Exportera LAZ</span></button><button type="button" class="v3-act" id="v3LSlice">✂<span>Zoner</span></button><button type="button" class="v3-act" id="v3LStrips">✂<span>Bitar</span></button><button type="button" class="v3-act" id="v3LMesh">▲<span>Mesh</span></button></div>
        <table class="v3-info-t">${row("Punkter", e.nrem != null ? fm(e.nrem) : "")}${row("Läge", e.off ? "tänd (med i molnet)" : "släckt (bortklippt)")}</table>`;
      const on4 = (id, fn) => { const x = side.querySelector("#" + id); if (x) x.onclick = fn; };
      on4("v3SsClose", () => l3ssSelect(null)); on4("v3SsZoom", () => l3peZoom(c.id, k));
      on4("v3SsHide", () => { if (e.off) l3peToggle(c.id, k); l3ssSelect(null); if (typeof l3LayersRender === "function") l3LayersRender(); });
      on4("v3LName", async () => { await l3peRename(c.id, k); l3ssSelect(l3ss.sel); });
      on4("v3LDel", async () => { if (await l3peDelete(c.id, k)) l3ssSelect(null); });
      on4("v3LExp", () => l3pxRun(c, k, l3peLabel(e, k)));
      on4("v3LSlice", async () => { if (await l3peView(key)) l3pcsDialog(key); }); on4("v3LStrips", async () => { if (await l3peView(key)) l3pcsStripsOpen(key); }); on4("v3LMesh", async () => { if (await l3peView(key)) l3pmDialog(key); });
      return;
    }
    const i = c.info, nEd = (c.edits || []).filter(x => !x.del).length, fm = v => Number(v).toLocaleString("sv-SE");
    side.dataset.id = "site:pc:" + c.id;
    side.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:#f59e0b"></i><b title="${esc(c.name)}">${esc(c.name)}</b><button type="button" class="v3-x" id="v3SsClose" title="Avmarkera (Esc)">✕</button></div>
      <div class="v3-sub">Punktmoln</div>
      <div class="v3-acts">
        <button type="button" class="v3-act" id="v3SsZoom">${I.focus}<span>Zooma</span></button>
        <button type="button" class="v3-act" id="v3SsHide">${I.eyeOff}<span>Dölj</span></button>
        <button type="button" class="v3-act" id="v3PcEdit" title="Klipp bort punkter">${I.edit}<span>Klipp</span></button>
      </div>
      <div class="v3-acts" style="margin-top:6px">
        <button type="button" class="v3-act" id="v3PcExp" title="Exportera molnet (utan bortklippta punkter) som LAZ">${I.upload || I.edit}<span>Exportera LAZ</span></button>
        <button type="button" class="v3-act" id="v3PcSlice" title="Dela upp efter WBS-zoner">✂<span>Zoner</span></button>
        <button type="button" class="v3-act" id="v3PcStrips" title="Dela jämnt i bitar eller rutor">✂<span>Bitar</span></button>
        <button type="button" class="v3-act" id="v3PcMesh" title="Skapa mesh (TIN eller rutnät)">▲<span>Mesh</span></button>
      </div>
      <table class="v3-info-t">${row("Format", i.format)}${row("Punkter", `${fm(i.n)} av ${fm(i.total)}`)}${row("Innehåll", [i.rgb ? "färg" : "", i.intensity ? "intensitet" : ""].filter(Boolean).join(", ") || "höjd")}${row("X", `${l3ssFmt(i.min[0])} – ${l3ssFmt(i.max[0])}`)}${row("Y", `${l3ssFmt(i.min[1])} – ${l3ssFmt(i.max[1])}`)}${row("Z", `${l3ssFmt(i.min[2])} – ${l3ssFmt(i.max[2])}`)}${c.dz ? row("Höjdjustering", l3ssFmt(c.dz) + " m") : ""}${nEd ? row("Bortklippta lager", nEd) : ""}</table>`;
    const on3 = (id, fn) => { const x = side.querySelector("#" + id); if (x) x.onclick = fn; };
    on3("v3SsClose", () => l3ssSelect(null));
    on3("v3SsZoom", () => l3pcZoom(c.id));
    on3("v3SsHide", () => { l3pcShow(c.id, false); l3ssSelect(null); if (typeof l3LayersRender === "function") l3LayersRender(); });
    on3("v3PcEdit", () => { l3ssSelect(null, true); l3peStart(c.id); });
    on3("v3PcExp", () => l3pxRun(c, "kept", (c.edits && c.edits.some(x => !x.off && !x.del)) ? "redigerad" : "hela molnet"));
    on3("v3PcSlice", () => l3pcsDialog(c.id)); on3("v3PcStrips", () => l3pcsStripsOpen(c.id)); on3("v3PcMesh", () => l3pmDialog(c.id));
    return;
  }
  if (l3ss.sel.kind === "cad") {
    const r = l3ssRec(); if (!r) { l3ssSelect(null); return; }
    const key = "cad:" + r.id, b = l3ssCadBox(r), sh = cadShiftOf(r), on = r.layers.filter(l => cadLayerOn(r, l.name)).length;
    side.dataset.id = "site:cad:" + r.id;
    side.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:#f59e0b"></i><b title="${esc(r.name)}">${esc(r.name)}</b><button type="button" class="v3-x" id="v3SsClose" title="Avmarkera (Esc)">✕</button></div>
      <div class="v3-sub">DXF-ritning</div>
      <div class="v3-acts">
        <button type="button" class="v3-act" id="v3SsZoom">${I.focus}<span>Zooma</span></button>
        <button type="button" class="v3-act" id="v3SsHide">${I.eyeOff}<span>Dölj</span></button>
        <button type="button" class="v3-act" id="v3SsIfc" title="Exportera ritningen (tända lager) som IFC – ytor blir ytor, linjer blir solida stavar. Sparas i Trimble Connect och som nedladdning.">${I.upload || I.edit}<span>Exportera IFC</span></button>${typeof l3dStart === "function" ? `<button type="button" class="v3-act" id="v3SsEdit" title="Redigera linjerna och texterna – sparas som en ny DXF i TC">${I.edit}<span>Redigera</span></button>` : ""}
      </div>
      <table class="v3-info-t">${row("Fil", r.name + ".dxf")}${row("Lager", `${on} av ${r.layers.length} tända`)}${r.stats ? row("Innehåll", `${(r.stats.lines || 0).toLocaleString("sv-SE")} linjer${r.stats.texts ? `, ${r.stats.texts.toLocaleString("sv-SE")} texter` : ""}`) : ""}${typeof unitName === "function" && r.factor ? row("Enhet", unitName(r.factor)) : ""}${b ? row("Storlek", `${l3ssFmt(b.x1 - b.x0)} × ${l3ssFmt(b.y1 - b.y0)} m`) + row("Mitt (X / Y)", `${l3ssFmt((b.x0 + b.x1) / 2)} / ${l3ssFmt((b.y0 + b.y1) / 2)}`) : ""}${r.added_by || r.by ? row("Tillagd av", r.added_by || r.by) : ""}</table>
      <div class="v3-ss-op"><span>Synlighet</span><input type="range" id="v3SsOp" min="10" max="100" step="5" value="${Math.round(layerOpacity(key) * 100)}" /><b>${Math.round(layerOpacity(key) * 100)} %</b></div>
      <div class="v3-ss-op"><span>Färg</span><div class="v3-segs"><button type="button" data-ssc="orig" class="${r.colorMode === "mono" ? "" : "on"}">Original</button><button type="button" data-ssc="mono" class="${r.colorMode === "mono" ? "on" : ""}">Enfärgad</button></div><input type="color" id="v3SsCol" value="${esc(r.color || "#1d4ed8")}" title="Färg på hela ritningen" /></div>
      <div class="v3-ss-h">Läge <em>dra i pilarna (X, Y, Z) eller skriv in – förskjutningen i plan gäller både 2D och 3D</em></div>
      <div class="v3-grid">${f("dx", "Flytta X", l3ssFmt(sh[0]), "m", "Förskjutning österut/västerut från DXF:ens egna koordinater")}${f("dy", "Flytta Y", l3ssFmt(sh[1]), "m", "Förskjutning norrut/söderut")}${f("z3", "Höjd i 3D", l3ssFmt(Number(r.z3) || 0), "m", "Lyft linjerna över marken – bara i 3D")}</div>
      <div class="v3-grp-acts"><button type="button" id="v3SsApply">Verkställ läget</button><button type="button" id="v3SsReset" ${sh[0] || sh[1] || r.z3 ? "" : "disabled"}>Tillbaka till DXF:ens läge</button></div>
      <div class="v3-ss-h">Handtaget <em>flytta pilarna närmare det du vill finjustera – ritningen rörs inte</em></div>
      <div class="v3-grp-acts"><button type="button" id="v3SsPivPick" title="Klicka på en punkt i modellen (fäster mot linjer)">⌖ Sätt handtaget här…</button><button type="button" id="v3SsPivMode" class="${l3ss.pivMode ? "on" : ""}" aria-pressed="${l3ss.pivMode ? "true" : "false"}" title="Nästa drag i pilarna flyttar bara handtaget – sedan flyttar pilarna ritningen igen.">${l3ss.pivMode ? "✓ Dra nu i pilarna för att flytta handtaget" : "Flytta bara handtaget"}</button><button type="button" id="v3SsPivReset" ${l3ss.piv && l3ss.piv[r.id] ? "" : "disabled"} title="Tillbaka till där linjerna ligger tätast (eller närmast det du tittar på om det är utanför bilden)">Återställ</button></div>`;
    const on2 = (id, fn) => { const x = side.querySelector("#" + id); if (x) x.onclick = fn; };
    on2("v3SsClose", () => l3ssSelect(null));
    on2("v3SsZoom", () => { if (b) { const c = new THREE.Vector3((b.x0 + b.x1) / 2 - l3.O[0], (b.y0 + b.y1) / 2 - l3.O[1], l3sZ()); l3FlyTo(c, Math.max(10, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) * 0.9)); } });
    on2("v3SsHide", () => { setLayersVisible([key], false); l3ssSelect(null); l3sRefresh(0); if (typeof l3LayersRender === "function") l3LayersRender(); });
    on2("v3SsIfc", async () => {
      const btn = side.querySelector("#v3SsIfc"), d = new Date(), p2 = n => String(n).padStart(2, "0"), stamp = `${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())} ${p2(d.getHours())}${p2(d.getMinutes())}`;
      const nm = await uiPrompt("Namn på IFC-filen (datum och klockslag läggs till så att inget skrivs över):", r.name, { extra: ifcFmtSeg() }); if (nm == null) return;
      btn.disabled = true; const key2 = "ifc:" + r.id; busyProgress(key2, `Skapar IFC av ${r.name}`, 0.2);
      try {
        const res = await exportCadRecIfc(r, `${String(nm).trim() || r.name} ${stamp}`); busyProgress(key2, `Sparar ${res.name}`, 0.7);
        const file = await ifcOutFile(new File([res.bytes], res.name, { type: "application/x-step" })); res.name = file.name;
        downloadBlob(file, file.name);
        let tc = ""; if (window.opener && !window.opener.closed || window.STANDALONE) { try { const up = await askOpener("tcUpload", { folder: "Lägesplan", files: [file] }, 10 * 60 * 1000); tc = ` och i Trimble Connect (${(up && up.folder) || "Lägesplan"})`; } catch (e) { tc = ` – men inte i Trimble Connect (${e.message})`; } }
        const msg = `✓ ${res.name}: ${res.out.faces.toLocaleString("sv-SE")} ytor, ${res.out.segs.toLocaleString("sv-SE")} linjer som stavar${res.out.cut ? ` (${res.out.cut.toLocaleString("sv-SE")} uteslutna för att hålla filen lätt)` : ""} – sparad${tc || " som nedladdning"}.`;
        l3Status(msg); l3Toast(msg);
      } catch (e) { l3Status("Kunde inte exportera IFC: " + e.message, true); }
      busyProgress(key2, "", null); btn.disabled = false;
    });
    on2("v3SsEdit", () => { const id = r.id; l3ssSelect(null, true); l3dStart(id); });
    const setCol = patch => { const rec = cads().find(x => x.id === r.id) || r; Object.assign(rec, patch); l3ss.noGlow = rec.id; l3sRefresh(0); l3s.cad.forEach(o => { if (o.userData.cadId === rec.id) o.userData.l3ssCol = null; }); l3ssHighlight(); if (typeof scheduleCadRender === "function") scheduleCadRender(); clearTimeout(setCol.t); setCol.t = setTimeout(() => { if (typeof saveSiteItem === "function") saveSiteItem(rec, false, { record: false }).catch(e => l3Status("Kunde inte spara färgen: " + e.message, true)); }, 500); };
    side.querySelectorAll("[data-ssc]").forEach(b => { b.onclick = () => { setCol({ colorMode: b.dataset.ssc, color: side.querySelector("#v3SsCol").value }); side.querySelectorAll("[data-ssc]").forEach(x => x.classList.toggle("on", x === b)); }; });
    const col = side.querySelector("#v3SsCol"); col.oninput = () => { setCol({ colorMode: "mono", color: col.value }); side.querySelectorAll("[data-ssc]").forEach(x => x.classList.toggle("on", x.dataset.ssc === "mono")); };
    const op = side.querySelector("#v3SsOp");
    op.oninput = () => { ls(key).opacity = Number(op.value); op.nextElementSibling.textContent = op.value + " %"; l3sRefresh(0); };
    op.onchange = () => { if (typeof saveLayerState === "function") saveLayerState(); if (typeof scheduleCadRender === "function") scheduleCadRender(); };
    const apply = () => { const v = k => l3ssNum(side.querySelector(`[data-ssf="${k}"]`).value); const dx = v("dx"), dy = v("dy"), z3 = v("z3"); if (dx == null || dy == null || z3 == null) { l3Status("Skriv tal i fälten (t.ex. 1,5).", true); return; } l3ssCadMove(r, [dx, dy], z3); };
    on2("v3SsApply", apply);
    side.querySelectorAll("[data-ssf]").forEach(inp => { inp.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") apply(); }; });
    on2("v3SsReset", () => l3ssCadMove(r, [0, 0], 0));
    on2("v3SsPivPick", () => l3ssPivPick(r));
    on2("v3SsPivMode", () => { l3ss.pivMode = !l3ss.pivMode; l3RenderSide(); l3Status(l3ss.pivMode ? "Pilarna flyttar nu bara handtaget – tryck igen när det sitter rätt." : "Pilarna flyttar ritningen igen."); });
    on2("v3SsPivReset", () => { if (l3ss.piv) delete l3ss.piv[r.id]; l3ssCadGizmo(r); l3RenderSide(); });
    l3ssCadGizmo(r);
    return;
  }
  // Arbetsytans PDF.
  const c = plan.calib, m = c.model, pdf = c.pdf;
  const scale = Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) / (Math.hypot(pdf[1][0] - pdf[0][0], pdf[1][1] - pdf[0][1]) || 1);
  let bw = 0, bh = 0;
  if (l3.planMesh) { const bb = new THREE.Box3().setFromBufferAttribute(l3.planMesh.geometry.getAttribute("position")); bw = bb.max.x - bb.min.x; bh = bb.max.y - bb.min.y; }
  side.dataset.id = "site:pdf";
  side.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:#f59e0b"></i><b title="${esc(plan.name || "")}">${esc(plan.name || "Arbetsytan")}</b><button type="button" class="v3-x" id="v3SsClose" title="Avmarkera (Esc)">✕</button></div>
    <div class="v3-sub">Arbetsytans ritning (PDF) som mark</div>
    <div class="v3-acts">
      <button type="button" class="v3-act" id="v3SsZoom">${I.focus}<span>Zooma</span></button>
      <button type="button" class="v3-act" id="v3SsHide">${I.eyeOff}<span>Dölj</span></button>
    </div>
    <table class="v3-info-t">${row("Fil", String(plan.file_path || "").split("/").pop())}${row("Sida", plan.page || 1)}${row("Skala", `1 PDF-punkt = ${l3ssFmt(scale * 1000)} mm`)}${bw ? row("Storlek", `${l3ssFmt(bw)} × ${l3ssFmt(bh)} m`) : ""}${row("Höjd (mark)", l3ssFmt(m[0][2] || 0) + " m")}${row("Kalibrering", `${l3ssFmt(m[0][0])} / ${l3ssFmt(m[0][1])} → ${l3ssFmt(m[1][0])} / ${l3ssFmt(m[1][1])}`)}</table>
    <div class="v3-ss-op"><span>Synlighet</span><input type="range" id="v3SsOp" min="10" max="100" step="5" value="${l3Prefs().planOp || 100}" /><b>${l3Prefs().planOp || 100} %</b></div>
    <div class="v3-ss-h">Justera läget <em>flyttar ritningen mot 3D-modellen – det som ritats på den följer med</em></div>
    <div class="v3-grid">${f("dx", "Flytta X", "0")}${f("dy", "Flytta Y", "0")}${f("dz", "Höjd", "0")}${f("rot", "Vrid", "0", "°", "Moturs runt ritningens mitt")}</div>
    <div class="v3-grp-acts"><button type="button" id="v3SsApply">Flytta ritningen</button></div>`;
  const on2 = (id, fn) => { const x = side.querySelector("#" + id); if (x) x.onclick = fn; };
  on2("v3SsClose", () => l3ssSelect(null));
  on2("v3SsZoom", () => { if (typeof l3Frame === "function") l3Frame(true); });
  on2("v3SsHide", () => { if (typeof l3lToggle === "function" && l3Prefs().plan) l3lToggle("plan"); l3ssSelect(null); });
  const op = side.querySelector("#v3SsOp");
  op.oninput = () => { l3SetPref("planOp", Number(op.value)); op.nextElementSibling.textContent = op.value + " %"; if (typeof l3lApplyPlanOp === "function") l3lApplyPlanOp(); l3Render(); };
  const apply = () => { const v = k => l3ssNum(side.querySelector(`[data-ssf="${k}"]`).value); const d = ["dx", "dy", "dz", "rot"].map(v); if (d.some(x => x == null)) { l3Status("Skriv tal i fälten (t.ex. 1,5).", true); return; } if (d.every(x => !x)) return; l3ssPdfMove(...d); };
  on2("v3SsApply", apply);
  side.querySelectorAll("[data-ssf]").forEach(inp => { inp.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") apply(); }; });
}

/* ---- Flytthandtaget på en markerad DXF/DWG (samma pilar som för IFC-modellerna, lagesplan-3dmovegz.js) ---- */
const l3ssCadObjs = id => { const out = []; if (typeof l3s === "undefined") return out; if (l3s.cad) l3s.cad.forEach(o => { if (o.userData.cadId === id) out.push(o); }); const t = l3s.text && l3s.text.get(id); if (t && t.meshes) t.meshes.forEach(m => out.push(m)); return out; };
/* Handtagets läge (SWEREF-meter). Standard: där linjerna faktiskt ligger (medianen av punkterna, inte lådans mitt – ett par
   långt bortkomna linjer drar annars iväg handtaget, Victor 2026-12-21). Eget läge (Sätt handtaget här / Flytta bara handtaget)
   sparas i l3ss.piv relativt ritningens origo, så det följer med när ritningen flyttas. */
function l3ssCadMedian(r) {
  const g = cadGeom.get(r.id); if (!g) return null;
  const xs = [], ys = []; let n = 0; g.groups.forEach(gr => (gr.raw || []).forEach(a => { n += a.length >> 1; }));
  const step = Math.max(1, Math.floor(n / 20000)); let k = 0;
  g.groups.forEach(gr => (gr.raw || []).forEach(a => { for (let j = 0; j + 1 < a.length; j += 2) { if (k++ % step) continue; xs.push(a[j]); ys.push(a[j + 1]); } }));
  if (!xs.length) return null;
  const med = v => { v.sort((p, q) => p - q); return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2; };
  return [g.origin[0] + med(xs) / 1000, g.origin[1] + med(ys) / 1000];
}
function l3ssCadGizmoAt(r) {
  const g = cadGeom.get(r.id); if (!g) return null;
  const z3 = Number(r.z3) || 0; let z = l3sZ() + l3.O[2] + z3;
  if (r.stats && r.stats.has3d) {   // 3D-ritning: linjernas egen underkant (sparas, eftersom linjerna byggs om efter en flytt)
    const box = new THREE.Box3(); l3ssCadObjs(r.id).forEach(o => { if (o.visible && o.geometry) box.expandByObject(o); });
    if (!box.isEmpty()) { l3ss.z3d = l3ss.z3d || {}; l3ss.z3d[r.id] = box.min.z + l3.O[2] - z3; }
    if (l3ss.z3d && l3ss.z3d[r.id] != null) z = l3ss.z3d[r.id] + z3;
  }
  const pv = l3ss.piv && l3ss.piv[r.id];
  if (pv) return [g.origin[0] + pv[0], g.origin[1] + pv[1], pv[2] + z3];
  const m = l3ssCadMedian(r); if (!m) return null;
  // Ligger den punkten utanför bilden eller långt bortom det man tittar på (Victor 2026-12-21: handtaget hamnade vid horisonten,
  // blev jättestort när det drogs och ritningen gick inte att flytta): närmaste linjepunkt till det man tittar på i stället.
  if (!l3ssInView([m[0], m[1], z])) { const n = l3ssCadNearest(r); if (n) return [n[0], n[1], z]; }
  return [m[0], m[1], z];
}
/* Syns punkten (absoluta koordinater) i bilden och ligger den inte mycket längre bort än det man tittar på? */
function l3ssInView(a) {
  if (!l3 || !l3.camera) return true;
  const v = new THREE.Vector3(a[0] - l3.O[0], a[1] - l3.O[1], a[2] - l3.O[2]), d = l3.camera.position.distanceTo(v), t = l3.orbit ? l3.camera.position.distanceTo(l3.orbit.target) : d;
  const q = v.clone().project(l3.camera);
  return q.z < 1 && Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9 && d < Math.max(30, t * 3);
}
/* Ritningens punkt närmast det man tittar på (orbitens mittpunkt). */
function l3ssCadNearest(r) {
  const g = cadGeom.get(r.id); if (!g || !l3 || !l3.orbit) return null;
  const T = l3.orbit.target, tx = (T.x + l3.O[0] - g.origin[0]) * 1000, ty = (T.y + l3.O[1] - g.origin[1]) * 1000;
  let best = null, bd = Infinity;
  g.groups.forEach(gr => (gr.raw || []).forEach(a => { for (let j = 0; j + 1 < a.length; j += 2) { const dx = a[j] - tx, dy = a[j + 1] - ty, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [a[j], a[j + 1]]; } } }));
  return best ? [g.origin[0] + best[0] / 1000, g.origin[1] + best[1] / 1000] : null;
}
/* Eget läge för handtaget (absoluta koordinater). */
function l3ssPivSet(r, at) {
  const g = cadGeom.get(r.id); if (!g || !at) return;
  l3ss.piv = l3ss.piv || {}; l3ss.piv[r.id] = [at[0] - g.origin[0], at[1] - g.origin[1], at[2] - (Number(r.z3) || 0)];
}
function l3ssPivPick(r) {
  if (typeof l3DlgPick !== "function") return;
  l3DlgPick(1, ["Klicka där handtaget ska sitta – på en linje i ritningen eller var som helst i modellen"], pts => {
    const p = pts[0], rec = cads().find(x => x.id === r.id) || r; l3ssPivSet(rec, [p.x, p.y, p.z]);
    if (l3ss.sel && l3ss.sel.kind === "cad" && l3ss.sel.id === rec.id) { l3ssCadGizmo(rec); l3RenderSide(); }
    l3Status(`${rec.name}: handtaget flyttat. Dra i pilarna för att flytta ritningen.`);
  });
}
function l3ssCadGizmo(r) {
  if (typeof l3mgShow !== "function" || !l3 || !r) return;
  if (l3ss.drag) return;   // mitt i ett drag
  const at = l3ssCadGizmoAt(r); if (!at) return;
  l3mgShow(at, {
    owner: "cadmove",
    move: (dx, dy, dz) => {
      const rec = cads().find(x => x.id === r.id) || r;
      { // Handtaget får inte rusa förbi kameran (ett handtag långt bort flyttar kilometervis per pixel och blev "jättestort")
        const P = l3mg.proxy.position, q = P.clone().project(l3.camera);
        if (q.z >= 1 || l3.camera.position.distanceTo(P) < 1) { P.set(P.x - dx, P.y - dy, P.z - dz); if (l3mg.last) l3mg.last.copy(P); l3Render(); return; }
      }
      if (l3ss.pivMode) { const P = l3mg.proxy.position; l3ssPivSet(rec, [P.x + l3.O[0], P.y + l3.O[1], P.z + l3.O[2]]); l3ss.pivMoved = true; l3Render(); return; }   // bara handtaget flyttas
      if (!l3ss.drag || l3ss.drag.id !== rec.id) l3ss.drag = { id: rec.id, d: [0, 0, 0], sh: cadShiftOf(rec).slice(), z3: Number(rec.z3) || 0 };
      const D = l3ss.drag; D.d[0] += dx; D.d[1] += dy; D.d[2] += dz;
      l3ssCadObjs(rec.id).forEach(o => { o.position.x += dx; o.position.y += dy; o.position.z += dz; });
      const side = document.getElementById("v3Side"), put = (k, v) => { const el = side && side.querySelector(`[data-ssf="${k}"]`); if (el) el.value = l3ssFmt(v); };
      put("dx", D.sh[0] + D.d[0]); put("dy", D.sh[1] + D.d[1]); put("z3", D.z3 + D.d[2]);
      l3Render();
    },
    end: () => {
      // Flytta bara handtaget gäller ett drag – sedan flyttar pilarna ritningen igen (Victor 2026-12-21: "det gick inte att flytta när jag flyttade gizmon").
      if (l3ss.pivMode && l3ss.pivMoved) { l3ss.pivMode = false; l3ss.pivMoved = false; l3RenderSide(); l3Status("Handtaget flyttat – dra i pilarna igen för att flytta ritningen."); return; }
      const D = l3ss.drag; l3ss.drag = null; if (!D) return;
      const rec = cads().find(x => x.id === D.id); if (!rec) return;
      if (Math.abs(D.d[0]) < 5e-4 && Math.abs(D.d[1]) < 5e-4 && Math.abs(D.d[2]) < 5e-4) { l3ssCadObjs(rec.id).forEach(o => { o.position.x -= D.d[0]; o.position.y -= D.d[1]; o.position.z -= D.d[2]; }); l3Render(); return; }
      l3ssCadMove(rec, [D.sh[0] + D.d[0], D.sh[1] + D.d[1]], D.z3 + D.d[2]);
    }
  });
}
function l3ssCadGizmoOff() { l3ss.drag = null; l3ss.pivMode = false; if (typeof l3mgHide === "function" && typeof l3 !== "undefined" && l3) l3mgHide("cadmove"); }

/* ---- Flytta en DXF (förskjutning i plan + höjd i 3D), sparas i lagret; Ctrl+Z ångrar ------------------ */
function l3ssCadMove(r, shift, z3, noUndo) {
  const was = { shift: cadShiftOf(r).slice(), z3: Number(r.z3) || 0 };
  const now = { shift: shift.map(v => Math.round(v * 1000) / 1000), z3: Math.round(z3 * 1000) / 1000 };
  if (was.shift[0] === now.shift[0] && was.shift[1] === now.shift[1] && was.z3 === now.z3) return;
  const set = st => {
    const rec = cads().find(x => x.id === r.id) || r;
    if (st.shift[0] || st.shift[1]) rec.shift = st.shift.slice(); else delete rec.shift;
    if (st.z3) rec.z3 = st.z3; else delete rec.z3;
    cadApplyShift(rec, cadGeom.get(rec.id));
    // 3D: linjerna och texterna byggs om; 2D: ritas om.
    if (typeof l3s !== "undefined") { l3s.cad.forEach((obj, k) => { if (obj.userData.cadId === rec.id) { obj.parent && obj.parent.remove(obj); obj.geometry.dispose(); obj.material.dispose(); l3s.cad.delete(k); } }); const t = l3s.text.get(rec.id); if (t) { l3sDisposeMeshes(t.meshes); l3s.text.delete(rec.id); } }
    if (typeof scheduleCadRender === "function") scheduleCadRender();
    if (typeof buildCadSnap === "function") try { buildCadSnap(); } catch (e) { /* fästning i 2D byggs om senare */ }
    l3sRefresh(0);
    if (typeof saveSiteItem === "function") saveSiteItem(rec, false, { record: false }).catch(e => l3Status("Kunde inte spara DXF:ens läge: " + e.message, true));
    if (l3ss.sel && l3ss.sel.kind === "cad" && l3ss.sel.id === rec.id) l3RenderSide();
  };
  if (!noUndo && typeof l3VPush === "function") l3VPush(() => set(was), () => set(now), "flytta DXF");
  set(now);
  l3Status(`${r.name}: ${now.shift[0] || now.shift[1] ? `flyttad ${l3ssFmt(now.shift[0])} / ${l3ssFmt(now.shift[1])} m` : "i sitt eget läge"}${now.z3 ? `, ${l3ssFmt(now.z3)} m upp i 3D` : ""} (Ctrl+Z ångrar).`);
}

/* ---- Flytta arbetsytans PDF: kalibreringen förskjuts/vrids (runt ritningens mitt) ------------------- */
function l3ssPdfMove(dx, dy, dz, rot) {
  const was = JSON.parse(JSON.stringify(plan.calib.model));
  let cx = (was[0][0] + was[1][0]) / 2, cy = (was[0][1] + was[1][1]) / 2;
  if (l3.planMesh) { const bb = new THREE.Box3().setFromBufferAttribute(l3.planMesh.geometry.getAttribute("position")); cx = (bb.min.x + bb.max.x) / 2 + l3.O[0]; cy = (bb.min.y + bb.max.y) / 2 + l3.O[1]; }
  const a = rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const now = was.map(p => { const x = p[0] - cx, y = p[1] - cy; return [Math.round((cx + x * ca - y * sa + dx) * 1000) / 1000, Math.round((cy + x * sa + y * ca + dy) * 1000) / 1000, Math.round(((p[2] || 0) + dz) * 1000) / 1000]; });
  const set = model => {
    plan.calib = { ...plan.calib, model: model.map(p => p.slice()) };
    plan._calibSet = true;
    if (typeof invalidatePositions === "function") invalidatePositions();
    if (typeof renderOrtho === "function") renderOrtho();
    if (typeof renderZones === "function") renderZones();
    if (typeof schedulePlanSave === "function") schedulePlanSave();
    l3BuildPlan().then(() => { l3sRefresh(0); l3ssHighlight(); if (l3ss.sel && l3ss.sel.kind === "pdf") l3RenderSide(); });
  };
  if (typeof l3VPush === "function") l3VPush(() => set(was), () => set(now), "flytta ritningen");
  set(now);
  l3Status(`Ritningen flyttad ${l3ssFmt(dx)} / ${l3ssFmt(dy)} m${dz ? `, ${l3ssFmt(dz)} m i höjd` : ""}${rot ? `, vriden ${l3ssFmt(rot)}°` : ""} – kalibreringen är ändrad (Ctrl+Z ångrar).`);
}
