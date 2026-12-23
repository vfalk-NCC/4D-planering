/* AR på plats (prefix l3ar): modellen ritas ovanpå mobilens kamera, på rätt ställe.
   – Grovt läge: GPS + kompass ger en första gissning (några meter fel, visas som ±). Dra i bilden för att rätta.
   – Passa in: tryck ut 2–4 kända hörn i modellen, sikta på samma hörn i verkligheten. Ur siktlinjerna räknas position (x, y, z) och riktning
     ut (l3arSolve). Lutningen kommer från mobilens gyro och är redan säker, så fyra okända räcker. Felet uppskattas ur geometrin och visas.
   – Två spårare med samma gränssnitt (en siktlinje = punkt + riktning i spårarens eget system, z uppåt):
     · "xr": telefonens egen AR (WebXR, Android) – man kan gå omkring.
     · "gyro": kamera + gyro (iPhone och övriga) – man står still och vrider sig. Går man därifrån säger vyn till att sikta om.
   Hörnen sparas på enheten per plan, så nästa gång är det bara att sikta. Inget i projektet ändras. */
const L3AR_FOV = "4dplan-ar-brannvidd", L3AR_EYE = 1.6;
const l3ar = { on: false, pick: false, aim: -1, pts: [], obs: [], fix: null, mode: "gyro", q: null, buf: [], th: 0, t: null, mix: 0.75, just: false, show: { b: true, e: true, r: false, p: false } };
const l3arEl = id => document.getElementById(id);
const l3arKan = () => navigator.maxTouchPoints > 0 && typeof DeviceOrientationEvent !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const l3arKey = () => `4dplan-ar-${(plan && plan.id) || "x"}`;
const l3arM = v => v == null ? "–" : v < 0.95 ? `${Math.max(5, Math.round(v * 20) * 5)} cm` : `${(Math.round(v * 10) / 10).toString().replace(".", ",")} m`;

/* ---- Räkna: 4 okända (vridning th kring lodlinjen, förflyttning t) så att R(th)·(o + s·d) + t = P för varje siktlinje ---- */
function l3arFit(obs, th, w) { // bästa t för given vridning (viktad minsta kvadrat), och summan av vinkelfelen²
  const c = Math.cos(th), s = Math.sin(th), A = [0, 0, 0, 0, 0, 0], b = [0, 0, 0];
  const L = obs.map((k, i) => { const d = [c * k.d[0] - s * k.d[1], s * k.d[0] + c * k.d[1], k.d[2]], o = [c * k.o[0] - s * k.o[1], s * k.o[0] + c * k.o[1], k.o[2]], q = [k.P[0] - o[0], k.P[1] - o[1], k.P[2] - o[2]], W = w ? w[i] : 1;
    const M = [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2], 1 - d[1] * d[1], -d[1] * d[2], 1 - d[2] * d[2]];
    for (let j = 0; j < 6; j++) A[j] += W * M[j];
    b[0] += W * (M[0] * q[0] + M[1] * q[1] + M[2] * q[2]); b[1] += W * (M[1] * q[0] + M[3] * q[1] + M[4] * q[2]); b[2] += W * (M[2] * q[0] + M[4] * q[1] + M[5] * q[2]); return { d, q }; });
  const [a, e, f, g, h, k] = A, C = [g * k - h * h, f * h - e * k, e * h - f * g, a * k - f * f, e * f - a * h, a * g - e * e], D = a * C[0] + e * C[1] + f * C[2];
  if (Math.abs(D) < 1e-12) return null;
  const t = [(C[0] * b[0] + C[1] * b[1] + C[2] * b[2]) / D, (C[1] * b[0] + C[3] * b[1] + C[4] * b[2]) / D, (C[2] * b[0] + C[4] * b[1] + C[5] * b[2]) / D];
  let E = 0; const fel = [], av = []; L.forEach(({ d, q }) => { const v = [q[0] - t[0], q[1] - t[1], q[2] - t[2]], l = Math.hypot(...v) || 1e-9, cs = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l, an = Math.acos(Math.max(-1, Math.min(1, cs))); fel.push(an); av.push(l); E += an * an; });
  return { th, t, E, fel, av };
}
function l3arFitW(obs, th) { let r = l3arFit(obs, th); for (let i = 0; i < 4 && r; i++) r = l3arFit(obs, th, r.av.map(l => 1 / Math.max(0.5, l) ** 2)); return r; }
/* gissning: { t:[x,y,z], acc } (GPS) – avgör bara när två lösningar passar lika bra. sig: siktfel i radianer. */
function l3arSolve(obs, gissning, sig = 0.007) {
  if (obs.length < 2) return null;
  const pris = r => { let p = r.E / (sig * sig); if (gissning) { const m = [0, 1].map(i => { const o = obs[0].o, c = Math.cos(r.th), s = Math.sin(r.th); return (i ? s * o[0] + c * o[1] : c * o[0] - s * o[1]) + r.t[i] - gissning.t[i]; }); const g = Math.hypot(...m) / Math.max(12, gissning.acc * 2); p += g * g; } return p; };
  const N = 360, V = []; for (let i = 0; i < N; i++) { const r = l3arFitW(obs, i * 2 * Math.PI / N); V.push(r ? { r, p: pris(r) } : { p: 1e18 }); }
  const kand = V.map((v, i) => i).filter(i => V[i].p <= V[(i + 1) % N].p && V[i].p <= V[(i + N - 1) % N].p).sort((a, b) => V[a].p - V[b].p).slice(0, 4).map(i => { // gyllene snittet kring varje dal
    let a = (i - 1) * 2 * Math.PI / N, b = (i + 1) * 2 * Math.PI / N; const g = 0.618034, f = x => { const r = l3arFitW(obs, x); return r ? pris(r) : 1e18; };
    let x1 = b - g * (b - a), x2 = a + g * (b - a), f1 = f(x1), f2 = f(x2); for (let n = 0; n < 34; n++) { if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = f(x1); } else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = f(x2); } }
    const r = l3arFitW(obs, (a + b) / 2); return { r, p: r ? pris(r) : 1e18 }; }).filter(k => k.r).sort((a, b) => a.p - b.p);
  if (!kand.length) return null;
  const r = kand[0].r, J = [], dev = (th, t) => obs.flatMap(k => { const c = Math.cos(th), s = Math.sin(th), d = [c * k.d[0] - s * k.d[1], s * k.d[0] + c * k.d[1], k.d[2]], o = [c * k.o[0] - s * k.o[1], s * k.o[0] + c * k.o[1], k.o[2]], v = [0, 1, 2].map(i => k.P[i] - o[i] - t[i]), az = Math.atan2(v[1], v[0]) - Math.atan2(d[1], d[0]), h = Math.hypot(v[0], v[1]); return [Math.atan2(Math.sin(az), Math.cos(az)) * Math.hypot(d[0], d[1]), Math.atan2(v[2], h) - Math.atan2(d[2], Math.hypot(d[0], d[1]))]; });
  // osäkerheten: siktfelet genom geometrin (kovarians = sig²·(JᵀJ)⁻¹)
  const f0 = dev(r.th, r.t), e = 1e-4; for (let j = 0; j < 4; j++) { const t = r.t.slice(); let th = r.th; if (j) t[j - 1] += e; else th += e; J.push(dev(th, t).map((v, i) => (v - f0[i]) / e)); }
  // vridningen räknas kring platsen man står på, inte kring spårarens nollpunkt (annars ser läget sämre ut än det är)
  const sp = sig * Math.max(1, Math.sqrt(r.E / (sig * sig) / Math.max(1, 2 * obs.length - 4))), H = J.map(a => J.map(b => a.reduce((q, v, i) => q + v * b[i], 0))), I = l3arInv(H);
  const o = obs[obs.length - 1].o, cs = Math.cos(r.th), sn = Math.sin(r.th), dx = -(sn * o[0] + cs * o[1]), dy = cs * o[0] - sn * o[1];
  const pos = I ? sp * Math.sqrt(Math.max(0, I[1][1] + I[2][2] + I[3][3] + 2 * dx * I[0][1] + 2 * dy * I[0][2] + (dx * dx + dy * dy) * I[0][0])) : Infinity;
  const rms = Math.sqrt(r.E / obs.length), av = r.av.reduce((a, b) => a + b, 0) / obs.length, tv = kand[1] && kand[1].p - kand[0].p < 4 && Math.hypot(...[0, 1, 2].map(i => kand[1].r.t[i] - r.t[i])) > 2;
  return { th: r.th, t: r.t, rms, fel: r.fel, av: r.av, pos, acc: Math.max(pos, rms * av), tvetydig: !!tv, n: obs.length };
}
function l3arInv(M) { const n = M.length, A = M.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-14) return null; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; A[i] = A[i].map(v => v / d); for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i]; A[j] = A[j].map((v, k) => v - f * A[i][k]); } } return A.map(r => r.slice(n)); }

