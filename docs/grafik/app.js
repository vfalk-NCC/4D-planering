/* NSV Grafik (grafik.html): rendering av modeller från TC, likt Twinmotion i webbläsaren.
   Victor 2026-12-17: IFC-export ur TC in, material dras på, maskiner från 3D-biblioteket placeras, sol/väder,
   kameror och flygtur, path tracing till PNG. Allt sparas lokalt (material per IFC-typ/material följer med
   till nästa export). Koordinater: three.js Y upp, X öster, -Z norr; modellens nollpunkt O i IFC-meter. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals, mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { MATS, MAT, autoMat, buildMaterial, textures } from "./material.js";
import { Miljo, VADER } from "./miljo.js";

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = id => document.getElementById(id);
const BASE = new URL("./", import.meta.url).href;            // docs/grafik/
const LIB = BASE + "bibliotek/";
const VENDOR_IFC = new URL("../vendor/web-ifc/", import.meta.url).href;

/* ================= renderare, kamera, efterbehandling ================= */
const vy = $("vy");
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
vy.prepend(renderer.domElement);
renderer.domElement.tabIndex = 0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 7000);
camera.position.set(60, 35, 70);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.zoomToCursor = true; controls.screenSpacePanning = true;
controls.maxPolarAngle = Math.PI * 0.495;
const miljo = new Miljo(scene, renderer);
const modelRoot = new THREE.Group(); modelRoot.name = "Modell"; scene.add(modelRoot);
const machRoot = new THREE.Group(); machRoot.name = "Maskiner"; scene.add(machRoot);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 256, 256);
gtao.blendIntensity = 0.9;
gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.6, thickness: 2.5, scale: 1, samples: 12 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
{ const r0 = gtao.render.bind(gtao); gtao.render = (...a) => { const v = [miljo.sky.visible, miljo.clouds.visible, ghost && ghost.visible]; miljo.sky.visible = miljo.clouds.visible = false; if (ghost) ghost.visible = false; r0(...a); miljo.sky.visible = v[0]; miljo.clouds.visible = v[1]; if (ghost) ghost.visible = v[2]; }; }
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.12, 0.5, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const smaa = new SMAAPass(); composer.addPass(smaa);

const KVAL = {
  snabb: { pr: 1, shadow: 2048, ao: false, bloom: false },
  hog: { pr: 1.5, shadow: 4096, ao: true, bloom: true },
  ultra: { pr: 2, shadow: 8192, ao: true, bloom: true },
};
let kval = localStorage.getItem("grafik.kval") || "hog";
function setKval(q) {
  kval = KVAL[q] ? q : "hog"; localStorage.setItem("grafik.kval", kval);
  document.querySelectorAll("#kval button").forEach(b => b.classList.toggle("on", b.dataset.q === kval));
  const k = KVAL[kval];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, k.pr));
  miljo.setShadowSize(k.shadow); miljo.sun.shadow.needsUpdate = true;
  gtao.enabled = k.ao; bloom.enabled = k.bloom;
  resize();
}
function resize() {
  const w = vy.clientWidth, h = vy.clientHeight;
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); dirty();
}
new ResizeObserver(resize).observe(vy);

/* ================= ritning vid behov (jämnt och svalt) ================= */
let needs = 2, moving = false, lastMove = 0;
const dirty = (n = 2) => { needs = Math.max(needs, n); };
const shadowsDirty = () => { renderer.shadowMap.needsUpdate = true; dirty(); };
controls.addEventListener("change", () => { dirty(); lastMove = performance.now(); });
controls.addEventListener("start", () => { moving = true; });
controls.addEventListener("end", () => { moving = false; dirty(4); });
const keys = new Set();
let tour = null, flyTo = null, recording = null, pt = null;
const clock = new THREE.Clock();
let fps = 60;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, clock.getDelta());
  if (pt) { ptStep(); return; }
  stepKeys(dt); stepFly(dt); stepTour(dt); step4d(dt);
  if (controls.update(dt)) dirty();
  if (miljo.s.cloudAnim) { miljo.cloudMat.uniforms.time.value += dt; dirty(1); }
  if (!needs) return;
  needs--;
  miljo.follow(camera);
  const k = KVAL[kval];
  // Under rörelse på en tung modell hoppas AO över (jämn bild), sedan ritas den fulla bilden.
  const busy = (moving || keys.size || tour || flyTo) && fps < 40;
  gtao.enabled = k.ao && !busy;
  const t0 = performance.now();
  composer.render(dt);
  const ms = performance.now() - t0; fps = fps * 0.9 + Math.min(120, 1000 / Math.max(1, ms)) * 0.1;
  if (busy && k.ao) dirty(1);
}
requestAnimationFrame(frame);

/* WASD-flygning (Twinmotion-stil): kamera och mål flyttas tillsammans. */
function stepKeys(dt) {
  if (!keys.size || document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const sp = (keys.has("shift") ? 4 : 1) * Math.max(4, camera.position.distanceTo(controls.target) * 0.6) * dt;
  const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; f.normalize();
  const r = new THREE.Vector3().crossVectors(f, camera.up).normalize(), m = new THREE.Vector3();
  if (keys.has("w")) m.add(f); if (keys.has("s")) m.sub(f); if (keys.has("d")) m.add(r); if (keys.has("a")) m.sub(r);
  if (keys.has("e")) m.y += 1; if (keys.has("q")) m.y -= 1;
  if (m.lengthSq()) { m.normalize().multiplyScalar(sp); camera.position.add(m); controls.target.add(m); dirty(); }
}
function stepFly(dt) {
  if (!flyTo) return;
  flyTo.t = Math.min(1, flyTo.t + dt / flyTo.dur);
  const e = flyTo.t < 0.5 ? 4 * flyTo.t ** 3 : 1 - (-2 * flyTo.t + 2) ** 3 / 2;
  camera.position.lerpVectors(flyTo.p0, flyTo.p1, e); controls.target.lerpVectors(flyTo.t0, flyTo.t1, e);
  if (flyTo.f1) { camera.fov = flyTo.f0 + (flyTo.f1 - flyTo.f0) * e; camera.updateProjectionMatrix(); }
  dirty();
  if (flyTo.t >= 1) flyTo = null;
}
function flyCam(p, t, fov, dur = 1.1) { flyTo = { t: 0, dur, p0: camera.position.clone(), p1: new THREE.Vector3(...p), t0: controls.target.clone(), t1: new THREE.Vector3(...t), f0: camera.fov, f1: fov || camera.fov }; }

/* ================= meddelanden ================= */
let toastT = 0;
function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.classList.add("syns"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("syns"), ms); }
function prog(text, f) {
  const p = $("prog"); if (text === null) { p.style.display = "none"; return; }
  p.style.display = "block"; $("progT").textContent = text; $("progB").style.width = Math.round((f || 0) * 100) + "%";
}

/* ================= modellen ================= */
const model = { name: null, O: [0, 0, 0], slots: [], box: new THREE.Box3() };
const store = {
  mats() { try { return JSON.parse(localStorage.getItem("grafik.mat.v1")) || { byKey: {}, byType: {} }; } catch (e) { return { byKey: {}, byType: {} }; } },
  saveMats(m) { localStorage.setItem("grafik.mat.v1", JSON.stringify(m)); },
};
const typeKey = s => s.cls + "|" + s.mat;
function slotSetting(s) {
  const m = store.mats();
  return m.byKey[s.key] || m.byType[typeKey(s)] || { mat: autoMat(s) };
}
function slotTitle(s) { return (s.mat || s.cls.replace(/^IFC/, "Ifc").replace(/(?<=Ifc)(\w)(\w*)/, (a, b, c) => b + c.toLowerCase())) || "Objekt"; }
function prettyCls(c) { const m = { IFCSLAB: "Bjälklag", IFCWALL: "Vägg", IFCWALLSTANDARDCASE: "Vägg", IFCCOLUMN: "Pelare", IFCBEAM: "Balk", IFCMEMBER: "Stång", IFCPLATE: "Plåt/skiva", IFCFOOTING: "Grund", IFCROOF: "Tak", IFCSTAIR: "Trappa", IFCSTAIRFLIGHT: "Trapplopp", IFCRAILING: "Räcke", IFCWINDOW: "Fönster", IFCDOOR: "Dörr", IFCBUILDINGELEMENTPROXY: "Objekt", IFCPILE: "Påle", IFCCOVERING: "Beklädnad", IFCELEMENTASSEMBLY: "Sammansättning", IFCREINFORCINGBAR: "Armering", IFCCURTAINWALL: "Glasfasad", IFCDISCRETEACCESSORY: "Detalj", IFCMECHANICALFASTENER: "Fästdon", IFCFASTENER: "Fästdon", IFCGEOGRAPHICELEMENT: "Terräng", IFCRAMP: "Ramp", IFCFURNISHINGELEMENT: "Inredning", "GLB": "GLB" }; return m[c] || c.replace(/^IFC/, "Ifc"); }

function clearModel() {
  modelRoot.children.slice().forEach(m => { modelRoot.remove(m); m.geometry.disposeBoundsTree && m.geometry.disposeBoundsTree(); m.geometry.dispose(); m.material.dispose(); });
  model.slots = []; sel = null;
  if (typeof fyr !== "undefined") { fyr.on = false; fyr.acts = []; fyr.playing = false; }
}
/* slots från tråden (eller cache/demo) -> meshar */
function buildModel(name, O, slots) {
  clearModel();
  model.name = name; model.O = O;
  for (const d of slots) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(d.nrm, 3));
    if (d.uv) g.setAttribute("uv", new THREE.BufferAttribute(d.uv, 2));
    g.setIndex(new THREE.BufferAttribute(d.idx, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    const s = { key: d.key, cls: d.cls, mat: d.mat, color: d.color, alpha: d.alpha, objs: d.objs || [], tris: d.idx.length / 3, visible: true };
    s.set = slotSetting(s);
    const m = new THREE.Mesh(g, buildMaterial(s.set, s.color));
    m.castShadow = true; m.receiveShadow = true; m.userData.slot = s; s.mesh = m;
    modelRoot.add(m); model.slots.push(s);
  }
  model.slots.sort((a, b) => b.tris - a.tris);
  model.box.setFromObject(modelRoot);
  // marken strax under modellens lägsta punkt
  if (!model.box.isEmpty()) { miljo.s.groundY = model.box.min.y - 0.03; }
  $("drop").style.display = model.slots.length ? "none" : "flex";
  loadScene();
  updateEnv(); frameAll(true);
  renderSelPanel(); shadowsDirty(); renderFyrad(); renderTidlinje();
  // snabba klick: BVH när modellen syns
  setTimeout(() => { modelRoot.children.forEach(m => { try { m.geometry.computeBoundsTree(); } catch (e) { /* utan index */ } }); }, 50);
  const tris = model.slots.reduce((a, s) => a + s.tris, 0);
  $("info").textContent = `${name} · ${model.slots.length} material · ${Math.round(tris).toLocaleString("sv-SE")} trianglar`;
}
function focusBox() {
  const b = new THREE.Box3();
  if (!model.box.isEmpty()) b.copy(model.box);
  machRoot.children.forEach(m => b.expandByObject(m));
  if (b.isEmpty()) b.set(new THREE.Vector3(-30, 0, -30), new THREE.Vector3(30, 10, 30));
  return b;
}
function updateEnv() {
  const b = focusBox(), s = b.getBoundingSphere(new THREE.Sphere());
  miljo.update({ center: s.center, radius: s.radius * 1.05 });
  camera.near = Math.max(0.05, s.radius * 0.0004); camera.far = Math.max(7000, s.radius * 25); camera.updateProjectionMatrix();
  shadowsDirty();
}
function frameAll(instant) {
  const b = focusBox(), s = b.getBoundingSphere(new THREE.Sphere()), d = s.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.95;
  const dir = new THREE.Vector3(0.75, 0.48, 0.95).normalize(), p = s.center.clone().addScaledVector(dir, d);
  if (instant) { camera.position.copy(p); controls.target.copy(s.center); controls.update(); dirty(); }
  else flyCam(p.toArray(), s.center.toArray());
}

