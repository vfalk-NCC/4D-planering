/* 3D-vyn: den riktiga byggnaden från Trimble Connect (Victors önskemål 2026-10-08: "jag förstår inte
   vad som ritas" – lådorna runt objekten räcker inte). 4D-planering (som har TC-behörigheten) hämtar
   de IFC-modeller som är tända i TC; här läses de med web-ifc (ifc-mesh.js), i bitar om högst
   ~80 000 trianglar (snabba träffar och fästpunkter), i TC:s läge för modellen (placeModel).
   Objekt som är kopplade i planeringen (GUID = object_id) färgas i statusfärg vid datumet; övriga i
   sin egen färg, ljusad, som bakgrund. Tryck på ett objekt visar dess uppgifter. */

let l3b = { models: [], busy: false };
const L3B_CHUNK = 80000;
// Tak för trianglar (geometrin läses i en egen tråd i typade arrayer, så datorn klarar mer än förut).
/* Taket för alla inlästa modeller tillsammans (Victor 2026-10-10: "jag måste kunna ladda in IFCer upp till
   200 mb iaf"). ~90 byte per triangel i minnet + lika mycket i grafikkortet: 16 miljoner ≈ 1,5 GB. */
/* Höjt 2026-10-10 (Victor: "du får nog öka taket", tak saknades i en stor modell): färgerna lagras som byte och
   normalerna som Int8, ~70 byte per triangel. Chrome rapporterar högst 8 GB – en större dator kan höja taket
   själv under Lager → Avancerat (eller med knappen när taket nås). */
const L3B_CAPS = [8, 16, 24, 32, 48];
const l3bAutoTris = () => {
  if (matchMedia("(pointer: coarse)").matches) return 2500000;
  const gb = navigator.deviceMemory || 8;
  return gb >= 8 ? 24000000 : gb >= 4 ? 10000000 : 5000000;
};
const l3bMaxTris = () => { const v = Number(typeof l3Prefs === "function" && l3Prefs().triCap) || 0; return v ? v * 1e6 : l3bAutoTris(); };

