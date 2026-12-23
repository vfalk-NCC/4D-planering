/* Lägesplan – CAD-redigeringens verktygslåda: fästpunkter, rakt läge och skrivna mått som gäller i alla verktyg, samt verktygen Flytta, Kopiera, Klistra in, Vrid, Skala,
   Båge, Text, Avrunda hörn, Dela, Förena, Dela upp och Mät. Används av lagesplan-cadedit.js (pekare, tangenter, duk) och lagesplan-cadedittools.js. Allt går att ångra. */

/* ==== Fästpunkter ==== */
const CDE_FAST = [["end", "Ändpunkt och hörn"], ["mid", "Mittpunkt"], ["int", "Skärning"], ["cen", "Centrum"], ["perp", "Vinkelrätt"], ["near", "Närmast på linjen"]];
const CDE_FNAMN = { end: "Ände", mid: "Mitt", int: "Skärning", cen: "Centrum", perp: "Vinkelrätt", near: "På linjen" };
Object.assign(cde, { fs: { end: 1, mid: 1, int: 1, cen: 1, perp: 1, near: 0 }, fastPa: true, rakt: false, tona: true, typed: "", fast: null, force: null, sist: null, buf: null, radie: 0 });
try { const v = JSON.parse(localStorage.getItem("cde-fast") || "null"); if (v) { Object.assign(cde.fs, v.fs); cde.fastPa = v.pa !== false; cde.tona = v.tona !== false; } } catch (e) { /* standard */ }
const cdeSparaVal = () => { try { localStorage.setItem("cde-fast", JSON.stringify({ fs: cde.fs, pa: cde.fastPa, tona: cde.tona })); } catch (e) { /* privat läge */ } };
const cdeFont = () => 12 / Math.max(view.scale, 1e-4);
const cdeD = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cdeNum = id => { const el = document.getElementById(id), v = el ? parseFloat(String(el.value).replace(",", ".")) : NaN; return isFinite(v) ? v : 0; };
/* Mitten på en sluten cirkel (många punkter på samma avstånd), annars null. */
function cdeCirkelMitt(P) {
  const n = P.length - 1; if (n < 24 || cdeD(P[0], P[n]) > 1e-6) return null; let x = 0, y = 0; for (let i = 0; i < n; i++) { x += P[i][0]; y += P[i][1]; } const c = [x / n, y / n], r = cdeD(c, P[0]);
  for (let i = 1; i < n; i++) if (Math.abs(cdeD(c, P[i]) - r) > r * 0.01) return null; return c;
}
/* Närmaste fästpunkt vid m: { p, k }. base = punkten man ritar från (för vinkelrätt), skip = id:n som inte räknas. */
function cdeFast(m, base, skip) {
  if (!cde.fastPa) return null; const tol = cdeTolM() * 1.2, L = cdeEnts(), S = cde.fs, seg = []; let best = null, bs = tol, nara = null, nd = tol * 0.8;
  const prov = (p, k, w) => { const d = cdeD(p, m); if (d < tol && d * w < bs) { bs = d * w; best = { p: [p[0], p[1]], k }; } };
  for (const i of cdeQuery(m[0] - tol, m[1] - tol, m[0] + tol, m[1] + tol)) {
    const e = L[i], P = e.pts, n = P.length; if (skip && skip.has(e.id)) continue; const kurva = n > 24, c = S.cen && kurva ? cdeCirkelMitt(P) : null; if (c) prov(c, "cen", 1);
    if (S.end && !c) { if (kurva) { prov(P[0], "end", 0.8); prov(P[n - 1], "end", 0.8); } else for (const p of P) prov(p, "end", 0.8); }
    for (let j = 1; j < n; j++) {
      const a = P[j - 1], b = P[j]; if (S.mid && !kurva) prov([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], "mid", 1);
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue; const t = Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / L2)), q = [a[0] + dx * t, a[1] + dy * t], d = cdeD(q, m); if (d > tol) continue;
      if (seg.length < 60) seg.push([a, b, e.id, j]); if (S.near && d < nd) { nd = d; nara = { p: q, k: "near" }; }
      if (S.perp && base) { const u = ((base[0] - a[0]) * dx + (base[1] - a[1]) * dy) / L2; if (u >= 0 && u <= 1) { const f = [a[0] + dx * u, a[1] + dy * u]; if (cdeD(f, base) > tol) prov(f, "perp", 1.1); } }
    }
  }
  if (S.int) for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) { if (seg[i][2] === seg[j][2] && Math.abs(seg[i][3] - seg[j][3]) < 2) continue; const x = dxfSegX(seg[i][0], seg[i][1], seg[j][0], seg[j][1]); if (x) prov([x.x, x.y], "int", 0.85); }
  return best || nara;
}
/* Rakt läge: vågrätt eller lodrätt på ritningen från base. */
function cdeRakt(m, base) { const A = mToPx(base), B = mToPx(m), dx = B[0] - A[0], dy = B[1] - A[1]; return cdeToModel(Math.abs(dx) >= Math.abs(dy) ? [B[0], A[1]] : [A[0], B[1]]); }
/* Punkten verktyget ska använda: skrivet mått → fästpunkt (Alt släpper) → rakt läge (F8 eller Skift) → fritt. */
function cdePt(m, base, e) {
  if (cde.force) return cde.force.slice(); cde.fast = e && e.altKey ? null : cdeFast(m, base); if (cde.fast) return [cdeR(cde.fast.p[0]), cdeR(cde.fast.p[1])];
  if (base && !!cde.rakt !== !!(e && e.shiftKey)) m = cdeRakt(m, base); return [cdeR(m[0]), cdeR(m[1])];
}
/* Rektangel längs ritningens kanter, även när ritningen är vriden mot modellen. */
function cdeRuta(a, b) { const A = mToPx(a), B = mToPx(b), r = p => [cdeR(p[0]), cdeR(p[1])], p = r(cdeToModel([B[0], A[1]])), q = r(cdeToModel([A[0], B[1]])); return { pts: [a, p, b, q, a], w: cdeD(a, p), h: cdeD(a, q) }; }
/* Punkten dx åt höger och dy uppåt på ritningen från base (meter). */
function cdeFran(base, dx, dy) { const A = mToPx(base), E = mToPx([base[0] + 1, base[1]]), k = Math.hypot(E[0] - A[0], E[1] - A[1]); return cdeToModel([A[0] + dx * k, A[1] - dy * k]); }
function cdeFastRita(ctx, f) {
  const q = mToPx(cde.fast.p), r = f * 0.5, k = cde.fast.k; ctx.save(); ctx.strokeStyle = "#15803d"; ctx.lineWidth = f * 0.16; ctx.setLineDash([]); ctx.beginPath();
  if (k === "end") ctx.rect(q[0] - r, q[1] - r, 2 * r, 2 * r); else if (k === "mid") { ctx.moveTo(q[0], q[1] - r); ctx.lineTo(q[0] + r, q[1] + r); ctx.lineTo(q[0] - r, q[1] + r); ctx.closePath(); } else if (k === "cen") ctx.arc(q[0], q[1], r, 0, 7);
  else if (k === "perp") { ctx.moveTo(q[0] - r, q[1] - r); ctx.lineTo(q[0] - r, q[1] + r); ctx.lineTo(q[0] + r, q[1] + r); ctx.moveTo(q[0] - r, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + r); } else { ctx.moveTo(q[0] - r, q[1] - r); ctx.lineTo(q[0] + r, q[1] + r); ctx.moveTo(q[0] + r, q[1] - r); ctx.lineTo(q[0] - r, q[1] + r); }
  ctx.stroke(); ctx.font = `600 ${f * 0.9}px "Open Sans", Arial`; ctx.fillStyle = "#15803d"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.lineWidth = f * 0.25; ctx.strokeStyle = "#fff"; ctx.strokeText(CDE_FNAMN[k], q[0] + r * 1.6, q[1] - r * 1.2); ctx.fillText(CDE_FNAMN[k], q[0] + r * 1.6, q[1] - r * 1.2); ctx.restore();
}
/* Etikett vid pekaren: måttet, eller det man håller på att skriva. */
function cdeEtikett(ctx, f, p, txt) {
  const q = mToPx(p), t = cde.typed ? cde.typed + " ↵" : txt; if (!t) return; ctx.save(); ctx.setLineDash([]); ctx.font = `600 ${f}px "Open Sans", Arial`; const w = ctx.measureText(t).width + f * 0.9; ctx.fillStyle = cde.typed ? "#1c2126" : "#7a3fc4"; ctx.fillRect(q[0] + f, q[1] + f * 0.7, w, f * 1.6); ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(t, q[0] + f * 1.45, q[1] + f * 1.55); ctx.restore();
}

