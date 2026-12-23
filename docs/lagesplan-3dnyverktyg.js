/* Samma verktyg för allt (prefix l3u): Flytta, Kopiera, Vrid, Rikta kant mot kant, Ställ på ytan, Flytta exakt, piltangenter, handtaget (gizmon),
   Dölj, Visa bara, Zooma, Exportera och Ta bort gör samma sak oavsett om man markerat en modell, en byggnadsdel, ett 3D-objekt, en DXF, en PDF,
   en ritning i 3D eller ett punktmoln. 3D-objekten har kvar sin egen kod; allt annat kopplas in på samma verktyg.
   Rörelsen beskrivs alltid likadant: T = { C, deg, d } – vrid deg grader kring C (lodaxeln), flytta sedan d (meter). Gäller bara nya utseendet. */
const l3u = { akt: null, spok: null, proxy: null, nyckel: "", drag: null, klipp: null, kopia: null, pil: null, bas: {} };
const l3uPa = () => typeof l3ny !== "undefined" && l3ny.on && typeof l3 !== "undefined" && !!l3;
const l3uV = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), l3uNoll = () => l3uV(0, 0, 0);
const L3U_NAMN = { place: "3D-objekt", part: "byggnadsdelar", cad: "DXF-ritning", pdf: "ritning (PDF)", rd: "ritning", pc: "punktmoln" };

/* ---- Vad är markerat? ---- */
function l3uMal() {
  if (!l3uPa() || (typeof l3d !== "undefined" && l3d.rec) || (typeof l3bm !== "undefined" && l3bm.session)) return null; const ut = [];
  if (l3.sel.size) ut.push({ kind: "place", ids: [...l3.sel] });
  if (typeof l3bs !== "undefined" && l3bs.sel.length) ut.push({ kind: "part", ents: l3bs.sel.slice() });
  if (!ut.length && typeof l3ss !== "undefined" && l3ss.sel && l3ss.sel.k == null) {
    const s = l3ss.sel, o = s.kind === "cad" ? cads().find(r => r.id === s.id) : s.kind === "pc" ? l3pc.clouds.find(c => c.id === s.id) : plan; if (o) ut.push({ kind: s.kind, o });
  }
  if (!ut.length && typeof l3rd !== "undefined" && l3rd.sel) { const o = l3rdGet(l3rd.sel); if (o) ut.push({ kind: "rd", o }); }
  return ut.length ? ut : null;
}
/* Annat än bara 3D-objekt (de har redan verktygen)? */
const l3uAnnat = m => !!m && m.some(x => x.kind !== "place");
/* Hel modell markerad → modellen, annars null. */
function l3uModell(m) {
  const e = m && m.length === 1 && m[0].kind === "part" && m[0].ents; if (!e) return null; const mod = e[0].mesh.userData.l3b.model; if (!mod || e.some(x => x.mesh.userData.l3b.model !== mod)) return null;
  return e.length >= mod.meshes.reduce((a, x) => a + (x.userData.l3b ? x.userData.l3b.ranges.length : 0), 0) ? mod : null;
}
/* Varför något inte går. Tom text = det går. */
function l3uNej(m, op) {
  const k = new Set((m || []).map(x => x.kind || x)), hel = l3uModell(m);
  if (k.has("pc") && /rotate|align/.test(op)) return "Punktmoln går att flytta men inte vrida. De är inmätta med norr åt rätt håll.";
  if (k.has("pc") && /copy|dup/.test(op)) return "Punktmoln kopieras inte, de är för tunga. Läs in filen igen om du vill ha ett till.";
  if (k.has("pdf") && /copy|dup/.test(op)) return "Marken har bara en ritning. Lägg till en egen under Ritningar om du vill ha flera.";
  if (k.has("pdf") && op === "del") return "Ritningen är arbetsytans mark. Dölj den i stället.";
  if (k.has("part") && op === "del" && !hel && m.find(x => x.kind === "part").ents && !m.find(x => x.kind === "part").ents.every(l3bmIsCopy)) return "Byggnadsdelen finns i IFC-filen. Dölj den i stället.";
  if (op === "lock" && [...k].some(x => x !== "place" && x !== "rd")) return "Lås finns för 3D-objekt och ritningar. Det här flyttas bara när du använder ett flyttverktyg.";
  if (op === "mirror" && [...k].some(x => x !== "place")) return "Spegling går bara på 3D-objekt.";
  return "";
}

/* ---- Låda och handtagets plats (scenens meter) ---- */
function l3uLada(m) {
  const b = new THREE.Box3(), O = l3.O;
  m.forEach(x => {
    if (x.kind === "place") x.ids.forEach(id => { const g = l3.placeMeshes.get(id); if (g) b.expandByObject(g); });
    else if (x.kind === "part") x.ents.forEach(e => { const p = e.mesh.geometry.getAttribute("position"), r = e.mesh.userData.l3b.ranges[e.ri], v = l3uNoll(); e.mesh.updateMatrixWorld(true); for (let i = r.start; i < r.start + r.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(e.mesh.matrixWorld)); });
    else if (x.kind === "cad") { const q = l3ssCadBox(x.o), z = l3sZ() + (Number(x.o.z3) || 0); if (q) { b.expandByPoint(l3uV(q.x0 - O[0], q.y0 - O[1], z)); b.expandByPoint(l3uV(q.x1 - O[0], q.y1 - O[1], z)); } }
    else if (x.kind === "pdf") { if (l3.planMesh) b.expandByObject(l3.planMesh); }
    else if (x.kind === "pc") { const i = x.o.info, z = x.o.dz || 0; b.expandByPoint(l3uV(i.min[0] - O[0], i.min[1] - O[1], i.min[2] - O[2] + z)); b.expandByPoint(l3uV(i.max[0] - O[0], i.max[1] - O[1], i.max[2] - O[2] + z)); }
    else if (x.kind === "rd") { const S = x.o._e && x.o._e.S; if (S) [[0, 0], [S.W, 0], [S.W, S.H], [0, S.H]].forEach(([u, v]) => { const w = l3rdW(x.o, u, v); b.expandByPoint(l3uV(w[0] - O[0], w[1] - O[1], w[2] - O[2])); }); }
  });
  return b;
}
function l3uPlats(m) {
  if (m.length === 1 && m[0].kind === "cad") { const a = l3ssCadGizmoAt(m[0].o); if (a) return l3uV(a[0] - l3.O[0], a[1] - l3.O[1], a[2] - l3.O[2]); }
  const b = l3uLada(m); if (b.isEmpty()) return null; const c = b.getCenter(l3uNoll()); c.z = b.min.z; return c;
}
const l3uMatris = T => { const M = new THREE.Matrix4(), C = T.C || l3uNoll(), d = T.d || l3uNoll(); return M.makeTranslation(C.x + d.x, C.y + d.y, C.z + d.z).multiply(new THREE.Matrix4().makeRotationZ((T.deg || 0) * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-C.x, -C.y, -C.z)); };
const l3uNagot = T => Math.abs(T.deg || 0) > 1e-6 || (T.d && T.d.length() > 5e-4);

