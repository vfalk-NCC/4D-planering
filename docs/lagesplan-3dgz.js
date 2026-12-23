/* Flytt- och vridhandtaget, förfinat (Victor 2026-10-24: "förfina det … mycket snyggare och mer subtilt … en smart dropdown … låsa i ett visst gradantal"):
   handtaget är mindre och tunnare, och bredvid det sitter en liten pill (visar aktuellt läge) som öppnar en rullgardin med
   – läge (flytta/vrid), lås till en axel (X, Y eller höjd) och rymd (värld eller objektets egna axlar),
   – steg för förflyttning och vridning (fast, utan att hålla Skift),
   – riktningslås: rörelsen låses längs en vinkel (0° = öster, 90° = norr) – med en tunn hjälplinje i vyn,
   – exakt förflyttning: skriv ett avstånd och flytta objektet så långt längs den låsta riktningen. */
const l3gz = { open: false, more: false, axis: "free", space: "world", dist: 0, ang: 0, lock: null, el: null, guide: null };
const L3GZ_DIST = [0, 0.01, 0.1, 0.25, 0.5, 1], L3GZ_ANG = [0, 1, 5, 15, 45, 90];
const l3gzF = v => v === 0 ? "Fritt" : v < 2 && v !== 1 ? String(v).replace(".", ",") + " m" : v === 1 ? "1 m" : v + "°";

function l3GzLoad() {
  const P = l3Prefs(); l3gz.dist = Number(P.gzDist) || 0; l3gz.ang = Number(P.gzAng) || 0; l3gz.space = P.gzSpace === "local" ? "local" : "world";
}
/* Handtagets utseende och beteende efter inställningarna (anropas när läget, axeln eller rymden ändras). */
function l3GzApply() {
  if (!l3 || !l3.gizmo) return;
  const g = l3.gizmo, rot = g.mode === "rotate", a = l3gz.axis, lock = l3gz.lock != null;
  if (!rot) { if (lock && l3gz.lockObj && g.object) l3gz.lock = l3GzGrad(g.object); g.showX = lock || a === "free" || a === "x" || a === "plan"; g.showY = !lock && (a === "free" || a === "y" || a === "plan"); g.showZ = !lock && (a === "free" || a === "z"); }
  if (!g.spaceQuatFn) { const q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1); g.spaceQuatFn = obj => { if (!obj || g.mode !== "translate") return null; const a = l3gz.lock != null ? l3gz.lock * Math.PI / 180 : l3GzObjAngle(obj); return a ? q.setFromAxisAngle(Z, a) : null; }; }   // "Objekt": handtaget följer figurens riktning även när vinkeln ligger i geometrin
  g.setSpace((l3gz.space === "local" || lock) && !rot ? "local" : "world");   // låst riktning: pilen pekar längs den, inte åt öster
  l3ApplyStep(); l3GzGuide(); l3GzLabel(); l3Render();
}
/* Stegen gäller alltid (inte bara med Skift hållet). */
function l3GzStep() {
  const held = l3.stepHeld ? Number((document.getElementById("v3Step") || {}).value) || 0.1 : 0;
  const dist = l3gz.dist || held, ang = l3gz.ang ? l3gz.ang * Math.PI / 180 : (held ? ({ 0.1: 5, 0.5: 15, 1: 45 }[held] || 15) * Math.PI / 180 : 0);
  l3.gizmo.setTranslationSnap(dist || null); l3.gizmo.setRotationSnap(ang || null); if (l3.gizmoR) l3.gizmoR.setRotationSnap(ang || null);
}
/* Riktningslåset: rörelsen projiceras på den låsta riktningen (från där draget började). */
function l3GzConstrain() {
  if (l3gz.lock == null || !l3 || l3.gizmo.mode !== "translate") return;
  const g = l3.gizmo.object, s = l3.dragStart; if (!g || !s) return;
  const t = l3gz.lock * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t), k = (g.position.x - s.x) * ux + (g.position.y - s.y) * uy;
  g.position.x = s.x + k * ux; g.position.y = s.y + k * uy;
}
/* Tunn streckad hjälplinje längs den låsta riktningen eller axeln. */
function l3GzGuide() {
  if (!l3) return;
  if (l3gz.guide) { l3.scene.remove(l3gz.guide); l3gz.guide.geometry.dispose(); l3gz.guide.material.dispose(); l3gz.guide = null; }
  const o = l3.gizmo.object, dir = l3GzDir(); if (!o || !dir || l3.gizmo.mode !== "translate" || (l3gz.axis === "free" && l3gz.lock == null && l3gz.space !== "local")) { return; }
  const len = 80, p0 = new THREE.Vector3(o.position.x - dir[0] * len, o.position.y - dir[1] * len, o.position.z + (dir[2] ? -dir[2] * len : 0.02)), p1 = new THREE.Vector3(o.position.x + dir[0] * len, o.position.y + dir[1] * len, o.position.z + (dir[2] ? dir[2] * len : 0.02));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0, p1]), new THREE.LineDashedMaterial({ color: l3gz.lock != null ? 0xf59e0b : 0x6d5efc, dashSize: 0.6, gapSize: 0.5, transparent: true, opacity: 0.55, depthTest: false }));
  line.computeLineDistances(); line.renderOrder = 8; line.userData.noHit = true; line.raycast = () => {}; l3.scene.add(line); l3gz.guide = line;
}
/* Objektets egen riktning (radianer). Har objektet en vridning är det den. Annars (t.ex. en ritad kropp där vinkeln ligger i själva geometrin) är det den
   långa sidan på det minsta rektangel-omslaget runt fotavtrycket – så att "Objekt" följer det man ser och inte bara 0°. */
