/* 3D-editorn: spara ett läge för de rörliga delarna och kör dit (Victor 2026-12-22: "spara en inställning och sedan se modellen köra dit, som en simulering").
   – Egna lägen ligger på placeringen: p.rlagen = [{ namn, varden }], samma form som riggens färdiga lägen (rig.lagen). Alla leder utom de med folj sparas.
   – Körningen räknar mellan ledernas värden och ritar varje bild med riggBerakna. Ett steg tar största skillnaden / fart (9 grader/s, 0,8 m/s),
     minst 1 och högst 12 s, delat med tempot. Alla leder börjar och slutar samtidigt, med mjuk start och stopp. Vallistor växlar direkt.
   – Medan den kör är placeringen orörd (bilden ritas ur en kopia). När den är klar eller stoppas sparas ställningen, som ett steg i ångra.
   – Flera markerade objekt med rörliga delar kör samtidigt. Kameran kan följa slangens ände, kroken eller skopan. */

const L3RK_TEMPO = [[0, "Direkt"], [0.5, "Långsamt"], [1, "Normalt"], [2.5, "Snabbt"]], L3RK_PAUS = 500;
const l3rk = { jobb: new Set(), raf: 0, panel: 0 };

const l3rkTempo = () => { const t = Number(l3Prefs().rkTempo ?? 1); return L3RK_TEMPO.some(x => x[0] === t) ? t : 1; };
const l3rkEgna = p => (Array.isArray(p.rlagen) ? p.rlagen : []);
const l3rkKors = id => [...l3rk.jobb].some(j => j.delar.some(d => d.id === id && !d.klar));

/* ---- Räkna --------------------------------------------------------------------------------------------------------------------- */
/* Målet för varje led: lägets värde, annars v0. fran = värdena den står i. */
function l3rkMal(rig, varden, fran) {
  const ut = {};
  rig.leder.forEach(l => {
    if (l.folj) return;
    const x = varden && varden[l.id]; let v = x !== undefined && x !== null && isFinite(x) ? Number(x) : l.v0;
    if (l.id === "slew") { v = placeKranSlew({ slew: v }); if (v === -180 && fran.slew > 0) v = 180; }   // ±180 är samma håll: ta det närmaste
    else v = Math.max(l.min ?? -Infinity, Math.min(l.max ?? Infinity, v));
    ut[l.id] = l.typ === "val" ? Math.round(v) : v;
  });
  return ut;
}
/* Stegets tid i ms. */
function l3rkTid(rig, fran, till, tempo) {
  if (!tempo) return 0;
  const t = Math.max(0, ...rig.leder.filter(l => l.id in till && l.typ !== "val").map(l => Math.abs(till[l.id] - fran[l.id]) / (l.typ === "vrid" ? 9 : 0.8)));
  return t < 1e-6 ? 0 : Math.max(1, Math.min(12, t)) / tempo * 1000;
}
function l3rkMellan(rig, fran, till, u) {
  const s = u * u * (3 - 2 * u), ut = {};
  rig.leder.forEach(l => { if (l.id in till) ut[l.id] = l.typ === "val" || u >= 1 ? till[l.id] : fran[l.id] + (till[l.id] - fran[l.id]) * s; });
  return ut;
}