/* ==== Rita punkt för punkt (Linje och Fortsätt) ==== */
function cdeRitPunkt(pt, klar) {
  const A = cde.drawPts || (cde.drawPts = []), last = A[A.length - 1]; if (last && cdeD(pt, last) < (cde.force ? 1e-6 : cdeTolM() * 0.6)) { cdeFinishDraw(); return; }
  A.push(pt); if (klar && A.length >= 2) { cdeFinishDraw(); return; }
  setSaveStatus(`Punkt ${A.length}. Klicka nästa punkt eller skriv en längd. Enter avslutar${A.length > 2 ? ", C sluter linjen" : ""}, Backsteg tar bort senaste, Esc avbryter.`); cdeSoon();
}

/* ==== Skriva mått: "5,2" = längd i pekarens riktning, "3;2" = åt höger och uppåt (rektangel: bredd och höjd), "5<30" = längd och vinkel ==== */
const cdeBas = () => (cde.drawPts && cde.drawPts.length ? cde.drawPts[cde.drawPts.length - 1] : cde.sh ? cde.sh.b || cde.sh.a || null : null);
const cdeFarSkriva = () => !!cde.tool && (cde.tool === "fillet" || cde.tool === "offset" || !!cdeBas());
function cdePunktIn(pt) { cde.force = [cdeR(pt[0]), cdeR(pt[1])]; try { if (cde.tool === "draw" || cde.tool === "cont") cdeRitPunkt(cde.force.slice(), false); else cdeToolDown({ shiftKey: false }, cde.force); } finally { cde.force = null; cde.fast = null; } }
function cdeAnge() {
  const s = cde.typed, T = cde.tool, n = x => parseFloat(String(x).replace(",", ".")), par = s.split(/[;*]/).map(n), pol = s.split("<").map(n), v = n(s), b = cdeBas(), sh = cde.sh; cde.typed = ""; cdeSoon();
  const fel = t => { setSaveStatus("⚠ " + t); }; if (!isFinite(v)) return fel("Skriv ett mått i siffror, till exempel 5,2.");
  if (T === "fillet") { cdeSatt("cdeRad", Math.max(0, v)); cde.radie = Math.max(0, v); setSaveStatus(cde.radie ? `Radie ${cdeFmt(cde.radie)} m. Klicka den ena linjen, sedan den andra.` : "Radie 0: linjerna möts i ett skarpt hörn."); return; }
  if (T === "offset") { if (!(v > 0)) return fel("Avståndet måste vara större än noll."); cdeSatt("cdeOff", v); if (sh && cde.mouse) cdeToolDown({}, cde.mouse); else setSaveStatus(`Avstånd ${cdeFmt(v)} m. Klicka på en linje.`); return; }
  if (!b) return; if (T === "rot") { cdeTfGor({ f: cdeVridF(sh.a, v), rot: v, k: 1 }, "vridet", `Vred ${cdeFmt(v)}°.`); return; }
  if (T === "scale") { if (!(v > 0)) return fel("Skalan måste vara större än noll."); cdeTfGor({ f: cdeSkalF(sh.a, v), rot: 0, k: v }, "skalat", `Skalade ${cdeFmt(v)} gånger.`); return; }
  const mus = cde.mouse || cdeFran(b, 1, 0), A = mToPx(b), M = mToPx(mus);
  if (T === "rect") { const w = Math.abs(v), h = Math.abs(par.length > 1 ? par[1] : v); if (!(w > 0) || !(h > 0)) return fel("Skriv bredd och höjd, till exempel 6;4."); return cdePunktIn(cdeFran(b, M[0] < A[0] ? -w : w, M[1] > A[1] ? -h : h)); }
  if (par.length > 1 && isFinite(par[1])) return cdePunktIn(cdeFran(b, par[0], par[1]));
  if (pol.length > 1 && isFinite(pol[1])) { const a = pol[1] * Math.PI / 180; return cdePunktIn(cdeFran(b, pol[0] * Math.cos(a), pol[0] * Math.sin(a))); }
  if (T === "circ") return v > 0 ? cdePunktIn([b[0] + v, b[1]]) : fel("Radien måste vara större än noll.");
  const L = cdeD(b, mus); if (!v) return fel("Längden är noll."); if (L < 1e-6) return fel("Peka åt det håll måttet ska gå."); cdePunktIn([b[0] + (mus[0] - b[0]) / L * v, b[1] + (mus[1] - b[1]) / L * v]);
}
const cdeSatt = (id, v) => { const e = document.getElementById(id); if (e) e.value = cdeFmt(v); };
/* Tangenter som gäller före de vanliga. true = hanterad. */
function cdeTangent(e) {
  const k = e.key, ctrl = e.ctrlKey || e.metaKey, l = k.toLowerCase();
  if (ctrl && !e.altKey && !e.shiftKey) { if (l === "a") { cdeAllt(); return true; } if (l === "c" && cdeSelAll().length) { cdeKopieraUt(); return true; } if (l === "x" && cdeSelAll().length) { cdeKopieraUt(); cdeDoDelete(); return true; } if (l === "v" && cde.buf) { cdeKlistra(); return true; } return false; }
  if (ctrl || e.altKey) return false; if (k === "F8") { cdeVaxla("rakt"); return true; } if (k === "F3") { cdeVaxla("fastPa"); return true; }
  if (cde.typed) { if (k === "Enter") { cdeAnge(); return true; } if (k === "Backspace") { cde.typed = cde.typed.slice(0, -1); cdeSoon(); return true; } if (k === "Escape") { cde.typed = ""; cdeSoon(); return true; } if (/^[\d.,;*<-]$/.test(k)) { cde.typed += k; cdeSoon(); return true; } if (k.length === 1) return true; return false; }
  if (/^[\d-]$/.test(k) && cdeFarSkriva()) { cde.typed = k; cdeSoon(); return true; }
  if (l === "c" && (cde.tool === "draw" || cde.tool === "cont") && cde.drawPts && cde.drawPts.length > 2) { cdeSlut(); return true; }
  if (l === "j" && !cde.drawPts) { cdeForena(); return true; } if (l === "x" && !cde.drawPts) { cdeDelaUpp(); return true; }
  if (k === "Enter" && !cde.tool && cde.sist && !(e.target && e.target.closest && e.target.closest("button"))) { cdeSetTool(cde.sist); return true; }
  return false;
}
function cdeSlut() { if (cde.tool === "cont" && cde.contSel) { const P = cde.contSel.en.pts, q = cde.contSel.end === "end" ? P[0] : P[P.length - 1]; cde.drawPts.push(q.slice()); } else cde.drawPts.push(cde.drawPts[0].slice()); cdeFinishDraw(); }
function cdeVaxla(n) { cde[n] = !cde[n]; cdeSparaVal(); cdeKnappar(); if (n === "tona") document.body.classList.toggle("cde-tona", cde.tona); else setSaveStatus(n === "rakt" ? (cde.rakt ? "Rakt läge på: linjer går vågrätt eller lodrätt (Skift släpper tillfälligt)." : "Rakt läge av (håll Skift för att rita rakt).") : cde.fastPa ? "Fästpunkter på (Alt släpper tillfälligt)." : "Fästpunkter av."); cdeSoon(); }
function cdeAllt(lager) { const ok = x => !x.del && cde.layerOn(x.layer) && !cde.locked.has(x.layer) && (lager == null || x.layer === lager); cde.sel = new Set([...cde.ents.filter(ok), ...cde.texts.filter(ok)].map(x => x.id)); cdeRefresh(); setSaveStatus(`${cde.sel.size} objekt markerade${lager == null ? "" : ` på lagret ${lager}`}.`); }

