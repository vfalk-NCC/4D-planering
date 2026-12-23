/* Lägesplan – fler ritverktyg i DXF-redigeringen (Victor 2026-12-02: "tänk dig hur AutoCAD är upplagt och lägg till verktyg därefter"):
   Rektangel (R), Cirkel (C), Förskjut (O) och Spegla (M). Knapparna och genvägarna ligger i lagesplan-cadeditpanel.js; pekarhändelserna kopplas in av lagesplan-cadedit.js
   (cdeToolDown, cdeToolMove, cdeToolDraw). Allt går att ångra (Ctrl+Z) och hamnar på det aktiva lagret (Förskjut: samma lager som linjen). */

function cdeCirclePts(c, r, n = 72) { const out = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } out.push(out[0].slice()); return out; }
/* Ny linje på ett lager (ångra-bar). Returnerar linjen eller null (lagret är låst/släckt). */
function cdeAddEnt(pts, label, layer, color) {
  layer = layer || cde.curLayer || (cde.rec.layers[0] || {}).name || "0";
  if (cde.locked.has(layer)) { setSaveStatus(`⚠ Lagret ${layer} är låst – välj ett annat aktivt lager eller lås upp det.`); return null; }
  if (!cde.layerOn(layer)) { setSaveStatus(`⚠ Lagret ${layer} är släckt – tänd det eller välj ett annat aktivt lager.`); return null; }
  const col = color || (cde.newLayers.has(layer) ? cde.newLayers.get(layer) : ((cde.rec.layers.find(l => l.name === layer) || {}).color || "#1d4ed8")), en = { id: cde.next++, layer, color: col, pts: pts.map(q => [cdeR(q[0]), cdeR(q[1])]) };
  cdeOp2(label, () => { if (!cde.ents.includes(en)) cde.ents.push(en); cde.sel = new Set([en.id]); }, () => { cde.ents = cde.ents.filter(e => e !== en); cde.sel = new Set(); });
  return en;
}
/* Förskjuten kopia av en polylinje: dist > 0 = till vänster om ritriktningen. Hörn skärs ihop (max 4 × avståndet, annars fasas hörnet). */
function cdeOffsetPts(P0, dist) {
  const P = []; P0.forEach(p => { if (!P.length || Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 1e-9) P.push(p); });
  if (P.length < 2) return null;
  const closed = P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9, n = P.length - 1, seg = [];
  for (let i = 0; i < n; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dy), nx = -dy / L * dist, ny = dx / L * dist; seg.push({ a: [P[i][0] + nx, P[i][1] + ny], b: [P[i + 1][0] + nx, P[i + 1][1] + ny], d: [dx / L, dy / L] }); }
  const join = (s0, s1, v) => {
    const c = s0.d[0] * s1.d[1] - s0.d[1] * s1.d[0]; if (Math.abs(c) < 1e-9) return [s0.b];
    const t = ((s1.a[0] - s0.a[0]) * s1.d[1] - (s1.a[1] - s0.a[1]) * s1.d[0]) / c, x = [s0.a[0] + s0.d[0] * t, s0.a[1] + s0.d[1] * t];
    return Math.hypot(x[0] - v[0], x[1] - v[1]) > 4 * Math.abs(dist) ? [s0.b, s1.a] : [x];
  };
  const out = []; if (closed) { out.push(...join(seg[n - 1], seg[0], P[0])); } else out.push(seg[0].a);
  for (let i = 1; i < n; i++) out.push(...join(seg[i - 1], seg[i], P[i]));
  if (!closed) out.push(seg[n - 1].b); else out.push(out[0].slice());
  return out;
}
const cdeSideOf = (P, m) => { let best = 1e18, sgn = 1; for (let i = 1; i < P.length; i++) { const d = cdeSegDist(m[0], m[1], P[i - 1], P[i]); if (d < best) { best = d; sgn = (P[i][0] - P[i - 1][0]) * (m[1] - P[i - 1][1]) - (P[i][1] - P[i - 1][1]) * (m[0] - P[i - 1][0]) >= 0 ? 1 : -1; } } return { d: best, sgn }; };
const cdeReflect = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, fx = a[0] + dx * t, fy = a[1] + dy * t; return [cdeR(2 * fx - p[0]), cdeR(2 * fy - p[1])]; };

