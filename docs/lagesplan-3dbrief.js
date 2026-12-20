/* 3D-editorn: Uppdragsgenomgång (Victor 2026-12-20, med en uppdragsgenomgång ur en flygfilm som förebild: terrängen i 3D med
   lysande flygvägar, mål, luftvärn och tidssteg – "Kör allt det").

   En filmisk genomspelning av byggplatsens vecka, för morgonmötet på storskärm:
   1) Genomspelning: kameran flyger genom modellen, händelse för händelse i tidplanens ordning. Maskinernas rutter (◆-nycklar på
      placerade maskiner och sparade körvägar) ritas fram som lysande linjer medan maskinen kör, med etikett och klocka.
   2) Kranlyft som uppdrag: tidplanens aktiviteter vars objekt ligger inom en krans räckvidd blir lyft. Banan går från upplaget
      (närmaste Upplag/Leverans inom räckvidd, annars ett antaget upplag) upp, svänger runt kranen och ned på montageplatsen.
      Kranens svängradie och lyftzonen (räckvidd + 3 m) visas som ett rött "luftvärn" som andra ska hålla sig utanför.
   3) Krockkontroll i tid: veckan provas var 30:e minut – två maskiner på samma plats samtidigt, en maskin i en aktiv lyftzon,
      två krans svängområden som överlappar under lyft och körvägar genom en aktiv lyftzon blinkar rött och blir egna steg.
   4) Mörkt filmiskt läge: modellen ritas som en mörk "hologramterräng" med höjdkurvor och rutnät, linjerna glöder, biofält,
      rubrik, klocka, tidslinje och textremsa. Storskärm (helskärm) och inspelning till videofil (inget laddas upp).
   Inget i projektet ändras: modulen läser placeringar, körvägar och tidplanen och ritar ovanpå. */