/* ==== Flytta, kopiera, klistra in, vrid och skala med punkter ==== */
const cdeVridF = (c, g) => { const a = g * Math.PI / 180, C = Math.cos(a), S = Math.sin(a); return p => { const x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * C - y * S, c[1] + x * S + y * C]; }; };
const cdeSkalF = (c, k) => p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
function cdeTf(sh, pt) {
  if (!pt) return null; if (sh.kind === "move" || sh.kind === "copy" || sh.kind === "paste") { const dx = pt[0] - sh.a[0], dy = pt[1] - sh.a[1]; return { f: p => [p[0] + dx, p[1] + dy], rot: 0, k: 1, dx, dy }; } if (!sh.b) return null;
  if (sh.kind === "rot") { let g = (Math.atan2(pt[1] - sh.a[1], pt[0] - sh.a[0]) - Math.atan2(sh.b[1] - sh.a[1], sh.b[0] - sh.a[0])) * 180 / Math.PI; g = ((g + 540) % 360) - 180; return { f: cdeVridF(sh.a, g), rot: g, k: 1 }; }
  if (sh.kind === "scale") { const k = cdeD(pt, sh.a) / cdeD(sh.b, sh.a); return k > 1e-6 && isFinite(k) ? { f: cdeSkalF(sh.a, k), rot: 0, k } : null; } return null;
}
const cdeKopia = (x, T) => { const pts = x.pts.map(p => { const q = T.f(p); return [cdeR(q[0]), cdeR(q[1])]; }); return x.isText ? cdeMkText({ ...x, id: "t" + cde.next++, del: false, x: pts[0][0], y: pts[0][1], h: cdeR(x.h * T.k), rot: ((x.rot || 0) + T.rot) % 360 }) : { id: cde.next++, layer: x.layer, color: x.color, pts }; };
/* Byter ut linjer/texter: gamla tas bort, nya läggs till och markeras. Ett ångra-steg. */
function cdeByt(namn, bort, nya) {
  const N = new Set(nya), fore = new Set(cde.sel); cdeOp2(namn, () => { bort.forEach(x => { x.del = true; }); nya.forEach(x => (x.isText ? cde.texts : cde.ents).push(x)); cde.sel = new Set(nya.map(x => x.id)); }, () => { bort.forEach(x => { x.del = false; }); cde.ents = cde.ents.filter(x => !N.has(x)); cde.texts = cde.texts.filter(x => !N.has(x)); cde.sel = fore; });
}
const cdeLage = L => L.map(x => ({ pts: x.pts.map(p => p.slice()), rot: x.rot, h: x.h, s: x.s }));
function cdeOpLage(namn, L, fn) { const satt = S => L.forEach((x, i) => { x.pts = S[i].pts.map(p => p.slice()); if (x.isText) { x.rot = S[i].rot; x.h = S[i].h; x.s = S[i].s; } }), a = cdeLage(L); fn(); const b = cdeLage(L); satt(a); if (JSON.stringify(a) === JSON.stringify(b)) return false; cdeOp2(namn, () => satt(b), () => satt(a)); return true; }
function cdeTfGor(T, namn, text) {
  const L = cdeSelAll(); cde.sh = null; cde.mouse = null; cde.fast = null; if (!L.length) return;
  cdeOpLage(namn, L, () => L.forEach(x => { x.pts = x.pts.map(p => { const q = T.f(p); return [cdeR(q[0]), cdeR(q[1])]; }); if (x.isText) { x.rot = ((x.rot || 0) + T.rot + 360) % 360; x.h = cdeR(x.h * T.k); } })); cdeSetTool("sel"); setSaveStatus(text + " Ctrl+Z ångrar.");
}
/* Första steget: är inget markerat tar man objektet man klickar på. */
function cdeValj(m, text) { if (cdeSelAll().length) return false; const h = cdeTextHit(m) || cdeHit(m); if (!h) { setSaveStatus("Klicka på det som ska ändras, eller markera flera med en ruta först."); return true; } cde.sel = new Set([h.id]); cdeRefresh(); setSaveStatus(text); return true; }
const CDE_BAS = { move: "Klicka punkten du vill flytta från.", copy: "Klicka punkten du vill kopiera från.", rot: "Klicka punkten som ska ligga still.", scale: "Klicka punkten som ska ligga still." };
function cdeTvaPunkt(e, m) {
  const T = cde.tool; if (!cde.sh) { if (cdeValj(m, CDE_BAS[T])) return true; cde.sh = { kind: T, a: cdePt(m, null, e) }; cde.mouse = cde.sh.a.slice(); setSaveStatus(T === "move" || T === "copy" ? "Klicka dit det ska, eller skriv en längd (5,2) eller sträcka (3;2)." : T === "rot" ? "Skriv grader (moturs) och Enter, eller klicka en riktning att vrida från." : "Skriv skala (2 = dubbelt, 0,5 = hälften) och Enter, eller klicka en punkt att skala från."); cdeSoon(); return true; }
  const sh = cde.sh, pt = cdePt(m, sh.a, e);
  if ((T === "rot" || T === "scale") && !sh.b) { if (cdeD(pt, sh.a) < cdeTolM() * 0.6) { setSaveStatus("Klicka en bit från punkten som ligger still."); return true; } sh.b = pt; cde.mouse = pt.slice(); setSaveStatus(T === "rot" ? "Klicka den nya riktningen." : "Klicka hur långt ut punkten ska hamna."); cdeSoon(); return true; }
  const t = cdeTf(sh, pt); if (!t) return true;
  if (T === "copy") { const L = cdeSelAll().length ? cdeSelAll() : [], K = (sh.list || (sh.list = L)).map(x => cdeKopia(x, t)); cdeByt("kopierat", [], K); setSaveStatus(`Kopierade ${K.length} objekt. Klicka för en kopia till, Esc avslutar.`); return true; }
  cdeTfGor(t, { move: "flyttat", rot: "vridet", scale: "skalat" }[T], T === "move" ? `Flyttade ${cdeFmt(Math.hypot(t.dx, t.dy))} m.` : T === "rot" ? `Vred ${cdeFmt(Math.round(t.rot * 100) / 100)}°.` : `Skalade ${cdeFmt(t.k)} gånger.`); return true;
}
function cdeKopieraUt() { const L = cdeSelAll(); if (!L.length) return; const P = L.flatMap(x => x.pts), a = [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1]))]; cde.buf = { a, list: L.map(x => (x.isText ? cdeMkText({ ...x }) : { ...x, pts: x.pts.map(p => p.slice()) })) }; setSaveStatus(`${L.length} objekt kopierade. Klistra in med Ctrl+V.`); }
function cdeKlistra() { if (!cde.buf) return; cdeSetTool("sel"); cde.tool = "paste"; cde.sh = { kind: "paste", a: cde.buf.a, list: cde.buf.list }; cdeBarSync(); setSaveStatus("Klicka där det ska ligga. Esc avbryter."); cdeSoon(); }
function cdeKlistraIn(e, m) { if (!cde.sh) { cdeSetTool("sel"); return true; } const t = cdeTf(cde.sh, cdePt(m, null, e)), K = cde.sh.list.map(x => cdeKopia(x, t)), har = new Set(cdeLayerNames()); K.forEach(x => { if (!har.has(x.layer)) x.layer = cde.curLayer || (cde.rec.layers[0] || {}).name || "0"; }); cdeByt("inklistrat", [], K); cdeSetTool("sel"); setSaveStatus(`${K.length} objekt inklistrade.`); return true; }

