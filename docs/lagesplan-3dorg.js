/* 3D-vyn – Organizer-indelningen från Trimble Connect i fliken Grupper (Victor 2026-10-12: "I min 3d-editor vill
   jag ha in indelningen som jag har gjort i organizern i TC, lägg in det på 'Grupper'").

   – Hämtas via 4D-planering (tc-organizer.js) med ↻ i avsnittet; bara läsning, inget i Organizer ändras.
   – Samma träd som i Organizer: varje träd med sina grupper och undergrupper (fäll ut/ihop). En grupp omfattar
     också sina undergruppers objekt.
   – Tryck på en grupp: markera dess objekt i de inlästa modellerna (Skift lägger till). ⋯: Visa bara, Dölj, Zooma,
     Kopiera till en egen grupp (då går den att färga och skriva in som UDA).
   – Senaste hämtningen sparas i webbläsaren, så indelningen finns även utan kontakt med Trimble Connect
     (t.ex. på iPhone/iPad). */

const l3org = { data: null, loading: false, err: "", log: [], shut: new Set(), open: null, loaded: false, ui: { q: "", sort: "org", here: false }, uiInit: false };
/* Sortering och filter i Organizer-listan (sorteringen och "bara med objekt här" kommer ihåg sig; sökordet gör det inte). */
function l3orgUi(patch) {
  Object.assign(l3org.ui, patch); const { sort, here } = l3org.ui; try { l3SetPref("orgUi", { sort, here }); } catch (e) { /* privat läge */ }
  const focus = "q" in patch; l3orgRender();
  if (focus) { const q = document.getElementById("v3OrgQ"); if (q) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) { /* */ } } }
}

/* Egna objekt i Organizer-grupperna (Victor 2026-10-12: "Jag ska kunna sortera in mina grejor i WBS -
   byggindelning mapparna också"). Sparas per projekt i projects/<id>/ifc_orgadds.json som
   { node, tree, name, guids, updated_by, updated_at } – projektgemensamt som de egna grupperna. Organizer i
   Trimble Connect ändras inte; tilläggen visas i samma träd och räknas med när gruppen markeras, släcks m.m. */
const l3oa = { list: [], loaded: false, loading: null };
const l3oaPath = () => `projects/${encodeURIComponent(projectId)}/ifc_orgadds.json`;
function l3oaLoad() {
  if (l3oa.loaded) return Promise.resolve(l3oa.list);
  if (!l3oa.loading) l3oa.loading = ghReadJSON(token, l3oaPath()).then(a => { l3oa.list = Array.isArray(a) ? a : []; }).catch(e => { console.warn("Kunde inte läsa ifc_orgadds.json", e); })
    .then(() => { l3oa.loaded = true; l3oa.loading = null; return l3oa.list; });
  return l3oa.loading;
}
async function l3oaWrite(mut, msg) {
  l3oa.list = mut(l3oa.list.slice());
  l3oaChanged();
  try {
    const next = await ghWriteJSON(token, l3oaPath(), arr => mut(Array.isArray(arr) ? arr : []), msg);
    if (Array.isArray(next)) l3oa.list = next;
    if (typeof l3SaveState === "function") l3SaveState("ok", "Organizer-tilläggen sparade");
  } catch (e) { l3Status("Kunde inte spara: " + e.message, true); }
  l3oaChanged();
}
function l3oaChanged() { if (typeof l3RenderSide === "function") l3RenderSide(); l3orgRender(); }
const l3oaOf = node => (l3oa.list.find(x => x.node === node) || {}).guids || [];
/* Alla Organizer-grupper som platt lista (för Lägg i grupp): [{ id, tree, name, path, depth }]. */
function l3orgFlat() {
  l3orgRestore();
  const out = [];
  if (!l3org.data) return out;
  l3org.data.trees.forEach(t => {
    const walk = (n, depth, path) => { const p = path ? `${path} / ${n.name}` : n.name; out.push({ id: n.id, tree: t, name: n.name, path: p, depth }); n.kids.forEach(k => walk(k, depth + 1, p)); };
    l3orgTree(t).forEach(n => walk(n, 0, ""));
  });
  return out;
}
async function l3oaAddSel(node) {
  const guids = typeof l3gSelGuids === "function" ? l3gSelGuids() : [];
  const f = l3orgFlat().find(x => x.id === node);
  if (!f || !guids.length) return;
  await l3oaLoad();
  const stamp = x => (typeof l3gStamp === "function" ? l3gStamp(x) : x);
  await l3oaWrite(arr => {
    const i = arr.findIndex(x => x.node === node);
    if (i < 0) return [...arr, stamp({ node, tree: f.tree.id, name: f.path, guids })];
    const c = arr.slice(); c[i] = stamp({ ...c[i], name: f.path, guids: [...new Set([...(c[i].guids || []), ...guids])] }); return c;
  }, `3D: ${guids.length} objekt till ${f.path} (Organizer)`);
  l3Status(`${guids.length} objekt lades i ${f.path}.`);
  await l3oaSync(node);
}
/* Skickar tilläggen till Organizer i Trimble Connect (via 4D-planering). Det som har skickats står i a.synced;
   bara det som inte redan är skickat går iväg. Utan kontakt väntar tilläggen och skickas med knappen senare. */
