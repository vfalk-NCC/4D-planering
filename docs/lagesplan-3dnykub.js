/* Vykuben och handtagen i nya utseendet (prefix l3kb).
   Kuben: 26 klickbara ytor (sidor, kanter, hörn) och en kompassring. Tryck = titta därifrån, dra = vrid vyn. Den ritas som SVG och följer kameran.
   Handtagen: smalare pilar med ljus kant så att de syns mot alla modeller, och det man inte håller i tonas ned. Det som går att dra i (träffytorna) är samma som förut. */
const L3KB_S = 27, L3KB_M = 62, L3KB_C = 0.2;
const L3KB_AX = [["öster", "väster"], ["norr", "söder"], ["ovan", "under"]], L3KB_NAMN = { "0,0,1": "Topp", "0,0,-1": "Under", "0,1,0": "Norr", "0,-1,0": "Söder", "1,0,0": "Öster", "-1,0,0": "Väster" };
const l3kb = { el: null, delar: [], q: null };
const l3kbX = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function l3kbBygg() {
  const D = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) D.push([x, y, z]);
  const i = 1 - L3KB_C;
  return D.map(d => {
    const n = d.filter(Boolean).length, ax = [0, 1, 2]; let P;
    if (n === 1) { const k = ax.find(a => d[a]), [a, b] = ax.filter(x => x !== k); P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const p = [0, 0, 0]; p[k] = d[k]; p[a] = s * i; p[b] = t * i; return p; }); }
    else if (n === 2) { const f = ax.find(a => !d[a]), [a, b] = ax.filter(x => x !== f); P = [[1, i, -i], [1, i, i], [i, 1, i], [i, 1, -i]].map(([u, v, w]) => { const p = [0, 0, 0]; p[a] = d[a] * u; p[b] = d[b] * v; p[f] = w; return p; }); }
    else P = ax.map(k => ax.map(a => d[a] * (a === k ? 1 : i)));
    const l = Math.hypot(...d), namn = ax.filter(a => d[a]).map(a => L3KB_AX[a][d[a] > 0 ? 0 : 1]);
    return { d, n: d.map(v => v / l), P, tip: n === 1 && d[2] ? (d[2] > 0 ? "Uppifrån" : "Underifrån") : "Från " + namn.join(" och ").replace("ovan", "ovan").replace(/^(\S+) och (\S+) och/, "$1, $2 och"), text: L3KB_NAMN[d.join(",")] };
  });
}
function l3kbSkapa() {
  const kub = document.getElementById("v3Cube"); if (!kub || typeof l3UiCube !== "function") return null; if (l3kb.el && l3kb.el.isConnected) return l3kb.el;
  const NS = "http://www.w3.org/2000/svg", mk = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", `0 0 ${2 * L3KB_M} ${2 * L3KB_M}`); s.id = "v3NyKub"; s.setAttribute("aria-label", "Vykub");
  l3kb.ring = mk("g", { class: "nk-ring" }, s); l3kb.band = mk("path", { class: "nk-band", "fill-rule": "evenodd" }, l3kb.ring); l3kb.streck = mk("path", { class: "nk-streck" }, l3kb.ring);
  l3kb.vader = [["N", 0, 1], ["Ö", 1, 0], ["S", 0, -1], ["V", -1, 0]].map(([t, x, y]) => { const e = mk("text", { class: "nk-v" + (t === "N" ? " n" : ""), "data-tip": "Vrid till " + { N: "norr", Ö: "öster", S: "söder", V: "väster" }[t] }, l3kb.ring); e.textContent = t; e.onclick = ev => { ev.stopPropagation(); if (l3kbFri()) l3kbVrid(x, y); }; return { e, x, y }; });
  const k = l3kb.kropp = mk("g", { class: "nk-kub" }, s);
  l3kb.delar = l3kbBygg(); l3kb.delar.forEach(o => { o.g = mk("g", { class: "nk-del", "data-tip": o.tip }, k); o.p = mk("polygon", {}, o.g); if (o.text) { o.t = mk("text", {}, o.g); o.t.textContent = o.text; } o.g.addEventListener("click", ev => { ev.stopPropagation(); if (l3kbFri()) l3kbTill(o.d); }); });
  kub.appendChild(s); l3kb.el = s;
  const h = kub.querySelector(".v3-cube-home"); if (h && !h.dataset.nk) { h.dataset.nk = h.innerHTML; h.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/></svg>'; h.dataset.tip = "Hela modellen"; }
  return s;
}
const l3kbFri = () => typeof l3 !== "undefined" && l3 && !l3.noCubeClick && l3UiGet().locked;
/* Kameran går i en båge runt modellen, aldrig rakt igenom den. */
function l3kbBage(mal, r1, riktning, ms = 420) {
  const cam = l3.camera, o = l3.orbit; if (typeof l3w !== "undefined" && l3w.on) l3wExit(true);
  if (cam.isOrthographicCamera) { l3FlyTo(mal, r1, new THREE.Vector3(...riktning)); return; }
  const a = new THREE.Spherical().setFromVector3(l3kbUpp(cam.position.clone().sub(o.target))), b = new THREE.Spherical().setFromVector3(l3kbUpp(new THREE.Vector3(...riktning))); b.radius = r1; b.phi = Math.max(0.0002, Math.min(Math.PI - 0.0025, b.phi));
  let dt = b.theta - a.theta; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
  cam.near = Math.max(0.05, r1 / 2000); cam.far = Math.max(cam.far, r1 * 40); cam.updateProjectionMatrix();
  const t0 = o.target.clone(), st = performance.now(), id = ++l3.flyId, p = new THREE.Vector3(), s = new THREE.Spherical();
  const steg = nu => { if (!l3 || id !== l3.flyId) return; const k = Math.min(1, (nu - st) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; s.set(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dt * e); p.setFromSpherical(s); o.target.lerpVectors(t0, mal, e); cam.position.set(p.x, -p.z, p.y).add(o.target); o.update(); l3Render(); if (k < 1) requestAnimationFrame(steg); };
  requestAnimationFrame(steg);
}
const l3kbUpp = v => new THREE.Vector3(v.x, v.z, -v.y);   // modellen har z uppåt, kulkoordinaterna y uppåt
function l3kbTill(d) {
  const b = l3SceneBox(), c = b.getCenter(new THREE.Vector3()), st = Math.max(10, b.getSize(new THREE.Vector3()).length()), lod = !d[0] && !d[1];
  l3kbBage(c, st * (lod ? 1.1 : .9), lod ? [0, -0.0003, d[2]] : d);
}
function l3kbVrid(x, y) { const v = l3.camera.position.clone().sub(l3.orbit.target), r = Math.hypot(v.x, v.y) || .001; l3kbBage(l3.orbit.target.clone(), v.length(), [x * r, y * r, v.z]); }
function l3kbRita() {
  if (!l3ny.on || !l3 || !l3.camera || !l3kbSkapa()) return;
  const q = l3kb.q = (l3kb.q || new THREE.Quaternion()); l3.camera.getWorldQuaternion(q).invert(); const w = new THREE.Vector3(), R = v => { w.set(v[0], v[1], v[2]).applyQuaternion(q); return [w.x, w.y, w.z]; }, S = L3KB_S, M = L3KB_M, F = v => v.toFixed(2), pt = v => { const r = R(v); return F(M + r[0] * S) + " " + F(M - r[1] * S); };
  const mat = (u, v, c) => { const a = R(u), b = R(v), m = R(c); return `matrix(${F(a[0])} ${F(-a[1])} ${F(-b[0])} ${F(b[1])} ${F(M + m[0] * S)} ${F(M - m[1] * S)})`; };
  l3kb.delar.forEach(o => {
    const n = R(o.n), syns = n[2] > .03; o.g.style.display = syns ? "" : "none"; if (!syns) return;
    o.p.setAttribute("points", o.P.map(pt).join(" ")); const l = Math.max(0, n[0] * -.32 + n[1] * .66 + n[2] * .68), g = 212 + Math.round(43 * Math.min(1, l * 1.05)); o.p.style.setProperty("--f", `rgb(${g - 3},${g - 1},${g})`); o.g.classList.toggle("har", n[2] > .9994);
    if (o.t) { const u = o.d[2] ? [1, 0, 0] : l3kbX([0, 0, 1], o.d), v = o.d[2] ? [0, o.d[2], 0] : [0, 0, 1]; o.t.setAttribute("transform", mat(u, v, o.d)); o.t.style.opacity = Math.min(1, Math.max(0, (n[2] - .18) * 5)); }
  });
  const z = -1.12, lut = R([0, 0, 1])[2], cirkel = r => { let s = ""; for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; s += (i ? "L" : "M") + pt([r * Math.cos(a), r * Math.sin(a), z]); } return s + "Z"; };
  l3kb.band.setAttribute("d", cirkel(1.98) + cirkel(1.52)); let s = ""; for (let i = 0; i < 24; i++) if (i % 6) { const a = i * Math.PI / 12, r = i % 3 ? 1.88 : 1.8; s += "M" + pt([1.98 * Math.cos(a), 1.98 * Math.sin(a), z]) + "L" + pt([r * Math.cos(a), r * Math.sin(a), z]); } l3kb.streck.setAttribute("d", s);
  l3kb.ring.style.opacity = Math.min(1, Math.max(.0, (Math.abs(lut) - .05) * 6)); const under = lut < 0; if ((l3kb.el.lastElementChild === l3kb.ring) !== under) under ? l3kb.el.append(l3kb.ring) : l3kb.el.prepend(l3kb.ring);
  l3kb.vader.forEach(({ e, x, y }) => { e.setAttribute("transform", mat(under ? [-y, x, 0].map(v => -v) : [y, -x, 0], [x, y, 0], [x * 1.75, y * 1.75, z])); e.style.opacity = Math.min(1, Math.max(0, (Math.abs(lut) - .22) * 6)); e.style.pointerEvents = Math.abs(lut) > .3 ? "" : "none"; });
}

/* ---- Handtagen ---- */
const L3KB_FARG = { X: 0xdf4248, Y: 0x2b9a5b, Z: 0x3a6fe0, XY: 0x7a3fc4, KUB: 0xffffff };
function l3kbForm(geo, f) {   // enkel fast ljussättning, så att pilarna ser runda ut utan lampor
  geo.computeVertexNormals(); const n = geo.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const l = f === undefined ? .74 + .34 * Math.max(0, n.getX(i) * .35 - n.getY(i) * .45 + n.getZ(i) * .82) : f; c.fill(l, i * 3, i * 3 + 3); } geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); return geo;
}
function l3kbMesh(namn, geo, farg, opt = {}) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: farg, vertexColors: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true, side: opt.side || THREE.FrontSide, opacity: opt.o || 1 })); m.name = namn; m.renderOrder = 1e6 + (opt.r || 0); m.userData.kant = !!opt.kant; return m; }
function l3kbPil(namn) {
  const vrid = g => (namn === "X" ? g.rotateZ(-Math.PI / 2) : namn === "Z" ? g.rotateX(Math.PI / 2) : g), skaft = r => vrid(new THREE.CylinderGeometry(r, r, .37, 16).translate(0, .265, 0)), spets = (r, h, y) => vrid(new THREE.ConeGeometry(r, h, 28).translate(0, y + h / 2, 0)), c = L3KB_FARG[namn];
  return [l3kbMesh(namn, l3kbForm(skaft(.0165), 1), 0xffffff, { o: .85, kant: true }), l3kbMesh(namn, l3kbForm(spets(.05, .16, .422), 1), 0xffffff, { o: .85, kant: true }), l3kbMesh(namn, l3kbForm(skaft(.0085)), c, { r: 2 }), l3kbMesh(namn, l3kbForm(spets(.038, .13, .44)), c, { r: 2 })];
}
function l3kbPlatta() {
  const a = .1, b = .23, t = .006, S = [], bit = (x0, y0, x1, y1) => l3kbForm(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), 1), D = { side: THREE.DoubleSide };
  S.push(l3kbMesh("XY", bit(a, a, b, b), L3KB_FARG.XY, { ...D, o: .26, r: 1 })); [[a, a, b, a + t], [a, b - t, b, b], [a, a + t, a + t, b - t], [b - t, a + t, b, b - t]].forEach(q => S.push(l3kbMesh("XY", bit(...q), L3KB_FARG.XY, { ...D, r: 2 }))); return S;
}
const l3kbRing = (namn, vr) => [[.0165, 0xffffff, { o: .8, kant: true }], [.0075, L3KB_FARG[namn], { r: 2 }]].map(([r, c, o]) => l3kbMesh(namn, l3kbForm(vr(new THREE.TorusGeometry(.5, r, 10, 128)), 1), c, o));
function l3kbHandtag(g) {
  const G = g && g._gizmo; if (!G) return; if (G.userData.nk) { if (G.userData.nk.pa !== l3ny.on) { const n = G.userData.nk; n.pa = l3ny.on; n.L.forEach(([p, gamla, nya]) => { p.remove(...(l3ny.on ? gamla : nya)); p.add(...(l3ny.on ? nya : gamla)); }); } return; }
  if (!l3ny.on) return;
  const T = G.gizmo.translate, V = G.gizmo.rotate, byt = (p, namn, nya) => { const gamla = p.children.filter(c => namn.includes(c.name)); if (!gamla.length) return null; p.remove(...gamla); p.add(...nya); return [p, gamla, nya]; }, har = n => T.children.some(c => c.name === n);
  const L = ["X", "Y", "Z"].filter(har).map(n => byt(T, [n], l3kbPil(n)));
  if (har("XY")) L.push(byt(T, ["XY"], l3kbPlatta())); if (har("KUB")) L.push(byt(T, ["KUB"], [l3kbMesh("KUB", l3kbForm(new THREE.SphereGeometry(.043, 24, 16), 1), 0x5a646d, { r: 3 }), l3kbMesh("KUB", l3kbForm(new THREE.SphereGeometry(.034, 24, 16), 1), 0xffffff, { r: 4 })]));
  L.push(byt(V, ["X"], l3kbRing("X", q => q.rotateY(Math.PI / 2))), byt(V, ["Y"], l3kbRing("Y", q => q.rotateX(Math.PI / 2))), byt(V, ["Z"], l3kbRing("Z", q => q)));
  G.userData.nk = { L: L.filter(Boolean), pa: true };
  const upp = G.updateMatrixWorld; G.updateMatrixWorld = function (f) {
    upp.call(this, f); if (!l3ny.on) return; const andra = [l3.gizmo, l3.gizmoR].find(x => x && x !== g && x.object && (x.axis || x.dragging)), a = g.axis, drar = g.dragging || (andra && andra.dragging);
    [T, V].forEach(p => p.children.forEach(c => { const m = c.material; if (!m._color) return; const k = !a && !andra ? 1 : a && (c.name === a || a.split("").includes(c.name)) ? 1 : c.name === "KUB" ? .8 : drar ? .12 : .4; m.opacity = (m._opacity || m.opacity) * k; if (c.userData.kant || k < 1) m.color.copy(m._color); else if (a && c.name !== "KUB") m.color.copy(m._color).multiplyScalar(1.12); }));
  };
}
function l3kbDekor() {   // punkterna och pilarna på vridringen
  const d = typeof l3gx !== "undefined" && l3gx.decor; if (!d) return; const n = d.userData.nk || (d.userData.nk = { pa: false, kula: new THREE.SphereGeometry(.024, 18, 12) });
  const akt = !l3ny.on || l3.gizmo.mode === "rotate" || !!(l3.gizmoR && (l3.gizmoR.axis || l3.gizmoR.dragging)), tyst = l3ny.on && !!(l3.gizmo.axis || l3.gizmo.dragging) && l3.gizmo.mode !== "rotate"; d.userData.spin.visible = akt; d.userData.spin.traverse(c => { if (c.isMesh) c.material.color.setHex(l3ny.on ? L3KB_FARG.Z : 0x4f9bff); });
  d.children.forEach(c => { if (!c.isMesh) return; if (c.geometry.type === "TorusGeometry") { c.visible = !l3ny.on || akt; return; } if (n.pa !== l3ny.on) { c.userData.g0 = c.userData.g0 || c.geometry; c.geometry = l3ny.on ? n.kula : c.userData.g0; } if (l3ny.on) c.material.color.setHex(L3KB_FARG.Z); else c.material.color.setHex(0x3b82f6); c.material.opacity = tyst ? .2 : .95; }); n.pa = l3ny.on;
}
window.addEventListener("load", () => {
  l3nlOm("l3UiCube", (f0, a) => { if (!l3ny.on) { const s = l3kb.el; if (s && s.isConnected) { const h = document.querySelector("#v3Cube .v3-cube-home"); if (h && h.dataset.nk) { h.innerHTML = h.dataset.nk; delete h.dataset.nk; } s.remove(); } return f0(...a); } l3kbRita(); });
  l3nlOm("l3Render", (f0, a) => { if (typeof THREE !== "undefined" && l3 && l3.gizmo) { try { [l3.gizmo, l3.gizmoR, l3.gizmoT].forEach(l3kbHandtag); l3kbDekor(); } catch (e) { console.warn("Handtagens utseende", e); } } return f0(...a); });
  l3nlOm("l3nySet", (f0, a) => { const r = f0(...a); if (typeof l3 !== "undefined" && l3 && l3.camera) { l3UiCube(); l3Render(); } return r; });
  const t = setInterval(() => { if (typeof l3 !== "undefined" && l3 && l3.camera && document.getElementById("v3Cube")) { clearInterval(t); l3.orbit.addEventListener("change", () => l3UiCube()); l3UiCube(); l3Render(); } }, 250);
});
/* Måtthandtagen (bredd, längd, höjd …): små fyrkantiga grepp, och aldrig ovanpå flyttpilarna och vridringen – då flyttas de ut precis utanför ringen. */
const L3KB_RING = 14;
function l3kbGrepp() {
  const box = l3 && l3.handlesEl; if (!box || !l3ny.on || typeof l3H !== "undefined" && l3H) return; const o = l3.gizmo.object, r = l3.renderer.domElement;
  const S = v => { const q = v.clone().project(l3.camera); return [(q.x + 1) / 2 * r.clientWidth, (1 - q.y) / 2 * r.clientHeight]; };
  let c, rad = 0; if (o && l3.gizmo.visible !== false) { const cam = l3.camera, p = o.position, f = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : p.distanceTo(cam.position) * Math.min(1.9 * Math.tan(Math.PI * cam.fov / 360) / cam.zoom, 7), h = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(f * .1 * Math.max(l3.gizmo.size, l3.gizmoR ? l3.gizmoR.size : 0) * 1.25); c = S(p); const e = S(p.clone().add(h)); rad = Math.hypot(e[0] - c[0], e[1] - c[1]) + L3KB_RING; }
  const tagna = []; [...box.children].forEach(el => {
    el.kbDx = el.kbDy = 0; if (!el.classList.contains("v3-hd-arr") || el.style.display === "none" || !c) return; const x = parseFloat(el.style.left), y = parseFloat(el.style.top), d = Math.hypot(x - c[0], y - c[1]); if (d >= rad) return;
    const m = /rotate\((-?[\d.e-]+)rad/.exec(el.style.transform), a = m ? +m[1] : Math.atan2(y - c[1], x - c[0]), ux = Math.cos(a), uy = Math.sin(a), b = (x - c[0]) * ux + (y - c[1]) * uy, t = -b + Math.sqrt(Math.max(0, b * b - d * d + rad * rad));   // ut längs handtagets egen riktning
    let nx = x + ux * t, ny = y + uy * t; while (tagna.some(q => Math.hypot(q[0] - nx, q[1] - ny) < 16)) { nx += ux * 16; ny += uy * 16; } tagna.push([nx, ny]); el.kbDx = nx - x; el.kbDy = ny - y; el.style.left = nx + "px"; el.style.top = ny + "px";
  });
}
window.addEventListener("load", () => {
  let dx = 0, dy = 0, x0 = 0, y0 = 0;
  l3nlOm("l3HandlesPos", (f0, a) => { const r = f0(...a); l3kbGrepp(); return r; });
  l3nlOm("l3HandleDown", (f0, a) => { const el = a[0].currentTarget; dx = el && el.kbDx || 0; dy = el && el.kbDy || 0; x0 = a[0].clientX; y0 = a[0].clientY; return f0(...a); });
  l3nlOm("l3HandleMove", (f0, [ev, ...rest]) => { const k = dx || dy ? Math.max(0, 1 - Math.hypot(ev.clientX - x0, ev.clientY - y0) / Math.min(40, 3 * Math.hypot(dx, dy))) : 0;   // greppet börjar utan hopp och hamnar sedan mitt under markören, så att fäst mot hörn blir exakt
    return f0(k ? { clientX: ev.clientX - dx * k, clientY: ev.clientY - dy * k, pointerId: ev.pointerId, pointerType: ev.pointerType, buttons: ev.buttons, shiftKey: ev.shiftKey, ctrlKey: ev.ctrlKey, altKey: ev.altKey, metaKey: ev.metaKey, target: ev.target, preventDefault: () => ev.preventDefault(), stopPropagation: () => ev.stopPropagation() } : ev, ...rest); });
});