/* Lista över tända IFC-modeller (från 4D-planering) och val av vilka som ska visas. */
async function l3bOpenDialog(boxId = "v3BldgBox") {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.innerHTML = `<div class="v3-pop-hint">Hämtar listan över tända modeller i Trimble Connect…</div>`;
  let list = [];
  try { list = (await askOpener("ifcModelsList", {}, 20000)).models || []; }
  catch (e) { box.innerHTML = `<div class="v3-pop-hint bad">${escHtml(e.message)}</div><button type="button" class="v3-wide" id="v3BldgRetry">Försök igen</button>`; box.querySelector("#v3BldgRetry").onclick = () => l3bOpenDialog(boxId); return; }
  const loaded = new Map(l3b.models.map(m => [m.id, m]));
  if (!list.length && !loaded.size) { box.innerHTML = `<div class="v3-pop-hint">Inga IFC-modeller är tända i Trimble Connect. Tänd byggnadens modeller i TC och försök igen.</div><button type="button" class="v3-wide" id="v3BldgRetry">Försök igen</button>`; box.querySelector("#v3BldgRetry").onclick = () => l3bOpenDialog(boxId); return; }
  box.innerHTML = `<div class="v3-pop-hint">Välj vilka modeller som ska visas. Etableringsfiler visas redan som etablering.</div>
    <div class="v3-bldg-list">${list.map(m => {
      const L = loaded.get(m.id);
      return `<label class="v3-chk"><input type="checkbox" data-bldg="${escHtml(m.id)}" ${L ? (L.visible ? "checked" : "") : (m.etab ? "" : "checked")} /> <span>${escHtml(m.name)}</span>${L ? `<em>${(L.tris / 1000).toFixed(0)}k tri</em>` : ""}</label>`;
    }).join("")}</div>
    <button type="button" class="v3-wide v3-primary" id="v3BldgGo">Visa valda</button>`;
  box.querySelector("#v3BldgGo").onclick = async () => {
    const want = [...box.querySelectorAll("[data-bldg]")].map(c => { const m = list.find(x => x.id === c.dataset.bldg) || {}; return { id: c.dataset.bldg, on: c.checked, name: m.name, version: m.version || "" }; });
    want.filter(w => !w.on).forEach(w => l3bShow(w.id, false));
    want.filter(w => w.on && loaded.has(w.id)).forEach(w => l3bShow(w.id, true));
    const todo = want.filter(w => w.on && !loaded.has(w.id));
    l3HideMenus();
    if (todo.length) await l3bLoad(todo);
    l3RenderLegend(); l3Render();
  };
}
function l3bShow(id, on) {
  const m = l3b.models.find(x => x.id === id);
  if (!m) return;
  m.visible = on; m.meshes.forEach(x => { x.visible = on; });
  l3bRemember(m.src, on);
  if (typeof l3LayersRender === "function") l3LayersRender();
}
/* opts.cacheOnly: bara det som finns i cachen (direkt vid öppning); opts.replace: en ny version ersätter den visade. */
async function l3bLoad(list, opts = {}) {
  if (l3b.busy) return { missing: list };
  l3b.busy = true;
  const first = !l3b.models.length, missing = [], times = [], skipped = [];
  let total = l3b.models.reduce((s, m) => s + m.tris, 0), skippedAll = 0;
  try {
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (!opts.replace && l3b.models.some(m => m.id === w.id)) continue;
      // Samma fil får inte visas två gånger (t.ex. både som tänd modell i TC och ur mappen under Lager):
      // två exakt likadana ytor på samma ställe ger "sågtänder" i bilden (Victor 2026-10-10).
      const twin = !opts.replace && w.name && l3b.models.find(m => m.id !== w.id && m.name && m.name.toLowerCase() === String(w.name).toLowerCase());
      if (twin) { l3Status(`${w.name} visas redan – den läses inte in en gång till (samma modell två gånger ger flimrande ytor). Ta bort den under Lager → Inlästa om du vill läsa in den på nytt.`, true); continue; }
      // Ny version som ersätter en visad: den gamla döljs så fort den nya börjar synas (annars ligger
      // båda på samma ställe en stund och ytorna flimrar).
      const old = opts.replace ? l3b.models.find(m => m.id === w.id) : null;
      const hideOld = () => { if (old && old.visible !== false) { old.meshes.forEach(x => { x.visible = false; }); old.visible = false; } };
      l3Status(`Öppnar ${w.name || "modellen"} (${i + 1} av ${list.length})…`);
      // Laddningsindikatorn: varje modell är en lika stor del av stapeln (hämtning 60 %, läsning 40 %).
      const part = (a, b) => (i + a + (b - a)) / list.length;
      const lbl = `Byggnaden: ${w.name || "modellen"}${list.length > 1 ? ` (${i + 1} av ${list.length})` : ""}`;
      busyProgress("bldg", lbl, i / list.length);
      // Redan inläst tidigare (samma version): direkt från webbläsarens cache, utan hämtning och läsning.
      const tC0 = Date.now();
      const cached = opts.noCache ? null : await l3bCacheGet(w);
      if (cached) {
        const tC1 = Date.now();
        const m = await l3bFromCache(cached);
        // Var tiden går ur cachen (Victor 2026-10-10: modellen tog ~7 s att visa trots cachen).
        times.push(`${cached.name || w.name}: ur webbläsarens cache – läsning ${((tC1 - tC0) / 1000).toFixed(1)} s, uppbyggnad ${((Date.now() - tC1) / 1000).toFixed(1)} s`);
        // Äldre poster saknar normaler: spara om en gång med dem, så går det fortare nästa gång.
        if (cached.chunks.some(c => !c.nrm) || cached.colV !== 2) setTimeout(() => l3bCachePut(w, m), 1500);
        m.id = w.id; m.name = cached.name || w.name; m.visible = true; m.src = w;
        if (opts.replace) l3bRemove(w.id);
        total += m.tris;
        m.meshes.forEach(x => l3.groups.bldg.add(x));
        l3b.models.push(m); l3bPosition(); l3bRemember(w, true);
        busyProgress("bldg", lbl, part(0, 1));
        continue;
      }
      if (opts.cacheOnly) { missing.push(w); continue; }
      // iPhone/iPad: den lätta kopian i datalagret i stället för IFC-filen (lagesplan-3dlight.js).
      if (typeof l3ltUse === "function" && l3ltUse()) {
        let lt = null;
        try { l3Status(`Hämtar den lätta kopian av ${w.name || "modellen"}…`); lt = await l3ltLoad(w, f => busyProgress("bldg", `${lbl} – lätt kopia`, part(0, f))); }
        catch (e) { console.warn("Lätt kopia", e); }
        if (lt) {
          if (opts.replace) l3bRemove(w.id);
          lt.id = w.id; lt.name = lt.name || w.name; lt.visible = true; lt.src = w;
          total += lt.tris;
          lt.meshes.forEach(x => l3.groups.bldg.add(x));
          l3b.models.push(lt); l3bPosition(); l3bRemember(w, true);
          if (!(typeof lowMemDevice !== "undefined" && lowMemDevice)) l3bCachePut(w, lt); // på iPhone/iPad dubblas modellen annars i minnet när den skrivs till webbläsarens lagring
          if (lt.cappedLight) l3Status(`${lt.name || "Modellen"} är större än vad iPhone/iPad orkar – de första ${(lt.tris / 1e6).toFixed(1).replace(".", ",")} milj. trianglarna visas (annars stänger Safari sidan).`, true);
          times.push(`${lt.name}: lätt kopia för mobilen (${(lt.tris / 1e6).toFixed(1).replace(".", ",")} milj. trianglar)`);
          busyProgress("bldg", lbl, part(0, 1));
          continue;
        }
      }
      l3Status(`Hämtar ${w.name || "modellen"} från Trimble Connect (${i + 1} av ${list.length})…`);
      const tDl0 = Date.now();
      const tick = setInterval(() => { const j = busyJobs.get("bldg"); if (j && j.f < part(0, 0.55)) busyProgress("bldg", lbl, j.f + 0.01 / list.length); }, 400);
      let r;
      // En IFC-fil ur projektets mappar (Lager): hämtas som fil, utan TC:s placering i 3D-vyn.
      // Hämtningens verkliga procent kommer från 4D-planering (0–55 % av modellens del av stapeln).
      // Statusraden visar hur många MB som hämtats (Victor 2026-10-10).
      let gotMb = 0;
      let stallT = 0, stallRej = null; const stall = new Promise((_, rej) => { stallRej = rej; }); stall.catch(() => {});
      const arm = () => { clearTimeout(stallT); stallT = setTimeout(() => stallRej(new Error("hämtningen stannade (ingen respons på 90 sekunder)")), 90000); };
      const dl = (f, got, tot) => {
        arm(); clearInterval(tick);
        const mb = got ? l3bMb(got) + (tot ? ` av ${l3bMb(tot)}` : "") + " MB" : "";
        if (got) gotMb = got;
        busyProgress("bldg", mb ? `${lbl} – ${mb}` : lbl, part(0, 0.55 * f));
        l3StatusLive(`Hämtar ${w.name} (${i + 1} av ${list.length})${mb ? `: ${mb}` : ""}${tot ? ` (${Math.round(100 * Math.min(1, got / tot))} %)` : ""}…`);
      };
      // Originalfilen finns ofta redan här i webbläsaren (sparas för egenskaperna): samma version läses
      // därifrån i stället för att hämtas från TC igen (t.ex. efter höjt tak eller ändrade detaljer).
      let local = null;
      try { local = w.version && typeof l3pRawLocal === "function" ? await l3pRawLocal({ id: w.id, src: w }) : null; } catch (e) { local = null; }
      try {
        if (local && local.blob) { clearInterval(tick); r = { bytes: await local.blob.arrayBuffer(), placement: w.fileId ? null : local.placement || null, name: w.name, local: true }; }
        else if (!w.fileId && typeof tcdOn === "function" && tcdOn() && !(typeof bridgeOk === "function" && bridgeOk())) {
          // En modell som tänts i TC (Victor 2026-12-21: "även om dom inte ligger lokalt så hämtas dom in via TC"): utan visaren hämtas samma fil
          // med den egna inloggningen (modellens id i TC är filens id). Placeringen är den som sparades när den lästes in senast.
          arm(); r = await Promise.race([stall, askOpener("tcFile", { fileId: w.id, name: w.name }, 0, dl).then(x => ({ ...x, name: w.name, placement: w.pl || null }))]);
        }
        else { arm(); r = await Promise.race([stall, w.fileId ? askOpener("tcFile", { fileId: w.fileId, name: w.name, ...(w.versionId ? { versionId: w.versionId, expectBytes: w.expectBytes || 0 } : {}) }, 0, dl).then(x => ({ ...x, name: w.name, placement: null })) : askOpener("ifcModelData", { modelId: w.id }, 0, dl)]); }
        clearTimeout(stallT);
      } catch (er) {
        clearTimeout(stallT);
        // Utan 4D-planering/Trimble Connect (fönstret öppnades direkt, eller 4D-planering stängdes) går just den här modellen inte att hämta – de övriga läses in som vanligt.
        // En modell som inte går att hämta ska aldrig stoppa de andra (Victor 2026-11-04): hoppa över den, kom ihåg den som släckt (den provas inte om vid nästa start) och gå vidare.
        clearInterval(tick); missing.push(w); const why = String(er && er.message || er), noContact = /inte öppen|kräver Trimble Connect|Logga in i Trimble Connect|Välj Trimble Connect-projektet|Inloggningen i Trimble Connect/.test(why);
        skipped.push(`${w.name || "modellen"}: ${noContact ? "ingen kontakt med Trimble Connect – logga in (Lager › ＋ › Hämta från Trimble Connect)" : why}`);
        // Utan kontakt ligger den kvar som tänd: den hämtas när du loggat in (eller nästa gång). Annat fel: släckt, så den inte provas om vid varje start.
        if (!noContact) { try { l3bRemember(w, false); } catch (e2) { /* */ } } continue;
      }
      finally { clearInterval(tick); }
      // IFC-fil ur en mapp: TC:s placering (flytt/vridning) hämtas från samma modell om den är tänd i TC, plus egen justering (Placera…).
      let basePl = r.placement || null, plNote = "";
      if (!basePl && w.fileId) {
        if (w.pl && !opts.freshPlace) basePl = w.pl;
        else { try { const q = await askOpener("ifcModelPlacement", { name: w.plName || w.name, fileId: w.fileId }, 12000); basePl = q && q.placement || null; plNote = q && q.matched ? (basePl ? "placering hämtad från Trimble Connect" : "tänd i TC men utan placering") : "modellen är inte tänd i TC – ingen placering hämtad (använd Placera… om den är flyttad där)"; } catch (e) { plNote = "kunde inte hämta placeringen från TC"; } }
      }
      w.pl = basePl;
      const usePl = l3bPlaceCompose(basePl, w.adj);
      if (plNote) times.push(`${r.name || w.name}: ${plNote}`);
      const tDl = Date.now() - tDl0, tRd0 = Date.now();
      l3Status(r.local ? `${r.name || w.name}: ${l3bMb(r.bytes.byteLength)} MB ur webbläsarens kopia (ingen hämtning från TC).` : `Hämtade ${r.name || w.name}: ${l3bMb(r.bytes ? r.bytes.byteLength : gotMb)} MB på ${(tDl / 1000).toFixed(1)} s.`);
      busyProgress("bldg", `Läser ${r.name || w.name}`, part(0, 0.6));
      l3Status(`Läser ${r.name || w.name} (${i + 1} av ${list.length})…`);
      await new Promise(res => setTimeout(res, 30));
      const lblRead = `Läser ${r.name || w.name}`;
      if (typeof l3pKeepRaw === "function" && !r.local) l3pKeepRaw(w, r.bytes, basePl); // för egenskaper, spara och exportera
      let m;
      try { m = await l3bParseAny(r.bytes, usePl, l3bMaxTris() - total, f => busyProgress("bldg", lblRead, part(0, 0.6 + 0.4 * f)), ms => { hideOld(); ms.forEach(x => l3.groups.bldg.add(x)); l3Render(); }); }
      catch (err) { if (old) { old.meshes.forEach(x => { x.visible = true; }); old.visible = true; } missing.push(w); skipped.push(`${w.name || "modellen"}: kunde inte läsas (${String(err && err.message || err).slice(0, 120)})`); try { l3bRemember(w, false); } catch (e2) { /* */ } console.warn("Modell hoppades över", w.name, err); continue; } // den gamla syns igen
      busyProgress("bldg", `Läser ${r.name || w.name}`, part(0, 1));
      times.push(`${m.name || r.name || w.name}: ${r.local ? "ur webbläsarens kopia" : `hämtning ${(tDl / 1000).toFixed(1)} s`}, läsning ${((Date.now() - tRd0) / 1000).toFixed(1)} s${m.engine === "ifc-lite" ? " med ifc-lite" : m.parts > 1 ? ` (${m.parts} trådar)` : ""}${m.recovered ? `, ${m.recovered.toLocaleString("sv-SE")} objekt lästa med ifc-lite (web-ifc klarade dem inte)` : ""}`);
      skippedAll += m.skipped || 0;
      // Objekt med form som web-ifc inte kunde rita – redovisas per IFC-klass (syns i statusraden och historiken).
      const miss = Object.entries(m.missing || {}).sort((a, b) => b[1] - a[1]);
      if (m.hung && m.hung.length) times.push(`${r.name || w.name}: ${m.hung.length} objekt hoppades över eftersom läsaren hängde sig på dem (${m.hung.slice(0, 4).map(([t, n]) => `${t}${n ? " " + n : ""}`).join(", ")}${m.hung.length > 4 ? " …" : ""})`);
      if (miss.length) times.push(`${r.name || w.name}: ${miss.reduce((a, x) => a + x[1], 0).toLocaleString("sv-SE")} objekt kunde inte ritas (${miss.slice(0, 6).map(([t, c]) => `${t} ${c}`).join(", ")}${miss.length > 6 ? " …" : ""})`);
      if (opts.replace) l3bRemove(w.id);
      m.id = w.id; m.name = r.name || w.name; m.visible = true; m.src = w;
      total += m.tris;
      if (!m.capped) l3bCachePut(w, m); // i bakgrunden
      m.meshes.forEach(x => l3.groups.bldg.add(x));
      l3b.models.push(m);
      l3bPosition(); l3bRemember(w, true);
      if (m.capped) {
        const cap = l3bMaxTris() / 1e6, next = L3B_CAPS.find(c => c > cap);
        const msg = `${m.name} visas bara delvis: taket på ${cap.toFixed(0)} miljoner trianglar för alla modeller tillsammans nåddes (${(total / 1e6).toFixed(1)} miljoner inlästa). Höj taket (kräver mer minne) eller ta bort modeller du inte behöver under Lager.`;
        l3Toast(msg, next ? `Höj till ${next} miljoner och läs in igen` : null, () => { l3SetPref("triCap", next); l3bLoad([w], { replace: true }); }, 20000); l3Status(msg, true);
        break;
      }
    }
    l3bRecolor();
    // Lådorna behövs inte när byggnaden syns.
    if (first && ["solid", "ghost"].includes(l3Prefs().objs) && l3.objMesh) {
      l3SetPref("objs", "hidden");
      document.querySelectorAll("[data-v3objs]").forEach(b => b.classList.toggle("on", b.dataset.v3objs === "hidden"));
      l3BuildObjects();
      l3Toast("Byggnaden visas. Lådorna runt de planerade objekten är dolda (Visa → Planerade objekt).");
    }
    const n = l3b.models.reduce((s, m) => s + m.ranges.filter(r => r.itemId).length, 0);
    // Var tiden gick (hämtning från TC respektive läsning) och vad som hoppades över.
    const extra = [times.join(" · "), skippedAll ? `${skippedAll.toLocaleString("sv-SE")} objekt visas inte (${l3bDetails() ? "armering" : "armering, installationer och andra detaljer"}) – Lager → Avancerat` : ""].filter(Boolean).join(". ");
    if (skipped.length) { const msg = `${skipped.length === 1 ? "1 modell hoppades över" : skipped.length + " modeller hoppades över"} – resten lästes in. ${skipped.slice(0, 3).join(" · ")}${skipped.length > 3 ? " …" : ""} Tänd modellen i Lager för att försöka igen.`; l3Toast(msg, null, null, 16000); l3Status(msg, true); }
    if (l3b.models.length) l3Status(`Byggnaden visas (${l3b.models.length} ${l3b.models.length === 1 ? "modell" : "modeller"}, ${(total / 1000).toFixed(0)}k trianglar). ${n} objekt är kopplade och färgas efter status.${extra ? " " + extra + "." : ""}`);
    if (first && l3b.models.length) l3Frame(true);
    { const cr = l3bCouplingText(); if (cr) { console.info("Koppling:", l3bCouplingReport()); if (typeof l3Toast === "function") l3Toast(cr + "."); } }
  } catch (e) { l3Status("Kunde inte visa byggnaden: " + (e && e.message ? e.message : e), true); }
  busyProgress("bldg", "", null);
  l3b.busy = false;
  if (typeof l3LayersRender === "function") l3LayersRender();
  if (typeof l3phOn === "function" && l3phOn()) l3phBuild(); // fotona utan GPS-höjd står på byggnaden
  l3Render();
  if (typeof l3lodWarm === "function") setTimeout(l3lodWarm, 2500); // förenklade indexlistor räknas i bakgrunden
  return { missing };
}
function l3bRemove(id) {
  const i = l3b.models.findIndex(m => m.id === id);
  if (i < 0) return;
  if (typeof l3bs !== "undefined" && l3bs.sel.some(e => e.mesh.userData.l3b.model === l3b.models[i])) l3bsSet(l3bs.sel.filter(e => e.mesh.userData.l3b.model !== l3b.models[i]));
  l3b.models[i].meshes.forEach(x => { if (x.parent) x.parent.remove(x); x.geometry.dispose(); x.material.dispose(); });
  l3b.models.splice(i, 1);
  if (typeof l3pDrop === "function") l3pDrop(id);
}
/* De hämtade modellerna sparas per projekt (Victor 2026-10-10: hämtade från Trimble Connect ska ligga kvar
   under Hämtade 3D-modeller tills de tas bort med soptunnan). De tända visas direkt (ur cachen) nästa gång
   3D-vyn öppnas; de släckta står i listan och läses in när de tänds. */