/* ---- Spårare: mobilens gyro ---- */
const l3arE = new Map();
function l3arGyro(e) {
  if (e.alpha == null || !l3ar.on) return; const r = Math.PI / 180, V = (x, y, z, a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), a);
  const sk = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * r;
  const q = V(0, 0, 1, e.alpha * r).multiply(V(1, 0, 0, e.beta * r)).multiply(V(0, 1, 0, e.gamma * r)).multiply(V(0, 0, 1, -sk)); // enhet -> öst/norr/upp
  const now = performance.now(), sist = l3ar.buf[l3ar.buf.length - 1]; if (l3ar.q && sist && now - sist.at < 200) { const v = l3ar.q.angleTo(q); q.copy(l3ar.q.clone().slerp(q, Math.min(1, 0.35 + v * 25))); } // darret bort när man står still, följer direkt när man vrider
  l3ar.q = q; l3ar.buf.push({ at: now, q: q.clone(), o: [0, 0, 0] }); while (l3ar.buf.length > 90) l3ar.buf.shift();
  if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0 && !(e.webkitCompassAccuracy < 0)) l3arKompass(e.webkitCompassHeading * r, q);
  l3arRita();
}
function l3arGyroNord(e) { // Android: egen händelse med norr
  if (e.alpha == null || !l3ar.q) return; const r = Math.PI / 180, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * r, e.gamma * r, 0, "XYZ")); q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), e.alpha * r)); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); if (Math.abs(f.z) < 0.85) l3arKompass(Math.atan2(f.x, f.y), l3ar.q);
}
function l3arKompass(az, q) { // skillnaden mellan kompassen och gyrots egen riktning, medel över de första sekunderna
  if (l3ar.fix || l3ar.dragen || (l3ar.kn || 0) > 90) return; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); if (Math.abs(f.z) > 0.85) return;
  const th = Math.atan2(f.x, f.y) - az; l3ar.kx = (l3ar.kx || 0) + Math.cos(th); l3ar.ky = (l3ar.ky || 0) + Math.sin(th); l3ar.kn = (l3ar.kn || 0) + 1; if (!l3ar.hemma) l3ar.th = Math.atan2(l3ar.ky, l3ar.kx);
}
/* Steg: jämna toppar i accelerationen – då har man lämnat platsen man passade in från (gäller bara gyrospåraren). */
function l3arSteg(e) {
  const a = e.accelerationIncludingGravity; if (!a || !l3ar.fix || l3ar.mode !== "gyro") return; const g = Math.hypot(a.x || 0, a.y || 0, a.z || 0), s = l3ar.st || (l3ar.st = { m: g, n: 0, at: 0, upp: false }), now = performance.now(); s.m += (g - s.m) * 0.05; const v = g - s.m;
  if (v > 1.3 && !s.upp) { s.upp = true; const d = now - s.at; s.n = d > 280 && d < 1000 ? s.n + 1 : 1; s.at = now; if (s.n >= 5) l3arFlyttad(); } else if (v < 0.3) s.upp = false;
}
function l3arFlyttad() { if (!l3ar.fix || l3ar.flyttad || l3ar.mode !== "gyro") return; l3ar.flyttad = true; l3arUi(); }
function l3arGps(p) {
  if (!l3ar.on) return; const c = p.coords, m = typeof gpsToModel === "function" ? gpsToModel(c.latitude, c.longitude) : null;
  l3ar.gps = m ? { t: [m.m[0] - l3.O[0], m.m[1] - l3.O[1], l3arMark() + L3AR_EYE], acc: c.accuracy || 15 } : null; l3ar.gpsSvar = true;
  if (l3ar.fix) { const a = l3ar.fixGps, b = l3ar.gps; if (a && b && Math.hypot(a.t[0] - b.t[0], a.t[1] - b.t[1]) > Math.max(8, a.acc + b.acc)) l3arFlyttad(); return; }
  if (l3ar.gps && l3ar.mode === "gyro") { const z = l3ar.t && !l3ar.hemma ? l3ar.t[2] : l3ar.gps.t[2]; if (l3ar.hemma) { l3ar.hemma = false; if (l3ar.kn) l3ar.th = Math.atan2(l3ar.ky, l3ar.kx); } l3ar.t = [l3ar.gps.t[0], l3ar.gps.t[1], z]; }
  l3arUi(); l3arRita();
}
const l3arMark = () => (typeof l3GroundZ === "function" ? l3GroundZ() : 0);
function l3arLada() { const b = new THREE.Box3(); ["bldg", "mesh", "objs", "places"].forEach(k => { const g = l3.groups[k]; if (g && g.visible) { const x = new THREE.Box3().setFromObject(g); if (!x.isEmpty() && isFinite(x.min.x)) b.union(x); } }); return b.isEmpty() ? new THREE.Box3(new THREE.Vector3(-10, -10, 0), new THREE.Vector3(10, 10, 5)) : b; }
/* Långt från bygget (eller utan GPS): modellen ställs framför en, så att det går att prova var som helst. */
function l3arHemma() { const b = l3arLada(), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), R = Math.max(12, Math.hypot(s.x, s.y) * 0.95); l3ar.hemma = true; l3ar.t = [c.x, c.y - R, l3arMark() + L3AR_EYE]; const f = l3ar.q ? new THREE.Vector3(0, 0, -1).applyQuaternion(l3ar.q) : new THREE.Vector3(0, 1, 0); l3ar.th = Math.atan2(f.x, f.y); }

