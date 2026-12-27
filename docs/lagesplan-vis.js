/* Visualisering – den fjärde fliken (prefix vis). Samma modell som i 3D, men utan byggverktyg: en panel i nederkanten med
   Bygg, Lager, Våningar, Installationer, Solljus, Snitt, Utrymning (lagesplan-visutr.js), Utseende och Bild och film.
   Bygget, våningarna och installationerna räknas i grafikkortet: varje objekt får en tid, ett våningsnummer och ett system (aVis, 4 byte per hörn),
   och reglagen ändrar bara några tal. Modellen själv rörs inte, och allt läggs tillbaka när man lämnar fliken. */
const VIS_FLIK = [["bygg", "Bygg", "crane"], ["lager", "Lager", "layers"], ["plan", "Våningar", "building"], ["inst", "Installationer", "ror"], ["sol", "Solljus", "sun"], ["snitt", "Snitt", "scissors"], ["utrym", "Utrymning", "utrym"], ["utse", "Utseende", "palette"], ["film", "Bild och film", "film"]];
const VIS_IKO = { ror: '<path d="M4 4v7a4 4 0 0 0 4 4h8a4 4 0 0 1 4 4v1"/><path d="M2 4h4M18 20h4M12 13v4"/>' };
const VIS_SYS = [["luft", "Luft", "#67d4ff"], ["kyla", "Kyla", "#3b7dff"], ["varme", "Värme", "#ff8a3d"], ["kv", "Kallvatten", "#2fd6c0"], ["vv", "Varmvatten", "#ff4d6d"], ["avlopp", "Avlopp", "#b98a4a"], ["brand", "Sprinkler och brand", "#ff2f2f"], ["el", "El", "#ffd83d"], ["data", "Data och tele", "#b57bff"], ["hiss", "Hissar", "#5ce38a"], ["ovr", "Övrigt", "#b8c4d0"]];
const VIS_FAS = [["grund", "Grund"], ["stomme", "Stomme"], ["fasad", "Fasad och tak"], ["inst", "Installationer"], ["inred", "Inredning"]];
const vis = { on: false, flik: "bygg", nr: 0, U: null, lapp: new Map(), D: null, nyckel: "", niva: [], t: 1, spela: false, fart: 1, snurra: false, kalla: "auto", plan: -1, lyft: 1, dela: 0, inst: false, av: new Set(), grp: null, sol: false, solSpel: 0, snitt: "av", snittV: 0.5, vand: false, min: false, vm0: null, sysText: new Map() };
const visEl = i => document.getElementById(i), visIk = n => VIS_IKO[n] ? `<svg class="ui-ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VIS_IKO[n]}</svg>` : l3nyIkon(n);
const visModeller = () => l3b.models.filter(m => m.visible !== false && m.meshes), visEsc = s => escHtml(String(s));

/* ---- 1. Vad är varje objekt? ---- */
const VIS_INST = /^(FLOW|PIPE|DUCT|CABLE|AIRTERMINAL|DISTRIBUTION|PUMP|FAN|VALVE|TANK|BOILER|CHILLER|COIL|DAMPER|FILTER|SPACEHEATER|UNITARYEQUIPMENT|LIGHTFIXTURE|LAMP|ELECTRIC|OUTLET|SWITCHING|JUNCTIONBOX|SANITARY|WASTETERMINAL|FIRESUPPRESSION|STACKTERMINAL|HEATEXCHANGER|COMMUNICATIONS|AUDIOVISUAL|SENSOR|ACTUATOR|CONTROLLER|ALARM|ENERGYCONVERSION|INTERCEPTOR|HUMIDIFIER|COMPRESSOR|CONDENSER|EVAPORATOR|TRANSFORMER|MOTORCONNECTION|PROTECTIVEDEVICE|TRANSPORTELEMENT)/;
const VIS_ORD = [["hiss", /hiss|elevator|\blift\b|transportelement/], ["brand", /sprinkler|\bspr\b|brandpost|brandsläck|\bfire|firesupp|rökdet|\balarm/], ["data", /\bdata|\btele|fiber|nätverk|communic|audiovis|\be-?64/], ["vv", /varmvatten|tappvarm|\bvvc?\d*\b|hot ?water|domestic hot/], ["kv", /kallvatten|tappkall|\bkv\d*\b|cold ?water|domestic cold/], ["avlopp", /avlopp|spillvatten|spill\b|dagvatten|\bs\d*\b|drain|sewer|sanitary|waste|golvbrunn|stackterminal|\bv-?53/], ["kyla", /kyl|köld|\bkb\d*\b|\bkm\d*\b|chill|cooling|\bv-?55/], ["varme", /värme|radiator|heat|\bvs\d*\b|\bvp\d*\b|boiler|\bv-?56/], ["luft", /luft|ventil|kanal|duct|airterminal|\bfan\b|damper|supply air|exhaust|\bv-?57|\blb\d/], ["el", /\bel\b|\bel-|kabel|cable|stege|belysning|armatur|light|lamp|elect|eluttag|outlet|switch|junction|elrör|transformer|\be-?6[0-3]/]];
function visSys(r, extra) {
  const c = String(r.cls || "").toUpperCase().replace(/^IFC/, ""), n = String(r.name || "").toLowerCase(), lag = String(r.lay || "").toLowerCase().replace(/_/g, "-");
  if (!VIS_INST.test(c)) { if (c && !/^(BUILDINGELEMENTPROXY|DISCRETEACCESSORY|ELEMENTASSEMBLY|PRODUCT)/.test(c)) return 0; if (!/rör|kanal|pipe|duct|sprinkler|kabelstege|ventila|armatur|radiator/.test(n) && !/^[ve]-?[56]\d/.test(lag)) return 0; }
  for (const t of [extra ? String(extra).toLowerCase() : "", lag.replace(/-/g, " ") + " " + lag, n + " " + c.toLowerCase()]) if (t.trim()) { const h = VIS_ORD.find(([, re]) => re.test(t)); if (h) return VIS_SYS.findIndex(s => s[0] === h[0]) + 1; }
  return VIS_SYS.length;
}
function visKat(r, sys) {
  if (sys) return "inst"; const c = String(r.cls || "").toUpperCase().replace(/^IFC/, ""), t = (String(r.name || "") + " " + String(r.lay || "")).toLowerCase();
  if (/^(FOOTING|PILE|DEEPFOUNDATION|CAISSON)/.test(c) || /grund(?!färg)|bottenpl|platta på mark|\bsula|\bpål|pile|foundation/.test(t)) return "grund";
  if (/^(CURTAINWALL|WINDOW|ROOF|CHIMNEY|SHADING)/.test(c) || /fasad|facade|ytterv|fönster|glasparti|yttertak|taktäck/.test(t)) return "fasad";
  if (/^(FURNI|SYSTEMFURN|COVERING|DOOR|RAILING)/.test(c) || /innerv|gips|undertak|inred|möbel|golvbel/.test(t)) return "inred";
  return "stomme";
}

/* ---- 2. Våningarna: läses ur bjälklagen, inte ur modellens våningsindelning. Namnen tas därifrån när de stämmer. ---- */
function visNivaer(L) {
  if (!L.length) return []; const zs = L.map(o => o.z0).sort((a, b) => a - b), q = p => zs[Math.min(zs.length - 1, Math.floor(p * zs.length))]; let topp = -Infinity; L.forEach(o => { if (o.z1 > topp) topp = o.z1; });
  const S = L.filter(o => /^(IFC)?SLAB/i.test(o.r.cls || "") && o.z1 - o.z0 < 1.6).map(o => ({ z: o.z1, a: o.yta })).sort((a, b) => a.z - b.z), G = [];
  S.forEach(s => { const g = G[G.length - 1]; if (g && s.z - g.z0 < 1.2) { g.a += s.a; if (s.a > g.st) { g.st = s.a; g.z = s.z; } } else G.push({ z0: s.z, z: s.z, a: s.a, st: s.a }); });
  const mx = Math.max(0, ...G.map(g => g.a)); let N = G.filter(g => g.a > mx * 0.15).map(g => ({ z: g.z })).filter((g, i, A) => !i || g.z - A[i - 1].z > 1.9);
  if (N.length < 2) { const van = visVanNamn(L); if (van.length > 1) N = van.map(v => ({ z: v.z })); else { N = []; const b = q(0.02); for (let z = b; z < topp - 1.5 && N.length < 60; z += 3) N.push({ z }); if (!N.length) N.push({ z: b }); } }
  if (N[0].z - q(0.05) > 2.2) N.unshift({ z: N[0].z - 3, kalla: true });
  const V = visVanNamn(L); let nr = 0; N.forEach((n, i) => { const v = V.map(x => [Math.abs(x.z - n.z), x]).sort((a, b) => a[0] - b[0])[0]; const sist = i === N.length - 1 && i > 0 && topp - n.z < 5; n.namn = v && v[0] < 1.1 && !N.some((x, j) => j < i && x.namn === v[1].namn) ? v[1].namn : n.kalla ? "Under mark" : sist ? "Tak" : "Plan " + ++nr; });
  return N.slice(0, 250);
}
function visVanNamn(L) { const M = new Map(); L.forEach(o => { const V = l3nl.van.get(o.m.id), n = V && V.get(o.r.guid); if (!n || n === "Utan våning") return; if (!M.has(n)) M.set(n, []); M.get(n).push(o.z0); }); return [...M].map(([namn, z]) => { z.sort((a, b) => a - b); return { namn, z: z[z.length >> 1] }; }).sort((a, b) => a.z - b.z); }
const visNivaFor = o => { const z = Math.min(o.z0 + 1.2, (o.z0 + o.z1) / 2) + 0.45; let i = 0; while (i + 1 < vis.niva.length && z >= vis.niva[i + 1].z) i++; return i; };