/* ---------- IFC/GLB in ---------- */
async function openFile(file) {
  const name = file.name, ext = name.split(".").pop().toLowerCase();
  let bytes = await file.arrayBuffer();
  if (ext === "glb" || ext === "gltf") return openGlb(name, bytes);
  if (ext === "ifczip" || new Uint8Array(bytes, 0, 2)[0] === 0x50) {
    const z = unzipSync(new Uint8Array(bytes)), k = Object.keys(z).find(n => /\.ifc$/i.test(n));
    if (!k) throw new Error("Ingen IFC i zip-filen");
    bytes = z[k].buffer.slice(z[k].byteOffset, z[k].byteOffset + z[k].byteLength);
  }
  const cached = await idb.get(name + "|" + file.size + "|" + file.lastModified + "|v2").catch(() => null);
  if (cached) { buildModel(name, cached.O, cached.slots); toast(`${name} öppnad från minnet`); return; }
  prog(`Läser ${name}…`, 0.02);
  const res = await new Promise((resolve, reject) => {
    const w = new Worker(BASE + "ifc-worker.js");
    w.onmessage = ev => {
      const d = ev.data;
      if (d.type === "progress") prog(`Läser ${name}: ${d.n.toLocaleString("sv-SE")} objekt`, d.f);
      else if (d.type === "done") { w.terminate(); resolve(d); }
      else if (d.type === "error") { w.terminate(); reject(new Error(d.message)); }
    };
    w.onerror = e => { w.terminate(); reject(new Error(e.message || "IFC-tråden avbröts")); };
    w.postMessage({ bytes, base: VENDOR_IFC }, [bytes]);
  }).finally(() => prog(null));
  if (!res.slots.length) throw new Error("Hittade ingen geometri i filen");
  buildModel(name, res.O, res.slots);
  toast(`${name}: ${res.objs.toLocaleString("sv-SE")} objekt på ${(res.ms / 1000).toFixed(1)} s`);
  idb.put(name + "|" + file.size + "|" + file.lastModified + "|v2", { name, O: res.O, slots: res.slots, date: Date.now() }).then(renderSenast).catch(() => {});
}
async function openGlb(name, bytes) {
  const gltf = await new GLTFLoader().parseAsync(bytes, "");
  const slots = new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    g = g.index ? g : g; const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = "#" + (mat.color ? mat.color.getHexString(THREE.SRGBColorSpace) : "cccccc"), key = "GLB|" + (mat.name || "") + "|" + col + "|" + (mat.opacity ?? 1);
    if (!slots.has(key)) slots.set(key, { key, cls: "GLB", mat: mat.name || "", color: col, alpha: mat.opacity ?? 1, geos: [] });
    const keep = new THREE.BufferGeometry(); keep.setAttribute("position", g.attributes.position); keep.setAttribute("normal", g.attributes.normal); keep.setIndex(g.index || null);
    slots.get(key).geos.push(keep.index ? keep : keep.toNonIndexed());
  });
  const out = [];
  for (const s of slots.values()) {
    const g = mergeGeometries(s.geos.map(x => x.index ? x : (() => { const n = x.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; x.setIndex(new THREE.BufferAttribute(ix, 1)); return x; })()));
    const p = g.attributes.position.array, n = g.attributes.normal.array, uv = new Float32Array(p.length / 3 * 2);
    for (let i = 0; i < p.length / 3; i++) { const ax = Math.abs(n[i * 3]), ay = Math.abs(n[i * 3 + 1]), az = Math.abs(n[i * 3 + 2]); if (ay >= ax && ay >= az) { uv[i * 2] = p[i * 3]; uv[i * 2 + 1] = p[i * 3 + 2]; } else if (ax >= az) { uv[i * 2] = p[i * 3 + 2]; uv[i * 2 + 1] = p[i * 3 + 1]; } else { uv[i * 2] = p[i * 3]; uv[i * 2 + 1] = p[i * 3 + 1]; } }
    out.push({ key: s.key, cls: s.cls, mat: s.mat, color: s.color, alpha: s.alpha, pos: new Float32Array(p), nrm: new Float32Array(n), uv, idx: new Uint32Array(g.index.array), objs: [] });
  }
  buildModel(name, [0, 0, 0], out);
}

/* ---------- cache i IndexedDB (senaste modellerna öppnas direkt) ---------- */
const idb = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open("nsv-grafik", 1); r.onupgradeneeded = () => r.result.createObjectStore("modeller"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("modeller", mode), st = t.objectStore("modeller"), r = fn(st); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  get(k) { return this.tx("readonly", st => st.get(k)); },
  async put(k, v) {
    const keys = (await this.tx("readonly", st => st.getAllKeys())) || [];
    const dates = await Promise.all(keys.map(async kk => [kk, ((await this.get(kk)) || {}).date || 0]));
    dates.sort((a, b) => b[1] - a[1]); const drop = dates.slice(3).map(x => x[0]); // högst 4 modeller
    await this.tx("readwrite", st => { drop.forEach(kk => st.delete(kk)); return st.put(v, k); });
  },
  async list() { const keys = (await this.tx("readonly", st => st.getAllKeys())) || []; return keys; },
};
async function renderSenast() {
  const el = $("senast"); el.innerHTML = "";
  let keys = []; try { keys = await idb.list(); } catch (e) { return; }
  if (!keys.length) return;
  el.innerHTML = "<h4>Senaste modeller</h4>";
  keys.forEach(k => { const b = document.createElement("button"); b.textContent = "↺ " + k.split("|")[0]; b.onclick = async () => { const c = await idb.get(k); if (c) buildModel(c.name, c.O, c.slots); }; el.appendChild(b); });
}

/* ================= material: dra och släpp, inställningar ================= */
function applySlot(s, set, remember = true) {
  s.set = set;
  const old = s.mesh.material; s.mesh.material = buildMaterial(set, s.color); old.dispose();
  if (remember && model.name) {
    const m = store.mats(); m.byKey[s.key] = set; m.byType[typeKey(s)] = set; store.saveMats(m);
  }
  shadowsDirty();
}
let hoverSlot = null;
function highlight(s) {
  if (hoverSlot === s) return;
  if (hoverSlot && hoverSlot.mesh) { const m = hoverSlot.mesh.material; m.emissive.copy(m.userData.em0 || new THREE.Color(0)); m.emissiveIntensity = m.userData.ei0 ?? 1; }
  hoverSlot = s;
  if (s && s.mesh) { const m = s.mesh.material; m.userData.em0 = m.emissive.clone(); m.userData.ei0 = m.emissiveIntensity; m.emissive.set(0x2a6cff); m.emissiveIntensity = 0.35; }
  dirty();
}

/* ================= plockning ================= */
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const ndc = new THREE.Vector2();
function pick(ev, objs = [modelRoot, machRoot, miljo.ground]) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(objs, true).filter(h => h.object.visible && !h.object.userData.ghost && h.object.userData.fyr !== "ghost" && (!h.object.userData.slot || h.object.userData.slot.visible));
  return hits[0] || null;
}
const machOf = o => { while (o && o.parent !== machRoot) o = o.parent; return o; };
function slotHit(h) { return h && h.object.userData.slot ? h.object.userData.slot : null; }
function objAt(s, faceIndex) { // vilket IFC-objekt (namn) en träff ligger i
  const i = faceIndex * 3; for (const o of s.objs) if (i >= o[1] && i < o[1] + o[2]) return o; return null;
}

/* ================= maskiner (3D-biblioteket) ================= */
let LISTA = [];
const glbCache = new Map();
function loadLib(id) {
  if (glbCache.has(id)) return glbCache.get(id);
  const p = new GLTFLoader().loadAsync(LIB + id + ".glb").then(g => {
    const root = new THREE.Group(); root.name = id;
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      geo = toCreasedNormals(geo, THREE.MathUtils.degToRad(35));
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, machineMat(o.material)); m.castShadow = true; m.receiveShadow = true;
      root.add(m);
    });
    // nollpunkt: kranar vrids kring sin axel (origo); andra centreras. Botten på y = 0.
    const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3());
    const inside = b.min.x <= 0 && b.max.x >= 0 && b.min.z <= 0 && b.max.z >= 0 && /kran/.test(id);
    root.children.forEach(m => m.geometry.translate(inside ? 0 : -c.x, -b.min.y, inside ? 0 : -c.z));
    root.children.forEach(m => { m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); try { m.geometry.computeBoundsTree(); } catch (e) { /* liten */ } });
    return root;
  });
  glbCache.set(id, p); return p;
}
/* Bibliotekets enkla färger -> riktiga ytor: lack, gummi, stål, glas. */
function machineMat(src) {
  const c = src.color ? src.color.clone() : new THREE.Color(0.7, 0.7, 0.7), hsl = {}; c.getHSL(hsl);
  const t = src.transparent || src.opacity < 1;
  const m = new THREE.MeshPhysicalMaterial({ color: c, side: THREE.DoubleSide });
  if (t) { m.transparent = true; m.opacity = Math.min(0.45, src.opacity); m.roughness = 0.05; m.metalness = 0; m.envMapIntensity = 1.8; m.depthWrite = false; m.color.lerp(new THREE.Color(0x203038), 0.5); }
  else if (hsl.l < 0.035) { m.roughness = 0.82; m.metalness = 0; }                       // däck, gummi, svart plast
  else if (hsl.s > 0.35 && hsl.l > 0.12) { m.roughness = 0.32; m.metalness = 0.05; m.clearcoat = 0.7; m.clearcoatRoughness = 0.18; } // lack
  else if (hsl.s < 0.12 && hsl.l > 0.25) { m.roughness = 0.35; m.metalness = 0.75; }      // stål, aluminium
  else { m.roughness = 0.55; m.metalness = 0.1; }
  m.name = src.name || ""; m.userData.base = "#" + c.getHexString(THREE.SRGBColorSpace);
  return m;
}
let uidN = 1;
async function addMachine(id, pos, rotY = 0, extra = {}) {
  const proto = await loadLib(id), o = new THREE.Group();
  proto.children.forEach(m => { const mm = new THREE.Mesh(m.geometry, m.material.clone()); mm.castShadow = mm.receiveShadow = true; o.add(mm); });
  o.position.copy(pos); o.rotation.y = rotY;
  const info = LISTA.find(e => e.id === id) || { name: id };
  o.userData = { mach: true, lib: id, name: extra.name || info.name, uid: extra.uid || uidN++, paint: extra.paint || {} };
  Object.entries(o.userData.paint).forEach(([i, col]) => { const m = o.children[+i]; if (m) m.material.color.set(col); });
  if (extra.scale) o.scale.setScalar(extra.scale);
  machRoot.add(o); shadowsDirty(); saveSceneSoon();
  return o;
}
function snapDown(o) { // ställ maskinen på det som ligger under (modell eller mark)
  if (!snapOn) return;
  const r = new THREE.Raycaster(new THREE.Vector3(o.position.x, o.position.y + 200, o.position.z), new THREE.Vector3(0, -1, 0)); r.firstHitOnly = true;
  const hits = r.intersectObjects([modelRoot, miljo.ground], true).filter(h => !h.object.userData.slot || h.object.userData.slot.visible);
  if (hits[0]) o.position.y = hits[0].point.y;
}
let snapOn = true;

/* placering: spöke som följer markören */
let ghost = null, ghostId = null, ghostRot = 0;
async function startPlace(id) {
  cancelPlace();
  ghostId = id; toast("Klicka där maskinen ska stå · R vrider · Esc avbryter");
  const proto = await loadLib(id);
  if (ghostId !== id) return;
  ghost = new THREE.Group();
  proto.children.forEach(m => { const mm = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ color: 0x9cc7ff, transparent: true, opacity: 0.45, depthWrite: false })); ghost.add(mm); });
  ghost.userData.ghost = true; ghost.traverse(o => { o.userData.ghost = true; });
  ghost.visible = false; ghost.rotation.y = ghostRot; scene.add(ghost);
}
function cancelPlace() { if (ghost) { scene.remove(ghost); ghost = null; } ghostId = null; dirty(); }
function moveGhost(ev) {
  if (!ghost) return;
  const h = pick(ev, [modelRoot, miljo.ground]);
  if (h) { ghost.position.copy(h.point); ghost.visible = true; } else ghost.visible = false;
  dirty();
}

/* ================= val och gizmo ================= */
let sel = null; // { type: "slot", slot, obj } | { type: "mach", o }
const tc = new TransformControls(camera, renderer.domElement);
tc.setSize(0.9); tc.showY = false;
scene.add(tc.getHelper());
tc.addEventListener("dragging-changed", e => { controls.enabled = !e.value; if (!e.value && tc.object) { snapDown(tc.object); shadowsDirty(); saveSceneSoon(); renderSelPanel(); } });
tc.addEventListener("change", () => { if (tc.dragging) { if (tc.object && snapOn && tc.mode === "translate") snapDown(tc.object); renderer.shadowMap.needsUpdate = true; } dirty(); });
function setMode(m) { tc.setMode(m); tc.showX = tc.showZ = m === "translate"; tc.showY = m === "rotate"; $("tFlytta").classList.toggle("on", m === "translate"); $("tVrid").classList.toggle("on", m === "rotate"); }
setMode("translate");
function select(s) {
  if (sel && sel.type === "slot") highlight(null);
  sel = s;
  if (s && s.type === "mach") tc.attach(s.o); else tc.detach();
  if (s && s.type === "slot") { highlight(s.slot); setTimeout(() => { if (sel === s) highlight(null); }, 600); }
  showTab("h", "val"); renderSelPanel(); dirty();
}

