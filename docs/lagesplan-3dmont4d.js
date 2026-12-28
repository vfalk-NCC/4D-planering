/* 3D-editorn – Montageordningen som riktig 4D (Victor 2026-12-28, efter 4DX: "Har vi detta i 3d-editorn, eller kan vi utveckla?").

   Kalender: hela sekvensen spelas på tidplanens datum. Varje stegs händelser (lyft, transporter, körvägar) sträcks ut över stegets egna
   dagar, och steg som pågår samtidigt visas samtidigt. Datumen kommer från tidplanen (steg kopplade till en aktivitet), så ändras
   tidplanen flyttas rörelserna med. Kranar som är bokade på två håll samtidigt och lyft utanför räckvidden listas.

   Bygg automatiskt: steg från tidplanens aktiviteter (objekten via befintlig koppling, annars förslag när objektets namn i modellen står i
   aktivitetens text) och lyft med kran, upplag och ordning. Regler, ingen AI-tjänst: inget skickas någonstans. Inget sparas förrän man
   trycker Spara i Montageordningen. */

const l3m4 = { on: false, t: null, play: null, dur: 40, cal: null, sig: "", ph: "", auto: null };
const L3M4_DAY = 864e5;
const l3m4On = () => l3m4.on && !!(l3mt.cur && l3mt.cur.steps.length);
const l3m4Ms = iso => Date.parse(iso + "T00:00:00Z");
const l3m4Iso = t => new Date(t).toISOString().slice(0, 10);

/* ---- Kalendern: händelserna på riktiga datum ---------------------------------------------------------------------------------------------- */
function l3m4Cal() {
  const sim = l3sqSim(); if (!sim || !sim.C.views.length) return null; if (l3m4.cal && l3m4.cal.src === sim) return l3m4.cal;
  const win = sim.C.views.map(v => [l3m4Ms(v.s), l3m4Ms(v.e) + L3M4_DAY]), xs = [];
  sim.steps.forEach((S, i) => S.list.forEach(x => { const [a, b] = win[i], k = S.T ? (b - a) / S.T : 0; xs.push({ i, ev: x.ev, a: a + x.t0 * k, b: a + x.t1 * k }); }));
  xs.sort((p, q) => p.a - q.a || p.i - q.i);
  const cal = { src: sim, C: sim.C, loads: sim.loads, cranes: sim.cranes, win, xs, lo: Math.min(...win.map(w => w[0])), hi: Math.max(...win.map(w => w[1])), warn: [] };
  l3sqChain(cal, xs);
  const last = new Map(), seen = new Set(), nm = i => sim.C.views[i].st.name;
  xs.forEach(x => {
    l3sqIds(x.ev).forEach(id => {
      const p = last.get(id), cr = sim.cranes.get(id); if (p && cr && x.a < p.b - 6e4) { const k = id + "|" + Math.min(p.i, x.i) + "|" + Math.max(p.i, x.i); if (!seen.has(k)) { seen.add(k); cal.warn.push({ i: x.i, t: x.a, txt: p.i === x.i ? `${cr.name} har två händelser samtidigt i ${nm(x.i)}` : `${cr.name} är bokad i både ${nm(p.i)} och ${nm(x.i)} (${l3mtSd(l3m4Iso(x.a))})` }); } }
      if (!p || x.b > p.b) last.set(id, x);
    });
    if (x.m && x.m.reach > 1.02) cal.warn.push({ i: x.i, t: x.a, txt: `${l3sqLabel(x.ev)}: kranen når inte (${Math.round(x.m.reach * 100)} % av räckvidden)` });
  });
  return (l3m4.cal = cal);
}
/* Stegens fas på datumet (används av l3mtApply i stället för stegnumret). */
function l3m4Phases(C) { if (!l3m4On()) return null; const t = l3m4.t; return C.views.map(v => (t >= l3m4Ms(v.e) + L3M4_DAY ? "done" : t >= l3m4Ms(v.s) ? "cur" : "fut")); }
function l3m4Draw() {
  const cal = l3m4Cal(); if (!cal) return; const t = l3m4.t;
  if (!cal.xs.length) { if (l3sq.touched.size || l3sq.ov.size || l3sq.G) l3sqRestore(); return; }
  const P = l3sqPoseOf(cal, cal.xs, x => (t >= x.b ? 1 : t >= x.a ? Math.min(0.99999, (t - x.a) / Math.max(1, x.b - x.a)) : t >= cal.win[x.i][0] && t < cal.win[x.i][1] ? "wait" : null)); P.show = P.now; l3sqPaint(P); l3sq.lastI = -1;
}
function l3m4Seek(t) {
  const cal = l3m4Cal(); if (!cal) return; l3m4.t = Math.max(cal.lo, Math.min(cal.hi, t));
  const ph = l3m4Phases(cal.C).join(); if (ph !== l3m4.ph) { l3m4.ph = ph; l3mtApply({ noCam: true }); } else { l3m4Draw(); l3Render(); }
  l3m4Sync();
}
function l3m4Set(on) {
  if (on === l3m4.on) return; if (!on) l3m4Stop(); l3m4.on = on; l3m4.ph = "";
  if (on) { l3mtPlay(false); l3sqStop(); const cal = l3m4Cal(); if (!cal) { l3m4.on = false; return; } if (l3m4.t == null || l3m4.t < cal.lo || l3m4.t > cal.hi) l3m4.t = cal.win[l3mt.i] ? cal.win[l3mt.i][0] : cal.lo; l3m4Seek(l3m4.t); }
  else { l3sq.lastI = -1; l3sq.u = null; l3mtApply({ noCam: true }); }
  l3m4Sync();
}
function l3m4Stop() { if (l3m4.play) { cancelAnimationFrame(l3m4.play.raf); l3m4.play = null; } }
function l3m4Play() {
  if (l3m4.play) { l3m4Stop(); l3m4Sync(); return; } const cal = l3m4Cal(); if (!cal) return; if (l3m4.t >= cal.hi - 1000) l3m4.t = cal.lo;
  const R = l3m4.play = { raf: 0, p: performance.now() };
  const tick = () => {
    if (l3m4.play !== R) return; const c = l3m4Cal(), n = performance.now(); if (!c || !l3m4On()) { l3m4Stop(); return; }
    const t = l3m4.t + Math.min(250, n - R.p) * (c.hi - c.lo) / (l3m4.dur * 1000); R.p = n; if (t >= c.hi) { l3m4Stop(); l3m4Seek(c.hi); return; } l3m4Seek(t); R.raf = requestAnimationFrame(tick);
  };
  R.raf = requestAnimationFrame(tick); l3m4Sync();
}
/* Panelen stängs eller en annan sekvens öppnas. */
function l3m4Reset() { l3m4Stop(); if (typeof l3v4 !== "undefined") { if (l3v4.st) l3v4.st.stop = true; l3v4.o = null; l3v4.open = false; } l3m4.on = false; l3m4.t = null; l3m4.cal = null; l3m4.ph = ""; l3m4.auto = null; l3m4Chip(); }

