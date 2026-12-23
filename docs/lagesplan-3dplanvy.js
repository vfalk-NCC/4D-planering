/* Delad vy: 3D och en äkta planvy av samma scen sida vid sida (Victor 2026-12-21: "dela rutan i 2 och ha en i 3d och en i planvy").
   • Planvyn ritas av samma renderare med en parallellkamera rakt uppifrån, norr uppåt. Allt som finns i 3D syns: IFC-modeller,
     etableringsobjekt, punktmoln, snitt och markeringar. Den följer med live när något ändras (inte ett PDF-underlag som Ritningspanelen).
   • Hjul zoomar mot markören. Dra på tom yta (eller med mitt-/högerknappen) panorerar. Tryck markerar (Skift lägger till, Ctrl växlar),
     dra ett objekt flyttar det och de andra markerade i plan (ett steg i ångra, Fäst mot ytan gäller som för flytthandtaget).
   • 3D-kameran syns som en blå punkt med synfält: dra i den för att flytta kameran i plan. Dubbelklick flyger 3D-vyn dit.
   • Mitten dras för att ändra fördelningen (pref pvW). Öppnas med ◧ bredvid ▦, i menyn Vyer eller Ctrl+K "Delad vy".
   Teknik: samma renderare (inget extra WebGL-sammanhang, modellerna laddas inte två gånger) ritar planbilden i en egen bildbuffert i
   planvyns storlek, som läses över till planvyns canvas. Medan 3D-kameran rör sig ritas planbilden inte om (bara kamerapunkten),
   så snurrandet i 3D blir inte tyngre. */
const l3pv = { open: false, el: null, wrap: null, cv: null, ov: null, cam: null, c: [0, 0], mpp: 0.1, zTop: 200, depth: 2000, boxT: 0, dirty: true, lastT: 0, camKey: "", stillT: 0, trailT: 0, drag: null, ro: null, fitted: false, hover: null };
const L3PV_CSS = `.v3-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;position:relative}
.v3-col.v3-pvon{flex-direction:row}.v3-col.v3-pvon>#v3Canvas{flex:1 1 0;min-width:0;min-height:0}
#v3PvBtn{font-size:17px}#v3PvBtn.on{background:#2f7bff!important;color:#fff!important;border-color:#2f7bff!important}
#v3Pv{position:relative;flex:0 0 50%;min-width:0;display:flex;flex-direction:column;margin-left:6px;background:var(--v3-panel,#fff);border:1px solid rgba(15,23,42,.14);border-radius:12px;overflow:hidden;font:12px system-ui,sans-serif;color:#0f172a}
#v3Pv .pvh{display:flex;align-items:center;gap:6px;padding:5px 8px 5px 14px;border-bottom:1px solid rgba(15,23,42,.08);min-height:38px;box-sizing:border-box}
#v3Pv .pvh b{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#64748b;margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#v3Pv .pvh button{height:28px;min-width:28px;border:1px solid rgba(15,23,42,.15);background:#fff;border-radius:8px;padding:0 7px;flex:0 0 auto;font:inherit;font-size:12px;cursor:pointer;color:#334155;white-space:nowrap}
#v3Pv{container-type:inline-size}@container (max-width:400px){#v3Pv .pvh b{display:none}#v3Pv .pvh b+button{margin-left:auto}}
#v3Pv .pvh button:hover{background:#f1f5f9}#v3Pv .pvh button.on{background:#2f7bff;border-color:#2f7bff;color:#fff}
#v3Pv .pvw{position:relative;flex:1 1 0;min-height:0;overflow:hidden;background:#f7f8fa;touch-action:none;cursor:grab}
#v3Pv .pvw.obj{cursor:pointer}#v3Pv .pvw.cam{cursor:move}#v3Pv .pvw.drag{cursor:grabbing}
#v3Pv .pvw canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#v3Pv .pvf{position:absolute;left:8px;bottom:6px;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.88);color:#475569;font-size:11px;pointer-events:none;font-variant-numeric:tabular-nums;white-space:nowrap}
#v3Pv .pvs{position:absolute;left:0;top:0;bottom:0;width:10px;cursor:ew-resize;z-index:5;touch-action:none}
#v3Pv .pvs::after{content:"";position:absolute;left:3px;top:50%;width:4px;height:46px;margin-top:-23px;border-radius:2px;background:rgba(100,116,139,.5)}#v3Pv .pvs:hover::after{background:#2f7bff}
body.v3-pvsplit{user-select:none}body.v3-walkfs #v3Pv{display:none!important}`;
const l3pvW = () => { const v = Number(l3Prefs().pvW); return v >= 0.2 && v <= 0.8 ? v : 0.5; };