const l3br = { on: false, ev: [], beats: [], G: null, T: 0, play: false, last: 0, raf: 0, wk: 0, opts: null, hud: null, el: null, rec: null, cam0: null, day0: null, from: null, beatIx: -1, origRender: null, ortho: false };
const L3BR_COL = { route: "#22d3ee", drive: "#38bdf8", lift: "#fbbf24", work: "#c084fc", clash: "#f43f5e" };
const L3BR_TYPE = { route: "TRANSPORT", drive: "KÖRVÄG", lift: "LYFT", work: "ARBETE", clash: "KONFLIKT" };
const L3BR_DUR = { route: 5.5, drive: 5, lift: 6.5, work: 4, clash: 5.5, intro: 5, outro: 6 };
const L3BR_HR = 3600000, L3BR_DAY = 86400000, L3BR_STEP = 30 * 60000;
const L3BR_WD = ["SÖN", "MÅN", "TIS", "ONS", "TORS", "FRE", "LÖR"];
const l3brPref = () => { const P = typeof l3Prefs === "function" ? l3Prefs().brief : null; return { dark: true, box: true, clash: true, tempo: 1, ...(P && typeof P === "object" ? P : {}) }; };
const l3brSetPref = (k, v) => { if (typeof l3SetPref === "function") l3SetPref("brief", { ...l3brPref(), [k]: v }); };
const l3brIso = t => new Date(t).toISOString().slice(0, 10);
const l3brDayMs = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const l3brClock = t => { const d = new Date(t); return `${L3BR_WD[d.getUTCDay()]} ${d.getUTCDate()} ${L3PL_MON[d.getUTCMonth()].toUpperCase()} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
const l3brEase = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const l3brClamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const l3brV = (x, y, z) => new THREE.Vector3(x - l3.O[0], y - l3.O[1], z - l3.O[2]);
const l3brGround = () => (typeof l3GroundZ === "function" ? l3GroundZ() : 0);
const l3brName = p => p.name || (placeLib(p.type) || {}).label || p.type;

/* ---- Material ------------------------------------------------------------------------------------------------ */
/* Glödande linje som är lika tjock på skärmen oavsett avstånd. u = andel av längden, prog = så långt som är ritat. */
function l3brLineMat(color, width, op, occ) {
  return new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(color) }, width: { value: width }, res: { value: new THREE.Vector2(1, 1) }, prog: { value: 1 }, op: { value: op } },
    vertexShader: `uniform vec2 res; uniform float width; attribute vec3 prev; attribute vec3 next; attribute float side; attribute float u; varying float vS; varying float vU;
      void main() { mat4 m = projectionMatrix * modelViewMatrix; vec4 c = m * vec4(position, 1.0), p = m * vec4(prev, 1.0), n = m * vec4(next, 1.0);
        vec2 sc = c.xy / c.w * res, sp = p.xy / p.w * res, sn = n.xy / n.w * res; vec2 d1 = sc - sp, d2 = sn - sc; vec2 dir = vec2(0.0);
        if (length(d1) > 1e-4) dir += normalize(d1); if (length(d2) > 1e-4) dir += normalize(d2); if (length(dir) < 1e-4) dir = vec2(1.0, 0.0); dir = normalize(dir);
        c.xy += vec2(-dir.y, dir.x) * side * width / res * c.w; gl_Position = c; vS = side; vU = u; }`,
    fragmentShader: `uniform vec3 col; uniform float prog; uniform float op; varying float vS; varying float vU;
      void main() { if (vU > prog + 1e-4) discard; float a = 1.0 - abs(vS); float core = smoothstep(0.6, 1.0, a); float glow = pow(a, 1.8);
        float head = prog < 0.999 ? smoothstep(prog - 0.12, prog, vU) : 0.0;
        gl_FragColor = vec4((col * glow * 1.15 + vec3(1.0) * core * 0.75) * op * (0.8 + 0.7 * head), 1.0); }`,
    transparent: true, depthWrite: false, depthTest: !occ, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
/* Linjens geometri: två hörn per punkt (sida ±1) med föregående och nästa punkt. */
function l3brLineGeo(pts, closed) {
  const P = closed ? [...pts, pts[0]] : pts, n = P.length, pos = [], prev = [], next = [], side = [], u = [], idx = [], cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const L = cum[n - 1] || 1;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)];
    const pb = closed && i === 0 ? P[n - 2] : b, nc = closed && i === n - 1 ? P[1] : c;
    for (const s of [-1, 1]) { pos.push(a.x, a.y, a.z); prev.push(pb.x, pb.y, pb.z); next.push(nc.x, nc.y, nc.z); side.push(s); u.push(cum[i] / L); }
    if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("prev", new THREE.Float32BufferAttribute(prev, 3));
  g.setAttribute("next", new THREE.Float32BufferAttribute(next, 3)); g.setAttribute("side", new THREE.Float32BufferAttribute(side, 1));
  g.setAttribute("u", new THREE.Float32BufferAttribute(u, 1)); g.setIndex(idx);
  return { g, cum, L };
}
/* En lysande linje: synlig del + svag del genom det som skymmer + ett glödande huvud. */
function l3brLine(pts, color, width = 7, closed = false) {
  const { g, cum, L } = l3brLineGeo(pts, closed), grp = new THREE.Group();
  const m1 = l3brLineMat(color, width, 1, false), m2 = l3brLineMat(color, width * 0.7, 0.28, true);
  const a = new THREE.Mesh(g, m1), b = new THREE.Mesh(g, m2); a.frustumCulled = b.frustumCulled = false; b.renderOrder = 1; a.renderOrder = 2; grp.add(b, a);
  const hg = new THREE.BufferGeometry(); hg.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const hm = new THREE.ShaderMaterial({ uniforms: { size: { value: 30 }, col: { value: new THREE.Color(color) }, op: { value: 1 } },
    vertexShader: "uniform float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }",
    fragmentShader: "uniform vec3 col; uniform float op; void main() { vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4((col * exp(-r * r * 3.5) + vec3(1.0) * exp(-r * r * 22.0)) * op, 1.0); }",
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const head = new THREE.Points(hg, hm); head.frustumCulled = false; head.renderOrder = 3; grp.add(head);
  const P = closed ? [...pts, pts[0]] : pts;
  const at = s => { s = l3brClamp(s, 0, L); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return P[i - 1].clone().lerp(P[i], l3brClamp(f)); };
  const L1 = { grp, L, at, width, mats: [m1, m2], hm,
    set(prog, op, headOn) {
      grp.visible = op > 0.002; m1.uniforms.prog.value = m2.uniforms.prog.value = prog; m1.uniforms.op.value = op; m2.uniforms.op.value = op * 0.28;
      head.visible = !!headOn && prog > 0.001 && prog < 0.999; if (head.visible) { const p = at(prog * L); hg.attributes.position.setXYZ(0, p.x, p.y, p.z); hg.attributes.position.needsUpdate = true; hm.uniforms.op.value = op; }
    } };
  return L1;
}
/* Mörk hologramterräng: facetterad gråskala, höjdkurvor var 1 m (tydligare var 5 m), rutnät var 10 m och dimma mot bakgrunden. */
function l3brHoloMat() {
  const m = new THREE.ShaderMaterial({
    uniforms: { bg: { value: new THREE.Color(0x05080f) }, tint: { value: new THREE.Color(0x38bdf8) }, fog: { value: 400 }, om: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vW; void main() { vec4 wp = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      wp = modelMatrix * wp; vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 bg; uniform vec3 tint; uniform float fog; uniform vec3 om; varying vec3 vW;
      void main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 vd = normalize(cameraPosition - vW); if (dot(n, vd) < 0.0) n = -n;
        float lam = 0.3 + 0.7 * max(dot(n, normalize(vec3(-0.45, -0.6, 0.9))), 0.0); float up = abs(n.z);
        vec3 col = mix(vec3(0.035, 0.045, 0.065), vec3(0.32, 0.35, 0.40), lam) * (1.0 - 0.3 * smoothstep(0.9, 1.0, up));
        float h = vW.z + om.z, fw = max(fwidth(h), 1e-4);
        float c1 = 1.0 - smoothstep(0.0, fw * 1.3, abs(fract(h + 0.5) - 0.5));
        float c5 = 1.0 - smoothstep(0.0, fw * 1.6, abs(fract(h / 5.0 + 0.5) - 0.5) * 5.0);
        float flat_ = smoothstep(0.985, 1.0, up);
        vec2 g = (vW.xy + om.xy) / 10.0, gw = max(fwidth(g), vec2(1e-4)); vec2 gl = 1.0 - smoothstep(vec2(0.0), gw * 1.2, abs(fract(g + 0.5) - 0.5));
        float grid = max(gl.x, gl.y) * smoothstep(0.75, 0.95, up);
        float rim = pow(1.0 - max(dot(n, vd), 0.0), 3.0);
        col += tint * ((c1 * 0.09 + c5 * 0.2) * (1.0 - flat_) + grid * 0.1 + rim * 0.16);
        float d = length(cameraPosition - vW); col = mix(col, bg, clamp(1.0 - exp(-pow(d / fog, 2.0)), 0.0, 0.88));
        gl_FragColor = vec4(col, 1.0); }`,
    side: THREE.DoubleSide,
  });
  m.extensions = { derivatives: true };
  return m;
}
/* Lyftzon: rött "luftvärn" – skivan med snedstreck och en vägg som tonar uppåt. */
function l3brZone(R, H, color) {
  const grp = new THREE.Group(), col = new THREE.Color(color), uT = { value: 0 }, uOp = { value: 1 };
  const disk = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.ShaderMaterial({ uniforms: { R: { value: R }, t: uT, op: uOp, col: { value: col } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float R; uniform float t; uniform float op; uniform vec3 col; varying vec2 vP;
      void main() { float r = length(vP) / R; float hatch = step(0.55, fract((vP.x + vP.y) / 2.2 - t * 0.5)); float edge = smoothstep(0.93, 1.0, r);
        float pulse = 0.7 + 0.3 * sin(t * 3.2); gl_FragColor = vec4(col * (0.05 + 0.09 * hatch * smoothstep(0.2, 1.0, r) + 0.45 * edge) * pulse * op, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const wg = new THREE.CylinderGeometry(R, R, H, 96, 1, true); wg.rotateX(Math.PI / 2); wg.translate(0, 0, H / 2);
  const wall = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: { t: uT, op: uOp, col: { value: col } },
    vertexShader: "varying float vH; void main() { vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t; uniform float op; uniform vec3 col; varying float vH;
      void main() { float k = pow(1.0 - vH, 1.7); float band = step(0.9, fract(vH * 7.0 - t * 0.4)) * (1.0 - vH);
        gl_FragColor = vec4(col * (k * 0.32 + band * 0.22) * (0.75 + 0.25 * sin(t * 3.2)) * op, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  disk.renderOrder = wall.renderOrder = 1; disk.frustumCulled = wall.frustumCulled = false; grp.add(disk, wall);
  return { grp, set(op, t) { grp.visible = op > 0.002; uOp.value = op; uT.value = t; } };
}
const l3brCircle = (cx, cy, z, R, n = 96) => Array.from({ length: n }, (_, i) => new THREE.Vector3(cx + R * Math.cos(i / n * Math.PI * 2), cy + R * Math.sin(i / n * Math.PI * 2), z));

/* ---- Händelserna ------------------------------------------------------------------------------------------------ */
function l3brCraneOf(p) {
  const L = placeLib(p.type) || {}, k = L.kran || null;
  if (!(k || L.mach === "crane" || Number(L.R) > 0 || Number(p.R) > 0) || L.fence) return null;
  const R = Number(p.R) || (k && Number(k.R)) || Number(L.R) || 30, top = k && k.bbox ? k.bbox.max[2] : Math.max(Number(p.H) || Number(L.H) || 0, 25);
  return { p, R, top: Math.max(12, top), name: l3brName(p), x: Number(p.x), y: Number(p.y), z: (Number(p.z) || 0) + (Number(p.dz) || 0) };
}
/* Placeringens läge vid tiden t (nycklarna om den har några, annars grundläget). s = sträckan längs nycklarna. */
function l3brPoseAt(p, t) {
  const keys = typeof l3animKeys === "function" ? l3animKeys(p) : [];
  if (keys.length) { const pose = l3animAt(keys, t, false); return { x: pose.x, y: pose.y, z: (Number(p.z) || 0) + (pose.dz || 0), v: pose.v !== false }; }
  return { x: Number(p.x), y: Number(p.y), z: (Number(p.z) || 0) + (Number(p.dz) || 0), v: true };
}
/* Aktivitetens objekt som lådor (scenens koordinater): IFC-objekten i modellen, annars de planerade lådorna. */
function l3brActBoxes(a) {
  const out = [];
  try {
    const ents = typeof l3plEntsOf === "function" ? l3plEntsOf(a).slice(0, 4000) : [];
    ents.forEach(e => { const bx = l3bsBoxes(e.mesh), i = e.ri * 6; if (!(bx[i + 3] >= bx[i])) return; e.mesh.updateMatrixWorld(true); out.push(new THREE.Box3(new THREE.Vector3(bx[i], bx[i + 1], bx[i + 2]), new THREE.Vector3(bx[i + 3], bx[i + 4], bx[i + 5])).applyMatrix4(e.mesh.matrixWorld)); });
  } catch (e) { /* modellen är inte inläst */ }
  if (!out.length && typeof positions !== "undefined") {
    const ids = new Set(a.rows.flatMap(r => [r.id, r.object_id].filter(Boolean).map(String)));
    positions.forEach(q => { if (!ids.has(String(q.id))) return; const h = 0.25, x0 = (q.x0 ?? q.x - h), x1 = (q.x1 ?? q.x + h), y0 = (q.y0 ?? q.y - h), y1 = (q.y1 ?? q.y + h), z0 = q.z0 ?? 0, z1 = Math.max(q.z1 ?? 0, z0 + 0.5); out.push(new THREE.Box3(l3brV(x0, y0, z0), l3brV(x1, y1, z1))); });
  }
  return out;
}
/* Upp till n grupper av lådor (i vinkel runt kranen, annars längs x) – en per lyft. */
function l3brGroups(boxes, n, cx, cy) {
  const c = b => b.getCenter(new THREE.Vector3()), key = b => { const p = c(b); return cx == null ? p.x : Math.atan2(p.y - cy, p.x - cx); };
  const s = boxes.slice().sort((a, b) => key(a) - key(b)), k = Math.min(n, s.length), out = [];
  for (let i = 0; i < k; i++) { const part = s.slice(Math.floor(i * s.length / k), Math.floor((i + 1) * s.length / k)), b = new THREE.Box3(); part.forEach(x => b.union(x)); out.push({ box: b, n: part.length }); }
  return out;
}
/* Kranlyftets bana: lyft vid upplaget, sväng runt kranen (vinkel och radie), sänk vid montaget. Punkterna i scenens koordinater. */
function l3brLiftPath(cr, pick, set, cruise) {
  const C = l3brV(cr.x, cr.y, 0), a0 = Math.atan2(pick.y - C.y, pick.x - C.x), r0 = Math.hypot(pick.x - C.x, pick.y - C.y), a1 = Math.atan2(set.y - C.y, set.x - C.x), r1 = Math.hypot(set.x - C.x, set.y - C.y);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const out = [], N = 90;
  for (let i = 0; i <= N; i++) {
    const u = i / N, up = l3brEase(u / 0.22), sw = l3brEase((u - 0.18) / 0.64), dn = l3brEase((u - 0.8) / 0.2);
    const a = a0 + da * sw, r = r0 + (r1 - r0) * sw, z = u < 0.5 ? pick.z + (cruise - pick.z) * up : cruise + (set.z - cruise) * dn;
    out.push(new THREE.Vector3(C.x + r * Math.cos(a), C.y + r * Math.sin(a), z));
  }
  return out;
}
const l3brUpplag = p => { const t = String(p.type || ""), L = placeLib(t) || {}; return t === "upplag" || /upplag|leverans/i.test(`${t} ${L.label || ""} ${p.name || ""}`); };

function l3brCollect(from, to) {
  const ev = [], fromIso = l3brIso(from), toIso = l3brIso(to - 1), gz = l3brGround();
  const pls = (typeof placements === "undefined" ? [] : placements).filter(p => !(l3.hidden && l3.hidden.has(p.id)));
  const cranes = pls.map(l3brCraneOf).filter(Boolean);
  // 1) Maskinernas rutter (◆-nycklar): sammanhängande körningar inom veckan.
  (typeof l3animAll === "function" ? l3animAll() : []).forEach(p => {
    const keys = l3animKeys(p), T = keys.map(k => l3animDate(k.date));
    let run = null;
    const flush = () => {
      if (!run) return; const ks = keys.slice(run.i, run.j + 1), t0 = Math.max(from, T[run.i]), t1 = Math.min(to, T[run.j]);
      const pts = ks.map(k => l3brV(k.x, k.y, (Number(p.z) || 0) + (k.dz || 0) + 0.6)), lib = placeLib(p.type) || {};
      const len = pts.reduce((s, q, i) => s + (i ? q.distanceTo(pts[i - 1]) : 0), 0);
      if (len > 1 && t1 > t0) ev.push({ type: "route", p, keys, i0: run.i, i1: run.j, t0, t1, pts, name: l3brName(p), sub: `${Math.round(len)} m · ${l3brClock(T[run.i]).split(" · ")[0]} → ${l3brClock(T[run.j]).split(" · ")[0]}`, r: Math.max(1.5, Math.max(Number(p.L) || lib.L || 4, Number(p.B) || lib.B || 2) / 2) });
      run = null;
    };
    for (let i = 0; i < keys.length - 1; i++) {
      const mv = Math.hypot(keys[i + 1].x - keys[i].x, keys[i + 1].y - keys[i].y) > 0.5, ov = T[i + 1] > from && T[i] < to;
      if (mv && ov) { if (run && run.j === i) run.j = i + 1; else { flush(); run = { i, j: i + 1 }; } } else flush();
    }
    flush();
  });
  // 2) Sparade körvägar med datum inom veckan.
  if (typeof l3rt !== "undefined") l3rt.list.forEach(r => {
    if (r.enabled === false || !Array.isArray(r.st) || r.st.length < 2) return;
    const d = l3rtDates(r); if (!d.start || !d.end || d.end < fromIso || d.start > toIso) return;
    const day0 = Math.max(from, l3brDayMs(d.start)), day1 = Math.min(to, l3brDayMs(d.end) + L3BR_DAY), st = r.st;
    const pts = []; const step = Math.max(1, Math.floor(st.length / 300)); for (let i = 0; i < st.length; i += step) pts.push(l3brV(st[i][0], st[i][1], st[i][2] + 0.6)); const l = st[st.length - 1]; pts.push(l3brV(l[0], l[1], l[2] + 0.6));
    const veh = typeof l3rtVeh === "function" ? l3rtVeh(r.vehicle).label : "Fordon";
    ev.push({ type: "drive", r, t0: day0 + 7 * L3BR_HR, t1: day0 + 9 * L3BR_HR, day0, day1, pts, pts2: st.map(q => [q[0], q[1]]), halfW: Math.max(2, Number((r.spec || {}).width) / 2 || 3), name: r.name || "Körväg", sub: `${veh} · ${Math.round((r.res && r.res.len) || l3brLen2(st))} m · ${d.start.slice(5)}–${d.end.slice(5)}` });
  });
  // 3) Tidplanens aktiviteter: lyft (inom en krans räckvidd) eller arbete.
  const acts = typeof l3plFilmActs === "function" ? l3plFilmActs().filter(a => a.start <= toIso && a.end >= fromIso) : [];
  const ups = pls.filter(l3brUpplag);
  acts.forEach(a => {
    const boxes = l3brActBoxes(a); if (!boxes.length) return;
    const all = new THREE.Box3(); boxes.forEach(b => all.union(b)); const c = all.getCenter(new THREE.Vector3());
    const d0 = Math.max(from, l3brDayMs(a.start)), d1 = Math.min(to - L3BR_DAY, l3brDayMs(a.end)), days = Math.max(1, Math.round((d1 - d0) / L3BR_DAY) + 1);
    const act = cranes.filter(k => { const iso = l3brIso(d0); return (typeof l3PlaceOnDate !== "function" || l3PlaceOnDate(k.p, iso) || l3PlaceOnDate(k.p, l3brIso(d1))); })
      .map(k => ({ k, q: Math.hypot(c.x + l3.O[0] - k.x, c.y + l3.O[1] - k.y) / k.R })).filter(o => o.q <= 1.15).sort((x, y) => x.q - y.q)[0];
    if (act) {
      const k = act.k, gs = l3brGroups(boxes, 4, k.x - l3.O[0], k.y - l3.O[1]);
      gs.forEach((g, i) => {
        const set = g.box.getCenter(new THREE.Vector3()); set.z = g.box.max.z + 0.5;
        const up = ups.filter(u => Math.hypot(u.x - k.x, u.y - k.y) <= k.R + 2).sort((u, v) => Math.hypot(u.x - set.x - l3.O[0], u.y - set.y - l3.O[1]) - Math.hypot(v.x - set.x - l3.O[0], v.y - set.y - l3.O[1]))[0];
        let pick, upName;
        if (up) { pick = l3brV(up.x, up.y, (Number(up.z) || 0) + 1.5); upName = l3brName(up); }
        else { const ang = Math.atan2(set.y - (k.y - l3.O[1]), set.x - (k.x - l3.O[0])) + 1.75, rr = Math.max(8, Math.min(k.R * 0.6, 20)); pick = new THREE.Vector3(k.x - l3.O[0] + rr * Math.cos(ang), k.y - l3.O[1] + rr * Math.sin(ang), gz + 1.5); upName = "Upplag (antaget)"; }
        const cruise = Math.min(k.z - l3.O[2] + k.top - 4, Math.max(pick.z, set.z) + 8);
        const day = d0 + Math.floor(i * days / gs.length) * L3BR_DAY, t0 = day + (7 + (i % 3) * 2.5) * L3BR_HR;
        const rad = Math.hypot(set.x + l3.O[0] - k.x, set.y + l3.O[1] - k.y);
        ev.push({ type: "lift", act: a, crane: k, pick, set, box: g.box, t0, t1: t0 + 1.5 * L3BR_HR, day0: day, pts: l3brLiftPath(k, pick, set, cruise), name: a.name, upName, zoneR: k.R + 3,
          sub: `${k.name} · radie ${rad.toFixed(1).replace(".", ",")} m · ${g.n} objekt från ${upName.toLowerCase()}` });
      });
    } else {
      ev.push({ type: "work", act: a, box: all, t0: d0 + 7 * L3BR_HR, t1: d0 + 16 * L3BR_HR, name: a.name, sub: `${[a.contractor, a.area].filter(Boolean).join(" · ")}${a.contractor || a.area ? " · " : ""}${boxes.length} objekt · ${a.start.slice(5)}–${a.end.slice(5)}` });
    }
  });
  return ev;
}
const l3brLen2 = st => st.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]) : 0), 0);
const l3brSegDist = (px, py, P) => { let best = Infinity; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? l3brClamp(((px - ax) * dx + (py - ay) * dy) / l2) : 0; best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy)); } return best; };