/* ---- Förhandsvisning medan man pekar eller drar ---- */
function l3uSpokBygg(m) {
  const S = { obj: [], egna: [] };
  m.forEach(x => {
    let o = [];
    if (x.kind === "place") o = x.ids.map(id => l3.placeMeshes.get(id)).filter(Boolean);
    else if (x.kind === "cad") o = l3ssCadObjs(x.o.id); else if (x.kind === "pdf") o = l3.planMesh ? [l3.planMesh] : [];
    else if (x.kind === "pc") o = [x.o.group]; else if (x.kind === "rd") o = x.o._e ? [x.o._e.group] : [];
    else if (x.kind === "part") {
      let n = 0, k = 0; x.ents.forEach(e => { n += l3bsIdx(e.mesh, e.ri)[1]; }); let g;
      if (n < 1500000) {
        const P = new Float32Array(n * 3), v = l3uNoll(); x.ents.forEach(e => { const u = e.mesh.userData.l3b, [s, c] = l3bsIdx(e.mesh, e.ri), p = e.mesh.geometry.getAttribute("position"); e.mesh.updateMatrixWorld(true); for (let i = 0; i < c; i++) { v.fromBufferAttribute(p, u.origIdx[s + i]).applyMatrix4(e.mesh.matrixWorld); P[k++] = v.x; P[k++] = v.y; P[k++] = v.z; } });
        g = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(P, 3)), new THREE.MeshLambertMaterial({ color: 0x7a3fc4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); g.geometry.computeVertexNormals();
      } else g = new THREE.Box3Helper(l3uLada([x]), 0x7a3fc4);
      g.userData.noHit = true; g.raycast = () => {}; g.renderOrder = 7; l3.scene.add(g); S.egna.push(g); o = [g];
    }
    o.forEach(q => { q.updateMatrix(); S.obj.push({ o: q, M: q.matrix.clone(), auto: q.matrixAutoUpdate }); });
  });
  return S;
}
function l3uVisa(m, T) { const S = l3u.spok || (l3u.spok = l3uSpokBygg(m)), D = l3uMatris(T); S.obj.forEach(x => { x.o.matrixAutoUpdate = false; x.o.matrix.multiplyMatrices(D, x.M); x.o.matrixWorldNeedsUpdate = true; }); l3Render(); }
function l3uVisaSlut() { const S = l3u.spok; if (!S) return; l3u.spok = null; S.obj.forEach(x => { x.o.matrix.copy(x.M); x.o.matrixAutoUpdate = x.auto; x.o.matrixWorldNeedsUpdate = true; }); S.egna.forEach(g => { l3.scene.remove(g); g.geometry.dispose(); g.material.dispose(); }); l3Render(); }