/* ---- Öppna och stänga ---- */
async function l3arOpen() {
  if (l3ar.on || !l3) return; if (!l3arKan()) { l3Status("AR behöver en mobil eller surfplatta med kamera. Öppna samma projekt där.", true); return; }
  // Frågorna om rörelse och kamera måste komma direkt i trycket (iPhone).
  let ro = "granted"; if (!l3ar.lov) try { const F = [DeviceOrientationEvent, typeof DeviceMotionEvent !== "undefined" ? DeviceMotionEvent : null].filter(x => x && x.requestPermission).map(x => x.requestPermission()); if (F.length) ro = (await Promise.all(F))[0]; } catch (e) { ro = "denied"; }
  if (ro === "granted") l3ar.lov = true; else { l3Status("AR behöver mobilens rörelsesensor. Ladda om sidan och tillåt Rörelse och riktning.", true); return; }
  const xr = navigator.xr && await navigator.xr.isSessionSupported("immersive-ar").catch(() => false);
  l3arBygg(); try { const s = JSON.parse(localStorage.getItem(l3arKey()) || "[]"); l3ar.pts = Array.isArray(s) ? s.filter(p => p && Array.isArray(p.P) && p.P.length === 3 && p.P.every(Number.isFinite)).slice(0, 4) : []; } catch (e) { l3ar.pts = []; }
  Object.assign(l3ar, { on: true, aim: -1, obs: [], fix: null, q: null, buf: [], th: 0, t: null, gps: null, gpsSvar: false, hemma: false, flyttad: false, dragen: false, kn: 0, kx: 0, ky: 0, just: false, mode: xr ? "xr" : "gyro", st: null });
  if (!(await (xr ? l3arXr() : l3arKamera()))) { l3arStang(); return; }
  if (!l3ar.on) return;
  if (navigator.geolocation) l3ar.watch = navigator.geolocation.watchPosition(l3arGps, () => { l3ar.gpsSvar = true; l3arUi(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }); else l3ar.gpsSvar = true;
  l3arHemma(); l3arUi(); l3arRita();
}
function l3arScen(on) { // bara modellen syns: bakgrund, ritning, rutnät och hjälplinjer göms och ställs tillbaka som de var
  const S = l3.scene, r = l3.renderer;
  if (on) {
    const host = l3arEl("v3Canvas"); l3ar.save = { bg: S.background, fog: S.fog, vis: S.children.map(o => [o, o.visible]), a: r.getClearAlpha(), c: r.getClearColor(new THREE.Color()).clone(), pr: r.getPixelRatio(), par: r.domElement.parentNode, nxt: r.domElement.nextSibling, host };
    l3ar.cam = l3ar.cam || new THREE.PerspectiveCamera(60, 1, 0.1, 6000); l3ar.rig = l3ar.rig || new THREE.Group(); l3ar.rig.add(l3ar.cam); S.add(l3ar.rig);
    S.background = null; S.fog = null; r.setClearColor(0, 0); l3arEl("l3arVy").insertBefore(r.domElement, l3arEl("l3arUi")); l3arSyn();
  } else if (l3ar.save) {
    const v = l3ar.save; S.background = v.bg; S.fog = v.fog; v.vis.forEach(([o, s]) => { o.visible = s; }); S.remove(l3ar.rig); r.setClearColor(v.c, v.a); r.setPixelRatio(v.pr); r.domElement.style.opacity = ""; v.host.insertBefore(r.domElement, v.nxt && v.nxt.parentNode === v.host ? v.nxt : v.host.firstChild); l3ar.save = null; l3Resize(); l3Render();
  }
}
const L3AR_GRP = { b: ["bldg", "objs", "mesh"], e: null, r: ["plan", "cad", "pts", "map", "ground"], p: ["pc"], x: ["sel", "meas", "measKeep", "tmp", "prev", "photos", "csigns", "clash", "anim", "an", "volBoxes", "day"] }; // e = allt annat
function l3arSyn() { // Visa: byggnad, etablering, ritning, punktmoln – bara det som redan är tänt i lagren
  const G = l3.groups, k = new Map(); Object.values(G).forEach(g => k.set(g, "e")); Object.entries(L3AR_GRP).forEach(([n, l]) => l && l.forEach(g => { if (G[g]) k.set(G[g], n); }));
  l3ar.save.vis.forEach(([o, s]) => { o.visible = s && (o.isLight || (k.has(o) && l3ar.show[k.get(o)])); });
}
async function l3arKamera() {
  const v = l3arEl("l3arVideo");
  try { l3ar.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch (e) { l3Status(e && e.name === "NotAllowedError" ? "Kameran nekades. Tillåt kamera för sidan i webbläsarens inställningar." : "Kameran gick inte att starta. Den kan vara upptagen av en annan app.", true); return false; }
  v.srcObject = l3ar.stream; v.setAttribute("playsinline", ""); v.muted = true; try { await v.play(); } catch (e) { /* startar vid första bilden */ }
  document.body.classList.add("l3ar"); l3arScen(true); l3arMatt();
  window.addEventListener("deviceorientation", l3arGyro); window.addEventListener("deviceorientationabsolute", l3arGyroNord); window.addEventListener("devicemotion", l3arSteg); window.addEventListener("resize", l3arMatt); v.addEventListener("resize", l3arMatt);
  l3ar.vakt = setTimeout(() => { if (l3ar.on && !l3ar.q) l3arInfo("Ingen signal från rörelsesensorn. Tillåt Rörelse och riktning i webbläsaren och öppna AR igen."); }, 3000);
  return true;
}
/* Telefonens egen AR: följer med när man går. */
async function l3arXr() {
  try {
    document.body.classList.add("l3ar", "l3ar-xr"); const s = await navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["local"], optionalFeatures: ["dom-overlay"], domOverlay: { root: l3arEl("l3arVy") } });
    l3arScen(true); const r = l3.renderer; l3ar.xr = s; r.xr.enabled = true; r.xr.setReferenceSpaceType("local"); await r.xr.setSession(s); s.addEventListener("end", () => { l3ar.xr = null; if (l3ar.on) l3arStang(); });
    s.addEventListener("select", () => {}); r.setAnimationLoop((t, fr) => { if (!l3ar.on || !fr) return; const ref = r.xr.getReferenceSpace(), p = fr.getViewerPose(ref);
      if (p) { const a = p.transform.position, o = p.transform.orientation, upp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), q = upp.clone().multiply(new THREE.Quaternion(o.x, o.y, o.z, o.w)); l3ar.q = q; l3ar.o = [a.x, -a.z, a.y]; l3ar.buf.push({ at: performance.now(), q, o: l3ar.o }); while (l3ar.buf.length > 90) l3ar.buf.shift(); }
      if (l3ar.hemma && p && !l3ar.xrStart) { l3ar.xrStart = true; l3arHemma(); }
      l3arRigg(); l3arSloja(); r.render(l3.scene, l3ar.cam); }); l3ar.xrStart = false; return true;
  } catch (e) { document.body.classList.remove("l3ar-xr"); if (l3ar.save) l3arScen(false); l3.renderer.xr.enabled = false; l3ar.mode = "gyro"; return l3arKamera(); }
}
function l3arSloja() { // blandningen i telefonens AR: bildens täckning skalas ned med en hinna överst
  if (!l3ar.hinna) { const m = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "uniform float k;void main(){gl_FragColor=vec4(0.,0.,0.,k);}", depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor }); l3ar.hinna = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); l3ar.hinna.frustumCulled = false; l3ar.hinna.renderOrder = 1e9; }
  if (l3ar.hinna.parent !== l3ar.rig) l3ar.rig.add(l3ar.hinna); l3ar.hinna.material.uniforms.k.value = l3arMix(); l3ar.hinna.visible = true;
}
function l3arStang() {
  if (!l3ar.on) return; l3ar.on = false; clearTimeout(l3ar.vakt); l3arPick(false); window.removeEventListener("deviceorientation", l3arGyro); window.removeEventListener("deviceorientationabsolute", l3arGyroNord); window.removeEventListener("devicemotion", l3arSteg); window.removeEventListener("resize", l3arMatt);
  if (l3ar.watch != null) navigator.geolocation.clearWatch(l3ar.watch); l3ar.watch = null; l3ar.vy = ""; if (l3ar.stream) l3ar.stream.getTracks().forEach(t => t.stop()); l3ar.stream = null; const v = l3arEl("l3arVideo"); if (v) v.srcObject = null;
  if (l3ar.hinna && l3ar.hinna.parent) l3ar.hinna.parent.remove(l3ar.hinna); if (l3.renderer.xr.enabled) { l3.renderer.setAnimationLoop(null); if (l3ar.xr) { const s = l3ar.xr; l3ar.xr = null; s.end().catch(() => {}); } l3.renderer.xr.enabled = false; }
  document.body.classList.remove("l3ar", "l3ar-xr"); l3arScen(false); if (l3ar.efter && !l3ar.efterXr) { const f = l3ar.efter; l3ar.efter = null; f(); }
}