/* ================= högerpanelen: valt ================= */
function matRow(label, html) { return `<div class="rad"><label>${label}</label>${html}</div>`; }
function renderSelPanel() {
  const el = $("hVal");
  if (sel && sel.type === "mach") {
    const o = sel.o, u = o.userData, deg = Math.round(THREE.MathUtils.radToDeg(o.rotation.y) % 360 + 360) % 360;
    const cols = o.children.map((m, i) => [i, "#" + m.material.color.getHexString(THREE.SRGBColorSpace), m.geometry.attributes.position.count]).filter(x => !o.children[x[0]].material.transparent);
    const uniq = []; cols.forEach(c => { if (!uniq.some(u2 => u2[1] === c[1])) uniq.push(c); });
    el.innerHTML = `<h4>Maskin</h4><div style="font-size:15px;font-weight:600;margin-bottom:8px">${u.name}</div>
      ${matRow("Vridning", `<input type="range" id="mRot" min="0" max="359" value="${deg}"><span class="v">${deg}°</span>`)}
      ${matRow("Höjd", `<input type="number" id="mY" step="0.1" value="${o.position.y.toFixed(2)}">`)}
      ${matRow("Skala", `<input type="range" id="mSk" min="0.5" max="2" step="0.05" value="${o.scale.x}"><span class="v">${o.scale.x.toFixed(2)}</span>`)}
      <div class="rad"><label>Ställ på mark</label><input type="checkbox" id="mSnap" ${snapOn ? "checked" : ""}></div>
      <h4>Färger (klicka för att lacka om)</h4><div style="display:flex;flex-wrap:wrap;gap:6px">${uniq.slice(0, 12).map(c => `<label title="Byt färg" style="position:relative"><input type="color" data-col="${c[1]}" value="${c[1]}" style="width:34px;height:30px"></label>`).join("")}</div>
      <div style="display:flex;gap:6px;margin-top:14px"><button id="mDup">Duplicera (Ctrl+D)</button><button id="mDel">Ta bort (Del)</button></div>
      <p class="hjalp">Dra i pilarna för att flytta. Maskinen följer marken eller modellen under sig.</p>`;
    $("mRot").oninput = e => { o.rotation.y = THREE.MathUtils.degToRad(+e.target.value); e.target.nextElementSibling.textContent = e.target.value + "°"; shadowsDirty(); saveSceneSoon(); };
    $("mY").onchange = e => { o.position.y = +e.target.value; shadowsDirty(); saveSceneSoon(); };
    $("mSk").oninput = e => { o.scale.setScalar(+e.target.value); e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2); shadowsDirty(); saveSceneSoon(); };
    $("mSnap").onchange = e => { snapOn = e.target.checked; if (snapOn) { snapDown(o); shadowsDirty(); } };
    el.querySelectorAll("input[data-col]").forEach(inp => inp.oninput = e => {
      const from = inp.dataset.col; o.children.forEach((m, i) => { if (("#" + m.material.color.getHexString(THREE.SRGBColorSpace)) === from || u.paint[i] && u.paint[i] === from) { m.material.color.set(e.target.value); u.paint[i] = e.target.value; } });
      inp.dataset.col = e.target.value; dirty(); saveSceneSoon();
    });
    $("mDup").onclick = dupSel; $("mDel").onclick = delSel;
    return;
  }
  if (sel && sel.type === "slot") {
    const s = sel.slot, set = s.set, def = MAT[set.mat] || MAT.original, col = set.color || (def.keepColor || def.color === "keep" ? s.color : def.color);
    el.innerHTML = `<h4>Material</h4><div style="font-size:15px;font-weight:600">${slotTitle(s)}</div>
      <div class="hjalp" style="margin-bottom:8px">${prettyCls(s.cls)} · ${s.objs.length || ""} objekt${sel.obj && sel.obj[3] ? ` · klickat: ${sel.obj[3]}` : ""}</div>
      ${matRow("Material", `<select id="sMat">${MATS.map(m => `<option value="${m.id}" ${m.id === set.mat ? "selected" : ""}>${m.name}</option>`).join("")}</select>`)}
      ${matRow("Färg", `<input type="color" id="sCol" value="${col}"><button id="sColR" class="ikon" title="Materialets egen färg">↺</button>`)}
      ${slider("Råhet", "sRough", set.rough ?? def.rough ?? 0.6, 0, 1, 0.01)}
      ${slider("Metall", "sMetal", set.metal ?? def.metal ?? 0, 0, 1, 0.01)}
      ${def.gen ? slider("Texturskala (m)", "sScale", set.scale ?? def.scale ?? 2, 0.2, 12, 0.1) + slider("Relief", "sBump", set.bump ?? def.bump ?? 0.5, 0, 2, 0.05) : ""}
      ${slider("Opacitet", "sOp", set.opacity ?? def.opacity ?? 1, 0.05, 1, 0.01)}
      ${slider("Lyser", "sEm", set.emissive ?? def.emissive ?? 0, 0, 6, 0.1)}
      <div style="display:flex;gap:6px;margin-top:12px"><button id="sHide">Dölj</button><button id="sAuto" title="Tillbaka till automatiskt material">Automatiskt</button></div>`;
    const upd = patch => applySlot(s, { ...s.set, ...patch });
    $("sMat").onchange = e => { applySlot(s, { mat: e.target.value }); renderSelPanel(); renderSlots(); };
    $("sCol").oninput = e => upd({ color: e.target.value });
    $("sColR").onclick = () => { const n = { ...s.set }; delete n.color; applySlot(s, n); renderSelPanel(); };
    bindSlider("sRough", v => upd({ rough: v })); bindSlider("sMetal", v => upd({ metal: v })); bindSlider("sScale", v => upd({ scale: v })); bindSlider("sBump", v => upd({ bump: v }));
    bindSlider("sOp", v => upd({ opacity: v })); bindSlider("sEm", v => upd({ emissive: v }));
    $("sHide").onclick = () => { s.visible = false; s.mesh.visible = false; select(null); renderSlots(); shadowsDirty(); };
    $("sAuto").onclick = () => { const m = store.mats(); delete m.byKey[s.key]; delete m.byType[typeKey(s)]; store.saveMats(m); applySlot(s, { mat: autoMat(s) }, false); renderSelPanel(); renderSlots(); };
    el.insertAdjacentHTML("beforeend", `<h4 style="margin-top:20px">Alla material i modellen</h4><div class="lista" id="slotLista"></div>`);
    renderSlots(); return;
  }
  if (!model.slots.length) { el.innerHTML = `<div class="tom">Öppna en IFC eller demoplatsen. Klicka sedan på något i modellen för att ändra materialet, eller på en maskin för att flytta den.</div>`; return; }
  el.innerHTML = `<h4>Material i modellen</h4><div class="hjalp" style="margin-bottom:6px">Klicka i listan eller i vyn. Dra material från vänster.</div><div class="lista" id="slotLista"></div>`;
  renderSlots();
}
function slider(label, id, v, a, b, st) { return `<div class="rad"><label>${label}</label><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}"><span class="v">${(+v).toFixed(st < 0.1 ? 2 : 1)}</span></div>`; }
function bindSlider(id, fn) { const e = $(id); if (!e) return; e.oninput = () => { e.nextElementSibling.textContent = (+e.value).toFixed(+e.step < 0.1 ? 2 : 1); fn(+e.value); }; }
function renderSlots() {
  const el = $("slotLista"); if (!el) return;
  el.innerHTML = "";
  model.slots.forEach(s => {
    const d = document.createElement("div"); d.className = "post" + (sel && sel.slot === s ? " val" : "");
    const def = MAT[s.set.mat] || MAT.original, sw = matThumb.get(s.set.mat);
    d.innerHTML = `<span class="sw" style="background:${sw && s.set.mat !== "original" ? `url(${sw}) center/cover` : s.set.color || s.color}"></span><span class="t">${slotTitle(s)} <small>· ${prettyCls(s.cls)} · ${def.name}</small></span><button class="ogon ${s.visible ? "" : "av"}" title="Visa/dölj">👁</button>`;
    d.onclick = e => { if (e.target.classList.contains("ogon")) return; select({ type: "slot", slot: s }); };
    d.querySelector(".ogon").onclick = () => { s.visible = !s.visible; s.mesh.visible = s.visible; if (fyr.on) set4dDay(fyr.day); renderSlots(); shadowsDirty(); };
    d.onmouseenter = () => highlight(s); d.onmouseleave = () => highlight(null);
    el.appendChild(d);
  });
}

/* ================= miljöpanelen ================= */
const MAN = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
function dayLabel(d) { const dt = new Date(2027, 0, d); return dt.getDate() + " " + MAN[dt.getMonth()]; }
function renderMiljo() {
  const s = miljo.s, el = $("hMiljo");
  el.innerHTML = `<h4>Sol</h4>
    <div class="rad"><label>Tid</label><input type="range" id="eTid" min="0" max="24" step="0.05" value="${s.hour}"><span class="v" id="eTidV"></span></div>
    <div class="rad"><label>Datum</label><input type="range" id="eDag" min="1" max="365" value="${s.day}"><span class="v" id="eDagV"></span></div>
    <div class="rad"><label>Norrvridning</label><input type="range" id="eNorr" min="-180" max="180" value="${s.north}"><span class="v" id="eNorrV"></span></div>
    <div class="rad"><label>Latitud</label><input type="number" id="eLat" step="0.1" value="${s.lat}"></div>
    <h4>Väder</h4><div class="chips" id="eVader">${Object.entries(VADER).map(([k, v]) => `<button data-v="${k}" class="${k === s.vader ? "on" : ""}">${v.name}</button>`).join("")}</div>
    <div class="rad"><label>Dis</label><input type="range" id="eDis" min="0" max="1" step="0.01" value="${s.haze ?? VADER[s.vader].haze}"><span class="v"></span></div>
    <div class="rad"><label>Moln rör sig</label><input type="checkbox" id="eMoln" ${s.cloudAnim ? "checked" : ""}></div>
    <div class="rad"><label>Exponering</label><input type="range" id="eExp" min="0.3" max="2.5" step="0.01" value="${s.exposure}"><span class="v"></span></div>
    <h4>Mark</h4>
    <div class="rad"><label>Visa mark</label><input type="checkbox" id="eMark" ${s.groundOn ? "checked" : ""}></div>
    <div class="chips" id="eMarkTyp">${["grus", "asfalt", "jord", "gras", "sno", "betong"].map(k => `<button data-m="${k}" class="${k === s.groundMat ? "on" : ""}">${MAT[k].name}</button>`).join("")}</div>
    <div class="rad"><label>Markhöjd</label><input type="number" id="eMarkY" step="0.1" value="${s.groundY.toFixed(2)}"></div>
    <h4>Kamera</h4>
    <div class="rad"><label>Brännvidd</label><input type="range" id="eFov" min="14" max="90" value="${Math.round(fovToMm(camera.fov))}"><span class="v"></span></div>
    <p class="hjalp">Miljön sparas med scenen. Solen räknas fram från datum, tid och latitud (Malmberget 67,2°).</p>`;
  const lbl = () => {
    const h = Math.floor(s.hour), m = Math.round((s.hour - h) * 60) % 60;
    $("eTidV").textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; $("eDagV").textContent = dayLabel(s.day); $("eNorrV").textContent = s.north + "°";
    el.querySelector("#eDis + .v").textContent = (+$("eDis").value).toFixed(2); el.querySelector("#eExp + .v").textContent = (+$("eExp").value).toFixed(2);
    el.querySelector("#eFov + .v").textContent = $("eFov").value + " mm";
  };
  lbl();
  let envT = 0; const envSoon = () => { miljo.update(); dirty(); clearTimeout(envT); envT = setTimeout(() => { updateEnv(); saveSceneSoon(); }, 120); };
  const live = (id, fn) => { $(id).oninput = e => { fn(e.target.value); lbl(); envSoon(); }; };
  live("eTid", v => s.hour = +v); live("eDag", v => s.day = +v); live("eNorr", v => s.north = +v); live("eLat", v => s.lat = +v);
  live("eDis", v => s.haze = +v); live("eExp", v => s.exposure = +v);
  $("eFov").oninput = e => { camera.fov = mmToFov(+e.target.value); camera.updateProjectionMatrix(); lbl(); dirty(); };
  $("eMoln").onchange = e => { s.cloudAnim = e.target.checked; saveSceneSoon(); };
  $("eMark").onchange = e => { s.groundOn = e.target.checked; envSoon(); };
  $("eMarkY").onchange = e => { s.groundY = +e.target.value; envSoon(); };
  $("eVader").querySelectorAll("button").forEach(b => b.onclick = () => { s.vader = b.dataset.v; s.haze = null; renderMiljo(); envSoon(); });
  $("eMarkTyp").querySelectorAll("button").forEach(b => b.onclick = () => { miljo.setGround(b.dataset.m); renderMiljo(); shadowsDirty(); saveSceneSoon(); });
}
const fovToMm = fov => 12 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);   // 24 mm sensorhöjd (fullformat)
const mmToFov = mm => THREE.MathUtils.radToDeg(2 * Math.atan(12 / mm));