/* ---- 3. Listan över objekt, och talen till grafikkortet ---- */
const visNyckel = () => visModeller().map(m => m.id + ":" + m.meshes.length).join() + "|" + l3nl.van.size + "|" + vis.sysText.size + "|" + vis.kalla;
function visData(tvinga) {
  const k = visNyckel(); if (!tvinga && vis.D && vis.nyckel === k) return vis.D; vis.nyckel = k; const L = [], e3 = new THREE.Vector3();
  visModeller().forEach(m => l3nlDelar(m, (u, r, ri, mesh) => { if (/^(IFC)?(SPACE|OPENING|GRID|ANNOTATION)/i.test(r.cls || "")) return; const B = l3bsBoxes(mesh), i = ri * 6; if (!(B[i + 5] >= B[i + 2])) return; const a = e3.set((B[i] + B[i + 3]) / 2, (B[i + 1] + B[i + 4]) / 2, B[i + 2]).applyMatrix4(mesh.matrixWorld); L.push({ m, mesh, ri, r, x: a.x, y: a.y, z0: a.z, z1: a.z + (B[i + 5] - B[i + 2]) * mesh.matrixWorld.getMaxScaleOnAxis(), bx: B[i + 3] - B[i], by: B[i + 4] - B[i + 1], yta: (B[i + 3] - B[i]) * (B[i + 4] - B[i + 1]) }); }));
  vis.markT = 0; vis.D = L; vis.niva = visNivaer(L); const b = new THREE.Box3(); L.forEach(o => { b.expandByPoint(e3.set(o.x - o.bx / 2, o.y - o.by / 2, o.z0)); b.expandByPoint(e3.set(o.x + o.bx / 2, o.y + o.by / 2, o.z1)); }); vis.lada = b;
  L.forEach(o => { o.sys = visSys(o.r, vis.sysText.get(o.r.guid)); o.kat = visKat(o.r, o.sys); o.niva = visNivaFor(o); }); vis.sysAntal = VIS_SYS.map((_, i) => L.reduce((n, o) => n + (o.sys === i + 1), 0));
  visTider(L); visSkriv(L); vis.riktning = null; return L;
}
/* När byggs varje objekt? 0–1. Med tidplan: efter aktivitetens start. Annars nerifrån och upp, i den ordning ett hus brukar byggas. */
function visTider(L) {
  vis.fas = []; vis.plan0 = null; if (!L.length) return; if (vis.kalla === "plan") { const P = visTidplan(); if (P) { L.forEach(o => { const a = P.obj.get(String(o.r.guid)); o.t = a == null ? 0 : 0.01 + 0.94 * a; }); vis.plan0 = P; return; } vis.kalla = "auto"; }
  const N = Math.max(1, vis.niva.length), b = vis.lada, dx = Math.max(1, b.max.x - b.min.x), har = VIS_FAS.filter(([k]) => L.some(o => o.kat === k)).map(f => f[0]), M = { grund: [0, 0.1], stomme: [har.includes("grund") ? 0.1 : 0, 0.52], fasad: [0.26, 0.6], inst: [0.32, 0.56], inred: [0.42, 0.54] };
  L.forEach(o => { const [s, l] = M[o.kat], n0 = vis.niva[o.niva], z1 = vis.niva[o.niva + 1], h = z1 ? z1.z - n0.z : 3.5, svep = (o.x - b.min.x) / dx, i = Math.max(0, Math.min(1, (o.z0 - n0.z) / Math.max(2, h) + 0.15)); o.t = o.kat === "grund" ? s + l * 0.8 * (0.55 * Math.max(0, Math.min(1, (o.z0 - b.min.z) / Math.max(1, n0.z + 1 - b.min.z))) + 0.45 * svep) : s + l * (o.niva + 0.5 * i + 0.45 * svep) / N; });
  const T = L.map(o => o.t).sort((a, c) => a - c), a0 = T[0], a1 = T[T.length - 1], k = a1 > a0 ? 0.95 / (a1 - a0) : 1; L.forEach(o => { o.t = 0.005 + (o.t - a0) * k; });
  const minT = {}; L.forEach(o => { minT[o.kat] = Math.min(minT[o.kat] == null ? 9 : minT[o.kat], o.t); }); vis.fas = VIS_FAS.filter(([f]) => minT[f] != null).map(([f, n]) => ({ k: f, namn: n, t: minT[f] })).sort((x, y) => x.t - y.t);
}
function visTidplan() {
  if (typeof l3plFilmActs !== "function" || typeof l3pl === "undefined" || !l3pl.rows) return null; const A = l3plFilmActs().filter(a => a.start && (a.rows || []).some(r => r.object_id)); if (A.length < 2) return null;
  const d = s => Date.parse(String(s).slice(0, 10) + "T00:00:00Z"), t0 = Math.min(...A.map(a => d(a.start))), t1 = Math.max(...A.map(a => d(a.end || a.start))); if (!(t1 > t0)) return null; const obj = new Map(); A.forEach(a => a.rows.forEach(r => { const g = String(r.object_id || ""), t = (d(r.start_date || a.start) - t0) / (t1 - t0); if (g && (!obj.has(g) || obj.get(g) > t)) obj.set(g, Math.max(0, Math.min(1, t))); })); return { A, t0, t1, d, obj };
}
function visSkriv(L) {
  const M = new Map(); L.forEach(o => { let a = M.get(o.mesh); if (!a) { const n = o.mesh.geometry.getAttribute("position").count, g = o.mesh.geometry.getAttribute("aVis"); a = g && g.count === n ? g : new THREE.BufferAttribute(new Uint8Array(n * 4), 4); M.set(o.mesh, a); } const t = Math.max(0, Math.min(65535, Math.round(o.t * 65535))), R = o.r, A = a.array; for (let v = R.start, e = R.start + R.count; v < e; v++) { const i = v * 4; A[i] = t >> 8; A[i + 1] = t & 255; A[i + 2] = o.niva; A[i + 3] = o.sys; } });
  M.forEach((a, mesh) => { a.needsUpdate = true; mesh.geometry.setAttribute("aVis", a); });
}