const l3oaPending = a => { const s = new Set(a.synced || []); return (a.guids || []).filter(g => !s.has(g)); };
async function l3oaSync(only) {
  if (l3oa.syncing) return;
  await l3oaLoad();
  const todo = l3oa.list.filter(a => (!only || a.node === only) && l3oaPending(a).length);
  if (!todo.length) return;
  if (!l3org.data || !l3org.data.forest) { l3Status("Tilläggen sparades här. För att skriva dem till Organizer i Trimble Connect: hämta Organizer på nytt med ↻ först.", true); return; }
  if (!l3orgBridge() && !l3tcDirect()) { l3Status("Tilläggen sparades här och skickas till Organizer i Trimble Connect när du loggat in i Trimble Connect (Grupper › Organizer) eller öppnat lägesplanen från 4D-planering (knappen Skicka under Grupper).", true); l3orgRender(); return; }
  l3oa.syncing = true; l3orgRender();
  let sent = 0, err = "";
  for (const a of todo) {
    const add = l3oaPending(a);
    try {
      const r = await l3orgCall("tcOrganizerLinks", { forest: l3org.data.forest, tree: a.tree, node: a.node, add }, 120000);
      if (r && r.failed) { err = `${a.name}: ${r.failed}`; break; }
      sent += add.length;
      await l3oaWrite(arr => arr.map(x => x.node === a.node ? { ...x, synced: [...new Set([...(x.synced || []), ...add])] } : x), `3D: ${add.length} objekt skrivna till Organizer (${a.name})`);
    } catch (e) { err = `${a.name}: ${e.message}`; break; }
  }
  l3oa.syncing = false; l3orgRender();
  if (err) l3Status(`Kunde inte skriva till Organizer i Trimble Connect – ${err}. Tilläggen finns kvar här och kan skickas igen.`, true);
  else if (sent) l3Status(`${sent} objekt skrivna till Organizer i Trimble Connect.`);
}
async function l3oaRemoveSel(node) {
  const rm = new Set(typeof l3gSelGuids === "function" ? l3gSelGuids() : []), a = l3oa.list.find(x => x.node === node);
  if (!a || !rm.size) return;
  // Redan skrivna till Organizer: tas bort där också (bara just de länkarna).
  const inTc = (a.synced || []).filter(g => rm.has(g));
  if (inTc.length) {
    if (!l3org.data || !l3org.data.forest || (!l3orgBridge() && !l3tcDirect())) { l3Status("De markerade finns redan i Organizer i Trimble Connect – logga in i Trimble Connect under Grupper › Organizer (eller öppna lägesplanen från 4D-planering) för att ta bort dem där.", true); return; }
    const r = await l3orgCall("tcOrganizerLinks", { forest: l3org.data.forest, tree: a.tree, node, remove: inTc }, 120000).catch(e => ({ failed: e.message }));
    if (r && r.failed) { l3Status(`Kunde inte ta bort ur Organizer i Trimble Connect: ${r.failed}`, true); return; }
  }
  await l3oaWrite(arr => arr.map(x => x.node === node ? (typeof l3gStamp === "function" ? l3gStamp({ ...x, guids: (x.guids || []).filter(v => !rm.has(v)) }) : x) : x).map(x => x.node === node ? { ...x, synced: (x.synced || []).filter(v => !rm.has(v)) } : x).filter(x => (x.guids || []).length), `3D: objekt ur ${a.name} (Organizer)`);
  l3Status(`De markerade togs ur ${a.name}${inTc.length ? " – även i Organizer i Trimble Connect" : ""}. (Det som låg i gruppen i Organizer från början ändras inte härifrån.)`);
}
const l3orgKey = () => `lagesplan-org-${projectId}`;

/* ---- Direkt mot Trimble Connect (Victor 2026-12-21: "lägga till så att [man] loggar in i 3d-editorns organizer
   funktion också") ----
   Förut gick Organizer bara via 4D-planering i Trimble Connect (bryggan). Nu går det också att logga in med Trimble ID
   direkt i 3D-vyn (tc-login.js, samma inloggning som NSV Grafik) och välja Trimble Connect-projektet – då hämtas och
   skrivs Organizer härifrån. Bryggan används fortfarande när den finns; misslyckas den och man är inloggad provas
   den direkta vägen. Valt Trimble Connect-projekt sparas per lägesplan (projekt-id). */