/* Krockkontroll i tid: veckan provas var 30:e minut. Returnerar konflikter { kind, a, b, t0, t1, x, y, d }. */
function l3brClashes(ev, from, to) {
  const movers = [], seen = new Set();
  ev.filter(e => e.type === "route").forEach(e => { if (seen.has(e.p.id)) return; seen.add(e.p.id); movers.push({ id: e.p.id, name: e.name, r: e.r, p: e.p }); });
  // Maskiner med räckvidd som står still men finns på platsen (t.ex. andra kranar) räknas inte – det är lyftzonerna som provas mot dem.
  const zones = ev.filter(e => e.type === "lift").map(e => ({ id: e.crane.p.id, name: e.crane.name, x: e.crane.x, y: e.crane.y, R: e.zoneR, t0: e.day0 + 6.5 * L3BR_HR, t1: e.day0 + 16 * L3BR_HR, lift: e }));
  const corrs = ev.filter(e => e.type === "drive").map(e => ({ id: e.r.id, name: e.name, P: e.pts2, w: e.halfW, d0: e.day0, d1: e.day1 }));
  const open = new Map(), out = [];
  const hit = (key, t, info) => { const o = open.get(key); if (o && t - o.t1 <= L3BR_STEP * 1.5) { o.t1 = t; if (info.d < o.d) Object.assign(o, { d: info.d, x: info.x, y: info.y }); } else { if (o) out.push(o); open.set(key, { ...info, t0: t, t1: t }); } };
  for (let t = from; t < to; t += L3BR_STEP) {
    const pos = movers.map(m => { const q = l3brPoseAt(m.p, t), q1 = l3brPoseAt(m.p, t + L3BR_HR), q0 = l3brPoseAt(m.p, t - L3BR_HR); return q.v ? { m, x: q.x, y: q.y, mv: Math.hypot(q1.x - q0.x, q1.y - q0.y) > 0.3 } : null; }).filter(Boolean);
    const zs = zones.filter(z => t >= z.t0 && t <= z.t1), hr = (t % L3BR_DAY) / L3BR_HR, cs = corrs.filter(c => t >= c.d0 && t < c.d1 && hr >= 7 && hr <= 17);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      const a = pos[i], b = pos[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < a.m.r + b.m.r + 1.5 && (a.mv || b.mv)) hit(`mm|${a.m.id}|${b.m.id}`, t, { kind: "mm", a: a.m.name, b: b.m.name, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d });
    }
    zs.forEach(z => {
      pos.forEach(a => { if (a.m.id === z.id) return; const d = Math.hypot(a.x - z.x, a.y - z.y); if (d < z.R + a.m.r) hit(`mz|${a.m.id}|${z.id}`, t, { kind: "mz", a: a.m.name, b: z.name, x: a.x, y: a.y, d, zone: z }); });
      cs.forEach(c => { const d = l3brSegDist(z.x, z.y, c.P); if (d < z.R + c.w) hit(`cz|${c.id}|${z.id}`, t, { kind: "cz", a: c.name, b: z.name, x: z.x, y: z.y, d, zone: z }); });
    });
    for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) { const a = zs[i], b = zs[j]; if (a.id === b.id) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < a.R + b.R) hit(`zz|${a.id}|${b.id}`, t, { kind: "zz", a: a.name, b: b.name, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d, zone: a, zone2: b }); }
  }
  open.forEach(o => out.push(o));
  return out.sort((a, b) => a.t0 - b.t0);
}
const l3brSpan = (a, b) => { const A = l3brClock(a), B = l3brClock(b); return A.split(" · ")[0] === B.split(" · ")[0] ? `${A}–${B.split(" · ")[1]}` : `${A} – ${B}`; };
const L3BR_CLASH_SHORT = { mm: c => `${c.a} ↔ ${c.b}`, mz: c => `${c.a} i lyftzon`, cz: c => `${c.a} genom lyftzon`, zz: c => `${c.a} ↔ ${c.b}, svängområden` };
const L3BR_CLASH = { mm: (c) => `${c.a} och ${c.b} på samma plats`, mz: c => `${c.a} i lyftzonen för ${c.b}`, cz: c => `Körvägen ${c.a} går genom lyftzonen för ${c.b}`, zz: c => `Svängområdena för ${c.a} och ${c.b} överlappar` };