const l3bRememberKey = () => `lagesplan-bldg-${projectId}`;
/* Versioner som lästs in för en jämförelse (id v:…) är tillfälliga och sparas aldrig bland hämtade modeller – annars läses de om vid nästa start, och eftersom filens nyaste version då är "nyare" ersätts alla av den (Victor 2026-11-17: v1 … v9 blev alla v9). Gamla sådana poster ignoreras här. */
function l3bRememberedAll() { try { return (JSON.parse(localStorage.getItem(l3bRememberKey()) || "[]") || []).filter(x => !String((x && x.id) || "").startsWith("v:") || (x && x.keep)); } catch (e) { return []; } }
function l3bRemembered() { return l3bRememberedAll().filter(x => x.on !== false); }
function l3bRemember(w, on) {
  if (!w || !w.id || (String(w.id).startsWith("v:") && !w.keep)) return;
  const list = l3bRememberedAll().filter(x => x.id !== w.id);
  list.push({ id: w.id, fileId: w.fileId || null, versionId: w.versionId || null, keep: !!w.keep, expectBytes: w.expectBytes || 0, plName: w.plName || null, name: w.name || "", version: w.version || "", parentId: w.parentId || null, pl: w.pl || null, adj: w.adj || null, ...(w.farOk ? { farOk: true } : {}), on: !!on });
  try { localStorage.setItem(l3bRememberKey(), JSON.stringify(list.slice(-30))); } catch (e) { /* privat läge */ }
}
/* Soptunnan: bort ur listan och ur vyn. Bara här i webbläsaren – inget i Trimble Connect ändras. */
function l3bForget(id) {
  try { localStorage.setItem(l3bRememberKey(), JSON.stringify(l3bRememberedAll().filter(x => x.id !== id))); } catch (e) { /* privat läge */ }
  l3bRemove(id);
}
/* Vid öppning: direkt ur cachen, sedan i bakgrunden – finns en nyare version i TC läses den och ersätter den visade. */
/* Startskydd (Victor 2026-11-04: "hänger sig, jag måste komma åt min 3D-editor"): hann den förra starten inte bli klar (fönstret frös eller stängdes under
   inläsningen) läses inga modeller in automatiskt nästa gång. De står kvar släckta under Lager och tänds en i taget. */
