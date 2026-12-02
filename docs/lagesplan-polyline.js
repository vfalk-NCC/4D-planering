/* Utskriftslayout – Polylinje (Victor 2026-12-02): rita en linje med valfritt antal punkter, steglöst och med hög precision.
   Rita:   klicka punkt för punkt. Snäpper mot andra elements hörn, mittpunkter och ändpunkter (orange markör).
           Skift = vinkelrätt / 45°, Alt = ingen snäppning, skriv ett mått (mm) + Enter = nästa punkt rakt åt det håll
           pekaren pekar (som AutoCADs "direct distance"), eller "längd<vinkel" (t.ex. 25<45).
           Enter / dubbelklick / högerklick = klar, C = stäng till polygon, Backspace = ta bort senaste punkten, Esc = klar.
   Ändra:  markera linjen – dra i punkterna, dra i + mellan punkterna för att lägga till en, dubbelklicka på en punkt för att ta bort den.
           I panelen finns X/Y per punkt (0,01 mm), sluten, fyllning, tjocklek och linjetyp.
   Punkterna lagras i mm relativt elementets hörn (el.pts), så flytta/kopiera/PDF/DXF fungerar som för andra element. */
(function () {
  "use strict";
  const R2 = v => Math.round(v * 100) / 100;
  ELEMENT_TYPES.poly = { label: "Polylinje", icon: "⌇" };
  PR_ICONS.poly = '<svg class="pr-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18 9.5 7l5 8.5L20 5"/><circle cx="4" cy="18" r="1.3"/><circle cx="9.5" cy="7" r="1.3"/><circle cx="14.5" cy="15.5" r="1.3"/><circle cx="20" cy="5" r="1.3"/></svg>';
  document.querySelectorAll('#prAdd [data-ico="poly"]').forEach(i => { i.innerHTML = PR_ICONS.poly; });
  if (typeof PR_TYPE_NAMES !== "undefined") PR_TYPE_NAMES.poly = "polylinje";
  if (typeof PRINT_DXF_LAYER !== "undefined") PRINT_DXF_LAYER.poly = "LINJER";

  const absPts = el => el.pts.map(p => [el.x + p[0], el.y + p[1]]);
  function setAbs(el, A) {
    const x0 = Math.min(...A.map(p => p[0])), y0 = Math.min(...A.map(p => p[1])), x1 = Math.max(...A.map(p => p[0])), y1 = Math.max(...A.map(p => p[1]));
    el.x = R2(x0); el.y = R2(y0); el.w = R2(x1 - x0); el.h = R2(y1 - y0);
    el.pts = A.map(p => [R2(p[0] - el.x), R2(p[1] - el.y)]);
  }
  const segs = (A, closed) => { const s = []; for (let i = 1; i < A.length; i++) s.push([A[i - 1], A[i]]); if (closed && A.length > 2) s.push([A[A.length - 1], A[0]]); return s; };
  const totalLen = (A, closed) => segs(A, closed).reduce((t, [a, b]) => t + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);

  /* ---------- Ritning (canvas, PDF-vektorer och DXF går alla via drawElement) ---------- */
  window.polyDraw = function (ctx, el, s) {
    if (!el.pts || el.pts.length < 2) return;
    const dash = prDashMm(el), P = el.pts.map(p => [(el.x + p[0]) * s, (el.y + p[1]) * s]), closed = el.closed && P.length > 2;
    const path = () => { ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (closed) ctx.closePath(); };
    if (closed && el.fill) { ctx.save(); ctx.globalAlpha = prFillAlpha(el); ctx.fillStyle = el.fill; path(); ctx.fill(); ctx.restore(); }
    if (el.stroke !== "") {
      ctx.strokeStyle = el.stroke || "#000"; ctx.lineWidth = Math.max(0.5, (el.lw || 0.35) * s); ctx.lineJoin = "round"; ctx.lineCap = el.dash === "dotted" ? "round" : "butt";
      if (dash) ctx.setLineDash(dash.map(v => v * s));
      path(); ctx.stroke(); ctx.setLineDash([]);
    }
  };

  /* ---------- Träff (på själva linjen, inte hela rutan) ---------- */
  function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  function inside(p, A) { let c = false; for (let i = 0, j = A.length - 1; i < A.length; j = i++) if ((A[i][1] > p[1]) !== (A[j][1] > p[1]) && p[0] < (A[j][0] - A[i][0]) * (p[1] - A[i][1]) / (A[j][1] - A[i][1]) + A[i][0]) c = !c; return c; }
  window.polyHit = function (el, mx, my) {
    const A = absPts(el), tol = Math.max(1.2, (el.lw || 0.35) / 2 + 0.6, snapTol() * 0.8), p = [mx, my];
    if (segs(A, el.closed).some(([a, b]) => segDist(p, a, b) <= tol)) return true;
    return !!(el.closed && el.fill && A.length > 2 && inside(p, A));
  };

  /* ---------- Snäppning ---------- */
  function targets(excludeId) {
    const T = [], { W, H } = (typeof PAGE_A3 !== "undefined") ? { W: PAGE_A3[0], H: PAGE_A3[1] } : { W: 420, H: 297 };
    [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]].forEach(p => T.push(p));
    pr.tpl.elements.forEach(el => {
      if (el.id === excludeId || el.type === "arrow") return;
      if (el.type === "poly" && el.pts) { absPts(el).forEach(p => T.push(p)); segs(absPts(el), el.closed).forEach(([a, b]) => T.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])); return; }
      if (el.type === "line") { T.push([el.x, el.y], [el.x + el.w, el.y + el.h], [el.x + el.w / 2, el.y + el.h / 2]); return; }
      const b = elBox(el);
      [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h], [b.x + b.w / 2, b.y], [b.x + b.w / 2, b.y + b.h], [b.x, b.y + b.h / 2], [b.x + b.w, b.y + b.h / 2], [b.x + b.w / 2, b.y + b.h / 2]].forEach(p => T.push(p));
    });
    return T;
  }
  /* p = musen i mm. last = föregående punkt (för vinkelrätt). Returnerar { p, mark }. */
  function snap(p, e, last, excludeId, extra) {
    pr.guides = [];
    if (e.altKey) return { p: [R2(p[0]), R2(p[1])], mark: null };
    let q = p;
    if (e.shiftKey && last) {
      const dx = p[0] - last[0], dy = p[1] - last[1], a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(dx, dy);
      const d = [Math.cos(a), Math.sin(a)], t = dx * d[0] + dy * d[1];       // projicera på närmaste 45°-riktning
      q = [last[0] + d[0] * t, last[1] + d[1] * t];
    }
    const tol = snapTol() * 1.4; let best = null, bd = tol;
    targets(excludeId).concat(extra || []).forEach(t => { const d = Math.hypot(t[0] - q[0], t[1] - q[1]); if (d <= bd) { bd = d; best = t; } });
    if (best) return { p: [R2(best[0]), R2(best[1])], mark: best };
    return { p: [R2(q[0]), R2(q[1])], mark: null };
  }

  /* ---------- Rita ny / fortsätt ---------- */
  let last = { stroke: "#000000", lw: 0.35, dash: "solid" };
  function redraw() { if (typeof drawPrintPage === "function") drawPrintPage(); }
  const cvs = () => document.getElementById("prCanvas");
  const HINT = "Polylinje: klicka punkt för punkt · skriv mått (mm) + Enter · Skift = vinkelrätt/45° · Alt = fri · C = stäng · Enter/dubbelklick = klar · Backspace = ångra punkt";
  window.polyStart = function (cont) {
    if (!pr) return;
    const el = cont && cont.pts ? cont : null;
    pr.poly = { pts: el ? absPts(el) : [], cur: null, buf: "", mark: null, editId: el ? el.id : null, closed: false };
    if (el) setSel([el.id]);
    const c = cvs(); if (c) c.style.cursor = "crosshair";
    setPrintStatus(HINT); if (typeof prCmdLog === "function") prCmdLog(HINT);
    if (typeof renderPrintPanel === "function") renderPrintPanel();
    redraw();
  };
  function finish(close) {
    const P = pr.poly; if (!P) return true;
    const A = P.pts.filter((p, i) => !i || Math.hypot(p[0] - P.pts[i - 1][0], p[1] - P.pts[i - 1][1]) > 0.005);
    pr.poly = null; pr.guides = []; const c = cvs(); if (c) c.style.cursor = "";
    if (A.length < 2) { setPrintStatus("Polylinjen avbröts (minst två punkter behövs)."); renderPrintPanel(); redraw(); return true; }
    pushUndo();
    let el = P.editId && pr.tpl.elements.find(x => x.id === P.editId);
    if (!el) { el = { id: ghNewId(), type: "poly", ...last, closed: false, fill: "", fillOpacity: 100, pts: [] }; pr.tpl.elements.push(el); }
    if (close) el.closed = true;
    setAbs(el, A); last = { stroke: el.stroke, lw: el.lw, dash: el.dash || "solid" };
    setSel([el.id]); pr.dirty = true;
    setPrintStatus(`Polylinje klar – ${A.length} punkter, ${R2(totalLen(A, el.closed))} mm.`);
    renderPrintPanel(); redraw(); return true;
  }
  function curPoint(e) { return snap(prPoint(e), e, pr.poly.pts.length ? pr.poly.pts[pr.poly.pts.length - 1] : null, pr.poly.editId, pr.poly.pts.length > 2 ? [pr.poly.pts[0]] : null); }
  window.addEventListener("mousemove", e => {
    if (!pr) return;
    if (pr.poly && pr.L) { const s = curPoint(e); pr.poly.cur = s.p; pr.poly.mark = s.mark; redraw(); return; }
    if (vdrag && pr.L) {
      const el = vdrag.el, A = absPts(el), s = snap(prPoint(e), e, A[vdrag.i - 1] || A[vdrag.i + 1] || null, el.id);
      A[vdrag.i] = s.p; const keep = vdrag.i; setAbs(el, A); vdrag.mark = s.mark; pr.dirty = true; vdrag.moved = true; redraw(); void keep;
    }
  });
  window.addEventListener("mouseup", () => {
    if (!vdrag) return; const d = vdrag; vdrag = null; pr.guides = [];
    if (!d.moved) pr.undo.pop(); else { renderPrintPanel(); }
    redraw();
  });
  window.addEventListener("contextmenu", e => { if (pr && pr.poly && e.target && e.target.id === "prCanvas") { e.preventDefault(); e.stopImmediatePropagation(); finish(false); } }, true);

  /* ---------- Muskoppling (anropas först i prMouseDown) ---------- */
  let vdrag = null;
  window.polyDown = function (e, mx, my) {
    if (e.button !== 0) return false;
    if (pr.poly) {
      e.preventDefault();
      const P = pr.poly, s = curPoint(e);
      if (e.detail >= 2 && P.pts.length >= 2) { finish(false); return true; }
      if (P.pts.length && Math.hypot(s.p[0] - P.pts[P.pts.length - 1][0], s.p[1] - P.pts[P.pts.length - 1][1]) < 0.005) return true;
      if (P.pts.length > 2 && s.mark && s.mark === P.pts[0]) { finish(true); return true; }   // klick på första punkten stänger
      P.pts.push(s.p); P.buf = ""; redraw(); return true;
    }
    const one = primary();
    if (!one || one.type !== "poly" || one.locked) return false;
    const { k } = pageDims(), u = pr.L.u, tol = 8 * pr.L.dpr / u / k, A = absPts(one);
    const vi = A.findIndex(p => Math.hypot(p[0] - mx, p[1] - my) < tol);
    if (vi >= 0) {
      if ((e.detail >= 2 || e.ctrlKey) && A.length > 2) { pushUndo(); A.splice(vi, 1); setAbs(one, A); renderPrintPanel(); redraw(); return true; }
      pushUndo(); vdrag = { el: one, i: vi, moved: false }; return true;
    }
    const sg = segs(A, one.closed);
    for (let i = 0; i < sg.length; i++) {
      const m = [(sg[i][0][0] + sg[i][1][0]) / 2, (sg[i][0][1] + sg[i][1][1]) / 2];
      if (Math.hypot(m[0] - mx, m[1] - my) < tol) { pushUndo(); A.splice(i + 1, 0, [R2(m[0]), R2(m[1])]); setAbs(one, A); vdrag = { el: one, i: i + 1, moved: true }; renderPrintPanel(); redraw(); return true; }
    }
    return false;
  };

  /* ---------- Tangenter ---------- */
  window.polyKey = function (e) {
    if (!pr || !pr.poly) return false;
    const P = pr.poly, stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === "Escape") { stop(); P.buf ? (P.buf = "", redraw()) : finish(false); return true; }
    if (e.key === "Enter") {
      stop();
      if (P.buf && P.pts.length) {
        const m = P.buf.replace(/,/g, ".").match(/^(-?\d*\.?\d+)(?:<(-?\d*\.?\d+))?$/), L = m ? parseFloat(m[1]) : NaN, from = P.pts[P.pts.length - 1];
        if (!m || !isFinite(L)) { setPrintStatus("Ogiltigt mått: " + P.buf); P.buf = ""; redraw(); return true; }
        let dx, dy;
        if (m[2] != null) { const a = parseFloat(m[2]) * Math.PI / 180; dx = Math.cos(a); dy = -Math.sin(a); }
        else { const c = P.cur || [from[0] + 1, from[1]], d = Math.hypot(c[0] - from[0], c[1] - from[1]) || 1; dx = (c[0] - from[0]) / d; dy = (c[1] - from[1]) / d; }
        P.pts.push([R2(from[0] + dx * L), R2(from[1] + dy * L)]); P.buf = ""; redraw(); return true;
      }
      finish(false); return true;
    }
    if (e.key === "Backspace") { stop(); if (P.buf) P.buf = P.buf.slice(0, -1); else P.pts.pop(); redraw(); return true; }
    if (/^[0-9.,<-]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { stop(); P.buf += e.key; redraw(); return true; }
    if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey && P.pts.length > 2) { stop(); finish(true); return true; }
    return false;
  };

  /* ---------- Överlägg (förhandsvisning, markörer, + mellan punkterna) ---------- */
  window.polyOverlay = function (ctx, k, u, dpr) {
    const s = k * u, P = pr.poly;
    const tag = (txt, x, y) => { ctx.save(); ctx.font = `${11 * dpr}px "Segoe UI", Arial`; const w = ctx.measureText(txt).width + 10 * dpr; ctx.fillStyle = "rgba(15,23,42,.88)"; ctx.fillRect(x + 12 * dpr, y + 12 * dpr, w, 20 * dpr); ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(txt, x + 17 * dpr, y + 22 * dpr); ctx.restore(); };
    if (P) {
      const pts = P.pts.concat(P.cur ? [P.cur] : []);
      ctx.save(); ctx.lineJoin = "round";
      if (pts.length > 1) {
        ctx.strokeStyle = "#0b5fff"; ctx.lineWidth = Math.max(1.2 * dpr, (last.lw || 0.35) * s); ctx.globalAlpha = 0.9;
        ctx.beginPath(); P.pts.forEach((p, i) => i ? ctx.lineTo(p[0] * s, p[1] * s) : ctx.moveTo(p[0] * s, p[1] * s)); ctx.stroke();
        if (P.cur && P.pts.length) { ctx.setLineDash([5 * dpr, 4 * dpr]); ctx.lineWidth = 1.2 * dpr; const a = P.pts[P.pts.length - 1]; ctx.beginPath(); ctx.moveTo(a[0] * s, a[1] * s); ctx.lineTo(P.cur[0] * s, P.cur[1] * s); ctx.stroke(); ctx.setLineDash([]); }
      }
      ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#0b5fff"; ctx.lineWidth = 1.5 * dpr;
      P.pts.forEach(p => { ctx.fillRect(p[0] * s - 3.5 * dpr, p[1] * s - 3.5 * dpr, 7 * dpr, 7 * dpr); ctx.strokeRect(p[0] * s - 3.5 * dpr, p[1] * s - 3.5 * dpr, 7 * dpr, 7 * dpr); });
      if (P.mark) { ctx.strokeStyle = "#f97316"; ctx.lineWidth = 2 * dpr; ctx.strokeRect(P.mark[0] * s - 6 * dpr, P.mark[1] * s - 6 * dpr, 12 * dpr, 12 * dpr); }
      ctx.restore();
      if (P.cur) {
        const a = P.pts[P.pts.length - 1];
        let txt;
        if (a) { const dx = P.cur[0] - a[0], dy = P.cur[1] - a[1], ang = ((Math.atan2(-dy, dx) * 180 / Math.PI) + 360) % 360; txt = `${P.buf ? P.buf + "  ›" : R2(Math.hypot(dx, dy)) + " mm"}   ${Math.round(ang * 10) / 10}°`; if (P.pts.length > 1) txt += `   Σ ${R2(totalLen(P.pts.concat([P.cur]), false))} mm`; }
        else txt = `${P.cur[0]} ; ${P.cur[1]} mm`;
        tag(txt, P.cur[0] * s, P.cur[1] * s);
      }
      return;
    }
    const one = primary();
    if (!one || one.type !== "poly" || one.locked) return;
    ctx.save(); ctx.fillStyle = "#fff"; ctx.strokeStyle = "#0b5fff"; ctx.lineWidth = 1.2 * dpr; ctx.font = `${10 * dpr}px Arial`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    segs(absPts(one), one.closed).forEach(([a, b]) => { const x = (a[0] + b[0]) / 2 * s, y = (a[1] + b[1]) / 2 * s; ctx.beginPath(); ctx.arc(x, y, 5 * dpr, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#0b5fff"; ctx.fillText("+", x, y + 0.5 * dpr); ctx.fillStyle = "#fff"; });
    if (vdrag && vdrag.mark) { ctx.strokeStyle = "#f97316"; ctx.lineWidth = 2 * dpr; ctx.strokeRect(vdrag.mark[0] * s - 6 * dpr, vdrag.mark[1] * s - 6 * dpr, 12 * dpr, 12 * dpr); }
    ctx.restore();
  };

  /* ---------- Panel ---------- */
  window.polyPanelHtml = function (el, color, num, chk) {
    const A = absPts(el);
    return `<div class="pr-grid4">${color("stroke", "Färg")}${num("lw", "Tjocklek", "0.05")}<div style="grid-column:span 2;"><label>Linjetyp</label><select data-f="dash">${[["solid", "Heldragen"], ["dashed", "Streckad"], ["dotted", "Prickad"]].map(([v, n]) => `<option value="${v}"${(el.dash || "solid") === v ? " selected" : ""}>${n}</option>`).join("")}</select></div></div>
      ${chk("closed", "Sluten (polygon)")}
      <div class="pr-grid4">${color("fill", "Fyllning (sluten)", true)}${num("fillOpacity", "Täckning %", "10", 100)}</div>
      <div class="row" style="gap:4px;margin-top:6px;"><button type="button" id="prPolyMore" title="Rita vidare från sista punkten">＋ Fortsätt rita</button><button type="button" id="prPolyRev" title="Vänd riktningen">⇄ Vänd</button></div>
      <label style="margin-top:8px;">Punkter <span class="muted" id="prPolyLen">· ${A.length} st, ${R2(totalLen(A, el.closed))} mm</span></label>
      <div id="prPolyTbl" style="display:grid;grid-template-columns:22px 1fr 1fr 24px;gap:3px 4px;align-items:center;max-height:210px;overflow:auto;font-size:11px;">
        <span></span><span class="muted">X mm</span><span class="muted">Y mm</span><span></span>
        ${A.map((p, i) => `<span class="muted">${i + 1}</span><input type="number" step="0.01" data-pt="${i}" data-ax="0" value="${p[0]}" style="min-width:0;" /><input type="number" step="0.01" data-pt="${i}" data-ax="1" value="${p[1]}" style="min-width:0;" /><button type="button" data-ptdel="${i}" title="Ta bort punkten"${A.length <= 2 ? " disabled" : ""} style="padding:0;height:22px;">✕</button>`).join("")}
      </div>
      <div class="hint">Dra i punkterna och i + för att lägga till. Dubbelklicka på en punkt för att ta bort den. Skift = vinkelrätt/45°, Alt = ingen snäppning.</div>`;
  };
  window.polyPanelBind = function (box, el) {
    if (el.type !== "poly") return;
    box.querySelectorAll("[data-pt]").forEach(i => i.addEventListener("change", () => {
      const A = absPts(el), n = +i.dataset.pt, v = parseFloat(String(i.value).replace(",", "."));
      if (!isFinite(v)) { i.value = A[n][+i.dataset.ax]; return; }
      pushUndo(); A[n][+i.dataset.ax] = R2(v); setAbs(el, A); pr.dirty = true; renderPrintProps(true); redraw();
    }));
    box.querySelectorAll("[data-ptdel]").forEach(b => { b.onclick = () => { const A = absPts(el); if (A.length <= 2) return; pushUndo(); A.splice(+b.dataset.ptdel, 1); setAbs(el, A); renderPrintProps(); redraw(); }; });
    const more = box.querySelector("#prPolyMore"); if (more) more.onclick = () => polyStart(el);
    const rev = box.querySelector("#prPolyRev"); if (rev) rev.onclick = () => { pushUndo(); el.pts.reverse(); renderPrintProps(); redraw(); };
    box.querySelectorAll('[data-f="closed"]').forEach(c => c.addEventListener("change", () => { renderPrintProps(); }));
  };
})();