/* ==== Båge, text och mått ==== */
function cdeBagePts(a, b, c) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), O = a, B = [b[0] - O[0], b[1] - O[1]], C = [c[0] - O[0], c[1] - O[1]], D = 2 * (B[0] * C[1] - B[1] * C[0]); void d; if (Math.abs(D) < 1e-9) return [a.slice(), c.slice()];
  const u = (C[1] * (B[0] ** 2 + B[1] ** 2) - B[1] * (C[0] ** 2 + C[1] ** 2)) / D, v = (B[0] * (C[0] ** 2 + C[1] ** 2) - C[0] * (B[0] ** 2 + B[1] ** 2)) / D, m = [O[0] + u, O[1] + v], r = Math.hypot(u, v), vk = p => Math.atan2(p[1] - m[1], p[0] - m[0]), T = 2 * Math.PI, n0 = x => ((x % T) + T) % T, a0 = vk(a), sb = n0(vk(b) - a0), sc = n0(vk(c) - a0), sv = sb <= sc ? sc : sc - T;
  const n = Math.max(2, Math.ceil(Math.abs(sv) / (Math.PI / 45))), ut = []; for (let i = 0; i <= n; i++) ut.push([m[0] + r * Math.cos(a0 + sv * i / n), m[1] + r * Math.sin(a0 + sv * i / n)]); ut[0] = a.slice(); ut[n] = c.slice(); return ut;
}
function cdeBage(e, m) {
  const sh = cde.sh, pt = cdePt(m, sh && (sh.b || sh.a), e); if (!sh) { cde.sh = { kind: "arc", a: pt }; cde.mouse = pt; setSaveStatus("Klicka en punkt som bågen ska gå igenom."); cdeSoon(); return true; }
  if (cdeD(pt, sh.b || sh.a) < 1e-6) return true; if (!sh.b) { sh.b = pt; setSaveStatus("Klicka bågens slutpunkt."); cdeSoon(); return true; }
  const P = cdeBagePts(sh.a, sh.b, pt); cde.sh = null; cde.mouse = null; const en = cdeAddEnt(P, "ritad båge"); if (en) setSaveStatus(`Båge på lagret ${en.layer}: ${cdeFmt(cdeLen(en.pts))} m.`); return true;
}
function cdeTexthojd() { if (cde.txtH) return cde.txtH; const H = cde.texts.filter(t => !t.del).map(t => t.h).sort((a, b) => a - b); return H.length ? H[H.length >> 1] : 0.5; }
async function cdeTextNy(pt) {
  const lager = cde.curLayer || (cde.rec.layers[0] || {}).name || "0"; if (cde.locked.has(lager) || !cde.layerOn(lager)) { setSaveStatus(`⚠ Lagret ${lager} är ${cde.locked.has(lager) ? "låst" : "släckt"}. Välj ett annat aktivt lager.`); return; }
  const s = await uiPrompt("Texten som ska stå på ritningen", ""); if (!cde.rec || !s || !s.trim()) return; const l = cde.rec.layers.find(q => q.name === lager), g = mToPx(pt), h = cdeToModel([g[0] + 100, g[1]]);
  const t = cdeMkText({ id: "t" + cde.next++, layer: lager, color: cde.newLayers.get(lager) || (l && l.color) || "#1d4ed8", x: pt[0], y: pt[1], h: cdeTexthojd(), rot: ((Math.atan2(h[1] - pt[1], h[0] - pt[0]) * 180 / Math.PI) + 360) % 360, s: s.trim(), al: "lb" }); cdeByt("ny text", [], [t]); setSaveStatus(`Text på lagret ${lager}. Höjden ändrar du i högermenyn.`);
}
async function cdeTextAndra(t) { const s = await uiPrompt("Ändra texten", t.s); if (!cde.rec || s == null || !s.trim() || s === t.s) return; cdeOpLage("ändrad text", [t], () => { t.s = s.trim(); }); }
function cdeMat(e, m) {
  const sh = cde.sh, pt = cdePt(m, sh && sh.a, e); if (!sh || sh.b) { cde.sh = { kind: "meas", a: pt }; cde.mouse = pt; setSaveStatus("Klicka punkten du vill mäta till."); cdeSoon(); return true; }
  const A = mToPx(sh.a), B = mToPx(pt), L = cdeD(sh.a, pt), k = L / (Math.hypot(B[0] - A[0], B[1] - A[1]) || 1); sh.b = pt; cde.mouse = pt; setSaveStatus(`Avstånd ${cdeFmt(L)} m (${cdeFmt(Math.abs(B[0] - A[0]) * k)} m i sidled, ${cdeFmt(Math.abs(B[1] - A[1]) * k)} m i höjdled). Klicka en ny punkt för att mäta igen.`); cdeSoon(); return true;
}