/* ---- Utför rörelsen ---- */
async function l3uCadNy(rec, T, kopia) {
  await loadScript(PAKO_URL); const url = await ghReadBinaryUrl(token, rec.path), buf = await (await fetch(url)).arrayBuffer(); URL.revokeObjectURL(url);
  const data = JSON.parse(pako.ungzip(new Uint8Array(buf), { to: "string" })), sh = cadShiftOf(rec), deg = T.deg || 0;
  if (deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = (T.C.x + l3.O[0] - data.origin[0] - sh[0]) * 1000, cy = (T.C.y + l3.O[1] - data.origin[1] - sh[1]) * 1000, vr = (x, y) => [Math.round(cx + (x - cx) * c - (y - cy) * s), Math.round(cy + (x - cx) * s + (y - cy) * c)];
    data.groups.forEach(g => { (g.p || []).forEach(p => { for (let i = 0; i < p.length; i += 2) { const q = vr(p[i], p[i + 1]); p[i] = q[0]; p[i + 1] = q[1]; } }); (g.t || []).forEach(t => { const q = vr(t[0], t[1]); t[0] = q[0]; t[1] = q[1]; t[3] = Math.round(((t[3] || 0) + deg) * 10) / 10; }); (g.f || []).forEach(f => { const P = Array.isArray(f) ? f : f.p || []; for (let i = 0; i + 2 < P.length + 0.5; i += 3) { const q = vr(P[i], P[i + 1]); P[i] = q[0]; P[i + 1] = q[1]; } }); });
  }
  const id = kopia ? ghNewId() : rec.id, path = dataPath(`site_layers/${id}.${ghNewId().slice(0, 8)}.cad.gz`), R = v => Math.round(v * 1000) / 1000, d = T.d || l3uNoll();
  await ghUploadBinary(token, path, new Blob([pako.gzip(JSON.stringify(data))], { type: "application/gzip" }), `Lägesplan: CAD ${rec.name}`);
  const { _snap, ...ren } = rec, ny = JSON.parse(JSON.stringify(ren)); Object.assign(ny, { id, path }); ny.shift = [R(sh[0] + d.x), R(sh[1] + d.y)]; ny.z3 = R((Number(rec.z3) || 0) + d.z);
  if (kopia) { ny.name = rec.name + " (kopia)"; delete ny.prevPaths; ny.created_at = new Date().toISOString(); ls("cad:" + id).visible = true; rec.layers.forEach(l => { ls(`cadl:${id}:${l.name}`).visible = ls(`cadl:${rec.id}:${l.name}`).visible; }); saveLayerState(); } else ny.prevPaths = [...(rec.prevPaths || []), rec.path];
  const geom = () => { const g = buildCadGeom(JSON.parse(JSON.stringify(data))); cadApplyShift(ny, g); return g; }, bort = i => { l3s.cad.forEach((o, k) => { if (o.userData.cadId === i) { if (o.parent) o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); l3s.cad.delete(k); } }); const t = l3s.text.get(i); if (t) { l3sDisposeMeshes(t.meshes); l3s.text.delete(i); } };
  const gammal = kopia ? null : { rec, g: cadGeom.get(rec.id) }, klar = () => { buildCadSnap(); renderCad(); l3sRefresh(0); l3LayersRender(); l3uGizmo(true); };
  const fram = async () => { bort(id); cadGeom.set(id, geom()); const p = saveSiteItem(ny, false, { record: false }); klar(); l3ssSelect({ kind: "cad", id }, true); await p; };
  const bak = async () => { bort(id); if (kopia) { cadGeom.delete(id); if (l3ss.sel && l3ss.sel.id === id) l3ssSelect(null); const p = saveSiteItem(ny, true, { record: false }); klar(); await p; } else { cadGeom.set(id, gammal.g); const p = saveSiteItem(gammal.rec, false, { record: false }); klar(); await p; } };
  l3VPush(bak, fram, kopia ? "kopiera ritning" : "vrid ritning"); await fram();
}
/* Punktmolnets läge i plan: sparas per moln på den här datorn och läggs på när molnet läses in igen. */
const l3uPcSkift = id => (l3Prefs().pcShift || {})[id] || [0, 0];
function l3uPcFlytt(c, dx, dy, dz) {
  const R = v => Math.round(v * 1000) / 1000, s = l3uPcSkift(c.id), i = c.info; i.center = [i.center[0] + dx, i.center[1] + dy, i.center[2]]; i.min = [i.min[0] + dx, i.min[1] + dy, i.min[2]]; i.max = [i.max[0] + dx, i.max[1] + dy, i.max[2]];
  (c.edits || []).forEach(e => { if (e.O) e.O = [e.O[0] + dx, e.O[1] + dy, e.O[2]]; }); if ((c.edits || []).length && typeof l3peSave === "function") l3peSave(c);
  l3SetPref("pcShift", { ...(l3Prefs().pcShift || {}), [c.id]: [R(s[0] + dx), R(s[1] + dy)] }); c.dz = R((c.dz || 0) + dz); c.src.dz = c.dz; l3pcPlace(c); l3pcRemember(c.src, c.visible); if (dz) l3pcRecolor(); l3ssHighlight(); l3LayersRender(); l3RenderSide(); l3Render();
}
function l3uRdStall(d, st) { Object.assign(d, { o: st.o.slice(), rot: st.rot, az: st.az }); l3rdTouch(d); l3rdRefresh(d, { place: 1 }); l3rdSyncFields(d); l3uGizmo(true); }
async function l3uUtfor(m, T, kopia, tyst) {
  if (!m || !l3uNagot(T)) return false; const op = kopia ? "copy" : T.deg ? "rotate" : "move", nej = l3uNej(m, op) || (T.deg ? l3uNej(m, "rotate") : ""); if (nej) { l3Toast(nej); return false; }
  const d = T.d || l3uNoll(), D = l3uMatris(T), O = l3.O, h0 = l3VHist.u.length, C = T.C || l3uNoll(), Cw = [C.x + O[0], C.y + O[1]], nyMark = [];
  for (const x of m) {
    if (x.kind === "place") {
      let list = placements.filter(p => x.ids.includes(p.id)); if (!kopia && list.some(p => p.locked)) { l3LockWarn(list); list = list.filter(p => !p.locked); } if (!list.length) continue; placeSnapshot();
      if (kopia) list = l3MakeCopies(list.map(p => p.id), [l3uNoll()]).map(id => placements.find(p => p.id === id));
      list.forEach(p => { if (T.deg) placeRotateAbout(p, Cw[0], Cw[1], T.deg); placeShift(p, d.x, d.y, d.z); placeTouch(p); l3RebuildOne(p); }); if (kopia) nyMark.push(...list.map(p => p.id)); l3Changed();
    } else if (x.kind === "part") {
      if (x.ents.some(e => !e.mesh.userData.l3b.ranges[e.ri].guid)) { l3Toast("Någon byggnadsdel saknar id i IFC-filen och kan därför inte flyttas eller kopieras."); continue; }
      const Om = new THREE.Matrix4().makeTranslation(O[0], O[1], O[2]), Dg = Om.clone().multiply(D).multiply(Om.clone().invert()), ents = x.ents.map(e => ({ mesh: e.mesh, ri: e.ri, key: e.key }));
      if (kopia) l3bmCopyAccept(ents, D, Dg); else { const kor = (a, b) => { l3bmApplyDelta(ents, a, b); l3bsSet(ents); }; l3VPush(() => kor(D.clone().invert(), Dg.clone().invert()), () => kor(D, Dg), T.deg ? "vrid" : "flytt"); kor(D, Dg); }
    } else if (x.kind === "cad") {
      if (kopia || T.deg) { try { await l3uCadNy(x.o, T, kopia); } catch (e) { l3Toast("Ritningen kunde inte sparas: " + e.message); } } else { const s = cadShiftOf(x.o); l3ssCadMove(x.o, [s[0] + d.x, s[1] + d.y], (Number(x.o.z3) || 0) + d.z); }
    } else if (x.kind === "pdf") { const b = l3uLada([x]).getCenter(l3uNoll()), q = b.clone().applyMatrix4(D).sub(b); l3ssPdfMove(q.x, q.y, d.z, T.deg || 0); }
    else if (x.kind === "pc") { const c = x.o; l3VPush(() => l3uPcFlytt(c, -d.x, -d.y, -d.z), () => l3uPcFlytt(c, d.x, d.y, d.z), "flytta punktmoln"); l3uPcFlytt(c, d.x, d.y, d.z); }
    else if (x.kind === "rd") {
      let r = x.o; if (r.lock && !kopia) { l3Toast("Ritningen är låst. Släpp låset först."); continue; }
      const p0 = l3uV(r.o[0] - O[0], r.o[1] - O[1], r.o[2] - O[2]).applyMatrix4(D), v0 = { o: r.o.slice(), rot: Number(r.rot) || 0, az: Number(r.az) || 0 }, v1 = { o: [p0.x + O[0], p0.y + O[1], p0.z + O[2]], rot: v0.rot, az: v0.az };
      if (T.deg) { if (r.plane === "vert") v1.az += T.deg; else { const mal = D.clone().multiply(l3rdMatrix(r)).elements, fel = s => { const e = l3rdMatrix({ ...r, ...v1, rot: v0.rot + s * T.deg }).elements; return Math.abs(e[0] - mal[0]) + Math.abs(e[1] - mal[1]); }; v1.rot += (fel(1) <= fel(-1) ? 1 : -1) * T.deg; } }
      if (kopia) { const c = { ...JSON.parse(JSON.stringify(l3rdClean(r))), ...v1, id: ghNewId(), name: r.name + " (kopia)", local: r.local, lock: false }, in_ = () => { l3rd.gone.delete(c.id); if (!l3rd.list.includes(c)) l3rd.list.push(c); l3rdTouch(c); l3rdRender(); return l3rdShow(c).then(() => l3rdSelect(c.id)); }; l3VPush(() => { l3rdSelect(null); l3rdClearOne(c); c._e = null; l3rd.list = l3rd.list.filter(q => q !== c); l3rd.gone.add(c.id); l3rd.dirty.delete(c.id); l3rdTouch(null); l3rdRender(); }, in_, "kopiera ritning"); await in_(); }
      else { l3VPush(() => l3uRdStall(r, v0), () => l3uRdStall(r, v1), T.deg ? "vrid ritning" : "flytta ritning"); l3uRdStall(r, v1); }
    }
  }
  /* Flera slag på en gång blir ett steg i ångra. */
  if (l3VHist.u.length > h0 + 1) { const del = l3VHist.u.splice(h0); l3VPush(() => del.slice().reverse().forEach(q => q.undo()), () => del.forEach(q => q.redo()), del[0].label); }
  if (nyMark.length) l3SelectIds(nyMark, { keepIfc: true });
  if (!tyst) l3Status(`${kopia ? "Kopierat" : T.deg ? "Vridet" : "Flyttat"} ${T.deg ? l3Fmt(T.deg, 1) + "°" : l3Fmt(d.length()) + ` m (X ${l3Fmt(d.x)}, Y ${l3Fmt(d.y)}, höjd ${l3Fmt(d.z)})`}. Ctrl+Z ångrar.`);
  l3uGizmo(true); return true;
}

/* ---- Handtaget (samma pilar och ring som på 3D-objekten) ---- */
function l3uGizmo(om) {
  if (!l3 || !l3.gizmo || l3.gizmo.dragging || (l3.gizmoR && l3.gizmoR.dragging)) return; const m = l3uMal(), g = l3.gizmo, vill = l3uAnnat(m) && l3.tool === "select" && !l3.addType && !l3.clipPick && !(l3ss.sel && l3ss.pivMode) && !(l3rd.fit || l3rd.crop) && !(typeof l3pe !== "undefined" && l3pe.id);
  const nyckel = vill ? m.map(x => x.kind + ":" + (x.o ? x.o.id || "" : x.ids ? x.ids.join() : x.ents.length + (x.ents[0].key || "") + (x.ents[x.ents.length - 1].key || ""))).join("|") : "";
  if (!vill) { if (l3u.proxy && g.object === l3u.proxy) g.detach(); l3u.nyckel = ""; return; }
  if (!om && nyckel === l3u.nyckel && g.object === l3u.proxy) return;
  const P = om || nyckel !== l3u.nyckel || !l3u.plats ? l3uPlats(m) : l3u.plats; l3u.nyckel = nyckel; l3u.plats = P; if (!P) { if (g.object === l3u.proxy) g.detach(); return; }
  if (!l3u.proxy || l3u.proxy.parent !== l3.scene) { l3u.proxy = new THREE.Object3D(); l3u.proxy.userData.bmove = true; l3.scene.add(l3u.proxy); }
  if (!g._l3u) { g._l3u = true; [g, l3.gizmoR].forEach(q => { if (!q) return; q.addEventListener("dragging-changed", e => { if (q.object !== l3u.proxy) return; if (e.value) l3uDragStart(); else l3uDragSlut(); }); q.addEventListener("objectChange", () => { if (q.object === l3u.proxy && l3u.drag) l3uVisa(l3u.drag.m, l3uDragT()); }); }); }
  if (typeof l3mgHide === "function") l3mgHide("cadmove"); l3u.proxy.position.copy(P); l3u.vink = null; l3u.proxy.rotation.set(0, 0, 0); l3u.proxy.updateMatrixWorld(true);
  if (g.mode !== "translate") g.setMode("translate"); g.showX = g.showY = g.showZ = true; if (g.object !== l3u.proxy) g.attach(l3u.proxy); if (typeof l3GzApply === "function") l3GzApply(); if (l3uNej(m, "rotate") && l3.gizmoR) l3.gizmoR.detach(); l3Render();
}
function l3uDragStart() { const m = l3uMal(); if (!m) return; l3u.drag = { m, P: l3u.proxy.position.clone(), r: l3u.proxy.rotation.z }; }
const l3uDragT = () => ({ C: l3u.drag.P, deg: Math.round((l3u.proxy.rotation.z - l3u.drag.r) * 1800 / Math.PI) / 10, d: l3u.proxy.position.clone().sub(l3u.drag.P) });
function l3uDragSlut() { const D = l3u.drag; if (!D) return; const T = l3uDragT(), kop = typeof l3gx !== "undefined" && (l3gx.copy || l3gx.ctrl); l3u.drag = null; l3uVisaSlut(); setTimeout(() => { l3uUtfor(D.m, T, kop).then(ok => { if (!ok) l3uGizmo(true); }); }, 0); }