/* ================= kameror och flygtur ================= */
let cams = [];
function renderKam() {
  const el = $("hKam");
  el.innerHTML = `<div style="display:flex;gap:6px;margin-bottom:10px"><button id="kNy" class="acc">+ Spara vy (K)</button><button id="kTur" ${cams.length < 2 ? "disabled" : ""}>▶ Flygtur</button></div>
    <div class="lista" id="kLista"></div>
    ${matRow("Sekunder/vy", `<input type="range" id="kSek" min="2" max="12" step="0.5" value="${tourSec}"><span class="v">${tourSec}</span>`)}
    <p class="hjalp">Siffertangenterna 1–9 hoppar till vyerna. Flygturen glider mellan dem i ordning, och 🎬 Film spelar in den som video.</p>`;
  const L = $("kLista");
  if (!cams.length) L.innerHTML = `<div class="tom">Inga sparade vyer än.</div>`;
  cams.forEach((c, i) => {
    const d = document.createElement("div"); d.className = "post";
    d.innerHTML = `<span class="sw" style="background:${c.img ? `url(${c.img}) center/cover` : "#334"};width:44px;height:26px"></span><span class="t">${i + 1}. ${c.name}</span><button class="ogon" data-a="up" title="Flytta upp">↑</button><button class="ogon" data-a="del" title="Ta bort">✕</button>`;
    d.onclick = e => { const a = e.target.dataset.a; if (a === "del") { cams.splice(i, 1); renderKam(); saveSceneSoon(); return; } if (a === "up") { if (i) { [cams[i - 1], cams[i]] = [cams[i], cams[i - 1]]; renderKam(); saveSceneSoon(); } return; } flyCam(c.p, c.t, c.fov); };
    d.ondblclick = () => { const n = prompt("Namn på vyn", c.name); if (n) { c.name = n; renderKam(); saveSceneSoon(); } };
    L.appendChild(d);
  });
  $("kNy").onclick = saveCam;
  $("kTur").onclick = () => startTour(false);
  bindSlider("kSek", v => { tourSec = v; });
}
let tourSec = 5;
function saveCam() {
  composer.render(0);
  const c = document.createElement("canvas"); c.width = 160; c.height = 90; c.getContext("2d").drawImage(renderer.domElement, 0, 0, 160, 90);
  cams.push({ name: "Vy " + (cams.length + 1), p: camera.position.toArray(), t: controls.target.toArray(), fov: camera.fov, img: c.toDataURL("image/jpeg", 0.7) });
  renderKam(); showTab("h", "kam"); saveSceneSoon(); toast("Vyn sparad");
}
function startTour(rec) {
  if (cams.length < 2) { toast("Spara minst två vyer först (K)"); return; }
  const P = cams.map(c => new THREE.Vector3(...c.p)), T = cams.map(c => new THREE.Vector3(...c.t));
  tour = { t: 0, pc: new THREE.CatmullRomCurve3(P, false, "centripetal"), tc: new THREE.CatmullRomCurve3(T, false, "centripetal"), dur: tourSec * (cams.length - 1), fov: cams.map(c => c.fov), rec };
  controls.enabled = false; toast(rec ? "Spelar in… (Esc avbryter)" : "Flygtur – Esc avbryter");
}
function stepTour(dt) {
  if (!tour) return;
  tour.t = Math.min(1, tour.t + dt / tour.dur);
  const e = tour.t < 0.5 ? 2 * tour.t * tour.t : 1 - (-2 * tour.t + 2) ** 2 / 2; // mjuk start och stopp
  camera.position.copy(tour.pc.getPoint(e)); controls.target.copy(tour.tc.getPoint(e));
  const fi = e * (tour.fov.length - 1), a = Math.floor(fi), b = Math.min(a + 1, tour.fov.length - 1);
  camera.fov = tour.fov[a] + (tour.fov[b] - tour.fov[a]) * (fi - a); camera.updateProjectionMatrix();
  camera.lookAt(controls.target); dirty();
  if (tour.t >= 1) stopTour();
}
function stopTour() { if (!tour) return; const r = tour.rec; tour = null; controls.enabled = true; if (r && recording) recording.stop(); }
function startFilm() {
  if (cams.length < 2) { toast("Spara minst två vyer (K) för en flygtur"); return; }
  const stream = renderer.domElement.captureStream(30), mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6 }), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  rec.onstop = () => { recording = null; download(new Blob(parts, { type: "video/webm" }), fileBase() + "-flygtur.webm"); toast("Filmen sparad i Hämtade filer"); };
  recording = rec; rec.start(); startTour(true);
  // under inspelningen ritas varje bildruta
  const keep = () => { if (recording) { dirty(1); requestAnimationFrame(keep); } }; keep();
}

/* ================= scen: spara/ladda (lokalt per modell + fil) ================= */
function sceneData() {
  return {
    v: 1, model: model.name, O: model.O, miljo: { ...miljo.s }, kval,
    camera: { p: camera.position.toArray(), t: controls.target.toArray(), fov: camera.fov },
    cams, mats: store.mats(),
    maskiner: machRoot.children.map(o => ({ lib: o.userData.lib, name: o.userData.name, p: o.position.toArray().map((v, i) => +(v + model.O[i]).toFixed(3)), r: +o.rotation.y.toFixed(4), s: o.scale.x, paint: o.userData.paint })),
    hidden: model.slots.filter(s => !s.visible).map(s => s.key),
    fyrad: fyr.on ? { day: fyr.day, src: fyr.src, demo: fyr.src === "Demotidplan" } : null,
  };
}
let saveT = 0;
function saveSceneSoon() { clearTimeout(saveT); saveT = setTimeout(() => { if (model.name) try { localStorage.setItem("grafik.scen.v1:" + model.name, JSON.stringify(sceneData())); } catch (e) { /* fullt */ } }, 400); }
async function applyScene(d, withMats) {
  if (!d) return;
  if (withMats && d.mats) { store.saveMats(d.mats); model.slots.forEach(s => applySlot(s, slotSetting(s), false)); }
  if (d.miljo) Object.assign(miljo.s, d.miljo);
  miljo.setGround(miljo.s.groundMat || "grus");
  if (d.camera) { camera.position.fromArray(d.camera.p); controls.target.fromArray(d.camera.t); camera.fov = d.camera.fov || camera.fov; camera.updateProjectionMatrix(); controls.update(); }
  cams = d.cams || [];
  (d.hidden || []).forEach(k => { const s = model.slots.find(x => x.key === k); if (s) { s.visible = false; s.mesh.visible = false; } });
  machRoot.clear(); tc.detach();
  for (const m of d.maskiner || []) { try { await addMachine(m.lib, new THREE.Vector3(m.p[0] - model.O[0], m.p[1] - model.O[1], m.p[2] - model.O[2]), m.r, { name: m.name, scale: m.s, paint: m.paint }); } catch (e) { console.warn("maskinen saknas", m.lib, e); } }
  renderMiljo(); renderKam(); renderSelPanel(); updateEnv(); dirty();
  if (d.fyrad) { fyr.day = d.fyrad.day; if (d.fyrad.demo) demoPlan(); else if (tcLoggedIn() && localStorage.getItem("grafik.tc.pid") && /\(TC\)$/.test(d.fyrad.src || "")) loadTcOrganizer(localStorage.getItem("grafik.tc.pid"), localStorage.getItem("grafik.tc.tree")).then(renderFyrad).catch(e => toast("4D: " + e.message, 5000)); else if (fyrToken() && localStorage.getItem("grafik.4d.pid")) loadOrganizerPlan(fyrToken(), localStorage.getItem("grafik.4d.pid")).catch(e => toast("4D: " + e.message, 5000)); }
}
let sceneLoaded = false;
function loadScene() {
  cams = []; machRoot.clear(); tc.detach(); sceneLoaded = false;
  let d = null; try { d = JSON.parse(localStorage.getItem("grafik.scen.v1:" + model.name)); } catch (e) { d = null; }
  if (d) { sceneLoaded = true; applyScene(d, false).then(() => { if (d.camera) dirty(); }); }
  else { renderKam(); renderMiljo(); }
  return !!d;
}
const fileBase = () => (model.name || "scen").replace(/\.[^.]+$/, "");
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ================= export GLB ================= */
async function exportGlb() {
  const root = new THREE.Group(); root.add(modelRoot.clone(), machRoot.clone());
  const res = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
  download(new Blob([res], { type: "model/gltf-binary" }), fileBase() + "-grafik.glb"); toast("GLB sparad i Hämtade filer");
}

/* ================= rendera bild ================= */
function renderSize() {
  const v = $("rRes").value; if (v === "vy") return [vy.clientWidth * renderer.getPixelRatio(), vy.clientHeight * renderer.getPixelRatio()].map(Math.round);
  return [+v, Math.round(+v * 9 / 16)];
}
async function renderSnabb() {
  const [W, H] = renderSize(), prevPR = renderer.getPixelRatio(), pw = vy.clientWidth, ph = vy.clientHeight;
  prog("Renderar…", 0.5);
  await new Promise(r => setTimeout(r, 30));
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); composer.setPixelRatio(1); composer.setSize(W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix(); miljo.follow(camera);
  const ao = gtao.enabled; gtao.enabled = KVAL[kval].ao || true; renderer.shadowMap.needsUpdate = true;
  composer.render(0);
  const blob = await new Promise(r => renderer.domElement.toBlob(r, "image/png"));
  gtao.enabled = ao; renderer.setPixelRatio(prevPR); renderer.setSize(pw, ph, false); resize(); prog(null);
  download(blob, fileBase() + `-${W}x${H}.png`); toast("Bilden sparad i Hämtade filer");
}
let PTmod = null;
async function renderPT() {
  prog("Förbereder path tracing…", 0.2);
  try { PTmod = PTmod || await import("three-gpu-pathtracer"); } catch (e) { prog(null); toast("Path tracing gick inte att ladda: " + e.message, 5000); return; }
  const [W, H] = renderSize(), target = +$("rSamp").value;
  const pw = vy.clientWidth, ph = vy.clientHeight;
  // skärmen visar renderingen i rätt proportion
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.domElement.style.objectFit = "contain";
  camera.aspect = W / H; camera.updateProjectionMatrix();
  const env = miljo.equirect(1024);
  const hidden = [miljo.sky, miljo.clouds, tc.getHelper()].concat(ghost ? [ghost] : []).map(o => [o, o.visible]);
  hidden.forEach(([o]) => { o.visible = false; });
  const bg = scene.background, envOld = scene.environment, fog = scene.fog;
  scene.background = env; scene.environment = env; scene.fog = null;
  const tracer = new PTmod.WebGLPathTracer(renderer);
  tracer.filterGlossyFactor = 0.5; tracer.minSamples = 1; tracer.renderScale = 1; tracer.tiles.set(2, 2); tracer.bounces = 6; tracer.transmissiveBounces = 6;
  tracer.dynamicLowRes = false; tracer.fadeDuration = 0;
  prog("Bygger upp scenen för path tracing…", 0.5);
  await new Promise(r => setTimeout(r, 30));
  try { await tracer.setSceneAsync(scene, camera); } catch (e) { tracer.setScene(scene, camera); }
  prog(null);
  const done = () => {
    tracer.dispose(); pt = null; $("ptbar").style.display = "none";
    hidden.forEach(([o, v]) => { o.visible = v; }); scene.background = bg; scene.environment = envOld; scene.fog = fog; env.dispose();
    renderer.domElement.style.objectFit = ""; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, KVAL[kval].pr)); renderer.setSize(pw, ph, false); resize(); shadowsDirty();
  };
  const t0 = performance.now();
  pt = { tracer, target, W, H, done, t0, saveNow: false };
  $("ptbar").style.display = "flex";
}
function ptStep() {
  const p = pt; if (!p) return;
  if (p.tracer.samples < p.target) p.tracer.renderSample();
  const n = Math.floor(p.tracer.samples), sek = ((performance.now() - p.t0) / 1000).toFixed(0);
  $("ptT").textContent = n < p.target ? `Path tracing: ${n} av ${p.target} samplingar (${sek} s)` : `Klar: ${n} samplingar på ${sek} s`;
  if (p.saveNow || (n >= p.target && !p.saved)) {
    p.saveNow = false; p.saved = n >= p.target;
    renderer.domElement.toBlob(b => { download(b, fileBase() + `-pathtracing-${p.W}x${p.H}.png`); toast("Bilden sparad i Hämtade filer"); }, "image/png");
  }
}