/* ==== Avrunda hörn, dela, förena och dela upp ==== */
function cdeSeg(m) { const en = cdeHit(m); if (!en) return null; let i = 1, b = 1e18; for (let j = 1; j < en.pts.length; j++) { const d = cdeSegDist(m[0], m[1], en.pts[j - 1], en.pts[j]); if (d < b) { b = d; i = j; } } return { en, i, m }; }
const cdeSluten = P => P.length > 3 && cdeD(P[0], P[P.length - 1]) < 1e-6;
/* Hörn mellan två sträckor. Returnerar { byt: [[linje, nya punkter]], bage } eller { fel }. */
function cdeHorn(A, B, r) {
  const enh = (p, q) => { const L = cdeD(p, q) || 1; return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; };
  const bage = (V, u, w, l1, l2) => {
    const th = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1]))); if (th < 1e-3 || Math.PI - th < 1e-3) return { fel: "Linjerna ligger i samma riktning." }; const t = r / Math.tan(th / 2); if (t > Math.min(l1, l2) + 1e-6) return { fel: `Radien är för stor. Störst här är ${cdeFmt(Math.floor(Math.min(l1, l2) * Math.tan(th / 2) * 100) / 100)} m.` };
    const h = [u[0] + w[0], u[1] + w[1]], hl = Math.hypot(...h), k = r / Math.sin(th / 2) / hl, C = [V[0] + h[0] * k, V[1] + h[1] * k], T1 = [V[0] + u[0] * t, V[1] + u[1] * t], T2 = [V[0] + w[0] * t, V[1] + w[1] * t], a0 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let s = Math.atan2(T2[1] - C[1], T2[0] - C[0]) - a0; s = ((s + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const n = Math.max(3, Math.ceil(Math.abs(s) / (Math.PI / 45))), P = []; for (let i = 0; i <= n; i++) P.push([C[0] + r * Math.cos(a0 + s * i / n), C[1] + r * Math.sin(a0 + s * i / n)]); P[0] = T1; P[n] = T2; return { T1, T2, P };
  };
  if (A.en === B.en) {
    const P = A.en.pts, n = P.length - 1; let i = Math.min(A.i, B.i), j = Math.max(A.i, B.i); if (i === j) return { fel: "Klicka på två olika sträckor." }; if (!(r > 0)) return { fel: "Hörnet är redan skarpt. Skriv en radie först." };
    const runt = cdeSluten(P) && i === 1 && j === n && n > 2; if (j - i !== 1 && !runt) return { fel: "Sträckorna möts inte. Klicka på två som ligger intill varandra." };
    if (runt) { const V = P[0], R = bage(V, enh(V, P[n - 1]), enh(V, P[1]), cdeD(V, P[n - 1]), cdeD(V, P[1])); return R.fel ? R : { byt: [[A.en, [R.T2, ...P.slice(1, -1), ...R.P]]] }; }
    const V = P[i], R = bage(V, enh(V, P[i - 1]), enh(V, P[j]), cdeD(V, P[i - 1]), cdeD(V, P[j])); return R.fel ? R : { byt: [[A.en, [...P.slice(0, i), ...R.P, ...P.slice(i + 1)]]] };
  }
  const S = [A, B].map(q => ({ ...q, p: q.en.pts[q.i - 1], q: q.en.pts[q.i], n: q.en.pts.length - 1 })), d1 = enh(S[0].p, S[0].q), d2 = enh(S[1].p, S[1].q), kr = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(kr) < 1e-6) return { fel: "Linjerna är parallella och möts aldrig." };
  const t = ((S[1].p[0] - S[0].p[0]) * d2[1] - (S[1].p[1] - S[0].p[1]) * d2[0]) / kr, V = [S[0].p[0] + d1[0] * t, S[0].p[1] + d1[1] * t];
  for (const s of S) { const d = s === S[0] ? d1 : d2; s.slut = (s.m[0] - V[0]) * d[0] + (s.m[1] - V[1]) * d[1] <= 0; /* sant = sträckans slut (q) flyttas till hörnet */ if (s.slut ? s.i !== s.n : s.i !== 1) return { fel: "Linjen fortsätter förbi hörnet. Dela den där först (Dela, B)." }; s.kvar = s.slut ? s.p : s.q; s.l = cdeD(V, s.kvar); if (s.l < 1e-6) return { fel: "Det blir ingen linje kvar på den sidan." }; }
  let T = [V, V], P = null; if (r > 0) { const R = bage(V, enh(V, S[0].kvar), enh(V, S[1].kvar), S[0].l, S[1].l); if (R.fel) return R; T = [R.T1, R.T2]; P = R.P; }
  return { byt: S.map((s, k) => { const Q = s.en.pts.map(p => p.slice()); Q[s.slut ? Q.length - 1 : 0] = T[k].slice(); return [s.en, Q]; }), bage: P };
}
function cdeAvrunda(e, m) {
  const h = cdeSeg(m); if (!h) { setSaveStatus("Klicka på en linje."); return true; } if (!cde.sh) { cde.sh = { kind: "fillet", A: h }; cde.sel = new Set([h.en.id]); cdeRefresh(); setSaveStatus("Klicka på den andra linjen."); return true; }
  const A = cde.sh.A, r = Math.max(0, cdeNum("cdeRad")), R = cdeHorn(A, h, r); if (R.fel) { setSaveStatus("⚠ " + R.fel); return true; } cde.sh = null;
  const rn = P => P.map(p => [cdeR(p[0]), cdeR(p[1])]), F = R.byt.map(([x]) => x.pts.map(p => p.slice())), E2 = R.byt.map(([, P]) => rn(P)), ny = R.bage ? { id: cde.next++, layer: A.en.layer, color: A.en.color, pts: rn(R.bage) } : null;
  cdeOp2(r ? "avrundat hörn" : "skarpt hörn", () => { R.byt.forEach(([x], i) => { x.pts = E2[i].map(p => p.slice()); }); if (ny) cde.ents.push(ny); cde.sel = new Set(); }, () => { R.byt.forEach(([x], i) => { x.pts = F[i].map(p => p.slice()); }); if (ny) cde.ents = cde.ents.filter(x => x !== ny); }); setSaveStatus(r ? `Hörnet avrundades med radie ${cdeFmt(r)} m.` : "Linjerna möts nu i ett hörn."); return true;
}
function cdeDelningspunkt(m) {
  const h = cdeSeg(m); if (!h) return null; const P = h.en.pts, a = P[h.i - 1], b = P[h.i], lagg = q => { const L2 = cdeD(a, b) ** 2 || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L2)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }, f = cdeFast(m, null); return { ...h, p: f && cdeD(lagg(f.p), f.p) < 1e-4 ? f.p : lagg(m), k: f && cdeD(lagg(f.p), f.p) < 1e-4 ? f.k : "near" };
}
function cdeDela(e, m) {
  const h = cdeDelningspunkt(m); if (!h) { setSaveStatus("Klicka på linjen där den ska delas."); return true; } const P = h.en.pts, p = [cdeR(h.p[0]), cdeR(h.p[1])], ren = L => L.filter((q, i) => !i || cdeD(q, L[i - 1]) > 1e-6), a = ren([...P.slice(0, h.i), p]), b = ren([p, ...P.slice(h.i)]), ny = pts => ({ id: cde.next++, layer: h.en.layer, color: h.en.color, pts: pts.map(q => q.slice()) });
  if (cdeSluten(P)) {   // en sluten form delas mellan två ställen
    if (cde.tool !== "break") cdeSetTool("break"); const f = cde.sh && cde.sh.kind === "break" && cde.sh.en === h.en ? cde.sh : null; if (!f || cdeD(f.p, p) < 1e-6) { cde.sh = { kind: "break", en: h.en, i: h.i, p }; cde.sel = new Set([h.en.id]); cdeRefresh(); setSaveStatus("Formen är sluten. Klicka på ett ställe till, så delas den i två."); return true; }
    const forst = f.i < h.i || (f.i === h.i && cdeD(P[h.i - 1], f.p) < cdeD(P[h.i - 1], p)), [u, w] = forst ? [f, { i: h.i, p }] : [{ i: h.i, p }, f], mitt = ren([u.p, ...P.slice(u.i, w.i), w.p]), rest = ren([w.p, ...P.slice(w.i), ...P.slice(1, u.i), u.p]); cde.sh = null; cdeByt("delad form", [h.en], [ny(mitt), ny(rest)]); setSaveStatus(`Formen är delad: ${cdeFmt(cdeLen(mitt))} m och ${cdeFmt(cdeLen(rest))} m.`); return true;
  }
  cde.sh = null;
  if (a.length < 2 || b.length < 2) { setSaveStatus("⚠ Där slutar linjen redan. Klicka en bit in på den."); return true; } cdeByt("delad linje", [h.en], [ny(a), ny(b)]); setSaveStatus(`Linjen är delad: ${cdeFmt(cdeLen(a))} m och ${cdeFmt(cdeLen(b))} m.`); return true;
}
/* Förenar markerade linjer vars ändar möts (inom 5 mm). */
function cdeForena() {
  const L = cdeSelEnts().filter(x => !cdeSluten(x.pts)); if (L.length < 2) { setSaveStatus("Markera minst två linjer vars ändar möts, välj sedan Förena."); return; } if (L.length > 2000) { setSaveStatus("⚠ Markera högst 2 000 linjer åt gången."); return; }
  const kvar = new Set(L), nya = [], bort = []; for (const x of L) { if (!kvar.has(x)) continue; kvar.delete(x); let P = x.pts.map(p => p.slice()), med = [x], mer = true; while (mer && !cdeSluten(P)) { mer = false; for (const y of kvar) { const Q = y.pts, s = P[P.length - 1], f = P[0], a = Q[0], b = Q[Q.length - 1], e = 0.005; if (cdeD(s, a) < e) P = P.concat(Q.slice(1)); else if (cdeD(s, b) < e) P = P.concat(Q.slice(0, -1).reverse()); else if (cdeD(f, b) < e) P = Q.slice(0, -1).concat(P); else if (cdeD(f, a) < e) P = Q.slice(1).reverse().concat(P); else continue; kvar.delete(y); med.push(y); mer = true; break; } } if (med.length > 1) { if (cdeD(P[0], P[P.length - 1]) < 0.005) P[P.length - 1] = P[0].slice(); bort.push(...med); nya.push({ id: cde.next++, layer: x.layer, color: x.color, pts: P.map(p => p.slice()) }); } }
  if (!nya.length) { setSaveStatus("⚠ Inga ändar möts bland de markerade linjerna."); return; } cdeByt("förenat", bort, nya); setSaveStatus(`${bort.length} linjer blev ${nya.length}.`);
}
function cdeDelaUpp() { const L = cdeSelEnts().filter(x => x.pts.length > 2); if (!L.length) { setSaveStatus("Markera en linje med flera hörn (till exempel en rektangel), välj sedan Dela upp."); return; } const N = L.flatMap(x => x.pts.slice(1).map((p, i) => ({ id: cde.next++, layer: x.layer, color: x.color, pts: [x.pts[i].slice(), p.slice()] }))); cdeByt("uppdelat", L, N); setSaveStatus(`Uppdelat i ${N.length} raka sträckor.`); }