/* ---- Förbered veckan ---------------------------------------------------------------------------------------- */
function l3brBuild() {
  l3brClear(); l3br.size = 0;
  const from = l3br.wk, to = from + 7 * L3BR_DAY, P = l3brPref();
  const ev = l3brCollect(from, to);
  const clashes = P.clash ? l3brClashes(ev, from, to) : [];
  clashes.forEach(c => ev.push({ type: "clash", c, t0: c.t0, t1: Math.max(c.t1, c.t0 + L3BR_HR), name: L3BR_CLASH_SHORT[c.kind](c), sub: `${L3BR_CLASH[c.kind](c)} · ${l3brSpan(c.t0, c.t1 + L3BR_STEP)}`, at: l3brV(c.x, c.y, l3brGround() + l3.O[2]) }));
  // Högst 28 steg: konflikter och lyft först, sedan transporter, sist arbeten.
  const pri = { clash: 0, lift: 1, route: 2, drive: 2, work: 3 };
  let list = ev.slice().sort((a, b) => pri[a.type] - pri[b.type] || a.t0 - b.t0).slice(0, 28).sort((a, b) => a.t0 - b.t0 || pri[a.type] - pri[b.type]);
  l3br.ev = list; l3br.clashes = clashes; l3br.from = from; l3br.to = to;
  // Grafiken.
  const G = l3br.G = new THREE.Group(); G.userData.noHit = true; G.name = "uppdragsgenomgang"; G.visible = true;
  const gz = l3brGround();
  list.forEach((e, i) => {
    e.ix = i; e.parts = [];
    if (e.pts) { e.line = l3brLine(e.pts, L3BR_COL[e.type], e.type === "lift" ? 6 : 7); G.add(e.line.grp); }
    if (e.type === "lift") {
      const k = e.crane, cz = k.z - l3.O[2] + 0.15;
      e.ring = l3brLine(l3brCircle(k.x - l3.O[0], k.y - l3.O[1], cz, k.R), "#fbbf24", 3, true); G.add(e.ring.grp);
      e.zone = l3brZone(e.zoneR, Math.min(60, k.top), "#ef4444"); e.zone.grp.position.set(k.x - l3.O[0], k.y - l3.O[1], cz); G.add(e.zone.grp);
      const b = e.box; e.mark = l3brLine([new THREE.Vector3(b.min.x, b.min.y, b.max.z + 0.3), new THREE.Vector3(b.max.x, b.min.y, b.max.z + 0.3), new THREE.Vector3(b.max.x, b.max.y, b.max.z + 0.3), new THREE.Vector3(b.min.x, b.max.y, b.max.z + 0.3)], "#fb923c", 4, true); G.add(e.mark.grp);
    }
    if (e.type === "work") { const b = e.box, z = b.min.z + 0.25; e.mark = l3brLine([new THREE.Vector3(b.min.x, b.min.y, z), new THREE.Vector3(b.max.x, b.min.y, z), new THREE.Vector3(b.max.x, b.max.y, z), new THREE.Vector3(b.min.x, b.max.y, z)], L3BR_COL.work, 5, true); G.add(e.mark.grp); }
    if (e.type === "clash") {
      const at = e.at; e.ring = l3brLine(l3brCircle(0, 0, 0, 1), "#f43f5e", 5, true); e.ring.grp.position.set(at.x, at.y, gz + 0.3); G.add(e.ring.grp);
      const z = e.c.zone ? l3brZone(e.c.zone.R, 30, "#ef4444") : null; if (z) { z.grp.position.set(e.c.zone.x - l3.O[0], e.c.zone.y - l3.O[1], gz + 0.1); G.add(z.grp); e.zone = z; }
      const bg = new THREE.CylinderGeometry(0.5, 0.5, 60, 12, 1, true); bg.rotateX(Math.PI / 2); bg.translate(0, 0, 30);
      e.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); e.beam.position.set(at.x, at.y, gz); e.beam.frustumCulled = false; G.add(e.beam);
      e.box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(at.x, at.y, gz + 4), new THREE.Vector3(30, 30, 8));
    }
    if (!e.box) { e.box = new THREE.Box3(); e.pts.forEach(q => e.box.expandByPoint(q)); }
    if (e.type === "lift") { e.box = e.box.clone(); e.pts.forEach(q => e.box.expandByPoint(q)); }
  });
  l3.scene.add(G);
  // Stegen: intro, händelserna, avslutning.
  const sp = 1 / (Number(P.tempo) || 1);
  let T = 0; const beats = [];
  const all = new THREE.Box3(); list.forEach(e => all.union(e.box)); if (all.isEmpty()) all.copy(l3SceneBox());
  beats.push({ kind: "intro", t: T, d: L3BR_DUR.intro * sp, box: all }); T += L3BR_DUR.intro * sp;
  list.forEach((e, i) => { const d = L3BR_DUR[e.type] * sp; beats.push({ kind: "ev", e, t: T, d, box: e.box, az: -2.1 + i * 0.85 }); e.beat = beats.length - 1; T += d; });
  beats.push({ kind: "outro", t: T, d: L3BR_DUR.outro * sp, box: all }); T += L3BR_DUR.outro * sp;
  l3br.beats = beats; l3br.len = T; l3br.T = Math.min(l3br.T, T);
  l3brPanel();
}
function l3brClear() {
  if (l3br.G) { l3.scene.remove(l3br.G); l3br.G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  l3br.G = null; l3br.ev = []; l3br.beats = []; l3br.beatIx = -1;
}

/* ---- Kamera och tid per bildruta -------------------------------------------------------------------------- */
function l3brPose(b, u) {
  const c = b.box.getCenter(new THREE.Vector3()), s = Math.max(24, b.box.getSize(new THREE.Vector3()).length());
  let az, el, d;
  if (b.kind === "intro") { az = -2.4 + 0.5 * u; el = 0.95 - 0.35 * l3brEase(u); d = s * 0.95 + 30; }
  else if (b.kind === "outro") { az = -1.6 + 0.45 * u; el = 0.75; d = s * 0.9 + 30; }
  else { az = b.az + 0.3 * u; el = b.e.type === "lift" ? 0.5 : b.e.type === "clash" ? 0.75 : 0.58; d = s * 1.05 + 18; }
  const pos = new THREE.Vector3(c.x + d * Math.cos(el) * Math.cos(az), c.y + d * Math.cos(el) * Math.sin(az), c.z + d * Math.sin(el));
  return { pos, tgt: c };
}
function l3brBeatAt(T) { const B = l3br.beats; let i = 0; while (i < B.length - 1 && T >= B[i + 1].t) i++; return i; }
/* Läget i genomgången vid T sekunder: kameran, simulerad tid och hur långt varje linje är ritad. */
function l3brApply(T, moveCam = true, snap = false) {
  const B = l3br.beats; if (!B.length) return;
  const bi = l3brBeatAt(T), b = B[bi], u = l3brClamp((T - b.t) / b.d);
  if (bi !== l3br.beatIx) { l3br.beatIx = bi; l3br.from0 = { pos: l3.camera.position.clone(), tgt: l3.orbit.target.clone() }; l3br.beatT = T; }
  // Kameran: mjuk övergång från förra läget under de första 1,6 s.
  if (moveCam) {
    const p = l3brPose(b, u), k = snap ? 1 : l3brEase(l3brClamp((T - l3br.beatT) / 1.6)), f = l3br.from0 || p;
    l3.camera.position.lerpVectors(f.pos, p.pos, k); l3.orbit.target.lerpVectors(f.tgt, p.tgt, k);
    l3.camera.lookAt(l3.orbit.target); l3.camera.updateMatrixWorld();
    const dd = l3.camera.position.distanceTo(l3.orbit.target); if (dd > 0) { l3.camera.near = Math.max(0.1, dd / 2000); l3.camera.far = Math.max(l3.camera.far, dd * 40); l3.camera.updateProjectionMatrix(); }
  }
  // Simulerad tid.
  let sim;
  if (b.kind === "intro") sim = l3br.from + 6 * L3BR_HR; else if (b.kind === "outro") sim = l3br.to - L3BR_DAY + 17 * L3BR_HR;
  else { const e = b.e, v = e.type === "route" ? l3brEase((u - 0.08) / 0.8) : e.type === "lift" ? l3brClamp((u - 0.1) / 0.78) : u; sim = e.t0 + (e.t1 - e.t0) * v; }
  l3br.sim = sim;
  if (typeof l3animApply === "function") l3animApply(sim);
  const day = l3brIso(sim); if (typeof l3plSetDay === "function" && day !== l3br.dayNow) { l3br.dayNow = day; try { l3plSetDay(day); } catch (e) { /* */ } }
  // Linjerna.
  const now = performance.now() / 1000, clk = sim;
  l3br.ev.forEach(e => {
    const st = b.kind === "intro" ? "pre" : b.kind === "outro" ? "all" : e.ix < b.e.ix ? "done" : e.ix === b.e.ix ? "cur" : "next";
    let prog = 0, op = 0, head = false;
    if (st === "pre") { prog = 1; op = 0.14 * l3brEase(u * 2); }
    else if (st === "all") { prog = 1; op = 0.75; }
    else if (st === "done") { prog = 1; op = 0.32; }
    else if (st === "cur") {
      op = 1; head = true;
      if (e.type === "route") { prog = l3brRouteProg(e, clk); }
      else if (e.type === "lift") prog = l3brEase(l3brClamp((u - 0.1) / 0.78));
      else if (e.type === "drive") prog = l3brEase(l3brClamp((u - 0.08) / 0.8));
      else prog = 1;
    }
    if (e.line) e.line.set(prog, op, head);
    const fade = st === "cur" ? l3brEase(u / 0.12) * (1 - l3brEase((u - 0.9) / 0.1) * 0.6) : 0;
    if (e.type === "lift") {
      e.ring.set(1, st === "cur" ? 0.9 * fade : st === "all" ? 0.25 : st === "pre" ? 0.08 : 0, false);
      e.zone.set(st === "cur" ? fade : 0, now);
      e.mark.set(st === "next" ? 0 : 1, st === "cur" ? 0.9 : st === "pre" ? 0.1 : 0.35, false);
    }
    if (e.type === "work") e.mark.set(1, st === "cur" ? 0.6 + 0.4 * Math.sin(now * 4) ** 2 : st === "next" ? 0 : st === "pre" ? 0.1 : 0.3, false);
    if (e.type === "clash") {
      const on = st === "cur" || st === "done" || st === "all", ph = (now * 0.8) % 1, R = st === "cur" ? 4 + 22 * ph : 6;
      e.ring.grp.scale.set(R, R, 1); e.ring.set(1, on ? (st === "cur" ? 1 - ph : 0.5 + 0.5 * Math.sin(now * 6) ** 2) : 0, false);
      e.beam.visible = on; e.beam.material.opacity = st === "cur" ? 0.35 + 0.35 * Math.sin(now * 8) ** 2 : 0.25;
      if (e.zone) e.zone.set(st === "cur" ? fade : 0, now);
    }
  });
}
/* Rutans linje följer maskinen: andelen av sträckan där maskinen är vid tiden t (samma mjuka rörelse som nycklarna). */
function l3brRouteProg(e, t) {
  const ks = e.keys, T = ks.map(k => l3animDate(k.date)); let s = 0, L = 0;
  const lens = []; for (let i = 0; i < ks.length - 1; i++) lens.push(Math.hypot(ks[i + 1].x - ks[i].x, ks[i + 1].y - ks[i].y));
  for (let i = e.i0; i < e.i1; i++) { const ov = T[i + 1] > l3br.from && T[i] < l3br.to && lens[i] > 0.5; if (!ov) continue; L += lens[i]; if (t >= T[i + 1]) s += lens[i]; else if (t > T[i]) s += lens[i] * l3animSmooth((t - T[i]) / (T[i + 1] - T[i])); }
  return L > 0 ? l3brClamp(s / L) : 1;
}

/* ---- Rendering: mörk hologramterräng + glödande linjer ovanpå ------------------------------------------------ */
function l3brRenderScene() {
  const r = l3.renderer, sc = l3.scene, cam = l3.camera, G = l3br.G, P = l3brPref();
  if (G) G.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.res) { const s = r.getDrawingBufferSize(new THREE.Vector2()); o.material.uniforms.res.value.set(s.x / 2, s.y / 2); o.material.uniforms.width.value = (o.userData.w0 || (o.userData.w0 = o.material.uniforms.width.value)) * Math.max(1, s.y / 900); } });
  if (!P.dark) {
    if (G) G.visible = false; try { l3br.origRender(); } finally { if (G) G.visible = true; }
    if (G) l3pcOverlay(G); return;
  }
  if (!l3br.holo) l3br.holo = l3brHoloMat();
  const H = l3br.holo, O = l3.O, s = l3br.size || (l3br.size = l3SceneBox().getSize(new THREE.Vector3()).length());
  H.uniforms.om.value.set(((O[0] % 10) + 10) % 10, ((O[1] % 10) + 10) % 10, ((O[2] % 5) + 5) % 5); H.uniforms.fog.value = Math.max(150, s * 1.6);
  const hid = [], pts = [];
  sc.traverse(o => { if (!o.visible) return; if (o === G || o === l3.gizmo || o === l3.groups.sel || (o.isTransformControls)) { hid.push(o); o.visible = false; return; } if (o.isPoints) { pts.push(o); hid.push(o); o.visible = false; } else if (o.isLine || o.isSprite) { hid.push(o); o.visible = false; } });
  const bg = sc.background, fog = sc.fog, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear;
  try {
    sc.background = null; sc.fog = null; r.setClearColor(0x05080f, 1); sc.overrideMaterial = H; r.setRenderTarget(null); r.clear(); r.render(sc, cam);
    sc.overrideMaterial = null; r.autoClear = false;
    if (pts.length) { const keep = []; sc.traverse(o => { if (o.visible && (o.isMesh || o.isLine || o.isSprite)) { keep.push(o); o.visible = false; } }); pts.forEach(o => { o.visible = true; }); r.render(sc, cam); pts.forEach(o => { o.visible = false; }); keep.forEach(o => { o.visible = true; }); }
  } finally { sc.overrideMaterial = null; sc.background = bg; sc.fog = fog; r.setClearColor(cc, ca); r.autoClear = ac; hid.forEach(o => { o.visible = true; }); }
  if (G) l3pcOverlay(G);
}