function l3GzObjAngle(o) {
  if (!o) return 0;
  if (Math.abs(o.rotation.z) > 1e-6) return o.rotation.z;
  const key = o.children.length + ":" + (o.userData.gzKey || 0); if (o.userData.gzAngKey === key) return o.userData.gzAng || 0;
  const P = []; o.updateMatrixWorld(true); const v = new THREE.Vector3();
  o.traverse(m => { if (!m.isMesh || m.userData.isSign || m.userData.noHit && !m.userData.placeId || m.userData.shadow || !m.geometry || !m.geometry.attributes.position) return; const pos = m.geometry.attributes.position, st = Math.max(1, Math.floor(pos.count / 3000)); for (let i = 0; i < pos.count; i += st) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); P.push([v.x, v.y]); } });
  let ang = 0;
  if (P.length >= 3) {
    P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    const H = lo.slice(0, -1).concat(up.slice(0, -1)); let best = null;
    for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s2 = Math.sin(t); let x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18;
      H.forEach(q => { const x = q[0] * c + q[1] * s2, y = -q[0] * s2 + q[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      const w = x1 - x0, h = y1 - y0; if (!best || w * h < best.area - 1e-9) best = { area: w * h, t: w >= h ? t : t + Math.PI / 2, kv: Math.abs(w - h) < 0.01 * Math.max(w, h) };   // kv = kvadratiskt: då väljs alltid samma sida
    }
    if (best) { ang = best.t % Math.PI; if (ang > Math.PI / 2) ang -= Math.PI; if (ang <= -Math.PI / 2) ang += Math.PI; if (best.kv) { if (ang > Math.PI / 4 + 1e-3) ang -= Math.PI / 2; else if (ang <= -Math.PI / 4 + 1e-3) ang += Math.PI / 2; } if (Math.abs(ang) < 0.0035) ang = 0; }
  }
  o.userData.gzAngKey = key; o.userData.gzAng = ang; return ang;
}
/* Aktiv riktning [x, y, z] för hjälplinje och exakt förflyttning: låst vinkel, vald axel eller objektets egen riktning. */
function l3GzDir() {
  if (l3gz.lock != null) { const t = l3gz.lock * Math.PI / 180; return [Math.cos(t), Math.sin(t), 0]; }
  if (l3gz.axis === "x" || l3gz.axis === "y" || l3gz.axis === "z") {
    const o = l3.gizmo.object, rot = l3gz.space === "local" && o ? l3GzObjAngle(o) : 0, c = Math.cos(rot), s = Math.sin(rot);
    return l3gz.axis === "x" ? [c, s, 0] : l3gz.axis === "y" ? [-s, c, 0] : [0, 0, 1];
  }
  if (l3gz.space === "local" && l3.gizmo.object) { const r = l3GzObjAngle(l3.gizmo.object); return [Math.cos(r), Math.sin(r), 0]; }
  return null;
}
function l3GzLabel() {
  const t = document.getElementById("v3GzT"); if (!t) return; const rot = l3.gizmo.mode === "rotate", bits = [rot ? "Vrid" : "Flytta"];
  if (rot) bits.push(l3gz.ang ? l3gz.ang + "°-steg" : "fritt");
  else if (l3gz.lock != null) bits.push("låst " + Math.round(l3gz.lock * 10) / 10 + "°"); else if (l3gz.axis === "plan") bits.push("i planet"); else if (l3gz.axis !== "free") bits.push((l3gz.axis === "z" ? "höjd" : l3gz.axis.toUpperCase()) + "-låst"); else bits.push(l3gz.space === "local" ? "objektets axlar" : "fritt");
  if (!rot && l3gz.dist) bits.push(l3gzF(l3gz.dist));
  t.textContent = bits.join(" · "); const b = document.getElementById("v3GzB"); if (b) b.dataset.mode = rot ? "rot" : "mv";
}
/* Liten avläsning vid markören medan man drar: hur långt/vilken vinkel man är från startläget. */
function l3GzReadout() {
  if (!l3 || !l3.gizmo || !l3.dragStart) return; const o = l3.gizmo.object; if (!o) return;
  const host = l3.renderer.domElement.parentElement; let el = document.getElementById("v3GzRd"); if (!el) { el = document.createElement("div"); el.id = "v3GzRd"; el.className = "v3-gz-rd"; host.appendChild(el); }
  const s = l3.dragStart, f = v => (Math.round(v * 100) / 100).toLocaleString("sv-SE"), sg = v => (v >= 0 ? "+" : "−") + f(Math.abs(v));
  let txt;
  if (l3.gizmo.mode === "rotate") { let d = (o.rotation.z - s.r) * 180 / Math.PI; d = ((d + 540) % 360) - 180; txt = `<b>${sg(Math.round(d * 10) / 10)}°</b><span>${Math.round((((o.rotation.z * 180 / Math.PI) % 360) + 360) % 360)}° totalt</span>`; }
  else { const dx = o.position.x - s.x, dy = o.position.y - s.y, dz = o.position.z - s.z, d = Math.hypot(dx, dy, dz); txt = `<b>${f(d)} m</b><span>X ${sg(dx)} · Y ${sg(dy)}${Math.abs(dz) > 1e-3 ? " · H " + sg(dz) : ""}</span>`; }
  el.innerHTML = txt; const q = o.position.clone().project(l3.camera), r = l3.renderer.domElement;
  el.style.left = Math.min(r.clientWidth - 150, Math.max(8, (q.x + 1) / 2 * r.clientWidth + 40)) + "px"; el.style.top = Math.max(8, (1 - q.y) / 2 * r.clientHeight - 64) + "px"; el.style.display = "block";
}
function l3GzReadoutHide() { const el = document.getElementById("v3GzRd"); if (el) el.style.display = "none"; }

/* ---- Pillen och rullgardinen ---- */
function l3GzDom() {
  if (l3gz.el && l3gz.el.isConnected) return l3gz.el;
  const host = l3.renderer.domElement.parentElement, el = document.createElement("div"); el.className = "v3-gz hidden"; el.id = "v3Gz";
  el.innerHTML = `<button type="button" class="v3-gz-b" id="v3GzB" title="Inställningar för flytt och vridning: lås axel eller vinkel, steg, exakt förflyttning"><svg class="v3-gz-i1" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg><svg class="v3-gz-i2" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg><span id="v3GzT">Fri</span><i class="v3-gz-c"></i></button><div class="v3-gz-p hidden" id="v3GzP"></div>`;
  host.appendChild(el); ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
  el.querySelector("#v3GzB").onclick = () => { l3gz.open = !l3gz.open; l3GzPopHtml(); };
  l3gz.el = el; return el;
}
const L3GZ_ICO = {
  free: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
  arr: c => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5"/><path d="M6.5 10.5 12 5l5.5 5.5" fill="${c}"/></svg>`,
  plan: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="3.5"/></svg>',
  move: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
  rot: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>'
};
function l3GzPopHtml() {
  const pop = document.getElementById("v3GzP"); if (!pop) return; pop.classList.toggle("hidden", !l3gz.open); document.getElementById("v3GzB").classList.toggle("on", l3gz.open);
  if (!l3gz.open) return;
  const rot = l3.gizmo.mode === "rotate", seg = (id, items, cur, fmt) => `<div class="v3-gz-seg" data-gz="${id}">${items.map(v => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${fmt ? fmt(v) : v}</button>`).join("")}</div>`;
  const has = l3gz.lock != null, dirDeg = has ? l3gz.lock : "", dir = l3GzDir();
  const tile = (k, ico, lab, col) => `<button type="button" class="v3-gz-t ${l3gz.axis === k && !has ? "on" : ""}" data-gztile="${k}" title="${lab}" style="--tc:${col}">${ico}<span>${lab}</span></button>`;
  const copy = l3gx.copy;
  pop.innerHTML = `
    <div class="v3-gz-hd"><div class="v3-gz-modes">${["translate", "rotate"].map(m => `<button type="button" data-gzmode="${m}" class="${l3.gizmo.mode === m ? "on" : ""}">${m === "translate" ? L3GZ_ICO.move + "Flytta" : L3GZ_ICO.rot + "Vrid"}</button>`).join("")}</div><button type="button" class="v3-gz-x" data-gz="close" title="Stäng" aria-label="Stäng">✕</button></div>
    ${rot ? "" : `<div class="v3-gz-tiles">${tile("free", L3GZ_ICO.free, "Fri", "#2f7bff")}${tile("x", L3GZ_ICO.arr("#ef4444"), "X", "#ef4444")}${tile("y", L3GZ_ICO.arr("#22c55e"), "Y", "#22c55e")}${tile("z", L3GZ_ICO.arr("#3b82f6"), "Höjd", "#3b82f6")}${tile("plan", L3GZ_ICO.plan, "Plan", "#64748b")}</div>`}
    <div class="v3-gz-lab">${rot ? "Vinkelsteg" : "Stegstorlek"}</div>
    ${rot ? seg("ang", L3GZ_ANG, l3gz.ang, v => v ? v + "°" : "Fritt") : seg("dist", L3GZ_DIST, l3gz.dist, v => v ? String(v).replace(".", ",") : "Fritt")}
    <label class="v3-gz-sw" title="Det du drar blir en kopia – originalet ligger kvar. Du kan också hålla Ctrl när du börjar dra."><span>Kopiera vid flytt</span><span class="v3-lay-sw"><input type="checkbox" role="switch" id="v3GxCopy" ${copy ? "checked" : ""} /><i></i></span></label>
    <details class="v3-gz-more" ${l3gz.more ? "open" : ""}><summary>Fler alternativ</summary><div id="v3GzMore">
      ${rot ? "" : `<div class="v3-gz-r"><span>Rymd</span>${seg("space", ["world", "local"], l3gz.space, v => v === "world" ? "Värld" : "Objekt")}</div>
      <div class="v3-gz-r v3-gz-dir"><span>Lås riktning</span><div class="v3-gz-in"><input type="number" step="1" id="v3GzDeg" placeholder="av" value="${dirDeg === "" ? "" : Math.round(dirDeg * 10) / 10}" /><em>°</em><button type="button" data-gz="d0" title="Öster">0°</button><button type="button" data-gz="d45">45°</button><button type="button" data-gz="d90" title="Norr">90°</button><button type="button" data-gz="dobj" title="Objektets egen riktning">Objekt</button><button type="button" data-gz="doff" title="Lås upp riktningen">✕</button></div></div>
      <div class="v3-gz-r v3-gz-ex"><span>Flytta exakt</span><div class="v3-gz-in"><button type="button" data-gz="mv-" title="Flytta bakåt">−</button><input type="number" step="0.01" id="v3GzDist" value="1" /><em>m</em><button type="button" data-gz="mv+" title="Flytta framåt">+</button></div></div>
      <div class="v3-gz-h">${dir ? "Rörelsen följer " + (has ? "den låsta riktningen" : l3gz.axis !== "free" ? "vald axel" : "objektets axlar") + "." : "Håll Skift för att flytta i steg."}</div>`}
      <button type="button" class="v3-gz-reset" data-gz="reset">Återställ</button></div></details>`;
  { const cb = document.getElementById("v3GzB").getBoundingClientRect(), host = l3.renderer.domElement.getBoundingClientRect(), room = host.bottom - cb.bottom; if (room < pop.offsetHeight + 40) { pop.style.top = "auto"; pop.style.bottom = "32px"; } else { pop.style.top = "32px"; pop.style.bottom = "auto"; } if (cb.left + 340 > host.right) pop.style.left = (host.right - cb.left - 344) + "px"; else pop.style.left = "0"; }
  pop.querySelectorAll("[data-gz]").forEach(el => {
    const k = el.dataset.gz;
    if (el.classList.contains("v3-gz-seg")) el.querySelectorAll("button").forEach(b => { b.onclick = () => l3GzSet(k, b.dataset.v); });
    else if (el.tagName === "BUTTON") el.onclick = () => l3GzAct(k);
  });
  pop.querySelectorAll("[data-gztile]").forEach(b => { b.onclick = () => l3GzSet("axis", b.dataset.gztile); });
  pop.querySelectorAll("[data-gzmode]").forEach(b => { b.onclick = () => l3GzSet("mode", b.dataset.gzmode); });
  const cp = pop.querySelector("#v3GxCopy"); if (cp) cp.onchange = () => { l3gx.copy = cp.checked; };
  const mo = pop.querySelector(".v3-gz-more"); if (mo) mo.ontoggle = () => { l3gz.more = mo.open; };
  const deg = pop.querySelector("#v3GzDeg"); if (deg) deg.onchange = () => { const v = deg.value === "" ? null : Number(deg.value); l3GzLock(v); };
}
const l3GzGrad = o => ((l3GzObjAngle(o) * 180 / Math.PI) % 360 + 360) % 360;
function l3GzLock(deg) { l3gz.lockObj = false; l3gz.lock = deg == null || !isFinite(deg) ? null : ((Math.round(deg * 10) / 10 % 360) + 360) % 360; if (l3gz.lock != null) l3gz.axis = "free"; l3GzApply(); l3GzPopHtml(); }
function l3GzSet(k, v) {
  if (k === "mode") { l3Mode(v); l3gz.axis = "free"; } else if (k === "axis") { l3gz.axis = v; if (v !== "free") l3gz.lock = null; }
  else if (k === "space") { l3gz.space = v; l3SetPref("gzSpace", v); }
  else if (k === "dist") { l3gz.dist = Number(v) || 0; l3SetPref("gzDist", l3gz.dist || null); }
  else if (k === "ang") { l3gz.ang = Number(v) || 0; l3SetPref("gzAng", l3gz.ang || null); }
  l3GzApply(); l3GzPopHtml();
}
function l3GzAct(k) {
  const o = l3.gizmo.object;
  if (k === "d0") l3GzLock(0); else if (k === "d45") l3GzLock(45); else if (k === "d90") l3GzLock(90); else if (k === "doff") l3GzLock(null);
  else if (k === "dobj") { l3GzLock(o ? l3GzGrad(o) : 0); l3gz.lockObj = true; l3GzApply(); }   // följer objektet när det vrids eller ett annat markeras
  else if (k === "close") { l3gz.open = false; l3GzPopHtml(); }
  else if (k === "reset") { l3gz.axis = "free"; l3gz.lock = null; l3gz.space = "world"; l3gz.dist = 0; l3gz.ang = 0; ["gzDist", "gzAng", "gzSpace"].forEach(x => l3SetPref(x, null)); l3GzApply(); l3GzPopHtml(); }
  else if (k === "mv+" || k === "mv-") {
    const d = Number(String((document.getElementById("v3GzDist") || {}).value).replace(",", ".")) || 0, dir = l3GzDir() || (o ? [Math.cos(o.rotation.z), Math.sin(o.rotation.z), 0] : [1, 0, 0]), s = k === "mv+" ? 1 : -1;
    if (d) l3NudgeSel(dir[0] * d * s, dir[1] * d * s, dir[2] * d * s, 0);
    l3GzGuide();
  }
}
/* Pillen följer handtaget på skärmen (anropas efter varje bild). */
function l3GzPlace() {
  if (!l3 || !l3.gizmo) return; const el = l3GzDom(), o = l3.gizmo.object;
  if (!l3.gizmo.dragging && !(l3.gizmoR && l3.gizmoR.dragging)) l3GzReadoutHide();
  const show = !!o && !o.userData.bmove && !l3.gizmo.dragging && !(l3.gizmoR && l3.gizmoR.dragging) && !l3.dlgPick && !l3.clipPick && !l3.vPick;
  el.classList.toggle("hidden", !show); if (!show) { if (l3gz.guide) l3gz.guide.visible = !!o && !l3.gizmo.dragging; return; }
  const q = o.position.clone().project(l3.camera), r = l3.renderer.domElement; if (q.z > 1) { el.classList.add("hidden"); return; }
  const x = Math.min(r.clientWidth - 150, Math.max(8, (q.x + 1) / 2 * r.clientWidth + 62)), y = Math.min(r.clientHeight - 40, Math.max(8, (1 - q.y) / 2 * r.clientHeight - 74));
  el.style.left = x + "px"; el.style.top = y + "px"; if (l3gz.guide) { l3gz.guide.visible = true; }
  l3GzLabel();
}

/* Kopplingar in i editorn: steg, läge, urval och rendering. */
(function () {
  if (typeof l3ApplyStep === "function") { l3ApplyStep = function () { if (!l3) return; l3GzStep(); }; }
  if (typeof l3FromGizmo === "function") { const f = l3FromGizmo; l3FromGizmo = function () { l3GzConstrain(); try { l3GzReadout(); } catch (e) { /* bara visning */ } return f(); }; }
  if (typeof l3Mode === "function") { const f = l3Mode; l3Mode = function (m) { f(m); l3GzApply(); }; }
  if (typeof l3Render === "function") { const f = l3Render; l3Render = function () { f.apply(this, arguments); try { l3GzPlace(); } catch (e) { /* bara visning */ } }; }
  if (typeof l3RefreshSel === "function") { const f = l3RefreshSel; l3RefreshSel = function () { const r = f.apply(this, arguments); if (l3 && l3.gizmo && !l3.gizmo.object && l3gz.open) { l3gz.open = false; l3GzPopHtml(); } l3GzGuide(); l3GzLoad(); l3GzApply(); return r; }; }
})();
