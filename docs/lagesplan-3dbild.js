/* 3D-vyn – hur bilden ritas (prefix l3bi): mjuk skuggning i hörn, kontur runt det markerade, linjer med tjocklek och lika objekt i ett svep.

   Allt läggs på i själva ritögonblicket och tas bort igen innan funktionen är klar. Scenen ser alltså likadan ut som förut för allt annat:
   träffar, mått, urval, IFC-, GLB- och HTML-export, renderaren och planvyn.
   – Skuggning (Visa → Djupskuggning): ur djupbilden räknas hur instängd varje punkt är. Den ligger på även medan kameran rör sig (annars flimrar det),
     men då med färre prov. Är ett punktmoln tänt används molnens egen djupskuggning (lagesplan-3dpc.js) i stället.
   – Kontur: det markerade ritas som en mask och får en jämnbred linje runt sig. Delar som är skymda får en svagare linje.
   – Linjer (Visa → Linjer): WebGL ritar bara linjer som är en bildpunkt breda. Varje linje får därför en tillfällig kopia av smala rektanglar.
     Modellernas egna kanter och mycket stora linjemängder ritas som förut.
   – Lika objekt: etableringens delar med samma form och material ritas i ett anrop i stället för ett per del. */

const l3bi = { rt: null, W: 0, H: 0, fel: 0, fet: new WeakMap(), satt: new Map(), stamp: "", geo: new WeakMap(), nr: 0, mid: new WeakMap(), lad: new WeakMap(), stat: { linjer: 0, svep: 0, delar: 0 } };
const L3BI_LAGER = 29, L3BI_MINST = 4, L3BI_MAXLIN = () => (typeof lowMemDevice !== "undefined" && lowMemDevice ? 2e4 : 3e5);
const l3biLinje = () => { const v = l3Prefs().linje; return v === "tunn" || v === "tjock" ? v : "normal"; };

/* ---------- linjer ---------- */
const L3BI_VS = `attribute vec3 iA, iB; attribute float iDa, iDb;
#ifdef FARG
attribute vec3 iCa, iCb; varying vec3 vC;
#endif
uniform vec2 skarm; uniform float bredd; varying float vD; varying vec2 vRd;
#include <clipping_planes_pars_vertex>
void main(){
  bool orto = projectionMatrix[3][3] == 1.0; vec4 a = modelViewMatrix * vec4(iA, 1.0), b = modelViewMatrix * vec4(iB, 1.0); float t = position.y, ta = 0.0, tb = 1.0;
  if (!orto) { float n = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0) * -1.0001; if (a.z > n && b.z > n) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (a.z > n) ta = (n - a.z) / (b.z - a.z); if (b.z > n) tb = (n - a.z) / (b.z - a.z); vec4 a0 = a; a = mix(a0, b, ta); b = mix(a0, b, tb); }
  t = mix(ta, tb, position.y); vD = mix(iDa, iDb, t); vRd = mix(iA, iB, t).xy;
#ifdef FARG
  vC = mix(iCa, iCb, t);
#endif
  if (orto) { float d = 0.003 / projectionMatrix[1][1]; a.z += d; b.z += d; } else { a.xyz *= 0.9985; b.xyz *= 0.9985; }
  vec4 p = projectionMatrix * a, q = projectionMatrix * b; vec2 r = (q.xy / q.w - p.xy / p.w) * skarm; float l = length(r); r = l > 1e-5 ? r / l : vec2(1.0, 0.0);
  vec4 mvPosition = position.y < 0.5 ? a : b; vec4 c = position.y < 0.5 ? p : q; vec2 o = vec2(-r.y, r.x) * position.x + r * (position.y < 0.5 ? -0.5 : 0.5);
  c.xy += o * bredd / skarm * 2.0 * c.w; gl_Position = c;
  #include <clipping_planes_vertex>
}`;
const L3BI_FS = `uniform vec3 farg; uniform float op, dash, gap; varying float vD; varying vec2 vRd;
#ifdef FARG
varying vec3 vC;
#endif
#ifdef BESKUREN
uniform float rdN; uniform vec2 rdP[64]; uniform vec4 rdR;
bool rdIn(vec2 p){ bool c=false; for(int i=0;i<64;i++){ if(float(i)>=rdN) break; int j = i==0 ? int(rdN)-1 : i-1; vec2 a=rdP[i], b=rdP[j]; if(((a.y>p.y)!=(b.y>p.y)) && (p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)) c=!c; } return c; }
#endif
#include <clipping_planes_pars_fragment>
void main(){
  #include <clipping_planes_fragment>
#ifdef BESKUREN
  if(vRd.x<rdR.x||vRd.x>rdR.z||vRd.y<rdR.y||vRd.y>rdR.w) discard; if(rdN>=3.0 && !rdIn(vRd)) discard;
#endif
  if (gap > 0.0 && mod(vD, dash + gap) > dash) discard;
  vec3 c = farg;
#ifdef FARG
  c *= vC;
#endif
  gl_FragColor = vec4(c, op); }`;
