/* Lägesplan – Färgläge för utskriften: Färg / Gråskala / Svartvitt (som Teklas
   svartvita utskrift). Inställningen ligger i mallen (pr.tpl.colorMode) och
   gäller förhandsvisningen och PDF-exporten.
     Gråskala  – alla färger blir samma ljushet i grått (bilder också).
     Svartvitt – linjer och text blir svarta på vitt, täta mörka ytor svarta,
                 övriga ytor ljusgrå; foton och ritningens PDF i gråskala
                 (ritningens PDF: mörkt blir svart, ljust blir vitt).
   Mappningen sker på ett ställe (prCm) och kopplas in i fyra ritvägar:
   canvas (förhandsvisning och bilder), PDF-vektorerna (lagesplan-pdfvec.js),
   jsPDF-anropen (ram, tabeller, DXF-vektorer) och bilder via ctx.filter.
   Läget gäller bara medan utskriftsritningen pågår (window.prColorMode). */

(function () {
  "use strict";
  const MODES = [["color", "Färg"], ["gray", "Gråskala"], ["bw", "Svartvitt"]];
  const meas = document.createElement("canvas").getContext("2d");
  const P = CanvasRenderingContext2D.prototype;
  const fsd = Object.getOwnPropertyDescriptor(P, "fillStyle"), ssd = Object.getOwnPropertyDescriptor(P, "strokeStyle");
  const fsGet = c => fsd.get.call(c);

  function parse(css) {
    if (typeof css !== "string") return null;
    let c = css.trim(), m;
    if ((m = c.match(/^#([0-9a-f]{3})$/i))) c = "#" + m[1].split("").map(x => x + x).join("");
    if ((m = c.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i))) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) / 255 : 1]; }
    if ((m = c.match(/^rgba?\(([^)]+)\)$/i))) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); if (v.length >= 3 && v.every(Number.isFinite)) return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; }
    if (c.toLowerCase() === "transparent") return [0, 0, 0, 0];
    try { fsd.set.call(meas, "#000000"); fsd.set.call(meas, c); const r = fsGet(meas); if (r !== c) return parse(r); } catch (e) {}
    return null;
  }
  const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const mode = () => window.prColorMode || "color";

  /* Kärnan: en färg, en roll (fill | stroke | text) och aktuell genomskinlighet -> [r,g,b,a] i valt färgläge. */
  function map(rgba, role, ga) {
    const m = mode(); if (m === "color" || !rgba) return rgba;
    const [r, g, b, a] = rgba, L = lumOf(r, g, b), gr = Math.round(L);
    if (m === "gray") return [gr, gr, gr, a];
    // Svartvitt
    const isGrey = Math.abs(r - g) < 3 && Math.abs(g - b) < 3;
    if (role === "stroke") return L >= 215 ? [gr, gr, gr, a] : [0, 0, 0, a];
    if (role === "text") return L >= 215 ? [255, 255, 255, a] : [0, 0, 0, a];
    // yta
    if (L >= 235) return [255, 255, 255, a];
    if (isGrey && L >= 130) return [gr, gr, gr, a];
    if (L < 130 && a * (ga == null ? 1 : ga) >= 0.99) return [0, 0, 0, a];            // täta mörka ytor (huvuden, märken)
    const lg = Math.round(255 - (255 - L) * 0.4);                                     // övriga ytor (zoner): ljusgrått, mörkare ju mörkare färgen var
    return [lg, lg, lg, a];
  }
  const css = v => v[3] >= 0.999 ? `rgb(${v[0]},${v[1]},${v[2]})` : `rgba(${v[0]},${v[1]},${v[2]},${+v[3].toFixed(3)})`;
  const hex2 = v => "#" + v.slice(0, 3).map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("");

  /* Färg som sträng (canvas) */
  window.prCm = function (c, role, ga) { if (mode() === "color") return c; const p = parse(c); return p ? css(map(p, role, ga)) : c; };
  /* PDF-vektorinspelarens { hex, a } */
  window.prCmHex = function (c, role, ga) { if (mode() === "color" || !c) return c; const v = map(parseHexObj(c), role, ga); return { ...c, hex: hex2(v), a: v[3] }; };
  function parseHexObj(c) { const n = parseInt(c.hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, c.a == null ? 1 : c.a]; }

  /* ---------- Canvas: fillStyle/strokeStyle, text och bilder ---------- */
  const rawFill = new WeakMap();
  Object.defineProperty(P, "fillStyle", {
    configurable: true, enumerable: true,
    get() { return fsd.get.call(this); },
    set(v) { rawFill.set(this, v); fsd.set.call(this, mode() !== "color" && typeof v === "string" ? window.prCm(v, "fill", this.globalAlpha) : v); },
  });
  Object.defineProperty(P, "strokeStyle", {
    configurable: true, enumerable: true,
    get() { return ssd.get.call(this); },
    set(v) { ssd.set.call(this, mode() !== "color" && typeof v === "string" ? window.prCm(v, "stroke", this.globalAlpha) : v); },
  });
  const origFillText = P.fillText, origDraw = P.drawImage;
  P.fillText = function (...a) {
    if (mode() === "color") return origFillText.apply(this, a);
    const raw = rawFill.get(this), cur = fsGet(this);
    if (typeof raw === "string") fsd.set.call(this, window.prCm(raw, "text", this.globalAlpha));
    try { return origFillText.apply(this, a); } finally { fsd.set.call(this, cur); }
  };
  P.drawImage = function (...a) {
    const m = mode();
    if (m === "color" || typeof this.filter !== "string") return origDraw.apply(this, a);
    const f = this.filter;
    this.filter = (f && f !== "none" ? f + " " : "") + (m === "bw" ? "grayscale(1) contrast(1.15) brightness(1.06)" : "grayscale(1)");
    try { return origDraw.apply(this, a); } finally { this.filter = f; }
  };

  /* ---------- jsPDF-anrop (ram, tabeller, DXF-vektorer …) ---------- */
  window.prCmDoc = function (doc) {
    if (mode() === "color" || doc.__prCm) return doc;
    doc.__prCm = true;
    const norm = args => {
      if (typeof args[0] === "string") return parse(args[0]) || null;
      if (args.length === 1 && Number.isFinite(args[0])) return [args[0], args[0], args[0], 1];
      if (args.length === 3) return [args[0], args[1], args[2], 1];
      return null;                                                                   // CMYK m.m. lämnas
    };
    [["setDrawColor", "stroke"], ["setFillColor", "fill"], ["setTextColor", "text"]].forEach(([fn, role]) => {
      const orig = doc[fn].bind(doc);
      doc[fn] = function (...args) {
        const v = norm(args);
        if (!v) return orig(...args);
        const w = map(v, role, 1);
        return orig(w[0], w[1], w[2]);
      };
    });
    return doc;
  };

  /* ---------- Löpande läge: på medan utskriftsritningen pågår ---------- */
  const tplMode = () => (typeof pr !== "undefined" && pr && pr.tpl && pr.tpl.colorMode) || "color";
  async function withMode(fn, self, args) {
    const prev = window.prColorMode;
    window.prColorMode = tplMode();
    try { return await fn.apply(self, args); } finally { window.prColorMode = prev; }
  }
  function withModeSync(fn, self, args) {
    const prev = window.prColorMode;
    window.prColorMode = tplMode();
    try { return fn.apply(self, args); } finally { window.prColorMode = prev; }
  }

  function clearCaches() {
    try { mapPreviews.clear(); mapPending.clear(); mapBase.clear(); mapCad.clear(); } catch (e) {}
    try { if (typeof p3d !== "undefined") { p3d.cache.clear(); p3d.pend.clear(); } } catch (e) {}
  }
  function setMode(m) {
    if (typeof pr === "undefined" || !pr) return;
    if (!MODES.some(x => x[0] === m) || (pr.tpl.colorMode || "color") === m) return;
    pushUndo();
    pr.tpl.colorMode = m;
    clearCaches();
    renderPrintPanel(); drawPrintPage();
  }
  window.prSetColorMode = setMode;

  function syncUi() {
    const m = tplMode();
    document.querySelectorAll("#prColorSeg button").forEach(b => b.classList.toggle("on", b.dataset.m === m));
  }

  /* Snabbexporten (Bild/PDF A3 i Export-fliken): eget val, kommer ihåg i webbläsaren */
  const EXP_KEY = "lagesplan-export-color";
  window.prExportMode = () => { try { const v = localStorage.getItem(EXP_KEY); return MODES.some(x => x[0] === v) ? v : "color"; } catch (e) { return "color"; } };
  function expSync() { const m = window.prExportMode(); document.querySelectorAll("#expColorSeg button").forEach(b => b.classList.toggle("on", b.dataset.m === m)); }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#expColorSeg button"); if (!b) return; try { localStorage.setItem(EXP_KEY, b.dataset.m); } catch (er) {} expSync(); });

  window.addEventListener("load", () => {
    expSync();
    const wrapSync = name => { const o = window[name]; if (typeof o !== "function") return; window[name] = function (...a) { return withModeSync(o, this, a); }; };
    const wrapAsync = name => { const o = window[name]; if (typeof o !== "function") return; window[name] = function (...a) { return withMode(o, this, a); }; };
    ["drawElement", "drawFrame"].forEach(wrapSync);
    ["renderMapCanvas"].forEach(wrapAsync);   // exportPrintPdf sätter läget själv (så att knappens koppling är orörd)
    const oRp = window.renderPrintPanel;
    if (typeof oRp === "function") window.renderPrintPanel = function (...a) { const r = oRp.apply(this, a); syncUi(); return r; };
    const row = document.createElement("div");
    row.className = "row";
    row.style.cssText = "margin-top:8px;flex-wrap:nowrap;align-items:center;";
    row.innerHTML = `<span class="muted" title="Färg, gråskala eller svartvitt – som Teklas svartvita utskrift: linjer och text svarta på vitt, ytor ljusgrå">Färgläge</span><span class="grow"></span><div id="prColorSeg" class="seg">${MODES.map(([k, t]) => `<button data-m="${k}">${t}</button>`).join("")}</div>`;
    const fmt = $("prFormat");
    if (fmt && fmt.parentNode && fmt.parentNode.parentNode) fmt.parentNode.parentNode.insertBefore(row, $("prFmtAsk"));
    row.querySelectorAll("button").forEach(b => { b.onclick = () => setMode(b.dataset.m); });
    syncUi();
  });
})();