const l3bBootKey = () => `lagesplan-boot-${projectId}`;
let l3bBootChecked = false;
function l3bBootGuard(list) {
  if (l3bBootChecked) return true; l3bBootChecked = true;
  let prev = null; try { prev = Number(localStorage.getItem(l3bBootKey())) || 0; } catch (e) { /* privat läge */ }
  const done = () => { try { localStorage.removeItem(l3bBootKey()); } catch (e) { /* */ } };
  if (prev && Date.now() - prev < 6 * 3600e3) {
    done();
    list.forEach(w => { try { l3bRemember(w, false); } catch (e) { /* */ } });
    if (typeof l3Toast === "function") l3Toast(`Förra starten av 3D-vyn blev aldrig klar – ${list.length === 1 ? "modellen är släckt" : "de " + list.length + " modellerna är släckta"} så att du kommer åt editorn. Tänd dem en i taget under Lager → 3D-modeller (börja med de minsta).`, null, null, 25000);
    if (typeof l3Status === "function") l3Status("Startskydd: modellerna är släckta efter en start som inte blev klar. Tänd dem under Lager.", true);
    if (typeof l3LayersRender === "function") setTimeout(l3LayersRender, 50);
    return false;
  }
  try { localStorage.setItem(l3bBootKey(), String(Date.now())); } catch (e) { /* */ }
  // Fönstret räknas som friskt först när det svarat jämnt i ett tiotal sekunder efter inläsningen.
  let ok = 0, last = performance.now();
  const iv = setInterval(() => { const n = performance.now(); ok = n - last < 2500 ? ok + 1 : 0; last = n; if (ok >= 8 && !(l3b && l3b.busy)) { clearInterval(iv); done(); } }, 1000);
  return true;
}
async function l3bRestore() {
  const list = l3bRemembered().map(({ on, ...w }) => w);
  if (!list.length || !l3) return;
  if (!l3bBootGuard(list)) return;
  // iPhone/iPad: modellerna läses inte in av sig själva (minnet) – de står släckta under Lager och tänds för hand.
  if (typeof lowMemDevice !== "undefined" && lowMemDevice) { l3Status(`iPhone/iPad: ${list.length === 1 ? "modellen är släckt" : `de ${list.length} modellerna är släckta`} för att 3D-vyn ska orka öppna – tänd under Lager.`); if (typeof l3LayersRender === "function") l3LayersRender(); return; }
  const r = await l3bLoad(list, { cacheOnly: true });
  let fresh = [];
  try {
    const onTc = list.filter(w => !w.fileId);
    if (onTc.length) {
      try {   // kräver visaren i TC (4D-planering); med egen inloggning kontrolleras bara mapparnas filer nedan
        const tc = (await askOpener("ifcModelsList", {}, 20000)).models || [];
        onTc.forEach(w => { const m = tc.find(x => x.id === w.id); if (m && m.version && m.version !== w.version) fresh.push({ ...w, version: m.version }); });
      } catch (e) { /* ingen visare */ }
    }
    const byFolder = new Map();
    list.filter(w => w.fileId && w.parentId && !w.versionId).forEach(w => { if (!byFolder.has(w.parentId)) byFolder.set(w.parentId, []); byFolder.get(w.parentId).push(w); });
    for (const [folderId, ws] of byFolder) {
      const items = (await askOpener("tcFolder", { folderId }, 30000)).items || [];
      ws.forEach(w => { const f = items.find(x => x.id === w.fileId); const v = f && (f.versionId || (f.modified ? String(f.modified) : "")); if (v && v !== w.version) fresh.push({ ...w, version: v }); });
    }
  } catch (e) { fresh = []; /* 4D-planering inte öppen: visa det som finns i cachen */ }
  const todo = [...(r && r.missing || []).filter(w => !fresh.some(f => f.id === w.id)), ...fresh];
  if (todo.length) { l3Toast(fresh.length ? "En nyare version av byggnaden finns i Trimble Connect – den läses in och ersätter den visade." : "Byggnaden läses in…"); await l3bLoad(todo, { replace: true }); }
}
/* Efter inloggningen i Trimble Connect: de sparade modellerna i Lager som inte gick att hämta (inte fanns här i webbläsaren) hämtas nu. */
async function l3bAfterTcLogin() {
  if (!l3 || (typeof lowMemDevice !== "undefined" && lowMemDevice)) return;
  const todo = l3bRemembered().map(({ on, ...w }) => w).filter(w => !l3b.models.some(m => m.id === w.id));
  if (!todo.length) return;
  if (l3b.busy) { setTimeout(() => l3bAfterTcLogin().catch(e => console.warn(e)), 3000); return; }
  l3Toast(`Hämtar ${todo.length === 1 ? todo[0].name || "modellen" : `${todo.length} modeller`} från Trimble Connect…`);
  await l3bLoad(todo);
}
/* Bitarna ligger relativt O när de lästes; flytta dem om origo bytts (annan arbetsyta). */
function l3bPosition() { l3b.models.forEach(m => m.meshes.forEach(x => x.position.set(m.O[0] - l3.O[0], m.O[1] - l3.O[1], m.O[2] - l3.O[2]))); if (typeof l3pc !== "undefined") l3pc.clouds.forEach(l3pcPlace); l3bViewApply(); if (typeof l3lyApply === "function") l3lyApply(); }
/* Visning av IFC-modellerna (Lager → 3D-modeller → ⚙): kanter, täckning och enfärgad grå. Kanterna byggs bara för mindre modeller (≤ 1,2 milj. trianglar). */
const L3B_EDGE_MAX = 1.2e6;
function l3bViewApply(force) {
  if (!l3 || !l3b.models.length) return;
  const P = l3Prefs(), op = Number(P.mdlOp) || 100, gray = !!P.mdlGray, edges = !!P.mdlEdges, ang = Number(P.mdlEdgeAng) || 30, col = P.mdlEdgeCol || "#1e293b";
  const sig = [op, gray, edges, ang, col, l3b.models.map(m => m.meshes.length + ":" + (m.visible ? 1 : 0)).join(",")].join("|");
  if (!force && l3b.viewSig === sig) return; l3b.viewSig = sig;
  let tris = 0; l3b.models.forEach(m => { tris += m.tris || 0; });
  l3b.models.forEach(m => m.meshes.forEach(x => {
    if (x.userData.bcopy || x.userData.l3bMain) return;
    const mat = x.material; if (!mat || mat.isLineBasicMaterial) return;
    if (mat.userData.l3bV == null) mat.userData.l3bV = { t: mat.transparent, o: mat.opacity, dw: mat.depthWrite, vc: mat.vertexColors };
    const b = mat.userData.l3bV;
    mat.transparent = op < 99 || b.t; mat.opacity = op < 99 ? Math.min(b.o, op / 100) : b.o; mat.depthWrite = op < 99 ? false : b.dw;
    const vc = gray ? false : b.vc; if (mat.vertexColors !== vc) { mat.vertexColors = vc; mat.needsUpdate = true; } mat.color.set(gray ? 0xb8c0cc : 0xffffff);
    // kanter
    let ln = x.userData.l3bEdges;
    if (ln && (force || ln.userData.ang !== ang)) { x.remove(ln); ln.geometry.dispose(); ln.material.dispose(); x.userData.l3bEdges = ln = null; }
    if (edges && !ln && tris <= L3B_EDGE_MAX && x.geometry) { ln = new THREE.LineSegments(new THREE.EdgesGeometry(x.geometry, ang), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 })); ln.userData.ang = ang; ln.userData.noHit = true; ln.raycast = () => {}; x.add(ln); x.userData.l3bEdges = ln; }
    if (ln) { ln.visible = edges; ln.material.color.set(col); }
  }));
  if (edges && tris > L3B_EDGE_MAX) l3Status(`Kanter ritas inte: modellerna är för stora (${(tris / 1e6).toFixed(1).replace(".", ",")} milj. trianglar, gräns ${(L3B_EDGE_MAX / 1e6).toFixed(1).replace(".", ",")}).`, true);
  l3Render();
}
function l3bRebuild() { if (!l3b.models.length) return; l3b.models.forEach(m => m.meshes.forEach(x => { if (!x.parent) l3.groups.bldg.add(x); })); l3bPosition(); l3bRecolor(); }

/* Cache i webbläsaren (IndexedDB) för lästa modeller, per modell och version (Victor 2026-10-09:
   stora bygg-IFC:er). Bara geometri och objektens GUID/namn sparas; kopplingen till planeringen räknas
   om vid öppning. Högst tre modeller sparas – den äldsta tas bort. Fel här stoppar aldrig inläsningen. */
// Sex modeller (Victor 2026-10-10: stål- och byggmodell på 130–150 MB vardera ska inte tränga ut varandra).
/* Rensa bara 3D-vyns lagrade data i webbläsaren (modell-, punktmolns- och egenskapscache + sparade modelllistor) – inställningar,
   inloggning och projektdata rörs inte (Victor 2026-11-04: hänger sig i Edge men inte i Chrome, "vill inte tömma cachen"). Länk: lagesplan.html?project=…&reset3d=1 */