/* ================= vänsterpanelen: material och maskiner ================= */
const matThumb = new Map();
async function makeMatThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  r.setSize(96, 96); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping;
  const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.background = new THREE.Color(0x101318);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10); cam.position.set(0, 0.3, 3.2); cam.lookAt(0, 0, 0);
  const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(2, 3, 2); sc.add(l);
  const geo = new THREE.SphereGeometry(0.75, 64, 32), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.7, uv.getY(i) * 2.35);
  const m = new THREE.Mesh(geo); sc.add(m);
  for (const d of MATS) {
    const mat = buildMaterial({ mat: d.id, scale: 1 }, "#b8b0a4"); m.material = mat;
    if (d.glass) { sc.background = new THREE.Color(0x3a4048); }
    r.render(sc, cam); matThumb.set(d.id, r.domElement.toDataURL("image/jpeg", 0.85)); mat.dispose();
    sc.background = new THREE.Color(0x101318);
    await new Promise(res => setTimeout(res, 0));
  }
  r.dispose(); r.forceContextLoss && r.forceContextLoss();
  renderMatGrid(); renderSlots();
}
let matKat = "Alla", maskKat = "Maskiner";
function renderMatGrid() {
  const kats = ["Alla", ...new Set(MATS.map(m => m.cat))], q = $("matSok").value.toLowerCase();
  $("matKat").innerHTML = kats.map(k => `<button class="${k === matKat ? "on" : ""}" data-k="${k}">${k}</button>`).join("");
  $("matKat").querySelectorAll("button").forEach(b => b.onclick = () => { matKat = b.dataset.k; renderMatGrid(); });
  const g = $("matGrid"); g.innerHTML = "";
  MATS.filter(m => (matKat === "Alla" || m.cat === matKat) && (!q || m.name.toLowerCase().includes(q))).forEach(m => {
    const d = document.createElement("div"); d.className = "kort mat"; d.draggable = true; d.title = m.name + " – dra till modellen";
    const img = matThumb.get(m.id);
    d.innerHTML = `<div class="bild" style="${img ? `background-image:url(${img})` : ""}">${img ? "" : "◐"}</div><div class="namn">${m.name}</div>`;
    d.ondragstart = e => { e.dataTransfer.setData("text/x-mat", m.id); e.dataTransfer.effectAllowed = "copy"; dragMat = m.id; };
    d.ondragend = () => { dragMat = null; highlight(null); };
    d.onclick = () => { if (sel && sel.type === "slot") { applySlot(sel.slot, { mat: m.id }); renderSelPanel(); toast(`${slotTitle(sel.slot)} → ${m.name}`); } else toast("Dra materialet till modellen, eller klicka först på en yta"); };
    g.appendChild(d);
  });
}
function renderMaskGrid() {
  const kats = [...new Set(LISTA.map(e => e.kat))], q = $("maskSok").value.toLowerCase();
  $("maskKat").innerHTML = kats.map(k => `<button class="${k === maskKat ? "on" : ""}" data-k="${k}">${k}</button>`).join("");
  $("maskKat").querySelectorAll("button").forEach(b => b.onclick = () => { maskKat = b.dataset.k; renderMaskGrid(); });
  const g = $("maskGrid"); g.innerHTML = "";
  LISTA.filter(e => q ? e.name.toLowerCase().includes(q) : e.kat === maskKat).forEach(e => {
    const d = document.createElement("div"); d.className = "kort" + (ghostId === e.id ? " val" : ""); d.draggable = true;
    d.title = e.name + (e.credit ? "\n" + e.credit : "") + `\n${e.size[0]} × ${e.size[2]} m, höjd ${e.size[1]} m`;
    d.innerHTML = `<div class="bild" style="${e.img ? `background-image:url(${LIB}forhand/${encodeURIComponent(e.id)}.png)` : ""}">${e.img ? "" : "🏗"}</div><div class="namn">${e.name}</div>`;
    d.onclick = () => { startPlace(e.id); renderMaskGrid(); };
    d.ondragstart = ev => { ev.dataTransfer.setData("text/x-lib", e.id); ev.dataTransfer.effectAllowed = "copy"; startPlace(e.id); };
    g.appendChild(d);
  });
}
async function loadLista() {
  try { LISTA = await (await fetch(LIB + "lista.json")).json(); } catch (e) { LISTA = []; }
  renderMaskGrid();
}

/* ================= demoplatsen (provar allt utan IFC) ================= */
function demoSlots() {
  const S = new Map();
  const add = (cls, mat, color, boxes) => {
    const key = cls + "|" + mat + "|" + color + "|1";
    let s = S.get(key); if (!s) { s = { key, cls, mat, color, alpha: 1, pos: [], nrm: [], uv: [], idx: [], objs: [] }; S.set(key, s); }
    boxes.forEach(([x0, y0, z0, x1, y1, z1], bi) => {
      const i0 = s.idx.length, F = [[[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
        [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]], [[0, -1, 0], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]]],
        [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]];
      F.forEach(([n, q]) => {
        const b = s.pos.length / 3;
        q.forEach(p => { s.pos.push(...p); s.nrm.push(...n); const ax = Math.abs(n[0]), ay = Math.abs(n[1]); s.uv.push(...(ay ? [p[0], p[2]] : ax ? [p[2], p[1]] : [p[0], p[1]])); });
        s.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      });
      s.objs.push([bi, i0, 36, cls + " " + (bi + 1), `demo-${cls}-${mat}-${bi}`]);
    });
  };
  // betongstomme 36 × 18 m, tre plan
  add("IFCSLAB", "Betong C30/37", "#a8a8a8", [[-18, 0, -9, 18, 0.4, 9], [-18, 4, -9, 18, 4.3, 9], [-18, 8, -9, 6, 8.3, 9]]);
  const cols = []; for (let x = -18; x <= 18; x += 6) for (let z = -9; z <= 9; z += 6) cols.push([x - 0.2, 0.4, z - 0.2, x + 0.2, x <= 6 ? 8 : 4, z + 0.2]);
  add("IFCCOLUMN", "Betong C40/50", "#9a9a9a", cols);
  add("IFCWALL", "Betong C30/37", "#b0b0b0", [[-18, 0.4, -9.2, -6, 8, -8.9], [-18.3, 0.4, -9, -18, 8, 9]]);
  add("IFCWALL", "Tegel fasad", "#a65a40", [[-6, 0.4, -9.2, 6, 4, -8.9]]);
  add("IFCWINDOW", "Glas", "#88aabb", [[0, 4.6, 9.0, 5.5, 7.6, 9.05], [-12, 4.6, 9.0, -6.5, 7.6, 9.05]]);
  // stålhall med trapetsplåt
  const st = []; for (let x = 22; x <= 46; x += 6) { st.push([x - 0.15, 0, -10, x + 0.15, 9, -9.7], [x - 0.15, 0, 9.7, x + 0.15, 9, 10], [x - 0.15, 9, -10, x + 0.15, 9.6, 10]); }
  add("IFCBEAM", "S355J2", "#2f6db5", st);
  add("IFCROOF", "Trapetsplåt TP45", "#c9ccd0", [[21.5, 9.6, -10.4, 46.5, 9.75, 10.4]]);
  add("IFCPLATE", "Plåt fasad", "#7d8a8f", [[21.5, 0, -10.2, 46.5, 9, -10.05]]);
  add("IFCBUILDINGELEMENTPROXY", "Makadam", "#9c9488", [[-26, -0.02, 12, 46, 0.02, 24]]);
  add("IFCBUILDINGELEMENTPROXY", "Asfalt", "#555555", [[-40, -0.02, 24, 60, 0.03, 31]]);
  return [...S.values()].map(s => ({ ...s, pos: new Float32Array(s.pos), nrm: new Float32Array(s.nrm), uv: new Float32Array(s.uv), idx: new Uint32Array(s.idx) }));
}
async function openDemo() {
  buildModel("Demoplats", [0, 0, 0], demoSlots());
  if (!sceneLoaded) {
    miljo.s.groundMat = "jord"; miljo.setGround("jord");
    const put = [["lib-tornkran", [-24, 0, -2], 0.4], ["lib-sm-grav", [8, 0, 17], 2.4], ["lib-sm-dumper", [-4, 0, 18], 0.2], ["lib-sm-hjullastare", [18, 0, 20], -1.2],
      ["lib-sm-betongbil", [-14, 0, 27.5], 0], ["lib-bod", [-34, 0, 16], 1.5708], ["lib-container", [-34, 0, 7], 1.5708], ["lib-sm-saxlift", [30, 0, 2], 0.3], ["lib-sm-virke", [12, 0, 12.6], 0.1]];
    for (const [id, p, r] of put) { try { const o = await addMachine(id, new THREE.Vector3(...p), r); snapDown(o); } catch (e) { console.warn(id, e); } }
    cams = [
      { name: "Översikt", p: [62, 34, 76], t: [4, 2, 4], fov: 45 },
      { name: "Grävmaskinen", p: [20, 5, 36], t: [6, 2, 16], fov: 40 },
      { name: "Stommen", p: [-30, 12, 30], t: [-6, 4, 0], fov: 50 },
      { name: "Hallen", p: [58, 6, 22], t: [34, 5, 0], fov: 45 },
    ];
    renderKam(); updateEnv(); frameAll(true); demoPlan(); saveSceneSoon();
  }
}

/* ================= 4D: tidplanen från Organizer i TC ================= */
/* Victor 2026-12-18: "4D-reglage … med koppling till organizern i Trimble Connect". Organizer-synken (tc-organizer-sync.js)
   sparar per aktivitet vilka objekt som är kopplade, som IFC-GUID (frn:entity:<GlobalId>), i 4D-data
   pp/tc_organizer_links.json. Datum och namn kommer från pp/plan_items.json (samma nyckel: g:<grupp> / s:<källa>).
   Varje materialgrupp får tre index (klart, pågår, kommande) som skrivs om när datumet ändras, så att skuggor,
   AO, klick och path tracing alltid stämmer med vyn. */