/* Knappen ◧ bredvid Ritningspanelens ▦ och raden i Vyer-menyn. */
function l3pvSync() {
  const host = document.getElementById("v3Canvas"); if (!host) return;
  if (!document.getElementById("v3PvCss")) { const st = document.createElement("style"); st.id = "v3PvCss"; st.textContent = L3PV_CSS; document.head.appendChild(st); }
  if (!document.getElementById("v3PvBtn")) {
    const b = document.createElement("button"); b.id = "v3PvBtn"; b.type = "button"; b.className = "v3-qv-b"; b.title = "Delad vy: 3D och planvy av modellen sida vid sida"; b.setAttribute("data-tip", b.title); b.textContent = "◧";
    const sp = document.getElementById("v3SpBtn"), qv = host.querySelector(".v3-qv");
    if (sp && sp.parentNode) sp.parentNode.insertBefore(b, sp.nextSibling); else if (qv) qv.insertBefore(b, qv.firstChild); else { b.style.cssText = "position:absolute;right:12px;bottom:108px;z-index:21"; host.appendChild(b); }
    ["pointerdown", "click", "dblclick", "wheel"].forEach(t => b.addEventListener(t, e => e.stopPropagation())); b.onclick = () => l3pvToggle();
  }
  const views = document.getElementById("v3Views");
  if (views && !views.querySelector("#v3MnPv")) {
    const b = document.createElement("button"); b.type = "button"; b.id = "v3MnPv"; b.className = "v3-mn-it"; b.setAttribute("data-noicon", "");
    b.innerHTML = `<span class="v3-mn-ic">${typeof uiIcon === "function" ? uiIcon("sidebar") : "◧"}</span><span class="v3-mn-tx"><b>Delad vy: 3D + plan</b></span><kbd></kbd>`;
    b.onclick = () => { if (typeof l3HideMenus === "function") l3HideMenus(); l3pvToggle(); };
    const fit = views.querySelector("#v3MnFit"); views.insertBefore(b, fit ? fit.nextSibling : views.firstChild);
  }
  l3pvBtnState();
}
function l3pvBtnState() { const b = document.getElementById("v3PvBtn"); if (b) b.classList.toggle("on", l3pv.open); const m = document.getElementById("v3MnPv"); if (m) m.classList.toggle("on", l3pv.open); }
function l3pvToggle(on) { const want = on == null ? !l3pv.open : !!on; if (want) l3pvOpen(); else l3pvClose(); l3pvBtnState(); }