/* ---- Vad ligger under pekaren? Används när man trycker direkt med ett verktyg. ---- */
function l3uRitnVid(e, max) {
  if (typeof l3rd === "undefined") return null; const ray = l3MouseRay(e); let ut = null;
  l3rd.list.forEach(d => { const S = d._e && d._e.S; if (!S || !d.vis || !d._e.group.visible) return; const M = l3rdMatrix(d), I = M.clone().invert(), a = ray.origin.clone().applyMatrix4(I), b = ray.direction.clone().transformDirection(I), q = ray.origin.clone().add(ray.direction).applyMatrix4(I).sub(a); if (Math.abs(q.z) < 1e-12) return; const t = -a.z / q.z; if (t <= 0 || t > (max || Infinity) + 0.02) return; const x = a.x + q.x * t, y = a.y + q.y * t, c = l3rdCropRect(d, S); if (x < c[0] || x > c[2] || y < c[1] || y > c[3]) return; if (!ut || t < ut.t) ut = { d, t, point: ray.origin.clone().addScaledVector(ray.direction, t) }; });
  return ut;
}
function l3uVal(kind, id) { if (l3.sel.size) l3SelectIds([]); if (l3bs.sel.length) l3bsClear(); if (kind === "rd") { if (l3ss.sel) l3ssSelect(null, true); l3rdSelect(id); } else { if (l3rd.sel) l3rdSelect(null); l3ssSelect({ kind, id }); } }
function l3uTaVid(e) {
  const h = l3Ray(e, l3Surfaces())[0], r = l3uRitnVid(e, h && h.object !== l3.planMesh ? h.distance : null); if (r) { l3uVal("rd", r.d.id); return true; }
  const ent = h && l3bsFromHit(h); if (ent) { l3bsTap(h, false); return true; } const c = l3ssCadAt(e); if (c) { l3uVal("cad", c.id); return true; }
  const p = typeof l3pcPick === "function" && l3pcPick(e); if (p && p.cloud) { l3uVal("pc", p.cloud.id); return true; } return false;
}

/* ---- Åtgärder med samma namn för allt ---- */
const l3uGor = {
  zoom: () => l3View("sel"), hide: () => l3HideSel(), solo: () => l3Isolate(), move: () => l3SetTool("move"), rotate: () => l3SetTool("rotate"), align: () => l3SetTool("align"), exakt: () => l3OpenSpecial("move"), rad: () => l3OpenSpecial("copy"), drop: () => l3DropSel(),
  copy: () => { l3SetTool("move"); l3t.copyMode = true; l3RenderSnapBar(); l3Status("Kopiera: tryck på punkten du kopierar från, sedan dit kopian ska."); }, dup: () => l3DuplicateSel(), export: () => l3ExportSelected(), del: () => l3DeleteSel(),
  lock: () => { const m = l3uMal(); if (m && m[0].kind === "rd") { m[0].o.lock = !m[0].o.lock; l3rdTouch(m[0].o); l3rdPanel(m[0].o); l3rdRender(); l3Status(m[0].o.lock ? "Ritningen är låst." : "Ritningen är upplåst."); } else l3LockToggle(); },
};
function l3uKor(op) { const nej = l3uNej(l3uMal(), op); if (nej) { l3Toast(nej); return; } l3uGor[op](); }
/* Raderna i högerklicksmenyn: alltid samma ordning och ord. m = vad som är markerat, fore = markera först (rader i panelen). */
function l3uMeny(m, fore) {
  const rad = (t, op, ic, kbd, x) => { const nej = l3uNej(m, op); return [t, async () => { if (fore) await fore(); l3uKor(op); }, { ic, kbd, nej, ...x }]; }, n = m.reduce((a, x) => a + (x.ids ? x.ids.length : x.ents ? x.ents.length : 1), 0), last = m[0].kind === "rd" ? !!m[0].o.lock : m[0].kind === "place" && l3LockState() === 1;
  return {
    vy: [rad("Zooma hit", "zoom", "target", "Skift+F"), rad("Dölj", "hide", "eyeoff", "H"), rad(n > 1 && !l3uModell(m) ? "Visa bara de markerade" : "Visa bara den här", "solo", "locate", "I"), l3nmDolt() ? l3nmVisa() : null],
    flytta: [rad("Flytta", "move", "move", "M"), rad("Flytta exakt…", "exakt", "sliders"), rad("Vrid", "rotate", "rotcw", "Q"), rad("Rikta kant mot kant", "align", "setsquare", "A"), rad("Ställ på ytan", "drop", "download")],
    kopiera: [rad("Kopiera hit och dit", "copy", "copy"), rad("Duplicera", "dup", "files", "Ctrl+D"), rad("Kopiera i rad eller cirkel…", "rad", "grid", "", { nej: l3uNej(m, "copy") }), rad(last ? "Lås upp" : "Lås på plats", "lock", last ? "unlock" : "lock")],
    ut: [rad("Exportera…", "export", "upload"), rad("Ta bort", "del", "trash", "Del", { danger: true })],
  };
}