const L3_CACHE_DBS = ["lagesplan-ifc-cache", "lagesplan-pc-cache", "lagesplan-ifc-raw", "4dplan-glb"];
async function l3ResetCaches(withPrefs) {
  const res = { dbs: 0, keys: 0 };
  if (withPrefs) { try { localStorage.removeItem("lagesplan-3d-prefs"); res.keys++; } catch (e) { /* */ } }   // även 3D-inställningarna (?reset3d=prefs)
  try { const rm = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(lagesplan-bldg-|lagesplan-boot-)/.test(k)) rm.push(k); } rm.forEach(k => { localStorage.removeItem(k); res.keys++; }); } catch (e) { /* privat läge */ }
  await Promise.all(L3_CACHE_DBS.map(n => new Promise(ok => { try { const q = indexedDB.deleteDatabase(n); q.onsuccess = () => { res.dbs++; ok(); }; q.onerror = q.onblocked = () => ok(); setTimeout(ok, 4000); } catch (e) { ok(); } })));
  return res;
}
(function () { try { if (/[?&]reset3d=(1|prefs)\b/.test(location.search)) { window.__l3Reset = l3ResetCaches(/reset3d=prefs/.test(location.search)).then(r => { try { history.replaceState(null, "", location.href.replace(/([?&])reset3d=(1|prefs)&?/, "$1").replace(/[?&]$/, "")); } catch (e) { /* */ } return r; }); } } catch (e) { /* */ } })();
const L3B_DB = "lagesplan-ifc-cache", L3B_STORE = "models", L3B_KEEP = 6;
function l3bDb() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("ingen IndexedDB"));
    const q = indexedDB.open(L3B_DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(L3B_STORE);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
const l3bPlaceSig = w => { if (!w || !(w.fileId || w.adj)) return ""; const s = JSON.stringify([w.pl || null, w.adj || null]); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "|p" + (h >>> 0).toString(36); };
const l3bCacheKey = w => (w && w.version ? `v3|${projectId}|${w.fileId ? "f:" + w.fileId : w.id}|${w.version}${l3bPlaceSig(w)}|${l3bVoids() ? "u" : "s"}${l3bDetails() ? "d" : ""}${l3bRebar() ? "r" : ""}${l3bEngine() === "lite" ? "L17" : ""}` : null);
async function l3bCacheGet(w) {
  const key = l3bCacheKey(w);
  if (!key) return null;
  try {
    const db = await l3bDb();
    return await new Promise(res => { const q = db.transaction(L3B_STORE).objectStore(L3B_STORE).get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  } catch (e) { return null; }
}
async function l3bCachePut(w, m) {
  const key = l3bCacheKey(w);
  if (!key) return;
  try {
    // Be webbläsaren att inte rensa cachen när disken blir trång (annars kan stora modeller försvinna).
    if (!l3bCachePut.asked && navigator.storage && navigator.storage.persist) { l3bCachePut.asked = true; navigator.storage.persist().catch(() => {}); }
    const db = await l3bDb();
    const rec = { key, name: m.name, O: m.O, tris: m.tris, at: Date.now(), colV: 2,
      chunks: m.meshes.filter(x => !x.userData.bcopy).map(x => ({ pos: x.geometry.getAttribute("position").array, col: x.geometry.getAttribute("color").array, idx: x.userData.l3b.origIdx, nrm: l3bNrm8(x.geometry),
        ranges: x.userData.l3b.ranges.map(r => ({ start: r.start, count: r.count, idxStart: r.idxStart, idxCount: r.idxCount, guid: r.guid, name: r.name, base: r.base, cls: r.cls, lay: r.lay })) })) };
    const st = db.transaction(L3B_STORE, "readwrite").objectStore(L3B_STORE);
    st.put(rec, key);
    // Rensa: behåll de senaste L3B_KEEP.
    const all = await new Promise(res => { const out = []; const c = db.transaction(L3B_STORE).objectStore(L3B_STORE).openCursor(); c.onsuccess = () => { const cur = c.result; if (!cur) return res(out); out.push([cur.key, cur.value.at || 0]); cur.continue(); }; c.onerror = () => res(out); });
    if (all.length > L3B_KEEP) { const del = db.transaction(L3B_STORE, "readwrite").objectStore(L3B_STORE); all.sort((a, b) => b[1] - a[1]).slice(L3B_KEEP).forEach(([k]) => del.delete(k)); }
  } catch (e) { console.warn("Kunde inte spara modellen i cachen", e); }
}
/* Normalerna som Int8 (en fjärdedel av minnet): slipper räkna om dem för miljontals trianglar vid öppning. */
function l3bNrm8(g) {
  const a = g.getAttribute("normal");
  if (!a) return null;
  if (a.array instanceof Int8Array) return a.array;
  const s = a.array, o = new Int8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = Math.round(Math.max(-1, Math.min(1, s[i])) * 127);
  return o;
}
/* Äldre cacheposter har färgerna blandade 45 % mot ljusgrått (före 2026-10-10) – räknas tillbaka till
   modellens egna färger, så att cachen inte behöver läsas om från Trimble Connect. */
const L3B_OLDMIX = [0.875, 0.894, 0.918];
function l3bUnmix(a) { for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, (a[i] - L3B_OLDMIX[i % 3] * 0.45) / 0.55)); return a; }
/* Bitarna byggs i omgångar med andrum emellan (sidan svarar medan en stor modell kommer fram ur cachen). */
async function l3bFromCache(rec) {
  if (rec.colV !== 2) rec.chunks.forEach(c => { l3bUnmix(c.col); c.ranges.forEach(r => { if (r.base) r.base = l3bUnmix(r.base.slice()); }); });
  const byGuid = new Map((items || []).filter(r => r.object_id).map(r => [String(r.object_id), r.id]));
  const out = { meshes: [], ranges: [], tris: rec.tris || 0, O: rec.O, capped: false };
  let t0 = performance.now();
  for (const c of rec.chunks) {
    const ranges = c.ranges.map(r => ({ ...r, itemId: r.guid ? byGuid.get(r.guid) || null : null }));
    const m = l3bMeshFromArrays(c.pos, c.col, c.idx, ranges, out, c.nrm || null); // posten är redan en egen kopia
    out.meshes.push(m); for (const r of ranges) out.ranges.push(r);
    if (performance.now() - t0 > 14) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
  }
  return out;
}

/* Stora modeller (Victor 2026-10-09: 115 MB fryste sidan): läs i en egen tråd (ifc-worker.js) med
   procent, och visa bitarna medan resten läses. Går tråden inte att starta används l3bParse nedan. */
/* Läsaren (Victor 2026-10-11: "Utvärdera ifc-lite som läsare … med web-ifc som reserv"). Mätt på en konstgjord
   103 MB-modell: utan håltagningar lika snabba (ifc-lite 6,0 s, web-ifc 7,0 s), med 6 000 håltagningar är ifc-lite
   3–4 gånger långsammare (den skär exakt). Därför läser web-ifc först (snabbt) och ifc-lite tar sedan de objekt
   som web-ifc hängde sig på eller inte kunde rita. Under Lager → Avancerat kan ifc-lite väljas för hela modellen
   (web-ifc tar då över om ifc-lite inte klarar filen). */
const l3bEngine = () => (typeof l3Prefs === "function" && l3Prefs().ifcEngine === "lite" ? "lite" : "webifc");
async function l3bParseAny(bytes, placement, maxTris, onProgress, onMeshes) {
  { // .ifczip (zip med en IFC-fil) packas upp innan läsning, oavsett varifrån bytes kommer
    const u = bytes instanceof ArrayBuffer ? new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength)) : bytes;
    if (u && u[0] === 0x50 && u[1] === 0x4b && typeof ifcSubsetUnzip === "function") { const raw = await ifcSubsetUnzip(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes); bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); }
  }
  if (typeof Worker === "function" && !window.__l3NoWorker) {
    const keep = bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).slice().buffer; // originalet till ett andra försök
    if (l3bEngine() === "lite") {
      try { const out = await l3bParseWorker(keep, placement, maxTris, onProgress, onMeshes, 1, { engine: "lite" }); out.engine = "ifc-lite"; return out; }
      catch (e) { if (!window.__l3NoFallback) l3Status(`ifc-lite kunde inte läsa modellen (${e.message}) – läser med web-ifc i stället…`, true); else throw e; }
    }
    try { return await l3bRecover(await l3bParseWorker(keep, placement, maxTris, onProgress, onMeshes), keep, placement, maxTris, onMeshes); }
    catch (e) {
      // Flera trådar har var sin kopia av modellen i samma minne: stannade eller kraschade läsningen
      // (Victor 2026-10-10: "sen händer inget mer") läses den om med en tråd, som behöver mindre minne.
      if (e && !e.workerStart && e.parts > 1) {
        l3Status(`${e.message} Läser om med en tråd (mindre minne, tar längre tid)…`, true);
        return await l3bParseWorker(bytes, placement, maxTris, onProgress, onMeshes, 1);
      }
      if (!e || !e.workerStart) throw e;
      console.warn("IFC-tråden kunde inte starta – läser på sidan", e);
    }
  }
  const out = await l3bParse(bytes, placement, maxTris);
  if (onMeshes) onMeshes(out.meshes.slice());
  return out;
}
function l3bMeshFromArrays(pos, col, idx, ranges, out, nrm = null) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3, col instanceof Uint8Array)); // byte (0–255) från tråden, äldre cache: tal 0–1
  g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(idx, 1) : new THREE.BufferAttribute(Uint16Array.from(idx), 1));
  if (nrm && nrm.length === pos.length) g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3, true));
  else g.computeVertexNormals();
  g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.userData.kind = "bldg"; m.userData.surface = true;
  m.userData.l3b = { ranges, model: out, origIdx: g.index.array.slice(), hidden: new Set() };
  if (typeof l3BvhSchedule === "function") setTimeout(() => l3BvhSchedule(m), 0); // när biten ligger i scenen
  return m;
}
/* Antal trådar: stora filer delas på flera (var och en räknar vart N:te objekt), men varje tråd läser hela
   filen och behöver eget minne – därför efter filstorlek, kärnor och minne (Victor 2026-10-09: "nästan instant"). */
function l3bParts(size, voids = l3bVoids()) {
  // Högst 8 GB räknas (nyare Chrome kan rapportera mer, men flikens minne räcker inte till fler trådar).
  const cores = navigator.hardwareConcurrency || 4, memGb = Math.min(8, navigator.deviceMemory || 8);
  if (size < 25e6) return 1;
  // Varje tråd läser hela filen: utan urtag är geometrin lätt och flera trådar lönar sig bara på stora datorer.
  if (!voids && cores < 8) return 1;
  // ~16 × filen per tråd (med detaljer), högst en tredjedel av minnet – alla trådar delar flikens minne.
  const byMem = Math.max(1, Math.floor(memGb * 1e9 / 3 / (size * 16)));
  return Math.max(1, Math.min(3, Math.floor(cores / 2), byMem)); // halva de logiska kärnorna, högst tre
}
/* Urtag (fönster- och dörrhål) är den i särklass dyraste delen – av som standard, kan slås på under Lager. */
const l3bVoids = () => !!(typeof l3Prefs === "function" && l3Prefs().ifcVoids);
// Allt läses in som standard (Victor 2026-10-10: "precis allt"); detaljerna kan stängas av under Lager → Avancerat.
const l3bDetails = () => !(typeof l3Prefs === "function" && l3Prefs().ifcDetails === false);
const l3bRebar = () => !!(typeof l3Prefs === "function" && l3Prefs().ifcRebar);
/* Det web-ifc hängde sig på eller inte kunde rita läses med ifc-lite och läggs till (samma bitar, samma vy). */
async function l3bRecover(out, bytes, placement, maxTris, onMeshes) {
  const ids = [...new Set([...(out.hung || []).map(h => h[3]).filter(Boolean), ...(out.missingIds || [])])];
  if (!ids.length || out.capped || window.__l3NoLite) return out;
  l3StatusLive(`${ids.length.toLocaleString("sv-SE")} objekt som web-ifc inte klarade läses med ifc-lite…`);
  try {
    const add = await l3bParseWorker(bytes, placement, Math.max(1, maxTris - out.tris), null, onMeshes, 1, { engine: "lite", ids });
    const got = new Set(add.ranges.map(r => r.guid).filter(Boolean));
    out.meshes.push(...add.meshes); out.ranges.push(...add.ranges); out.tris += add.tris;
    add.meshes.forEach(m => { m.userData.l3b.model = out; });
    out.recovered = add.ranges.length;
    out.hung = (out.hung || []).filter(h => !got.has(h[2]));
    out.missing = add.missing || {};
    (add.hung || []).forEach(h => { if (!out.hung.some(x => x[2] && x[2] === h[2])) out.hung.push(h); });
  } catch (e) { console.warn("ifc-lite kunde inte läsa de återstående objekten", e); out.recoverError = e.message; }
  return out;
}
/* Vakt (Victor 2026-10-10: "sen händer inget mer" – läsaren kunde hänga sig på ett enstaka objekt, eller
   Chrome stänga tråden vid minnesbrist utan fel). Tråden säger före varje portion om tio objekt var den är;
   hörs inget på STALL ms startas en ny tråd från senaste kontrollpunkt (det som redan är framme ligger kvar)
   och just den portionen hoppas över och redovisas. Innan första portionen (filen öppnas) väntar vakten längre. */