function l3pvOpen() {
  const host = document.getElementById("v3Canvas"); if (!host || typeof l3 === "undefined" || !l3) return;
  l3pvSync();
  if (typeof l3sp !== "undefined" && l3sp.open && typeof l3spToggle === "function") l3spToggle(false);   // en delning åt gången
  let col = host.parentElement; if (!col.classList.contains("v3-col")) { col = document.createElement("div"); col.className = "v3-col"; host.parentNode.insertBefore(col, host); col.appendChild(host); }
  col.classList.add("v3-pvon");
  let el = document.getElementById("v3Pv"); if (el) el.remove();
  el = document.createElement("div"); el.id = "v3Pv";
  el.innerHTML = `<div class="pvs" title="Dra för att flytta mitten (dubbelklick = hälften var)"></div>
<div class="pvh"><b>Planvy</b><button type="button" data-pv="fit" title="Hela modellen">Hela</button><button type="button" data-pv="sel" title="Zooma till markerat">Markerat</button><button type="button" data-pv="cam" title="Centrera på 3D-kameran">Kamera</button><button type="button" data-pv="in" title="Zooma in">＋</button><button type="button" data-pv="out" title="Zooma ut">−</button><button type="button" data-pv="x" title="Stäng planvyn">✕</button></div>
<div class="pvw"><canvas class="pvi"></canvas><canvas class="pvo"></canvas><div class="pvf">Tryck markerar · dra objekt flyttar · dubbelklick flyger 3D dit</div></div>`;
  col.appendChild(el);
  l3pv.el = el; l3pv.wrap = el.querySelector(".pvw"); l3pv.cv = el.querySelector(".pvi"); l3pv.ov = el.querySelector(".pvo"); l3pv.foot = el.querySelector(".pvf");
  l3pv.open = true; l3pv.fitted = false; l3pv.dirty = true; l3pv.camKey = "";
  ["pointerdown", "wheel", "dblclick", "contextmenu", "click"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
  el.querySelectorAll("[data-pv]").forEach(b => { b.onclick = () => {
    const k = b.dataset.pv;
    if (k === "x") return l3pvToggle(false);
    if (k === "fit") l3pvFit(); else if (k === "sel") l3pvFit(true); else if (k === "cam") { l3pv.c = [l3.camera.position.x, l3.camera.position.y]; l3pvRedraw(); }
    else l3pvZoom(k === "in" ? 1 / 1.4 : 1.4);
  }; });
  l3pvBind();
  l3pvSize();
  if (window.ResizeObserver) { l3pv.ro = new ResizeObserver(() => { if (l3pv.open) { l3pv.dirty = true; l3Render(); } }); l3pv.ro.observe(l3pv.wrap); }
  l3pvRefit();
  l3Status("Delad vy: planvyn av modellen till höger. Hjul zoomar, dra panorerar, tryck markerar och dra ett objekt för att flytta det.");
}
function l3pvClose() {
  const was = l3pv.open; l3pv.open = false; l3pv.drag = null;
  clearTimeout(l3pv.stillT); clearTimeout(l3pv.trailT);
  if (l3pv.ro) { l3pv.ro.disconnect(); l3pv.ro = null; }
  const el = document.getElementById("v3Pv"); if (el) { const col = el.parentElement; el.remove(); if (col) col.classList.remove("v3-pvon"); }
  l3pv.el = l3pv.wrap = l3pv.cv = l3pv.ov = l3pv.foot = null;
  if (l3pv.rt) { l3pv.rt.dispose(); l3pv.rt = null; } l3pv.buf = l3pv.id = null;   // bildbufferten lämnas tillbaka till grafikkortet
  document.body.classList.remove("v3-pvsplit");
  if (was && typeof l3 !== "undefined" && l3) setTimeout(() => { l3Resize(); l3Render(); }, 0);
}
function l3pvSize() { const el = l3pv.el; if (el) { el.style.flex = `0 0 calc(${(l3pvW() * 100).toFixed(1)}% - 3px)`; el.style.minWidth = "240px"; } }   // andel av kolumnen: följer med när panelerna runt om ändras
function l3pvRefit() { if (typeof l3Resize === "function") l3Resize(); l3pv.dirty = true; if (typeof l3Render === "function") l3Render(); }

/* ---- Kamera och omräkning skärm ↔ modell (scenens koordinater, utan l3.O) ---------------------------------------------------- */
function l3pvBounds() {
  const b = l3SceneBox(); l3pv.boxT = performance.now(); l3pv.box = b;
  const zMax = Number.isFinite(b.max.z) ? b.max.z : 50, zMin = Number.isFinite(b.min.z) ? b.min.z : -50;
  l3pv.zTop = zMax + 200; l3pv.depth = Math.max(500, l3pv.zTop - zMin + 300);
}
function l3pvDims() { const w = l3pv.wrap; return w ? [w.clientWidth, w.clientHeight] : [0, 0]; }
function l3pvCamSync() {
  const [W, H] = l3pvDims(); let cam = l3pv.cam;
  if (!cam) { cam = l3pv.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); cam.up.set(0, 1, 0); }
  const z = l3pv.zTop; cam.position.set(l3pv.c[0], l3pv.c[1], z); cam.lookAt(l3pv.c[0], l3pv.c[1], z - 1);
  const hw = Math.max(1, W) * l3pv.mpp / 2, hh = Math.max(1, H) * l3pv.mpp / 2;
  cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.near = 0.1; cam.far = l3pv.depth; cam.zoom = 1;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  return cam;
}
function l3pvToScr(x, y) { const [W, H] = l3pvDims(); return [(x - l3pv.c[0]) / l3pv.mpp + W / 2, H / 2 - (y - l3pv.c[1]) / l3pv.mpp]; }
function l3pvFromScr(sx, sy) { const [W, H] = l3pvDims(); return [l3pv.c[0] + (sx - W / 2) * l3pv.mpp, l3pv.c[1] - (sy - H / 2) * l3pv.mpp]; }
function l3pvLocal(e) { const r = l3pv.wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function l3pvFit(onlySel) {
  const [W, H] = l3pvDims(); if (W < 20 || H < 20) return;
  let b = onlySel ? l3SceneBox(true) : null; if (onlySel && (!b || b.isEmpty())) { l3Status("Inget markerat att zooma till."); return; }
  if (!b) { l3pvBounds(); b = l3pv.box; }
  const sx = Math.max(2, b.max.x - b.min.x), sy = Math.max(2, b.max.y - b.min.y);
  l3pv.c = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2];
  l3pv.mpp = Math.min(50, Math.max(0.002, Math.max(sx / W, sy / H) * (onlySel ? 1.6 : 1.08)));
  l3pv.fitted = true; l3pvRedraw();
}
function l3pvZoom(f, sx, sy) {
  const [W, H] = l3pvDims(); if (sx == null) { sx = W / 2; sy = H / 2; }
  const P = l3pvFromScr(sx, sy), m = Math.min(50, Math.max(0.002, l3pv.mpp * f)), k = m / l3pv.mpp;
  l3pv.c = [P[0] - (P[0] - l3pv.c[0]) * k, P[1] - (P[1] - l3pv.c[1]) * k]; l3pv.mpp = m; l3pvRedraw();
}
function l3pvRedraw() { l3pv.dirty = true; l3Render(); }