(function l3uStart() {
  if (typeof l3ToolTap !== "function" || typeof l3bsSet !== "function") return; const B = l3u.bas, byt = (n, f) => { const g = window[n]; if (typeof g !== "function") { console.warn("Saknar " + n); return; } B[n] = g; window[n] = function () { return l3uPa() ? f.call(this, g, ...arguments) : g.apply(this, arguments); }; };
  const annat = () => { const m = l3uMal(); return l3uAnnat(m) ? m : null; };
  byt("l3ToolTargets", (g, s, e) => { let m = annat(); if (m) { l3u.akt = m; return ["__u"]; } if (!(s && s.placeId) && !l3.sel.size && e && l3uTaVid(e)) { m = annat(); if (m) { l3u.akt = m; return ["__u"]; } } l3u.akt = null; return g(s, e); });
  byt("l3ToolTap", (g, e) => {
    const t = l3.tool; if (l3t.step === 0 && /^(move|rotate|align)$/.test(t) && !(typeof l3d !== "undefined" && l3d.rec)) {
      const s = l3Snap(e), m0 = annat(); if (s && s.placeId && !m0 && !l3.sel.size) { l3u.akt = null; return g(e); }
      if (!m0 && !l3.sel.size && !(s && s.placeId)) l3uTaVid(e); const m = annat(); if (!m) { l3u.akt = null; return g(e); }
      const nej = l3uNej(m, t === "move" && l3t.copyMode ? "copy" : t); if (nej) { l3Toast(nej); return true; }
      if (t === "align") { if (!s) return true; l3u.akt = m; l3t.objs = []; l3t.A1 = s.point.clone(); l3t.step = 1; l3Busy(true); l3Status("Tryck en andra punkt längs samma kant på objektet."); return true; }
      if (t === "rotate" && l3.sel.size) { l3u.akt = m; l3t.objs = []; l3t.C = s.point.clone(); l3t.step = 1; l3Busy(true); l3Status("Tryck en punkt som visar utgångsriktningen."); return true; }
    }
    return g(e);
  });
  byt("l3Preview", (g, objs, o = {}) => { if (l3u.akt) { if (o.delta || o.deg) l3uVisa(l3u.akt, { C: o.C || null, deg: o.deg || 0, d: o.delta || null }); return; } return g(objs, o); });
  byt("l3Restore", (g, o) => { l3uVisaSlut(); return g(o || []); });
  byt("l3ToolCancel", g => { l3uVisaSlut(); const r = g(); l3u.akt = null; return r; });
  byt("l3MoveTo", (g, T) => { const m = l3u.akt; if (!m) { l3u.kopia = null; return g(T); } const d = T.clone().sub(l3t.base), k = !!l3t.copyMode; l3ToolCancel(); l3uUtfor(m, { d }, k).then(ok => { if (ok && k) { l3u.kopia = { m, d }; l3.lastArray = { src: [], made: [], d }; l3Status(`Kopierat ${l3Fmt(d.length())} m bort. Skriv *5 + Enter för 5 kopior i rad, eller /5 för 5 jämnt fördelade fram till punkten.`); } }); });
  byt("l3ArrayRepeat", async (g, op, n) => { const K = l3u.kopia; if (!K) return g(op, n); if (!(n >= 1) || n > 200) return g(op, 999); l3Undo(); const h = l3VHist.u.length; for (let i = 1; i <= n; i++) await l3uUtfor(K.m, { d: K.d.clone().multiplyScalar(op === "/" ? i / n : i) }, true, true); if (l3VHist.u.length > h + 1) { const del = l3VHist.u.splice(h); l3VPush(() => del.slice().reverse().forEach(q => q.undo()), () => del.forEach(q => q.redo()), "kopior"); } l3Status(`${n} kopior klara. Ctrl+Z ångrar.`); });
  byt("l3RotateBy", (g, deg) => { const m = l3u.akt; if (!m) return g(deg); const C = l3t.C.clone(); l3ToolCancel(); l3uUtfor(m, { C, deg }); });
  byt("l3Commit", (g, fn) => { const m = l3u.akt; if (!m) return g(fn); const A = l3t.A1, X = l3t.B1; if (!A || !X) return; const p = { x: A.x + l3.O[0], y: A.y + l3.O[1], z: 0, dz: 0, rot: 0 }; fn(p); const deg = l3Norm(p.rot); l3uVisaSlut(); l3uUtfor(m, { C: A.clone(), deg, d: X.clone().sub(A) }); });
  byt("l3ZoomSelected", g => { const m = annat(); if (!m) return g(); const b = l3uLada(m); if (b.isEmpty()) return; l3FlyTo(b.getCenter(l3uNoll()), Math.max(4, b.getSize(l3uNoll()).length() * 1.1)); });
  byt("l3HideSel", g => {
    const m = annat(); if (!m || m[0].kind === "place" || m[0].kind === "part") return g(); const { kind, o } = m[0];
    if (kind === "cad") { setLayersVisible(["cad:" + o.id], false); l3ssSelect(null); l3sRefresh(0); } else if (kind === "pc") { l3pcShow(o.id, false); l3ssSelect(null); } else if (kind === "pdf") { if (l3Prefs().plan !== false) l3lToggle("plan"); l3ssSelect(null); } else { l3rdSelect(null); o.vis = false; l3rdTouch(o); l3rdClearOne(o); o._e = null; l3rdRender(); l3Render(); }
    l3LayersRender(); l3Toast("Dold. Tänd den igen under Lager.");
  });
  byt("l3Isolate", g => { const m = annat(); if (!m || m[0].kind === "place" || m[0].kind === "part") return g(); return l3IsoRun("visa bara markerade", () => { l3.placeMeshes.forEach((q, id) => { l3.hidden.add(id); q.visible = false; }); l3.isolated = true; if (l3.objMesh) l3.objMesh.visible = false; l3.groups.bldg.visible = false; l3UpdateHidden(); l3Toast("Visar bara den markerade.", "Visa alla", l3ShowAll); }); });
  byt("l3DuplicateSel", g => { const m = annat(); if (!m) return g(); const nej = l3uNej(m, "dup"); if (nej) { l3Toast(nej); return; } const b = l3uLada(m); if (!b.isEmpty()) return l3uUtfor(m, { d: l3uV(b.max.x - b.min.x + 0.5) }, true); });
  byt("l3CopySel", g => { const m = annat(); if (!m) { l3u.klipp = null; return g(); } const nej = l3uNej(m, "copy"); if (nej) { l3Toast(nej); return; } l3u.klipp = { m, P: l3uPlats(m) }; l3.clip = null; l3Toast("Kopierat – Ctrl+V klistrar in vid markören."); });
  byt("l3Paste", (g, at) => { const K = l3u.klipp; if (!K) return g(at); const P = at || l3.lastPoint; return l3uUtfor(K.m, { d: P ? P.clone().sub(K.P) : l3uV(1, 1) }, true); });
  byt("l3DropSel", g => {
    const m = annat(); if (!m) return g(); const b = l3uLada(m); if (b.isEmpty()) return; const c = b.getCenter(l3uNoll()), egna = m.some(x => x.kind === "part") ? new Set(m.find(x => x.kind === "part").ents.map(e => l3bsKey(e.mesh, e.ri))) : new Set(), ray = new THREE.Raycaster(l3uV(c.x, c.y, b.min.z + 0.05), l3uV(0, 0, -1)), ids = m.filter(x => x.kind === "place").flatMap(x => x.ids);
    const ytor = l3Surfaces(ids.length ? new Set(ids) : undefined).filter(o => !(m[0].kind === "pdf" && o === l3.planMesh)); const h = ray.intersectObjects(ytor, true).filter(q => q.object.visible && !q.object.userData.noHit && q.object.type !== "LineSegments" && l3VisibleChain(q.object)).find(q => { const e = l3bsFromHit(q); return !e || !egna.has(l3bsKey(e.mesh, e.ri)); });
    if (!h) { l3Toast("Det finns ingen yta under."); return; } const dz = h.point.z - b.min.z; if (Math.abs(dz) < 5e-4) { l3Toast("Står redan på ytan."); return; } l3uUtfor(m, { d: l3uV(0, 0, dz) });
  });
  byt("l3DeleteSel", g => { const m = annat(); if (!m) return g(); const nej = l3uNej(m, "del"); if (nej) { l3Toast(nej); return; } const hel = l3uModell(m), x = m[0]; if (hel && !hel.copies) { return l3lForget(hel.id); } if (m.some(q => q.kind === "part")) l3bmCopyDelete(); if (x.kind === "place") return g(); if (x.kind === "cad") { return deleteCad(x.o).then(() => { if (!cads().some(r => r.id === x.o.id)) { l3ssSelect(null); l3sRefresh(0); l3LayersRender(); } }); } if (x.kind === "pc") return l3pcAskForget(x.o.id); if (x.kind === "rd") { l3rdPanel(x.o); const b = document.querySelector('#v3RdPanel [data-rd-act="del"]'); if (b) b.click(); } });
  byt("l3ExportSelected", async g => {
    const m = annat(); if (!m || m[0].kind === "place" || m[0].kind === "part") return g(); const { kind, o } = m[0];
    if (kind === "cad") { l3RenderSide(); const b = document.getElementById("v3SsIfc"); if (b) b.click(); return; } if (kind === "pc") return l3pxRun(o, "kept", (o.edits && o.edits.some(x => !x.off && !x.del)) ? "redigerad" : "hela molnet");
    try { const buf = kind === "rd" ? await l3rdBytes(o) : await (await fetch(await ghReadBinaryUrl(token, o.file_path))).arrayBuffer(), n = kind === "rd" ? o.name + (o.kind === "pdf" ? ".pdf" : "." + (String(o.path || "").split(".").pop() || "png")) : String(o.file_path).split("/").pop(); downloadBlob(new Blob([buf]), n); l3Status(`${n} är sparad som fil.`); } catch (e) { l3Toast("Ritningen kunde inte hämtas: " + e.message); }
  });
  /* Flytta exakt / Kopiera i rad: samma ruta för allt. */
  byt("l3SpSelN", g => { const m = annat(); return m ? m.reduce((a, x) => a + (x.ids ? x.ids.length : x.ents ? x.ents.length : 1), 0) : g(); });
  byt("l3SelCenter", g => { const m = annat(); if (!m) return g(); const c = l3uLada(m).getCenter(l3uNoll()); return { x: c.x + l3.O[0], y: c.y + l3.O[1], z: c.z + l3.O[2] }; });
  byt("l3SpPreview", g => { const m = annat(); if (!m) return g(); l3ClearPrev(); });
  byt("l3SpApply", async g => {
    const m = annat(); if (!m || !l3Sp) return g(); const v = l3Sp.v, kop = l3Sp.mode === "copy", N = x => Number(x) || 0; if (v.tab === "mir") { l3Toast(l3uNej(m, "mirror")); return; } const c = l3SelCenter(), fel = (x, y) => (x === "" || x == null ? y : N(x));
    const n = kop ? Math.max(1, Math.min(200, Math.round(N(v.tab === "rot" ? v.rn : v.n) || 1))) : 1, h = l3VHist.u.length; for (let i = 1; i <= n; i++) await l3uUtfor(m, v.tab === "rot" ? { C: l3uV(fel(v.x0, c.x) - l3.O[0], fel(v.y0, c.y) - l3.O[1]), deg: N(v.ang) * i, d: l3uV(0, 0, N(v.rdz) * i) } : { d: l3uV(N(v.dx) * i, N(v.dy) * i, N(v.dz) * i) }, kop, n > 1);
    if (l3VHist.u.length > h + 1) { const del = l3VHist.u.splice(h); l3VPush(() => del.slice().reverse().forEach(q => q.undo()), () => del.forEach(q => q.redo()), "kopior"); } if (n > 1) l3Status(`${n} kopior klara. Ctrl+Z ångrar.`); l3SpRefresh();
  });
  /* Handtaget */
  byt("l3RefreshSel", g => { const r = g(); l3uGizmo(true); return r; });
  byt("l3ssCadGizmo", (g, r) => { if (l3ss.pivMode) { if (l3.gizmo.object === l3u.proxy) l3.gizmo.detach(); l3u.nyckel = ""; return g(r); } l3uGizmo(true); });
  byt("l3SetTool", (g, t) => { const r = g(t); l3uGizmo(); return r; });
  byt("l3numTarget", g => { const o = l3 && l3.gizmo.object; if (!o || o !== l3u.proxy) return g(); o.userData.bmove = false; try { return g(); } finally { o.userData.bmove = true; } });
  byt("l3numApply", (g, txt) => { const t = l3num.target; if (!t || l3.gizmo.object !== l3u.proxy) return g(txt); const m = annat(); if (!m) return false; let T; if (t.kind === "rot") { const v = l3numParse(txt); if (v == null) return false; T = { C: l3u.proxy.position.clone(), deg: v }; } else if (t.axis === "XY") { const [a, b] = String(txt).split(";").map(l3numParse); if (a == null) return false; T = { d: l3uV(a, b || 0) }; } else { const v = l3numParse(txt); if (v == null) return false; T = { d: l3uV(...l3numDir(t.axis)).multiplyScalar(v) }; } l3uUtfor(m, T); return true; });
  /* Punktmoln: läget i plan läggs på när molnet läses in. */
  byt("l3pcBuildInit", (g, src, data) => { const s = l3uPcSkift(src.id); if (!s[0] && !s[1]) return g(src, data); const i = data.info, f = a => [a[0] + s[0], a[1] + s[1], a[2]]; return g(src, { ...data, info: { ...i, center: f(i.center), min: f(i.min), max: f(i.max) } }); });
  /* Ritningar i 3D går att markera direkt i bilden, som allt annat. */
  byt("l3Tap", (g, e) => { if (l3.tool === "select" && !l3.addType && !l3.clipPick && !l3.vPick && !l3.dlgPick && !l3.phPick && !l3rd.fit && !l3rd.crop && !(typeof l3d !== "undefined" && l3d.rec) && !(typeof l3w !== "undefined" && l3w.picking) && l3rd.list.length && !l3PlaceAt(e)) { const h = l3Ray(e, l3Surfaces())[0], r = l3uRitnVid(e, h && h.object !== l3.planMesh ? h.distance : null); if (r) { l3HideMenus(); l3uVal("rd", r.d.id); return; } if (l3rd.sel) l3rdSelect(null); } return g(e); });
  /* Tangenter: pilar, PageUp/PageDown, komma/punkt och Delete */
  byt("l3KeyCustom", (g, e) => {
    if (g(e)) return true; const m = l3.tool === "select" && !e.ctrlKey && !e.metaKey && !e.altKey ? annat() : null; if (!m) return false;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); l3DeleteSel(); return true; } if (e.key === "h" || e.key === "H" || e.key === "i" || e.key === "I") return false;
    const st = l3StepVal() * (e.shiftKey ? 10 : 1), rs = (({ 0.1: 5, 0.5: 15, 1: 45 })[l3StepVal()] || 1), R = l3ScreenAxis(1, 0), U = l3ScreenAxis(0, 1), f = { ArrowLeft: [-st * R[0], -st * R[1], 0, 0], ArrowRight: [st * R[0], st * R[1], 0, 0], ArrowUp: [st * U[0], st * U[1], 0, 0], ArrowDown: [-st * U[0], -st * U[1], 0, 0], PageUp: [0, 0, st, 0], PageDown: [0, 0, -st, 0], ",": [0, 0, 0, rs], ".": [0, 0, 0, -rs] }[e.key]; if (!f) return false;
    e.preventDefault(); const nej = f[3] ? l3uNej(m, "rotate") : ""; if (nej) { l3Toast(nej); return true; }
    const P = l3u.pil || (l3u.pil = { m, C: l3uPlats(m), deg: 0, d: l3uNoll(), t: 0 }); P.d.add(l3uV(f[0], f[1], f[2])); P.deg += f[3]; l3uVisa(P.m, P); clearTimeout(P.t); P.t = setTimeout(() => { l3u.pil = null; l3uVisaSlut(); l3uUtfor(P.m, P); }, 450); return true;
  });
  /* Snabbraden under modellen: samma knappar för allt. Det som inte går är grått och säger varför. */
  const KN = [["copy", "Kopiera hit och dit", "copy", "t:rotate"], ["align", "Rikta kant mot kant", "setsquare", "t:rotate"], ["drop", "Ställ på ytan", "download", "t:rotate"], ["exakt", "Flytta exakt…", "sliders", "t:rotate"], ["export", "Exportera…", "upload", "v:sel"]], OP = { "t:move": "move", "t:rotate": "rotate", "k:lock": "lock", "c:dup": "dup", "c:hide": "hide", "c:iso": "solo", "c:del": "del", "v:sel": "zoom" };
  byt("l3UiTick", g => {
    g(); const bar = document.getElementById("v3CtxBar"), m = l3uMal(); if (!bar) return;
    if (!bar.querySelector("[data-l3u]")) { KN.slice().reverse().forEach(([op, tip, ic, efter]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.l3u = op; b.dataset.tip = tip; b.innerHTML = uiIcon(ic); bar.querySelector(`[data-cb="${efter}"]`).after(b); }); bar.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !l3uPa()) return; const op = b.dataset.l3u || OP[b.dataset.cb]; if (op && (b.dataset.l3u || l3uAnnat(l3uMal()))) { e.stopPropagation(); l3uKor(op); } }, true); }
    const visa = !!m && l3UiGet().locked && !(typeof l3x !== "undefined" && l3x.on); bar.classList.toggle("hidden", !visa); bar.dataset.ifc = ""; if (!m) return; const hel = l3uModell(m), n = m.reduce((a, x) => a + (x.ids ? x.ids.length : x.ents ? x.ents.length : 1), 0);
    const c = document.getElementById("v3CbN"); if (c) c.textContent = hel ? "Hel modell" : n > 1 ? n + " valda" : "1 vald"; const lb = document.getElementById("v3CbLock"); if (lb) { lb.style.display = ""; if (m[0].kind === "rd") { lb.innerHTML = m[0].o.lock ? L3UI_ICO.lock : L3UI_ICO.unlock; lb.dataset.tip = m[0].o.lock ? "Lås upp" : "Lås på plats"; } }
    bar.querySelectorAll("button").forEach(b => { const op = b.dataset.l3u || OP[b.dataset.cb], nej = op ? l3uNej(m, op) : /p:paint|x:open/.test(b.dataset.cb || "") && m.some(x => !/place|part/.test(x.kind)) ? "x" : ""; b.classList.toggle("v3-nej", !!nej && nej !== "x"); if (nej === "x") b.style.display = "none"; else if (b.id !== "v3CbLock") b.style.display = ""; b.dataset.tip0 = b.dataset.tip0 || b.dataset.tip; if (b.id !== "v3CbLock") b.dataset.tip = nej && nej !== "x" ? nej : b.dataset.tip0; }); l3uGizmo();
  });
})();