const l3biNorm = (a, v) => (!a.normalized ? v : a.array instanceof Uint8Array ? v / 255 : a.array instanceof Uint16Array ? v / 65535 : v);
/* Linjens punkter som sträckor: start- och slutpunkt efter varandra. Vanliga sträckor delar minnet med originalet. */
function l3biStrackor(o) {
  const g = o.geometry, P = g.attributes.position, C = o.material.vertexColors ? g.attributes.color : null, D = g.attributes.lineDistance, I = g.index, hel = I ? I.count : P.count;
  if (g.drawRange.start) return null;
  const n = Math.min(hel, g.drawRange.count), seg = o.isLineSegments, m = seg ? n >> 1 : o.isLineLoop ? (n > 1 ? n : 0) : Math.max(0, n - 1);
  const direkt = seg && !I && !P.isInterleavedBufferAttribute && P.array instanceof Float32Array && P.itemSize === 3, ut = new THREE.InstancedBufferGeometry();
  ut.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); ut.setIndex([0, 1, 2, 2, 1, 3]);
  const ix = k => (I ? I.getX(k) : k), par = (A, w, las) => { const x = new Float32Array(m * 2 * w); for (let s = 0; s < m; s++) for (let e = 0; e < 2; e++) { const k = ix(seg ? s * 2 + e : (s + e) % n); for (let q = 0; q < w; q++) x[(s * 2 + e) * w + q] = las(A, k, q); } return x; };
  const lagg = (A, w, na, nb, arr, norm) => { const b = new THREE.InstancedInterleavedBuffer(arr, 2 * w, 1); ut.setAttribute(na, new THREE.InterleavedBufferAttribute(b, w, 0, norm)); ut.setAttribute(nb, new THREE.InterleavedBufferAttribute(b, w, w, norm)); };
  const G3 = (A, k, q) => (q === 0 ? A.getX(k) : q === 1 ? A.getY(k) : A.getZ(k));
  lagg(P, 3, "iA", "iB", direkt ? P.array : par(P, 3, G3), false);
  if (C) lagg(C, 3, "iCa", "iCb", par(C, 3, (A, k, q) => l3biNorm(A, G3(A, k, q))), false);
  if (D && o.material.isLineDashedMaterial) lagg(D, 1, "iDa", "iDb", par(D, 1, (A, k) => A.getX(k)), false);
  ut.instanceCount = m; return ut;
}
const l3biLinNyckel = o => { const g = o.geometry, a = g.attributes, s = x => (x ? x.count + "." + (x.version || (x.data && x.data.version) || 0) : ""); return g.uuid + s(a.position) + "/" + s(a.color) + "/" + s(a.lineDistance) + "/" + s(g.index) + g.drawRange.count + "/" + (o.material.vertexColors ? 1 : 0); };
function l3biFet(o, bredd, skarm) {
  const m = o.material, U = m.userData && m.userData.rdU; let f = l3bi.fet.get(o); const k = l3biLinNyckel(o), P = o.geometry.attributes.position;
  if (!f) { const mat = new THREE.ShaderMaterial({ vertexShader: L3BI_VS, fragmentShader: L3BI_FS, clipping: true, side: THREE.DoubleSide, uniforms: { skarm: { value: new THREE.Vector2() }, bredd: { value: 1 }, farg: { value: new THREE.Color() }, op: { value: 1 }, dash: { value: 1 }, gap: { value: 0 }, ...(U || {}) } }); if (U) mat.defines.BESKUREN = 1;
    f = { o: new THREE.Mesh(new THREE.BufferGeometry(), mat), k: "", arr: null }; f.o.frustumCulled = false; f.o.raycast = () => {}; f.o.matrixAutoUpdate = false; f.o.userData.noHit = f.o.userData.noIfc = true; l3bi.fet.set(o, f);
    const slapp = () => { f.o.geometry.dispose(); mat.dispose(); l3bi.fet.delete(o); }; o.geometry.addEventListener("dispose", function d() { this.removeEventListener("dispose", d); slapp(); }); }
  if (f.k !== k || f.arr !== P.array) { const g = l3biStrackor(o); if (!g) return null; f.o.geometry.dispose(); f.o.geometry = g; f.k = k; f.arr = P.array; }
  const M = f.o.material, V = M.uniforms, fv = !!m.vertexColors; if (!!M.defines.FARG !== fv) { if (fv) M.defines.FARG = 1; else delete M.defines.FARG; M.needsUpdate = true; }
  V.skarm.value.copy(skarm); V.bredd.value = bredd; V.farg.value.copy(m.color); V.op.value = m.opacity; V.dash.value = m.dashSize || 1; V.gap.value = m.isLineDashedMaterial ? m.gapSize : 0;
  M.transparent = m.transparent; M.depthTest = m.depthTest; M.depthWrite = m.depthWrite; f.o.renderOrder = o.renderOrder; f.o.matrixWorld.copy(o.matrixWorld);
  return f.o;
}