/* ---- Ritning: i samma bildruta som 3D, före 3D-bilden ---------------------------------------------------------------------- */
function l3pvFrame() {
  if (!l3pv.open || !l3pv.cv || typeof l3 === "undefined" || !l3) return;
  const cam = l3.camera, key = cam.matrixWorld.elements.join(",") + "|" + cam.zoom, moved = key !== l3pv.camKey, now = performance.now();
  l3pv.camKey = key;
  if (moved) { clearTimeout(l3pv.stillT); l3pv.stillT = setTimeout(() => { if (l3pv.open) l3pvRedraw(); }, 260); }
  if (l3pv.dirty || (!moved && now - l3pv.lastT > 70)) l3pvPass();
  else if (!moved) { clearTimeout(l3pv.trailT); l3pv.trailT = setTimeout(() => { if (l3pv.open) l3pvRedraw(); }, 90); }   // sista läget efter ett snabbt drag
  l3pvOverlay();
}
function l3pvPass() {
  const r = l3.renderer, [W, H] = l3pvDims(); if (W < 20 || H < 20) return;
  const now = performance.now();
  if (!l3pv.box || now - l3pv.boxT > 2500) l3pvBounds();
  if (!l3pv.fitted) { l3pvFit(); if (!l3pv.fitted) return; }
  // Egen bildbuffert i planvyns storlek (skarp även när 3D-halvan är smal). Renderaren skriver linjärt till skärmen också, så färgerna blir desamma.
  const s = Math.min(Math.min(2, window.devicePixelRatio || 1), Math.sqrt(3e6 / (W * H))), cw = Math.max(1, Math.round(W * s)), ch = Math.max(1, Math.round(H * s));
  let rt = l3pv.rt;
  if (!rt) rt = l3pv.rt = new THREE.WebGLRenderTarget(cw, ch, { stencilBuffer: true, samples: r.capabilities.isWebGL2 ? 4 : 0 });
  else if (rt.width !== cw || rt.height !== ch) rt.setSize(cw, ch);
  const cam = l3pvCamSync(), sc = l3.scene, fog = sc.fog, prev = r.getRenderTarget(), hid = [];
  [l3.gizmo, l3.gizmoR, l3.gizmoT].forEach(g => { if (g && g.visible) { g.visible = false; hid.push(g); } });   // handtagen är skalade efter 3D-kameran
  sc.fog = null;
  try {
    r.setRenderTarget(rt); r.clear(); r.render(sc, cam);
    const n = cw * ch * 4, buf = l3pv.buf && l3pv.buf.length === n ? l3pv.buf : (l3pv.buf = new Uint8Array(n));
    r.readRenderTargetPixels(rt, 0, 0, cw, ch, buf);
    if (l3pv.cv.width !== cw || l3pv.cv.height !== ch) { l3pv.cv.width = cw; l3pv.cv.height = ch; l3pv.id = null; }
    const id = l3pv.id || (l3pv.id = new ImageData(cw, ch)), D = id.data, row = cw * 4;
    for (let y = 0; y < ch; y++) D.set(buf.subarray((ch - 1 - y) * row, (ch - y) * row), y * row);   // WebGL läser nedifrån och upp
    l3pv.cv.getContext("2d").putImageData(id, 0, 0);
  } catch (e) { console.warn("Planvyn kunde inte ritas", e); }
  finally { r.setRenderTarget(prev); sc.fog = fog; hid.forEach(g => { g.visible = true; }); }
  l3pv.dirty = false; l3pv.lastT = now;
}
/* Kamerapunkt med synfält, skalstock och norrpil ovanpå planbilden (2D, ritas varje bildruta – billigt). */
function l3pvOverlay() {
  const ov = l3pv.ov, [W, H] = l3pvDims(); if (!ov || W < 20) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1); if (ov.width !== Math.round(W * dpr) || ov.height !== Math.round(H * dpr)) { ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr); }
  const g = ov.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const cam = l3.camera, t = l3.orbit.target, [cx, cy] = l3pvToScr(cam.position.x, cam.position.y);
  let dx = t.x - cam.position.x, dy = t.y - cam.position.y; const dl = Math.hypot(dx, dy);
  const top = dl < 1e-3; if (!top) { dx /= dl; dy /= dl; }
  // synfältet (plan: uppåt på skärmen = +Y)
  if (!top && !cam.isOrthographicCamera) {
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (cam.aspect || 1)), a = Math.atan2(-dy, dx), L = 70;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, L); gr.addColorStop(0, "rgba(47,123,255,.38)"); gr.addColorStop(1, "rgba(47,123,255,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, L, a - half, a + half); g.closePath(); g.fill();
  }
  const [tx, ty] = l3pvToScr(t.x, t.y);
  g.strokeStyle = "rgba(47,123,255,.9)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(tx - 6, ty); g.lineTo(tx + 6, ty); g.moveTo(tx, ty - 6); g.lineTo(tx, ty + 6); g.stroke();
  if (cx >= 0 && cy >= 0 && cx <= W && cy <= H) { g.fillStyle = "#2f7bff"; g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
  else {   // kameran utanför bilden: en pil i kanten som pekar dit (tryck på 3D-kameran för att centrera)
    const mx = W / 2, my = H / 2, a = Math.atan2(cy - my, cx - mx), k = Math.min((W / 2 - 18) / Math.max(1e-6, Math.abs(Math.cos(a))), (H / 2 - 18) / Math.max(1e-6, Math.abs(Math.sin(a)))), ex = mx + Math.cos(a) * k, ey = my + Math.sin(a) * k;
    g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = "#2f7bff"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  // skalstock
  const want = 110 * l3pv.mpp, p10 = Math.pow(10, Math.floor(Math.log10(want))), n = [1, 2, 5, 10].map(k => k * p10).filter(v => v <= want).pop() || p10, px = n / l3pv.mpp;
  const bx = W - 16 - px, by = H - 14;
  g.fillStyle = "rgba(255,255,255,.88)"; g.fillRect(bx - 8, by - 20, px + 16, 28);
  g.strokeStyle = "#334155"; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + px, by); g.lineTo(bx + px, by - 5); g.stroke();
  g.fillStyle = "#334155"; g.font = "600 11px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(n >= 1 ? `${String(n).replace(".", ",")} m` : `${Math.round(n * 100)} cm`, bx + px / 2, by - 8);
  // norrpil
  const nx = W - 22, ny = 26; g.fillStyle = "#334155"; g.beginPath(); g.moveTo(nx, ny - 12); g.lineTo(nx + 7, ny + 6); g.lineTo(nx, ny + 2); g.lineTo(nx - 7, ny + 6); g.closePath(); g.fill(); g.font = "700 10px system-ui,sans-serif"; g.fillText("N", nx, ny + 18);
}

