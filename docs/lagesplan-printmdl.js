/* Lägesplan – 3D-modellens objekt som plan i utskriftslayoutens 2D-ritning (Victor 2026-11-30: "visualisera 3d-modellen med organizer-filtrering
   på utskriftslayouten i 2D, så att jag kan se alla fundament från 3d-modellen … med möjlighet att släcka och tända, organizer-filtrering och färgval").

   • Per ritningsyta (kartelement) en lista med modell-lager: el.mdl = [{ id, on, name, src: "org" | "cls" | "all", org, cls, color, fill, alpha, lw }].
       src "org" = en Organizer-grupp (Trimble Connects Organizer, hämtad i 3D-vyns Grupper), "cls" = IFC-klass (t.ex. IFCFOOTING), "all" = hela modellen.
   • Geometrin är modellens egna trianglar (original-indexlistan, alltså inte den förenklade nivån som 3D-vyn använder vid snurrning). Konturen är
     ytterkanten av objektets uppåtvända trianglar i planet (ihopsvetsade hörn på 1 mm); hål följer med (riktade kanter). Finns inga uppåtvända trianglar
     används de nedåtvända. Samma hörnpunkter som i modellen – kurvor blir lika många segment som modellen har.
   • Ritas ovanpå DXF och under zoner/objekt; som vektorer i PDF-exporten. Följer färgläget (svartvitt m.m.).
   • Kräver att modellen är inläst i 3D-editorn (l3b.models) – annars visas en upplysning i panelen. Organizer-indelningen läses ur webbläsarens
     sparade hämtning (3D-vyn → Grupper → ↻). */

const prMdlCache = new WeakMap();   // mesh -> Map(ri -> loops)
const PRMDL_DEF = { on: true, src: "cls", org: "", cls: "", color: "#e11d48", fill: true, alpha: 35, lw: 0.25 };

const prMdlModels = () => (typeof l3b !== "undefined" && l3b && l3b.models ? l3b.models : []);
function prMdlClasses() {
  const s = new Map();
  prMdlModels().forEach(m => m.meshes.forEach(mesh => mesh.userData.l3b.ranges.forEach(r => { if (r.cls) s.set(r.cls, (s.get(r.cls) || 0) + 1); })));
  return [...s.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]), "sv"));
}
/* Objektets nyckel (för "dölj"): modellens GUID, annars mesh + områdesindex */
const prMdlKey = e => { const r = e.mesh.userData.l3b.ranges[e.ri]; return (r && r.guid) || ((e.mesh.uuid || e.mesh.name || "") + ":" + e.ri); };
/* Objekt (mesh + områdesindex) som ett modell-lager omfattar – utan de som döljs genom klick */
function prMdlEnts(c) {
  const all = prMdlEntsAll(c), hid = c.hide && c.hide.length ? new Set(c.hide) : null;
  return hid ? all.filter(e => !hid.has(prMdlKey(e))) : all;
}
function prMdlEntsAll(c) {
  const out = [];
  if (c.src === "org") {
    if (typeof l3orgRestore === "function") l3orgRestore();
    const n = typeof l3orgFind === "function" ? l3orgFind(c.org) : null;
    if (n) return l3orgEnts(l3orgAll(n));
    return out;
  }
  const want = c.src === "cls" ? String(c.cls || "").toLowerCase() : null;
  if (c.src === "cls" && !want) return out;
  prMdlModels().forEach(m => m.meshes.forEach(mesh => mesh.userData.l3b.ranges.forEach((r, ri) => { if (!want || String(r.cls || "").toLowerCase() === want) out.push({ mesh, ri }); })));
  return out;
}

