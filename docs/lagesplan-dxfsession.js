/* Lägesplan – DXF-redigering: autosparat utkast och gemensamt tillstånd mellan 2D- och 3D-redigeringen (Victor 2026-11-30:
   "bygg autosparningen … och gör så att 2d & 3d justeringarna synkar … redigera i 2d-editorn och sedan synka in den för att skriva ut med 3d-delarna").

   • Utkast: medan en DXF redigeras sparas ändringarna i webbläsaren (IndexedDB) någon sekund efter varje ändring. Laddar man om sidan och öppnar samma DXF
     igen erbjuds "Återställ utkast". Spara som ny DXF, Avsluta utan att spara eller en ny start från originalet tömmer utkastet. Originalet ändras aldrig.
   • Synk: 2D-redigeringen (lagesplan-cadedit.js, cde) och 3D-redigeringen (lagesplan-3ddxf.js, l3d) har samma form på linjer och texter (modellmeter).
     Startar man den ena på en DXF som den andra redan redigerar (eller som har ett pågående utkast i minnet) övertas tillståndet, och medan båda är igång
     följer de varandra. Öppnas 3D-vyn medan 2D-redigeringen pågår startas 3D-redigeringen på samma fil så att ändringarna syns i 3D (och i utskrift från 3D). */

(function () {
  "use strict";
  const DB = "4dplan-dxfdraft", ST = "d", DELAY = 1200;
  const dxs = window.dxs = { changed: w => changed(w), mem: new Map(), timers: {}, fp: {}, applying: false, switching: false, autoDone: new Set(), db: null };

  /* ---------- Tillstånd ---------- */
  const ED = { cde: () => (typeof cde !== "undefined" ? cde : null), l3d: () => (typeof l3d !== "undefined" ? l3d : null) };
  const other = who => (who === "cde" ? "l3d" : "cde");
  const active = (who, id) => { const e = ED[who](); return !!(e && e.rec && (id == null || e.rec.id === id)); };
  function snap(who) {
    const e = ED[who](); if (!e || !e.rec) return null;
    return { id: e.rec.id, name: e.rec.name, ts: Date.now(), next: e.next, dirty: !!e.dirty, ents: e.ents, texts: e.texts, newLayers: [...e.newLayers.entries()] };
  }
  /* Packat tillstånd (Victor 2026-12-02: "väldigt segt"): alla punkter i en enda Float64Array + index – går på ett par millisekunder och klonas av IndexedDB som en minneskopia
     i stället för en JSON-text av hela filen. Linjernas övriga fält (utom id, lager, färg, borttagen och punkter) sparas som små JSON-poster. */
  function pack(s) {
    const E = s.ents, n = E.length, lay = new Int32Array(n), col = new Int32Array(n), del = new Uint8Array(n), off = new Int32Array(n + 1), ids = new Array(n), layers = [], cols = [], lm = new Map(), cm = new Map(), extra = {};
    let np = 0; for (let i = 0; i < n; i++) np += E[i].pts.length;
    const xy = new Float64Array(np * 2); let k = 0;
    const ix = (m, arr, v) => { let i = m.get(v); if (i === undefined) { i = arr.length; arr.push(v); m.set(v, i); } return i; };
    for (let i = 0; i < n; i++) {
      const e = E[i]; ids[i] = e.id; lay[i] = ix(lm, layers, e.layer); col[i] = ix(cm, cols, e.color); del[i] = e.del ? 1 : 0; off[i] = k / 2;
      let ex = null; for (const key in e) { if (key !== "id" && key !== "layer" && key !== "color" && key !== "del" && key !== "pts") (ex || (ex = {}))[key] = e[key]; }
      const P = e.pts; for (let j = 0; j < P.length; j++) { xy[k++] = P[j][0]; xy[k++] = P[j][1]; if (P[j].length > 2) (ex || (ex = {})).fullPts = P; }
      if (ex) extra[i] = JSON.stringify(ex);
    }
    off[n] = k / 2;
    return { id: s.id, name: s.name, ts: s.ts, next: s.next, dirty: s.dirty, ids, lay, col, del, off, xy, layers, cols, extra, texts: JSON.stringify(s.texts), newLayers: s.newLayers };
  }
  function unpack(P) {
    const n = P.ids.length, ents = new Array(n);
    for (let i = 0; i < n; i++) {
      const pts = []; for (let k = P.off[i]; k < P.off[i + 1]; k++) pts.push([P.xy[k * 2], P.xy[k * 2 + 1]]);
      const e = { id: P.ids[i], layer: P.layers[P.lay[i]], color: P.cols[P.col[i]], pts }; if (P.del[i]) e.del = true;
      if (P.extra[i]) { const x = JSON.parse(P.extra[i]); if (x.fullPts) { e.pts = x.fullPts; delete x.fullPts; } Object.assign(e, x); }
      ents[i] = e;
    }
    return { ents, texts: JSON.parse(P.texts), newLayers: P.newLayers };
  }
  dxs.unpack = unpack; dxs.pack = pack;
  /* Fingeravtryck för "har något ändrats?": 2D-redigeringens versionsräknare; 3D-redigeringen summerar alla punkter (ingen JSON). */
  function fp(who) {
    const e = ED[who](); if (!e || !e.rec) return "";
    if (who === "cde") return `${e.ver}|${e.dirty}|${e.ents.length}|${e.texts.length}`;
    let sum = 0; const E = e.ents; for (let i = 0; i < E.length; i++) { const P = E[i].pts; sum += (E[i].del ? 13 : 0) + P.length * 3 + (E[i].layer ? E[i].layer.length : 0); for (let j = 0; j < P.length; j++) sum += P[j][0] * 0.37 + P[j][1] * 0.61; }
    for (const t of e.texts) sum += t.x * 0.7 + t.y * 0.9 + t.h + (t.rot || 0) + String(t.s).length * 5 + (t.del ? 17 : 0);
    return `${e.dirty}|${E.length}|${e.texts.length}|${sum.toFixed(3)}`;
  }
  function apply(who, P) {
    const e = ED[who](); if (!e || !e.rec) return;
    const c = unpack(P);
    dxs.applying = true;
    try {
      e.ents = c.ents; e.newLayers = new Map(c.newLayers); e.next = Math.max(e.next || 1, P.next || 1); e.sel = new Set(); e.dirty = !!P.dirty;
      if (who === "cde") {
        e.texts = c.texts.map(cdeMkText); e.undo = []; e.redo = []; e.ver++; e.paths = null; e.sh = null; e.drawPts = null; e.contSel = null; e.drag = null; e.typed = "";
        cdeRefresh(); if (typeof renderCad === "function") renderCad();
      } else {
        e.texts = c.texts; e.tver++;
        l3dRebuild(); l3RenderSide(); if (typeof l3Render === "function") l3Render();
      }
    } finally { dxs.applying = false; }
    dxs.fp[who] = fp(who);
  }

  /* ---------- Utkast i IndexedDB ---------- */
  const db = () => dxs.db || (dxs.db = new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("ingen IndexedDB"));
    const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  }));
  const key = id => id;
  const idb = (mode, fn) => db().then(d => new Promise((res, rej) => { const tx = d.transaction(ST, mode), r = fn(tx.objectStore(ST)); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); })).catch(() => null);
  const draftPut = s => idb("readwrite", st => st.put(s, key(s.id)));
  const draftGet = id => idb("readonly", st => st.get(key(id)));
  const draftDel = id => idb("readwrite", st => st.delete(key(id)));
  window.dxsDraftGet = draftGet;

  function clear(id) { dxs.mem.delete(id); dxs.fp = {}; clearTimeout(dxs.timers.cde); clearTimeout(dxs.timers.l3d); return draftDel(id); }

  /* ---------- Ändring: lagra, sprid till den andra redigeringen, spara utkast ---------- */
  function changed(who) {
    if (dxs.applying || !active(who)) return;
    clearTimeout(dxs.timers[who]);
    dxs.timers[who] = setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(() => flush(who), { timeout: 800 }); else flush(who); }, DELAY);   // sparandet väntar på ledig tid så att det inte stör pågående redigering
  }
  async function flush(who) {
    if (!active(who)) return;
    const k = fp(who);
    if (k === dxs.fp[who]) return;
    dxs.fp[who] = k;
    const ed = ED[who](); if (!ed.dirty) return;                       // orörd: inget utkast
    const copy = pack(snap(who));
    dxs.mem.set(copy.id, copy);
    const o = other(who);
    if (active(o, copy.id)) { apply(o, copy); }                         // den andra redigeringen följer med
    await draftPut(copy);
    const t = new Date(copy.ts), hm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}:${String(t.getSeconds()).padStart(2, "0")}`;
    dxs.savedAt = hm;
    const st = document.getElementById("cdeState"); if (st) st.title = `Ändringarna är autosparade som utkast ${hm} (finns kvar om du laddar om sidan). Spara som ny DXF för att göra dem permanenta.`;
    document.querySelectorAll("#l3dBanner .st, .l3d-banner .st").forEach(x => { x.title = `Autosparat utkast ${hm}.`; });
  }

  /* ---------- Start: ta över det andra redigeringens tillstånd, minnet eller ett sparat utkast ---------- */
  async function restoreInto(who, id) {
    const e = ED[who](); if (!e || !e.rec || e.rec.id !== id) return;
    const o = other(who);
    if (active(o, id) && ED[o]().dirty) { apply(who, pack(snap(o))); return; }
    const m = dxs.mem.get(id);
    if (m) { apply(who, m); return; }
    const d = await draftGet(id);
    if (!d || !d.dirty || !d.xy) return;
    const t = new Date(d.ts), when = t.toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" });
    const yes = await uiConfirm(`Det finns ett osparat utkast av "${d.name}" från ${when} (efter att sidan laddades om eller stängdes). Vill du återställa det?`, { ok: "Återställ utkast", cancel: "Börja om från originalet" });
    if (!ED[who]().rec || ED[who]().rec.id !== id) return;
    if (yes) { apply(who, d); dxs.mem.set(id, d); if (typeof toast === "function" && document.getElementById("toast")) toast(`Utkastet från ${when} är återställt.`); if (typeof l3Toast === "function" && who === "l3d") l3Toast(`Utkastet från ${when} är återställt.`, null, null, 5000); }
    else await draftDel(id);
  }

  window.addEventListener("load", () => {
    const wrapStart = (name, who) => {
      const o = window[name]; if (typeof o !== "function") return;
      window[name] = async function (id, ...rest) { const r = await o.call(this, id, ...rest); try { await restoreInto(who, id); } catch (e) { console.warn("Utkast/synk", e); } return r; };
    };
    wrapStart("cdeStart", "cde"); wrapStart("l3dStart", "l3d");
    // Slut: Avsluta utan att spara och Spara som ny tömmer utkastet – men inte när den andra redigeringen fortfarande är igång på samma fil.
    const wrapEnd = (name, who) => {
      const o = window[name]; if (typeof o !== "function") return;
      window[name] = async function (force, ...rest) {
        const e = ED[who](), id = e && e.rec ? e.rec.id : null, o2 = other(who);
        const res = await o.call(this, force, ...rest);
        if (!id || res === false || active(who)) return res;
        if (force === true && active(o2, id)) { try { await window[o2 === "cde" ? "cdeEnd" : "l3dEnd"](true); } catch (er) { /* */ } }   // sparad: den andra avslutas också
        if (!active(o2, id)) { await clear(id); dxs.autoDone.delete(id); }
        return res;
      };
    };
    wrapEnd("cdeEnd", "cde"); wrapEnd("l3dEnd", "l3d");
    // Ändringar
    const wrapChange = (name, who) => { const o = window[name]; if (typeof o !== "function") return; window[name] = function (...a) { const r = o.apply(this, a); changed(who); return r; }; };
    wrapChange("cdeRefresh", "cde"); wrapChange("l3dRebuild", "l3d");
    // 3D-vyn öppnas medan 2D-redigeringen pågår: starta 3D-redigeringen på samma fil (ändringarna syns i 3D och i utskrift därifrån)
    setInterval(() => {
      try {
        const c = ED.cde(), d = ED.l3d(), box = document.getElementById("view3d");
        if (!c || !c.rec || !d || d.rec || !box || box.classList.contains("hidden") || typeof l3 === "undefined" || !l3 || !l3.scene || typeof l3dStart !== "function") return;
        if (dxs.autoDone.has(c.rec.id) || !c.dirty) return;
        dxs.autoDone.add(c.rec.id); l3dStart(c.rec.id);
      } catch (e) { /* */ }
    }, 1200);
    window.addEventListener("beforeunload", () => { ["cde", "l3d"].forEach(w => { if (active(w) && ED[w]().dirty) { try { draftPut(pack(snap(w))); } catch (e) { /* */ } } }); });
  });
})();