/* ---- Bilden ---- */
const l3arFov = () => { const v = Number(localStorage.getItem(L3AR_FOV)); return v > 30 && v < 100 ? v : 66; }; // kamerans bildvinkel längs långsidan
function l3arMatt() {
  if (!l3ar.on || l3ar.mode !== "gyro" || !l3ar.save) return; const v = l3arEl("l3arVideo"), W = innerWidth, H = innerHeight, vw = v.videoWidth || 1080, vh = v.videoHeight || 1920;
  const f = Math.max(vw, vh) / 2 / Math.tan(l3arFov() * Math.PI / 360) * Math.max(W / vw, H / vh); l3ar.f = f; l3ar.cam.fov = 2 * Math.atan(H / 2 / f) * 180 / Math.PI; l3ar.cam.aspect = W / H; l3ar.cam.updateProjectionMatrix(); l3.renderer.setSize(W, H); l3arRita();
}
function l3arRigg() { // spårarens system -> modellen
  if (!l3ar.t) return; const g = l3ar.rig, z = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), l3ar.th);
  if (l3ar.mode === "xr") { g.position.fromArray(l3ar.t); g.quaternion.copy(z).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); }
  else { g.position.fromArray(l3ar.t); g.quaternion.copy(z); l3ar.cam.position.set(0, 0, 0); if (l3ar.q) l3ar.cam.quaternion.copy(l3ar.q); }
  g.updateMatrixWorld(true);
}
const l3arMix = () => l3ar.aim >= 0 ? 0 : l3ar.mix;
let l3arRaf = 0;
function l3arRita() { if (!l3ar.on || l3ar.pick || l3ar.mode !== "gyro" || l3arRaf) return; l3arRaf = requestAnimationFrame(() => { l3arRaf = 0; if (l3ar.on && !l3ar.pick && l3ar.save) l3arBild(); }); }
function l3arBild() { l3arRigg(); const r = l3.renderer; r.domElement.style.opacity = l3arMix(); r.render(l3.scene, l3ar.cam); }