/* ---- Körningen ----------------------------------------------------------------------------------------------------------------- */
/* delar: [{ id, steg: [{ namn, varden }], borja }]. borja: ställ i första läget direkt och kör sedan till nästa. */
function l3rkKor(delar) {
  const D = [];
  delar.forEach(d => {
    const p = placements.find(q => q.id === d.id), rig = p && placeRiggOf(p); if (!rig || !d.steg.length) return;
    l3rkStoppa(d.id);
    D.push({ id: d.id, type: p.type, steg: d.steg, i: 0, borja: !!d.borja, varden: placeRiggLos(p).varden, t0: null, vanta: 0 });
  });
  if (!D.length) return;
  const j = { delar: D, folj: !!l3Prefs().rkFolj && l3rkTempo() > 0 ? { t0: performance.now(), e: 0 } : null };
  if (j.folj) l3StopFly();
  l3rk.jobb.add(j); l3rkTick(); l3rkPanel(true);
}
function l3rkTick() {
  cancelAnimationFrame(l3rk.raf); l3rk.raf = 0;
  const now = performance.now(); let ritat = false;
  [...l3rk.jobb].forEach(j => {
    j.delar.forEach(d => {
      if (d.klar) return;
      const p = placements.find(q => q.id === d.id), rig = p && p.type === d.type ? placeRiggOf(p) : null;
      if (!rig) { d.klar = d.borta = true; return; }   // raderad eller utbytt under körningen
      if (now < d.vanta) return;
      if (d.t0 === null) {
        d.fran = riggBerakna(rig, d.varden).varden; d.till = l3rkMal(rig, d.steg[d.i].varden, d.fran);
        if (d.fran.slew === -180 && d.till.slew > 0) d.fran.slew = 180;   // 180 sparas som -180: sväng inte runt åt andra hållet
        d.ms = d.borja && !d.i ? 0 : l3rkTid(rig, d.fran, d.till, l3rkTempo()); d.t0 = now;
      }
      const u = d.ms ? Math.min(1, (now - d.t0) / d.ms) : 1;
      d.varden = l3rkMellan(rig, d.fran, d.till, u); l3rkRita(d, p); ritat = true;
      if (u < 1) return;
      if (d.i + 1 < d.steg.length) { d.i++; d.t0 = null; d.vanta = now + L3RK_PAUS; } else d.klar = true;
    });
    if (j.folj) l3rkFolj(j, now);
    if (j.delar.every(d => d.klar)) l3rkSpara(j);
  });
  if (ritat) l3Render();
  l3rkPanel();
  if (l3rk.jobb.size && !l3rk.raf) l3rk.raf = requestAnimationFrame(l3rkTick);
}
/* Placeringen som den ser ut i bilden: en kopia med körningens värden (och kranens radie, som följer bommen). */
function l3rkKopia(d, p) {
  const q = { ...p, led: { ...d.varden }, slew: d.varden.slew ?? p.slew }; delete q.led.slew;
  if (d.R !== undefined) { q.R = d.R; q.Rkran = 1; }
  return q;
}
function l3rkRita(d, p) {
  const q = l3rkKopia(d, p), R = q.R;
  l3riggApply(q);
  if (typeof l3kranRiggMoved === "function") { l3kranRiggMoved(q, l3rkSida(p)); if (q.R !== R) d.R = q.R; }
}
/* Klar eller stoppad: ställningen läggs på placeringarna och sparas en gång. */
function l3rkSpara(j) {
  l3rk.jobb.delete(j);
  const nya = j.delar.filter(d => !d.borta && (d.fran || d.i)).map(d => {
    const p = placements.find(q => q.id === d.id); if (!p || p.type !== d.type || !placeRiggOf(p)) return null;
    const q = { ...p }; l3riggSatt(q, d.varden); if (d.R !== undefined) { q.R = d.R; q.Rkran = 1; }
    return { p, q, andrad: ["led", "slew", "R", "Rkran"].some(k => JSON.stringify(p[k]) !== JSON.stringify(q[k])) };
  }).filter(Boolean);
  if (nya.some(x => x.andrad)) placeSnapshot();
  nya.forEach(({ p, q, andrad }) => {
    if (andrad) { ["led", "slew", "R", "Rkran"].forEach(k => { if (q[k] === undefined) delete p[k]; else p[k] = q[k]; }); placeTouch(p); }
    l3riggApply(p); const s = l3rkSida(p); if (s) l3riggVisa(s, p, true);
  });
  if (nya.some(x => x.andrad)) l3Changed(); else l3Render();
  l3rkPanel(true);
}
/* Stoppar körningen där den är. id: bara den som kör det objektet, annars alla. */
function l3rkStoppa(id) { [...l3rk.jobb].forEach(j => { if (id === undefined || j.delar.some(d => d.id === id)) l3rkSpara(j); }); }

/* ---- Kameran ------------------------------------------------------------------------------------------------------------------- */
/* Punkten som är intressant att följa: slangen, kroken, skopan … annars det första måttet i rutan. */
function l3rkPunkt(rig, L) {
  const P = rig.punkter || {}, visa = (rig.visa || []).filter(v => P[v[0]] && (!L || L.galler(v[2])));
  const n = ["slang", "krok", "skopa", "korg"].find(x => P[x]) || (visa[0] && visa[0][0]) || (P.spets ? "spets" : null);
  return n && { n, namn: { slang: "slangens ände", krok: "kroken", skopa: "skopan", korg: "korgen", spets: "spetsen" }[n] || ((visa.find(v => v[0] === n) || [])[1] || n).toLowerCase() };
}
/* Kameran flyttas lika mycket som punkten. Först glider punkten in mitt i bilden. Man kan vrida och zooma under tiden. */
function l3rkFolj(j, now) {
  const d = j.delar.find(x => !x.borta), p = d && placements.find(q => q.id === d.id), g = p && l3.placeMeshes.get(p.id); if (!g) return;
  const q = l3rkKopia(d, p), v = l3rkPunkt(placeRiggOf(q), placeRiggLos(q)), a = v && placeRiggPunkt(q, v.n); if (!a) return;
  g.updateMatrixWorld(true);
  const w = g.localToWorld(new THREE.Vector3(...a)), F = j.folj, u = Math.min(1, (now - F.t0) / 900), e = u * u * (3 - 2 * u);
  if (!F.sist) { F.sist = w.clone(); F.in = w.clone().sub(l3.orbit.target); }
  const flytt = w.clone().sub(F.sist).addScaledVector(F.in, e - F.e); F.sist = w; F.e = e;
  l3.camera.position.add(flytt); l3.orbit.target.add(flytt); l3.orbit.update();
}