/* ---- 4. Tillägget i materialen ---- */
function visU() { return vis.U || (vis.U = { uVa: { value: new THREE.Vector4(2, 0.05, 6, 0) }, uVb: { value: new THREE.Vector4(999, 0, 10, 0) }, uVc: { value: 0 }, uVd: { value: 0 } }); }
const VIS_V0 = "attribute vec4 aVis; uniform vec4 uVa, uVb; uniform float uVc; varying float vVisA; float visBort;\n";
const VIS_V1 = `
  { visBort = uVc; vVisA = 1.0; float vt = (aVis.x * 256.0 + aVis.y) / 65535.0, dz = 0.0;
    if (uVa.w > 0.5) { float p = clamp((uVa.x - vt) / uVa.y, 0.0, 1.0), q = 1.0 - p; if (uVa.x < vt) visBort = 1.0; dz += q * q * q * uVa.z; vVisA = smoothstep(0.0, 0.25, p); }
    if (aVis.z > uVb.x + 0.5) { dz += uVb.y * uVb.z; vVisA *= 1.0 - smoothstep(0.6, 1.0, uVb.y); if (uVb.y > 0.995) visBort = 1.0; }
    transformed.z += dz + aVis.z * uVb.w; }
`;
const VIS_V2 = "\n  if (visBort > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n";
const VIS_F = "\n  if (vVisA < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vVisA) discard;\n";
function visLappa(m) {
  if (!m || vis.lapp.has(m) || m.isShaderMaterial) return; const f0 = m.onBeforeCompile, eg = Object.prototype.hasOwnProperty.call(m, "onBeforeCompile"), ek = Object.prototype.hasOwnProperty.call(m, "customProgramCacheKey"), k0 = m.customProgramCacheKey, U = visU();
  m.onBeforeCompile = function (sh, r) { f0.call(this, sh, r); Object.assign(sh.uniforms, U); sh.vertexShader = VIS_V0 + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + VIS_V1).replace("#include <project_vertex>", "#include <project_vertex>" + VIS_V2); sh.fragmentShader = "varying float vVisA; uniform float uVd;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>" + VIS_F).replace(/if \( ! gl_FrontFacing \) gl_FragColor\.rgb = mix\([^\n]*/, x => "if (uVd > 0.5) { if (!gl_FrontFacing) gl_FragColor.rgb = vec3(0.20, 0.22, 0.26); l3Halo = 0.0; l3Edge = 0.0; } else " + x); };
  m.customProgramCacheKey = function () { return (ek ? k0.call(this) : f0.toString()) + "|vis"; }; m.needsUpdate = true;
  vis.lapp.set(m, () => { if (eg) m.onBeforeCompile = f0; else delete m.onBeforeCompile; if (ek) m.customProgramCacheKey = k0; else delete m.customProgramCacheKey; m.needsUpdate = true; });
}
let visDjupM = null;
function visDjup() { if (!visDjupM) { visDjupM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); const U = visU(); visDjupM.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = VIS_V0 + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + VIS_V1).replace("#include <project_vertex>", "#include <project_vertex>" + VIS_V2); }; visDjupM.customProgramCacheKey = () => "visdjup"; } return visDjupM; }
/* Fasnamnen står vid sin tid, men skjuts isär så att de aldrig ligger på varandra. */
function visMarken() {
  const h = visEl("visMark"); if (!h) return; let B = [...h.children]; const W = h.clientWidth; if (!B.length || !W) return; B.forEach(b => { b.hidden = false; });
  for (;;) {
    const w = B.map(b => b.offsetWidth), x = B.map((b, i) => Math.max(-2, Math.min(W + 7 - w[i], +b.dataset.t * W - w[i] / 2))); for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + w[i - 1] + 10);
    let tak = W + 7; for (let i = x.length - 1; i >= 0; i--) { x[i] = Math.min(x[i], tak - w[i]); tak = x[i] - 10; }
    if (x[0] < -3 && B.length > 2) { const u = B.filter((b, i) => i === B.length - 1 || i % 2 === 0); (u.length < B.length ? B.filter(b => !u.includes(b)) : [B[1]]).forEach(b => { b.hidden = true; }); B = B.filter(b => !b.hidden); continue; }
    B.forEach((b, i) => { b.style.left = x[i] + "px"; }); return;
  }
}
const visAktiv = () => vis.on && (vis.t < 1 || (vis.plan >= 0 && vis.lyft > 0) || vis.dela > 0 || vis.inst || vis.snitt !== "av");
/* Varje bild: nya material (byte av visningsläge, genomskinliga delar) får också tillägget, och de tunna konturerna göms medan delar är flyttade. */
function visRam() {
  if (!vis.on || vu.on) return; const pa = visAktiv(); if (!pa && !vis.lapp.size) { visMark(); return; } if (pa && vis.nyckel !== visNyckel()) visData(); const U = visU(), h = vis.lada ? vis.lada.max.z - vis.lada.min.z : 10;
  U.uVa.value.set(vis.t * 1.001, 0.05, Math.max(3, Math.min(9, h * 0.25)), vis.t < 1 ? 1 : 0); U.uVb.value.set(vis.plan >= 0 ? vis.plan : 999, vis.plan >= 0 ? vis.lyft : 0, Math.max(8, h * 0.8), vis.dela * 6); U.uVc.value = vis.inst ? 1 : 0; U.uVd.value = vis.snitt !== "av" ? 1 : 0; visMark();
  visModeller().forEach(m => m.meshes.forEach(x => { if (!x.geometry.getAttribute("aVis")) return; [].concat(x.material).forEach(visLappa); if (x.userData.vmLam) [].concat(x.userData.vmLam).forEach(visLappa); if (pa) { if (x.frustumCulled) { x.frustumCulled = false; x.userData.visKulla = true; } if (!x.customDepthMaterial) { x.customDepthMaterial = visDjup(); x.userData.visDjup = true; } } else visAter(x);
    (x.userData.l3b.ghosts || []).forEach(g => { if (!g.geometry.getAttribute("aVis")) g.geometry.setAttribute("aVis", x.geometry.getAttribute("aVis")); visLappa(g.material); }); const e = x.userData.vmEdges; if (e) { if (pa && e.visible) { e.visible = false; e.userData.visGomd = true; } else if (!pa && e.userData.visGomd) { e.visible = true; e.userData.visGomd = false; } } }));
}
function visAter(x) { if (x.userData.visKulla) { x.frustumCulled = true; delete x.userData.visKulla; } if (x.userData.visDjup) { x.customDepthMaterial = undefined; delete x.userData.visDjup; } }
function visSlapp() { vis.lapp.forEach(f => f()); vis.lapp.clear(); l3b.models.forEach(m => (m.meshes || []).forEach(x => { visAter(x); const e = x.userData.vmEdges; if (e && e.userData.visGomd) { e.visible = true; e.userData.visGomd = false; } })); }