const l3orgBridge = () => typeof bridgeOk === "function" && bridgeOk();
const l3tcProjKey = () => `lagesplan-tcproj-${projectId}`;
function l3tcProj() {
  try { const p = JSON.parse(localStorage.getItem(l3tcProjKey()) || "null"); if (p && p.id) return p; } catch (e) { /* */ }
  try { const id = localStorage.getItem("grafik.tc.pid"); if (id) return { id, name: "", location: localStorage.getItem("grafik.tc.loc") || "europe" }; } catch (e) { /* */ }
  return null;
}
function l3tcProjSet(p) { try { if (p) localStorage.setItem(l3tcProjKey(), JSON.stringify({ id: p.id, name: p.name || "", location: p.location || "", forestId: p.forestId || null })); else localStorage.removeItem(l3tcProjKey()); } catch (e) { /* */ } }
const l3tcDirect = () => typeof tclLoggedIn === "function" && tclLoggedIn() && !!l3tcProj();
async function l3tcDirectCall(type, extra) {
  const p = l3tcProj(); if (!p) throw new Error("Välj Trimble Connect-projektet först.");
  const tok = await tclAccess();
  if (type === "tcOrganizer") return tcOrganizerFetch(tok, p, null);
  if (type === "tcOrganizerLinks") return tcOrganizerLinks(tok, p, extra);
  throw new Error("Okänt anrop " + type);
}
/* Bryggan (4D-planering i TC) eller direkt med egen inloggning. Svarar som askOpener: { failed, log } vid fel. */
async function l3orgCall(type, extra = {}, ms = 120000) {
  if (l3orgBridge()) {
    let r;
    try { r = await askOpener(type, extra, ms); } catch (e) { r = { failed: e.message }; }
    if (!(r && r.failed) || !l3tcDirect()) return r;
    console.warn("Organizer via 4D-planering misslyckades – provar direkt:", r.failed);
  }
  try { return await l3tcDirectCall(type, extra); }
  catch (e) { return { failed: e.message, log: e.log || [] }; }
}
/* Inloggningsraden (Grupper › Organizer och 4D-planering › Tidplan). */
const l3tc = { busy: false, err: "" };
function l3tcLoginHtml() {
  const esc = escHtml, inl = typeof tclLoggedIn === "function" && tclLoggedIn(), p = l3tcProj();
  const plist = (typeof tcl !== "undefined" && tcl.projects) || [];
  if (inl && !plist.length && !l3tc.busy && !l3tc.err && !l3tc.tried) { l3tc.tried = true; l3tcLoadProjects(); }
  const via = l3orgBridge() ? `<div class="v3-pal-hint">Kopplad via 4D-planering i Trimble Connect${inl ? " (används först; din inloggning tar över om den inte svarar)" : ""}.</div>` : "";
  const sel = inl ? `<label class="v3-pl-crow" title="Trimble Connect-projektet vars Organizer används"><span>Projekt</span><select id="v3TcProj">${plist.length ? `${p ? "" : `<option value="">– välj projekt –</option>`}${plist.map(x => `<option value="${esc(x.id)}" ${p && p.id === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}` : `<option value="${esc(p ? p.id : "")}">${l3tc.busy ? "Hämtar projekten…" : esc(p ? p.name || p.id : "– inga projekt –")}</option>`}</select></label>` : "";
  return `<div class="v3-tc-login">${via}<div class="v3-pl-crow"><span>${inl ? "✓ Inloggad i TC" : "Trimble Connect"}</span><button type="button" id="v3TcLogin" ${l3tc.busy ? "disabled" : ""} title="${inl ? "Logga ut från Trimble ID här (gäller också NSV Grafik i den här webbläsaren)" : "Logga in med Trimble ID – samma inloggning som i SketchUp, Tekla och NSV Grafik"}">${l3tc.busy ? '<span class="pm-spin"></span>' : inl ? "Logga ut" : "Logga in"}</button></div>${sel}${l3tc.err ? `<div class="v3-pal-hint bad">${esc(l3tc.err)}</div>` : ""}</div>`;
}
async function l3tcLoadProjects() {
  l3tc.busy = true; l3tc.err = ""; l3tcRerender();
  try {
    const ps = await tclProjects();
    const cur = l3tcProj(), hit = cur && ps.find(x => x.id === cur.id);
    if (hit) l3tcProjSet(hit); // namn och region från listan
    else if (!cur) { const nsv = ps.find(x => /NSV/i.test(x.name)); if (nsv) { l3tcProjSet(nsv); l3tcProjChanged(); } }
    if (!ps.length) l3tc.err = "Hittade inga projekt i Trimble Connect för inloggningen.";
  } catch (e) { l3tc.err = e.message; }
  l3tc.busy = false; l3tcRerender();
  if (!l3tc.err && l3tcProj() && typeof l3bAfterTcLogin === "function") l3bAfterTcLogin().catch(e => console.warn(e));   // modellerna i Lager som saknades
}
/* Nytt projekt: mapparna i Lager läses om från det. */
function l3tcProjChanged() {
  if (typeof l3lay !== "undefined" && l3lay) { l3lay.root = null; l3lay.folders && l3lay.folders.clear(); l3lay.open && l3lay.open.clear(); l3lay.err = ""; l3lay.rootTried = false; }
  if (typeof tcd !== "undefined") tcd.baseFor = "";
}
function l3tcRerender() { l3orgRender(); if (typeof l3plRenderTab === "function") l3plRenderTab(); if (typeof l3LayersRender === "function") l3LayersRender(); }
function l3tcBind(host) {
  const lb = host.querySelector("#v3TcLogin");
  if (lb) lb.onclick = async () => {
    if (tclLoggedIn()) { tclLogout(); l3tc.err = ""; l3tc.tried = false; l3tcProjChanged(); l3tcRerender(); return; }
    l3tc.busy = true; l3tc.err = ""; l3tcRerender();
    try { await tclLogin(); l3Status("Inloggad i Trimble Connect."); l3tc.busy = false; await l3tcLoadProjects(); if (l3tcProj()) l3orgFetch(); }
    catch (e) { l3tc.busy = false; l3tc.err = e.message; l3tcRerender(); }
  };
  const ps = host.querySelector("#v3TcProj");
  if (ps) ps.onchange = () => { const p = (tcl.projects || []).find(x => x.id === ps.value); if (!p) return; l3tcProjSet(p); l3tcProjChanged(); l3Status(`Trimble Connect-projekt: ${p.name}. Hämtar Organizer…`); l3orgFetch(); if (typeof l3bAfterTcLogin === "function") l3bAfterTcLogin().catch(e => console.warn(e)); };
}

/* Organizer som JSON-fil (Victor 2026-11-23: "Går det att importera uppdelning jag har gjort i organizer … in i
   SketchUp"). Samma form som tcOrganizerFetch ger: { forest, trees: [{ id, name, groups: [{ id, name, parentId,
   guids }] }], at } – läses av NSV Koppling i SketchUp (Organizer-grupper). Bara läsning, inget skickas. */
function l3orgDownload() {
  const d = l3org.data;
  if (!d || !Array.isArray(d.trees) || !d.trees.length) { l3Status("Hämta Organizer med ↻ först.", true); return; }
  const out = { projectId, forest: d.forest || null, at: d.at || new Date().toISOString(), trees: d.trees };
  const blob = new Blob([JSON.stringify(out)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Organizer_${String(projectId).replace(/[^\w-]+/g, "_")}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  const n = d.trees.reduce((s, t) => s + (t.groups || []).length, 0);
  l3Status(`Organizer sparad som JSON (${d.trees.length} träd, ${n} grupper).`);
}

function l3orgRestore() {
  if (l3org.loaded) return;
  l3org.loaded = true;
  try { const d = JSON.parse(localStorage.getItem(l3orgKey()) || "null"); if (d && Array.isArray(d.trees)) l3org.data = d; } catch (e) { /* ingen sparad */ }
}
async function l3orgFetch() {
  if (l3org.loading) return;
  if (!l3orgBridge() && !l3tcDirect()) { l3org.err = "Logga in i Trimble Connect och välj projektet för att hämta Organizer (eller öppna 3D-vyn med 🗺️ från 4D-planering i Trimble Connect). Senast hämtade indelning visas här ändå."; l3orgRender(); return; }
  l3org.loading = true; l3org.err = ""; l3org.log = []; l3orgRender();
  try {
    const r = await l3orgCall("tcOrganizer", {}, 180000);
    if (!r || r.failed) { l3org.err = (r && r.failed) || "Inget svar från Organizer."; l3org.log = (r && r.log) || []; }
    else {
      l3org.data = { forest: r.forest || null, trees: r.trees || [], at: r.at || new Date().toISOString() }; l3org.log = r.log || [];
      try { localStorage.setItem(l3orgKey(), JSON.stringify(l3org.data)); } catch (e) { /* för stor för webbläsarens minne – visas ändå nu */ }
      // Sparas också i projektets data (projects/<id>/tc_organizer.json) så att SketchUp-verktyget (NSV Koppling)
      // kan få den senaste indelningen utan nedladdning (Victor 2026-11-23). Misslyckas det visas den ändå här.
      if (typeof ghWriteJSON === "function" && typeof token !== "undefined" && token) {
        const snap = { projectId, ...l3org.data };
        ghWriteJSON(token, `projects/${encodeURIComponent(projectId)}/tc_organizer.json`, () => [snap], "3D: Organizer-indelningen hämtad från TC")
          .catch(e => console.warn("Kunde inte spara Organizer i projektets data", e));
      }
      const n = l3org.data.trees.reduce((s, t) => s + t.groups.length, 0);
      l3Status(`Organizer: ${l3org.data.trees.length} ${l3org.data.trees.length === 1 ? "träd" : "träd"} med ${n} grupper hämtade från Trimble Connect.`);
    }
  } catch (e) { l3org.err = e.message; }
  l3org.loading = false;
  l3orgRender();
  if (typeof l3opChanged === "function") l3opChanged(); // tidplanen från Organizer (4D) följer med
}

/* Organizer skickar namnen URL-kodade ("742%20-%20Bj%C3%A4lklag", Victor 2026-10-12: "Det blev lite tokigt med
   vissa tecken och bokstäver") – avkodas per nivå (ett kodat "/" i ett namn delar då inte upp det). */
function l3orgDec(s) {
  s = String(s == null ? "" : s);
  if (!/%[0-9A-Fa-f]{2}/.test(s)) return s;
  try { return decodeURIComponent(s); } catch (e) { return s.replace(/%20/g, " "); }
}
/* Trädet: noder med parentId, annars namnet som sökväg ("Etapp 1/Fundament"). */
function l3orgTree(t) {
  const byId = new Map(), roots = [];
  const mk = (id, name, own) => ({ id, name: l3orgDec(name), own: own || [], kids: [] });
  const usePid = t.groups.some(g => g.parentId);
  if (usePid) {
    t.groups.forEach(g => byId.set(g.id, mk(g.id, g.name.split("/").pop() || g.name, g.guids)));
    t.groups.forEach(g => { const n = byId.get(g.id), p = g.parentId && byId.get(g.parentId); (p ? p.kids : roots).push(n); });
  } else {
    const byPath = new Map();
    const at = path => {
      if (byPath.has(path)) return byPath.get(path);
      const parts = path.split("/"), name = parts.pop(), n = mk(`${t.id}:${path}`, name);
      byPath.set(path, n);
      (parts.length ? at(parts.join("/")).kids : roots).push(n);
      return n;
    };
    t.groups.forEach(g => { const path = String(g.name || "").split("/").map(s => s.trim()).filter(Boolean).join("/") || g.id; const n = at(path); n.id = g.id; n.own = n.own.concat(g.guids || []); });
  }
  // Egna tillägg (l3oa) räknas in i sina grupper.
  const addTo = n => { const a = l3oaOf(n.id); if (a.length) { n.added = a; n.own = n.own.concat(a); } n.kids.forEach(addTo); };
  roots.forEach(addTo);
  const sortRec = list => { list.sort((a, b) => a.name.localeCompare(b.name, "sv", { numeric: true })); list.forEach(n => sortRec(n.kids)); };
  sortRec(roots);
  return roots;
}
const l3orgAll = n => { const s = new Set(n.own); n.kids.forEach(k => l3orgAll(k).forEach(g => s.add(g))); return s; };
function l3orgFind(id) {
  if (!l3org.data) return null;
  for (const t of l3org.data.trees) { const st = [...l3orgTree(t)]; while (st.length) { const n = st.pop(); if (n.id === id) return n; st.push(...n.kids); } }
  return null;
}
function l3orgEnts(guids) {
  const ents = [];
  l3b.models.forEach(m => { const map = l3pEnts(m); guids.forEach(x => (map.get(x) || []).forEach(e => ents.push(e))); });
  return ents;
}
function l3orgSelect(id, additive) {
  const n = l3orgFind(id); if (!n) return;
  const g = l3orgAll(n), ents = l3orgEnts(g);
  l3bsSet(additive ? [...l3bs.sel.map(e => ({ mesh: e.mesh, ri: e.ri })), ...ents] : ents);
  l3Status(!g.size ? `${n.name}: gruppen har inga objekt (eller så kunde länkarna inte tolkas).` : ents.length >= g.size ? `${n.name}: ${ents.length} objekt markerade.` : `${n.name}: ${ents.length} av ${g.size} objekt markerade (resten finns i modeller som inte är inlästa).`);
}
function l3orgHide(id) {
  const n = l3orgFind(id); if (!n) return;
  l3VisRecord(`dölj ${n.name}`, () => {
    const meshes = new Set();
    l3orgEnts(l3orgAll(n)).forEach(e => { e.mesh.userData.l3b.hidden.add(e.ri); meshes.add(e.mesh); });
    meshes.forEach(m => l3bApplyHidden(m));
    l3bsSet(l3bs.sel.filter(e => !e.mesh.userData.l3b.hidden.has(e.ri)).map(e => ({ mesh: e.mesh, ri: e.ri })));
    l3UpdateHidden();
  });
  l3Status(`${n.name} är dold – Ctrl+Z eller Visa alla (U) visar den igen.`);
}
/* Kopiera till en egen 4D-grupp (färg, UDA-export, mappar). */
async function l3orgCopy(id) {
  const n = l3orgFind(id); if (!n) return;
  const guids = [...l3orgAll(n)];
  if (!guids.length) { l3Status(`${n.name} har inga objekt att kopiera.`, true); return; }
  await l3gLoad();
  const g = { id: ghNewId(), name: n.name, color: L3G_COLORS[l3g.list.length % L3G_COLORS.length], guids, from: "organizer" };
  await l3gWrite(arr => [...arr, typeof l3gStamp === "function" ? l3gStamp(g) : g], `3D: grupp ${n.name} från Organizer`);
  l3Status(`${n.name} kopierad till en egen grupp (${guids.length} objekt) – den går att färga och skriva in som UDA.`);
}

/* ---- I fliken Grupper -------------------------------------------------------------------------------- */
function l3orgHtml() {
  l3orgRestore();
  if (!l3oa.loaded) l3oaLoad().then(() => { if (l3oa.list.length) l3orgRender(); });
  const esc = escHtml, I = L3_ICO, d = l3org.data;
  // Antal i scenen och om alla deras objekt är dolda (ögat).
  const here = guids => { let k = 0, hid = true; l3b.models.forEach(m => { const map = l3pEnts(m); guids.forEach(x => { const es = map.get(x); if (es) { k++; if (hid && !es.every(e => e.mesh.userData.l3b.hidden.has(e.ri))) hid = false; } }); }); return [k, k > 0 && hid]; };
  /* Filter och sortering (Victor 2026-11-18: "sortera på A–Ö, filtrering mm"): sökord (en grupp som matchar visar alla sina undergrupper), bara grupper med objekt i de inlästa modellerna, och ordning. */
  if (!l3org.uiInit) { l3org.uiInit = true; try { Object.assign(l3org.ui, l3Prefs().orgUi || {}); } catch (e) { /* */ } }
  const U = l3org.ui, qn = String(U.q || "").trim().toLowerCase(), memo = new Map(), hereOf = n => { let r = memo.get(n.id); if (!r) { r = here(l3orgAll(n)); memo.set(n.id, r); } return r; };
  const nmOf = n => String(n.name || "").toLowerCase();
  const cmp = { az: (a, b) => String(a.name).localeCompare(String(b.name), "sv", { numeric: true }), za: (a, b) => String(b.name).localeCompare(String(a.name), "sv", { numeric: true }), big: (a, b) => l3orgAll(b).size - l3orgAll(a).size, here: (a, b) => hereOf(b)[0] - hereOf(a)[0] }[U.sort];
  const keep = (n, allv) => (allv || !qn || nmOf(n).includes(qn) || n.kids.some(k => keep(k, false))) && (!U.here || hereOf(n)[0] > 0 || n.kids.some(k => keep(k, allv)));
  const visKids = (list, allv) => { const out = list.filter(n => keep(n, allv)); return cmp ? out.slice().sort(cmp) : out; };
  const rowOf = (n, depth, allv) => {
    const all = l3orgAll(n), [hk, hid] = here(all), allKids = allv || (!!qn && nmOf(n).includes(qn)), kids = visKids(n.kids, allKids), shut = !l3org.shut.has("o:" + n.id) && kids.length && !qn ? true : false, open = l3org.open === n.id;   // med sökord fälls träffarnas föräldrar ut
    const fold = kids.length ?`<button type="button" class="v3-org-f" data-orgfold="${esc(n.id)}" aria-expanded="${!shut}"><i>›</i></button>` : `<span class="v3-org-f"></span>`;
    return `<div class="v3-gr v3-org ${open ? "open" : ""}" style="margin-left:${depth * 12}px"><div class="v3-gr-h">${fold}
        <button type="button" class="v3-gr-n" data-orgsel="${esc(n.id)}" title="Markera gruppens objekt (Skift lägger till)">${esc(n.name)}</button>
        ${n.added ? (() => { const a = l3oa.list.find(x => x.node === n.id), p = a ? l3oaPending(a).length : 0; return `<span class="v3-gr-mine ${p ? "pend" : ""}" title="${n.added.length} objekt som du har lagt i gruppen här${p ? ` – ${p} väntar på att skrivas till Organizer i Trimble Connect` : " – skrivna till Organizer i Trimble Connect"}">+${n.added.length}${p ? " ⏳" : " ✓"}</span>`; })() : ""}
        <em title="${hk} av ${all.size} finns i de inlästa modellerna">${!all.size ? "0" : hk === all.size ? all.size : `${hk}/${all.size}`}</em>
        ${(() => { const k = typeof l3gSelGuids === "function" ? l3gSelGuids().length : 0; return k ? `<button type="button" class="v3-ic v3-gr-add" data-orgadd="${esc(n.id)}" title="Lägg de ${k} markerade objekten i gruppen – skrivs till Organizer i Trimble Connect">＋</button>` : ""; })()}
        <button type="button" class="v3-ic v3-gr-iso" data-orgiso="${esc(n.id)}" ${hk ? "" : "disabled"} title="${hk ? "Visa bara gruppen (tryck igen för att ångra)" : "Inga objekt i de inlästa modellerna"}">${I.isolate}</button>
        <button type="button" class="v3-ic v3-gr-eye ${hid ? "off" : ""}" data-orgeye="${esc(n.id)}" ${hk ? "" : "disabled"} title="${!hk ? "Inga objekt i de inlästa modellerna" : hid ? "Tänd gruppen" : "Släck gruppen"}">${hid ? I.eyeOff : I.eye}</button>
        <button type="button" class="v3-ic" data-orgmore="${esc(n.id)}" title="Fler val" aria-expanded="${open}">⋯</button></div>
        ${open ? `<div class="v3-gr-acts"><button type="button" data-orgiso="${esc(n.id)}">${I.isolate} Visa bara</button><button type="button" data-orghide="${esc(n.id)}">${I.eyeOff} Dölj</button><button type="button" data-orgzoom="${esc(n.id)}">${I.focus} Zooma</button><button type="button" data-orgcopy="${esc(n.id)}" title="Som egen grupp: kan färgas och skrivas in som UDA i IFC">＋ Kopiera till egen grupp</button>${(() => { const sel = typeof l3gSelGuids === "function" ? l3gSelGuids() : [], ad = l3oa.list.find(x => x.node === n.id), mine = ad ? sel.filter(g => (ad.guids || []).includes(g)).length : 0; return `<button type="button" data-orgadd="${esc(n.id)}" ${sel.length ? "" : "disabled"} title="Lägg de markerade i gruppen – skrivs till Organizer i Trimble Connect">＋ Lägg de markerade här${sel.length ? ` (${sel.length})` : ""}</button><button type="button" data-orgout="${esc(n.id)}" ${mine ? "" : "disabled"} title="Ta de markerade ur det du lagt i gruppen härifrån">－ Ta ur${mine ? ` (${mine})` : ""}</button>`; })()}</div>` : ""}
      </div>` + (shut ? "" : kids.map(k => rowOf(k, depth + 1, allKids)).join(""));
  };
  let body = "";
  /* Huvudmapparna (träden) sorteras och filtreras också: A–Ö/Ö–A på namnet, flest grupper/objekt, sökord (en mapp som matchar visar alla sina grupper, annars bara de som matchar) och "bara med objekt här" döljer tomma mappar. */
  const treeName = t => String(l3orgDec(t.name) || ""), treeMatch = t => !!qn && treeName(t).toLowerCase().includes(qn);
  const treeList = d && d.trees.length ? d.trees.map(t => ({ t, roots: visKids(l3orgTree(t), treeMatch(t)) })).filter(x => (!qn && !U.here) || x.roots.length) : [];
  if (U.sort === "az") treeList.sort((a, b) => treeName(a.t).localeCompare(treeName(b.t), "sv", { numeric: true }));
  else if (U.sort === "za") treeList.sort((a, b) => treeName(b.t).localeCompare(treeName(a.t), "sv", { numeric: true }));
  else if (U.sort === "big") treeList.sort((a, b) => b.t.groups.length - a.t.groups.length);
  else if (U.sort === "here") treeList.sort((a, b) => b.roots.reduce((s, n) => s + hereOf(n)[0], 0) - a.roots.reduce((s, n) => s + hereOf(n)[0], 0));
  if (d && d.trees.length && !treeList.length) body = `<div class="v3-pal-hint">Inga grupper matchar filtret.</div>`;
  else if (d && d.trees.length) body = treeList.map(({ t, roots }) => {
    const k = "t:" + t.id, shut = l3org.shut.has(k) && !qn;
    return `<div class="v3-gf ${shut ? "shut" : ""}"><button type="button" class="v3-gf-t" data-orgtree="${esc(t.id)}" aria-expanded="${!shut}"><i>›</i><b>${esc(l3orgDec(t.name))}</b><em>${t.groups.length} grupper</em></button></div>${shut ? "" : `<div class="v3-gf-b">${roots.map(n => rowOf(n, 0, false)).join("") || `<div class="v3-pal-hint">${qn || U.here ? "Inga grupper matchar filtret." : "Inga grupper i trädet."}</div>`}</div>`}`;
  }).join("");
  else if (d) body = `<div class="v3-pal-hint">Organizer har inga träd i det här projektet.</div>`;
  else if (!l3org.loading && !l3org.err) body = `<div class="v3-pal-hint">${l3orgBridge() || l3tcDirect() ? "Tryck ↻ för att hämta indelningen du gjort i Organizer i Trimble Connect." : "Logga in i Trimble Connect och välj projektet – sedan hämtas indelningen du gjort i Organizer."}</div>`;
  const err = l3org.err ? `<div class="v3-pal-hint bad">${esc(l3org.err)}</div>${l3org.log.length ? `<details class="v3-org-log"><summary>Vad som provades</summary><ul>${l3org.log.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}` : "";
  const pend = l3oa.list.reduce((k, a) => k + l3oaPending(a).length, 0);
  const sync = pend ? `<div class="v3-org-sync"><span>${pend} tillagda objekt väntar på att skrivas till Organizer i Trimble Connect.</span><button type="button" id="v3OrgSync" ${l3oa.syncing ? "disabled" : ""}>${l3oa.syncing ? '<span class="pm-spin"></span> Skickar…' : "Skicka"}</button></div>` : "";
  const warn = !l3org.err && l3org.log.some(x => /kunde inte tolkas/.test(x)) ? `<details class="v3-org-log"><summary>Alla länkar kunde inte kopplas till objekt</summary><ul>${l3org.log.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : "";
  return `<section class="v3-org-sec"><div class="v3-org-h"><b>Organizer i Trimble Connect</b>${d ? `<em title="Senast hämtad">${esc(String(d.at || "").slice(0, 16).replace("T", " "))}</em>` : ""}<button type="button" class="v3-ic" id="v3OrgGet" title="Hämta Organizer från Trimble Connect">${l3org.loading ? '<span class="pm-spin"></span>' : "↻"}</button>${d && d.trees.length ? `<button type="button" class="v3-ic" id="v3OrgDl" title="Spara indelningen som JSON (för SketchUp – NSV Koppling › Organizer-grupper)">⬇</button>` : ""}</div>${l3tcLoginHtml()}${err}${sync}${warn}${d && d.trees.length ? `<div class="v3-org-tools"><input type="search" id="v3OrgQ" placeholder="Filtrera grupper…" value="${esc(U.q || "")}" aria-label="Filtrera Organizer-grupper"><select id="v3OrgSort" aria-label="Sortera grupperna" title="Ordning på grupperna"><option value="org"${U.sort === "org" ? " selected" : ""}>Som i Organizer</option><option value="az"${U.sort === "az" ? " selected" : ""}>A–Ö</option><option value="za"${U.sort === "za" ? " selected" : ""}>Ö–A</option><option value="big"${U.sort === "big" ? " selected" : ""}>Flest objekt</option><option value="here"${U.sort === "here" ? " selected" : ""}>Flest i modellen</option></select><label class="v3-org-chk" title="Visa bara grupper som har objekt i de inlästa modellerna"><input type="checkbox" id="v3OrgHere"${U.here ? " checked" : ""}> Bara med objekt här</label>${qn || U.here || U.sort !== "org" ? `<button type="button" class="v3-ic" id="v3OrgRst" title="Ta bort filter och sortering">↺</button>` : ""}</div>` : ""}${body}</section>`;
}
function l3orgBind(host) {
  l3tcBind(host);
  const gb = host.querySelector("#v3OrgGet"); if (gb) gb.onclick = () => l3orgFetch();
  const db = host.querySelector("#v3OrgDl"); if (db) db.onclick = () => l3orgDownload();
  const sb = host.querySelector("#v3OrgSync"); if (sb) sb.onclick = () => l3oaSync();
  const oq = host.querySelector("#v3OrgQ"); if (oq) { let tm = 0; oq.oninput = () => { clearTimeout(tm); tm = setTimeout(() => l3orgUi({ q: oq.value }), 220); }; oq.onkeydown = e => e.stopPropagation(); }
  const os = host.querySelector("#v3OrgSort"); if (os) os.onchange = () => l3orgUi({ sort: os.value });
  const oh = host.querySelector("#v3OrgHere"); if (oh) oh.onchange = () => l3orgUi({ here: oh.checked });
  const orst = host.querySelector("#v3OrgRst"); if (orst) orst.onclick = () => l3orgUi({ q: "", sort: "org", here: false });
  host.querySelectorAll("[data-orgtree]").forEach(b => { b.onclick = () => { const k = "t:" + b.dataset.orgtree; l3org.shut.has(k) ? l3org.shut.delete(k) : l3org.shut.add(k); l3orgRender(); }; });
  host.querySelectorAll("[data-orgfold]").forEach(b => { b.onclick = () => { const k = "o:" + b.dataset.orgfold; l3org.shut.has(k) ? l3org.shut.delete(k) : l3org.shut.add(k); l3orgRender(); }; });
  host.querySelectorAll("[data-orgsel]").forEach(b => { b.onclick = e => l3orgSelect(b.dataset.orgsel, e.shiftKey || e.ctrlKey || e.metaKey); });
  host.querySelectorAll("[data-orgmore]").forEach(b => { b.onclick = () => { l3org.open = l3org.open === b.dataset.orgmore ? null : b.dataset.orgmore; l3orgRender(); }; });
  host.querySelectorAll("[data-orgiso]").forEach(b => { b.onclick = () => {   // snabbknappen: Visa bara – tryck igen på samma grupp ångrar, en annan grupp byter
    const id = b.dataset.orgiso, was = typeof l3IsoPrev !== "undefined" && l3IsoPrev;
    if (was && typeof l3IsoBack === "function") { l3IsoBack(); if (l3org.isoQ === id) { l3org.isoQ = null; return; } }
    l3orgSelect(id); if (l3bs.sel.length) { l3bsIsolate(); l3org.isoQ = id; } }; });
  host.querySelectorAll("[data-orgadd]").forEach(b => { b.onclick = () => { if (!b.disabled) l3oaAddSel(b.dataset.orgadd); }; });
  host.querySelectorAll("[data-orgout]").forEach(b => { b.onclick = () => { if (!b.disabled) l3oaRemoveSel(b.dataset.orgout); }; });
  host.querySelectorAll("[data-orghide]").forEach(b => { b.onclick = () => l3orgHide(b.dataset.orghide); });
  host.querySelectorAll("[data-orgeye]").forEach(b => { b.onclick = () => { const n = l3orgFind(b.dataset.orgeye); if (!n) return; const ents = l3orgEnts(l3orgAll(n)); if (!ents.length) { l3Status(`${n.name} har inga objekt i de inlästa modellerna.`); return; } l3gVisEnts(ents, n.name, l3gEntsHidden(ents)); }; });
  host.querySelectorAll("[data-orgzoom]").forEach(b => { b.onclick = () => { l3orgSelect(b.dataset.orgzoom); if (l3bs.sel.length) l3bsZoom(); }; });
  host.querySelectorAll("[data-orgcopy]").forEach(b => { b.onclick = () => l3orgCopy(b.dataset.orgcopy); });
}
function l3orgRender() { if (typeof l3gRenderTab === "function") l3gRenderTab(); }