/* ---------- lika objekt i ett svep ---------- */
const l3biId = x => { let v = l3bi.mid.get(x); if (!v) l3bi.mid.set(x, v = ++l3bi.nr); return v; };
/* Formens fingeravtryck: lika mått och trianglar ger samma nyckel, även om varje objekt har en egen kopia. */
function l3biForm(g) {
  const P = g.attributes.position, v = P.version + (g.index ? g.index.version : 0), gm = l3bi.geo.get(g); if (gm && gm.v === v) return gm.k;
  let h = 2166136261, h2 = 5381; const tugga = a => { const L = a.length; for (let i = 0; i < L; i++) { const q = Math.round(a[i] * 1e4) | 0; h = Math.imul(h ^ q, 16777619); h2 = (Math.imul(h2, 33) + q) | 0; } };
  Object.keys(g.attributes).sort().forEach(n => { tugga(g.attributes[n].array); h = Math.imul(h ^ n.length, 16777619); }); if (g.index) tugga(g.index.array);
  const k = P.count + "." + (g.index ? g.index.count : 0) + "." + h + "." + h2; l3bi.geo.set(g, { v, k }); return k;
}
const L3BI_OBC = () => THREE.Material.prototype.onBeforeCompile;
function l3biPassar(o) {
  const m = o.material, g = o.geometry;
  return !(Array.isArray(m) || !m || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial) || m.transparent || !m.visible || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || o.userData.selHalo || m.map || m.clippingPlanes || (m.emissive && m.emissive.getHex()) || m.onBeforeCompile !== L3BI_OBC() || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || !g || !g.attributes.position || !g.attributes.normal || g.groups.length || g.morphAttributes.position || g.attributes.position.isInterleavedBufferAttribute || g.attributes.position.count > 60000 || g.drawRange.count !== Infinity || o.matrixWorld.determinant() < 0);
}
const l3biMat = (m, o) => [m.type, m.color.getHex(), m.side, m.vertexColors ? 1 : 0, m.flatShading ? 1 : 0, m.wireframe ? 1 : 0, m.roughness, m.metalness, m.depthWrite, m.depthTest, m.envMap ? l3biId(m.envMap) : 0, m.envMapIntensity, m.polygonOffset ? 1 : 0, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder].join();
/* Delarna delas upp i rutor om 60 m, så att det som ligger utanför bilden kan hoppas över som förut. */
function l3biSvep(D) {
  const S = new Map(), c = new THREE.Vector3(); D.forEach(q => { const o = q.o, e = o.matrixWorld.elements, k = l3biForm(o.geometry) + "|" + l3biMat(q.m, o) + "|" + Math.floor(e[12] / 60) + "," + Math.floor(e[13] / 60), a = S.get(k); q.im = null; if (a) a.push(q); else S.set(k, [q]); });
  l3bi.satt.forEach((s, k) => { const a = S.get(k); if (!a || a.length < L3BI_MINST || !a.some(q => q.g === s.im.geometry)) { s.im.dispose(); l3bi.satt.delete(k); } });
  const ut = [];
  S.forEach((a, k) => {
    if (a.length < L3BI_MINST) return; let s = l3bi.satt.get(k);
    if (!s || s.max < a.length) { if (s) s.im.dispose(); const max = Math.ceil(a.length * 1.3); s = { im: new THREE.InstancedMesh(a[0].g, a[0].m, max), max, sf: new THREE.Sphere() }; s.im.frustumCulled = false; s.im.raycast = () => {}; s.im.matrixAutoUpdate = false; s.im.userData.noHit = s.im.userData.noIfc = true; l3bi.satt.set(k, s); }
    const im = s.im, o = a[0].o; im.count = a.length; im.material = (a.find(q => q.g === im.geometry) || a[0]).m; im.castShadow = o.castShadow; im.receiveShadow = o.receiveShadow; im.renderOrder = o.renderOrder;
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere(); const b = new THREE.Box3(), r = im.geometry.boundingSphere.radius; let sk = 1;
    a.forEach((q, n) => { q.im = im; q.n = n; q.s = s; im.instanceMatrix.array.set(q.o.matrixWorld.elements, n * 16); sk = Math.max(sk, q.o.matrixWorld.getMaxScaleOnAxis()); b.expandByPoint(c.copy(im.geometry.boundingSphere.center).applyMatrix4(q.o.matrixWorld)); });
    b.getBoundingSphere(s.sf); s.sf.radius += r * sk; im.instanceMatrix.needsUpdate = true; ut.push(s);
  });
  return ut;
}
/* Etableringens delar. Listan sparas mellan bilderna och byggs om bara när något har lagts till, bytt färg, markerats eller släckts. Det som bara flyttat sig rättas på plats. */
const l3biSpar = { P: null, barn: [], nod: [], del: [], ovr: [], satser: [] };
function l3biGiltig(P) {
  const C = l3biSpar; if (C.P !== P || C.barn.length !== P.children.length) return false; for (let i = 0; i < C.barn.length; i++) if (P.children[i] !== C.barn[i]) return false;
  for (const q of C.nod) if (q.o.visible !== q.v || q.o.children.length !== q.n || q.o.parent !== q.p) return false;
  for (const q of C.ovr) if (q.o.visible !== q.v || q.o.children.length !== q.n || q.o.parent !== q.p || (q.v && q.o.isMesh && l3biPassar(q.o))) return false;
  for (const q of C.del) {
    const o = q.o, m = q.m, e = o.matrixWorld.elements; if (o.material !== m || o.geometry !== q.g || !o.visible || o.children.length || o.parent !== q.p || m.version !== q.ver || m.transparent || !m.visible || m.color.r !== q.r || m.color.g !== q.gr || m.color.b !== q.b || (m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b)) || o.castShadow !== q.cs) return false;
    if (e[12] !== q.x || e[13] !== q.y || e[14] !== q.z || e[0] !== q.a || e[1] !== q.a1 || e[5] !== q.a5 || e[6] !== q.a6 || e[10] !== q.a10) { l3biLage(q, e); if (q.im) { q.im.instanceMatrix.array.set(e, q.n * 16); q.im.instanceMatrix.needsUpdate = true; q.s.sf.radius = Math.max(q.s.sf.radius, q.s.sf.center.distanceTo(l3biInv.v.set(e[12], e[13], e[14])) + (q.g.boundingSphere ? q.g.boundingSphere.radius + q.g.boundingSphere.center.length() : 50)); } }
  }
  return true;
}
function l3biLage(q, e) { q.x = e[12]; q.y = e[13]; q.z = e[14]; q.a = e[0]; q.a1 = e[1]; q.a5 = e[5]; q.a6 = e[6]; q.a10 = e[10]; }
function l3biPlatser(P) {
  const C = l3biSpar; if (l3biGiltig(P)) return C; C.P = P; C.barn = P.children.slice(); C.nod = []; C.del = []; C.ovr = [];
  const ga = o => { const n = o.children.length;
    if (o.visible && o.isMesh && l3biPassar(o)) { const m = o.material, q = { o, m, g: o.geometry, p: o.parent, ver: m.version, r: m.color.r, gr: m.color.g, b: m.color.b, cs: o.castShadow, im: null }; l3biLage(q, o.matrixWorld.elements); C.del.push(q); return; }
    (o.isMesh || o.isLine || o.isSprite || o.isPoints ? C.ovr : C.nod).push({ o, v: o.visible, n, p: o.parent }); if (o.visible) for (let i = 0; i < n; i++) ga(o.children[i]); };
  P.children.forEach(ga); C.satser = l3biSvep(C.del.length >= L3BI_MINST ? C.del : []); return C;
}