/* ---- Träffar --------------------------------------------------------------------------------------------------------------- */
function l3pvRaycaster(e) {
  const [W, H] = l3pvDims(), [sx, sy] = l3pvLocal(e), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1), l3pvCamSync());
  const cl = l3.renderer.clippingPlanes; ray.firstHitOnly = !(cl && cl.length);
  return ray;
}
const l3pvOk = h => h.object.visible && !h.object.userData.noHit && h.object.type !== "LineSegments" && h.object.type !== "Line" && l3VisibleChain(h.object) && (typeof l3NotClipped !== "function" || l3NotClipped(h.point));
function l3pvHitId(e) {
  const hits = l3pvRaycaster(e).intersectObjects([...l3.placeMeshes.values()], true).filter(l3pvOk);
  let o = hits[0] && hits[0].object; while (o && !o.userData.placeId) o = o.parent;
  const id = o ? o.userData.placeId : null; return id && !(l3.hidden && l3.hidden.has(id)) ? id : null;
}
function l3pvGroundZ(e) {
  const T = [l3.groups.objs, l3.groups.places, l3.groups.bldg, l3.groups.pc, l3.planMesh].filter(g => g && g.visible !== false);
  const h = l3pvRaycaster(e).intersectObjects(T, true).filter(x => x.object === l3.planMesh || l3pvOk(x))[0];
  return h ? h.point.z : l3.orbit.target.z;
}