/* ---- HUD (2D-lagret ovanpå, ritas också in i filmen) --------------------------------------------------------- */
function l3brProj(v, W, H) { const p = v.clone().project(l3.camera); return p.z > 1 || p.z < -1 ? null : [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
function l3brHud() {
  const cv = l3br.hud; if (!cv) return;
  const host = cv.parentElement, dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(host.clientWidth * dpr), H = Math.round(host.clientHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext("2d"), s = H / 1080, P = l3brPref(), B = l3br.beats, now = performance.now() / 1000;
  x.clearRect(0, 0, W, H);
  if (!B.length) return;
  const bi = l3brBeatAt(l3br.T), b = B[bi], u = l3brClamp((l3br.T - b.t) / b.d), bar = P.box ? Math.round(H * 0.075) : 0;
  const mono = px => `600 ${Math.round(px * s)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, sans = (w, px) => `${w} ${Math.round(px * s)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  // Vinjett och svepande linjer.
  if (P.dark) { const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(56,189,248,.025)"; for (let y = (now * 40 * s) % (4 * s); y < H; y += 4 * s) x.fillRect(0, y, W, 1); }
  // Etiketter i 3D: maskiner (rörliga och kranar), mål och konflikter.
  x.textBaseline = "middle";
  const tag = (pt, text, sub, col, side = 1) => {
    if (!pt) return; const [px, py] = pt, lx = px + side * 26 * s, ly = py - 30 * s;
    x.strokeStyle = col; x.lineWidth = 1.5 * s; x.beginPath(); x.moveTo(px, py); x.lineTo(lx, ly); x.lineTo(lx + side * 8 * s, ly); x.stroke();
    x.fillStyle = col; x.beginPath(); x.arc(px, py, 3 * s, 0, Math.PI * 2); x.fill();
    x.font = mono(13); x.textAlign = side > 0 ? "left" : "right"; x.fillStyle = "#e0f2fe"; x.fillText(text.toUpperCase(), lx + side * 12 * s, ly - (sub ? 7 * s : 0));
    if (sub) { x.font = mono(10.5); x.fillStyle = col; x.fillText(sub, lx + side * 12 * s, ly + 9 * s); }
  };
  const cur = b.kind === "ev" ? b.e : null, done = new Set(l3br.ev.filter(e => b.kind === "outro" || (cur && e.ix <= cur.ix)).map(e => e));
  const movers = new Map(); l3br.ev.filter(e => e.type === "route" && done.has(e)).forEach(e => movers.set(e.p.id, e));
  movers.forEach(e => { const g = l3.placeMeshes && l3.placeMeshes.get(e.p.id); if (!g || !g.visible) return; const v = g.getWorldPosition(new THREE.Vector3()); v.z += 3; tag(l3brProj(v, W, H), e.name, e === cur ? "▶ " + l3brClock(l3br.sim).split(" · ")[1] : null, e === cur ? "#22d3ee" : "rgba(34,211,238,.6)"); });
  if (cur && cur.type === "drive") { const p = cur.line.at(cur.line.L * l3brEase(l3brClamp((u - 0.08) / 0.8))); tag(l3brProj(p, W, H), cur.name, cur.sub.split(" · ")[0], "#38bdf8"); }
  if (cur && cur.type === "lift") {
    const k = cur.crane, top = l3brV(k.x, k.y, k.z + k.top); tag(l3brProj(top, W, H), k.name, `R ${Math.round(k.R)} m · LYFTZON ${Math.round(cur.zoneR)} m`, "#fbbf24", -1);
    tag(l3brProj(cur.pick, W, H), cur.upName, "UPPLAG", "#fbbf24", -1);
    l3brBrackets(x, cur.box, W, H, s, "#fb923c", "MÅL · " + cur.name);
  }
  if (cur && cur.type === "work") l3brBrackets(x, cur.box, W, H, s, "#c084fc", "ARBETE · " + cur.name);
  if (cur && cur.type === "clash") {
    const p = l3brProj(cur.at, W, H), on = Math.sin(now * 8) > -0.2;
    if (p) { x.strokeStyle = "#f43f5e"; x.lineWidth = 2.5 * s; const r = (28 + 10 * Math.sin(now * 5)) * s; x.beginPath(); x.arc(p[0], p[1], r, 0, Math.PI * 2); x.stroke();
      if (on) { x.font = sans(900, 22); x.textAlign = "center"; x.fillStyle = "#f43f5e"; x.fillText("⚠ KONFLIKT", p[0], p[1] - r - 18 * s); } }
    x.fillStyle = `rgba(244,63,94,${0.08 + 0.06 * Math.sin(now * 8)})`; x.fillRect(0, 0, W, H);
  }
  // Biofält.
  if (bar) { x.fillStyle = "#000"; x.fillRect(0, 0, W, bar); x.fillRect(0, H - bar, W, bar); }
  const top = bar + 22 * s, pad = 34 * s;
  // Rubriken uppe till vänster och stegen.
  const wk = new Date(l3br.from), wkNo = l3plWeekNo(wk), end = new Date(l3br.to - L3BR_DAY);
  x.textAlign = "left"; x.textBaseline = "top";
  x.font = mono(12); x.fillStyle = "#38bdf8"; x.fillText("UPPDRAGSGENOMGÅNG", pad, top);
  x.font = sans(800, 26); x.fillStyle = "#f8fafc"; x.fillText(`VECKA ${wkNo}`, pad, top + 18 * s);
  x.font = mono(12); x.fillStyle = "rgba(226,232,240,.7)"; x.fillText(`${wk.getUTCDate()} ${L3PL_MON[wk.getUTCMonth()]} – ${end.getUTCDate()} ${L3PL_MON[end.getUTCMonth()]} ${end.getUTCFullYear()}`.toUpperCase(), pad, top + 52 * s);
  const ixNow = cur ? cur.ix : b.kind === "outro" ? 1e9 : -1, list = l3br.ev, i0 = Math.max(0, Math.min(list.length - 7, ixNow - 2));
  list.slice(i0, i0 + 7).forEach((e, k) => {
    const y = top + (80 + k * 22) * s, isCur = e.ix === ixNow, isDone = e.ix < ixNow, col = L3BR_COL[e.type];
    x.globalAlpha = isCur ? 1 : isDone ? 0.45 : 0.75; x.fillStyle = col; x.fillRect(pad, y + 3 * s, 3 * s, 12 * s);
    x.font = mono(11); x.fillStyle = isCur ? col : "#cbd5e1"; x.fillText(`${isDone ? "✓" : isCur ? "▶" : "·"} ${L3BR_TYPE[e.type].padEnd(10)}${e.name.slice(0, 34)}`, pad + 10 * s, y + 2 * s);
  });
  x.globalAlpha = 1;
  // Klockan uppe till höger.
  x.textAlign = "right"; x.font = mono(12); x.fillStyle = "#38bdf8"; x.fillText(b.kind === "ev" ? `STEG ${b.e.ix + 1}/${list.length}` : b.kind === "intro" ? "GENOMGÅNG" : "SAMMANFATTNING", W - pad, top);
  x.font = sans(800, 26); x.fillStyle = "#f8fafc"; x.fillText(l3brClock(l3br.sim || l3br.from).split(" · ")[1], W - pad, top + 18 * s);
  x.font = mono(12); x.fillStyle = "rgba(226,232,240,.7)"; x.fillText(l3brClock(l3br.sim || l3br.from).split(" · ")[0], W - pad, top + 52 * s);
  // Intro- och avslutningskort.
  const nT = t => list.filter(e => e.type === t).length;
  const sumTxt = [[nT("route") + nT("drive"), "TRANSPORTER", "#22d3ee"], [nT("lift"), "LYFT", "#fbbf24"], [nT("work"), "ARBETEN", "#c084fc"], [nT("clash"), "KONFLIKTER", "#f43f5e"]];
  if (b.kind === "intro" || b.kind === "outro") {
    const a = b.kind === "intro" ? l3brEase(u / 0.15) * (1 - l3brEase((u - 0.75) / 0.2)) : l3brEase((u - 0.1) / 0.2);
    x.globalAlpha = a; x.textAlign = "center"; const cy = H * 0.42;
    x.font = mono(14); x.fillStyle = "#38bdf8"; x.fillText(b.kind === "intro" ? "BYGGPLATSEN · UPPDRAGSGENOMGÅNG" : "SAMMANFATTNING", W / 2, cy - 70 * s);
    x.font = sans(900, 64); x.fillStyle = "#f8fafc"; x.fillText(`VECKA ${wkNo}`, W / 2, cy - 46 * s);
    sumTxt.forEach(([n, t, c], k) => { const cx = W / 2 + (k - 1.5) * 170 * s; x.font = sans(900, 40); x.fillStyle = c; x.fillText(String(n), cx, cy + 40 * s); x.font = mono(11); x.fillStyle = "#cbd5e1"; x.fillText(t, cx, cy + 88 * s); });
    if (b.kind === "outro" && nT("clash")) { x.font = sans(700, 17); x.fillStyle = "#fda4af"; x.fillText(`${nT("clash")} ${nT("clash") === 1 ? "konflikt" : "konflikter"} att lösa · den första ${l3brClock(l3br.clashes[0].t0).toLowerCase()}`, W / 2, cy + 120 * s); }
    if (!list.length) { x.font = sans(600, 17); x.fillStyle = "#cbd5e1"; x.fillText("Inga transporter, lyft eller arbeten den här veckan.", W / 2, cy + 40 * s); }
    x.globalAlpha = 1;
  }
  // Textremsan (som undertexter) och tidslinjen.
  const tlY = H - bar - 40 * s;
  if (cur) {
    const a = l3brEase(u / 0.1) * (1 - l3brEase((u - 0.92) / 0.08)); x.globalAlpha = a; x.textAlign = "center"; x.textBaseline = "middle";
    const t1 = `${L3BR_TYPE[cur.type]} · ${cur.name}`, t2 = cur.sub; x.font = sans(800, 24); const w1 = x.measureText(t1).width; x.font = sans(500, 16); const w2 = x.measureText(t2).width, bw = Math.max(w1, w2) + 40 * s, by = tlY - 96 * s;
    x.fillStyle = "rgba(2,6,23,.62)"; x.fillRect(W / 2 - bw / 2, by, bw, 66 * s); x.fillStyle = L3BR_COL[cur.type]; x.fillRect(W / 2 - bw / 2, by, bw, 2.5 * s);
    x.font = sans(800, 24); x.fillStyle = cur.type === "clash" ? "#fda4af" : "#f8fafc"; x.fillText(t1, W / 2, by + 22 * s); x.font = sans(500, 16); x.fillStyle = "#cbd5e1"; x.fillText(t2, W / 2, by + 48 * s);
    x.globalAlpha = 1;
  }
  const L = pad + 10 * s, R = W - pad - 10 * s, U = t => L + (t - l3br.from) / (l3br.to - l3br.from) * (R - L);
  x.strokeStyle = "rgba(148,163,184,.35)"; x.lineWidth = 1.5 * s; x.beginPath(); x.moveTo(L, tlY); x.lineTo(R, tlY); x.stroke();
  x.font = mono(10); x.textAlign = "left"; x.textBaseline = "top";
  for (let d = 0; d < 7; d++) { const t = l3br.from + d * L3BR_DAY, xx = U(t); x.fillStyle = "rgba(148,163,184,.5)"; x.fillRect(xx, tlY - 6 * s, 1.2 * s, 12 * s); const dd = new Date(t); x.fillStyle = "rgba(203,213,225,.75)"; x.fillText(`${L3BR_WD[dd.getUTCDay()]} ${dd.getUTCDate()}`, xx + 4 * s, tlY + 6 * s); }
  list.forEach(e => { const xx = U(e.t0); x.fillStyle = L3BR_COL[e.type]; x.globalAlpha = cur && e.ix === cur.ix ? 1 : 0.6; x.beginPath(); x.arc(xx, tlY, (cur && e.ix === cur.ix ? 5 : 3.2) * s, 0, Math.PI * 2); x.fill(); });
  x.globalAlpha = 1; const hx = U(l3brClamp(l3br.sim || l3br.from, l3br.from, l3br.to));
  x.strokeStyle = "#38bdf8"; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(L, tlY); x.lineTo(hx, tlY); x.stroke(); x.fillStyle = "#e0f2fe"; x.beginPath(); x.arc(hx, tlY, 5 * s, 0, Math.PI * 2); x.fill();
  if (!l3br.play && !l3br.rec) { x.textAlign = "center"; x.font = mono(12); x.fillStyle = "rgba(226,232,240,.8)"; x.fillText("PAUS · MELLANSLAG = SPELA · ←/→ = STEG · ESC = STÄNG", W / 2, tlY - 22 * s); }
}
/* Hörnmarkeringar runt målet (som målrutan i förebilden). */
function l3brBrackets(x, box, W, H, s, col, label) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
  for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) { const p = l3brProj(new THREE.Vector3(cx, cy, cz), W, H); if (!p) continue; n++; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  if (!n) return; const m = 10 * s; x0 -= m; y0 -= m; x1 += m; y1 += m; const k = Math.min(22 * s, (x1 - x0) / 3, (y1 - y0) / 3);
  x.strokeStyle = col; x.lineWidth = 2.5 * s; x.beginPath();
  [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([a, b, dx, dy]) => { x.moveTo(a + dx * k, b); x.lineTo(a, b); x.lineTo(a, b + dy * k); });
  x.stroke(); x.font = `600 ${Math.round(12 * s)}px ui-monospace, Menlo, Consolas, monospace`; x.textAlign = "left"; x.textBaseline = "bottom"; x.fillStyle = col; x.fillText(label.toUpperCase().slice(0, 48), x0, y0 - 6 * s);
}

/* ---- Uppspelning ------------------------------------------------------------------------------------------ */
function l3brFrame(ts) {
  l3br.raf = 0; if (!l3br.on) return;
  const dt = l3br.last ? Math.min(0.1, (ts - l3br.last) / 1000) : 0; l3br.last = ts;
  if (l3br.play) { l3br.T += dt; if (l3br.T >= l3br.len) { l3br.T = l3br.len; l3br.play = false; if (l3br.rec) l3brRecStop(); l3brCtl(); } }
  if (l3br.play) l3brApply(l3br.T, true);
  else if (l3br.dirty) { l3brApply(l3br.T, true, true); l3br.dirty = false; }
  else l3brApply(l3br.T, false);
  l3brRenderScene(); l3brHud();
  if (l3br.rec) { const c = l3br.rec.cv, g = c.getContext("2d"); g.drawImage(l3.renderer.domElement, 0, 0, c.width, c.height); g.drawImage(l3br.hud, 0, 0, c.width, c.height); }
  l3br.raf = requestAnimationFrame(l3brFrame);
}
function l3brPlay(on = !l3br.play) {
  if (on && l3br.T >= l3br.len - 0.01) { l3br.T = 0; l3br.beatIx = -1; }
  l3br.play = on; l3br.last = 0; l3br.beatIx = -1; if (on) l3brPanelMin(true); l3brCtl();
}
function l3brSeekBeat(d) { const i = l3brClamp(l3brBeatAt(l3br.T) + d, 0, l3br.beats.length - 1); l3br.T = l3br.beats[i].t + 0.001; l3br.beatIx = -1; l3br.dirty = "cam"; l3brCtl(); }
function l3brGoEvent(ix) { const e = l3br.ev[ix]; if (!e) return; l3br.T = l3br.beats[e.beat].t + l3br.beats[e.beat].d * 0.55; l3br.beatIx = -1; l3br.play = false; l3br.dirty = "cam"; l3br.from0 = null; l3brPanelMin(true); l3brCtl(); }

/* ---- Inspelning: 3D-bilden och HUD:en tillsammans, i realtid ---------------------------------------------------- */
function l3brRecord() {
  const mime = typeof l3plMime === "function" ? l3plMime() : null; if (mime === null || typeof MediaRecorder === "undefined") { l3Status("Webbläsaren kan inte spela in video.", true); return; }
  const src = l3.renderer.domElement, cv = document.createElement("canvas"); cv.width = src.width & ~1; cv.height = src.height & ~1;
  const st = cv.captureStream(30), mr = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: 12e6 } : undefined), chunks = [];
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onstop = () => { const type = mr.mimeType || mime || "video/webm", blob = new Blob(chunks, { type }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `uppdragsgenomgang-v${l3plWeekNo(new Date(l3br.from))}.${/mp4/.test(type) ? "mp4" : "webm"}`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); l3Status("Filmen är sparad i Hämtade filer."); };
  l3br.rec = { mr, cv }; mr.start(500); l3br.T = 0; l3br.beatIx = -1; l3brPlay(true);
}
function l3brRecStop() { if (!l3br.rec) return; const r = l3br.rec; l3br.rec = null; try { r.mr.stop(); } catch (e) { /* */ } l3brCtl(); }

/* ---- Panelen och kontrollerna ---------------------------------------------------------------------------------- */
function l3brPanel() {
  const el = l3br.el; if (!el) return;
  const P = l3brPref(), wk = new Date(l3br.from), end = new Date(l3br.to - L3BR_DAY), E = typeof escHtml === "function" ? escHtml : s => String(s);
  const n = t => l3br.ev.filter(e => e.type === t).length, cl = l3br.ev.filter(e => e.type === "clash");
  el.querySelector(".v3br-panel").innerHTML = `
    <div class="v3br-h"><span>UPPDRAGSGENOMGÅNG</span><button type="button" data-br="min" title="Fäll ihop">▾</button></div>
    <div class="v3br-wk"><button type="button" data-br="prev" title="Förra veckan">◀</button><b>Vecka ${l3plWeekNo(wk)}</b><em>${wk.getUTCDate()} ${L3PL_MON[wk.getUTCMonth()]} – ${end.getUTCDate()} ${L3PL_MON[end.getUTCMonth()]} ${end.getUTCFullYear()}</em><button type="button" data-br="next" title="Nästa vecka">▶</button></div>
    <div class="v3br-chips"><span style="--c:#22d3ee">${n("route") + n("drive")} transporter</span><span style="--c:#fbbf24">${n("lift")} lyft</span><span style="--c:#c084fc">${n("work")} arbeten</span><span style="--c:#f43f5e">${cl.length} konflikter</span></div>
    ${cl.length ? `<div class="v3br-cl">${cl.map(e => `<button type="button" data-brev="${e.ix}"><b>${E(l3brSpan(e.c.t0, e.c.t1 + L3BR_STEP))}</b>${E(L3BR_CLASH[e.c.kind](e.c))}</button>`).join("")}</div>` : P.clash ? `<div class="v3br-ok">✓ Inga krockar i tid den här veckan</div>` : ""}
    ${l3br.ev.length ? `<div class="v3br-list">${l3br.ev.filter(e => e.type !== "clash").map(e => `<button type="button" data-brev="${e.ix}" style="--c:${L3BR_COL[e.type]}"><i>${L3BR_TYPE[e.type]}</i>${E(e.name)}<em>${E(l3brClock(e.t0).split(" · ")[0])}</em></button>`).join("")}</div>`
      : `<div class="v3br-empty">Inget att spela upp vecka ${l3plWeekNo(wk)}. Lägg ◆ nycklar på maskiner (4D-tidslinjen), spara körvägar med datum eller koppla tidplanens aktiviteter till modellen. Lyft hittas automatiskt när en aktivitets objekt ligger inom en krans räckvidd.</div>`}
    <div class="v3br-opts"><label><input type="checkbox" data-bro="dark" ${P.dark ? "checked" : ""}/> Filmiskt mörkt läge</label><label><input type="checkbox" data-bro="box" ${P.box ? "checked" : ""}/> Biofält</label><label><input type="checkbox" data-bro="clash" ${P.clash ? "checked" : ""}/> Krockkontroll</label>
      <label>Tempo <select data-bro="tempo">${[[0.7, "Lugnt"], [1, "Normalt"], [1.5, "Snabbt"]].map(([v, t]) => `<option value="${v}" ${Number(P.tempo) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
    <div class="v3br-btns"><button type="button" class="v3br-go" data-br="play">▶ Spela genomgången</button><button type="button" data-br="full" title="Helskärm för storskärm (F)">⛶ Storskärm</button><button type="button" data-br="rec" title="Spelar upp och sparar som videofil">⏺ Spela in film</button><button type="button" data-br="close" title="Stäng (Esc)">✕</button></div>`;
}
function l3brPanelMin(min) { if (l3br.el) l3br.el.classList.toggle("v3br-min", !!min); }
function l3brCtl() {
  const c = l3br.el && l3br.el.querySelector(".v3br-ctl"); if (!c) return;
  c.innerHTML = `<button type="button" data-br="back" title="Föregående steg (←)">⏮</button><button type="button" data-br="play" title="Spela/paus (mellanslag)">${l3br.play ? "⏸" : "▶"}</button><button type="button" data-br="fwd" title="Nästa steg (→)">⏭</button><button type="button" data-br="panel" title="Veckan, konflikterna och inställningarna">☰</button><button type="button" data-br="full" title="Storskärm (F)">⛶</button>${l3br.rec ? `<button type="button" data-br="recstop" class="v3br-rec" title="Avsluta inspelningen">⏺ Spelar in</button>` : ""}<button type="button" data-br="close" title="Stäng (Esc)">✕</button>`;
}
function l3brClick(ev) {
  const b = ev.target.closest("[data-br],[data-brev]"); if (!b) return;
  if (b.dataset.brev != null) { l3brGoEvent(+b.dataset.brev); return; }
  const k = b.dataset.br;
  if (k === "play") l3brPlay(); else if (k === "back") l3brSeekBeat(-1); else if (k === "fwd") l3brSeekBeat(1);
  else if (k === "prev" || k === "next") { l3br.wk += (k === "prev" ? -7 : 7) * L3BR_DAY; l3br.T = 0; l3br.play = false; l3brBuild(); l3br.dirty = "cam"; l3brCtl(); }
  else if (k === "min") l3brPanelMin(true); else if (k === "panel") l3brPanelMin(!l3br.el.classList.contains("v3br-min"));
  else if (k === "full") l3brFull(); else if (k === "rec") l3brRecord(); else if (k === "recstop") l3brRecStop(); else if (k === "close") l3brClose();
}
function l3brFull() {
  const host = document.getElementById("v3Canvas"); if (!host) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (host.requestFullscreen) host.requestFullscreen().catch(() => l3Status("Helskärm är inte tillåten här.", true));
}
function l3brKey(e) {
  if (!l3br.on || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || "")) return;
  const k = e.key; let done = true;
  if (k === " ") l3brPlay(); else if (k === "ArrowRight") l3brSeekBeat(1); else if (k === "ArrowLeft") l3brSeekBeat(-1); else if (k === "Escape") { if (document.fullscreenElement) return; l3brClose(); } else if (k === "f" || k === "F") l3brFull(); else done = false;
  if (done) { e.preventDefault(); e.stopPropagation(); }
}

/* ---- Öppna och stäng ------------------------------------------------------------------------------------- */
async function l3brOpen() {
  if (!l3 || !l3.renderer) return; if (l3br.on) { l3brPanelMin(false); return; }
  const host = document.getElementById("v3Canvas"); if (!host) return;
  l3Status("Uppdragsgenomgång: läser tidplanen, körvägarna och modellen …");
  try { if (typeof l3plLoad === "function") await l3plLoad(); if (typeof l3plFilmSrc === "function" && l3plFilmSrc() !== "pp" && typeof l3plLoadX === "function") await l3plLoadX(); if (typeof l3rt !== "undefined" && !l3rt.loaded && typeof l3rtLoad === "function") await l3rtLoad(); } catch (e) { /* bara det som finns */ }
  if (typeof l3SetProjection === "function" && typeof l3IsOrtho === "function" && l3IsOrtho()) { l3br.ortho = true; l3SetProjection(false); }
  l3br.on = true; l3br.T = 0; l3br.play = false; l3br.beatIx = -1; l3br.dayNow = null;
  l3br.cam0 = { pos: l3.camera.position.clone(), tgt: l3.orbit.target.clone(), near: l3.camera.near, far: l3.camera.far }; l3br.day0 = $("dateInput").value;
  const day = l3br.day0 || l3brIso(Date.now()); l3br.wk = typeof l3plMonday === "function" ? l3plMonday(day).getTime() : l3brDayMs(day);
  // Sidans andra ritning (l3Render, flygningar) går genom samma mörka läge medan genomgången är öppen.
  if (!l3br.origRender) { l3br.origRender = typeof l3pcRenderScene === "function" ? l3pcRenderScene : () => l3.renderer.render(l3.scene, l3.camera); l3pcRenderScene = function () { return l3br.on ? l3brRenderScene() : l3br.origRender(); }; }
  const el = l3br.el = document.createElement("div"); el.id = "v3Brief";
  el.innerHTML = `<canvas class="v3br-hud"></canvas><div class="v3br-panel"></div><div class="v3br-ctl"></div>`;
  host.appendChild(el); host.classList.add("v3-br-on"); l3br.hud = el.querySelector(".v3br-hud");
  ["pointerdown", "wheel", "contextmenu", "dblclick", "keydown"].forEach(t => el.querySelector(".v3br-panel").addEventListener(t, e => e.stopPropagation()));
  ["pointerdown", "contextmenu", "dblclick"].forEach(t => el.querySelector(".v3br-ctl").addEventListener(t, e => e.stopPropagation()));
  el.addEventListener("click", l3brClick);
  el.addEventListener("change", e => { const o = e.target.closest("[data-bro]"); if (!o) return; const k = o.dataset.bro, v = o.type === "checkbox" ? o.checked : Number(o.value); l3brSetPref(k, v); if (k === "clash" || k === "tempo") { const keep = l3br.T; l3brBuild(); l3br.T = Math.min(keep, l3br.len); l3br.beatIx = -1; l3br.dirty = "cam"; } });
  window.addEventListener("keydown", l3brKey, true);
  l3br.onOrbit = () => { if (l3br.play) { l3br.play = false; l3brCtl(); } }; l3.orbit.addEventListener("start", l3br.onOrbit);
  l3brBuild(); l3brCtl(); l3br.dirty = "cam";
  if (!l3br.raf) l3br.raf = requestAnimationFrame(l3brFrame);
  l3Status(`Uppdragsgenomgång vecka ${l3plWeekNo(new Date(l3br.from))}: ${l3br.ev.length} steg${l3br.clashes.length ? `, ${l3br.clashes.length} konflikter` : ""}. Mellanslag spelar.`);
}
function l3brClose() {
  if (!l3br.on) return;
  if (l3br.rec) l3brRecStop();
  l3br.on = false; l3br.play = false; if (l3br.raf) cancelAnimationFrame(l3br.raf); l3br.raf = 0;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  window.removeEventListener("keydown", l3brKey, true); if (l3br.onOrbit) l3.orbit.removeEventListener("start", l3br.onOrbit);
  l3brClear(); if (l3br.holo) { l3br.holo.dispose(); l3br.holo = null; }
  const host = document.getElementById("v3Canvas"); if (host) host.classList.remove("v3-br-on"); if (l3br.el) l3br.el.remove(); l3br.el = null; l3br.hud = null;
  // Tillbaka: datum, objektens grundläge (om tidslinjen inte är öppen) och kameran.
  if (l3br.day0 && typeof l3plSetDay === "function") { try { l3plSetDay(l3br.day0); } catch (e) { /* */ } }
  if (typeof l3fsOn === "function" && l3fsOn() && typeof l3animApply === "function") l3animApply(l3fs.t); else if (typeof l3animReset === "function") l3animReset();
  const c = l3br.cam0; if (c) { l3.camera.position.copy(c.pos); l3.orbit.target.copy(c.tgt); l3.camera.near = c.near; l3.camera.far = c.far; l3.camera.updateProjectionMatrix(); l3.orbit.update(); }
  if (l3br.ortho && typeof l3SetProjection === "function") { l3br.ortho = false; l3SetProjection(true); }
  if (typeof l3Render === "function") l3Render();
}
