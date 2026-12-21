/* 3D-vyn – tidplanen från Organizer i Trimble Connect (Victor 2026-12-21: "Kan du koppla 3d-editorns tidplanering på
   samma sätt som vi gjorde i grafik html?").

   Som i NSV Grafik: Powerproject-filen skickas till Organizer från 4D-planering (tc-organizer-sync.js), och där kopplar
   Victor objekten till aktivitetsgrupperna. Varje grupps namn börjar med datumen ("2027-01-12 → 01-30 · Hardox-montage"),
   så hela tidplanen – namn, datum och objekt – kommer från Organizer. Här görs grupperna om till planeringsrader i samma
   form som plan_items.json ({ object_id, activity, area, start_date, end_date }, med org: true), så att allt i 4D-fliken
   följer med: 3D-färgerna efter datum, tavlan och Gantten, 3D-läget Tid, filmen och uppdragsgenomgången.

   – Väljs under 4D-planering › Tidplan: "Powerproject" (som förut) eller "Organizer i TC".
   – Organizer hämtas med samma knapp och inloggning som Grupper › Organizer (lagesplan-3dorg.js, tc-login.js).
   – Status räknas bara på datumen (Organizer har ingen framdrift): före start = ej påbörjad, under = pågår, efter = klar.
   – Bara läsning: flytt och borttag i Gantten sparas inte (görs i Powerproject och skickas till Organizer igen).
     "Koppla till markering" lägger de markerade objekten i aktivitetens grupp i Organizer. */

const l3op = { sig: "", rows: [], acts: 0, trees: [] };
const l3opOn = () => (typeof l3plPrefs === "function" ? l3plPrefs().src : "") === "org";
const L3OP_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:\s*→\s*(?:(\d{4})-)?(\d{2})-(\d{2}))?\s*·\s*(.*)$/;
const l3opIso = d => new Date(d * 86400000).toISOString().slice(0, 10);
/* Ett Organizer-träd -> aktiviteter: varje grupp hör till närmaste grupp (sig själv eller förälder) vars namn börjar med datum.
   Samma regel som orgActs i NSV Grafik (grafik/app.js). */