const DAY = 86400000;
const toDay = iso => iso ? Math.floor(Date.parse(String(iso).slice(0, 10) + "T00:00:00Z") / DAY) : null;
const fromDay = d => new Date(d * DAY);
function isoWeek(d) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y) / DAY + 1) / 7); }
const fyr = {
  acts: [], byGuid: new Map(), day: null, min: 0, max: 0, on: false, playing: false, speed: 1, src: "",
  opt: Object.assign({ active: true, color: "#ff8a1f", future: "ghost", unlinked: "show" }, JSON.parse(localStorage.getItem("grafik.4d.opt") || "{}")),
};
const saveFyrOpt = () => localStorage.setItem("grafik.4d.opt", JSON.stringify(fyr.opt));
const activeMat = () => fyr.activeMat || (fyr.activeMat = new THREE.MeshStandardMaterial({ color: fyr.opt.color, emissive: fyr.opt.color, emissiveIntensity: 0.35, roughness: 0.5, side: THREE.DoubleSide }));
const ghostMat = () => fyr.ghostMat || (fyr.ghostMat = new THREE.MeshStandardMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.3, side: THREE.DoubleSide }));
/* Aktiviteter -> fyr.acts [{key, name, area, s, e, status, guids}] och byGuid */
function setPlan(acts, src) {
  fyr.acts = acts.filter(a => a.s != null && a.e != null && a.guids.length);
  fyr.byGuid = new Map(); fyr.acts.forEach(a => a.guids.forEach(g => { const o = fyr.byGuid.get(g); if (!o || a.s < o.s) fyr.byGuid.set(g, a); }));
  fyr.src = src;
  if (fyr.acts.length) { fyr.min = Math.min(...fyr.acts.map(a => a.s)) - 7; fyr.max = Math.max(...fyr.acts.map(a => a.e)) + 7; }
  fyr.on = fyr.acts.length > 0;
  prepare4d();
  const today = Math.floor(Date.now() / DAY);
  set4dDay(fyr.day != null && fyr.day >= fyr.min && fyr.day <= fyr.max ? fyr.day : Math.max(fyr.min, Math.min(fyr.max, today)));
  renderFyrad(); renderTidlinje();
}
/* Varje slot: objekt -> aktivitet, och geometrier för pågår/kommande som delar punkterna med huvudmeshen. */
function prepare4d() {
  let linked = 0, total = 0;
  model.slots.forEach(s => {
    if (!s.base) s.base = s.mesh.geometry.index.array.slice();
    s.objAct = s.objs.map(o => { total++; const a = o[4] ? fyr.byGuid.get(o[4]) : null; if (a) linked++; return a || null; });
    [["act", activeMat], ["ghost", ghostMat]].forEach(([k, mat]) => {
      if (s[k]) { modelRoot.remove(s[k]); s[k].geometry.dispose(); s[k] = null; }
      if (!fyr.on) return;
      const g = new THREE.BufferGeometry(); const src = s.mesh.geometry;
      ["position", "normal", "uv"].forEach(n => { if (src.attributes[n]) g.setAttribute(n, src.attributes[n]); });
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(s.base.length), 1)); g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere;
      const m = new THREE.Mesh(g, mat()); m.userData.slot = s; m.userData.fyr = k; m.castShadow = k === "act"; m.receiveShadow = k === "act"; m.renderOrder = k === "ghost" ? 2 : 0;
      modelRoot.add(m); s[k] = m;
    });
    if (!fyr.on) { s.mesh.geometry.setIndex(new THREE.BufferAttribute(s.base, 1)); s.mesh.geometry.setDrawRange(0, Infinity); }
    else if (s.mesh.geometry.index.array === s.base) s.mesh.geometry.setIndex(new THREE.BufferAttribute(s.base.slice(), 1));
  });
  fyr.linked = linked; fyr.total = total;
}
function set4dDay(day) {
  fyr.day = Math.round(day);
  if (!fyr.on) return;
  const d = fyr.day, o = fyr.opt;
  model.slots.forEach(s => {
    if (!s.objAct) return;
    const B = s.base, M = s.mesh.geometry.index, A = s.act.geometry.index, G = s.ghost.geometry.index;
    let nm = 0, na = 0, ng = 0;
    const put = (dst, n, i0, c) => { dst.array.set(B.subarray(i0, i0 + c), n); return n + c; };
    s.objs.forEach((ob, i) => {
      const a = s.objAct[i], i0 = ob[1], c = ob[2];
      if (!a) { if (o.unlinked === "show") nm = put(M, nm, i0, c); return; }
      if (d < a.s) { if (o.future === "ghost") ng = put(G, ng, i0, c); }
      else if (d <= a.e && o.active) na = put(A, na, i0, c);
      else nm = put(M, nm, i0, c);
    });
    // objekt utan egen post (bör inte finnas) ligger kvar
    [[M, nm, s.mesh], [A, na, s.act], [G, ng, s.ghost]].forEach(([attr, n, mesh]) => { mesh.geometry.setDrawRange(0, n); attr.clearUpdateRanges(); attr.addUpdateRange(0, Math.max(1, n)); attr.needsUpdate = true; mesh.visible = s.visible && n > 0; if (mesh.geometry.boundsTree) mesh.geometry.disposeBoundsTree(); });
  });
  shadowsDirty(); renderTidlinjeLabel();
}
function nowActs() { return fyr.acts.filter(a => fyr.day >= a.s && fyr.day <= a.e); }
/* Hämta från 4D-data med samma token som 4D-planering (sparad i den här webbläsaren) */
function fyrToken() { const t = localStorage.getItem("grafik.4d.token"); if (t) return t; try { return (JSON.parse(localStorage.getItem("4dplan-settings")) || {}).githubToken || ""; } catch (e) { return ""; } }
async function listProjects(token) {
  const r = await fetch("https://api.github.com/repos/vfalk-NCC/4D-data/contents/projects", { headers: ghHeaders(token) });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "Token:en godtogs inte" : "GitHub svarade " + r.status);
  return (await r.json()).filter(x => x.type === "dir").map(x => x.name);
}
async function loadOrganizerPlan(token, pid) {
  prog("Hämtar Organizer-kopplingarna…", 0.2);
  try {
    const base = `projects/${encodeURIComponent(pid)}/pp/`;
    const [links, items] = await Promise.all([ghReadJSON(token, base + "tc_organizer_links.json"), ghReadJSON(token, base + "plan_items.json")]);
    prog("Bygger tidplanen…", 0.8);
    if (!links.length) throw new Error("Projektet har inga Organizer-kopplingar än (skicka en Powerproject-fil till Organizer i 4D-planering först)");
    const byKey = new Map();
    items.forEach(it => { [it.group_id && "g:" + it.group_id, it.source_key && "s:" + it.source_key, "i:" + it.id].filter(Boolean).forEach(k => { if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(it); }); });
    const acts = links.filter(x => (x.l || []).length).map(x => {
      const its = byKey.get(x.k) || [], a0 = x.a || {};
      const st = its.map(it => toDay(it.actual_start_date || it.start_date)).filter(v => v != null), en = its.map(it => toDay(it.status === "klar" && it.actual_end_date || it.end_date)).filter(v => v != null);
      const it = its[0] || {};
      return { key: x.k, name: a0.name || it.object_name || it.activity || x.k, area: a0.area || it.area || "", status: it.status || "",
        s: st.length ? Math.min(...st) : toDay(a0.as || a0.s), e: en.length ? Math.max(...en) : toDay(a0.ae || a0.e),
        guids: x.l.map(l => { try { return decodeURIComponent(String(l).replace(/^frn:entity:/, "")); } catch (e) { return String(l).replace(/^frn:entity:/, ""); } }) };
    });
    localStorage.setItem("grafik.4d.token", token); localStorage.setItem("grafik.4d.pid", pid);
    setPlan(acts, "Organizer · " + pid);
    toast(`Tidplanen hämtad: ${fyr.acts.length} aktiviteter, ${fyr.linked.toLocaleString("sv-SE")} av ${fyr.total.toLocaleString("sv-SE")} objekt kopplade`, 5000);
    saveSceneSoon();
  } finally { prog(null); }
}
function demoPlan() { // demoplatsen: en egen liten tidplan, så att 4D går att prova direkt
  const t0 = toDay("2027-04-05"), g = (cls, n) => model.slots.filter(s => s.cls === cls).flatMap(s => s.objs.filter((o, i) => n == null || n(o, i)).map(o => o[4]));
  const A = (name, s, e, guids) => ({ key: name, name, area: "Demoplats", s: t0 + s, e: t0 + e, guids });
  setPlan([
    A("Mark och makadam", 0, 9, g("IFCBUILDINGELEMENTPROXY")),
    A("Gjutning bottenplatta", 7, 20, g("IFCSLAB", o => o[3].endsWith(" 1"))),
    A("Pelare och väggar", 18, 38, [...g("IFCCOLUMN"), ...g("IFCWALL")]),
    A("Bjälklag plan 2–3", 32, 52, g("IFCSLAB", o => !o[3].endsWith(" 1"))),
    A("Fönster", 50, 62, g("IFCWINDOW")),
    A("Stålstomme hall", 24, 44, g("IFCBEAM")),
    A("Tak och fasad hall", 42, 60, [...g("IFCROOF"), ...g("IFCPLATE")]),
  ], "Demotidplan");
}
function renderFyrad() {
  const el = $("hFyrad"), o = fyr.opt;
  const status = fyr.on ? `<div class="hjalp" style="margin-bottom:8px">${fyr.src}: ${fyr.acts.length} aktiviteter · ${fyr.linked.toLocaleString("sv-SE")} av ${fyr.total.toLocaleString("sv-SE")} objekt kopplade.${fyr.linked ? "" : " Inga GUID:er matchade – är IFC:n exporterad ur samma modell som Organizer-kopplingarna?"}</div>` : "";
  const pid = localStorage.getItem("grafik.tc.pid") || "TlX0-hA7k9o", treeId = localStorage.getItem("grafik.tc.tree") || "";
  el.innerHTML = `<h4>Tidplan från Organizer i TC</h4>${status}
    <div class="rad"><label>Trimble ID</label><span style="flex:1">${tcLoggedIn() ? "✓ Inloggad" : "Inte inloggad"}</span><button id="tcIn">${tcLoggedIn() ? "Logga ut" : "Logga in"}</button></div>
    <div class="rad"><label>Projekt</label><select id="tcPid">${tcs.projects.length ? tcs.projects.map(p => `<option value="${p.id}" ${p.id === pid ? "selected" : ""}>${p.name}</option>`).join("") : `<option value="${pid}">${pid || "– logga in –"}</option>`}</select></div>
    ${tcs.trees.length > 1 ? `<div class="rad"><label>Träd</label><select id="tcTree">${tcs.trees.map(t => `<option value="${t.id}" ${t.id === treeId ? "selected" : ""}>${t.name} (${t.acts.length})</option>`).join("")}</select></div>` : ""}
    <div style="display:flex;gap:6px;margin:8px 0 4px;flex-wrap:wrap"><button class="acc" id="tcHamta">⟳ Hämta från Organizer</button>${model.name === "Demoplats" ? `<button id="fDemo">Demotidplan</button>` : ""}${fyr.on ? `<button id="fAv">Stäng av 4D</button>` : ""}</div>
    <details style="margin-top:8px"><summary class="hjalp" style="cursor:pointer">Inställningar för inloggningen</summary>
      <div class="rad"><label>Client ID</label><input type="text" id="tcClient" value="${tcCfg().client}" placeholder="samma som i SketchUp/Tekla"></div>
      <div class="rad"><label>Scope</label><input type="text" id="tcScope" value="${tcCfg().scope}"></div>
      <p class="hjalp">Lägg en gång till <b style="user-select:all">${tcRedirect()}</b> som Redirect URI på appen i Trimble Developer Console (där localhost:8765/callback redan står för SketchUp/Tekla).</p>
    </details>
    <details><summary class="hjalp" style="cursor:pointer">Hämta i stället från 4D-data (GitHub-token)</summary>
    <div class="rad"><label>GitHub-token</label><input type="text" id="fTok" placeholder="samma som i 4D-planering" value="${fyrToken() ? "••••••••" : ""}"></div>
    <div class="rad"><label>Projekt</label><select id="fPid"><option>${localStorage.getItem("grafik.4d.pid") || "TlX0-hA7k9o"}</option></select></div>
    <button id="fHamta">⟳ Hämta från 4D-data</button></details>
    <h4>Visning</h4>
    <div class="rad"><label>Pågående</label><input type="checkbox" id="fAkt" ${o.active ? "checked" : ""}><input type="color" id="fCol" value="${o.color}"></div>
    <div class="rad"><label>Kommande</label><select id="fFut"><option value="ghost" ${o.future === "ghost" ? "selected" : ""}>Som spöke</option><option value="hide" ${o.future === "hide" ? "selected" : ""}>Dolda</option></select></div>
    <div class="rad"><label>Ej kopplade</label><select id="fUnl"><option value="show" ${o.unlinked === "show" ? "selected" : ""}>Visas alltid</option><option value="hide" ${o.unlinked === "hide" ? "selected" : ""}>Dolda</option></select></div>
    <div class="rad"><label>Uppspelning</label><select id="fSpd">${[[0.5, "½ vecka/s"], [1, "1 vecka/s"], [2, "2 veckor/s"], [4, "4 veckor/s"]].map(([v, l]) => `<option value="${v}" ${fyr.speed === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div style="display:flex;gap:6px;margin-top:8px"><button id="fFilm" ${fyr.on ? "" : "disabled"}>🎬 Spela in 4D-film</button></div>
    <h4>Pågår just nu</h4><div class="lista" id="fNu"></div>
    <p class="hjalp">Kopplingarna är de du gjort i Organizer-träden ("Tidplan – …"), och datumen står först i gruppnamnen. Hämta igen när du kopplat fler objekt. IFC:n ska komma från samma TC-modell, så att objektens GUID stämmer.</p>`;
  $("fTok").onfocus = e => { if (e.target.value.startsWith("•")) e.target.value = ""; };
  const tok = () => { const v = $("fTok").value.trim(); return v && !v.startsWith("•") ? v : fyrToken(); };
  $("fTok").onchange = async () => { const t = tok(); if (!t) return; try { const ps = await listProjects(t); localStorage.setItem("grafik.4d.token", t); const cur = $("fPid").value; $("fPid").innerHTML = ps.map(p => `<option ${p === cur ? "selected" : ""}>${p}</option>`).join(""); toast("Token:en fungerar"); } catch (e) { toast(e.message, 5000); } };
  $("tcClient").onchange = e => localStorage.setItem("grafik.tc.client", e.target.value.trim());
  $("tcScope").onchange = e => localStorage.setItem("grafik.tc.scope", e.target.value.trim() || "openid connect");
  $("tcIn").onclick = async () => {
    if (tcLoggedIn()) { tcLogout(); tcs.projects = []; renderFyrad(); return; }
    try { await tcLogin(); toast("Inloggad i Trimble Connect"); await tcProjects(); renderFyrad(); } catch (e) { toast(e.message, 8000); }
  };
  if (tcLoggedIn() && !tcs.projects.length && !tcs.listing) { tcs.listing = true; tcProjects().then(renderFyrad).catch(e => toast(e.message, 6000)).finally(() => { tcs.listing = false; }); }
  $("tcHamta").onclick = () => {
    if (!tcLoggedIn()) return toast("Logga in med Trimble ID först");
    if (!model.slots.length) return toast("Öppna IFC:n först");
    const t = $("tcTree"); loadTcOrganizer($("tcPid").value, t ? t.value : localStorage.getItem("grafik.tc.tree")).then(renderFyrad).catch(e => toast("Kunde inte hämta: " + e.message, 8000));
  };
  if ($("tcTree")) $("tcTree").onchange = e => { const t = tcs.trees.find(x => x.id === e.target.value); if (t) { localStorage.setItem("grafik.tc.tree", t.id); setPlan(t.acts, `${t.name} (TC)`); saveSceneSoon(); } };
  if (fyrToken() && localStorage.getItem("grafik.4d.token")) listProjects(fyrToken()).then(ps => { const cur = $("fPid") && $("fPid").value; if ($("fPid")) $("fPid").innerHTML = ps.map(p => `<option ${p === cur ? "selected" : ""}>${p}</option>`).join(""); }).catch(() => {});
  $("fHamta").onclick = () => { const t = tok(); if (!t) return toast("Fyll i GitHub-token:en (samma som i 4D-planerings inställningar)", 5000); if (!model.slots.length) return toast("Öppna IFC:n först"); loadOrganizerPlan(t, $("fPid").value).catch(e => toast("Kunde inte hämta: " + e.message, 7000)); };
  if ($("fDemo")) $("fDemo").onclick = demoPlan;
  if ($("fAv")) $("fAv").onclick = () => { fyr.on = false; fyr.acts = []; prepare4d(); model.slots.forEach(s => { s.mesh.visible = s.visible; }); shadowsDirty(); renderFyrad(); renderTidlinje(); saveSceneSoon(); };
  $("fAkt").onchange = e => { o.active = e.target.checked; saveFyrOpt(); set4dDay(fyr.day); };
  $("fCol").oninput = e => { o.color = e.target.value; activeMat().color.set(o.color); activeMat().emissive.set(o.color); saveFyrOpt(); dirty(); };
  $("fFut").onchange = e => { o.future = e.target.value; saveFyrOpt(); set4dDay(fyr.day); };
  $("fUnl").onchange = e => { o.unlinked = e.target.value; saveFyrOpt(); set4dDay(fyr.day); };
  $("fSpd").onchange = e => { fyr.speed = +e.target.value; };
  $("fFilm").onclick = film4d;
  renderNu();
}
function renderNu() {
  const el = $("fNu"); if (!el) return;
  const list = fyr.on ? nowActs() : [];
  el.innerHTML = list.length ? "" : `<div class="tom">${fyr.on ? "Inget pågår den här dagen." : "Ingen tidplan hämtad."}</div>`;
  list.slice(0, 40).forEach(a => { const d = document.createElement("div"); d.className = "post"; d.innerHTML = `<span class="sw" style="background:${fyr.opt.color}"></span><span class="t">${a.name} <small>· ${fmtD(a.s)}–${fmtD(a.e)}</small></span>`; d.onclick = () => zoomAct(a); el.appendChild(d); });
}
const fmtD = d => { const x = fromDay(d); return `${x.getUTCDate()}/${x.getUTCMonth() + 1}`; };
function zoomAct(a) { // flyg till aktivitetens objekt
  const b = new THREE.Box3(), set = new Set(a.guids), v = new THREE.Vector3();
  model.slots.forEach(s => { const P = s.mesh.geometry.attributes.position, B = s.base || s.mesh.geometry.index.array; s.objs.forEach(o => { if (!set.has(o[4])) return; for (let i = o[1]; i < o[1] + o[2]; i += 3) b.expandByPoint(v.fromBufferAttribute(P, B[i])); }); });
  if (b.isEmpty()) return;
  const sp = b.getBoundingSphere(new THREE.Sphere()), dir = camera.position.clone().sub(controls.target).normalize();
  flyCam(sp.center.clone().addScaledVector(dir, Math.max(15, sp.radius * 3)).toArray(), sp.center.toArray());
}
function renderTidlinje() {
  const tl = $("tidlinje"); tl.classList.toggle("syns", fyr.on); $("hint").style.display = fyr.on ? "none" : "";
  if (!fyr.on) return;
  const r = $("tlDag"); r.min = fyr.min; r.max = fyr.max; r.step = 1; r.value = fyr.day;
  // månadsetiketter
  const span = fyr.max - fyr.min, el = $("tlVeckor"); el.innerHTML = "";
  for (let d = fyr.min; d <= fyr.max; d++) { const x = fromDay(d); if (x.getUTCDate() === 1) { const s = document.createElement("span"); s.style.left = ((d - fyr.min) / span * 100) + "%"; s.textContent = MAN[x.getUTCMonth()] + (x.getUTCMonth() === 0 ? " " + x.getUTCFullYear() : ""); el.appendChild(s); } }
  renderTidlinjeLabel();
}
function renderTidlinjeLabel() {
  if (!fyr.on) return;
  const x = fromDay(fyr.day), n = nowActs().length;
  $("tlDatum").innerHTML = `v. ${isoWeek(x)} · ${x.getUTCDate()} ${MAN[x.getUTCMonth()]} ${x.getUTCFullYear()}<small>${n ? n + " aktivitet" + (n > 1 ? "er" : "") + " pågår" : "inget pågår"}</small>`;
  if (+$("tlDag").value !== fyr.day) $("tlDag").value = fyr.day;
  $("tlSpela").textContent = fyr.playing ? "⏸" : "▶";
  clearTimeout(fyr.nuT); fyr.nuT = setTimeout(renderNu, 150);
}
let fyrAcc = 0;
function step4d(dt) {
  if (!fyr.playing || !fyr.on) return;
  fyrAcc += dt * 7 * fyr.speed;
  if (fyrAcc >= 1) { const n = Math.floor(fyrAcc); fyrAcc -= n; const d = fyr.day + n; if (d > fyr.max) { fyr.playing = false; set4dDay(fyr.max); if (fyr.rec) fyr.rec.stop(); } else set4dDay(d); }
  dirty(1);
}
function play4d(on = !fyr.playing) { if (!fyr.on) return; if (on && fyr.day >= fyr.max) set4dDay(fyr.min); fyr.playing = on; fyrAcc = 0; renderTidlinjeLabel(); }
function film4d() {
  if (!fyr.on) return;
  const stream = renderer.domElement.captureStream(30), mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6 }), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  rec.onstop = () => { fyr.rec = null; download(new Blob(parts, { type: "video/webm" }), fileBase() + "-4d.webm"); toast("4D-filmen sparad i Hämtade filer"); };
  fyr.rec = rec; set4dDay(fyr.min); rec.start(); play4d(true); toast("Spelar in 4D… (Esc avbryter)");
  // kameran glider långsamt runt under filmen om det finns sparade vyer
  if (cams.length >= 2) { tourSec = Math.max(2, (fyr.max - fyr.min) / 7 / fyr.speed / (cams.length - 1)); startTour(false); }
}
$("tlDag").oninput = e => { fyr.playing = false; set4dDay(+e.target.value); };
$("tlSpela").onclick = () => play4d();
$("tlBak").onclick = () => set4dDay(Math.max(fyr.min, fyr.day - 7));
$("tlFram").onclick = () => set4dDay(Math.min(fyr.max, fyr.day + 7));

/* ---------- Trimble Connect direkt (Victor 2026-12-19: "Jag hämtar ju till SketchUp och Tekla utan token, jag vill hämta
   organizer från mitt Trimble Connect-projekt") ----------
   Samma inloggning som SketchUp/Tekla: Trimble ID med PKCE och samma Client ID (appen i Trimble Developer Console).
   Webbsidan tar emot svaret på sin egen adress (redirect URI = grafik.html, läggs till i appen en gång).
   Förnyelsen är "seriell PKCE" som i Tekla: nästa förnyelses utmaning skickas med varje gång. Organizer läses med
   tc-organizer.js (samma kod som i 4D-planering). Aktivitetens datum står först i gruppnamnet
   ("2027-01-12 → 01-30 · Hardox-montage"), så tidplanen kommer helt från Organizer. */
const TCID = { auth: "https://id.trimble.com/oauth/authorize", token: "https://id.trimble.com/oauth/token" };
const TC_HOSTS = { EU: "https://app21.connect.trimble.com/tc/api/2.0/", US: "https://app.connect.trimble.com/tc/api/2.0/", UK: "https://app22.connect.trimble.com/tc/api/2.0/", AU: "https://app32.connect.trimble.com/tc/api/2.0/", SG: "https://app31.connect.trimble.com/tc/api/2.0/" };
// Samma app (Client ID) som SketchUp/Tekla använder (%APPDATA%\NSV-verktyg\tc.json). Ett Client ID är inte hemligt.
const TC_CLIENT = "a2b00287-faa5-43b4-b85b-fcc4d2576eb5";
const tcCfg = () => ({ client: (localStorage.getItem("grafik.tc.client") || TC_CLIENT).trim(), scope: localStorage.getItem("grafik.tc.scope") || "openid connect" });
const tcRedirect = () => location.origin + location.pathname;
const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function pkce() { const v = b64url(crypto.getRandomValues(new Uint8Array(48))); return [v, b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)))]; }
const tcs = { access: "", until: 0, projects: [], trees: [] };
const tcLoggedIn = () => !!localStorage.getItem("grafik.tc.refresh");
async function tcPostToken(f) {
  let r;
  try { r = await fetch(TCID.token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(f) }); }
  catch (e) { throw new Error("Trimble ID gick inte att nå från webbsidan (" + e.message + ")"); }
  const t = await r.text();
  if (!r.ok) { const e = new Error(`Trimble ID svarade ${r.status}: ${t.slice(0, 200)}`); e.status = r.status; throw e; }
  return JSON.parse(t);
}
function tcSave(t, nv) {
  tcs.access = t.access_token || ""; tcs.until = Date.now() + ((t.expires_in || 3600) - 60) * 1000;
  if (t.refresh_token) localStorage.setItem("grafik.tc.refresh", t.refresh_token);
  localStorage.setItem("grafik.tc.ver", nv);
}
async function tcAccess() {
  if (tcs.access && Date.now() < tcs.until) return tcs.access;
  const ref = localStorage.getItem("grafik.tc.refresh"), ver = localStorage.getItem("grafik.tc.ver");
  if (!ref || !ver) throw new Error("Logga in i Trimble Connect först");
  const [nv, nc] = await pkce();
  try { tcSave(await tcPostToken({ grant_type: "refresh_token", refresh_token: ref, client_id: tcCfg().client, code_verifier: ver, code_challenge: nc, code_challenge_method: "S256" }), nv); }
  catch (e) { if (e.status === 400 || e.status === 401) tcLogout(); throw new Error("Inloggningen har gått ut – logga in igen. " + e.message); }
  return tcs.access;
}
function tcLogout() { ["grafik.tc.refresh", "grafik.tc.ver"].forEach(k => localStorage.removeItem(k)); tcs.access = ""; }
async function tcLogin() {
  const { client, scope } = tcCfg();
  if (!client) throw new Error("Fyll i Client ID under Inställningar (samma som i SketchUp/Tekla)");
  const [ver, chal] = await pkce(), state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem("grafik.tc.pending", JSON.stringify({ ver, state }));
  const url = TCID.auth + "?" + new URLSearchParams({ response_type: "code", client_id: client, redirect_uri: tcRedirect(), scope, state, code_challenge: chal, code_challenge_method: "S256" });
  const w = window.open(url, "tclogin", "width=520,height=720");
  if (!w) { location.href = url; return new Promise(() => {}); } // popup spärrad: hela sidan går via Trimble ID
  return new Promise((res, rej) => {
    const on = ev => {
      if (ev.origin !== location.origin || !ev.data || !ev.data.tcAuth) return;
      window.removeEventListener("message", on);
      if (ev.data.error) rej(new Error("Trimble ID: " + ev.data.error)); else tcExchange(ev.data.code, ev.data.state).then(res, rej);
    };
    window.addEventListener("message", on);
  });
}
async function tcExchange(code, state) {
  const p = JSON.parse(localStorage.getItem("grafik.tc.pending") || "{}"); localStorage.removeItem("grafik.tc.pending");
  if (!p.state || p.state !== state) throw new Error("Inloggningssvaret hörde inte till den här inloggningen – försök igen");
  const [nv, nc] = await pkce();
  tcSave(await tcPostToken({ grant_type: "authorization_code", code, redirect_uri: tcRedirect(), client_id: tcCfg().client, code_verifier: p.ver, code_challenge: nc, code_challenge_method: "S256" }), nv);
}
async function tcProjects() {
  const H = { Authorization: "Bearer " + await tcAccess() }, out = [];
  await Promise.all(Object.entries(TC_HOSTS).map(async ([reg, host]) => {
    try { const r = await fetch(host + "projects?pageSize=500&sortBy=%2Bname", { headers: H }); if (!r.ok) return; const d = await r.json(); (Array.isArray(d) ? d : d.items || []).forEach(p => { if (!out.some(x => x.id === p.id)) out.push({ id: p.id, name: p.name || p.id, location: p.location || (reg === "EU" || reg === "UK" ? "europe" : reg === "AU" ? "australia" : reg === "SG" ? "asia" : "northamerica"), forestId: p.forestId }); }); } catch (e) { /* regionen svarar inte */ }
  }));
  out.sort((a, b) => a.name.localeCompare(b.name, "sv"));
  return (tcs.projects = out);
}
const ORG_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:\s*→\s*(?:(\d{4})-)?(\d{2})-(\d{2}))?\s*·\s*(.*)$/;
/* Organizer-trädet -> aktiviteter: varje grupp hör till närmaste grupp (sig själv eller förälder) vars namn börjar med datum. */
function orgActs(tree) {
  const byId = new Map(tree.groups.map(g => [g.id, g])), acts = new Map();
  const seg = g => String(g.name || "").split("/").map(s => s.trim()).filter(Boolean);
  const dated = g => {
    for (let x = g, n = 0; x && n < 50; x = byId.get(x.parentId), n++) {
      const sg = seg(x);
      for (let i = sg.length - 1; i >= 0; i--) { const m = ORG_DATE.exec(sg[i]); if (m) return { key: x === g ? sg.slice(0, i + 1).join("/") : seg(x).slice(0, i + 1).join("/"), m, area: sg.slice(0, i).join(" / ") }; }
    }
    return null;
  };
  tree.groups.forEach(g => {
    const d = dated(g); if (!d) return;
    let a = acts.get(d.key);
    if (!a) {
      const m = d.m, sy = +m[1], s = Date.UTC(sy, +m[2] - 1, +m[3]) / DAY;
      let e = s; if (m[5]) { let ey = m[4] ? +m[4] : sy; e = Date.UTC(ey, +m[5] - 1, +m[6]) / DAY; if (e < s && !m[4]) e = Date.UTC(ey + 1, +m[5] - 1, +m[6]) / DAY; }
      a = { key: d.key, name: m[7] || d.key, area: d.area, s, e, guids: [] }; acts.set(d.key, a);
    }
    g.guids.forEach(x => a.guids.push(x));
  });
  return [...acts.values()].map(a => ({ ...a, guids: [...new Set(a.guids)] }));
}
async function loadTcOrganizer(pid, treeId) {
  const p = tcs.projects.find(x => x.id === pid) || { id: pid, location: localStorage.getItem("grafik.tc.loc") || "europe" };
  prog("Hämtar Organizer från Trimble Connect…", 0.2);
  try {
    const res = await tcOrganizerFetch(await tcAccess(), p, null);
    tcs.trees = res.trees.map(t => ({ ...t, acts: orgActs(t) })).filter(t => t.acts.length);
    if (!tcs.trees.length) throw new Error("Hittade inga Organizer-grupper med datum först i namnet (\"2027-01-12 → 01-30 · …\"). Skicka tidplanen till Organizer från 4D-planering först.");
    const t = tcs.trees.find(x => x.id === treeId) || tcs.trees.find(x => /^Tidplan –/.test(x.name) && !/per (vecka|månad|status)/i.test(x.name)) || tcs.trees[0];
    localStorage.setItem("grafik.tc.pid", pid); localStorage.setItem("grafik.tc.loc", p.location || ""); localStorage.setItem("grafik.tc.tree", t.id);
    setPlan(t.acts, `${t.name} (TC)`);
    toast(`Organizer: ${fyr.acts.length} aktiviteter med objekt, ${fyr.linked.toLocaleString("sv-SE")} av ${fyr.total.toLocaleString("sv-SE")} objekt kopplade`, 5000);
    saveSceneSoon();
  } catch (e) { if (e.log) console.warn(e.log.join("\n")); throw e; } finally { prog(null); }
}
// Svaret från Trimble ID i samma flik (när popupen spärrades)
{
  const q = new URLSearchParams(location.search);
  if ((q.get("code") || q.get("error")) && q.get("state") && !window.opener) {
    history.replaceState(null, "", tcRedirect());
    if (q.get("code")) tcExchange(q.get("code"), q.get("state")).then(() => { toast("Inloggad i Trimble Connect"); showTab("h", "fyrad"); renderFyrad(); }).catch(e => toast(e.message, 7000));
  }
}

/* ================= händelser ================= */
function showTab(side, t) {
  const map = side === "v" ? { mat: "vMat", mask: "vMask" } : { val: "hVal", miljo: "hMiljo", kam: "hKam", fyrad: "hFyrad" };
  document.querySelectorAll(`#${side}Tabs button`).forEach(b => b.classList.toggle("on", b.dataset.t === t));
  Object.entries(map).forEach(([k, id]) => { $(id).hidden = k !== t; });
}
document.querySelectorAll("#vTabs button").forEach(b => b.onclick = () => showTab("v", b.dataset.t));
document.querySelectorAll("#hTabs button").forEach(b => b.onclick = () => showTab("h", b.dataset.t));
document.querySelectorAll("#kval button").forEach(b => b.onclick = () => setKval(b.dataset.q));
$("matSok").oninput = renderMatGrid; $("maskSok").oninput = renderMaskGrid;
const openPick = () => $("fil").click();
$("bOppna").onclick = openPick; $("bOppna2").onclick = openPick;
$("fil").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) openFile(f).catch(err => { prog(null); toast("Kunde inte öppna: " + err.message, 6000); }); };
$("bDemo").onclick = openDemo; $("bDemo2").onclick = openDemo;
$("bSparaScen").onclick = () => { if (!model.name) return toast("Öppna en modell först"); download(new Blob([JSON.stringify(sceneData())], { type: "application/json" }), fileBase() + ".nsvgrafik.json"); toast("Scenen sparad (material, maskiner, kameror, miljö)"); };
$("bOppnaScen").onclick = () => $("filScen").click();
$("filScen").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; if (!model.name) return toast("Öppna modellen först, sedan scenen"); try { await applyScene(JSON.parse(await f.text()), true); toast("Scenen inläst"); } catch (err) { toast("Kunde inte läsa scenen: " + err.message, 5000); } };
$("bGlb").onclick = () => model.name ? exportGlb().catch(e => toast("Export misslyckades: " + e.message, 5000)) : toast("Öppna en modell först");
$("bRendera").onclick = () => { if (!model.name) return toast("Öppna en modell först"); $("dRend").classList.add("syns"); };
$("rAvbryt").onclick = () => $("dRend").classList.remove("syns");
$("rStart").onclick = () => { $("dRend").classList.remove("syns"); ($("rMetod").value === "pt" ? renderPT() : renderSnabb()).catch(e => { prog(null); toast("Renderingen misslyckades: " + e.message, 6000); console.error(e); }); };
$("ptSpara").onclick = () => { if (pt) pt.saveNow = true; };
$("ptAvbryt").onclick = () => { if (pt) pt.done(); };
$("bFilm").onclick = () => { if (recording) { stopTour(); return; } startFilm(); };
$("tFlytta").onclick = () => setMode("translate"); $("tVrid").onclick = () => setMode("rotate");
$("tZoom").onclick = () => frameAll(false); $("tKam").onclick = saveCam;