/* Konturen för ett objekt: lista med slingor [[x,y]…] i modellmeter (moturs = yttre, medurs = hål). Cachad per objekt. */
function prMdlLoopsOf(e) {
  const mesh = e.mesh, u = mesh.userData.l3b, r = u && u.ranges[e.ri]; if (!r) return [];
  let cache = prMdlCache.get(mesh); if (!cache) prMdlCache.set(mesh, cache = new Map());
  if (cache.has(e.ri)) return cache.get(e.ri);
  const g = mesh.geometry, pos = g.getAttribute("position").array, idx = u.origIdx || (g.index && g.index.array) || null;
  mesh.updateMatrixWorld(true);
  const M = mesh.matrixWorld.elements, O = (typeof l3 !== "undefined" && l3 && l3.O) || [0, 0, 0];
  const W = i => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; return [M[0] * x + M[4] * y + M[8] * z + M[12] + O[0], M[1] * x + M[5] * y + M[9] * z + M[13] + O[1]]; };
  const tris = [];
  if (idx && r.idxCount != null) for (let k = r.idxStart; k + 2 < r.idxStart + r.idxCount; k += 3) tris.push([idx[k], idx[k + 1], idx[k + 2]]);
  else for (let v = r.start; v + 2 < r.start + r.count; v += 3) tris.push([v, v + 1, v + 2]);
  const up = [], down = [];
  for (const t of tris) {
    const a = W(t[0]), b = W(t[1]), c = W(t[2]), ar = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    if (ar > 1e-9) up.push([a, b, c]); else if (ar < -1e-9) down.push([a, c, b]);   // nedåtvända vänds så att de också blir moturs sedda uppifrån
  }
  const use = up.length ? up : down, vk = new Map(), em = new Map();
  const K = p => { const k = Math.round(p[0] * 1000) + "," + Math.round(p[1] * 1000); if (!vk.has(k)) vk.set(k, p); return k; };
  for (const t of use) for (let i = 0; i < 3; i++) {
    const ka = K(t[i]), kb = K(t[(i + 1) % 3]); if (ka === kb) continue;
    const rev = kb + ">" + ka; if (em.has(rev)) em.delete(rev); else em.set(ka + ">" + kb, [ka, kb]);   // inre kanter tar ut varandra
  }
  const out = new Map(); em.forEach(([a, b]) => { if (!out.has(a)) out.set(a, []); out.get(a).push(b); });
  const used = new Set(), loops = [];
  em.forEach(([a0, b0], ek0) => {
    if (used.has(ek0)) return;
    const pts = [], start = a0; let a = a0, b = b0, guard = 0;
    for (;;) {
      used.add(a + ">" + b); pts.push(vk.get(a));
      if (b === start || ++guard > 100000) break;
      const nx = (out.get(b) || []).find(x => !used.has(b + ">" + x)); if (nx == null) break;
      a = b; b = nx;
    }
    if (pts.length < 3) return;
    // rakt förlopp: ta bort punkter på en rät linje (inom 0,1 mm)
    const s = [];
    for (let i = 0; i < pts.length; i++) { const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], d = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) || 1, cr = Math.abs((p2[0] - p0[0]) * (p1[1] - p0[1]) - (p2[1] - p0[1]) * (p1[0] - p0[0])) / d; if (cr > 1e-4) s.push(p1); }
    if (s.length >= 3) loops.push(s);
  });
  cache.set(e.ri, loops);
  return loops;
}
const prMdlArea = L => { let a = 0; for (let i = 0, j = L.length - 1; i < L.length; j = i++) a += (L[j][0] * L[i][1] - L[i][0] * L[j][1]); return a / 2; };