/* ---- 5. Installationerna lyser: byggnaden som ett tunt glas, systemen i egna färger på mörk botten ---- */
function visInst(pa) {
  pa = !!pa && vis.on; if (pa === vis.inst && (!pa || vis.grp)) return; vis.inst = pa; if (vis.grp) { vis.grp.traverse(o => { if (o.isMesh) { o.geometry.attributes = {}; o.geometry.index = null; o.geometry.dispose(); } }); l3.scene.remove(vis.grp); (vis.mtr || []).forEach(m => m.dispose()); vis.grp = null; }
  document.body.classList.toggle("vis-mork", pa); if (!pa) { if (vis.bg !== undefined) { l3ApplyBg(); vis.bg = undefined; if (vis.gomt) { vis.gomt.forEach(o => { o.visible = true; }); vis.gomt = null; } } l3Render(); return; }
  visData(); vis.bg = 1; if (l3.scene.background && l3.scene.background.isTexture) l3.scene.background.dispose(); l3.scene.background = new THREE.Color(0x0a0f1a); vis.gomt = ["plan", "sky"].map(k => l3.groups[k]).filter(g => g && g.visible); vis.gomt.forEach(g => { g.visible = false; });
  const U = visU(), fa = vis.fargU = { value: VIS_SYS.map(s => { const c = new THREE.Color(s[2]); return new THREE.Vector4(c.r, c.g, c.b, vis.av.has(s[0]) ? 0 : 1); }) }, n = VIS_SYS.length, bas = `attribute vec4 aVis; uniform vec4 uVb, uSys[${n}]; varying vec3 vN, vP; varying vec4 vS; uniform float uLage;
    #include <clipping_planes_pars_vertex>
    void main(){ int s = int(aVis.w + 0.5); vS = vec4(0.5, 0.65, 0.9, 1.0); float bort = 0.0; if (uLage < 0.5) { if (s > 0) bort = 1.0; } else { if (s < 1) bort = 1.0; ${VIS_SYS.map((_, i) => `if (s == ${i + 1}) vS = uSys[${i}];`).join(" ")} if (vS.w < 0.5) bort = 1.0; }
      vec3 p = position; if (aVis.z > uVb.x + 0.5) { p.z += uVb.y * uVb.z; if (uVb.y > 0.6) bort = 1.0; } p.z += aVis.z * uVb.w; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); if (uLage > 1.5) mvPosition.xyz += vN * (uLage - 1.0) * (0.02 - mvPosition.z * 0.0011); vP = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
      if (bort > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
  const mk = (lage, fs, x) => { const m = new THREE.ShaderMaterial({ uniforms: { uVb: U.uVb, uSys: fa, uLage: { value: lage } }, vertexShader: bas, fragmentShader: `varying vec3 vN, vP; varying vec4 vS;\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\n float f = abs(dot(normalize(vN), normalize(vP)));${fs} }`, clipping: true, side: THREE.DoubleSide, ...x }); return m; }, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const M = vis.mtr = [mk(1, " gl_FragColor = vec4(vS.rgb * (0.55 + 0.6 * f) + 0.18 * f * f, 1.0);", {}), mk(0, " gl_FragColor = vec4(vS.rgb * (0.012 + 0.10 * pow(1.0 - f, 3.0)), 1.0);", add), mk(2, " gl_FragColor = vec4(vS.rgb * 0.22 * f, 1.0);", add), mk(4, " gl_FragColor = vec4(vS.rgb * 0.10 * f * f, 1.0);", add)], G = vis.grp = new THREE.Group(); G.name = "vis-inst"; G.userData.noVm = true;
  visModeller().forEach(m => m.meshes.forEach(x => { const a = x.geometry.getAttribute("aVis"); if (!a) return; const har = new Set(); for (let i = 3; i < a.array.length; i += 4) if (a.array[i]) { har.add(1); break; } M.forEach((mt, i) => { if (i !== 1 && !har.size) return; const g = new THREE.BufferGeometry(); ["position", "normal", "aVis"].forEach(k => g.setAttribute(k, x.geometry.getAttribute(k))); g.setIndex(x.geometry.index); const o = new THREE.Mesh(g, mt); o.matrixAutoUpdate = false; o.matrix.copy(x.matrixWorld); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = i === 0 ? 1 : 2 + i; o.userData = { noHit: true, noVm: true, noIfc: true, av: x }; G.add(o); }); }));
  l3.scene.add(G); l3Render(); visSysText();
}
/* Släckta delar ska vara släckta här också: samma indexlista som modellen har just nu. */
function visInstSynk() { if (vis.grp) vis.grp.children.forEach(o => { const i = o.userData.av.geometry.index; if (o.geometry.index !== i) o.geometry.setIndex(i); }); }
/* Systemnamnen i egenskaperna (Revit, MagiCAD) är säkrare än objektnamnen. Läses en gång, i bakgrunden. */
async function visSysText() {
  if (vis.sysLast) return; vis.sysLast = true; let n = 0;
  for (const m of visModeller()) try { const st = await l3pOpen(m, { local: true }); if (!st) continue; const K = await l3pCall(st, { op: "keys" }), L = (Array.isArray(K) ? K : K && K.keys || []).map(k => Array.isArray(k) ? k[0] : k.key || k.k || k).filter(k => typeof k === "string" && !/^a:/.test(k) && /system/i.test(k) && /typ|namn|name|class|beteck|kod|system$/i.test(k)).slice(0, 3); for (const k of L) (await l3pCall(st, { op: "values", key: k })).forEach(([v, gs]) => { if (v && v !== "\u0000") gs.forEach(g => { vis.sysText.set(g, (vis.sysText.get(g) || "") + " " + v); n++; }); }); } catch (e) { console.warn("Systemnamn", e); }
  if (n && vis.on) { visData(); if (vis.inst) { vis.inst = false; visInst(true); } visRita(); }
}

/* ---- 6. Bygget spelas upp ---- */
let visRaf = 0, visForra = 0;
function visSpela(pa) {
  vis.spela = pa; cancelAnimationFrame(visRaf); if (pa) { if (vis.t >= 1) vis.t = 0; visForra = performance.now(); visRaf = requestAnimationFrame(visSteg); } else if (vis.rec) visSpelaIn(false); visByggOm();
}
function visSteg(nu) {
  if (!vis.on || !vis.spela) return; const dt = Math.min(0.1, (nu - visForra) / 1000); visForra = nu; const s = Math.max(14, Math.min(40, 10 + vis.niva.length * 2.2)) / vis.fart; vis.t = Math.min(1, vis.t + dt / s); if (vis.snurra) visSnurr(dt); visByggOm(); l3Render(); if (vis.t >= 1) { if (vis.rec) { vis.slutT = (vis.slutT || 0) + dt; if (vis.slutT < 1.2) { visRaf = requestAnimationFrame(visSteg); return; } vis.slutT = 0; } visSpela(false); return; } visRaf = requestAnimationFrame(visSteg);
}
function visSnurr(dt) { const o = l3.orbit, v = l3.camera.position.clone().sub(o.target), a = dt * 0.12; l3.camera.position.set(o.target.x + v.x * Math.cos(a) - v.y * Math.sin(a), o.target.y + v.x * Math.sin(a) + v.y * Math.cos(a), l3.camera.position.z); o.update(); }
function visByggText() {
  const L = vis.D || []; if (!L.length) return ["", ""]; if (vis.t >= 1) return ["Klart", vis.plan0 ? new Date(vis.plan0.t1).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" }) : `${L.length.toLocaleString("sv-SE")} objekt`];
  if (vis.plan0) { const P = vis.plan0, d = P.t0 + Math.max(0, (vis.t - 0.01) / 0.94) * (P.t1 - P.t0), A = P.A.filter(a => P.d(a.start) <= d && P.d(a.end || a.start) >= d); return [new Date(d).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" }), A.length ? A.slice(0, 2).map(a => a.name).join(", ") + (A.length > 2 ? ` och ${A.length - 2} till` : "") : "Inget pågår"]; }
  const f = vis.fas.filter(x => x.t <= vis.t + 0.02), nu = f[f.length - 1], st = L.filter(o => o.kat === "stomme" && o.t <= vis.t).reduce((m, o) => Math.max(m, o.niva + 1), 0), tk = vis.niva.length > 1 && vis.niva[vis.niva.length - 1].namn === "Tak" ? 1 : 0, um = vis.niva[0].kalla ? 1 : 0, N = Math.max(1, vis.niva.length - tk - um); return [nu ? nu.namn : "Start", st ? `Stommen: våning ${Math.max(1, Math.min(N, st - um))} av ${N}` : "Grunden läggs"];
}
function visByggOm() {
  const r = visEl("visT"); if (!r) return; if (document.activeElement !== r || vis.spela) r.value = Math.round(vis.t * 1000); r.style.setProperty("--v", vis.t * 100 + "%"); const [a, b] = visByggText(); visEl("visFas").innerHTML = `<b>${visEsc(a)}</b><span>${visEsc(b)}</span>`; const p = visEl("visSpel"), ik = vis.spela ? "pause" : "play"; if (p.dataset.ik !== ik) { p.dataset.ik = ik; p.innerHTML = l3nyIkon(ik); p.title = vis.spela ? "Pausa" : "Spela upp bygget"; p.setAttribute("aria-label", p.title); }
  document.querySelectorAll("#visMark [data-vis-fas]").forEach(e => { const f = vis.fas.filter(x => x.t <= vis.t + 0.02); e.classList.toggle("on", vis.t < 1 ? f.length && f[f.length - 1].k === e.dataset.visFas : e.dataset.visFas === "klart"); }); visPrick();
}
function visSpelaIn(pa) {
  if (pa === false) { const r = vis.rec; vis.rec = null; if (r && r.state !== "inactive") r.stop(); const k = document.querySelector('[data-vis="spelin"]'); if (k) k.classList.remove("on"); return; }
  const c = l3.renderer.domElement; if (!c.captureStream || typeof MediaRecorder === "undefined") { l3Status("Webbläsaren kan inte spela in. Prova Chrome eller Edge.", true); return; }
  const typ = ["video/mp4;codecs=avc1.640028", "video/webm;codecs=vp9", "video/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "", B = [], r = vis.rec = new MediaRecorder(c.captureStream(30), { mimeType: typ, videoBitsPerSecond: 12e6 }); r.ondataavailable = e => { if (e.data.size) B.push(e.data); };
  r.onstop = () => { const b = new Blob(B, { type: typ || "video/webm" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `Bygget${/mp4/.test(typ) ? ".mp4" : ".webm"}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); vis.sista = b.size; l3Status("Filmen är sparad."); }; r.start(500); vis.t = 0; vis.slutT = 0; l3Status("Spelar in bygget. Filmen sparas när det är klart."); const k = document.querySelector('[data-vis="spelin"]'); if (k) k.classList.add("on"); visSpela(true);
}

/* ---- 7. Solljus och snitt ---- */
function visSol(pa) { if (pa) { if (!vis.sol && vis.vm0 == null) vis.vm0 = l3vm.mode; if (!l3sun.date) l3sun.date = l3sunToday(); vis.sol = true; l3sunApply(); } else { if (!vis.sol) return; vis.sol = false; clearInterval(vis.solSpel); vis.solSpel = 0; l3sunOff(); const p = visEl("v3AnPanel"); if (p && p.dataset.kind === "sun") p.remove(); if (vis.vm0 && vis.vm0 !== "real") l3vmSet(vis.vm0, true); vis.vm0 = null; } visPrick(); }
const VIS_VAD = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
function visSolText() { const P = l3sun.cur, [la, lo] = l3sunPlace(), rs = l3sunRiseSet(l3sun.date, la, lo); return P && P.el > 0 ? [`Solen står ${Math.round(P.el)}° högt i ${VIS_VAD[Math.round(P.az / 45) % 8]}`, `Upp ${rs.rise != null ? l3sunHm(rs.rise) : "–"}, ned ${rs.set != null ? l3sunHm(rs.set) : "–"}`] : ["Solen är nere", rs.rise != null ? `Upp ${l3sunHm(rs.rise)}, ned ${rs.set != null ? l3sunHm(rs.set) : "–"}` : "Solen går inte upp den här dagen"]; }
function visSolOm() { const r = visEl("visTid"); if (!r) return; r.value = l3sun.min; r.style.setProperty("--v", l3sun.min / 1435 * 100 + "%"); visEl("visKl").textContent = l3sunHm(l3sun.min); const [a, b] = visSolText(); visEl("visSolT").innerHTML = `<b>${a}</b><span>${b}</span>`; }
function visSolSpela() { if (vis.solSpel) { clearInterval(vis.solSpel); vis.solSpel = 0; visRita(); return; } const rs = l3sunRiseSet(l3sun.date, ...l3sunPlace()), u = rs.rise || 0, n = rs.set || 1435; if (l3sun.min < u || l3sun.min >= n - 5) l3sun.min = u; vis.solSpel = setInterval(() => { l3sun.min += 4; if (l3sun.min > n) { clearInterval(vis.solSpel); vis.solSpel = 0; l3sun.min = n; visRita(); } l3sunApply(); visSolOm(); }, 60); visRita(); }
/* Husets egen riktning: den vridning där en rektangel runt allt blir minst. */
function visRiktning() {
  if (vis.riktning) return vis.riktning; const L = visData(), S = L.length > 1500 ? L.filter((_, i) => i % Math.ceil(L.length / 1500) === 0) : L; let b = null;
  for (let g = 0; g < 90; g++) { const c = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; S.forEach(o => { const u = o.x * c + o.y * s, v = -o.x * s + o.y * c; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }); const A = (a1 - a0) * (b1 - b0); if (!b || A < b.A * 0.999) b = { A, c, s, a0, a1, b0, b1 }; }
  if (!b) return null; const langs = b.a1 - b.a0 >= b.b1 - b.b0; vis.riktning = { l: langs ? [b.c, b.s, b.a0, b.a1] : [-b.s, b.c, b.b0, b.b1], t: langs ? [-b.s, b.c, b.b0, b.b1] : [b.c, b.s, b.a0, b.a1] }; return vis.riktning;
}
function visSnitt() {
  l3.clips = l3.clips.filter(c => !c.vis); if (vis.snitt === "av") vis.sidaF = ""; if (vis.on && vis.snitt !== "av") { const R = visRiktning(), b = vis.lada; if (R) { let n, p; if (vis.sidaF !== vis.snitt) { vis.sidaF = vis.snitt; const q = vis.snitt === "langs" ? R.t : R.l, c = l3.camera.position, m = l3.orbit.target; vis.sida = q[0] * (c.x - m.x) + q[1] * (c.y - m.y) > 0 ? -1 : 1; } if (vis.snitt === "vag") { n = new THREE.Vector3(0, 0, -1); p = new THREE.Vector3(0, 0, b.min.z + (b.max.z - b.min.z) * vis.snittV); } else { const q = vis.snitt === "langs" ? R.t : R.l, v = q[2] - 0.5 + (q[3] - q[2] + 1) * vis.snittV; n = new THREE.Vector3(q[0], q[1], 0); p = new THREE.Vector3(q[0] * v, q[1] * v, 0); } if (vis.vand) n.negate(); if (vis.sida < 0 && vis.snitt !== "vag") n.negate(); const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p); l3.clips.push({ plane, base: plane.constant, off: 0, anchor: p, label: "Visualisering", vis: true }); } }
  l3ApplyClips(); visPrick();
}