/* Avståndet från kameran till objektets låda. Närgränsen flyttas fram dit medan bilden ritas: annars räcker djupbildens precision inte (5 cm till 20 km). */
const l3biInv = { m: null, v: null, f: null };
function l3biAvst(o, kam) {
  if (o.isSprite) return kam.distanceTo(l3biInv.v.setFromMatrixPosition(o.matrixWorld)) * 0.7; if (!(o.isMesh || o.isPoints || o.isLine)) return Infinity;
  const g = o.geometry, P = g && g.attributes.position; if (!P) return Infinity; if (o.isInstancedMesh || o.isSkinnedMesh || (o.isMesh && o.material && o.material.isShaderMaterial)) return 0;
  const v = P.version + "." + P.count; let L = l3bi.lad.get(g); if (!L || L.v !== v || L.a !== P.array) { const b = new THREE.Box3().setFromBufferAttribute(P); l3bi.lad.set(g, L = { v, a: P.array, b }); } if (L.b.isEmpty()) return Infinity;
  return L.b.distanceToPoint(l3biInv.v.copy(kam).applyMatrix4(l3biInv.m.copy(o.matrixWorld).invert())) * o.matrixWorld.getMaxScaleOnAxis();
}
/* ---------- före och efter varje bild ---------- */
/* Går igenom det som syns: vilka linjer, markeringar och etableringsdelar finns? Lägger på det tillfälliga och lämnar en funktion som tar bort det. */
function l3biPa(skarm, pr, matar) {
  const sc = l3.scene, L = l3biLinje(), lin = [], halo = [], mask = [], P = l3.groups.places, tak = L3BI_MAXLIN(), av = [], kam = matar ? new THREE.Vector3().setFromMatrixPosition(l3.camera.matrixWorld) : null; let nara = Infinity; if (!l3biInv.m) { l3biInv.m = new THREE.Matrix4(); l3biInv.v = new THREE.Vector3(); l3biInv.f = new THREE.Frustum(); }
  sc.updateMatrixWorld(); if (!l3.camera.parent) l3.camera.updateMatrixWorld();
  const ett = o => {
    if (o.userData.selHalo && o.isMesh) { { if (o.material.colorWrite === false) mask.push(o); halo.push(o); } }
    else if (o.isLine) { const m = o.material, g = o.geometry; if (L !== "tunn" && m && !Array.isArray(m) && m.visible && (m.isLineBasicMaterial || m.isLineDashedMaterial) && g && g.type !== "EdgesGeometry" && !o.userData.bsel && !o.userData.noFet && !m.clippingPlanes && (m.onBeforeCompile === L3BI_OBC() || (m.userData && m.userData.rdU)) && g.attributes.position && g.attributes.position.count > 1 && (g.index ? g.index.count : g.attributes.position.count) <= tak * 2) lin.push(o); }
    if (kam && nara > 0) nara = Math.min(nara, l3biAvst(o, kam));
  };
  const ga = o => { if (!o.visible || o.isTransformControls || o === P) return; ett(o); const C = o.children; for (let i = 0; i < C.length; i++) ga(C[i]); };
  sc.children.forEach(ga); let E = null;
  if (P.visible && P.parent) { E = l3biPlatser(P); E.ovr.forEach(q => { if (q.v) ett(q.o); }); if (kam) E.del.forEach(q => { if (!q.im && nara > 0) nara = Math.min(nara, l3biAvst(q.o, kam)); }); }
  const till = [], b = L === "tjock" ? [3, 2.4, 1.8] : [2, 1.5, 1.1];
  lin.forEach(o => { const f = l3biFet(o, Math.max(1, (o.material.userData && o.material.userData.rdU ? b[2] : o.material.depthTest ? b[1] : b[0]) * pr), skarm); if (!f) return; till.push(f); av.push(o.material); });
  const slackta = [], fr = l3biInv.f.setFromProjectionMatrix(l3biInv.m.multiplyMatrices(l3.camera.projectionMatrix, l3.camera.matrixWorldInverse)); let nd = 0;
  if (E && E.satser.length) { E.satser.forEach(s => { nd += s.im.count; if (l3.renderer.shadowMap.enabled || fr.intersectsSphere(s.sf)) { till.push(s.im); if (kam) nara = Math.min(nara, Math.max(0, s.sf.distanceToPoint(kam))); } }); E.del.forEach(q => { if (q.im) { q.o.visible = false; slackta.push(q.o); } }); }
  halo.forEach(o => { o.visible = false; });
  const synl = av.filter(m => m.visible); synl.forEach(m => { m.visible = false; });
  till.forEach(o => { o.parent = sc; sc.children.push(o); }); const mu = sc.matrixWorldAutoUpdate; sc.matrixWorldAutoUpdate = false;   // redan uträknat ovan
  l3bi.stat = { linjer: lin.length, svep: E ? E.satser.length : 0, delar: nd };
  return { mask, nara, av: () => { sc.matrixWorldAutoUpdate = mu; if (till.length) { const T = new Set(till); sc.children = sc.children.filter(o => !T.has(o)); till.forEach(o => { o.parent = null; }); } synl.forEach(m => { m.visible = true; }); slackta.forEach(o => { o.visible = true; }); halo.forEach(o => { o.visible = true; }); } };
}