/* ---- Raden i panelen och datumskylten i 3D-vyn ---------------------------------------------------------------------------------------------- */
function l3m4Chip() {
  let el = document.getElementById("v3M4Date"); const host = document.getElementById("v3Canvas"); if (!l3m4On() || !host || !l3mt.dock) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "v3M4Date"; el.className = "v3-m4-date"; host.appendChild(el); }
  const day = new Date(Math.min(l3m4.t, l3m4Cal().hi - 1)).toLocaleDateString("sv-SE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }); if (el.textContent !== day) el.textContent = day;
}
function l3m4NowText(cal) { const run = cal.xs.filter(x => l3m4.t >= x.a && l3m4.t < x.b).map(x => l3sqLabel(x.ev)); if (run.length) return run.slice(0, 3).join(" · ") + (run.length > 3 ? ` · +${run.length - 3}` : ""); const st = cal.C.views.filter((v, i) => l3m4.t >= cal.win[i][0] && l3m4.t < cal.win[i][1]).map(v => v.st.name); return st.slice(0, 3).join(" · ") || "Inget steg pågår"; }
function l3m4BarHtml() {
  if (!l3m4On()) return ""; const cal = l3m4Cal(); if (!cal) return ""; const E = l3mtE, W = cal.hi - cal.lo, pc = t => ((t - cal.lo) / W * 100).toFixed(2), mon = [];
  const d = new Date(cal.lo); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); const every = Math.max(1, Math.ceil(W / L3M4_DAY / 30 / 14)); for (let k = 0; d.getTime() < cal.hi; d.setUTCMonth(d.getUTCMonth() + 1), k++) if (k % every === 0) mon.push(`<em style="left:${pc(d.getTime())}%">${d.toLocaleDateString("sv-SE", { timeZone: "UTC", month: "short", ...(d.getUTCMonth() === 0 || every > 1 ? { year: "2-digit" } : {}) })}</em>`);
  const chips = cal.xs.slice(0, 600).map(x => `<i style="left:${pc(x.a)}%;width:${Math.max(0.15, (x.b - x.a) / W * 100).toFixed(2)}%;background:${(L3SQ_KIND[x.ev.k] || ["", "#999"])[1]}"></i>`).join("");
  return `<div class="v3-m4-bar"><button type="button" data-m4="play" class="${l3m4.play ? "on" : ""}">${l3m4.play ? "❚❚ Paus" : "▶ Spela kalendern"}</button><span class="v3-sq-tl v3-m4-tl">${mon.join("")}${chips}<input type="range" id="m4Slider" aria-label="Datum" min="0" max="10000" step="1" value="${Math.round((l3m4.t - cal.lo) / W * 10000)}"></span><b class="v3-m4-d">${E(l3m4Iso(Math.min(l3m4.t, cal.hi - 1)))}</b><span class="v3-m4-now">${E(l3m4NowText(cal))}</span><select id="m4Dur" title="Hur lång tid hela kalendern tar att spela">${[[20, "20 s"], [40, "40 s"], [90, "90 s"], [180, "3 min"]].map(([v, t]) => `<option value="${v}"${l3m4.dur === v ? " selected" : ""}>${t}</option>`).join("")}</select>${typeof l3v4 !== "undefined" ? `<button type="button" data-m4="rec" class="${l3v4.open ? "on" : ""}" title="Spara kalendern som videofil att dela">Spela in …</button>` : ""}</div>${typeof l3v4Html === "function" ? l3v4Html(cal) : ""}${cal.warn.length ? `<details class="v3-m4-warn"${l3m4.warnOpen ? " open" : ""}><summary>${cal.warn.length} ${cal.warn.length === 1 ? "sak" : "saker"} att kontrollera i lyften</summary>${cal.warn.slice(0, 40).map((w, k) => `<button type="button" data-m4="warn" data-n="${k}">${E(w.txt)}</button>`).join("")}</details>` : ""}`;
}
function l3m4Sync() {
  l3m4Chip(); const d = document.getElementById("v3MontDock"); if (!d) return; const cal = l3m4On() ? l3m4Cal() : null, bar = d.querySelector(".v3-m4-bar"); if (!cal || !bar) return;
  const sl = bar.querySelector("#m4Slider"); if (sl && !(document.activeElement === sl && !l3m4.play)) sl.value = Math.round((l3m4.t - cal.lo) / (cal.hi - cal.lo) * 10000);
  bar.querySelector(".v3-m4-d").textContent = l3m4Iso(Math.min(l3m4.t, cal.hi - 1)); bar.querySelector(".v3-m4-now").textContent = l3m4NowText(cal);
  const b = bar.querySelector('[data-m4="play"]'); b.classList.toggle("on", !!l3m4.play); b.textContent = l3m4.play ? "❚❚ Paus" : "▶ Spela kalendern";
}

