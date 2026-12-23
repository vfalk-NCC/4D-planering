/* Planen som bygger sig själv (prefix ep): panelen till höger i 3D. Peka ut huset, arbetsområdet och infarten, svara på några frågor och
   få tre förslag i 3D med motivering. Det man drar i ligger kvar och resten räknas om. etab-motor.js räknar, allt på den egna datorn.
   Förslagen är bara en bild tills man trycker på "Lägg in"; då blir de vanliga objekt som går att ändra och ångra. */
const ep = { on: false, inn: null, F: null, val: 0, last: {}, pick: null, pts: [], del: null, grp: null, drag: null, t: 0 };
const EP_NYCKEL = "4dplan-etabforslag", epE = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), epIk = n => (typeof uiIcon === "function" && uiIcon(n)) || "";
const EP_FLYTTA = ["kran", "upplag", "bodar", "avfall", "samling"], EP_IK = { kran: "crane", upplag: "layers", bodar: "home", wc: "door", avfall: "trash", samling: "users", vag: "route", vand: "refresh", gang: "crew", grind: "door", ggrind: "door", staket: "fence" };
const epTomt = () => ({ hus: [], area: null, infart: null, pers: 20, tyngst: 3, hojd: 10, upplag: 100, kran: "auto" });
const epLas = () => { try { const a = JSON.parse(localStorage.getItem(EP_NYCKEL) || "{}")[l3ViewKey()]; if (a) { ep.inn = { ...epTomt(), ...a.inn }; ep.last = a.last || {}; ep.val = a.val || 0; Object.keys(a.regler || {}).forEach(k => { if (k in EM_REGLER) EM_REGLER[k] = a.regler[k]; }); } } catch (e) { /* börjar om */ } if (!ep.inn) ep.inn = epTomt(); };
const epSpara = () => { try { const a = JSON.parse(localStorage.getItem(EP_NYCKEL) || "{}"); a[l3ViewKey()] = { inn: ep.inn, last: ep.last, val: ep.val, regler: { ...EM_REGLER } }; localStorage.setItem(EP_NYCKEL, JSON.stringify(a)); } catch (e) { /* full lagring */ } };
const epZ = () => l3GroundZ() + l3.O[2], epKlar = () => ep.inn.hus.length && ep.inn.area && ep.inn.infart;

/* ---- Huset ur modellen: markerade delar, annars alla synliga ---- */
function epHusModell() {
  const P = [], sel = l3bs.sel.length ? new Set(l3bs.sel.map(e => e.mesh.uuid + ":" + e.ri)) : null; let z0 = Infinity, z1 = -Infinity;
  l3.groups.bldg.children.forEach(m => { const u = m.userData.l3b; if (!u || !u.ranges || (!sel && !m.visible)) return; m.updateMatrixWorld(true); const B = l3bsBoxes(m), v = new THREE.Vector3(); u.ranges.forEach((r, i) => { if (sel && !sel.has(m.uuid + ":" + i) || !isFinite(B[i * 6])) return; if (!sel && /SITE|TERRAIN|GEOGRAPHIC|SPACE/i.test(r.cls || "")) return; for (let k = 0; k < 4; k++) { v.set(B[i * 6 + (k & 1 ? 3 : 0)], B[i * 6 + (k & 2 ? 4 : 1)], B[i * 6 + 2]).applyMatrix4(m.matrixWorld); P.push([v.x + l3.O[0], v.y + l3.O[1]]); z0 = Math.min(z0, v.z); } v.set(0, 0, B[i * 6 + 5]).applyMatrix4(m.matrixWorld); z1 = Math.max(z1, v.z); }); });
  if (P.length < 4) { l3Status("Det finns ingen modell att utgå från. Rita huset i stället.", true); return; }
  const H = emHull(P); if (H.length < 3 || emYta(H) < 4) { l3Status("Markeringen är för liten för att vara ett hus. Markera fler delar eller rita huset.", true); return; }
  ep.inn.hus = [H]; ep.inn.ritat = false; ep.inn.hojd = Math.max(3, Math.round(z1 - Math.max(l3GroundZ(), z0))); if (!ep.inn.area) epRunt(25, true); epAndrat(); l3Status(sel ? "Huset är de markerade delarna." : "Huset är hela den synliga modellen.");
}
/* Arbetsområdet som en rektangel runt huset */
function epRunt(m, tyst) {
  if (!ep.inn.hus.length) { l3Status("Peka ut huset först.", true); return; } const P = ep.inn.hus.flat(), H = ep.inn.hus[0]; let b = [0, 0]; H.forEach((p, i) => { const q = H[(i + 1) % H.length]; if (emAv(p, q) > b[0]) b = [emAv(p, q), Math.atan2(q[1] - p[1], q[0] - p[0])]; });
  const c = Math.cos(b[1]), s = Math.sin(b[1]), U = P.map(p => p[0] * c + p[1] * s), V = P.map(p => -p[0] * s + p[1] * c), u0 = Math.min(...U) - m, u1 = Math.max(...U) + m, v0 = Math.min(...V) - m, v1 = Math.max(...V) + m;
  ep.inn.area = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u * c - v * s, u * s + v * c]); if (!tyst) epAndrat();
}