/* ---- Objektets riktning: även modeller, modelldelar, CAD, ritningar och flera markerade ---- */
function l3uVinkel(m) {
  const x = m && m[0]; if (!x) return 0; const falsk = (pos, M, i0, n) => { const steg = Math.max(1, Math.floor(n / 6000)), a = [], v = l3uNoll(); for (let i = i0; i < i0 + n; i += steg) { v.fromBufferAttribute(pos, i).applyMatrix4(M); a.push(v.x, v.y, 0); } return a; };
  const lada = a => { const o = { rotation: { z: 0 }, children: [], userData: {}, updateMatrixWorld() {} }; o.traverse = f => f({ isMesh: true, userData: {}, geometry: { attributes: { position: new THREE.BufferAttribute(new Float32Array(a), 3) } }, matrixWorld: new THREE.Matrix4() }); return l3uObjV(o); };
  if (x.kind === "place") { const g = l3.placeMeshes.get(x.ids[0]); return g ? l3uObjV(g) : 0; }
  if (x.kind === "part") { let a = []; const st = Math.max(1, Math.floor(x.ents.length / 60)); for (let k = 0; k < x.ents.length; k += st) { const e = x.ents[k], q = e.mesh.userData.l3b.ranges[e.ri]; a = a.concat(falsk(e.mesh.geometry.getAttribute("position"), e.mesh.matrixWorld, q.start, x.ents.length > 1 ? Math.min(q.count, 300) : q.count)); } return a.length ? lada(a) : 0; }
  if (x.kind === "cad") {   // den riktning som de flesta (längsta) linjerna har
    const g = cadGeom.get(x.o.id), H = new Float64Array(180), S = new Float64Array(180); if (!g) return 0; let kvar = 40000; g.groups.forEach(gr => (gr.raw || []).forEach(p => { for (let j = 2; j < p.length && kvar > 0; j += 2, kvar--) { const dx = p[j] - p[j - 2], dy = p[j + 1] - p[j - 1], l = Math.hypot(dx, dy); if (!l) continue; let w = Math.atan2(dy, dx) * 180 / Math.PI % 90; if (w < 0) w += 90; const b = Math.round(w * 2) % 180, d = w - b / 2; H[b] += l; S[b] += l * (d < -45 ? d + 90 : d > 45 ? d - 90 : d); } }));
    let b = 0; for (let i = 1; i < 180; i++) if (H[i] > H[b]) b = i; if (!H[b]) return 0; let w = b / 2 + S[b] / H[b]; if (w > 45) w -= 90; return Math.abs(w) < .05 ? 0 : w * Math.PI / 180;
  }
  if (x.kind === "rd") { const S = x.o._e && x.o._e.S; if (!S) return 0; const a = l3rdW(x.o, 0, 0), b = l3rdW(x.o, S.W, 0), w = Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6 || Math.abs(w) < 1e-5 ? 0 : w; }
  return 0;
}
let l3uObjV = () => 0;
window.addEventListener("load", () => {
  if (typeof l3GzObjAngle !== "function") return; l3uObjV = l3GzObjAngle;
  l3GzObjAngle = function (o) {
    if (o && o === l3u.proxy) { if (l3u.vink == null) { try { l3u.vink = l3uVinkel(l3uMal()); } catch (e) { l3u.vink = 0; } } return l3u.vink + o.rotation.z; }
    if (o && typeof l3gx !== "undefined" && o === l3gx.pivot) { const g = l3.placeMeshes.get([...l3.sel][0]); return g ? l3uObjV(g) : o.rotation.z; }
    return l3uObjV(o);
  };
  /* Handtagets lilla meny (lås, steg, rymd) även för modeller, CAD och ritningar. */
  l3nlOm("l3GzPlace", (f0, a) => { const o = l3 && l3.gizmo && l3.gizmo.object; if (!o || o !== l3u.proxy || !l3ny.on) return f0(...a); o.userData.bmove = false; try { return f0(...a); } finally { o.userData.bmove = true; } });
  const t = setInterval(() => { if (typeof l3 === "undefined" || !l3 || !l3.gizmoR) return; clearInterval(t); [l3.gizmo, l3.gizmoR].forEach(g => g.addEventListener("dragging-changed", e => { if (!e.value) setTimeout(() => { if (l3.gizmo.object) l3GzApply(); }, 0); })); }, 300);
});