/* Räknar ut konturerna i förväg (utan att frysa sidan) för alla tända modell-lager i ritningsytan. */
async function prMdlPrepare(el, progress) {
  const cs = (el.mdl || []).filter(c => c.on); if (!cs.length) return;
  if (typeof l3lodApply === "function") { try { /* original-indexlistan används, inte den förenklade nivån */ } catch (e) { /* */ } }
  let t0 = performance.now(), n = 0, tot = 0; cs.forEach(c => { tot += prMdlEnts(c).length; });
  for (const c of cs) for (const e of prMdlEnts(c)) {
    prMdlLoopsOf(e); n++;
    if (performance.now() - t0 > 30) { if (progress) progress(Math.min(0.95, n / Math.max(1, tot)), `3D-modell ${n}/${tot}`); await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
  }
}
function prMdlStats(c) {
  const ents = prMdlEnts(c); let area = 0, loops = 0, none = 0;
  ents.forEach(e => { const L = prMdlLoopsOf(e); if (!L.length) none++; L.forEach(l => { area += prMdlArea(l); loops++; }); });
  return { n: ents.length, area, loops, none, capped: prMdlModels().some(m => m.capped) };
}

/* Ritar tända modell-lager. t = canvas-kontext eller PDF-inspelaren. P = ritningsytans plåt, pxPerMm = canvas-px per mm på papperet. */
function prMdlDraw(t, P, el, pxPerMm) {
  const cs = (el.mdl || []).filter(c => c.on); if (!cs.length || !t) return;
  const f = ([x, y]) => { const s = mToPx([x, y]); return [(s[0] - P.x0) * P.S, (s[1] - P.y0) * P.S]; };
  for (const c of cs) {
    const ents = prMdlEnts(c); if (!ents.length) continue;
    const lw = Math.max(0.3, (Number(c.lw) || 0.25) * pxPerMm);   // linjetjocklek på papperet (mm); golv 0,3 px så att den inte försvinner
    t.save(); t.lineJoin = "round";
    let any = false; t.beginPath();
    for (const e of ents) for (const L of prMdlLoopsOf(e)) {
      const q = L.map(f); let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const p of q) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      if (x1 < -lw || y1 < -lw || x0 > P.W + lw || y0 > P.H + lw) continue;
      t.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) t.lineTo(q[i][0], q[i][1]); t.closePath(); any = true;
    }
    if (any) {
      if (c.fill !== false) { t.globalAlpha = Math.max(0, Math.min(1, (c.alpha == null ? 35 : c.alpha) / 100)); t.fillStyle = c.color || "#e11d48"; t.fill(); }
      t.globalAlpha = 1; t.strokeStyle = c.color || "#e11d48"; t.lineWidth = lw; t.stroke();
    }
    t.restore();
  }
}

/* Klick på ett modellobjekt i ritningen (läget "Klicka för att dölja"): det översta lagrets minsta objekt under musen döljs i det lagret. */
function prMdlPickDown(el, mx, my, e) {
  const m = prMapToModel(el, mx, my), tol = Math.max(0.05, 1.5 * prMetersPerUnit(el)), cs = (el.mdl || []).filter(c => c.on);
  const inside = (L, p) => { let ins = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { if ((L[i][1] > p[1]) !== (L[j][1] > p[1]) && p[0] < (L[j][0] - L[i][0]) * (p[1] - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) ins = !ins; } return ins; };
  const segd = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t)); };
  let best = null;
  for (let ci = cs.length - 1; ci >= 0 && !best; ci--) {
    const c = cs[ci];
    for (const en of prMdlEnts(c)) {
      const Ls = prMdlLoopsOf(en); if (!Ls.length) continue;
      let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; Ls.forEach(L => L.forEach(q => { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }));
      if (m[0] < x0 - tol || m[0] > x1 + tol || m[1] < y0 - tol || m[1] > y1 + tol) continue;
      let hit = false, ins = false; Ls.forEach(L => { if (inside(L, m)) ins = !ins; for (let i = 0; i < L.length; i++) if (segd(m, L[i], L[(i + 1) % L.length]) < tol) hit = true; });
      if (!ins && !hit) continue;
      const area = (x1 - x0) * (y1 - y0);
      if (!best || area < best.area) best = { c, en, area };
    }
  }
  if (!best) { if (typeof setPrintStatus === "function") setPrintStatus("Inget modellobjekt här. Klicka på ett objekt (konturen eller ytan) för att dölja det – Esc eller knappen avslutar."); return true; }
  const r = best.en.mesh.userData.l3b.ranges[best.en.ri];
  pushUndo(); (best.c.hide = best.c.hide || []).push(prMdlKey(best.en)); pr.dirty = true;
  if (typeof mapPreviews !== "undefined") { mapPreviews.delete(el.id); mapPending.delete(el.id); }
  if (typeof prCmdLog === "function") prCmdLog(`Dolde ${r.name || r.guid || "objektet"} (${best.c.name || "modell-lager"}). Ctrl+Z ångrar.`);
  prMdlPanel(); drawPrintPage();
  return true;
}