/* ---- Peka i 3D ---- */
const EP_PICK = { hus: "Tryck ut husets hörn. Enter eller tryck på första hörnet när du är klar.", area: "Tryck ut arbetsområdets hörn. Enter eller tryck på första hörnet när du är klar.", infart: "Tryck där lastbilarna ska köra in, på områdets kant." };
function epPunkt(e, fast = true) { const p = new THREE.Vector3(); if (fast && ep.pick === "hus") { const h = typeof l3arHorn === "function" && l3arHorn(e.clientX, e.clientY); if (h && h.horn) return [h.P.x + l3.O[0], h.P.y + l3.O[1]]; } return l3MouseRay(e).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -l3GroundZ()), p) ? [p.x + l3.O[0], p.y + l3.O[1]] : null; }
function epPick(k) { ep.pick = ep.pick === k ? null : k; ep.pts = []; if (ep.pick && l3.tool !== "select") l3SetTool("select"); l3.renderer.domElement.style.cursor = ep.pick ? "crosshair" : ""; l3Status(ep.pick ? EP_PICK[k] : ""); epRita(); epUi(); }
function epPickKlar() { const k = ep.pick, P = ep.pts; if (P.length < 3 || emYta(P) < 4) { l3Status("Det behövs minst tre hörn.", true); return; } if (k === "hus") { ep.inn.hus = [P]; ep.inn.ritat = true; } else ep.inn.area = P; ep.pick = null; ep.pts = []; l3.renderer.domElement.style.cursor = ""; l3Status(""); epAndrat(); }
function epTapp(e) {
  const p = epPunkt(e); if (!p) return; if (ep.pick === "infart") { ep.inn.infart = p; ep.pick = null; l3.renderer.domElement.style.cursor = ""; l3Status(""); epAndrat(); return; }
  if (ep.pts.length > 2) { const r = l3Rect(), q = l3ToScreen(new THREE.Vector3(ep.pts[0][0] - l3.O[0], ep.pts[0][1] - l3.O[1], l3GroundZ())); if (Math.hypot(q.x - e.clientX + r.left, q.y - e.clientY + r.top) < 14) { epPickKlar(); return; } } ep.pts.push(p); epRita();
}
if (typeof l3Tap === "function") { const f0 = l3Tap; l3Tap = function (e) { if (!ep.on) return f0.apply(this, arguments); if (ep.pick) return epTapp(e); const k = epTraff(e); if (k) { epValj(k); return; } if (ep.del) { ep.del = null; epRita(); epUi(); } return f0.apply(this, arguments); }; }

/* ---- Räkna ---- */
/* Ändras underlaget börjar det flyttade om (det hör till den gamla tomten); ändras bara svaren ligger det kvar. */
function epAndrat(svar) { if (!svar) ep.last = {}; ep.del = null; epSpara(); epRakna(); }
function epRakna(bara) {
  clearTimeout(ep.t); if (!epKlar()) { ep.F = null; epRita(); epUi(); return; } if (ep.inn.hus.flat().some(p => !emIn(ep.inn.area, ...p))) { ep.F = null; ep.fel = "Huset sticker ut utanför arbetsområdet. Rita om området så att hela huset ryms."; epRita(); epUi(); return; } ep.fel = "";
  try { if (bara != null && ep.F) { const id = EM_FORSLAG[bara].id; ep.F[bara] = emForslag(ep.inn, ep.last, id)[0]; } else ep.F = emForslag(ep.inn, ep.last); } catch (e) { console.error(e); ep.F = null; ep.fel = "Det gick inte att räkna på den här tomten. Rita om området med färre hörn."; } ep.val = Math.min(ep.val, 2); epRita(); epUi();
}