const L3B_STALL_MS = 60000, L3B_OPEN_MS = 300000, L3B_RESTARTS = 8;
function l3bParseWorker(bytes, placement, maxTris, onProgress, onMeshes, partsOverride, opt = {}) {
  return new Promise((resolve, reject) => {
    const buf0 = bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).slice().buffer;
    // Samma versionsstämpel som skripten (tools/stamp.py), så att en ny tråd-fil inte fastnar i webbläsarens cache.
    const ver = ((document.querySelector('script[src*="lagesplan-3dbuild.js"]') || {}).src || "").split("?")[1] || "";
    const lite = opt.engine === "lite";
    const N = lite ? 1 : partsOverride || window.__l3Parts || l3bParts(buf0.byteLength), url = new URL((lite ? "ifc-lite-worker.js" : "ifc-worker.js") + (ver ? "?" + ver : ""), location.href).href;
    const byGuid = new Map((items || []).filter(r => r.object_id).map(r => [String(r.object_id), r.id]));
    const out = { meshes: [], ranges: [], tris: 0, O: [...l3.O], capped: false, parts: N, hung: [] };
    const base = new URL("vendor/web-ifc/", location.href).href, voids = l3bVoids(), details = l3bDetails(), rebar = l3bRebar();
    // En post per del (tråd): var den är (at), senaste kontrollpunkt (ckpt), bitar efter den (pending).
    const W = [];
    let left = N, failed = false, started = false;
    const finish = () => { failed = true; clearInterval(watch); W.forEach(w => w.wk && w.wk.terminate()); };
    const fail = err => {
      if (failed) return; finish();
      out.meshes.forEach(m => { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); });
      reject(err);
    };
    const drop = ms => {
      if (!ms.length) return;
      const set = new Set(ms), rset = new Set();
      ms.forEach(m => { m.userData.l3b.ranges.forEach(r => rset.add(r)); out.tris -= m.geometry.index.count / 3; if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); });
      out.meshes = out.meshes.filter(m => !set.has(m)); out.ranges = out.ranges.filter(r => !rset.has(r));
    };
    const start = (k, startAt, skipIdx) => {
      let wk;
      try { wk = lite ? new Worker(url, { type: "module" }) : new Worker(url); } catch (e) { e.workerStart = !started; e.parts = N; fail(e); return; }
      const w = W[k] = Object.assign(W[k] || { restarts: 0, skips: [], prog: 0, n: 0 }, { wk, at: null, ckpt: startAt, pending: [], heard: Date.now() });
      wk.onmessage = ev => {
        const d = ev.data || {};
        if (failed || W[k] !== w || w.wk !== wk) return;
        started = true; w.heard = Date.now();
        if (d.type === "at") w.at = d.i;
        else if (d.type === "ckpt") { w.ckpt = d.i; w.pending = []; }
        else if (d.type === "skipinfo") { (d.list || []).forEach(x => { if (!out.hung.some(y => y[2] && y[2] === x[2])) out.hung.push(x); }); }
        else if (d.type === "progress") {
          w.prog = d.f; w.n = Math.max(w.n, d.n || 0);
          const f = W.reduce((a, x) => a + (x ? x.prog : 0), 0) / N, n = W.reduce((a, x) => a + (x ? x.n : 0), 0);
          if (onProgress) onProgress(f);
          if (n && typeof l3StatusLive === "function") l3StatusLive(`Läser modellen: ${n.toLocaleString("sv-SE")} objekt (${Math.round(f * 100)} %)${N > 1 ? ` – ${N} trådar` : ""}…`);
        } else if (d.type === "chunk") {
          d.ranges.forEach(r => { r.itemId = r.guid ? byGuid.get(r.guid) || null : null; });
          const m = l3bMeshFromArrays(d.pos, d.col, d.idx, d.ranges, out, d.nrm && d.nrm.length ? d.nrm : null); // normalerna från tråden
          out.meshes.push(m); out.ranges.push(...d.ranges); out.tris += d.idx.length / 3; w.pending.push(m);
          if (onMeshes) onMeshes([m]);
          // Taket gäller alla trådar tillsammans.
          if (out.tris >= maxTris && !failed) { finish(); out.capped = true; resolve(out); }
        } else if (d.type === "done") {
          out.capped = out.capped || !!d.capped; out.skipped = (out.skipped || 0) + (d.skipped || 0); wk.terminate(); w.prog = 1; w.done = true;
          Object.entries(d.missing || {}).forEach(([t, c]) => { out.missing = out.missing || {}; out.missing[t] = (out.missing[t] || 0) + c; });
          out.missingIds = (out.missingIds || []).concat(d.missingIds || []);
          if (--left === 0) { finish(); resolve(out); }
        } else if (d.type === "error") { const err = new Error(d.message); err.parts = N; fail(err); }
      };
      wk.onerror = e => { const err = new Error(e.message || "IFC-tråden avbröts (för lite minne?)"); err.workerStart = !started; err.parts = N; fail(err); };
      const b = buf0.slice(0); // varje tråd sin kopia – originalet finns kvar för en ny tråd
      wk.postMessage({ bytes: b, placement, O: out.O, maxTris: Math.ceil(maxTris), chunkTris: L3B_CHUNK, base, part: k, parts: N, voids, details, rebar, startAt, skipIdx, ids: opt.ids || null }, [b]);
    };
    const watch = setInterval(() => {
      if (failed) return;
      const now = Date.now();
      W.forEach((w, k) => {
        if (!w || w.done) return;
        const lim = w.at === null ? (window.__l3OpenMs || L3B_OPEN_MS) : (window.__l3StallMs || L3B_STALL_MS);
        if (now - w.heard <= lim) return;
        // Hängt: ny tråd från senaste kontrollpunkt; det som kom efter den läses om, portionen där den hängde hoppas över.
        w.wk.terminate();
        if (w.at === null || ++w.restarts > L3B_RESTARTS) { const err = new Error(`Läsningen av modellen stannade${w.at === null ? " när filen öppnades (troligen slut på minne i webbläsaren)" : ""}.`); err.parts = N; fail(err); return; }
        drop(w.pending);
        w.skips.push([w.at, w.at + 10]);
        if (typeof l3StatusLive === "function") l3StatusLive(`Läsaren hängde sig på ett objekt – hoppar över det och fortsätter (${w.restarts} av högst ${L3B_RESTARTS})…`);
        start(k, Math.min(w.ckpt, w.at), w.skips.slice());
      });
    }, 2000);
    for (let k = 0; k < N; k++) start(k, 0, []);
  });
}
/* IFC-bytes -> bitar (Mesh) med färg per objekt. placement = TC:s placering av modellen (mm). */
async function l3bParse(bytes, placement, maxTris) {
  const api = await ifcmLoad();
  const id = api.OpenModel(new Uint8Array(bytes), { COORDINATE_TO_ORIGIN: false, CIRCLE_SEGMENTS: 12 });
  const pl = placement || { position: { x: 0, y: 0, z: 0 }, refDirection: { x: 1, y: 0, z: 0 } };
  const rd = pl.refDirection || { x: 1, y: 0, z: 0 }, rl = Math.hypot(rd.x, rd.y) || 1, cs = rd.x / rl, sn = rd.y / rl;
  const P = pl.position || { x: 0, y: 0, z: 0 }, O = [...l3.O];
  const byGuid = new Map((items || []).filter(r => r.object_id).map(r => [String(r.object_id), r.id]));
  const out = { meshes: [], ranges: [], tris: 0, O, capped: false };
  let cur = null;
  const open = () => { cur = { pos: [], col: [], idx: [], ranges: [] }; };
  const close = () => {
    if (!cur || !cur.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(cur.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cur.col, 3));
    g.setIndex(cur.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(cur.idx, 1) : new THREE.Uint16BufferAttribute(cur.idx, 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.userData.kind = "bldg"; m.userData.surface = true; m.userData.l3b = { ranges: cur.ranges, model: out, origIdx: cur.idx.slice(), hidden: new Set() };
    if (typeof l3BvhSchedule === "function") setTimeout(() => l3BvhSchedule(m), 0);
    out.meshes.push(m); out.ranges.push(...cur.ranges);
    cur = null;
  };
  open();
  try {
    api.StreamAllMeshes(id, mesh => {
      if (out.capped) return;
      let guid = null, name = "";
      try { const line = api.GetLine(id, mesh.expressID); guid = line && line.GlobalId ? line.GlobalId.value : null; name = line && line.Name ? line.Name.value || "" : ""; } catch (e) { /* utan namn */ }
      const start = cur.pos.length / 3;
      let base = null;
      for (let gi = 0; gi < mesh.geometries.size(); gi++) {
        const pg = mesh.geometries.get(gi), geom = api.GetGeometry(id, pg.geometryExpressID);
        const v = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());
        const ix = api.GetIndexArray(geom.GetIndexData(), geom.GetIndexDataSize());
        if (geom.delete) geom.delete();
        if (out.tris + ix.length / 3 > maxTris) { out.capped = true; return; }
        out.tris += ix.length / 3;
        const T = pg.flatTransformation, c = pg.color || { x: 0.8, y: 0.8, z: 0.8 };
        const col = new THREE.Color(c.x, c.y, c.z); // modellens egna färger (som i Trimble Connect)
        if (!base) base = [col.r, col.g, col.b];
        const o = cur.pos.length / 3;
        for (let k = 0; k < v.length; k += 6) {
          const x = v[k], y = v[k + 1], z = v[k + 2];
          const wx = T[0] * x + T[4] * y + T[8] * z + T[12], wy = T[1] * x + T[5] * y + T[9] * z + T[13], wz = T[2] * x + T[6] * y + T[10] * z + T[14];
          const X = wx, Y = -wz, Z = wy; // web-ifc: Y uppåt -> Z uppåt
          cur.pos.push(cs * X - sn * Y + P.x / 1000 - O[0], sn * X + cs * Y + P.y / 1000 - O[1], Z + P.z / 1000 - O[2]);
          cur.col.push(col.r, col.g, col.b);
        }
        for (let k = 0; k < ix.length; k++) cur.idx.push(ix[k] + o);
      }
      const count = cur.pos.length / 3 - start;
      if (count) cur.ranges.push({ start, count, guid, name, itemId: guid ? byGuid.get(guid) || null : null, base: base || [0.85, 0.87, 0.9] });
      if (cur.idx.length / 3 > L3B_CHUNK) { close(); open(); }
    });
  } finally { api.CloseModel(id); }
  close();
  return out;
}
/* Statusfärg för kopplade objekt vid datumet i lägesplanen. */
/* opts.async: färgningen görs bit för bit med andrum emellan och returnerar ett löfte (opts.onProg(0–1), opts.cancelled() avbryter) – för tidsreglaget. */
function l3bRecolor(opts) {
  if (typeof l3lookApplyPending === "function") l3lookApplyPending(); // sparat utseende (färg/opacitet/textur) läggs på nyinlästa modeller
  if (typeof l3actSchedule === "function") l3actSchedule();
  if (!l3 || !l3b.models.length) return;
  const byId = new Map((items || []).map(r => [r.id, r]));
  // Alla rader per objekt: ett objekt kan vara kopplat till flera aktiviteter (t.ex. Excel-planeringens
  // form/armering/gjutning) – färgen räknas då som zonerna i 2D (zonePhase), inte efter en enda rad.
  const group = list => { const g = new Map(); (list || []).forEach(r => { if (!r.object_id) return; const k = String(r.object_id); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }); return g; };
  // Tidplanen från Organizer i TC (lagesplan-3dorgplan.js, Victor 2026-12-21): objekten färgas efter Organizer-gruppernas datum i stället.
  const orgRows = typeof l3opOn === "function" && l3opOn() ? l3opRows() : null;
  const byGuid = group(orgRows || items);
  // Powerproject-lägesplanen: Excel-planeringens kopplade objekt färgas också (Victor 2026-10-12: "Jag ser bara
  // framdriften i 2d på excel-planeringen") – valet under 4D-planering → Övrigt: Powerproject, Excel eller båda
  // (båda: Powerproject först, Excel där objektet bara är kopplat i Excel). Bara läsning, inget blandas i sparat.
  const csrc = orgRows ? "pp" : typeof l3plColorSrc === "function" ? l3plColorSrc() : "pp";
  let xGuid = null;
  if (csrc !== "pp" && typeof l3pl !== "undefined") {
    if (l3pl.xrows) xGuid = group(l3pl.xrows);
    else if (typeof l3plLoadX === "function" && !l3b.xWait) { l3b.xWait = true; l3plLoadX().then(() => { l3b.xWait = false; l3bRecolor(); if (typeof l3Render === "function") l3Render(); }); }
  }
  const at = $("dateInput").value || todayIso();
  if (typeof l3gmBegin === "function") l3gmBegin();
  const doOne = (m, x) => {
    const col = x.geometry.getAttribute("color"); if (!col || !x.userData.l3b) return; // delar utan färg/IFC-uppgifter (t.ex. 2D-lager) har inget att färga
    const d = col.array, u = x.userData.l3b, K = d instanceof Uint8Array ? 255 : 1; // byte eller tal 0–1
    const off = new Set(), gA = new Map();
    u.ranges.forEach((r, ri) => {
      // Slås upp på nytt varje gång: kopplad efter att modellen lästes, eller planeringen har lästs om.
      const pRows = l3b.orig || l3b.tcView ? [] : (r.guid && byGuid.get(r.guid)) || (!orgRows && r.itemId && byId.has(r.itemId) ? [byId.get(r.itemId)] : []); // l3b.orig: Original-läget (Återställ) – ingen koppling till tidplanen
      r.itemId = pRows.length ? pRows[0].id : null;
      const xRows = l3b.orig || l3b.tcView ? [] : (xGuid && r.guid && xGuid.get(r.guid)) || [];
      const rows = csrc === "excel" ? xRows : pRows.length ? pRows : xRows;
      if (rows.length && typeof rowTempOffAt === "function" && rows.every(x => rowTempOffAt(x, at))) off.add(ri); // temporär utanför sin tid: syns inte
      // Ganttens 3D-läge (lagesplan-3dmode.js): Kopplade / Okopplade / Tid – null i läget Alla.
      const gm = typeof l3gmRange === "function" ? l3gmRange(rows, at, { mesh: x, ri }) : null;
      if (gm) { if (gm.off) off.add(ri); else if (gm.alpha != null) gA.set(ri, gm.alpha); }
      { const va = u.vAlpha && u.vAlpha.get(ri); if (va != null && !off.has(ri)) gA.set(ri, va); }   // genomskinlighet från en TC-vy
      const live = rows.filter(x => x.temporary !== true); // temporära: sin riktiga färg (Victor 2026-10-12)
      const c = live.length ? new THREE.Color(phaseColor(live.length > 1 && typeof zonePhase === "function" ? zonePhase(live, at) : l3Phase(live[0]))) : null;
      const cb = typeof l3pColorFor === "function" ? l3pColorFor(m, r, !!(l3b.orig || l3b.tcView)) : null; // Färga efter värde (Egenskaper)
      const tint = (u.vtint && u.vtint.get(ri)) || (u.tint && u.tint.get(ri)); // vyns färger (från en TC-vy) och tillfällig färg (bara sessionen) går före allt
      // Flerfärgade objekt (ett IFC-objekt med flera ytfärger, t.ex. en exporterad mobilkran) behåller sina egna färger – annars blev hela objektet första delens färg (kranen svart).
      // Upptäcks första gången objektet färgas; statusfärg, vald färg och färg efter värde gäller som förut.
      if (r.mc === undefined) { r.mc = false; const s0 = r.start * 3, e0 = (r.start + r.count) * 3; if (e0 <= d.length) { const a0 = d[s0], a1 = d[s0 + 1], a2 = d[s0 + 2]; for (let i = s0 + 3; i < e0; i += 3) if (d[i] !== a0 || d[i + 1] !== a1 || d[i + 2] !== a2) { r.mc = true; r.cols = d.slice(s0, e0); break; } } }
      if (r.mc && r.cols && !tint && !cb && !(gm && gm.rgb) && (!c || (gm && gm.orig))) { d.set(r.cols, r.start * 3); return; }
      const rgb = tint || cb || (gm && gm.rgb) || (gm && gm.orig ? r.base : null) || (c ? [c.r, c.g, c.b] : r.base);
      const c0 = K === 255 ? Math.round(rgb[0] * 255) : rgb[0], c1 = K === 255 ? Math.round(rgb[1] * 255) : rgb[1], c2 = K === 255 ? Math.round(rgb[2] * 255) : rgb[2];
      for (let i = r.start; i < r.start + r.count; i++) { d[i * 3] = c0; d[i * 3 + 1] = c1; d[i * 3 + 2] = c2; }
    });
    col.needsUpdate = true;
    const was = u.tempOff || new Set(), wasA = u.gAlpha || new Map();
    const aSame = gA.size === wasA.size && [...gA].every(([i, v]) => wasA.get(i) === v);
    if (off.size !== was.size || [...off].some(i => !was.has(i)) || !aSame) { u.tempOff = off; u.gAlpha = gA; l3bApplyHidden(x); }
  };
  const finish = () => {
    if (typeof l3gmEnd === "function") l3gmEnd();
    if (typeof l3fsAnimPreview === "function") { try { l3fsAnimPreview(); } catch (e) { console.warn("Animering", e); } } // objektens animering följer datumet även utanför filmen
  };
  const all = []; l3b.models.forEach(m => (m.meshes || []).forEach(x => all.push([m, x])));
  if (!opts || !opts.async) { all.forEach(([m, x]) => doOne(m, x)); finish(); return; }
  return (async () => {
    let t0 = performance.now();
    for (let i = 0; i < all.length; i++) {
      if (opts.cancelled && opts.cancelled()) { finish(); return false; }
      doOne(all[i][0], all[i][1]);
      if (opts.onProg) opts.onProg((i + 1) / all.length);
      if (performance.now() - t0 > 10) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
    }
    finish(); return true;
  })();
}
/* Varför färgas inte allt? Aktiviteter med kopplat objekt (object_id) som inte finns i 3D-vyn – grupperade per område – och möjliga orsaker.
   (Victor 2026-10-19: "jag ser inte sektionsfickornas framdrift i 3D-editorn trots att jag ser den i TC".) */
function l3bCouplingReport() {
  const have = new Set(); let capped = 0, ranges = 0;
  (typeof l3b === "undefined" ? [] : l3b.models).forEach(m => { if (m.capped) capped++; (m.ranges || []).forEach(r => { ranges++; if (r.guid) have.add(String(r.guid)); }); });
  const cand = (items || []).filter(r => r.object_id && !String(r.object_id).startsWith("manual-") && r.start_date);
  const missing = cand.filter(r => !have.has(String(r.object_id))), byArea = new Map();
  missing.forEach(r => { const a = String(r.area || "").trim() || "(utan område)"; byArea.set(a, (byArea.get(a) || 0) + 1); });
  const top = [...byArea.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, n]) => `${a} (${n})`);
  return { coupled: cand.length - missing.length, total: cand.length, missing: missing.length, top, capped, ranges, loaded: l3b.models.length };
}
function l3bCouplingText() {
  const r = l3bCouplingReport();
  if (!r.total || !r.missing) return "";
  return `${r.missing} av ${r.total} kopplade objekt i planeringen finns inte i 3D-vyn (${r.top.join(", ")}). Möjliga orsaker: modellen är inte vald under Lager → Byggnad, objektets typ hoppas över (armering/installationer – Lager → Avancerat), taket för trianglar nåddes${r.capped ? " (det gjorde det)" : ""}, eller objektet har ett annat IFC-id här än i TC`;
}
function l3bCoupledIds() { const s = new Set(); l3b.models.forEach(m => m.visible && (m.ranges || []).forEach(r => { if (r.itemId) s.add(r.itemId); })); return s; }
/* Träff i byggnaden -> objektets uppgifter. */
function l3bHitInfo(h) {
  if (h && h.object && h.object.userData.l3bMain) h = { ...h, object: h.object.userData.l3bMain };
  const u = h.object.userData.l3b;
  if (!u || !h.face) return null;
  const v = h.face.a, R = u.ranges;
  let lo = 0, hi = R.length - 1, r = null;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (R[mid].start <= v) { r = R[mid]; lo = mid + 1; } else hi = mid - 1; }
  if (!r || v >= r.start + r.count) return null;
  const model = l3b.models.find(m => m === u.model);
  return { itemId: r.itemId, name: r.name || "Objekt i modellen", extra: [["Modell", model ? model.name : ""], ["IFC-id", r.guid || ""], ["Koppling", r.itemId ? "✔ kopplad till en aktivitet (färgas efter status)" : "✘ ingen aktivitet har det här IFC-id:t – färgas inte"]] };
}