/* ---- 8. Panelen ---- */
const visKnapp = (d, t, ik, on, x = "") => `<button type="button" class="vis-k ${on ? "on" : ""}" data-vis="${d}" ${x} aria-pressed="${!!on}">${ik ? visIk(ik) : ""}<span>${t}</span></button>`;
const visSeg = (d, L, nu) => `<div class="vis-seg" role="group">${L.map(([v, t]) => `<button type="button" data-vis="${d}" data-v="${v}" class="${v === nu ? "on" : ""}" aria-pressed="${v === nu}">${t}</button>`).join("")}</div>`;
const visRegl = (id, min, max, v, st = 1, namn = "") => `<input type="range" class="vis-r" id="${id}" min="${min}" max="${max}" step="${st}" value="${v}" aria-label="${namn}" style="--v:${(v - min) / (max - min) * 100}%">`;
const visTomt = (t, s) => `<div class="vis-tomt"><b>${t}</b><span>${s}</span></div>`;
const VIS_SIDA = {
  bygg() {
    const L = visData(); if (!L.length) return visTomt("Ingen modell är öppen", "Öppna en modell i 3D, så kan bygget spelas upp här."); const P = visTidplan();
    return `<div class="vis-rad"><button type="button" class="vis-spel" id="visSpel" data-vis="spela"></button><div class="vis-tidl">${visRegl("visT", 0, 1000, Math.round(vis.t * 1000), 1, "Hur långt bygget har kommit")}<div id="visMark">${vis.plan0 ? "" : [...vis.fas, { k: "klart", namn: "Klart", t: 1 }].map(f => { return `<button type="button" data-vis="fas" data-vis-fas="${f.k}" data-t="${f.t}">${f.namn}</button>`; }).join("")}</div></div><div id="visFas"></div></div>
      <div class="vis-rad vis-fot">${P ? `<label class="vis-f">Ordning<select data-vis-in="kalla"><option value="auto" ${vis.kalla === "auto" ? "selected" : ""}>Nerifrån och upp</option><option value="plan" ${vis.kalla === "plan" ? "selected" : ""}>Efter tidplanen</option></select></label>` : ""}<span class="vis-et">Fart</span>${visSeg("fart", [[0.5, "Lugn"], [1, "Normal"], [2, "Snabb"]], vis.fart)}${visKnapp("snurra", "Kameran går runt", "refresh", vis.snurra)}${visKnapp("spelin", "Spela in som film", "record", !!vis.rec)}</div>`;
  },
  lager() {
    if (!visModeller().length) return visTomt("Ingen modell är öppen", "Öppna en modell i 3D, så syns lagren här."); const G = l3nlGrupper(), P = typeof placements !== "undefined" && placements.length, pd = P && placements.every(p => l3.hidden.has(p.id));
    return `<div class="vis-chips">${P ? `<button type="button" class="vis-c ${pd ? "" : "on"}" data-vis="placerat" aria-pressed="${!pd}">${l3nyIkon(pd ? "eyeoff" : "eye")}<span>Etablering</span><em>${P}</em></button>` : ""}${G.map((g, i) => `<button type="button" class="vis-c ${g.s < g.ris.length ? "on" : ""}" data-vis="lag" data-i="${i}" aria-pressed="${g.s < g.ris.length}">${l3nyIkon(g.s < g.ris.length ? "eye" : "eyeoff")}<span>${visEsc(g.k)}</span><em>${g.ris.length}</em></button>`).join("")}</div><div class="vis-rad vis-fot">${visKnapp("tandallt", "Tänd allt", "eye")}<span class="vis-tip">Samma lager som i 3D. Det du släcker här är släckt där också.</span></div>`;
  },
  plan() {
    const L = visData(); if (!L.length) return visTomt("Ingen modell är öppen", "Öppna en modell i 3D, så hittas våningarna."); const a = vis.niva.map((_, i) => L.filter(o => o.niva === i).length);
    return `<div class="vis-chips"><button type="button" class="vis-c vis-v ${vis.plan < 0 ? "on" : ""}" data-vis="plan" data-i="-1" aria-pressed="${vis.plan < 0}"><span>Hela huset</span></button>${vis.niva.map((n, i) => a[i] ? `<button type="button" class="vis-c vis-v ${vis.plan === i ? "on" : ""}" data-vis="plan" data-i="${i}" aria-pressed="${vis.plan === i}"><span>${visEsc(n.namn)}</span></button>` : "").join("")}</div>
      <div class="vis-rad vis-fot"><label class="vis-l ${vis.plan < 0 ? "av" : ""}"><span>Lyft bort det ovanför</span>${visRegl("visLyft", 0, 100, Math.round(vis.lyft * 100), 1, "Lyft bort det ovanför")}</label><label class="vis-l"><span>Dra isär våningarna</span>${visRegl("visDela", 0, 100, Math.round(vis.dela * 100), 1, "Dra isär våningarna")}</label>${visKnapp("gain", vis.plan < 0 ? "Gå in" : "Gå in på " + visEsc(vis.niva[vis.plan].namn), "user")}${visKnapp("sprang", "Spräng isär markerat", "maximize")}</div>`;
  },
  inst() {
    visData(); const A = vis.sysAntal || []; if (!A.some(x => x)) return visTomt("Inga installationer hittades", "Rör, kanaler, kabelstegar och liknande känns igen på typ, namn och lager. Öppna installationsmodellen i 3D så syns de här.");
    return `<div class="vis-chips">${VIS_SYS.map(([k, n, f], i) => A[i] ? `<button type="button" class="vis-c vis-s vis-chip ${vis.av.has(k) ? "" : "on"}" style="--f:${f}" data-vis="sys" data-k="${k}" aria-pressed="${!vis.av.has(k)}" title="Tänd eller släck. Dubbelklicka för att bara visa ${visEsc(n)}."><i></i><span>${n}</span><em>${A[i]}</em></button>` : "").join("")}</div><div class="vis-rad vis-fot">${visKnapp("sysalla", "Alla system", "eye")}${visKnapp("lys", "Mörk bild", "", vis.inst)}</div>`;
  },
  sol() {
    if (!l3sun.date) l3sun.date = l3sunToday(); const y = l3sun.date.slice(0, 4), md = l3sun.date.slice(5), D = [["12-21", "21 december"], ["03-21", "21 mars"], ["06-21", "21 juni"]];
    return `<div class="vis-rad"><button type="button" class="vis-spel" data-vis="solspela" title="${vis.solSpel ? "Pausa" : "Spela upp dagen"}" aria-label="${vis.solSpel ? "Pausa" : "Spela upp dagen"}">${l3nyIkon(vis.solSpel ? "pause" : "play")}</button><div class="vis-tidl">${visRegl("visTid", 0, 1435, l3sun.min, 5, "Klockslag")}<div class="vis-kl">${[0, 6, 12, 18, 24].map(h => `<i style="left:${h / 24 * 100}%">${String(h).padStart(2, "0")}</i>`).join("")}</div></div><b id="visKl">${l3sunHm(l3sun.min)}</b><div id="visSolT"></div></div>
      <div class="vis-rad vis-fot">${visSeg("soldag", D, md)}<label class="vis-f"><input type="date" data-vis-in="soldat" value="${visEsc(l3sun.date)}" aria-label="Annat datum"></label>${visKnapp("solbana", "Visa solens bana", "", l3sun.path)}${visKnapp("solstudie", "Soltimmar och mer…", "sliders")}</div>`;
  },
  snitt() {
    if (!visModeller().length) return visTomt("Ingen modell är öppen", "Öppna en modell i 3D för att skära igenom den.");
    return `<div class="vis-rad">${visSeg("snitt", [["av", "Inget"], ["langs", "Längs huset"], ["tvars", "Tvärs huset"], ["vag", "Vågrätt"]], vis.snitt)}<label class="vis-l vis-bred ${vis.snitt === "av" ? "av" : ""}"><span>Läge</span>${visRegl("visSnR", 0, 1000, Math.round(vis.snittV * 1000), 1, "Snittets läge")}</label>${visKnapp("vand", "Vänd", "swap", vis.vand, vis.snitt === "av" ? "disabled" : "")}</div>`;
  },
  utrym() { return vuSida(); },
  utse() { return `<div id="visUtse" class="vis-utse"></div>`; },
  film() {
    const r = typeof l3rv !== "undefined" && l3rv.on, latt = typeof lowMemDevice !== "undefined" && lowMemDevice;
    return `<div class="vis-grupper"><section><h4>Rendering</h4><div>${r ? "" : visKnapp("ren", "Rendera…", "camera", false, 'data-v="bild"')}${r ? visKnapp("renav", "Avsluta rendering", "x") : ""}<span class="vis-tip">${r ? "Bild, material, mark, väder och film ställs in till höger." : "Verklighetstrogen bild med material, mark, himmel och väder."}</span></div></section><section><h4>Film av tidplanen</h4><div>${visKnapp("tidsl", "Tidslinje", "calendar", l3fsOn())}${visKnapp("filminst", "Inställningar", "settings", vis.sidof)}</div></section>${typeof l3brOpen === "function" && !latt ? `<section><h4>Genomgång</h4><div>${visKnapp("vecka", "Veckans arbete", "target")}</div></section>` : ""}</div>`;
  }
};
function visPrick() { const p = { bygg: vis.t < 1, plan: (vis.plan >= 0 && vis.lyft > 0) || vis.dela > 0, inst: vis.inst, sol: vis.sol, snitt: vis.snitt !== "av", utrym: vu.on && vuHarL() }; document.querySelectorAll("#visPanel [data-vis-flik]").forEach(b => b.classList.toggle("anv", !!p[b.dataset.visFlik])); const a = visEl("visAter"); if (a) a.hidden = !Object.values(p).some(Boolean); }
function visRita() {
  const P = visEl("visPanel"); if (!P) return; const h0 = P.offsetHeight; P.classList.toggle("min", vis.min); P.querySelectorAll("[data-vis-flik]").forEach(b => { const v = b.dataset.visFlik === vis.flik; b.setAttribute("aria-selected", v); }); const mb = P.querySelector('[data-vis="min"]'); mb.title = vis.min ? "Fäll ut panelen" : "Fäll ihop panelen"; mb.setAttribute("aria-label", mb.title); mb.setAttribute("aria-expanded", !vis.min);
  const K = visEl("visKropp"), ut = visEl("visUtse"); if (ut) visUtseTill(null); K.innerHTML = VIS_SIDA[vis.flik](); if (vis.flik === "utse") { visUtseTill(visEl("visUtse")); visEl("visUtse").insertAdjacentHTML("beforeend", visMarkRad()); } if (vis.flik === "bygg") { visMarken(); visByggOm(); } if (vis.flik === "sol") visSolOm(); if (vis.flik === "utrym") { vuKurva(); vuTidOm(); } visPrick(); if (P.offsetHeight !== h0) l3n4Mat();
}
/* Visningsläge, bakgrund, linjer och djup: samma reglage som förut låg i Visa-menyn, flyttade hit. */
const visMarkRad = () => `<section data-g="mark"><h4>Mark</h4><div><label class="v3-lay-sw-row"><span>Visa markyta</span><span class="v3-lay-sw"><input type="checkbox" role="switch" data-vis-in="mark" ${l3Prefs().visMark !== false ? "checked" : ""}><i></i></span></label></div></section>`;
const VIS_FLYTT = ["Visningsläge", "Bakgrund", "Djup", "Linjer"];
function visUtseTill(mal) {
  if (typeof l3shEnhance === "function") l3shEnhance(); const kropp = document.getElementById("v3ShBody"); let L = visEl("visLager"); if (!L) { L = document.createElement("div"); L.id = "visLager"; L.hidden = true; visEl("view3d").appendChild(L); }
  VIS_FLYTT.forEach(n => { const s = kropp && kropp.querySelector(`.sh-sec[data-sec="${n}"]`); if (s) { let g = L.querySelector(`[data-g="${n}"]`); if (!g) { g = document.createElement("section"); g.dataset.g = n; g.innerHTML = `<h4>${n}</h4><div></div>`; L.appendChild(g); } g.lastElementChild.replaceChildren(...s.querySelector(".sh-b").childNodes); s.remove(); } });
  const PF = l3Prefs(), bg = visEl("v3BgGrad"); if (bg) { bg.checked = !!PF.bgGrad; if (PF.bgColor) visEl("v3BgCol").value = PF.bgColor; if (PF.bgColor2) visEl("v3BgCol2").value = PF.bgColor2; visEl("v3BgCol2").classList.toggle("hidden", !PF.bgGrad); visEl("v3BgGrRow").classList.toggle("hidden", !PF.bgGrad); } const till = mal || L; VIS_FLYTT.forEach(n => { const g = document.querySelector(`#visPanel [data-g="${n}"], #visLager [data-g="${n}"]`); if (g) till.appendChild(g); });
}
function visBygg() {
  let P = visEl("visPanel"); if (P && P.isConnected) return P; const w = l3n4Mitt(); if (!w) return null; P = document.createElement("div"); P.id = "visPanel"; P.setAttribute("data-noicon", ""); P.setAttribute("aria-label", "Visualisering");
  P.innerHTML = `<div class="vis-top"><div class="vis-flikar" role="tablist">${VIS_FLIK.map(([k, n, i]) => `<button type="button" role="tab" data-vis-flik="${k}">${visIk(i)}<span>${n}</span></button>`).join("")}</div><button type="button" id="visAter" class="vis-ater" data-vis="ater" hidden>Återställ</button><button type="button" class="vis-min" data-vis="min">${'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'}</button></div><div id="visKropp"></div>`;
  w.appendChild(P); ["pointerdown", "wheel", "contextmenu", "dblclick", "keydown"].forEach(t => P.addEventListener(t, e => { if (t !== "keydown" || e.key !== "Escape") e.stopPropagation(); })); P.addEventListener("click", visKlick); P.addEventListener("input", visIn); P.addEventListener("change", visAndra); P.addEventListener("dblclick", e => { const b = e.target.closest('[data-vis="sys"]'); if (b) { vis.av = new Set(VIS_SYS.map(s => s[0]).filter(k => k !== b.dataset.k)); visSysFarg(); visRita(); } }); return P;
}
function visSysFarg() { if (vis.fargU) VIS_SYS.forEach((s, i) => { vis.fargU.value[i].w = vis.av.has(s[0]) ? 0 : 1; }); l3Render(); }
function visFlik(k) {
  const f0 = vis.flik; vis.flik = k; vis.min = false; if (f0 === "inst" && k !== "inst") visInst(false); if (k !== "utrym") vuPa(false); if (k === "inst") { visData(); if ((vis.sysAntal || []).some(x => x)) { if (vis.t < 1) { visSpela(false); vis.t = 1; } visInst(true); } } if (k === "sol") visSol(true); if (k === "utrym") vuPa(true); if (k === "plan" && l3b.models.length && !vis.vanLast) { vis.vanLast = true; l3nlVaningar().then(() => { if (vis.on) { visData(); if (vis.flik === "plan") visRita(); } }).catch(() => {}); }
  visRita(); const b = document.querySelector(`#visPanel [data-vis-flik="${k}"]`); if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "center" });
}
function visTona(fn, ms = 550) { cancelAnimationFrame(vis.ton); const t0 = performance.now(), s = () => { const p = Math.min(1, (performance.now() - t0) / ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; fn(e); l3Render(); if (p < 1 && vis.on) vis.ton = requestAnimationFrame(s); }; s(); }
function visAterstall() { if (vu.on) { if (vuHarL()) vuKlickPanel("vurensa", { dataset: {} }); return; } visSpela(false); vis.t = 1; vis.plan = -1; vis.lyft = 1; vis.dela = 0; visSol(false); vis.snitt = "av"; vis.vand = false; vis.snittV = 0.5; visSnitt(); if (vis.flik !== "inst") visInst(false); else { vis.av.clear(); visSysFarg(); } visRita(); l3Render(); }
function visKlick(e) {
  const f = e.target.closest("[data-vis-flik]"); if (f) { visFlik(f.dataset.visFlik); return; } const b = e.target.closest("[data-vis]"); if (!b || b.disabled) return; const k = b.dataset.vis, v = b.dataset.v;
  if (/^vu/.test(k)) { vuKlickPanel(k, b); return; } if (k === "min") { vis.min = !vis.min; visRita(); } else if (k === "ater") visAterstall(); else if (k === "spela") visSpela(!vis.spela); else if (k === "fart") { vis.fart = +v; visRita(); } else if (k === "snurra") { vis.snurra = !vis.snurra; visRita(); } else if (k === "spelin") { if (vis.rec) visSpela(false); else visSpelaIn(); }
  else if (k === "fas") { visSpela(false); const i = vis.fas.findIndex(x => x.k === b.dataset.visFas), a = vis.t, m = i < 0 ? 1 : i + 1 < vis.fas.length ? Math.max(vis.fas[i].t + 0.03, vis.fas[i + 1].t) : 0.9; visTona(p => { vis.t = p >= 1 ? m : a + (m - a) * p; visByggOm(); }, 900); }
  else if (k === "lag") { const g = l3nlGrupper()[+b.dataset.i]; if (g) l3nlSatt(g.ris, g.s >= g.ris.length); visRita(); } else if (k === "placerat") { const pa = placements.every(p => l3.hidden.has(p.id)); l3lSetIdsVisible(placements.map(p => p.id), pa); l3UpdateHidden(); l3Render(); visRita(); } else if (k === "tandallt") { l3ShowAll(); visRita(); }
  else if (k === "plan") { const i = +b.dataset.i; visTill(i); } else if (k === "gain") visGaIn(); else if (k === "sprang") l3xStart();
  else if (k === "sys") { clearTimeout(vis.kt); const s = b.dataset.k; vis.av.has(s) ? vis.av.delete(s) : vis.av.add(s); visSysFarg(); b.classList.toggle("on", !vis.av.has(s)); b.setAttribute("aria-pressed", !vis.av.has(s)); } else if (k === "sysalla") { vis.av.clear(); visSysFarg(); visRita(); } else if (k === "lys") { visInst(!vis.inst); visRita(); }
  else if (k === "solspela") visSolSpela(); else if (k === "soldag") { l3sun.date = l3sun.date.slice(0, 5) + v; visSol(true); visRita(); } else if (k === "solbana") { l3sun.path = !l3sun.path; visSol(true); visRita(); } else if (k === "solstudie") { vis.sol = true; l3sunOpen(); visHoger(); }
  else if (k === "snitt") { vis.snitt = v; visSnitt(); visRita(); } else if (k === "vand") { vis.vand = !vis.vand; visSnitt(); visRita(); }
  else if (k === "ren") { if (typeof lowMemDevice !== "undefined" && lowMemDevice) { if (!visEl("v3Render")) l3rnOpen(); } else { if (!l3rv.on) l3rvToggle(true); if (!visEl("v3Render")) l3rnOpen(); } if (visEl("v3Render")) l3rnTab(v); visHoger(); visRita(); } else if (k === "renav") { l3rnBtnClick(); visHoger(); visRita(); }
  else if (k === "tidsl") { l3fsToggle(); setTimeout(visRita, 60); } else if (k === "filminst") visFilmsida(!vis.sidof); else if (k === "vecka") l3brOpen();
}
function visTill(i) { const f = vis.plan; if (i < 0) { if (f < 0) return; const a = vis.lyft; visTona(p => { vis.lyft = a * (1 - p); if (p >= 1) { vis.plan = -1; vis.lyft = 1; visRita(); } }); return; } if (f < 0) { vis.plan = i; vis.lyft = 0; visRita(); visTona(p => { vis.lyft = p; const r = visEl("visLyft"); if (r) { r.value = Math.round(p * 100); r.style.setProperty("--v", p * 100 + "%"); } }, 800); return; } vis.plan = i; vis.lyft = 1; visRita(); l3Render(); }
function visGaIn() {
  const i = vis.plan >= 0 ? vis.plan : vis.niva[0].kalla ? Math.min(1, vis.niva.length - 1) : 0; visData(); const z = vis.niva[i].z, R = visRiktning(), rc = new THREE.Raycaster(), Y = l3Surfaces(), upp = new THREE.Vector3(0, 0, -1); rc.firstHitOnly = true; let bast = null; const tid = performance.now();
  const lag = vis.plan, ly = vis.lyft; for (let a = 1; a < 12 && performance.now() - tid < 900; a++) for (let c = 1; c < 6; c++) { const u = R.l[2] + (R.l[3] - R.l[2]) * a / 12, v = R.t[2] + (R.t[3] - R.t[2]) * c / 6, x = R.l[0] * u + R.t[0] * v, y = R.l[1] * u + R.t[1] * v; rc.set(new THREE.Vector3(x, y, z + 1.3), upp); rc.far = 1.7; const g = rc.intersectObjects(Y, true)[0]; if (!g || Math.abs(g.point.z - z) > 0.35) continue; let d = 6, r0 = 0, fri = 0; rc.far = 12; for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4; rc.set(new THREE.Vector3(x, y, z + 1.3), new THREE.Vector3(Math.cos(w), Math.sin(w), 0)); const h = rc.intersectObjects(Y, true)[0], q = h ? h.distance : 12; d = Math.min(d, q); if (q > fri) { fri = q; r0 = w; } } const p = Math.min(d, 1.6) + fri * 0.12; if (!bast || p > bast.p) bast = { p, x, y, w: r0 }; }
  if (!bast) { l3Status("Det finns inget golv att stå på här. Välj en annan våning.", true); return; }
  vis.fore = { plan: lag, lyft: ly, dela: vis.dela, kam: l3.camera.position.clone(), mal: l3.orbit.target.clone() }; vis.plan = -1; vis.dela = 0; visRita(); l3.camera.position.set(bast.x, bast.y, z + 1.7); l3.camera.lookAt(bast.x + Math.cos(bast.w), bast.y + Math.sin(bast.w), z + 1.7); l3.camera.updateMatrixWorld(); l3wEnter(new THREE.Vector3(bast.x, bast.y, z + 0.02));
}
/* Marken: en enkel yta som grunden försvinner ner i, när det inte finns någon ritning eller terräng tänd. Den är genomskinlig medan grunden byggs. */
function visMark() {
  const har = (l3.planMesh && l3.planMesh.visible) || (typeof l3pc !== "undefined" && l3pc.clouds.some(c => c.visible)), pa = vis.on && l3Prefs().visMark !== false && !har && !visEl("v3Render") && !(typeof l3rv !== "undefined" && l3rv.on) && !!(vis.D && vis.D.length); let m = vis.markM;
  if (!pa) { if (m) m.visible = false; if (l3vm.groundMesh && vis.skZ != null) { l3vm.groundMesh.position.z = vis.skZ; vis.skZ = null; } return; }
  if (!m) { m = vis.markM = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(0xe4e2dc) }, a: { value: 1 } }, vertexShader: "varying vec2 v;\nvoid main(){ v = position.xy; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n}", fragmentShader: "uniform vec3 c; uniform float a; varying vec2 v;\nvoid main(){  gl_FragColor = vec4(c, a * (1.0 - smoothstep(0.35, 1.0, length(v)))); }", transparent: true, side: THREE.DoubleSide })); m.raycast = () => {}; m.userData = { noHit: true, noVm: true, noIfc: true }; m.renderOrder = -2; }
  if (!m.parent) l3.scene.add(m); const b = vis.lada, n = vis.niva.find(x => !x.kalla) || vis.niva[0], z = n.z - 0.12, R = Math.max(40, Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y) * 1.5), f = vis.fas.find(x => x.k === "stomme"), g = vis.fas.some(x => x.k === "grund") && vis.t < 1 && f ? Math.max(0, Math.min(1, (vis.t - f.t) / 0.05)) : 1, ny = l3.camera.position.z > z;
  m.visible = !vis.inst && ny; m.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, z); m.scale.set(R, R, 1); m.material.uniforms.a.value = 0.25 + 0.75 * g; m.material.depthWrite = g >= 1; const G = l3vm.groundMesh; if (G && G.visible) { if (vis.skZ == null) vis.skZ = G.position.z; G.position.z = z + 0.02; }
}
function visIn(e) {
  const t = e.target; if (t.type === "range" && t.classList.contains("vis-r")) t.style.setProperty("--v", (t.value - t.min) / (t.max - t.min) * 100 + "%");
  if (t.id === "vuT") { if (vu.spela) vuSpela(false); vu.T = Math.min(vu.tid, +t.value / 1000 * vuMax()); vu.nyT = true; vuTidOm(); l3Render(); } else if (t.id === "visT") { if (vis.spela) visSpela(false); vis.t = +t.value / 1000; visByggOm(); l3Render(); } else if (t.id === "visLyft") { cancelAnimationFrame(vis.ton); vis.lyft = +t.value / 100; visPrick(); l3Render(); } else if (t.id === "visDela") { vis.dela = +t.value / 100; visPrick(); l3Render(); } else if (t.id === "visTid") { l3sun.min = +t.value; vis.sol = true; l3sunApply(); visSolOm(); } else if (t.id === "visSnR") { vis.snittV = +t.value / 1000; visSnitt(); }
}
function visAndra(e) { const k = e.target.dataset.visIn; if (/^vu/.test(k || "")) { vuAndraPanel(k, e.target); return; } if (k === "mark") { l3SetPref("visMark", e.target.checked); l3Render(); return; } if (k === "kalla") { visSpela(false); vis.kalla = e.target.value; visData(true); visRita(); l3Render(); } else if (k === "soldat" && e.target.value) { l3sun.date = e.target.value; visSol(true); visRita(); } }
/* Filmens inställningar ligger kvar på sin sida i vänstermenyn, som bara syns när man ber om den. */
function visFilmsida(pa) { if (pa && !vis.sidof) vis.palF = l3Prefs().palTab; const stang = !pa && vis.sidof; vis.sidof = pa; document.body.classList.toggle("vis-sido", pa); if (pa) { const p = visEl("v3Pal"); if (p) p.classList.remove("hidden"); l3n4.sida = "film"; l3PalTab("plan"); } else if (l3n4.sida === "film") { l3n4.sida = ""; } if (stang) { l3n4.sida = ""; l3PalTab(vis.palF && vis.palF !== "list" ? vis.palF : "layers"); } visRita(); l3n4Mat(); }
/* Högerpanelen syns bara när något ligger i den. */
function visHoger() { if (!vis.on) return; const d = document.querySelector("#v3Dock .v3-dock-body"), har = !!d && [...d.children].some(c => c.id !== "v3MuOv" && !c.classList.contains("hidden") && !c.hidden && c.childElementCount); if (document.body.classList.contains("vis-hog") !== har) { document.body.classList.toggle("vis-hog", har); l3n4Mat(); [60, 350].forEach(ms => setTimeout(() => { if (l3 && !(typeof l3rv !== "undefined" && l3rv.on)) l3Render(); }, ms)); /* ytan byter storlek och måste ritas om */ } }