/* Pekaren nedtryckt med ett av de nya verktygen aktivt. true = hanterat. */
function cdeToolDown(e, m) {
  const t = cde.tool; if (CDEV[t]) return CDEV[t](e, m);   // verktygen i lagesplan-cadverktyg.js
  if (t !== "rect" && t !== "circ" && t !== "offset" && t !== "mirror") return false;
  const tol = cdeTolM(), pt = cdePt(m, t === "rect" || t === "offset" ? null : cde.sh && cde.sh.a, e);
  if (t === "rect" || t === "circ") {
    if (!cde.sh) { cde.sh = { kind: t, a: pt }; cde.mouse = pt; setSaveStatus(t === "rect" ? "▭ Klicka motsatta hörnet." : "◯ Klicka en punkt på cirkeln (radien)."); cdeSoon(); return true; }
    const a = cde.sh.a; cde.sh = null; cde.mouse = null;
    if (Math.hypot(pt[0] - a[0], pt[1] - a[1]) < tol * 0.6) { setSaveStatus("Avbröts – punkten låg på första punkten."); cdeSoon(); return true; }
    const en = t === "rect" ? cdeAddEnt(cdeRuta(a, pt).pts, "ritad rektangel") : cdeAddEnt(cdeCirclePts(a, Math.hypot(pt[0] - a[0], pt[1] - a[1])), "ritad cirkel");
    if (en) setSaveStatus(t === "rect" ? `Rektangel på lagret ${en.layer}: ${cdeFmt(cdeRuta(a, pt).w)} × ${cdeFmt(cdeRuta(a, pt).h)} m.` : `Cirkel på lagret ${en.layer}: radie ${cdeFmt(Math.hypot(pt[0] - a[0], pt[1] - a[1]))} m.`);
    cdeRefresh(); return true;
  }
  if (t === "offset") {
    if (!cde.sh) {
      const h = cdeHit(m); if (!h) { setSaveStatus("⇉ Klicka på en linje som ska förskjutas."); return true; }
      cde.sh = { kind: "offset", en: h }; cde.sel = new Set([h.id]); cdeRefresh(); setSaveStatus("⇉ Klicka åt vilket håll kopian ska ligga."); return true;
    }
    const en = cde.sh.en, side = cdeSideOf(en.pts, m), typed = cde.offNu || parseFloat(String((cde.bar && cde.bar.querySelector("#cdeOff") || {}).value || "").replace(",", ".")), d = typed > 0 ? typed : side.d;
    cde.sh = null; if (!(d > 1e-6)) { setSaveStatus("⇉ Avståndet är noll – klicka längre från linjen eller skriv ett avstånd."); return true; }
    const pts = cdeOffsetPts(en.pts, d * side.sgn); if (!pts) { setSaveStatus("⇉ Linjen går inte att förskjuta."); return true; }
    const ne = cdeAddEnt(pts, "förskjuten linje", en.layer, en.color);
    if (ne) setSaveStatus(`⇉ Förskjutning ${cdeFmt(d)} m på lagret ${ne.layer}. Klicka nästa linje, eller Esc.`); cdeRefresh(); return true;
  }
  // mirror
  if (!cdeSelAll().length) { setSaveStatus("⇋ Markera först det som ska speglas (välj Markera och klicka), välj sedan Spegla."); return true; }
  if (!cde.sh) { cde.sh = { kind: "mirror", a: pt }; cde.mouse = pt; setSaveStatus("⇋ Klicka andra punkten på spegellinjen."); cdeSoon(); return true; }
  const a = cde.sh.a; cde.sh = null; cde.mouse = null;
  if (Math.hypot(pt[0] - a[0], pt[1] - a[1]) < tol * 0.6) { setSaveStatus("Avbröts – spegellinjen behöver två skilda punkter."); cdeSoon(); return true; }
  const ang = Math.atan2(pt[1] - a[1], pt[0] - a[0]) * 180 / Math.PI, ents = cdeSelEnts().filter(x => !cde.locked.has(x.layer)), texts = cdeSelTexts().filter(x => !cde.locked.has(x.layer));
  const newEnts = ents.map(x => ({ id: cde.next++, layer: x.layer, color: x.color, pts: x.pts.map(p => cdeReflect(p, a, pt)) }));
  const newTexts = texts.map(x => { const r = cdeReflect([x.x, x.y], a, pt); return cdeMkText({ ...x, id: "t" + cde.next++, x: r[0], y: r[1], rot: ((2 * ang - (x.rot || 0)) % 360 + 360) % 360 }); });
  cdeOp2("speglat", () => { newEnts.forEach(x => { if (!cde.ents.includes(x)) cde.ents.push(x); }); newTexts.forEach(x => { if (!cde.texts.includes(x)) cde.texts.push(x); }); cde.sel = new Set([...newEnts.map(x => x.id), ...newTexts.map(x => x.id)]); },
    () => { const s1 = new Set(newEnts), s2 = new Set(newTexts); cde.ents = cde.ents.filter(x => !s1.has(x)); cde.texts = cde.texts.filter(x => !s2.has(x)); cde.sel = new Set(); });
  setSaveStatus(`⇋ Speglade ${newEnts.length + newTexts.length} objekt (kopiorna är markerade). Klicka två nya punkter för att spegla igen, eller Esc.`); cdeRefresh(); return true;
}
/* Musen rör sig med ett pågående verktyg: gummiband */
function cdeToolMove(e) {
  if (!cde.sh || !e.target || !e.target.closest || !e.target.closest("#viewport")) return;
  const m = cdeToModel(stagePoint(e)); cde.mouse = cde.sh.kind === "offset" ? m : cdePt(m, cde.sh.kind === "rect" ? null : cde.sh.b || cde.sh.a, e); cdeSoon();
}
/* Förhandsvisningen (ritas på den dynamiska duken, stage-pixlar) */
function cdeToolDraw(ctx, fontPx) {
  if (!cde.sh) return;
  const sh = cde.sh, mp = p => mToPx(p); ctx.save(); ctx.strokeStyle = "#7a3fc4"; ctx.lineWidth = fontPx * 0.13; ctx.setLineDash([fontPx * 0.5, fontPx * 0.3]);
  const line = pts => { ctx.beginPath(); pts.forEach((p, i) => { const q = mp(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); };
  if (cdeVRita(ctx, fontPx, line)) { ctx.restore(); return; }
  if (sh.kind === "offset") { line(sh.en.pts); if (cde.mouse) { const sd = cdeSideOf(sh.en.pts, cde.mouse), v = cdeNum("cdeOff") || sd.d, P = v > 0 && cdeOffsetPts(sh.en.pts, v * sd.sgn); if (P) { ctx.setLineDash([]); line(P); cdeEtikett(ctx, fontPx, cde.mouse, `${cdeFmt(v)} m`); } } }
  else if (cde.mouse) {
    const a = sh.a, b = cde.mouse;
    if (sh.kind === "rect") line(cdeRuta(a, b).pts); else if (sh.kind === "circ") line(cdeCirclePts(a, Math.hypot(b[0] - a[0], b[1] - a[1]), 64)); else if (sh.kind === "mirror") { line([a, b]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6) cdeSpok(ctx, p => cdeReflect(p, a, b)); }
    cdeEtikett(ctx, fontPx, b, sh.kind === "circ" ? `r ${cdeFmt(Math.hypot(b[0] - a[0], b[1] - a[1]))} m` : sh.kind === "rect" ? `${cdeFmt(cdeRuta(a, b).w)} × ${cdeFmt(cdeRuta(a, b).h)} m` : `${cdeFmt(Math.hypot(b[0] - a[0], b[1] - a[1]))} m`);
  }
  ctx.restore();
}