/* ---- Objekten ett förslag blir ---- */
function epObjekt(f) {
  const z = epZ(), R = [], ny = (k, typ, x, y, o = {}) => { const p = placeNew(typ, [x, y, z]); Object.assign(p, o, o.f ? { f: { ...(p.f || {}), ...o.f } } : {}); p.etab = f.id; R.push({ k, p }); return p; }, lok = (d, u, v = 0) => { const a = d.rot * Math.PI / 180; return [d.x + u * Math.cos(a) - v * Math.sin(a), d.y + u * Math.sin(a) + v * Math.cos(a)]; }, P3 = P => P.map(p => [placeR3(p[0]), placeR3(p[1]), placeR3(z)]), g = r => Math.round((((r % 360) + 360) % 360) * 10) / 10;
  f.delar.forEach(d => { const k = d.k;
    if (k.startsWith("kran")) ny(k, d.typ === "torn" ? "tornkran" : "mobilkran", d.x, d.y, { name: d.namn, R: d.R, ...(d.typ === "torn" ? { H: d.H } : {}), rot: g(d.rot) });
    else if (k.startsWith("upplag")) ny(k, "upplag", d.x, d.y, { name: d.namn, L: emRund(d.L), B: emRund(d.B), rot: g(d.rot) });
    else if (k === "bodar") for (let i = 0; i < d.antal; i++) { const [x, y] = lok(d, ((i % d.rad) - (d.rad - 1) / 2) * 3); const p = ny(k, "bod", x, y, { name: `Bod ${i + 1}`, rot: g(d.rot + 90) }); p.z = placeR3(z + Math.floor(i / d.rad) * 2.7); }
    else if (k === "wc") for (let i = 0; i < d.antal; i++) { const [x, y] = lok(d, (i - (d.antal - 1) / 2) * 1.5); ny(k, "sm:dass", x, y, { name: `Toalett ${i + 1}`, rot: g(d.rot) }); }
    else if (k === "avfall") [-3.2, 3.2].forEach((u, i) => { const [x, y] = lok(d, u); ny(k, "sm:avfall", x, y, { name: `Avfall ${i + 1}`, rot: g(d.rot) }); });
    else if (k === "samling") ny(k, "sm:samling", d.x, d.y, { name: "Samlingsplats", rot: g(d.rot), f: { kap: ep.inn.pers } });
    else if (k === "vag") ny(k, "sm:transport", d.P[0][0], d.P[0][1], { name: "Byggväg", pts: P3(d.P), f: { bredd: d.B, radie: 4, rikt: d.runt ? "Enkelriktad" : "Dubbelriktad" } });
    else if (k === "vand") ny(k, "sm:transport", d.x, d.y, { name: "Vändplan", pts: P3([lok(d, -d.L / 2), lok(d, d.L / 2)]), f: { bredd: d.B, radie: 1 } });
    else if (k === "gang") ny(k, "sm:transport", d.P[0][0], d.P[0][1], { name: "Gångväg", pts: P3(d.P), color: "#7a3fc4", f: { bredd: d.B, radie: 1, last: 0 } });
    else if (k === "grind" || k === "ggrind") ny(k, "sm:grind", d.x, d.y, { name: d.namn, L: emRund(d.L), rot: g(d.rot) });
    else if (k === "staket") d.S.forEach((S, i) => ny(k, "sm:staket2", S[0][0], S[0][1], { name: d.S.length > 1 ? `Staket ${i + 1}` : "Staket", pts: P3(S), H: d.H })); });
  return R;
}
/* ---- Rita ---- */
function epTom(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); while (g.children.length) g.remove(g.children[0]); }
function epLinje(P, farg, stangd, z = 0.12) { const V = P.concat(stangd ? [P[0]] : []).map(p => new THREE.Vector3(p[0] - l3.O[0], p[1] - l3.O[1], l3GroundZ() + z)), l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(V), new THREE.LineBasicMaterial({ color: farg, depthTest: false, transparent: true })); l.renderOrder = 900; return l; }
function epRita() {
  if (!l3) return; if (!ep.grp) { ep.grp = new THREE.Group(); ep.grp.name = "etabforslag"; } if (ep.grp.parent !== l3.scene) l3.scene.add(ep.grp); epTom(ep.grp); if (!ep.on) { l3Render(); return; }
  const I = ep.inn; if (I.hus.length) I.hus.forEach(h => { ep.grp.add(epLinje(h, ep.F ? 0x5a646d : 0x7a3fc4, true)); if (!I.ritat) return; const sh = new THREE.Shape(h.map(p => new THREE.Vector2(p[0] - l3.O[0], p[1] - l3.O[1]))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: I.hojd, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: 0xaeb6be, transparent: true, opacity: 0.45, depthWrite: false })); m.position.z = l3GroundZ(); ep.grp.add(m); });   // ett ritat hus visas som en genomskinlig volym if (I.area) ep.grp.add(epLinje(I.area, 0x7a3fc4, true));
  if (ep.pts.length) { ep.grp.add(epLinje(ep.pts, 0x7a3fc4, false)); ep.pts.forEach(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7a3fc4, depthTest: false, transparent: true })); m.position.set(p[0] - l3.O[0], p[1] - l3.O[1], l3GroundZ()); m.scale.setScalar(Math.max(0.15, m.position.distanceTo(l3.camera.position) * 0.006)); m.renderOrder = 901; ep.grp.add(m); }); }
  const f = ep.F && ep.F[ep.val]; if (f && !ep.pick) { ep.delG = new Map(); epObjekt(f).forEach(({ k, p }) => { let G = ep.delG.get(k); if (!G) { G = new THREE.Group(); G.userData.ep = k; ep.delG.set(k, G); ep.grp.add(G); } const g = l3PlacementGroup(p); g.userData.placeId = null; G.add(g); }); epRam(f); }
  l3Render();
}
function epRam(f) { const d = f.delar.find(x => x.k === ep.del); if (!d) return; const G = ep.delG.get(ep.del), P = d.L ? emRekt({ ...d, L: d.L + 1, B: d.B + 1 }) : null, l = P ? epLinje(P, 0x7a3fc4, true, 0.2) : d.P ? epLinje(d.P, 0x7a3fc4, false, 0.3) : null; if (l && G) G.add(l); }
function epTraff(e) { if (!ep.F || !ep.grp || !ep.delG) return null; const r = l3Rect(), rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), l3.camera); const ej = new Set(["vag", "vand", "gang", "staket"]); const h = rc.intersectObjects([...ep.delG.values()], true).filter(q => q.object.isMesh && !(q.object.material && q.object.material.transparent && q.object.material.opacity < 0.5)); const b = h.find(q => { let o = q.object; while (o && !o.userData.ep) o = o.parent; q.k = o && o.userData.ep; return q.k && !ej.has(q.k); }) || h[0]; if (!b) return null; const bt = l3Ray(e, l3.groups.bldg.children)[0]; return bt && bt.distance < b.distance - 0.05 ? null : b.k; }
function epValj(k) { ep.del = ep.del === k ? null : k; epRita(); epUi(); const e = document.querySelector("#v3Etab .ep-d.on"); if (e) e.scrollIntoView({ block: "nearest" }); }