/* ---------- Panel (under ritningens egenskaper) ---------- */
let prMdlSeq = 0;
function prMdlOptions(c) {
  if (c.src === "org") {
    if (typeof l3orgRestore === "function") l3orgRestore();
    const flat = typeof l3orgFlat === "function" ? l3orgFlat() : [];
    if (!flat.length) return `<option value="">Ingen Organizer hämtad</option>`;
    return `<option value="">Välj grupp…</option>` + flat.map(n => `<option value="${escHtml(n.id)}"${n.id === c.org ? " selected" : ""}>${"  ".repeat(n.depth)}${escHtml(n.name)}${n.depth === 0 ? ` (${escHtml(n.tree.name || "")})` : ""}</option>`).join("");
  }
  if (c.src === "cls") {
    const cl = prMdlClasses();
    return `<option value="">Välj IFC-klass…</option>` + cl.map(([k, n]) => `<option value="${escHtml(k)}"${String(k).toLowerCase() === String(c.cls || "").toLowerCase() ? " selected" : ""}>${escHtml(k)} (${n})</option>`).join("");
  }
  return "";
}
function prMdlPanel() {
  const el = typeof primary === "function" ? primary() : null, box = document.getElementById("prProps");
  let host = document.getElementById("prMdlHost");
  if (!box || !el || el.type !== "map" || (typeof selEls === "function" && selEls().length !== 1)) { if (host) host.remove(); return; }
  if (!host) { host = document.createElement("div"); host.id = "prMdlHost"; host.style.cssText = "margin-top:10px;padding-top:8px;border-top:1px solid var(--border);"; box.appendChild(host); }
  const list = el.mdl || [], models = prMdlModels();
  const hint = !models.length ? `<div class="hint" style="margin:4px 0;">3D-modellen är inte inläst. Öppna 3D-vyn en gång (modellen läses in där) – då kan fundamenten ritas här.</div>` : "";
  host.innerHTML = `<div class="row" style="align-items:center;"><b>3D-modell i ritningen</b><span class="grow"></span>${list.length ? `<button id="prMdlPick" class="${pr.mdlPick ? "active" : ""}" title="Klicka på ett objekt i ritningen för att dölja det (Ctrl+Z ångrar, Visa dolda tar tillbaka)"${el.locked ? " disabled" : ""}>👆 Dölj genom klick</button>` : ""}<button id="prMdlAdd" title="Lägg till ett modell-lager: t.ex. alla fundament (IFC-klass eller Organizer-grupp) i egen färg">+ Lägg till</button></div>${hint}`
    + list.map(c => `<div class="pr-mdl" data-id="${c.id}" style="margin-top:8px;padding:8px;border:1px solid var(--border);border-radius:8px;${c.on ? "" : "opacity:.6;"}">
      <div class="row" style="align-items:center;gap:6px;"><label class="check" style="margin:0;" title="Tänd/släck lagret i utskriften"><input type="checkbox" data-k="on"${c.on ? " checked" : ""}/></label><input type="text" data-k="name" value="${escHtml(c.name || "")}" style="flex:1;min-width:0;" placeholder="Namn"><button class="icon ghost" data-k="del" title="Ta bort lagret">🗑</button></div>
      <div class="row" style="margin-top:6px;gap:6px;"><select data-k="src" title="Vad som ska ritas"><option value="cls"${c.src === "cls" ? " selected" : ""}>IFC-klass</option><option value="org"${c.src === "org" ? " selected" : ""}>Organizer-grupp</option><option value="all"${c.src === "all" ? " selected" : ""}>Hela modellen</option></select>${c.src === "all" ? "" : `<select data-k="${c.src === "org" ? "org" : "cls"}" style="flex:1;min-width:0;" title="${c.src === "org" ? "Grupp i Trimble Connects Organizer (hämtad i 3D-vyn, Grupper)" : "Objekt med den IFC-klassen"}">${prMdlOptions(c)}</select>`}</div>
      <div class="row" style="margin-top:6px;gap:6px;align-items:center;"><input type="color" class="pr-color" data-k="color" value="${escHtml(c.color || "#e11d48")}" style="width:44px;flex:0 0 44px;" title="Färg"><label class="check" style="margin:0;"><input type="checkbox" data-k="fill"${c.fill !== false ? " checked" : ""}/> Fylld</label><span class="grow"></span><span class="muted" title="Fyllningens täckning">%</span><input type="number" data-k="alpha" min="0" max="100" step="5" value="${c.alpha == null ? 35 : c.alpha}" style="width:56px;"><span class="muted" title="Linjetjocklek på papperet">mm</span><input type="number" data-k="lw" min="0.01" max="2" step="0.01" value="${c.lw || 0.25}" style="width:60px;"></div>
      <div class="row" style="margin-top:6px;align-items:center;"><div class="hint prmdl-info grow" style="margin:0;">…</div>${(c.hide || []).length ? `<button data-k="unhide" title="Visa de dolda objekten igen">Visa ${(c.hide || []).length} dolda</button>` : ""}</div></div>`).join("");
  const find = id => (el.mdl || []).find(x => x.id === id);
  const upd = (fn, redraw = true) => { if (typeof pushUndo === "function") pushUndo(); fn(); pr.dirty = true; if (typeof mapPreviews !== "undefined") { mapPreviews.delete(el.id); mapPending.delete(el.id); } if (redraw) { prMdlPanel(); drawPrintPage(); } };
  const pk = document.getElementById("prMdlPick");
  if (pk) pk.onclick = () => { pr.mdlPick = !pr.mdlPick; if (pr.mdlPick) { pr.panMode = false; pr.objMode = false; setPrintStatus("Klicka på ett modellobjekt i ritningen för att dölja det. Klicka på knappen igen när du är klar."); } renderPrintProps(); drawPrintPage(); };
  document.getElementById("prMdlAdd").onclick = () => upd(() => {
    const cl = prMdlClasses(), foot = cl.find(([k]) => /footing|pile|foundation/i.test(k));
    (el.mdl = el.mdl || []).push({ ...PRMDL_DEF, id: "m" + Date.now().toString(36) + (prMdlSeq++), name: "Fundament", cls: foot ? foot[0] : "", src: foot ? "cls" : (typeof l3orgFlat === "function" && l3orgFlat().length ? "org" : "all") });
  });
  host.querySelectorAll(".pr-mdl").forEach(row => {
    const c = find(row.dataset.id); if (!c) return;
    row.querySelectorAll("[data-k]").forEach(inp => {
      const k = inp.dataset.k;
      if (k === "del") { inp.onclick = () => upd(() => { el.mdl = el.mdl.filter(x => x !== c); }); return; }
      if (k === "unhide") { inp.onclick = () => upd(() => { c.hide = []; }); return; }
      inp.onchange = () => upd(() => {
        if (inp.type === "checkbox") c[k] = inp.checked; else if (inp.type === "number") c[k] = Number(inp.value); else c[k] = inp.value;
        if (k === "src") { c.org = ""; c.hide = []; if (!c.name || /^(Fundament|Modell)/.test(c.name)) c.name = c.name || "Modell"; }
        if (k === "org" && inp.value && typeof l3orgFind === "function") { const n = l3orgFind(inp.value); if (n && (!c.name || c.name === "Fundament" || c.name === "Modell")) c.name = n.name; }
      });
    });
    // Räkna (utan att frysa) och visa vad som kommer med
    const info = row.querySelector(".prmdl-info");
    setTimeout(async () => {
      try { await prMdlPrepare({ mdl: [{ ...c, on: true }] }); const s = prMdlStats(c);
        info.textContent = !models.length ? "Modellen är inte inläst." : !s.n ? (c.src === "all" ? "Inga objekt." : "Inga objekt i urvalet – välj grupp/klass.") : `${s.n} objekt · ${s.loops} konturer · ${Math.round(s.area).toLocaleString("sv-SE")} m² i plan${s.none ? ` · ⚠ ${s.none} utan kontur` : ""}${s.capped ? " · ⚠ modellen är nedskuren vid inläsning (kan sakna objekt)" : ""}`;
        info.style.color = s.none || s.capped ? "#b45309" : "";
      } catch (e) { info.textContent = "Kunde inte räkna: " + e.message; }
    }, 0);
  });
}

window.addEventListener("load", () => {
  const o = window.renderPrintProps;
  if (typeof o === "function") window.renderPrintProps = function (onlyPos) { const r = o.apply(this, arguments); if (!onlyPos) { try { prMdlPanel(); } catch (e) { console.warn("3D-modell i ritningen", e); } } return r; };
});