/* ---- Rutan --------------------------------------------------------------------------------------------------------------------- */
const l3rkSida = p => { const s = document.getElementById("v3Side"); return s && s.dataset.id === p.id ? s : null; };
/* Reglagen, stoppknappen och texten medan det kör, högst tio gånger i sekunden. */
function l3rkPanel(nu) {
  const now = performance.now(); if (!nu && now - l3rk.panel < 100) return; l3rk.panel = now;
  const s = document.getElementById("v3Side"), el = s && s.querySelector("[data-rk]"); if (!el) return;
  const ids = el.dataset.rk.split(","), D = [...l3rk.jobb].flatMap(j => j.delar).filter(d => !d.klar && ids.includes(d.id));
  el.querySelector("[data-rk-stopp]").style.display = D.length ? "" : "none";
  const t = el.querySelector("[data-rk-text]"), d = D[0]; t.style.display = d ? "" : "none";
  if (d) t.textContent = `Kör till ${d.steg[d.i].namn}${d.steg.length > 1 ? ` (${d.i + 1} av ${d.steg.length})` : ""}${D.length > 1 ? `, ${D.length} objekt` : ""}`;
  D.forEach(x => { const p = placements.find(q => q.id === x.id); if (p && l3rkSida(p) && placeRiggOf(p)) l3riggVisa(s, l3rkKopia(x, p), true); });
}
/* Lägena som går att köra till för de markerade: { namn, egen, i, delar }. Samma namn hos flera objekt blir en knapp. */
function l3rkLista(list) {
  const M = new Map();
  list.forEach(p => { const rig = placeRiggOf(p); if (!rig) return;
    [[rig.lagen || [], false], [l3rkEgna(p), true]].forEach(([A, egen]) => A.forEach((x, i) => { const k = egen + x.namn; if (!M.has(k)) M.set(k, { namn: x.namn, egen, i, delar: [] }); const m = M.get(k); if (!m.delar.some(d => d.id === p.id)) m.delar.push({ id: p.id, steg: [x] }); })); });
  return [...M.values()];
}
function l3rkHtml(list) {
  const R = list.filter(p => placeRiggOf(p)), esc = escHtml, alla = l3rkLista(R), fler = R.length > 1, tempo = l3rkTempo();
  const knapp = (x, k) => `<button type="button" data-rk-kor="${k}"${x.egen ? "" : ` data-rigg-lage="${x.i}"`} style="width:100%;overflow:hidden;text-overflow:ellipsis;" title="Kör till läget ${esc(x.namn)}">${esc(x.namn)}${fler && x.delar.length < R.length ? ` (${x.delar.length} av ${R.length})` : ""}</button>`;
  const rad = alla.map((x, k) => [x, k]), fardiga = rad.filter(([x]) => !x.egen), egna = rad.filter(([x]) => x.egen), pt = R.length && l3rkPunkt(placeRiggOf(R[0]), placeRiggLos(R[0]));
  return `<div data-rk="${esc(R.map(p => p.id).join(","))}">
    ${fardiga.length ? `<div class="v3-kran-btns" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:2px 0 8px;">${fardiga.map(([x, k]) => knapp(x, k)).join("")}</div>` : ""}
    ${egna.length ? `<div class="v3-sub">Sparade lägen</div><div class="v3-kran-btns" style="display:grid;gap:4px;margin:2px 0 8px;">${egna.map(([x, k]) => `<div style="display:grid;grid-template-columns:minmax(0,1fr)${fler ? "" : " 30px"};gap:4px;">${knapp(x, k)}${fler ? "" : `<button type="button" data-rk-bort="${x.i}" title="Ta bort läget ${esc(x.namn)}" aria-label="Ta bort läget ${esc(x.namn)}">✕</button>`}</div>`).join("")}</div>` : ""}
    <div class="v3-kran-btns" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px;margin:2px 0 8px;"><div class="v3-in"><input type="text" data-rk-namn maxlength="40" placeholder="Namn på läget" aria-label="Namn på läget" /></div><button type="button" data-rk-spara style="padding:0 10px;" title="Sparar hur de rörliga delarna står nu. Samma namn skriver över.">Spara läget</button></div>
    ${R.some(p => l3rkEgna(p).length > 1) ? `<div class="v3-kran-btns" style="margin:2px 0 8px;"><button type="button" data-rk-spela style="width:100%;" title="Börjar i det första sparade läget och kör till nästa, i den ordning de står">▶ Spela upp alla i ordning</button></div>` : ""}
    <label class="v3-field"><span>Tempo</span><select data-rk-tempo aria-label="Tempo">${L3RK_TEMPO.map(([v, t]) => `<option value="${v}"${v === tempo ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    ${pt ? `<label class="v3-chk" style="display:block;margin:6px 0;" title="Kameran följer med medan modellen kör. Du kan vrida och zooma under tiden."><input type="checkbox" data-rk-folj ${l3Prefs().rkFolj ? "checked" : ""} /> Följ ${esc(pt.namn)} med kameran</label>` : ""}
    <div class="v3-kran-btns" style="margin:2px 0 6px;"><button type="button" data-rk-stopp style="width:100%;display:none;">■ Stoppa</button></div>
    <div class="v3-sub" data-rk-text style="display:none;"></div>
  </div>`;
}
/* Flera markerade: samma ruta utan reglage, om något av dem har rörliga delar. */
function l3rkMultiHtml(list) {
  if (!list.some(p => placeRiggOf(p) && l3riggLeder(p).length)) return "";
  if (typeof L3SF_OPEN !== "undefined" && !L3SF_OPEN.includes("Rörliga delar")) L3SF_OPEN.push("Rörliga delar");
  return `<div class="v3-sec">Rörliga delar</div>${l3rkHtml(list)}`;
}
function l3rkBind(side, list) {
  const el = side.querySelector("[data-rk]"); if (!el) return;
  const R = list.filter(p => placeRiggOf(p)), alla = l3rkLista(R), om = () => { side.dataset.id = ""; l3RenderSide(); };
  const nu = () => R.map(p => placements.find(q => q.id === p.id)).filter(Boolean);
  el.querySelectorAll("[data-rk-kor]").forEach(b => { b.onclick = () => l3rkKor(alla[Number(b.dataset.rkKor)].delar); });
  el.querySelectorAll("[data-rk-bort]").forEach(b => { b.onclick = () => {
    const [p] = nu(), x = p && l3rkEgna(p)[Number(b.dataset.rkBort)]; if (!x) return;
    placeSnapshot(); p.rlagen = p.rlagen.filter(y => y !== x); if (!p.rlagen.length) delete p.rlagen;
    placeTouch(p); l3Changed(); om(); l3Status(`Läget ${x.namn} är borttaget.`);
  }; });
  const falt = el.querySelector("[data-rk-namn]"), spara = () => {
    R.forEach(p => l3rkStoppa(p.id));
    const P = nu(); if (!P.length) return;
    let namn = falt.value.trim(); if (!namn) { let n = 1; while (P.some(p => l3rkEgna(p).some(x => x.namn === `Läge ${n}`))) n++; namn = `Läge ${n}`; }
    placeSnapshot(); let over = false;
    P.forEach(p => {
      const V = placeRiggLos(p).varden, varden = {}; placeRiggOf(p).leder.forEach(l => { if (!l.folj) varden[l.id] = Math.round(V[l.id] * 1000) / 1000; });
      const A = l3rkEgna(p).slice(), i = A.findIndex(x => x.namn.toLowerCase() === namn.toLowerCase()); if (i < 0) A.push({ namn, varden }); else { A[i] = { namn, varden }; over = true; }
      p.rlagen = A; placeTouch(p);
    });
    l3Changed(); om(); l3Status(over ? `Läget ${namn} är uppdaterat.` : `Läget ${namn} är sparat.`);
  };
  el.querySelector("[data-rk-spara]").onclick = spara;
  falt.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); spara(); } };
  const sp = el.querySelector("[data-rk-spela]"); if (sp) sp.onclick = () => l3rkKor(nu().filter(p => l3rkEgna(p).length > 1).map(p => ({ id: p.id, steg: l3rkEgna(p), borja: true })));
  el.querySelector("[data-rk-tempo]").onchange = e => l3SetPref("rkTempo", Number(e.target.value));
  const f = el.querySelector("[data-rk-folj]"); if (f) f.onchange = () => l3SetPref("rkFolj", f.checked);
  el.querySelector("[data-rk-stopp]").onclick = () => R.forEach(p => l3rkStoppa(p.id));
  l3rkPanel(true);
}