/* ---- Dra: det man flyttar ligger kvar, resten räknas om ---- */
function epNed(e) {
  if (!ep.on || ep.pick || e.button !== 0 || e.target !== l3.renderer.domElement) return; const k = epTraff(e); if (!EP_FLYTTA.includes(k)) return; const a = epPunkt(e, false), f = ep.F[ep.val], d = f.delar.find(x => x.k === k); if (!a || !d) return; e.preventDefault(); e.stopImmediatePropagation(); ep.drag = { k, a, d, x: e.clientX, y: e.clientY, u: [0, 0], id: e.pointerId }; if (ep.del !== k) { ep.del = k; epRita(); epUi(); }
}
function epDra(e) { const D = ep.drag; if (!D) return; e.stopImmediatePropagation(); if (!D.ror && Math.hypot(e.clientX - D.x, e.clientY - D.y) < 5) return; D.ror = true; const p = epPunkt(e, false), G = ep.delG.get(D.k); if (!p || !G) return; D.u = [p[0] - D.a[0], p[1] - D.a[1]]; G.position.set(D.u[0], D.u[1], 0); l3.renderer.domElement.style.cursor = "grabbing"; l3Render(); }
function epUpp(e) { const D = ep.drag; if (!D) return; e.stopImmediatePropagation(); ep.drag = null; l3.renderer.domElement.style.cursor = ""; if (D.ror) epFast(D.k, { x: D.d.x + D.u[0], y: D.d.y + D.u[1], rot: D.d.rot }); }
function epFast(k, v) { const id = EM_FORSLAG[ep.val].id; ep.last[id] = { ...(ep.last[id] || {}) }; if (v) ep.last[id][k] = v; else delete ep.last[id][k]; epSpara(); epRakna(ep.val); }