const cv = renderer.domElement;
let downAt = null;
cv.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; cv.focus(); });
cv.addEventListener("pointermove", e => { moveGhost(e); });
cv.addEventListener("pointerup", async e => {
  if (!downAt || e.button !== 0) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5; downAt = null;
  if (moved || tc.dragging) return;
  if (ghost && ghostId) {
    if (!ghost.visible) return;
    const o = await addMachine(ghostId, ghost.position.clone(), ghost.rotation.y); snapDown(o);
    if (!e.shiftKey) { cancelPlace(); renderMaskGrid(); select({ type: "mach", o }); } else toast("Shift: placera fler");
    updateEnv(); return;
  }
  const h = pick(e);
  if (!h || h.object === miljo.ground) { select(null); return; }
  const m = machOf(h.object);
  if (m) { select({ type: "mach", o: m }); return; }
  const s = slotHit(h); if (s) select({ type: "slot", slot: s, obj: objAt(s, h.faceIndex) });
});
cv.addEventListener("dblclick", e => { const h = pick(e); if (h) { const d = camera.position.clone().sub(controls.target); const t = h.point.clone(); flyCam(t.clone().add(d.multiplyScalar(0.6)).toArray(), t.toArray(), null, 0.7); } });
// dra och släpp: filer, material, maskiner
let dragMat = null;
vy.addEventListener("dragover", e => {
  e.preventDefault();
  const types = [...e.dataTransfer.types];
  if (types.includes("Files")) { vy.classList.add("dra"); return; }
  if (dragMat) { const h = pick(e, [modelRoot, machRoot]); highlight(slotHit(h)); }
  if (ghost) moveGhost(e);
});
vy.addEventListener("dragleave", e => { if (e.target === vy || !vy.contains(e.relatedTarget)) vy.classList.remove("dra"); });
vy.addEventListener("drop", async e => {
  e.preventDefault(); vy.classList.remove("dra");
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) { openFile(f).catch(err => { prog(null); toast("Kunde inte öppna: " + err.message, 6000); }); return; }
  const mid = e.dataTransfer.getData("text/x-mat");
  if (mid) {
    highlight(null); dragMat = null;
    const h = pick(e, [modelRoot, machRoot]), s = slotHit(h);
    if (s) { applySlot(s, { mat: mid }); select({ type: "slot", slot: s }); toast(`${slotTitle(s)} → ${MAT[mid].name}`); }
    else if (h && machOf(h.object)) { const mm = h.object.material, def = MAT[mid]; mm.roughness = def.rough; mm.metalness = def.metal || 0; if (def.color && def.color !== "keep") mm.color.set(def.color); dirty(); }
    else if (!h || h.object === miljo.ground) { miljo.setGround(mid); renderMiljo(); shadowsDirty(); saveSceneSoon(); toast(`Marken → ${MAT[mid].name}`); }
    return;
  }
  const lid = e.dataTransfer.getData("text/x-lib");
  if (lid) {
    moveGhost(e);
    if (ghost && ghost.visible) { const o = await addMachine(lid, ghost.position.clone(), ghost.rotation.y); snapDown(o); select({ type: "mach", o }); updateEnv(); }
    cancelPlace(); renderMaskGrid();
  }
});
function dupSel() { if (!sel || sel.type !== "mach") return; const o = sel.o; addMachine(o.userData.lib, o.position.clone().add(new THREE.Vector3(3, 0, 3)), o.rotation.y, { scale: o.scale.x, paint: { ...o.userData.paint } }).then(n => { snapDown(n); select({ type: "mach", o: n }); }); }
function delSel() { if (!sel || sel.type !== "mach") return; const o = sel.o; tc.detach(); machRoot.remove(o); o.children.forEach(m => m.material.dispose()); select(null); shadowsDirty(); saveSceneSoon(); }
window.addEventListener("keydown", e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "escape") { if (fyr.rec) { fyr.playing = false; fyr.rec.stop(); stopTour(); return; } if (pt) pt.done(); else if (tour) stopTour(); else if (ghost) { cancelPlace(); renderMaskGrid(); } else select(null); return; }
  if (e.ctrlKey && k === "d") { e.preventDefault(); dupSel(); return; }
  if (e.ctrlKey && k === "s") { e.preventDefault(); $("bSparaScen").click(); return; }
  if (k === "delete" || k === "backspace") { delSel(); return; }
  if (k === "r") { if (ghost) { ghostRot += Math.PI / 12; ghost.rotation.y = ghostRot; dirty(); } else if (sel && sel.type === "mach") { sel.o.rotation.y += Math.PI / 12; shadowsDirty(); saveSceneSoon(); renderSelPanel(); } return; }
  if (k === " " && fyr.on) { e.preventDefault(); play4d(); return; }
  if (k === "arrowright" && fyr.on) { set4dDay(Math.min(fyr.max, fyr.day + 7)); return; }
  if (k === "arrowleft" && fyr.on) { set4dDay(Math.max(fyr.min, fyr.day - 7)); return; }
  if (k === "g") { setMode("translate"); return; }
  if (k === "f") { frameAll(false); return; }
  if (k === "k") { saveCam(); return; }
  if (/^[1-9]$/.test(k) && cams[+k - 1]) { const c = cams[+k - 1]; flyCam(c.p, c.t, c.fov); return; }
  if (["w", "a", "s", "d", "q", "e", "shift"].includes(k)) { keys.add(k); dirty(); }
});
window.addEventListener("keyup", e => { keys.delete(e.key.toLowerCase()); if (!keys.size) dirty(4); });
window.addEventListener("blur", () => keys.clear());

/* ================= start ================= */
setKval(kval);
renderMiljo(); renderKam(); renderSelPanel(); renderMatGrid(); loadLista(); renderSenast();
updateEnv();
setTimeout(makeMatThumbs, 100);
// förvärm texturerna för de vanligaste materialen
setTimeout(() => ["betong", "grus", "jord"].forEach(g => textures(g)), 50);
window.__grafik = { fyr, set4dDay, demoPlan, THREE, scene, camera, controls, renderer, model, miljo, openDemo, openFile, addMachine, buildModel, dirty, loadLib };