/* ---- Hörn i modellen ---- */
function l3arPick(on) {
  if (l3ar.pick === on) return; l3ar.pick = on; document.body.classList.toggle("l3ar-pick", on);
  if (l3ar.mode === "xr") return; if (on) { l3arScen(false); document.body.classList.remove("l3ar"); l3Resize(); l3Render(); } else if (l3ar.on) { document.body.classList.add("l3ar"); l3arScen(true); l3arMatt(); }
}
/* Närmaste hörn på ytan man tryckte på (inom en fingerbredd), annars själva träffen. */
function l3arHorn(x, y) {
  const c = l3.renderer.domElement.getBoundingClientRect(), n = new THREE.Vector2((x - c.left) / c.width * 2 - 1, -(y - c.top) / c.height * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(n, l3.camera); rc.firstHitOnly = true;
  const px = v => { const q = v.clone().project(l3.camera); return Math.hypot((q.x - n.x) * c.width / 2, (q.y - n.y) * c.height / 2); }; let b = null, traff = null;
  for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]]) { rc.setFromCamera(new THREE.Vector2(n.x + dx * 2 / c.width, n.y + dy * 2 / c.height), l3.camera); const h = rc.intersectObjects(["bldg", "objs", "mesh", "places"].map(k => l3.groups[k]).filter(Boolean), true).find(q => q.face && q.object.visible && !q.object.userData.noHit && (typeof l3VisibleChain !== "function" || l3VisibleChain(q.object))); if (!h) continue; if (!traff) traff = h.point.clone();
    const g = h.object.geometry.attributes.position; [h.face.a, h.face.b, h.face.c].forEach(i => { const v = new THREE.Vector3().fromBufferAttribute(g, i); if (h.object.isInstancedMesh) { const m = new THREE.Matrix4(); h.object.getMatrixAt(h.instanceId, m); v.applyMatrix4(m); } v.applyMatrix4(h.object.matrixWorld); const d = px(v); if (d < 30 && (!b || d < b.d)) b = { d, v }; }); }
  return b ? { P: b.v, horn: true } : traff ? { P: traff, horn: false } : null;
}
function l3arTapp(e) {
  const h = l3arHorn(e.clientX, e.clientY); if (!h) { l3arInfo("Där finns inget i modellen. Tryck på ett hörn på byggnaden."); return; }
  if (!h.horn) { l3arInfo("Inget hörn så nära. Zooma in och tryck på ett tydligt hörn."); return; }
  const P = h.P.toArray(), W = P.map((v, i) => v + l3.O[i]); if (l3ar.pts.some(p => Math.hypot(...p.P.map((v, i) => v - W[i])) < 0.5)) { l3arInfo("Den punkten finns redan. Välj ett annat hörn."); return; }
  // liten bild av hörnet, så att man känner igen det på plats
  const c = l3.renderer.domElement, m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7a3fc4, depthTest: false })); m.renderOrder = 1e6; m.position.copy(h.P); m.scale.setScalar(h.P.distanceTo(l3.camera.position) * 0.008); l3.scene.add(m); l3.renderer.render(l3.scene, l3.camera); const u = document.createElement("canvas"), q = h.P.clone().project(l3.camera), k = Math.min(c.width, c.height) * 0.42; u.width = u.height = 144; { const x = u.getContext("2d"); x.fillStyle = "#dfe9f2"; x.fillRect(0, 0, 144, 144); } u.getContext("2d").drawImage(c, (q.x + 1) / 2 * c.width - k / 2, (1 - q.y) / 2 * c.height - k / 2, k, k, 0, 0, 144, 144); l3.scene.remove(m); m.geometry.dispose(); m.material.dispose();
  l3ar.pts.push({ P: W, b: u.toDataURL("image/jpeg", 0.8) }); l3arSpara(); l3arPick(false); l3Render(); l3ar.vy = "pass"; l3arUi();
}
const l3arSpara = () => { try { localStorage.setItem(l3arKey(), JSON.stringify(l3ar.pts)); } catch (e) { /* fullt: hörnen gäller tills man stänger */ } };
if (typeof l3Tap === "function") { const f0 = l3Tap; l3Tap = function (e) { return l3ar.on && l3ar.pick ? l3arTapp(e) : f0.apply(this, arguments); }; }
if (typeof l3Render === "function") { const f0 = l3Render; l3Render = function () { return l3ar.on && !l3ar.pick ? l3arRita() : f0.apply(this, arguments); }; }
if (typeof l3Resize === "function") { const f0 = l3Resize; l3Resize = function () { return l3ar.on && !l3ar.pick && l3ar.save ? l3arMatt() : f0.apply(this, arguments); }; }