/* ---- Lägg in ---- */
async function epLagg() {
  const f = ep.F && ep.F[ep.val]; if (!f) return; const gamla = placements.filter(p => p.etab); let byt = false; if (gamla.length) { byt = await uiConfirm(`Ersätta den etablering som redan är inlagd?\n\n${gamla.length} objekt från förra gången tas bort. Avbryt ändrar ingenting.`, { ok: "Ersätt" }); if (!byt) return; }
  placeSnapshot(); if (byt) { const s = new Set(gamla.map(p => p.id)); placements = placements.filter(p => !s.has(p.id)); s.forEach(id => { placeDeleted.add(id); placeDirty.delete(id); const g = l3.placeMeshes.get(id); if (g) { if (l3.gizmo.object === g) l3.gizmo.detach(); l3.groups.places.remove(g); } l3.placeMeshes.delete(id); }); }
  const L = epObjekt(f).map(x => x.p); L.forEach(p => { placements.push(p); placeTouch(p); l3AddPlacementMesh(p); }); epStang(); l3SelectIds([]); l3Changed(); l3RenderObjList(); const t = `${L.length} objekt inlagda. De går att flytta och ändra som vanligt.`; if (typeof uiToast === "function") uiToast(t, { action: "Ångra", fn: () => l3Undo() }); else l3Status(t);
}