/* ---- Bygg automatiskt: steg från tidplanen --------------------------------------------------------------------------------------------------- */
const l3m4Norm = s => String(s || "").toLowerCase().replace(/[_,;:()\[\]"']+/g, " ").replace(/\s+/g, " ").trim();
/* Objektens namn i modellerna → id (bara namn med siffra, t.ex. K10 eller Balk 12, och bara om namnet pekar ut ett fåtal objekt). */
function l3m4Names() {
  const m = new Map(); l3b.models.forEach(mod => mod.meshes.forEach(mesh => mesh.userData.l3b.ranges.forEach(r => { const n = l3m4Norm(r.name); if (!r.guid || n.length < 2 || !/\d/.test(n) || !/[a-zåäö]/.test(n)) return; if (!m.has(n)) m.set(n, new Map()); m.get(n).set(mod.id + "|" + r.guid, { modelId: String(mod.id), modelName: mod.name || "", objectId: String(r.guid) }); })));
  m.forEach((v, k) => { if (v.size > 60) m.delete(k); }); return m;
}
function l3m4Match(names, a) {
  const out = new Map(), hit = []; [a.name, ...a.objs].forEach(t => { const w = l3m4Norm(t).split(" "); for (let i = 0; i < w.length; i++) for (let n = Math.min(5, w.length - i); n > 0; n--) { const k = w.slice(i, i + n).join(" "), g = names.get(k); if (g) { if (!hit.includes(k)) hit.push(k); g.forEach((o, id) => out.set(id, o)); i += n - 1; break; } } });
  return { objs: [...out.values()], hit };
}
function l3m4Acts() {
  const s = l3mt.cur, have = new Set(s.steps.filter(x => x.kind === "act").map(x => String(x.key).replace(/^[gsi]:/, ""))), names = l3m4Names(), out = []; let none = 0;
  l3plActs(false).forEach(a => {
    if (have.has(a.key.replace(/^[gsi]:/, "")) || a.rows.some(r => have.has(String(r.id)))) return;
    const n = l3mtEntsOf(a.rows.filter(r => r.object_id).map(r => ({ modelId: "", modelName: "", objectId: String(r.object_id) }))).length;
    if (n) out.push({ a, n, objs: [], hit: [], on: true }); else { const m = l3m4Match(names, a); if (m.objs.length) out.push({ a, n: m.objs.length, objs: m.objs, hit: m.hit, on: true }); else none++; }
  });
  out.sort((p, q) => p.a.start.localeCompare(q.a.start) || p.a.end.localeCompare(q.a.end)); return { list: out, none };
}
async function l3m4AutoOpen() {
  if (!l3mt.cur) return; if (typeof l3b === "undefined" || !l3b.models.length) { l3mt.msg = "Läs in byggnadens IFC-modell först (Lager → 3D-modeller)."; l3mtRender(); return; }
  try { if (typeof l3plLoad === "function" && l3pl && !l3pl.rows) await l3plLoad(); } catch (e) { console.warn("Tidplanen", e); }
  l3m4Set(false); const r = typeof l3plActs === "function" ? l3m4Acts() : { list: [], none: 0 }; l3m4.auto = { ...r, lift: true, per: "obj", long: 25, min: 20 }; l3mtRender();
}
function l3m4AutoHtml() {
  const A = l3m4.auto; if (!A) return ""; const E = l3mtE, n = A.list.filter(x => x.on).length, free = l3mt.cur.steps.filter(st => !(st.ev || []).length).length, crs = l3sqCranes().length;
  const rows = A.list.slice(0, 500).map((x, k) => `<label class="v3-m4-row"><input type="checkbox" data-m4a="${k}"${x.on ? " checked" : ""}><b>${E(x.a.name)}</b><span>${E(x.a.area)}</span><span>${l3mtSd(x.a.start)} – ${l3mtSd(x.a.end)}</span><span class="${x.hit.length ? "g" : ""}">${x.n} objekt${x.hit.length ? `, förslag på namn: ${E(x.hit.slice(0, 4).join(", "))}` : ""}</span></label>`).join("");
  return `<div class="v3-m4-auto"><div class="v3-m4-ah"><b>Bygg automatiskt</b><span class="sp"></span><button type="button" data-m4="aclose">Avbryt</button><button type="button" data-m4="ago" class="pri">Skapa</button></div>
    <div class="v3-m4-opt"><label class="v3-chk"><input type="checkbox" data-m4o="lift"${A.lift && crs ? " checked" : ""}${crs ? "" : " disabled"}> Skapa lyft i steg som saknar händelser (${free} befintliga${n ? ` + ${n} nya` : ""})</label><label>Lyft <select data-m4o="per"><option value="obj"${A.per === "obj" ? " selected" : ""}>ett objekt i taget</option><option value="step"${A.per === "step" ? " selected" : ""}>hela steget på en gång</option></select></label><label>Två kranar när lasten är längre än <input type="number" data-m4o="long" min="1" value="${A.long}" style="width:58px"> m</label><label>Tid per lyft <input type="number" data-m4o="min" min="1" value="${A.min}" style="width:52px"> min</label></div>
    ${crs ? "" : `<div class="v3-mt-hint">Placera en kran först om lyft ska skapas (Bibliotek → Kranar).</div>`}
    <div class="v3-m4-ah"><b>Steg från tidplanen</b>${A.list.length ? `<button type="button" data-m4="aall">${n === A.list.length ? "Avmarkera alla" : "Markera alla"}</button>` : ""}<span>${A.list.length ? `${n} av ${A.list.length} valda.` : "Inga nya aktiviteter med objekt i de inlästa modellerna."}${A.none ? ` ${A.none} ${A.none === 1 ? "aktivitet" : "aktiviteter"} saknar objekt och visas inte.` : ""}</span></div><div class="v3-m4-list">${rows}</div>${A.list.length > 500 ? `<div class="v3-mt-hint">Visar de första 500. Alla valda skapas.</div>` : ""}</div>`;
}
function l3m4AutoGo() {
  const A = l3m4.auto, s = l3mt.cur; if (!A || !s) return; l3m4.auto = null; const from = s.steps.length;
  A.list.filter(x => x.on).forEach(x => s.steps.push(l3mtNewStep(x.a.name, { kind: "act", key: x.a.key.replace(/^[gsi]:/, ""), start: "", dur: 0, objs: x.objs })));
  l3mtTouch(); l3sq.sim = null; const add = s.steps.length - from, r = A.lift && l3sqCranes().length ? l3m4Lifts(A) : null;
  if (add && l3mt.i >= from) l3mt.i = l3mt.sel = 0; l3mtTouch(); l3sq.sim = null; l3sq.u = null; l3mtApply({ noCam: true, full: true });
  l3mt.msg = `${add} steg${r ? ` och ${r.n} lyft` : ""} skapade${r && r.two ? `, varav ${r.two} med två kranar` : ""}${r && r.miss ? `. ${r.miss} laster ligger utom räckhåll för kranarna och fick inget lyft` : ""}. Tryck Spara för att behålla.`; l3mtRender();
}
/* Lyft för varje steg utan händelser: nedifrån och upp, närmaste kran som når, två kranar för långa laster. */
function l3m4Lifts(A) {
  const s = l3mt.cur, C = l3mtCache(), O = l3.O, crs = l3sqCranes().map(cr => ({ ...cr, x: Number(cr.p.x) - O[0], y: Number(cr.p.y) - O[1] })), res = { n: 0, two: 0, miss: 0 }, moved = new Set(); if (!C) return res;
  s.steps.forEach(st => (st.ev || []).forEach(e => { if (e.k === "lift" || e.k === "haul") (e.objs && e.objs.length ? e.objs : st.objs || []).forEach(o => moved.add(String(o.objectId))); }));
  s.steps.forEach((st, i) => {
    if ((st.ev || []).length || !C.per[i].length) return; const by = new Map();
    C.per[i].forEach(e => { const k = A.per === "obj" ? e.model.id + "|" + e.guid : "all"; if (!by.has(k)) by.set(k, { objs: new Map(), box: new THREE.Box3() }); const g = by.get(k); g.objs.set(e.model.id + "|" + e.guid, { modelId: String(e.model.id), modelName: e.model.name || "", objectId: String(e.guid) }); g.box.union(l3sqEntBox(e)); });
    let list = [...by.values()].filter(g => !g.box.isEmpty() && ![...g.objs.values()].some(o => moved.has(o.objectId))).sort((a, b) => a.box.min.z - b.box.min.z || a.box.min.x - b.box.min.x || a.box.min.y - b.box.min.y);
    if (list.length > 40) { const per = Math.ceil(list.length / 40), out = []; for (let k = 0; k < list.length; k += per) { const g = { objs: new Map(), box: new THREE.Box3() }; list.slice(k, k + per).forEach(h => { h.objs.forEach((o, id) => g.objs.set(id, o)); g.box.union(h.box); }); out.push(g); } list = out; }
    const slot = new Map(), ev = [];
    list.forEach(g => {
      const c = g.box.getCenter(new THREE.Vector3()), z = g.box.getSize(new THREE.Vector3()), lx = z.x >= z.y, half = Math.max(z.x, z.y) / 2, d = (cr, x, y) => Math.hypot(x - cr.x, y - cr.y) / cr.R; let use = null;
      if (half * 2 > A.long && crs.length > 1) { // båda ändarna: det kranpar som når med minst utnyttjad räckvidd
        const e = [-0.7, 0.7].map(f => (lx ? [c.x + f * half, c.y] : [c.x, c.y + f * half])); let best = 1.02;
        crs.forEach((a, p) => crs.forEach((b, q) => { if (p === q) return; const w = Math.max(d(a, ...e[0]), d(b, ...e[1])); if (w <= best) { best = w; use = [a, b]; } }));
      }
      if (!use) { const n = crs.map(cr => [cr, d(cr, c.x, c.y)]).filter(x => x[1] <= 1.02).sort((a, b) => a[1] - b[1])[0]; if (n) use = [n[0]]; }
      if (!use) { res.miss++; return; }
      const key = use[0].p.id, k = slot.get(key) || 0; slot.set(key, k + 1);
      ev.push({ id: l3sqId(), k: "lift", crane: key, min: A.min, from: "last", pick: l3m4Pick(use, c, k, Math.min(z.x, z.y) + 0.8, lx), ...(use[1] ? { cr2: [use[1].p.id] } : {}), ...(A.per === "obj" ? { objs: [...g.objs.values()], name: g.objs.size === 1 ? l3m4Name(C.per[i], [...g.objs.values()][0]) : "" } : {}) });
      g.objs.forEach(o => moved.add(o.objectId)); res.n++; if (use[1]) res.two++;
    });
    if (ev.length) st.ev = ev;
  });
  return res;
}
function l3m4Name(ents, o) { const e = ents.find(x => String(x.guid) === o.objectId); return (e && (e.mesh.userData.l3b.ranges[e.ri].name || "")).slice(0, 40); }
/* Var lasten hämtas: upplaget närmast inom räckvidd, annars mellan kranen och platsen men åt sidan. Lasterna läggs bredvid varandra. */
function l3m4Pick(use, c, k, w, lx) {
  const O = l3.O, a = use[0], b = use[1], n = k % 8, off = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * w, ok = (x, y) => use.every(cr => Math.hypot(x - cr.x, y - cr.y) <= cr.R);
  const up = placements.filter(p => { const L = (typeof placeLib === "function" ? placeLib(p.type) : null) || {}; return p.type === "upplag" || /upplag|leverans/i.test(`${p.type} ${L.label || ""} ${p.name || ""}`); }).map(p => [Number(p.x) - O[0], Number(p.y) - O[1]]).filter(q => ok(q[0], q[1])).sort((p, q) => Math.hypot(p[0] - a.x, p[1] - a.y) - Math.hypot(q[0] - a.x, q[1] - a.y))[0];
  let q = up; if (!q) {
    if (b) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, vx = c.x - mx, vy = c.y - my; q = [mx + vx * 0.3, my + vy * 0.3]; }
    else { const an = Math.atan2(c.y - a.y, c.x - a.x) - Math.PI / 2, r = a.R * 0.6; q = [a.x + r * Math.cos(an), a.y + r * Math.sin(an)]; }
  }
  return [q[0] + O[0] + (lx ? 0 : off), q[1] + O[1] + (lx ? off : 0)];
}

/* ---- Klick och fält (anropas från l3mtClick, l3mtChange och l3mtInput) ------------------------------------------------------------------------- */
async function l3m4Click(b) {
  const k = b.dataset.m4, A = l3m4.auto;
  if (k === "cal") { l3m4Set(!l3m4.on); l3mtRender(); } else if (k === "play") l3m4Play(); else if (k === "rec") { l3v4.open = !l3v4.open; l3mtRender(); } else if (k === "recgo") await l3v4Go(); else if (k === "auto") await l3m4AutoOpen();
  else if (k === "warn") { const cal = l3m4Cal(), w = cal && cal.warn[+b.dataset.n]; if (w) { l3m4Stop(); l3mt.i = l3mt.sel = w.i; l3m4.warnOpen = true; l3m4Seek(w.t); l3mtRender(true); } }
  else if (k === "aclose") { l3m4.auto = null; l3mtRender(); } else if (k === "aall" && A) { const all = A.list.every(x => x.on); A.list.forEach(x => { x.on = !all; }); l3mtRender(); } else if (k === "ago") l3m4AutoGo();
}
function l3m4Field(t, live) {
  if (t.id === "m4Slider") { if (live) { l3m4Stop(); const c = l3m4Cal(); if (c) l3m4Seek(c.lo + Number(t.value) / 10000 * (c.hi - c.lo)); } return true; }
  if (t.id === "m4Dur") { l3m4.dur = Number(t.value) || 40; if (typeof l3v4 !== "undefined" && l3v4.open && !live) l3mtRender(); return true; }
  if (typeof l3v4Field === "function" && l3v4Field(t)) return true;
  const A = l3m4.auto; if (t.dataset.m4a !== undefined) { if (A && !live) { A.list[+t.dataset.m4a].on = t.checked; l3mtRender(); } return true; }
  if (t.dataset.m4o) { const f = t.dataset.m4o; if (A) A[f] = f === "lift" ? t.checked : f === "per" ? t.value : Math.max(1, Number(t.value) || 1); return true; }
  return false;
}
