/* Teklas kopplingar i tidslinjen (Victor 2026-12-09). Tekla-verktyget (NSV Tidplan › ⋯ › 4D-data › Skicka) skriver
   projects/<projekt>/tekla_items.json i plan_items-format (object_id = IFC-GUID, ingen model_id). Med reglaget "Tekla"
   i tidslinjen färgas de objekten också efter datum, med samma statusregler och färger som de egna kopplingarna.
   Bara läsning: raderna blandas aldrig in i items och skrivs aldrig till plan_items.json. Ett objekt som redan är
   kopplat i 4D-planering går före Teklas koppling. Vilken modell ett objekt ligger i tas reda på en gång per
   uppsättning tända modeller: alla objekt i modellerna läses (getObjects) och översätts till IFC-GUID. */
const tkl = { on: false, rows: [], hamtad: 0, karta: null, modNyckel: "", busy: null, info: "" };

function tklPath() { return `projects/${encodeURIComponent(projectId)}/tekla_items.json`; }

function tklSync() {
  const c = document.getElementById("teklaSwitch"), l = document.getElementById("teklaLabel");
  if (c) c.checked = tkl.on;
  if (l) {
    l.classList.toggle("on", tkl.on);
    l.title = "Teklas kopplingar (tekla_items.json från Tekla-verktyget) färgas också av tidslinjen. 4D-planerings egna kopplingar går före." + (tkl.info ? "\n" + tkl.info : "");
  }
}

// Läser filen (högst en gång per minut om inte force)
async function tklLoad(force) {
  if (!projectId || typeof ghReadJSON !== "function" || !settings || !settings.githubToken) return tkl.rows;
  if (!force && tkl.hamtad && Date.now() - tkl.hamtad < 60000) return tkl.rows;
  const rows = await ghReadJSON(settings.githubToken, tklPath(), { fresh: !!force });
  tkl.rows = (Array.isArray(rows) ? rows : []).filter(r => r && typeof r.object_id === "string" && r.object_id.length === 22);
  tkl.hamtad = Date.now();
  return tkl.rows;
}

// IFC-GUID -> modelId för alla tända modeller. Byggs om när uppsättningen tända modeller ändras.
async function tklModelMap() {
  let lista = [];
  try { lista = (await API.viewer.getObjects()) || []; } catch (e) { lista = []; }
  const nyckel = lista.map(m => m.modelId + ":" + ((m.objects || []).length)).sort().join("|");
  if (tkl.karta && nyckel === tkl.modNyckel) return tkl.karta;
  const karta = new Map();
  for (const m of lista) {
    const ids = (m.objects || []).map(o => o.id);
    for (let i = 0; i < ids.length; i += 5000) {
      let ext = [];
      try { ext = (await API.viewer.convertToObjectIds(m.modelId, ids.slice(i, i + 5000))) || []; } catch (e) { ext = []; }
      ext.forEach(x => { if (x && !karta.has(String(x))) karta.set(String(x), m.modelId); });
    }
  }
  tkl.karta = karta; tkl.modNyckel = nyckel;
  return karta;
}

// Teklas rader som item-objekt (fromRow) med model_id ifylld. Objekt som 4D-planering redan har kopplade hoppas över.
async function tklItems() {
  if (!tkl.on) return [];
  if (tkl.busy) return tkl.busy;
  tkl.busy = (async () => {
    const rows = await tklLoad(false);
    if (!rows.length) { tkl.info = "Ingen tekla_items.json i projektet än (skicka från Tekla: ⋯ › 4D-data › Skicka)."; return []; }
    const karta = await tklModelMap();
    const egna = new Set((typeof items !== "undefined" ? items : []).map(it => String(it.objectId)));
    const ut = [];
    let utanModell = 0, egenFore = 0;
    for (const r of rows) {
      if (egna.has(r.object_id)) { egenFore++; continue; }
      const mid = karta.get(r.object_id);
      if (!mid) { utanModell++; continue; }
      ut.push(fromRow({ ...r, model_id: mid }));
    }
    tkl.info = `Tekla: ${ut.length} av ${rows.length} objekt färgas` + (utanModell ? `, ${utanModell} finns inte i de tända modellerna` : "") + (egenFore ? `, ${egenFore} är redan kopplade i 4D-planering` : "") + ".";
    return ut;
  })();
  try { return await tkl.busy; } finally { tkl.busy = null; tklSync(); }
}

async function tklSet(on) {
  tkl.on = !!on;
  try { localStorage.setItem("4dplan-tekla-on", tkl.on ? "1" : "0"); } catch (e) { /* privat läge */ }
  tklSync();
  if (tkl.on) { tkl.hamtad = 0; try { await tklLoad(true); } catch (e) { tkl.info = "Kunde inte läsa tekla_items.json: " + e.message; } }
  else if (tkl.karta && typeof colorResetGroup === "function") {
    // släck Teklas färger: återställ de objekt som bara Tekla färgade
    const egna = new Set((typeof items !== "undefined" ? items : []).map(it => String(it.objectId)));
    const perModell = {};
    for (const r of tkl.rows) { const mid = tkl.karta.get(r.object_id); if (mid && !egna.has(r.object_id)) (perModell[mid] = perModell[mid] || []).push(r.object_id); }
    for (const mid of Object.keys(perModell)) { try { await colorResetGroup(mid, perModell[mid]); } catch (e) { /* modellen släckt */ } }
  }
  if (typeof applyTimelineColors === "function") { try { await applyTimelineColors(); } catch (e) { console.warn("Tekla: färgning", e); } }
  tklSync();
}

function tklInit() {
  try { tkl.on = localStorage.getItem("4dplan-tekla-on") === "1"; } catch (e) { tkl.on = false; }
  const c = document.getElementById("teklaSwitch");
  if (c) c.onchange = () => { tklSet(c.checked).catch(e => console.warn(e)); };
  tklSync();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tklInit); else tklInit();