/* ---------- efterpassen ---------- */
const L3BI_Q = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const L3BI_DJUP = `uniform sampler2D tD; uniform float near, far, orto;
float djup(vec2 u){ float d = texture2D(tD, u).x; if (d >= 0.9999999) return -1.0; return orto > 0.5 ? near + d * (far - near) : near * far / (far - d * (far - near)); }`;
function l3biSkapa(r, W, H) {
  const T = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }), lag = typeof lowMemDevice !== "undefined" && lowMemDevice;
  const bild = T(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, samples: r.capabilities.isWebGL2 && r.getContext().getContextAttributes().antialias ? 4 : 0 }); bild.depthTexture = new THREE.DepthTexture(W, H); bild.depthTexture.type = THREE.UnsignedIntType;
  const w2 = Math.ceil(W / 2), h2 = Math.ceil(H / 2), sk = T(w2, h2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), ma = T(W, H, { samples: r.capabilities.isWebGL2 && !lag ? 4 : 0 }), U = { tD: { value: bild.depthTexture }, near: { value: 1 }, far: { value: 2 }, orto: { value: 0 } };
  const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: L3BI_Q, fragmentShader: L3BI_DJUP + fs, uniforms: { ...U, ...u }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  // hur instängd är punkten? Prov i en spiral runt den, i en radie som följer avståndet så att det ser lika ut nära och långt bort
  const mS = mat(`uniform vec2 px, tn; uniform float antal; varying vec2 vUv;
    vec3 pos(vec2 u, float z){ vec2 n = (u * 2.0 - 1.0) * tn; return orto > 0.5 ? vec3(n, -z) : vec3(n * z, -z); }
    vec2 mitt(vec2 u){ return (floor(u / px) + 0.5) * px; }   // mitten av bildpunkten: mellan två pixlar blev djup och läge olika och gav ränder
    void main(){ vec2 m = mitt(vUv + px * 0.25); float z = djup(m); if (z < 0.0) { gl_FragColor = vec4(1.0); return; } vec3 P = pos(m, z);
      vec2 dx = vec2(px.x * 2.0, 0.0), dy = vec2(0.0, px.y * 2.0); float l = djup(m - dx), h = djup(m + dx), n = djup(m - dy), u = djup(m + dy);
      vec3 X = l < 0.0 || (h > 0.0 && abs(h - z) < abs(l - z)) ? pos(m + dx, h) - P : P - pos(m - dx, l), Y = n < 0.0 || (u > 0.0 && abs(u - z) < abs(n - z)) ? pos(m + dy, u) - P : P - pos(m - dy, n);
      vec3 N = normalize(cross(X, Y)); if (N.z < 0.0 && orto > 0.5) N = -N; if (orto < 0.5 && dot(N, P) > 0.0) N = -N;
      float mt = orto > 0.5 ? tn.y : z * tn.y, R = 0.085 * mt, fx = mod(floor(gl_FragCoord.x), 4.0), fy = mod(floor(gl_FragCoord.y), 4.0), fas = 6.2832 * (mod(fx + fy, 4.0) * 4.0 + fx + 0.5) / 16.0, s = 0.0; vec2 ru = R / mt * 0.5 * vec2(tn.y / tn.x, 1.0);
      for (int i = 0; i < 16; i++) { if (float(i) >= antal) break; float q = (float(i) + 0.5) / antal, v = q * 25.13 + fas; vec2 uv = mitt(m + vec2(cos(v), sin(v)) * q * ru); if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue; float zz = djup(uv); if (zz < 0.0) continue;
        vec3 V = pos(uv, zz) - P; float vv = dot(V, V), f = max(0.0, 1.0 - vv / (R * R)); s += f * f * max(0.0, dot(V, N) / (sqrt(vv) + 1e-6) - 0.09); }
      gl_FragColor = vec4(clamp(1.0 - 2.6 * s / antal, 0.0, 1.0)); }`, { px: { value: new THREE.Vector2() }, tn: { value: new THREE.Vector2() }, antal: { value: 16 } });
  const mB = mat(`uniform sampler2D tC, tS, tM; uniform vec2 px, sp; uniform float styrka, kont, br; uniform vec3 kf; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tC, vUv); float z = djup((floor(vUv / px) + 0.5) * px);
      if (styrka > 0.0 && z > 0.0) { float s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 u = vUv + (vec2(float(x), float(y)) + 0.5) * sp; u = (floor(u / sp) + 0.5) * sp; float q = djup((floor((u + px * 0.25) / px) + 0.5) * px); if (q < 0.0) continue; float g = max(0.0, 1.0 - abs(q - z) / (0.02 * (orto > 0.5 ? 40.0 : z))) + 1e-4; s += texture2D(tS, u).x * g; w += g; }
        if (w > 0.0) c.rgb *= mix(1.0, s / w, styrka); }
      if (kont > 0.0) { vec2 m = texture2D(tM, vUv).xy, k = vec2(0.0); for (int i = 0; i < 16; i++) { float v = float(i) * 0.3926991; vec2 o = vec2(cos(v), sin(v)) * px * br; k = max(k, max(texture2D(tM, vUv + o).xy, texture2D(tM, vUv + o * 0.5).xy)); }
        float a = max(k.y, k.x * 0.5) * (1.0 - m.x); c.rgb = mix(c.rgb, kf, a); c.a = max(c.a, a); c.rgb = mix(c.rgb, kf, max(0.0, m.x - m.y) * 0.16); }
      gl_FragColor = c; }`, { tC: { value: bild.texture }, tS: { value: sk.texture }, tM: { value: ma.texture }, px: { value: new THREE.Vector2() }, sp: { value: new THREE.Vector2() }, styrka: { value: 0 }, kont: { value: 0 }, br: { value: 2 }, kf: { value: new THREE.Color(L3_SEL_YEL) } });
  // masken: röd = markerat, grön = markerat och synligt
  const mM = new THREE.ShaderMaterial({ clipping: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...U, px: { value: new THREE.Vector2() } },
    vertexShader: "#include <clipping_planes_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}",
    fragmentShader: L3BI_DJUP + "\nuniform vec2 px;\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\nfloat z = djup(gl_FragCoord.xy * px), d = orto > 0.5 ? near + gl_FragCoord.z * (far - near) : near * far / (far - gl_FragCoord.z * (far - near)); gl_FragColor = vec4(1.0, z < 0.0 || d <= z * 1.002 + 0.02 ? 1.0 : 0.0, 0.0, 1.0); }" });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mB), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  return { bild, sk, ma, U, mS, mB, mM, quad, qs, qc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), W, H };
}
function l3biStorlek(F, W, H) { if (F.W === W && F.H === H) return; F.bild.setSize(W, H); F.sk.setSize(Math.ceil(W / 2), Math.ceil(H / 2)); F.ma.setSize(W, H); F.W = W; F.H = H; }
const l3biMoln = () => typeof l3pc !== "undefined" && l3pc.clouds.some(c => c.visible);
const l3biGammal = l3pcRenderScene;
function l3biRita() {
  const r = l3.renderer, cam = l3.camera, sc = l3.scene, ar = typeof l3ar !== "undefined" && l3ar.on;
  if (l3bi.fel > 2 || !r.capabilities.isWebGL2) return l3biGammal();
  const S = r.getDrawingBufferSize(new THREE.Vector2()), pr = r.getPixelRatio(), moln = l3biMoln(), st = ar || moln ? 0 : Math.min(1, (Number(l3Prefs().sceneEdl) || 0) / 100), n0 = cam.near; if (!cam.parent) cam.updateMatrixWorld(); const pa = l3biPa(S, pr, st > 0 && !cam.isOrthographicCamera), over = []; let klart = false;
  try {
    const kont = pa.mask.length > 0;
    if (moln && l3pcEdlOn() && !kont) l3biGammal();
    else if (!st && !kont) r.render(sc, cam);
    else {
      let F = l3bi.rt; if (!F) F = l3bi.rt = l3biSkapa(r, S.x, S.y); l3biStorlek(F, S.x, S.y);
      if (pa.nara > n0 * 2 && pa.nara < Infinity) { cam.near = Math.min(pa.nara * 0.5, cam.far / 100); cam.updateProjectionMatrix(); }
      const U = F.U, orto = !!cam.isOrthographicCamera, q = m => { F.quad.material = m; r.render(F.qs, F.qc); }; U.near.value = cam.near; U.far.value = cam.far; U.orto.value = orto ? 1 : 0;
      // skyltar och handtag ligger alltid överst och ska inte skuggas
      [l3.groups.csigns, l3.gizmo, l3.gizmoR, l3.gizmoT].forEach(g => { if (g && g.visible && g.children.length && g.parent === sc && (!g.isTransformControls || g.object)) { over.push(g); g.visible = false; } });
      r.setRenderTarget(F.bild); r.clear(); r.render(sc, cam);
      if (st) { const u = F.mS.uniforms, e = cam.projectionMatrixInverse.elements; u.px.value.set(1 / S.x, 1 / S.y); u.tn.value.set(e[0], e[5]); u.antal.value = l3CamLast.moving ? 8 : 16; r.setRenderTarget(F.sk); q(F.mS); }
      if (kont) {
        const bg = sc.background, fog = sc.fog, lag = cam.layers.mask, sk = r.shadowMap.autoUpdate, M = pa.mask.map(o => [o, o.material, o.layers.mask]), fc = r.getClearColor(new THREE.Color()), fa = r.getClearAlpha();
        F.mM.uniforms.px.value.set(1 / S.x, 1 / S.y); sc.background = null; sc.fog = null; r.shadowMap.autoUpdate = false; cam.layers.set(L3BI_LAGER); M.forEach(([o]) => { o.visible = true; o.material = F.mM; o.layers.set(L3BI_LAGER); });
        try { r.setClearColor(0, 0); r.setRenderTarget(F.ma); r.clear(); r.render(sc, cam); } finally { sc.background = bg; sc.fog = fog; r.shadowMap.autoUpdate = sk; cam.layers.mask = lag; r.setClearColor(fc, fa); M.forEach(([o, m, l]) => { o.material = m; o.layers.mask = l; o.visible = false; }); }
      }
      const u = F.mB.uniforms; u.px.value.set(1 / S.x, 1 / S.y); u.sp.value.set(1 / F.sk.width, 1 / F.sk.height); u.styrka.value = st * 1.6; u.kont.value = kont ? 1 : 0; u.br.value = Math.max(1.2, 2.2 * pr);
      r.setRenderTarget(null); r.clear(); q(F.mB);
      if (cam.near !== n0) { cam.near = n0; cam.updateProjectionMatrix(); }
      over.forEach(g => { g.visible = true; }); if (over.length) l3biOver(over);
    }
    klart = true;
  } catch (e) { l3bi.fel++; console.warn("Bildeffekterna kunde inte ritas", e); }
  finally { if (cam.near !== n0) { cam.near = n0; cam.updateProjectionMatrix(); } r.setRenderTarget(null); over.forEach(g => { g.visible = true; }); pa.av(); }
  if (!klart) { l3bi.rt = null; r.render(sc, cam); }
}
function l3biOver(L) {
  const r = l3.renderer, sc = l3.scene, bg = sc.background, fog = sc.fog, ac = r.autoClear, vis = [];
  sc.children.forEach(o => { if (!L.includes(o) && o.visible && !o.isLight) { vis.push(o); o.visible = false; } }); sc.background = null; sc.fog = null; r.autoClear = false;
  try { r.clearDepth(); r.render(sc, l3.camera); } finally { vis.forEach(o => { o.visible = true; }); sc.background = bg; sc.fog = fog; r.autoClear = ac; }
}
l3pcRenderScene = l3biRita;

/* ---------- inställningar ---------- */
function l3biValj(v) { l3SetPref("linje", v); document.querySelectorAll("[data-bil]").forEach(b => { const on = b.dataset.bil === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }); l3Render(); }
const l3biHtml = () => `<div class="v3-pop-l">Linjer</div><div class="v3-segs" title="Hur tjocka mått, ritade linjer, DXF och ritningar visas i 3D">${[["tunn", "Tunna"], ["normal", "Normala"], ["tjock", "Tjocka"]].map(([k, t]) => `<button type="button" data-bil="${k}" class="${l3biLinje() === k ? "on" : ""}" aria-pressed="${l3biLinje() === k}">${t}</button>`).join("")}</div>`;
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-bil]"); if (b) l3biValj(b.dataset.bil); }, true);   // före menyn, som stoppar klicken inuti sig