/* Dölja enskilda objekt i byggnaden: indexlistan byggs om utan objektets trianglar. */
/* Snabb indexlista: objektens trianglar ligger sammanhängande i bitens ursprungliga index, så de synliga objektens delar kopieras som block (typed array .set) i stället för
   att gå igenom alla trianglar en och en. Montageordningen (och andra lägen) som släcker/tonar objekt för varje steg blev annars segare än Trimble Connect. null om ordningen inte stämmer. */
function l3bSlices(mesh) {
  const u = mesh.userData.l3b; if (u.slices !== undefined) return u.slices;
  const src = u.origIdx; if (!src || !src.subarray) return (u.slices = null);
  const arr = []; let sum = 0; u.ranges.forEach((r, ri) => { const [is, ic] = l3bsIdx(mesh, ri); if (ic > 0) { arr.push([ri, is, ic]); sum += ic; } });
  arr.sort((a, b) => a[1] - b[1]); let ok = sum === src.length; for (let k = 1; ok && k < arr.length; k++) if (arr[k][1] < arr[k - 1][1] + arr[k - 1][2]) ok = false;
  return (u.slices = ok ? arr : null);
}
function l3bSliceIdx(mesh, pick) {
  const sl = l3bSlices(mesh); if (!sl) return null; const src = mesh.userData.l3b.origIdx; let n = 0;
  for (const x of sl) if (pick(x[0])) n += x[2];
  const out = mesh.geometry.getAttribute("position").count > 65535 ? new Uint32Array(n) : new Uint16Array(n); let o = 0;
  for (const x of sl) if (pick(x[0])) { out.set(src.subarray(x[1], x[1] + x[2]), o); o += x[2]; }
  return out;
}
function l3bApplyHidden(mesh) {
  const u = mesh.userData.l3b, src = u.origIdx;
  if (typeof l3lodInvalidate === "function") l3lodInvalidate(mesh); // förenklade indexlistor räknas om
  let idx = src;
  // tempOff: temporära utanför sin tid; animOff: filmens animering (lagesplan-3dfilmfx.js) ritar objektet själv; mtHide: släckta i Montageordningen.
  const off = new Set([...(u.tempOff || []), ...(u.animOff || [])]), alpha = new Map([...(u.gAlpha || []), ...(u.alpha || [])]), mt = new Set([...(u.mtHide || []), ...(u.lyHide || []), ...(u.cmpHide || [])]);
  if (u.cmpAlpha) u.cmpAlpha.forEach((a, k) => alpha.set(k, a));
  if (u.hidden.size || off.size || alpha.size || mt.size) {
    const gone = new Set([...u.hidden, ...off, ...alpha.keys(), ...mt]), fast = l3bSliceIdx(mesh, ri => !gone.has(ri));
    if (fast) idx = fast;
    else {
      const hid = new Uint8Array(mesh.geometry.getAttribute("position").count);
      // Genomskinliga (tillfällig opacitet) ritas i en egen bit ovanpå – inte i huvudbiten.
      [...gone].forEach(ri => { const r = u.ranges[ri]; hid.fill(1, r.start, r.start + r.count); });
      idx = [];
      for (let i = 0; i + 2 < src.length; i += 3) if (!hid[src[i]]) idx.push(src[i], src[i + 1], src[i + 2]);
    }
  }
  // Alltid en kopia: det rumsliga indexet (BVH) ordnar om indexlistan, origIdx måste vara orörd.
  mesh.geometry.setIndex(mesh.geometry.getAttribute("position").count > 65535 ? new THREE.Uint32BufferAttribute(idx === src ? src.slice() : idx, 1) : new THREE.Uint16BufferAttribute(idx === src ? src.slice() : idx, 1));
  if (typeof l3BvhSchedule === "function") l3BvhSchedule(mesh);
  l3bApplyAlpha(mesh);
}
/* Tillfällig opacitet (Victor 2026-10-10): de genomskinliga objekten i en bit per opacitet som delar
   huvudbitens hörn och färger (inget extra minne för geometrin), med egen indexlista. */