/* ---- Sikta ---- */
function l3arSikta(i) { if (i === 0) l3ar.obs = []; l3ar.aim = i; l3ar.vy = "sikta"; l3arUi(); l3arRita(); }
function l3arTraff() { // medel av riktningen strax FÖRE trycket: själva trycket rubbar mobilen
  const nu = performance.now(); let B = l3ar.buf.filter(b => nu - b.at > 60 && nu - b.at < 380); if (!B.length) B = l3ar.buf.slice(-3); if (!B.length) { l3arInfo("Ingen signal från rörelsesensorn än. Vänta en sekund."); return; }
  const d = [0, 0, 0], o = [0, 0, 0]; B.forEach(b => { const v = new THREE.Vector3(0, 0, -1).applyQuaternion(b.q); d[0] += v.x; d[1] += v.y; d[2] += v.z; b.o.forEach((x, i) => { o[i] += x / B.length; }); }); const l = Math.hypot(...d), D = d.map(v => v / l), spr = Math.max(...B.map(b => new THREE.Vector3(0, 0, -1).applyQuaternion(b.q).angleTo(new THREE.Vector3(...D))));
  if (spr > 0.02) { l3arInfo("Mobilen rörde sig. Håll den still en stund och tryck igen."); return; }
  l3ar.obs.push({ d: D, o, P: l3ar.pts[l3ar.aim].P.map((v, i) => v - l3.O[i]), i: l3ar.aim }); if (navigator.vibrate) navigator.vibrate(20); l3arVidare();
}
function l3arVidare() {
  if (l3ar.aim + 1 < l3ar.pts.length) { l3arSikta(l3ar.aim + 1); return; }
  l3ar.aim = -1; if (l3ar.obs.length < 2) { l3ar.vy = "pass"; l3arUi(); l3arInfo("Minst två hörn behövs för att passa in."); return; }
  const r = l3arSolve(l3ar.obs, l3ar.gps, l3ar.mode === "xr" ? 0.005 : 0.007);
  if (!r || !isFinite(r.pos) || r.rms > 0.035 || r.pos > 15) { const v = r && r.fel ? l3ar.obs[r.fel.indexOf(Math.max(...r.fel))].i + 1 : 0; l3ar.vy = "pass"; l3arUi(); l3arRita(); l3arInfo(r && r.rms > 0.035 ? `Hörnen stämmer inte med varandra${v && l3ar.obs.length > 2 ? `, mest fel är nummer ${v}` : ""}. Kontrollera att du siktar på samma hörn som i bilden.` : "Hörnen ligger för tätt för att ge ett säkert läge. Välj hörn längre isär."); return; }
  l3ar.fix = r; l3ar.th = r.th; l3ar.t = r.t; l3ar.hemma = false; l3ar.flyttad = false; l3ar.fixGps = l3ar.gps; l3ar.st = null; l3ar.just = false; l3ar.vy = "";
  l3arUi(); l3arRita(); if (r.tvetydig) l3arInfo("Två lägen passar lika bra. Lägg till ett tredje hörn för att vara säker."); else if (r.n < 3) l3arInfo("Inpassad med två hörn. Ett tredje visar om du siktade rätt.");
}