/* ---- 9. In och ut ur fliken ---- */
/* Flytthandtaget hör till 3D: det fäster inte medan fliken är öppen. */
function visHandtag() { const g = l3.gizmo; if (!g || g.visVakt) return; g.visVakt = true; const f = g.attach; g.attach = o => { if (vis.on) return g; return f(o); }; }
function visPa(pa, flik) {
  pa = !!pa; if (pa === vis.on) { if (pa && flik) visFlik(flik); return; }
  if (pa) {
    if (typeof l3 === "undefined" || !l3 || !l3.renderer) return; vis.on = true; document.body.classList.add("v3-vis"); if (l3.tool !== "select") l3SetTool("select"); l3HideMenus(); visHandtag(); if (typeof l3bm !== "undefined" && l3bm.session) l3bmCancel(); if (l3.sel.size) l3SelectIds([]); if (l3.gizmo) l3.gizmo.detach(); vis.vanLast = false; visBygg(); visData(); if (l3pl.dock) { l3plDockToggle(false); vis.gantt = true; } vis.t = 1; vis.plan = -1; vis.lyft = 1; vis.dela = 0; vis.snitt = "av"; visFlik(flik || "bygg"); vis.koll = setInterval(visHoger, 300); visHoger(); l3n4Mat();
  } else {
    if (typeof l3w !== "undefined" && l3w.on) l3wExit(true); visFilmsida(false); vuPa(false); visAterstall(); visInst(false); if (typeof l3rv !== "undefined" && (l3rv.on || visEl("v3Render"))) { l3rv.on ? l3rnBtnClick() : visEl("v3Render").remove(); } if (l3fsOn()) l3fsToggle(false); visUtseTill(null); vis.on = false; clearInterval(vis.koll); visSlapp(); if (vis.markM) l3.scene.remove(vis.markM); if (l3vm.groundMesh && vis.skZ != null) { l3vm.groundMesh.position.z = vis.skZ; vis.skZ = null; } const P = visEl("visPanel"); if (P) P.remove(); document.body.classList.remove("v3-vis", "vis-hog", "vis-mork"); if (vis.gantt) { vis.gantt = false; l3plDockToggle(true); } l3n4Mat(); l3Render();
  }
  if (typeof skFlikar === "function") skFlikar();
}
const visNyUi = () => typeof l3ny !== "undefined" && l3ny.on;
(function visStart() {
  const start = () => {
    if (typeof l3nlOm !== "function") return;
    l3nlOm("l3vmFrame", (f, a) => { const r = f.apply(null, a); if (vis.on) { try { visRam(); visInstSynk(); } catch (e) { console.warn("Visualisering", e); } } return r; });
    l3nlOm("close3d", (f, a) => { if (vis.on) visPa(false); return f.apply(null, a); });
    /* Det som flyttat hit öppnas här, även från sökrutan och kortkommandon. */
    /* Renderingen får gräs i marknivå om ingen mark är vald, så att huset står på något och skuggan har något att falla på. */
    l3nlOm("l3rmBegin", (f, a) => { const d = vis.on && l3Prefs().visMark !== false && l3rmData(), n = d && !d.ground.base && !(l3.planMesh && l3.planMesh.visible) && vis.D && vis.D.length && (vis.niva.find(x => !x.kalla) || vis.niva[0]); if (!n) return f.apply(null, a); d.ground.base = { mat: "gras", s: 1, r: 0, tint: "#a79f98", z: n.z - 0.12 + l3.O[2] }; try { return f.apply(null, a); } finally { d.ground.base = null; } });
    l3nlOm("l3bmStart", (f, a) => vis.on && !(a[0] && a[0].crane) ? l3Status("Byt till 3D för att flytta och kopiera.") : f.apply(null, a));
    l3nlOm("l3anPanelSun", (f, a) => { const el = f.apply(null, a); if (vis.on && el) { const h = el.querySelector(".v3-dock-t, h3, b"); el.classList.add("vis-solp"); const x = el.querySelector("[data-an-x]"); if (x) x.onclick = () => { el.remove(); visRita(); }; } return el; });
    l3nlOm("l3sunApply", (f, a) => { const r = f.apply(null, a), s = l3vmSun(); if (vis.on && s) s.intensity *= 0.62; return r; });
    l3nlOm("l3wHud", (f, a) => { const r = f.apply(null, a); if (vis.on) l3n4Mat(); return r; });
    const hit = (n, flik) => l3nlOm(n, (f, a) => { if (visNyUi() && !vis.on && l3 && l3.renderer) { visPa(true, flik); if (n === "l3sunStart") return; } return f.apply(null, a); });
    hit("l3sunStart", "sol"); hit("l3rnBtnClick", "film"); hit("l3brOpen", "film"); hit("l3xStart", "plan"); l3nlOm("l3fsToggle", (f, a) => { if (visNyUi() && !vis.on && l3 && l3.renderer && (a.length ? a[0] : !l3fsOn())) visPa(true, "film"); return f.apply(null, a); });
    /* Menyerna i 3D: det som flyttat försvinner därifrån. */
    const BORT = /^(Solstudie|Rendera bild eller film…|Spränga isär…)$/; l3nlOm("l3muRender", (f, a) => { if (visNyUi() && a[0] && a[0].items) a[0] = { ...a[0], items: a[0].items.filter(i => !(i.t && BORT.test(i.t))) }; return f.apply(null, a); });
    l3nlOm("l3SetTool", (f, a) => { if (vis.on && a[0] && !/^(select)$/.test(a[0])) { l3Status("Byt till 3D för att rita, mäta och ändra."); return; } return f.apply(null, a); });
    l3nlOm("l3wExit", (f, a) => { const r = f.apply(null, a), F = vis.fore; if (F && vis.on) { vis.fore = null; vis.plan = F.plan; vis.lyft = F.lyft; vis.dela = F.dela; l3.camera.position.copy(F.kam); l3.orbit.target.copy(F.mal); l3.orbit.update(); visRita(); l3Render(); } return r; });
    l3nlOm("l3muPillState", (f, a) => vis.on ? (l3.clipPick ? f.apply(null, a) : null) : f.apply(null, a)); l3nlOm("l3slKey", (f, a) => vis.on ? "" : f.apply(null, a));
    l3nlOm("l3OpenCtx", (f, a) => vis.on ? visMeny(...a) : f.apply(null, a));
    const t = setInterval(() => { if (visNyUi() && visEl("v3ShBody") && VIS_FLYTT.some(n => visEl("v3ShBody").querySelector(`.sh-sec[data-sec="${n}"]`))) visUtseTill(visEl("visUtse")); }, 1500); setTimeout(() => clearInterval(t), 9e5);
    if (new URLSearchParams(location.search).get("start") === "vis") { const v = setInterval(() => { if (typeof l3 !== "undefined" && l3 && l3.renderer && document.body.classList.contains("v3-open")) { clearInterval(v); setTimeout(() => visPa(true), 300); } }, 200); setTimeout(() => clearInterval(v), 9e4); }
  };
  if (document.readyState === "complete") setTimeout(start, 0); else window.addEventListener("load", () => setTimeout(start, 0));
})();
/* Högerklick i Visualisering: bara det som gäller här. */
function visMeny(x, y, e) {
  l3HideMenus(); if (vu.on || vis.inst || visAktiv()) { const L = [["Visa hela modellen", () => l3Frame(true), { ic: "maximize", kbd: "Home" }], ["Återställ", visAterstall, { ic: "undo" }]]; l3Pop(x, y, L, "Visualisering"); return; }
  const hit = l3Ray(e, l3Surfaces())[0], ent = hit && typeof l3bsFromHit === "function" ? l3bsFromHit(hit) : null; if (ent) { const key = l3bsKey(ent.mesh, ent.ri); if (!l3bs.sel.some(s => s.key === key)) l3bsTap(hit, false); }
  const n = l3bs.sel.length; l3Pop(x, y, l3nmGrupper(ent ? [["Zooma hit", () => l3View("sel"), { ic: "target", kbd: "F" }], ["Dölj", () => { l3bsHide(); visRita(); }, { ic: "eyeoff", kbd: "H" }], ["Visa bara det här", () => { l3bsIsolate(); visRita(); }, { ic: "eye", kbd: "I" }], n > 1 ? ["Spräng isär", () => l3xStart(), { ic: "maximize" }] : null] : [], [hit ? ["Gå runt härifrån", () => l3wEnter(hit.point.clone()), { ic: "user" }] : null], [["Visa hela modellen", () => l3Frame(true), { ic: "maximize", kbd: "Home" }], l3nmDolt() ? ["Visa alla dolda", () => { l3ShowAll(); visRita(); }, { ic: "eye", kbd: "U" }] : null]), ent ? (n > 1 ? `${n} byggnadsdelar` : (ent.mesh.userData.l3b.ranges[ent.ri] || {}).name || "Byggnadsdel") : "Visualisering");
}