function l3bApplyAlpha(mesh) {
  const u = mesh.userData.l3b;
  (u.ghosts || []).forEach(g => { mesh.remove(g); g.geometry.attributes = {}; g.geometry.dispose(); g.material.dispose(); }); // de delade hörnen lämnas orörda
  u.ghosts = [];
  const alphaAll = new Map([...(u.gAlpha || []), ...(u.alpha || []), ...(u.cmpAlpha || [])]); // gAlpha: klara objekt i Ganttens Tid-läge
  if (!alphaAll.size) return;
  const src = u.origIdx, n = mesh.geometry.getAttribute("position").count, gone = new Set([...u.hidden, ...(u.tempOff || []), ...(u.animOff || []), ...(u.mtHide || []), ...(u.cmpHide || [])]);
  const byA = new Map();
  alphaAll.forEach((a, ri) => { if (gone.has(ri)) return; if (!byA.has(a)) byA.set(a, []); byA.get(a).push(ri); });
  byA.forEach((ris, a) => {
    const want = new Set(ris); let idx = l3bSliceIdx(mesh, ri => want.has(ri));
    if (!idx) { const on = new Uint8Array(n); ris.forEach(ri => { const r = u.ranges[ri]; on.fill(1, r.start, r.start + r.count); }); idx = []; for (let i = 0; i + 2 < src.length; i += 3) if (on[src[i]]) idx.push(src[i], src[i + 1], src[i + 2]); }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    ["position", "color", "normal", "aTex"].forEach(k => { const at = mesh.geometry.getAttribute(k); if (at) g.setAttribute(k, at); });
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    const gm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide }));
    if (g.getAttribute("aTex") && typeof l3texPatch === "function") l3texPatch(gm.material); // genomskinliga delar behåller texturen
    gm.userData.l3b = u; gm.userData.l3bMain = mesh; gm.userData.surface = true; gm.userData.kind = "bldg"; gm.renderOrder = 3;
    mesh.add(gm); u.ghosts.push(gm);
  });
}
function l3bHideHit(h) {
  if (h && h.object && h.object.userData.l3bMain) h = { ...h, object: h.object.userData.l3bMain };
  const u = h.object.userData.l3b;
  if (!u || !h.face) return;
  const v = h.face.a, ri = u.ranges.findIndex(r => v >= r.start && v < r.start + r.count);
  if (ri < 0) return;
  u.hidden.add(ri); l3bApplyHidden(h.object);
}
function l3bShowAllRanges() { l3b.models.forEach(m => m.meshes.forEach(x => { const u = x.userData.l3b; if (u.hidden.size) { u.hidden.clear(); l3bApplyHidden(x); } })); }
function l3bHiddenCount() { let n = 0; l3b.models.forEach(m => m.meshes.forEach(x => { n += x.userData.l3b.hidden.size; })); return n; }

function l3bMb(b) { const m = b / 1048576; const d = m < 1 ? 2 : m < 10 ? 1 : 0; return m.toLocaleString("sv-SE", { minimumFractionDigits: d, maximumFractionDigits: d }); }