function l3opActs(tree) {
  const dec = typeof l3orgDec === "function" ? l3orgDec : x => String(x || "");
  const byId = new Map(tree.groups.map(g => [g.id, g])), acts = new Map();
  const seg = g => String(g.name || "").split("/").map(s => dec(s).trim()).filter(Boolean);
  const dated = g => {
    for (let x = g, n = 0; x && n < 50; x = byId.get(x.parentId), n++) {
      const sg = seg(x);
      for (let i = sg.length - 1; i >= 0; i--) { const m = L3OP_DATE.exec(sg[i]); if (m) return { key: sg.slice(0, i + 1).join("/"), m, area: sg.slice(0, i).join(" / "), node: x.id }; }
    }
    return null;
  };
  tree.groups.forEach(g => {
    const d = dated(g); if (!d) return;
    let a = acts.get(d.key);
    if (!a) {
      const m = d.m, sy = +m[1], s = Date.UTC(sy, +m[2] - 1, +m[3]) / 86400000;
      let e = s; if (m[5]) { const ey = m[4] ? +m[4] : sy; e = Date.UTC(ey, +m[5] - 1, +m[6]) / 86400000; if (e < s && !m[4]) e = Date.UTC(ey + 1, +m[5] - 1, +m[6]) / 86400000; }
      a = { key: d.key, name: (m[7] || d.key).trim(), area: d.area, s, e, node: d.node, guids: [] }; acts.set(d.key, a);
    }
    // Victors egna objekt som lagts i gruppen från 3D-vyn (ifc_orgadds.json) räknas med.
    const own = typeof l3oaOf === "function" ? l3oaOf(g.id) : [];
    (g.guids || []).concat(own).forEach(x => a.guids.push(String(x)));
  });
  return [...acts.values()].map(a => ({ ...a, guids: [...new Set(a.guids)] }));
}
/* Träden med datumgrupper och det valda (standard: "Tidplan – …" utan per vecka/månad/status, som i NSV Grafik). */
function l3opTrees() {
  if (typeof l3orgRestore === "function") l3orgRestore();
  const d = typeof l3org !== "undefined" ? l3org.data : null;
  if (!d || !Array.isArray(d.trees)) return [];
  return d.trees.map(t => ({ id: t.id, name: typeof l3orgDec === "function" ? l3orgDec(t.name) : t.name, t })).map(x => ({ ...x, acts: l3opActs(x.t) })).filter(x => x.acts.length);
}
function l3opTree(trees) {
  const want = (l3plPrefs() || {}).orgTree;
  return trees.find(x => x.id === want) || trees.find(x => /^Tidplan\s*[–-]/.test(x.name) && !/per (vecka|månad|status)/i.test(x.name)) || trees[0] || null;
}
/* Planeringsraderna (en per aktivitet och objekt; aktiviteter utan objekt får en rad utan object_id). */
function l3opRows() {
  const d = typeof l3org !== "undefined" ? l3org.data : null;
  const sig = `${d ? d.at : ""}|${(l3plPrefs() || {}).orgTree || ""}|${typeof l3oa !== "undefined" ? l3oa.list.reduce((k, x) => k + (x.guids || []).length, 0) : 0}`;
  if (sig === l3op.sig) return l3op.rows;
  const trees = l3opTrees(), t = l3opTree(trees), rows = [];
  (t ? t.acts : []).forEach((a, ai) => {
    const base = { activity: a.name, area: a.area, start_date: l3opIso(a.s), end_date: l3opIso(a.e), progress: 0, status: "", source_key: "org:" + a.key, org: true, org_node: a.node, org_tree: t.id };
    if (!a.guids.length) rows.push({ ...base, id: `org:${ai}:-`, object_id: "" });
    a.guids.forEach((g, gi) => rows.push({ ...base, id: `org:${ai}:${gi}`, object_id: g, object_name: "" }));
  });
  Object.assign(l3op, { sig, rows, trees, tree: t, acts: t ? t.acts.length : 0 });
  return rows;
}
/* Det tidplanen i 4D-fliken byggs av: Organizer-raderna eller Powerproject (plan_items.json). */
const l3plBase = () => (l3opOn() ? l3opRows() : (typeof l3pl !== "undefined" && l3pl.rows) || []);
/* Status bara efter datum (ingen framdrift i Organizer). */
function l3opPhase(row, at) {
  const d = String(at || "").slice(0, 10);
  if (d > row.end_date) return "klar";
  if (d >= row.start_date) return "pagaende";
  return "planerad";
}
/* Ny Organizer-hämtning, annat träd eller av/på: rita om allt som hänger på tidplanen. */
function l3opChanged() {
  l3op.sig = "";
  if (typeof l3plRender === "function") l3plRender();
  if (typeof l3gmApply === "function") l3gmApply(true); // färgar om och ritar
  else if (typeof l3bRecolor === "function") l3bRecolor();
  if (typeof l3fsOn === "function" && l3fsOn() && typeof l3fsRender === "function") l3fsRender();
  if (typeof l3Render === "function") l3Render();
}
function l3opSetOn(on) {
  l3plSet("src", on ? "org" : "pp");
  if (on && (typeof l3org === "undefined" || (!l3org.data && !l3org.loading))) {
    if (typeof l3orgRestore === "function") l3orgRestore();
    if (!l3org.data && ((typeof l3orgBridge === "function" && l3orgBridge()) || (typeof l3tcDirect === "function" && l3tcDirect()))) l3orgFetch();
  }
  l3opChanged();
}
/* Kortet överst i 4D-fliken. */
function l3opHtml() {
  const esc = escHtml, on = l3opOn();
  const head = `<label class="v3-pl-crow" title="Vilken tidplan 4D-fliken, 3D-färgerna, filmen och uppdragsgenomgången följer"><span>Tidplan</span><select id="v3OpSrc"><option value="pp" ${on ? "" : "selected"}>Powerproject</option><option value="org" ${on ? "selected" : ""}>Organizer i TC</option></select></label>`;
  if (!on) return `<section class="v3-card v3-op">${head}</section>`;
  const rows = l3opRows(), trees = l3op.trees, t = l3op.tree, d = l3org.data;
  let here = 0; const guids = new Set(rows.map(r => r.object_id).filter(Boolean));
  if (guids.size && typeof l3pEnts === "function" && typeof l3b !== "undefined") { const seen = new Set(); l3b.models.forEach(m => { const map = l3pEnts(m); guids.forEach(g => { if (!seen.has(g) && map.has(g)) { seen.add(g); here++; } }); }); }
  const treeSel = trees.length > 1 ? `<label class="v3-pl-crow" title="Organizer-trädet som tidplanen läses från"><span>Träd</span><select id="v3OpTree">${trees.map(x => `<option value="${esc(x.id)}" ${t && t.id === x.id ? "selected" : ""}>${esc(x.name)} (${x.acts.length})</option>`).join("")}</select></label>` : "";
  const status = l3org.loading ? `<div class="v3-pal-hint"><span class="pm-spin"></span> Hämtar Organizer…</div>`
    : l3org.err ? `<div class="v3-pal-hint bad">${esc(l3org.err)}</div>`
    : !d ? `<div class="v3-pal-hint">Organizer är inte hämtad än.</div>`
    : !t ? `<div class="v3-pal-hint bad">Hittade inga Organizer-grupper med datum först i namnet ("2027-01-12 → 01-30 · …"). Skicka tidplanen till Organizer från 4D-planering först.</div>`
    : `<div class="v3-pal-hint"><b>${l3op.acts}</b> aktiviteter · ${guids.size.toLocaleString("sv-SE")} kopplade objekt${guids.size ? `, ${here.toLocaleString("sv-SE")} av dem i de inlästa modellerna` : ""}.${guids.size && !here && typeof l3b !== "undefined" && l3b.models.length ? " Inga GUID:er matchade – är modellen samma som objekten i Organizer kopplats i?" : ""} Hämtad ${esc(String(d.at || "").slice(0, 16).replace("T", " "))}.</div>`;
  return `<section class="v3-card v3-op">${head}${l3tcLoginHtml()}${treeSel}${status}<button type="button" class="v3-wide" id="v3OpGet" ${l3org.loading ? "disabled" : ""} title="Hämta Organizer på nytt – gör det när du kopplat fler objekt i Trimble Connect">⟳ Hämta från Organizer</button></section>`;
}
function l3opBind(host) {
  if (typeof l3tcBind === "function") l3tcBind(host);
  const s = host.querySelector("#v3OpSrc"); if (s) s.onchange = () => l3opSetOn(s.value === "org");
  const t = host.querySelector("#v3OpTree"); if (t) t.onchange = () => { l3plSet("orgTree", t.value); l3opChanged(); };
  const g = host.querySelector("#v3OpGet"); if (g) g.onclick = () => l3orgFetch();
}