/* ---- Mus och pekskärm ----------------------------------------------------------------------------------------------------- */
function l3pvBind() {
  const w = l3pv.wrap, el = l3pv.el;
  w.addEventListener("wheel", e => { e.preventDefault(); const [sx, sy] = l3pvLocal(e); l3pvZoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), sx, sy); }, { passive: false });
  w.addEventListener("contextmenu", e => e.preventDefault());
  const pts = new Map();
  w.addEventListener("pointerdown", e => {
    e.preventDefault(); try { w.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    const [sx, sy] = l3pvLocal(e); pts.set(e.pointerId, [sx, sy]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; l3pv.drag = { mode: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    const [cx, cy] = l3pvToScr(l3.camera.position.x, l3.camera.position.y);
    let mode = "pan", id = null;
    if (e.button === 0) { if (Math.hypot(sx - cx, sy - cy) < 12) mode = "cam"; else { id = l3pvHitId(e); if (id) mode = "obj"; } }
    l3pv.drag = { mode, id, sx, sy, lx: sx, ly: sy, P0: l3pvFromScr(sx, sy), moved: false, btn: e.button, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
    w.classList.toggle("drag", mode === "pan");
  });
  w.addEventListener("pointermove", e => {
    const [sx, sy] = l3pvLocal(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
    const d = l3pv.drag;
    const P = l3pvFromScr(sx, sy); if (l3pv.foot) l3pv.foot.textContent = `X ${(P[0] + l3.O[0]).toFixed(2).replace(".", ",")}   Y ${(P[1] + l3.O[1]).toFixed(2).replace(".", ",")}`;
    if (!d) { l3pvHover(e, sx, sy); return; }
    if (d.mode === "pinch") { if (pts.size < 2) return; const [a, b] = [...pts.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; l3pv.c = [l3pv.c[0] - (mid[0] - d.mid[0]) * l3pv.mpp, l3pv.c[1] + (mid[1] - d.mid[1]) * l3pv.mpp]; d.mid = mid; if (dd > 10 && d.d > 10) l3pvZoom(d.d / dd, mid[0], mid[1]); d.d = dd; l3pvRedraw(); return; }
    if (!d.moved && Math.hypot(sx - d.sx, sy - d.sy) < 5) return;
    if (!d.moved) { d.moved = true; if (d.mode === "obj") l3pvMoveStart(d); }
    if (d.mode === "pan") { l3pv.c = [l3pv.c[0] - (sx - d.lx) * l3pv.mpp, l3pv.c[1] + (sy - d.ly) * l3pv.mpp]; l3pvRedraw(); }
    else if (d.mode === "cam") { const dx = (sx - d.lx) * l3pv.mpp, dy = -(sy - d.ly) * l3pv.mpp; if (typeof l3StopFly === "function") l3StopFly(); l3.camera.position.x += dx; l3.camera.position.y += dy; l3.orbit.target.x += dx; l3.orbit.target.y += dy; l3.orbit.update(); l3Render(); }
    else if (d.mode === "obj" && d.objs) { const dx = P[0] - d.P0[0], dy = P[1] - d.P0[1]; d.dx = dx; d.dy = dy; d.objs.forEach(o => { o.g.position.x = o.x0 + dx; o.g.position.y = o.y0 + dy; }); l3pvRedraw(); }
    d.lx = sx; d.ly = sy;
  });
  const up = e => {
    pts.delete(e.pointerId); const d = l3pv.drag; if (!d) return;
    if (d.mode === "pinch") { if (!pts.size) l3pv.drag = null; return; }
    l3pv.drag = null; w.classList.remove("drag");
    if (d.mode === "obj" && d.moved) { l3pvMoveEnd(d); return; }
    if (d.moved || d.btn !== 0 || e.type === "pointercancel") return;
    // tryck = markera
    const id = d.id || (d.mode === "cam" ? null : l3pvHitId(e));
    if (id) { if (d.ctrl) l3SelectIds(l3.sel.has(id) ? [...l3.sel].filter(x => x !== id) : [...l3.sel, id], { keepIfc: true }); else if (d.shift) l3SelectIds([...l3.sel, id], { keepIfc: true }); else l3SelectIds([id]); }
    else if (!d.shift && !d.ctrl && d.mode !== "cam") l3SelectIds([]);
  };
  w.addEventListener("pointerup", up); w.addEventListener("pointercancel", up);
  w.addEventListener("pointerleave", () => { if (!l3pv.drag && l3pv.hover) { l3pv.hover = null; w.classList.remove("obj", "cam"); if (typeof l3SetHover === "function") l3SetHover(null); } });
  w.addEventListener("dblclick", e => { e.preventDefault(); const [sx, sy] = l3pvLocal(e), P = l3pvFromScr(sx, sy), z = l3pvGroundZ(e), dist = l3.camera.position.distanceTo(l3.orbit.target);
    l3FlyTo(new THREE.Vector3(P[0], P[1], z), Math.max(5, dist)); l3Status("3D-vyn flyger dit du dubbelklickade i planvyn."); });
  // mittlisten
  const sp = el.querySelector(".pvs"); let sd = null;
  sp.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); sp.setPointerCapture(e.pointerId); sd = { col: el.parentElement.getBoundingClientRect() }; document.body.classList.add("v3-pvsplit"); });
  sp.addEventListener("pointermove", e => { if (!sd) return; l3SetPref("pvW", Math.max(0.2, Math.min(0.8, (sd.col.right - e.clientX) / sd.col.width))); l3pvSize(); l3pvRefit(); });
  const se = () => { if (!sd) return; sd = null; document.body.classList.remove("v3-pvsplit"); l3pvRefit(); };
  sp.addEventListener("pointerup", se); sp.addEventListener("pointercancel", se);
  sp.addEventListener("dblclick", e => { e.stopPropagation(); l3SetPref("pvW", 0.5); l3pvSize(); l3pvRefit(); });
}
let l3pvHoverT = 0;
function l3pvHover(e, sx, sy) {
  const now = performance.now(); if (now - l3pvHoverT < 40) return; l3pvHoverT = now;
  const [cx, cy] = l3pvToScr(l3.camera.position.x, l3.camera.position.y), onCam = Math.hypot(sx - cx, sy - cy) < 12, id = onCam ? null : l3pvHitId(e);
  l3pv.wrap.classList.toggle("cam", onCam); l3pv.wrap.classList.toggle("obj", !!id);
  if (id !== l3pv.hover) { l3pv.hover = id; if (typeof l3SetHover === "function") { l3SetHover(id); l3pvRedraw(); } }
}
/* Flytta i plan: objekten följer musen direkt (bara bilden), läget skrivs in och sparas när knappen släpps. */
function l3pvMoveStart(d) {
  if (!l3.sel.has(d.id)) l3SelectIds(d.shift || d.ctrl ? [...l3.sel, d.id] : [d.id], { keepIfc: d.shift || d.ctrl });
  let list = l3SelList();
  if (list.some(p => p.locked)) { if (typeof l3LockWarn === "function") l3LockWarn(list); list = list.filter(p => !p.locked); }
  if (!list.length) { d.mode = "none"; return; }
  if (l3.gizmo && l3.gizmo.object) l3.gizmo.detach();
  d.objs = list.map(p => { const g = l3.placeMeshes.get(p.id); return g ? { p, g, x0: g.position.x, y0: g.position.y } : null; }).filter(Boolean);
  d.dx = d.dy = 0;
}
function l3pvMoveEnd(d) {
  const objs = d.objs || []; if (!objs.length) return;
  const dx = d.dx || 0, dy = d.dy || 0;
  objs.forEach(o => { o.g.position.x = o.x0; o.g.position.y = o.y0; });
  if (Math.hypot(dx, dy) < 1e-3) { l3RefreshSel(); l3pvRedraw(); return; }
  placeSnapshot();
  const snap = document.getElementById("v3Snap"), drop = !d.alt && snap && snap.checked;
  objs.forEach(({ p }) => {
    placeShift(p, dx, dy, 0); l3RebuildOne(p);
    const g = l3.placeMeshes.get(p.id); if (drop && g && !/^sm:stom/.test(String(p.type)) && typeof l3DropToSurface === "function") l3DropToSurface(p, g);
    placeTouch(p); if (typeof l3MkRefresh === "function") l3MkRefresh(p);
  });
  l3RefreshSel(); l3Changed(); const s = document.getElementById("v3Side"); if (s) s.dataset.id = ""; l3RenderSide();
  const m = Math.hypot(dx, dy).toFixed(2).replace(".", ",");
  l3Status(objs.length === 1 ? `Flyttat ${m} m i planvyn.` : `${objs.length} objekt flyttade ${m} m i planvyn.`);
  l3pvRedraw();
}

/* ---- Inkoppling ------------------------------------------------------------------------------------------------------------ */
(function l3pvHook() {
  // planbilden ritas i 3D-bildrutan precis före 3D-bilden (l3AdaptRes körs bara därifrån)
  if (typeof l3AdaptRes === "function" && !l3AdaptRes._pv) { const a0 = l3AdaptRes, f = function () { const r = a0.apply(this, arguments); try { l3pvFrame(); } catch (e) { console.warn(e); } return r; }; f._pv = true; window.l3AdaptRes = f; try { l3AdaptRes = f; } catch (e) { /* global */ } }
  if (typeof l3spSync === "function" && !l3spSync._pv) { const s0 = l3spSync, f = function () { const r = s0.apply(this, arguments); l3pvSync(); return r; }; f._pv = true; window.l3spSync = f; try { l3spSync = f; } catch (e) { /* global */ } }
  if (typeof l3spOpen === "function" && !l3spOpen._pv) { const o0 = l3spOpen, f = function () { if (l3pv.open) l3pvToggle(false); return o0.apply(this, arguments); }; f._pv = true; window.l3spOpen = f; try { l3spOpen = f; } catch (e) { /* global */ } }
  if (typeof close3d === "function" && !close3d._pv) { const c0 = close3d, f = function () { if (l3pv.open) l3pvToggle(false); return c0.apply(this, arguments); }; f._pv = true; window.close3d = f; try { close3d = f; } catch (e) { /* global */ } }
  if (typeof l3Commands === "function" && !l3Commands._pv) { const k0 = l3Commands, f = function () { const C = k0.apply(this, arguments); C.push({ label: "Delad vy: 3D + planvy av modellen", keys: "", run: () => l3pvToggle(), ok: () => true }); return C; }; f._pv = true; window.l3Commands = f; try { l3Commands = f; } catch (e) { /* global */ } }
  window.addEventListener("resize", () => { if (l3pv.open) { l3pvSize(); l3pvRefit(); } });
  // Vyer-menyn byggs när 3D öppnas: håll raden på plats
  setInterval(() => { if (document.getElementById("v3Canvas") && (!document.getElementById("v3MnPv") || !document.getElementById("v3PvBtn"))) l3pvSync(); }, 1500);
})();