/* ---- Panelen ---- */
const EP_TAL = [["pers", "Personer på plats", "st", 1, 400], ["tyngst", "Tyngsta lyft", "ton", 0.1, 100], ["hojd", "Husets höjd", "m", 2, 150], ["upplag", "Upplag", "m²", 0, 3000]];
const EP_REG = [["persBod", "Personer per bod", "st"], ["persWc", "Personer per toalett", "st"], ["vag", "Vägbredd", "m"], ["vandplan", "Vändplan, sida", "m"], ["husAvst", "Väg till hus", "m"], ["brand", "Bodar till hus och upplag", "m"], ["uppAvst", "Upplag till hus", "m"], ["kranAvstTorn", "Tornkran till hus", "m"], ["kranAvstMobil", "Mobilkran till hus", "m"], ["utnyttj", "Utnyttjad lyftkapacitet", "%"]];
const epT = v => String(Math.round(v * 100) / 100).replace(".", ","), epN = v => Number(String(v).replace(/\s/g, "").replace(",", "."));
const epFok = () => { const a = document.activeElement; if (!a || !a.closest || !a.closest("#v3Etab")) return null; for (const k of ["epT", "epR", "epA", "epD", "epV"]) if (a.dataset[k] != null) return `[data-${k.replace(/[A-Z]/, c => "-" + c.toLowerCase())}="${a.dataset[k]}"]`; return null; };   // samma fält ska ha fokus när panelen ritats om
function epUi() {
  const host = document.getElementById("v3Canvas"); let el = document.getElementById("v3Etab"); if (!ep.on) { if (el) el.remove(); return; } if (!host) return; if (!el) { el = document.createElement("div"); el.id = "v3Etab"; el.className = "v3-vp ep"; el.setAttribute("data-noicon", ""); host.appendChild(el); ["pointerdown", "wheel", "contextmenu", "dblclick", "keydown", "keyup"].forEach(t => el.addEventListener(t, e => e.stopPropagation())); el.addEventListener("click", epKlick); el.addEventListener("change", e => { const t = e.target; setTimeout(() => epBytt({ target: t }), 0); }); }
  const fok = epFok(), I = ep.inn, f = ep.F && ep.F[ep.val], op = k => { const d = el.querySelector(`details[data-ep="${k}"]`); return d ? d.open : k === "u" ? !ep.F : false; }, uO = ep.nyF ? false : op("u"), rO = op("r"), L = ep.last[f && f.id] || {}, sc = el.parentElement ? el.parentElement.scrollTop : 0; ep.nyF = false;
  const rad = (n, t, k, st, B) => `<div class="ep-s"><i class="${st ? "ok" : ""}">${st ? epIk("check") || "✓" : n}</i><b>${t}</b>${st ? `<em>${st}</em>` : ""}<span>${B.map(([a, x, h]) => `<button type="button" data-ep-a="${a}" class="${ep.pick === a ? "on" : ""}" title="${h}">${x}</button>`).join("")}</span></div>`;
  el.innerHTML = `<div class="v3-vp-h"><b>Bygg etableringen</b><span></span><button type="button" data-ep-a="stang" title="Stäng" aria-label="Stäng">✕</button></div>
  <details class="v3-ps" data-ep="u" ${uO || !ep.F ? "open" : ""}><summary><span>Underlag</span></summary><div class="ep-in">
    ${rad(1, "Huset", "hus", I.hus.length ? `${Math.round(I.hus.reduce((s, h) => s + emYta(h), 0))} m²` : "", [["modell", "Ur modellen", "Markerade delar, annars hela den synliga modellen"], ["hus", "Rita", "Tryck ut husets hörn"]])}
    ${rad(2, "Arbetsområdet", "area", I.area ? `${Math.round(emYta(I.area))} m²` : "", [["runt", "25 m runt huset", "En rektangel 25 m utanför huset"], ["area", "Rita", "Tryck ut områdets hörn"]])}
    ${rad(3, "Infarten", "infart", I.infart ? "vald" : "", [["infart", "Peka ut", "Tryck där lastbilarna ska köra in"]])}
    ${ep.pick ? `<p class="v3-hint">${EP_PICK[ep.pick]}</p>` : ""}</div></details>
  <div class="v3-sec">Svar</div><div class="ep-in">${EP_TAL.map(([k, t, e]) => `<label class="ep-f"><span>${t}</span><input type="text" inputmode="decimal" data-ep-t="${k}" value="${epT(I[k])}"><em>${e}</em></label>`).join("")}
    <label class="ep-f"><span>Kran</span><select data-ep-t="kran">${[["auto", "Välj åt mig"], ["torn", "Tornkran"], ["mobil", "Mobilkran"], ["ingen", "Ingen kran"]].map(([v, t]) => `<option value="${v}" ${I.kran === v ? "selected" : ""}>${t}</option>`).join("")}</select><em></em></label></div>
  ${ep.fel ? `<p class="ep-varn">${epIk("alert")}<span>${ep.fel}</span></p>` : ""}
  ${ep.F ? `<div class="v3-sec">Förslag</div><div class="ep-forslag" role="radiogroup" aria-label="Förslag">${ep.F.map((x, i) => `<button type="button" role="radio" aria-checked="${i === ep.val}" data-ep-v="${i}"><b>${x.namn}</b><span>${x.kort}</span><small>${x.matt.kran}${x.delar.filter(d => d.k.startsWith("kran")).length > 1 ? ` × ${x.delar.filter(d => d.k.startsWith("kran")).length}` : ""} · ${x.matt.vag} m väg · ${x.matt.fri} % fri yta</small></button>`).join("")}</div>
    ${f.varn.length ? `<div class="v3-sec">Att tänka på</div>${f.varn.map(v => `<p class="ep-varn">${epIk("alert")}<span>${epE(v)}</span></p>`).join("")}` : ""}
    <div class="v3-sec">Placeringar</div><p class="v3-hint">Dra kranen, upplaget, bodarna, avfallet eller samlingsplatsen i 3D. Resten rättar sig efter det.</p>
    <div class="ep-delar">${f.delar.map(d => `<div class="ep-d${ep.del === d.k ? " on" : ""}"><button type="button" data-ep-d="${d.k}" aria-expanded="${ep.del === d.k}">${epIk(EP_IK[d.k.replace(/\d$/, "")])}<b>${epE(d.namn)}</b>${L[d.k] ? `<em>flyttad</em>` : ""}</button>${ep.del === d.k ? `<p>${epE(d.motiv)}</p>${EP_FLYTTA.includes(d.k) ? `<nav>${d.k !== "kran" && d.k !== "samling" ? `<button type="button" data-ep-a="vrid">Vrid 90°</button>` : ""}${L[d.k] ? `<button type="button" data-ep-a="slapp">Välj plats åt mig</button>` : ""}</nav>` : ""}` : ""}</div>`).join("")}</div>
    <div class="ep-fot"><button type="button" class="v3-wide ep-p" data-ep-a="lagg">Lägg in i planen</button><p class="v3-hint">Marken räknas som plan och krantabellerna är exempel. Låt en lyftkunnig person kontrollera kranvalet mot leverantörens lastdiagram.</p></div>` : !ep.fel ? `<p class="v3-hint">Förslagen visas här när huset, området och infarten är utpekade.</p>` : ""}
  <details class="v3-ps" data-ep="r" ${rO ? "open" : ""}><summary><span>Mått som används</span></summary><div class="ep-in"><p class="v3-hint">Tumregler, inte krav. Ändra dem efter era egna regler.</p>${EP_REG.map(([k, t, e]) => `<label class="ep-f"><span>${t}</span><input type="text" inputmode="decimal" data-ep-r="${k}" value="${epT(e === "%" ? EM_REGLER[k] * 100 : EM_REGLER[k])}"><em>${e}</em></label>`).join("")}</div></details>`;
  if (typeof l3dkPlace === "function") l3dkPlace(); if (el.parentElement) el.parentElement.scrollTop = sc; if (fok) { const e = el.querySelector(fok); if (e) { e.focus({ preventScroll: true }); if (e.select) e.select(); } }
}
function epKlick(e) {
  const b = e.target.closest("button"); if (!b) return; if (b.dataset.epV) { ep.val = +b.dataset.epV; ep.del = null; epSpara(); epRita(); epUi(); return; } if (b.dataset.epD) { epValj(b.dataset.epD); return; }
  const G = { stang: epStang, modell: epHusModell, runt: () => epRunt(25), hus: () => epPick("hus"), area: () => epPick("area"), infart: () => epPick("infart"), lagg: epLagg, slapp: () => epFast(ep.del, null), vrid: () => { const d = ep.F[ep.val].delar.find(x => x.k === ep.del); epFast(ep.del, { x: d.x, y: d.y, rot: d.rot + 90 }); } }; if (G[b.dataset.epA]) G[b.dataset.epA]();
}
function epBytt(e) {
  const t = e.target.dataset.epT, r = e.target.dataset.epR; if (t === "kran") { ep.inn.kran = e.target.value; epAndrat(true); return; } const v = epN(e.target.value); if (t) { const [, n, , a, b] = EP_TAL.find(x => x[0] === t); if (!(v >= a && v <= b)) { l3Status(`${n} ska vara mellan ${epT(a)} och ${epT(b)}.`, true); e.target.value = epT(ep.inn[t]); return; } ep.inn[t] = t === "pers" ? Math.round(v) : v; epAndrat(true); }
  else if (r) { const pr = r === "utnyttj"; if (!(v > 0) || pr && v > 100 || !pr && v > 100) { l3Status("Skriv ett tal större än noll, högst 100.", true); e.target.value = epT(pr ? EM_REGLER[r] * 100 : EM_REGLER[r]); return; } EM_REGLER[r] = pr ? v / 100 : v; epAndrat(true); }
}
function epOppna() { if (ep.on) { epStang(); return; } if (!plan || !plan.calib) { l3Status("Arbetsytan behöver vara kalibrerad mot 3D först.", true); return; } ep.on = true; epLas(); epRakna(); }
function epStang() { ep.on = false; ep.pick = null; ep.pts = []; ep.drag = null; ep.del = null; if (l3 && l3.renderer) l3.renderer.domElement.style.cursor = ""; epUi(); epRita(); l3Status(""); if (typeof l3dkPlace === "function") l3dkPlace(); }
window.addEventListener("pointerdown", epNed, true); window.addEventListener("pointermove", epDra, true); window.addEventListener("pointerup", epUpp, true); window.addEventListener("pointercancel", epUpp, true);
window.addEventListener("keydown", e => { if (ep.on && (e.key === "Tab" || e.key === "Enter") && e.target.closest && e.target.closest("#v3Etab")) { e.stopImmediatePropagation(); if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); } return; } if (!ep.on || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName)) return; if (e.key === "Escape" && ep.pick) { epPick(ep.pick); } else if (e.key === "Escape" && ep.del) { ep.del = null; epRita(); epUi(); } else if (e.key === "Enter" && ep.pick && ep.pick !== "infart") epPickKlar(); else if (e.key === "Backspace" && ep.pick && ep.pts.length) { ep.pts.pop(); epRita(); } else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
if (typeof close3d === "function") { const f0 = close3d; close3d = function () { if (ep.on) epStang(); return f0.apply(this, arguments); }; }