/* ---- DXF-redigeringen i 3D: samma uppbyggnad som CAD-redigeringen i 2D – verktygen som ikonrad över vyn, värdena i högerpanelen ---- */
const L3NX_VERK = [["sel", "Markera", "Välj linjer och texter: tryck, Skift lägger till, dra en ruta (Esc)"], ["draw", "Linje", "Rita punkt för punkt. Enter eller dubbelklick avslutar"], ["cont", "Fortsätt", "Rita vidare från änden av en linje"], ["text", "Text", "Tryck där texten ska stå"], 0,
  ["move", "Flytta", "Från en punkt till en annan. Håll Ctrl för att kopiera"], ["rot", "Vrid", "Vridpunkt, utgångsriktning och ny riktning"], 0, ["trim", "Trimma", "Tryck på delen som ska bort"], ["extend", "Förläng", "Tryck nära änden som ska dras ut till närmaste linje"], 0,
  ["del", "Ta bort", "Tar bort det markerade (Delete)"], ["undo", "Ångra", "Ctrl+Z"], ["redo", "Gör om", "Ctrl+Y"], 0, ["las", "Lås 2D", "Planvy rakt uppifrån utan att kameran snurrar"]];
const L3NX_ID = { draw: "v3DxDraw", cont: "v3DxCont", text: "v3DxText", trim: "v3DxTrim", extend: "v3DxExt", las: "v3DxLock" };
const l3nxLage = () => l3d.draw ? (l3d.draw.text ? "text" : l3d.draw.cont ? "cont" : "draw") : l3d.trim ? "trim" : l3d.extend ? "extend" : l3.tool === "move" ? "move" : l3.tool === "rotate" ? "rot" : "sel";
function l3nxVal(k) {
  if (!l3d.rec) return; const nu = l3nxLage(), klick = id => { const b = document.getElementById(id); if (b) b.click(); };
  if (k === "undo" || k === "redo") { klick(k === "undo" ? "v3Undo" : "v3Redo"); return; } if (k === "del") { if (l3d.sel.size) l3dDelete(); return; } if (k === "las") { klick(L3NX_ID.las); return; }
  l3dStopDraw(); l3dToolCancel(); l3d.trim = l3d.extend = false; const verktyg = k === nu ? "select" : k === "move" ? "move" : k === "rot" ? "rotate" : "select"; if (l3.tool !== verktyg) l3SetTool(verktyg); l3RenderSide();
  if (k !== nu && L3NX_ID[k]) klick(L3NX_ID[k]); l3nxSynk();
}
function l3nxSynk() {
  const b = document.getElementById("v3DxBanner"); if (!b || !b.classList.contains("v3-dxverk") || !l3d.rec) return; const nu = l3nxLage();
  b.querySelectorAll("[data-nx]").forEach(x => { const k = x.dataset.nx, pa = k === nu || (k === "las" && l3d.lock2d); x.classList.toggle("on", !!pa); x.setAttribute("aria-pressed", String(!!pa)); if (k === "del") x.disabled = !l3d.sel.size; if (k === "undo" || k === "redo") { const u = document.getElementById(k === "undo" ? "v3Undo" : "v3Redo"); x.disabled = !!(u && u.disabled); } });
}
function l3nxPanel(side) {
  const q = id => side.querySelector("#" + id), n = l3d.sel.size, el = (t, c, h = "") => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; }, falt = (inp, enhet) => { const s = el("span", "nx-falt"); s.append(inp); if (enhet) s.append(el("i", "", enhet)); return s; }, rad = (namn, ...x) => { const r = el("div", "nx-rad", `<span>${namn}</span>`); const h = el("div", "nx-h"); h.append(...x); r.append(h); return r; };
  const knapp = (id, t, prim) => { const b = q(id); b.className = "nx-kn" + (prim ? " prim" : ""); b.innerHTML = t; b.setAttribute("aria-label", t.replace(/<[^>]*>/g, "").trim() || b.title); return b; };
  const ned = q("v3DxDl"); ned.title = "Ladda ner den redigerade ritningen som DXF till datorn"; const ut = el("div", "nx"), huv = el("div", "nx-huv", `<b>CAD-redigering</b><span>${l3d.dirty ? "Osparade ändringar" : "Inga ändringar"}</span>`), spar = el("div", "nx-spar");
  spar.append(knapp("v3DxSave", "Spara som ny", 1), knapp("v3DxDl", typeof cdepSvg === "function" ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>' : "↓"), knapp("v3DxEnd", "Avsluta")); q("v3DxDl"); ned.setAttribute("aria-label", "Ladda ner DXF");
  ut.append(huv, el("div", "nx-namn", escHtml(l3d.rec.name)), spar);
  if (n) {
    const [nl, nt] = l3dSelCount(); ut.append(el("div", "nx-band", `<b>Markerat</b><span>${[nl && `${nl} ${nl === 1 ? "linje" : "linjer"}`, nt && `${nt} ${nt === 1 ? "text" : "texter"}`].filter(Boolean).join(" · ")}</span>`)); const k = el("div", "nx-kropp"), ph = (id, t) => { const i = q(id); i.placeholder = t; return i; };
    if (q("v3DxTs")) k.append(rad("Text", q("v3DxTs"))); if (q("v3DxTh")) k.append(rad("Höjd", falt(q("v3DxTh"), "m")), rad("Vinkel", falt(q("v3DxTr"), "°"), knapp("v3DxTApply", "Ändra")));
    k.append(rad("Flytta", falt(ph("v3DxX", "dX"), "m"), falt(ph("v3DxY", "dY"), "m")), rad("", knapp("v3DxMove", "Flytta"), knapp("v3DxCopy", "Kopiera")), rad("Vrid", falt(ph("v3DxR", "grader"), "°"), knapp("v3DxRot", "Vrid")), rad("Lager", q("v3DxSetLayer"))); ut.append(k);
    const L = new Set([...l3d.ents, ...l3d.texts].filter(x => l3d.sel.has(x.id)).map(x => x.layer)), s = k.querySelector("#v3DxSetLayer"); s.options[0].textContent = L.size === 1 ? [...L][0] : "Flera lager";
  }
  const hint = side.querySelector(".v3-pal-hint"); ut.append(el("div", "nx-band", `<b>Rita på lager</b><span>${l3d.ents.filter(e => !e.del).length} linjer · ${l3d.texts.filter(t => !t.del).length} texter</span>`)); const k2 = el("div", "nx-kropp"); k2.append(rad("Lager", q("v3DxLayer"))); ut.append(k2); if (hint) ut.append(el("p", "nx-tips", hint.innerHTML));
  const dold = el("div", "nx-dold"); ["v3DxSel", ...Object.values(L3NX_ID)].forEach(id => { const b = q(id); if (b) dold.append(b); }); const rest = q("v3DxDel"); if (rest) dold.append(rest); ut.append(dold); side.replaceChildren(ut);
}
window.addEventListener("load", () => {
  l3nlOm("l3dRenderSide", (f0, a) => { const r = f0(...a); if (l3ny.on && l3d.rec) { l3nxPanel(a[0]); l3nxSynk(); } return r; });
  l3nlOm("l3dBanner", (f0, a) => {
    const r = f0(...a), b = document.getElementById("v3DxBanner"); if (!a[0] || !b || !l3ny.on) return r; if (innerWidth < 701) { const P = document.getElementById("v3Pal"), o = document.getElementById("v3PalOpen"); if (P && o) { P.classList.add("hidden"); o.classList.remove("hidden"); } }
    b.className = "v3-dxverk"; b.setAttribute("role", "toolbar"); b.setAttribute("aria-label", "CAD-verktyg"); b.innerHTML = L3NX_VERK.map(v => v ? `<button type="button" data-nx="${v[0]}" title="${v[1]}: ${v[2]}" aria-label="${v[1]}">${v[0] === "las" ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3"/></svg>' : cdepSvg(v[0])}</button>` : "<i></i>").join("");
    b.querySelectorAll("[data-nx]").forEach(x => x.onclick = () => l3nxVal(x.dataset.nx)); l3nxSynk(); return r;
  });
  ["l3SetTool", "l3UndoBtns"].forEach(n => l3nlOm(n, (f0, a) => { const r = f0(...a); if (l3d.rec) l3nxSynk(); return r; }));
});