/* ---- Gränssnittet ovanpå kameran ---- */
let l3arIT = 0;
function l3arInfo(t) { const e = l3arEl("l3arInfo"); if (!e) return; e.textContent = t; e.hidden = !t; clearTimeout(l3arIT); l3arIT = setTimeout(() => { e.hidden = true; }, 5500); }
const l3arIk = n => (typeof l3nyIkon === "function" && l3nyIkon(n)) || (typeof uiIcon === "function" && uiIcon(n)) || "";
function l3arBygg() {
  if (l3arEl("l3arVy")) return; const d = document.createElement("div"); d.id = "l3arVy"; d.setAttribute("data-noicon", "");
  d.innerHTML = `<video id="l3arVideo" playsinline muted autoplay></video><div id="l3arUi"><div class="ar-topp"><button type="button" class="ar-ib" data-ar="stang" aria-label="Stäng AR" title="Stäng AR">${l3arIk("x")}</button><div id="l3arLage" class="ar-lage" role="status"></div><button type="button" class="ar-ib" data-ar="visa" aria-label="Visa" title="Visa">${l3arIk("layers")}</button></div><div id="l3arInfo" class="ar-info" hidden role="status"></div><div id="l3arKors" class="ar-kors" hidden><i></i></div><div id="l3arArk" class="ar-ark"></div></div>`;
  document.body.appendChild(d); const pk = document.createElement("div"); pk.id = "l3arPk"; pk.className = "ar-pk"; pk.innerHTML = `<b>Tryck på ett hörn</b><span>Välj ett som du ser tydligt från där du står.</span><button type="button" data-ar="pkav">Avbryt</button>`; document.body.appendChild(pk);
  [d, pk].forEach(x => x.addEventListener("click", l3arKlick)); d.addEventListener("beforexrselect", e => e.preventDefault()); d.addEventListener("input", e => { if (e.target.id === "l3arMixR") { l3ar.mix = e.target.value / 100; l3arRita(); } });
  // Dra = vrid/höj (grovt läge eller Justera), två fingrar = storlek
  const P = new Map(); let nyp = 0; const u = l3arEl("l3arUi"), fri = () => l3ar.aim < 0 && (!l3ar.fix || l3ar.just) && !l3ar.vy;
  u.addEventListener("pointerdown", e => { if (e.target === u && fri()) { P.set(e.pointerId, [e.clientX, e.clientY]); u.setPointerCapture(e.pointerId); nyp = 0; } });
  u.addEventListener("pointermove", e => { const a = P.get(e.pointerId); if (!a) return; const n = [e.clientX, e.clientY];
    if (P.size === 1) { const f = l3ar.f || innerHeight; l3ar.th += (n[0] - a[0]) / f; l3ar.dragen = true; const c = l3arLada().getCenter(new THREE.Vector3()), R = Math.max(5, Math.hypot(c.x - l3ar.t[0], c.y - l3ar.t[1])); l3ar.t[2] += (n[1] - a[1]) / f * R; }
    P.set(e.pointerId, n); if (P.size === 2 && l3ar.mode === "gyro") { const [p, q] = [...P.values()], d2 = Math.hypot(p[0] - q[0], p[1] - q[1]); if (nyp) { const t = Math.tan(l3arFov() * Math.PI / 360) * nyp / d2; localStorage.setItem(L3AR_FOV, String(Math.max(40, Math.min(95, Math.atan(t) * 360 / Math.PI)))); l3arMatt(); } nyp = d2; } l3arRita(); });
  ["pointerup", "pointercancel"].forEach(t => u.addEventListener(t, e => { P.delete(e.pointerId); nyp = 0; }));
}
function l3arKlick(e) {
  const b = e.target.closest("[data-ar]"); if (!b) return; const k = b.dataset.ar;
  ({ stang: () => l3arStang(), visa: () => { l3ar.vy = l3ar.vy === "visa" ? "" : "visa"; l3arUi(); }, pass: () => { l3ar.vy = "pass"; l3arUi(); }, klar: () => { l3ar.vy = ""; l3ar.aim = -1; l3arUi(); l3arRita(); }, ny: () => l3arXrPick() || (l3arPick(true), l3arInfo("")), pkav: () => { l3arPick(false); l3ar.vy = "pass"; l3arUi(); }, sikta: () => l3arSikta(0), har: () => l3arTraff(), hoppa: () => l3arVidare(),
    just: () => { l3ar.just = !l3ar.just; l3arUi(); if (l3ar.just) l3arInfo("Dra för att vrida och höja. Nyp för att ändra storleken."); }, foto: () => l3arFoto(), bort: () => { l3ar.pts.splice(+b.dataset.i, 1); l3arSpara(); l3arUi(); }, lager: () => { l3ar.show[b.dataset.k] = !l3ar.show[b.dataset.k]; l3arSyn(); l3arUi(); l3arRita(); } }[k] || (() => {}))();
}
/* I telefonens egen AR går det inte att visa 3D-vyn samtidigt: AR stängs, hörnet väljs och man öppnar igen. */
function l3arXrPick() { if (l3ar.mode !== "xr") return false; l3ar.efterXr = true; const ef = l3ar.efter; l3arStang(); l3ar.efter = ef; l3Status("Välj hörn: tryck på ett tydligt hörn i modellen."); l3ar.on = true; l3ar.pick = false; l3arPick(true); l3ar.vy = "pass"; l3ar.efterXr = true; return true; }
function l3arUi() {
  const ark = l3arEl("l3arArk"); if (!ark || !l3ar.on) return; if (l3ar.efterXr && !l3ar.pick) { l3ar.efterXr = false; l3ar.on = false; l3arOpen(); return; }
  const L = l3arEl("l3arLage"), f = l3ar.fix, v = l3ar.vy; let k = "grov", t = l3ar.gps ? `Grovt läge ±${l3arM(l3ar.gps.acc)}` : l3ar.hemma ? (l3ar.gpsSvar ? "Inte på bygget" : "Söker position…") : "Grovt läge"; if (f) { k = l3ar.flyttad ? "varn" : f.acc > 1 ? "grov" : "ok"; t = l3ar.flyttad ? "Du har flyttat dig" : `Inpassad ±${l3arM(f.acc)}`; }
  L.className = "ar-lage " + k; L.innerHTML = `<i></i><span>${t}</span>`; l3arEl("l3arKors").hidden = l3ar.aim < 0; document.querySelector('#l3arVy [data-ar="visa"]').classList.toggle("on", v === "visa"); const kn = (a, ic, s, c = "") => `<button type="button" class="ar-kn ${c}" data-ar="${a}">${ic ? l3arIk(ic) : ""}<span>${s}</span></button>`, n = l3ar.pts.length;
  if (l3ar.aim >= 0) { const p = l3ar.pts[l3ar.aim]; ark.innerHTML = `<div class="ar-sik"><img src="${p.b}" alt="Hörn ${l3ar.aim + 1} i modellen"><div><b>Sikta på hörn ${l3ar.aim + 1} av ${n}</b><span>Håll korset på hörnet, stå still och tryck.</span></div></div><div class="ar-rad">${kn("klar", "", "Avbryt")}${kn("hoppa", "", "Hoppa över")}${kn("har", "target", "Här", "p")}</div>`; return; }
  if (v === "pass") { ark.innerHTML = `<div class="ar-h"><b>Passa in</b><button type="button" class="ar-ib s" data-ar="klar" aria-label="Stäng">${l3arIk("x")}</button></div><div class="ar-horn">${l3ar.pts.map((p, i) => `<div class="ar-ho"><img src="${p.b}" alt="Hörn ${i + 1}"><em>${i + 1}</em><button type="button" data-ar="bort" data-i="${i}" aria-label="Ta bort hörn ${i + 1}">${l3arIk("x")}</button></div>`).join("")}${n < 4 ? `<button type="button" class="ar-ho ny" data-ar="ny">${l3arIk("plus")}<span>Välj hörn</span></button>` : ""}</div><p>${n < 2 ? "Välj två till fyra tydliga hörn i modellen, gärna långt isär och på olika höjd. De sparas till nästa gång." : n < 3 ? "Det räcker för att passa in. Med ett tredje hörn syns det om något blir fel." : "Stå där du ser alla hörn."}</p><div class="ar-rad">${`<button type="button" class="ar-kn p" data-ar="sikta"${n < 2 ? " disabled" : ""}>${l3arIk("target")}<span>Börja sikta</span></button>`}</div>`; return; }
  if (v === "visa") { ark.innerHTML = `<div class="ar-h"><b>Visa</b><button type="button" class="ar-ib s" data-ar="klar" aria-label="Stäng">${l3arIk("x")}</button></div>${[["b", "Byggnad"], ["e", "Etablering"], ["r", "Ritning"], ["p", "Punktmoln"]].map(([a, s]) => `<button type="button" class="ar-la" data-ar="lager" data-k="${a}" aria-pressed="${l3ar.show[a]}">${l3arIk(l3ar.show[a] ? "eye" : "eyeoff")}<span>${s}</span></button>`).join("")}<p>Det som är släckt i 3D-vyns lager visas inte här heller.</p>`; return; }
  ark.innerHTML = `<label class="ar-mix"><span>Kamera</span><input type="range" id="l3arMixR" min="0" max="100" value="${Math.round(l3ar.mix * 100)}" aria-label="Blandning mellan kamera och modell"><span>Modell</span></label><div class="ar-rad">${f ? `<button type="button" class="ar-kn${l3ar.just ? " on" : ""}" data-ar="just" aria-pressed="${l3ar.just}">${l3arIk("move")}<span>Justera</span></button>` : ""}${l3ar.mode === "gyro" ? kn("foto", "camera", "Bild") : ""}${kn("pass", "target", f ? (l3ar.flyttad ? "Sikta om" : "Passa in") : "Passa in", !f || l3ar.flyttad ? "p" : "")}</div>`;
}
async function l3arFoto() { // kamerabild + modell som en bild
  const v = l3arEl("l3arVideo"), W = innerWidth, H = innerHeight, k = Math.min(3, devicePixelRatio || 1), c = document.createElement("canvas"); c.width = W * k; c.height = H * k; const x = c.getContext("2d"), s = Math.max(c.width / v.videoWidth, c.height / v.videoHeight), w = v.videoWidth * s, h = v.videoHeight * s; x.drawImage(v, (c.width - w) / 2, (c.height - h) / 2, w, h); l3arBild(); x.globalAlpha = l3arMix(); x.drawImage(l3.renderer.domElement, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, "image/jpeg", 0.92)), n = `AR ${new Date().toISOString().slice(0, 16).replace("T", " kl ").replace(":", ".")}.jpg`, f = new File([b], n, { type: "image/jpeg" });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === "AbortError") return; } const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); l3arInfo("Bilden är sparad.");
}