const CDEV = { move: cdeTvaPunkt, copy: cdeTvaPunkt, rot: cdeTvaPunkt, scale: cdeTvaPunkt, paste: cdeKlistraIn, arc: cdeBage, meas: cdeMat, fillet: cdeAvrunda, "break": (e, m) => cdeDela(e, m), text: (e, m) => { cdeTextNy(cdePt(m, null, e)); return true; } };
/* Förhandsvisning av det som håller på att hända. true = ritat här. */
function cdeSpok(ctx, f, list) {
  const L = list || cdeSelAll(), rita = Q => { Q.forEach((p, i) => { const q = mToPx(f(p)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); }; ctx.save(); ctx.setLineDash([]); ctx.globalAlpha = 0.75; ctx.beginPath();
  if (L.length > 1500) { const P = L.flatMap(x => x.pts), X = P.map(p => p[0]), Y = P.map(p => p[1]), m = (A, g) => A.reduce((a, b) => g(a, b)), a = m(X, Math.min), b = m(X, Math.max), c = m(Y, Math.min), d = m(Y, Math.max); rita([[a, c], [b, c], [b, d], [a, d], [a, c]]); } else L.forEach(x => { if (x.isText) { const Q = cdeTextQuad(x); rita([...Q, Q[0]]); } else rita(x.pts); });
  ctx.stroke(); ctx.restore();
}
function cdeVRita(ctx, f, line) {
  const sh = cde.sh, p = cde.mouse; if (!CDEV[sh.kind]) return false; if (sh.kind === "fillet") return true; if (sh.kind === "break") { const q = mToPx(sh.p); ctx.setLineDash([]); ctx.fillStyle = "#7a3fc4"; ctx.beginPath(); ctx.arc(q[0], q[1], f * 0.36, 0, 7); ctx.fill(); return true; } if (!p) return true;
  if (sh.kind === "meas") { const b = sh.b || p; line([sh.a, b]); const t = cde.typed; if (sh.b) cde.typed = ""; cdeEtikett(ctx, f, b, `${cdeFmt(cdeD(sh.a, b))} m`); cde.typed = t; return true; }
  if (sh.kind === "arc") { if (!sh.b) { line([sh.a, p]); cdeEtikett(ctx, f, p, `${cdeFmt(cdeD(sh.a, p))} m`); } else { const P = cdeBagePts(sh.a, sh.b, p); line(P); cdeEtikett(ctx, f, p, `${cdeFmt(cdeLen(P))} m`); } return true; }
  if (sh.kind !== "paste") line([sh.a, p]); if (sh.b) line([sh.a, sh.b]); const T = cdeTf(sh, p); if (T) cdeSpok(ctx, T.f, sh.list);
  cdeEtikett(ctx, f, p, sh.kind === "paste" ? "" : !T ? (sh.kind === "rot" ? "grader" : "skala") : sh.kind === "rot" ? `${cdeFmt(Math.round(T.rot * 10) / 10)}°` : sh.kind === "scale" ? `${cdeFmt(Math.round(T.k * 100) / 100)} ×` : `${cdeFmt(Math.hypot(T.dx, T.dy))} m`); return true;
}

/* ==== Högerklick i ritningen: anpassat till det man pekar på ==== */
function cdeMeny(e) {
  if (cde.hogerDrog) { cde.hogerDrog = false; return; } const m = cdeToModel(stagePoint(e)), tol = cdeTolM() * 1.2, V = (t, k) => () => { cdeSetTool("sel"); cdeSetTool(t); };
  if (cde.drawPts || cde.sh) return n2Meny(e, "", [cde.drawPts && ["check", "Avsluta linjen", cdeFinishDraw, { k: "Enter", av: cde.drawPts.length < 2 }], cde.drawPts && ["reset", "Slut linjen till början", cdeSlut, { k: "C", av: cde.drawPts.length < 3 }], cde.drawPts && ["undo", "Ta bort senaste punkten", () => { cde.drawPts.pop(); if (!cde.drawPts.length) { cde.drawPts = null; cde.contSel = null; } cdeSoon(); }, { k: "Backsteg" }], "-", ["close", "Avbryt", () => { const t = cde.tool; cdeSetTool("sel"); if (t !== "paste") cdeSetTool(t); }, { k: "Esc" }]]);
  if (cde.tool) cdeSetTool("sel");
  for (const en of cdeSelEnts().slice(0, 6)) for (let i = 0; i < en.pts.length; i++) if (cdeD(en.pts[i], m) < tol) { const n = en.pts.length, ytter = i === 0 || i === n - 1, slut = cdeSluten(en.pts); return n2Meny(e, "Hörnpunkt", [["trash", "Ta bort punkten", () => cdeOp("borttagen hörnpunkt", L => { let P = L[0].pts.filter((_, j) => j !== i); if (slut && ytter) { P = L[0].pts.slice(1, -1); P.push(P[0].slice()); } L[0].pts = P; }, [en]), { av: n <= (slut ? 4 : 2) }], ["scissors", "Dela linjen här", () => cdeDela(null, en.pts[i]), { av: !slut && ytter }], !slut && ytter && ["pencil", "Fortsätt rita härifrån", () => { cdeSetTool("cont"); cde.contSel = { en, end: i ? "end" : "start" }; cde.drawPts = [en.pts[i].slice()]; cdeSoon(); }]]); }
  const h = cdeTextHit(m) || cdeHit(m); if (h && !cde.sel.has(h.id)) { cde.sel = new Set([h.id]); cdeRefresh(); }
  if (!h) return n2Meny(e, "", [["copy", "Klistra in", cdeKlistra, { k: "Ctrl+V", av: !cde.buf }], ["check", "Markera allt", () => cdeAllt(), { k: "Ctrl+A" }], cde.sist && ["reset", `Upprepa ${cdeNamn(cde.sist)}`, () => cdeSetTool(cde.sist), { k: "Enter" }], "-", ["maximize", "Visa hela ritningen", cdeZooma], ["eye", "Tänd alla lager", () => document.getElementById("cdeLyAll").click()], "-", ["undo", "Ångra", cdeUndo, { k: "Ctrl+Z", av: !cde.undo.length }]]);
  const S = cdeSelAll(), L = cdeSelEnts(), n = S.length, lag = h.layer;
  n2Meny(e, n > 1 ? `${n} objekt` : h.isText ? n2Kort2(h.s) : `Linje på ${n2Kort2(lag)}`, [
    n === 1 && h.isText && ["pencil", "Ändra texten", () => cdeTextAndra(h)], ["move", "Flytta", V("move"), { k: "V" }], ["copy", "Kopiera", V("copy"), { k: "K" }], ["rotate", "Vrid", V("rot"), { k: "W" }], ["maximize", "Skala", V("scale"), { k: "S" }], ["swap", "Spegla", V("mirror"), { k: "M" }], "-",
    L.length > 1 && ["link", "Förena", cdeForena, { k: "J" }], L.some(x => x.pts.length > 2) && ["scissors", "Dela upp i raka sträckor", cdeDelaUpp, { k: "X" }], cde.curLayer && cde.curLayer !== lag && ["layers", `Lägg på lagret ${n2Kort2(cde.curLayer)}`, () => { cdeDoLayer(cde.curLayer); cdeBarSync(); }], "-",
    ["target", "Markera allt på lagret", () => cdeAllt(lag)], ["filter", "Visa bara lagret", () => document.getElementById("cdeLyIso").click()], ["eyeoff", "Släck lagret", () => cdeLagerKnapp(lag, "eye"), { av: cde.newLayers.has(lag) }], ["lock", "Lås lagret", () => cdeLagerKnapp(lag, "lock")], "-", ["trash", "Ta bort", cdeDoDelete, { k: "Delete", fara: 1 }]]);
}
const cdeLagerRad = n => [...document.querySelectorAll("#cdeLayers [data-ly]")].find(r => r.dataset.ly === n);
function cdeLagerKnapp(n, k) { if (cde.lyQ) { cde.lyQ = ""; const q = document.getElementById("cdeLyQ"); if (q) q.value = ""; cdeLayersSync(true); } const r = cdeLagerRad(n), b = r && r.querySelector(`[data-lyk=${k}]`); if (b) b.click(); }
function cdeLagerMeny(e, n) {
  const pa = cde.layerOn(n), las = cde.locked.has(n), ny = cde.newLayers.has(n);
  n2Meny(e, n2Kort2(n), [["check", "Rita på det här lagret", () => { cde.curLayer = n; cdeBarSync(); }, { av: cde.curLayer === n }], ["target", "Markera allt på lagret", () => cdeAllt(n), { av: las || !pa }], cdeSelAll().length && ["layers", "Flytta det markerade hit", () => { cdeDoLayer(n); cdeBarSync(); }], "-", [pa ? "eyeoff" : "eye", pa ? "Släck" : "Tänd", () => cdeLagerKnapp(n, "eye"), { av: ny }], ["filter", "Visa bara det här", () => { cde.sel = new Set(); cde.curLayer = n; document.getElementById("cdeLyIso").click(); }], ["eye", "Tänd alla lager", () => document.getElementById("cdeLyAll").click()], [las ? "unlock" : "lock", las ? "Lås upp" : "Lås", () => cdeLagerKnapp(n, "lock")]]);
}
/* Zoomar så att hela ritningen syns. */
function cdeZooma() {
  let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; cdeEnts().forEach(x => x.pts.forEach(p => { const q = stageToScreen(mToPx(p)); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; })); if (x1 < x0) return;
  const v = document.getElementById("viewport").getBoundingClientRect(), k = Math.min((v.width - 80) / Math.max(1, x1 - x0), (v.height - 150) / Math.max(1, y1 - y0)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; zoomAt(k, mx, my); const [ux, uy] = unrotVec([v.width / 2 - mx, v.height / 2 + 25 - my]); view.tx += ux; view.ty += uy; applyView(); cdeSoon();
}
const cdeNamn = t => { for (const [, L] of CDEP_TOOLS) for (const v of L) if (v[0] === t) return v[2]; return t; };

/* ==== Verktygsrad och panel i nya utseendet ==== */
function cdePlats() {
  const b = cde.bar, ny = typeof n2 !== "undefined" && n2.on; if (!b) return; let v = document.getElementById("cdeVerk"); const kort = b.querySelector("[data-card=tools] .cb-body");
  document.body.classList.toggle("cde-tona", !!(ny && cde.tona));
  if (ny && !v) {
    v = document.createElement("div"); v.id = "cdeVerk"; v.setAttribute("role", "toolbar"); v.setAttribute("aria-label", "CAD-verktyg"); document.querySelector("main").append(v); [...kort.children].forEach(x => v.append(x));
    const val = document.createElement("div"); val.className = "cb-tools cv-val"; v.append(val);
    [["fastPa", "Fästpunkter [F3] – högerklicka för att välja vilka", '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>'], ["rakt", "Rakt läge – bara vågrätt och lodrätt [F8]", '<path d="M5 4v15h15"/><path d="M5 14h5v5"/>'], ["tona", "Tona ned allt annat på planen", '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M12 8h7M12 12h8M12 16h7"/>']].forEach(([n, t, s]) => { const k = document.createElement("button"); k.type = "button"; k.className = "cb-t"; k.dataset.val = n; k.title = t; k.setAttribute("aria-label", t.split(/ [–[]/)[0]); k.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`; k.onclick = () => cdeVaxla(n); val.append(k); });
    const r = document.createElement("div"); r.id = "cdeRad"; r.hidden = true; r.setAttribute("role", "status"); document.querySelector("main").append(r); cdeKnappar();
  } else if (!ny && v) { [...v.children].forEach(x => { if (!x.classList.contains("cv-val")) kort.append(x); }); v.remove(); const r = document.getElementById("cdeRad"); if (r) r.remove(); }
  const inne = b.classList.contains("rd-docked"); if (ny && rdockAllowed() && !inne) { rdockAdd(b, 0); } else if (!(ny && rdockAllowed()) && inne) rdockRemove(b, document.body);
  cdeRader();
}
function cdeKnappar() { document.querySelectorAll("#cdeVerk [data-val]").forEach(b => { b.classList.toggle("on", !!cde[b.dataset.val]); b.setAttribute("aria-pressed", !!cde[b.dataset.val]); }); }
/* Bara de rader som gäller det markerade eller det valda verktyget visas. */
function cdeRader() {
  const b = cde.bar; if (!b) return; const ny = document.body.classList.contains("n2"), S = cdeSelAll(), L = cdeSelEnts(), T = cdeSelTexts(), v = { linje: L.length, en: L.length === 1, nagot: S.length, text: T.length, off: cde.tool === "offset", rad: cde.tool === "fillet", alltid: 1 };
  b.querySelectorAll("[data-nar]").forEach(r => { r.hidden = ny ? !v[r.dataset.nar] : false; }); const l = b.querySelector("#cdeLagerEt"); if (l) l.textContent = ny && !S.length ? "Rita på" : "Lager"; const s = b.querySelector("#cdeTxS"), h = b.querySelector("#cdeTxH"); if (s && document.activeElement !== s) { s.value = T.length === 1 ? T[0].s : ""; s.disabled = T.length !== 1; } if (h && document.activeElement !== h) h.value = T.length && T.every(t => t.h === T[0].h) ? cdeFmt(T[0].h) : "";
}
window.addEventListener("load", () => {
  const om = (n, f) => { const o = window[n]; if (typeof o === "function") window[n] = function (...a) { return f(o, a); }; };
  om("cdeBar", (f, a) => { const r = f(...a); if (typeof n2Ensam === "function" && n2.on) { n2Ensam(); n2PrickStang(); n2Markera(); cde.sidaVar = document.getElementById("layout").classList.contains("side-hidden"); cdeSida(true); } cdePlats(); return r; });
  om("cdeBarSync", (f, a) => { const r = f(...a); cdeRader(); return r; });
  om("cdeSetTool", (f, a) => { cde.typed = ""; cde.fast = null; const r = f(...a); if (cde.tool && cde.tool !== "paste") cde.sist = cde.tool; if (["move", "copy", "rot", "scale"].includes(cde.tool) && cdeSelAll().length) setSaveStatus(CDE_BAS[cde.tool]); if (cde.tool === "fillet" || cde.tool === "offset") { const i = document.getElementById(cde.tool === "fillet" ? "cdeRad" : "cdeOff"), k = i && i.closest(".cb-card"); if (k) k.classList.remove("closed"); } return r; });
  om("cdeEnd", async (f, a) => { const b = cde.bar, r = await f(...a); if (!cde.rec) { if (b) { rdock.panels.delete(b); if (rdock.el) rdockRefresh(); } ["cdeVerk", "cdeRad"].forEach(i => { const x = document.getElementById(i); if (x) x.remove(); }); document.body.classList.remove("cde-tona"); if (cde.sidaVar === false) cdeSida(false); cde.sidaVar = null; if (typeof n2MenyBort === "function") n2MenyBort(); } return r; });
  ["n2Bygg", "n2Riv", "rdockSetHidden"].forEach(n => om(n, (f, a) => { const r = f(...a); if (cde.rec) { cdePlats(); cdeSoon(); } return r; }));
  om("showTip", (f, a) => { if (cde.rec) { document.getElementById("tip").classList.add("hidden"); return; } return f(...a); });
  let tid = 0; om("setSaveStatus", (f, a) => { const r = f(...a), rad = document.getElementById("cdeRad"); if (rad && a[0]) { rad.textContent = String(a[0]).replace(/^[^\p{L}\d⚠]+/u, "").replace(/^⚠\s*/, ""); rad.classList.toggle("varn", /^⚠/.test(a[0])); rad.hidden = false; clearTimeout(tid); const slut = () => { if (!cde.tool) rad.hidden = true; else tid = setTimeout(slut, 1500); }; tid = setTimeout(slut, 5000); } return r; });
  // Fästpunkten visas redan innan första klicket. Högerdrag flyttar vyn utan att menyn öppnas.
  const V = document.getElementById("viewport"); let hn = null; V.addEventListener("mousedown", e => { hn = e.button === 2 ? [e.clientX, e.clientY] : null; cde.hogerDrog = false; }, true);
  window.addEventListener("mousemove", e => {
    if (hn && Math.hypot(e.clientX - hn[0], e.clientY - hn[1]) > 4) cde.hogerDrog = true; if (!cde.rec || !cde.tool || cde.drag || cde.sh || cde.drawPts || !e.target.closest || !e.target.closest("#viewport") || e.buttons) return; const fore = cde.fast, m = cdeToModel(stagePoint(e));
    if (cde.tool === "break") { const d = cdeDelningspunkt(m); cde.fast = d ? { p: d.p, k: d.k } : null; } else if (["draw", "rect", "circ", "arc", "text", "meas", "mirror"].includes(cde.tool) || (CDE_BAS[cde.tool] && cde.sel.size)) cdePt(m, null, e); else cde.fast = null; if (fore || cde.fast) cdeSoon();
  });
  V.addEventListener("dblclick", e => { if (!cde.rec || cde.tool || (e.target.closest && e.target.closest("button, #cdeVerk"))) return; const t = cdeTextHit(cdeToModel(stagePoint(e))); if (t) { e.stopImmediatePropagation(); e.preventDefault(); cdeTextAndra(t); } }, true);
  document.addEventListener("contextmenu", e => {
    if (!cde.rec || typeof n2 === "undefined" || !n2.on || !e.target.closest) return; const r = e.target.closest("#cdeLayers [data-ly]"), f = e.target.closest("#cdeVerk"); if (r) { e.preventDefault(); e.stopImmediatePropagation(); cdeLagerMeny(e, r.dataset.ly); }
    if (f) { e.preventDefault(); e.stopImmediatePropagation(); if (e.target.closest("[data-val=fastPa]")) cdeFastMeny(e); }
  }, true);
});
function cdeFastMeny(e) { n2Meny(e, "Fäst mot", CDE_FAST.map(([k, t]) => [cde.fs[k] ? "check" : "", t, () => { cde.fs[k] = cde.fs[k] ? 0 : 1; if (cde.fs[k]) cde.fastPa = true; cdeSparaVal(); cdeKnappar(); }])); }
function cdeSida(dold) { const l = document.getElementById("layout"); if (l.classList.contains("side-hidden") === dold) return; l.classList.toggle("side-hidden", dold); const b = document.getElementById("btnShowSide"); if (b) b.classList.toggle("hidden", !dold); cdeResizeVp(); }
