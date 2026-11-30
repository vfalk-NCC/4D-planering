/* Lägesplan – DXF-redigering: autosparat utkast och gemensamt tillstånd mellan 2D- och 3D-redigeringen (Victor 2026-11-30:
   "bygg autosparningen … och gör så att 2d & 3d justeringarna synkar … redigera i 2d-editorn och sedan synka in den för att skriva ut med 3d-delarna").

   • Utkast: medan en DXF redigeras sparas ändringarna i webbläsaren (IndexedDB) någon sekund efter varje ändring. Laddar man om sidan och öppnar samma DXF
     igen erbjuds "Återställ utkast". Spara som ny DXF, Avsluta utan att spara eller en ny start från originalet tömmer utkastet. Originalet ändras aldrig.
   • Synk: 2D-redigeringen (lagesplan-cadedit.js, cde) och 3D-redigeringen (lagesplan-3ddxf.js, l3d) har samma form på linjer och texter (modellmeter).
     Startar man den ena på en DXF som den andra redan redigerar (eller som har ett pågående utkast i minnet) övertas tillståndet, och medan båda är igång
     följer de varandra. Öppnas 3D-vyn medan 2D-redigeringen pågår startas 3D-redigeringen på samma fil så att ändringarna syns i 3D (och i utskrift från 3D). */

(function () {
  "use strict";
  const DB = "4dplan-dxfdraft", ST = "d", DELAY = 900;
  const dxs = window.dxs = { changed: w => changed(w), mem: new Map(), timers: {}, last: {}, applying: false, switching: false, autoDone: new Set(), db: null };

  /* ---------- Tillstånd ---------- */
  const ED = { cde: () => (typeof cde !== "undefined" ? cde : null), l3d: () => (typeof l3d !== "undefined" ? l3d : null) };
  const other = who => (who === "cde" ? "l3d" : "cde");
  const active = (who, id) => { const e = ED[who](); return !!(e && e.rec && (id == null || e.rec.id === id)); };
  function snap(who) {
    const e = ED[who](); if (!e || !e.rec) return null;
    return { id: e.rec.id, name: e.rec.name, ts: Date.now(), next: e.next, dirty: !!e.dirty, ents: e.ents, texts: e.texts, newLayers: [...e.newLayers.entries()] };
  }
  const ser = s => JSON.stringify({ n: s.next, d: s.dirty, e: s.ents, t: s.texts, l: s.newLayers });   // bara det som ändras (utan tidsstämpel)
  function apply(who, st) {
    const e = ED[who](); if (!e || !e.rec) return;
    const c = JSON.parse(JSON.stringify({ e: st.ents, t: st.texts, l: st.newLayers }));
    dxs.applying = true;
    try {
      e.ents = c.e; e.newLayers = new Map(c.l); e.next = Math.max(e.next || 1, st.next || 1); e.sel = new Set(); e.dirty = !!st.dirty;
      if (who === "cde") {
        e.texts = c.t.map(cdeMkText); e.undo = []; e.redo = []; e.ver++; e.paths = null;
        cdeRefresh(); if (typeof renderCad === "function") renderCad();
      } else {
        e.texts = c.t; e.tver++;
        l3dRebuild(); l3RenderSide(); if (typeof l3Render === "function") l3Render();
      }
    } finally { dxs.applying = false; }
    dxs.last[who] = ser(snap(who));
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

  function clear(id) { dxs.mem.delete(id); dxs.last = {}; clearTimeout(dxs.timers.cde); clearTimeout(dxs.timers.l3d); return draftDel(id); }

  /* ---------- Ändring: lagra, sprid till den andra redigeringen, spara utkast ---------- */
  function changed(who) {
    if (dxs.applying || !active(who)) return;
    clearTimeout(dxs.timers[who]);
    dxs.timers[who] = setTimeout(() => flush(who), DELAY);
  }
  async function flush(who) {
    if (!active(who)) return;
    const s = snap(who), str = ser(s);
    if (str === dxs.last[who]) return;
    dxs.last[who] = str;
    if (!s.dirty) return;                                               // orörd: inget utkast
    const copy = JSON.parse(JSON.stringify(s));
    dxs.mem.set(s.id, copy);
    const o = other(who);
    if (active(o, s.id) && dxs.last[o] !== str) { apply(o, copy); }    // den andra redigeringen följer med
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
    if (active(o, id)) { const s = JSON.parse(JSON.stringify(snap(o))); if (s.dirty) { apply(who, s); return; } }
    const m = dxs.mem.get(id);
    if (m) { apply(who, m); return; }
    const d = await draftGet(id);
    if (!d || !d.dirty || !Array.isArray(d.ents)) return;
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
    window.addEventListener("beforeunload", () => { ["cde", "l3d"].forEach(w => { if (active(w) && ED[w]().dirty) { const s = snap(w); try { draftPut(JSON.parse(JSON.stringify(s))); } catch (e) { /* */ } } }); });
  });
})();
