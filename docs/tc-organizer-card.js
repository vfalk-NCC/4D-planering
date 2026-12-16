/* Aktivitetskortet (Victor 2026-12-16: "se kopplingen i TC till aktiviteten på ett sånt där snyggt sätt som vi fått
   till i SketchUp och Tekla där man ser framdrift och datum osv när man trycker på kopplade objekt").

   När ett objekt markeras i Trimble Connects 3D-vy söks det upp i Organizer (search?link=…, live – även det som
   kopplats för hand i Organizer efter senaste synken syns direkt). Grupperna som Powerproject-synken skapat
   (tc-organizer-sync.js) ger aktiviteten; uppgifterna (datum, framdrift, entreprenör) kommer från senaste filens läge
   i 4D-data (pp/tc_organizer_links.json). Övriga Organizer-grupper objektet ligger i visas som etiketter.
   Victor: "som en snabbcheck bredvid muspekaren när jag trycker på ett objekt som är kopplat". Tillägget kan inte
   rita över Trimble Connects 3D-vy, så snabbchecken är en textmarkering i 3D precis där man klickade (viewer.onPicked):
   aktivitet, status och framdrift, datum – i statusfärgen. Den försvinner vid nästa klick eller när markeringen tas bort.
   Bara läsning – inget ändras i Organizer. */

let tcocState = null, tcocStateAt = 0, tcocOrg = null;
const tcocOn = () => { try { return localStorage.getItem("4dplan-actcard") !== "0"; } catch (e) { return true; } };
function tcocSetOn(on) { try { localStorage.setItem("4dplan-actcard", on ? "1" : "0"); } catch (e) {} if (!on) { tcocPickSeq++; tcocClear(); } }

async function tcocLoadState(force) {
  if (!force && tcocState && Date.now() - tcocStateAt < 120000) return tcocState;
  const st = typeof tcosLoadState === "function" ? await tcosLoadState() : [];
  tcocState = { list: st, byNode: new Map() };
  st.forEach(x => (x.n || []).forEach(id => tcocState.byNode.set(id, x)));
  tcocStateAt = Date.now();
  return tcocState;
}
async function tcocOrgCtx(token) {
  if (tcocOrg && tcocOrg.token === token) return tcocOrg;
  const project = await API.project.getProject(), log = [];
  const base = await tcOrgBase(token, project, log);
  const { forest, trees } = await tcosFindForest(base, { Authorization: `Bearer ${token}` }, project, log, fetch);
  tcocOrg = { token, base, forest, trees: new Map(trees.map(t => [t.id, t])) };
  return tcocOrg;
}
/* Organizer-grupperna som har objektet (IFC-id) – provar länken som Organizer själv skriver den, och okodad. */
async function tcocSearch(ctx, guid) {
  const H = { Authorization: `Bearer ${ctx.token}` };
  const out = new Map();
  for (const link of [...new Set(["frn:entity:" + encodeURIComponent(guid), "frn:entity:" + guid])]) {
    try {
      const nodes = await tcOrgPaged(`${ctx.base}forests/${encodeURIComponent(ctx.forest)}/search?link=${encodeURIComponent(link)}&nolinks&top=100`, H, fetch, 5);
      nodes.filter(n => !n.deleted).forEach(n => out.set(n.id, n));
    } catch (e) { /* nästa variant */ }
  }
  return [...out.values()];
}

/* Namnet "2027-01-12 → 01-30 · Hardox-montage" → { s, e, name } (när läget i 4D-data saknas). */
function tcocParseName(name) {
  const last = String(name || "").split("/").pop();
  const m = /^(\d{4}-\d{2}-\d{2})(?: → (\d{4}-)?(\d{2}-\d{2}))? · (.*)$/.exec(last);
  if (!m) return { name: last };
  return { name: m[4], s: m[1], e: m[3] ? (m[2] || m[1].slice(0, 5)) + m[3] : m[1] };
}
const tcocFmt = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? `${Number(m[3])} ${TCOS_MON[Number(m[2]) - 1]} ${m[1]}` : "–"; };
const tcocDays = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);

/* Status i dag för aktiviteten a = { name, area, s, e, p, as, ae, c }. */
function tcocPhase(a) {
  const today = new Date().toISOString().slice(0, 10);
  const it = { startDate: a.s, endDate: a.e, progress: a.p || 0, actualStartDate: a.as || null, actualEndDate: a.ae || null, status: (a.p || 0) >= 100 ? "klar" : "planerad" };
  return (typeof computeItemPhase === "function" && a.s && computeItemPhase(it, today)) || ((a.p || 0) >= 100 ? "klar" : a.e && a.e < today ? "forsenad" : a.s && a.s <= today ? "pagaende" : "planerad");
}
const TCOC_LAB = { planerad: "Kommande", pagaende: "Pågår", forsenad: "Försenad", klar: "Klar", pausad: "Pausad" };
const tcocShort = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? `${Number(m[3])} ${TCOS_MON[Number(m[2]) - 1]}` : "–"; };
/* Snabbcheckens text (flera rader). */
function tcocLabel(a) {
  const today = new Date().toISOString().slice(0, 10), ph = tcocPhase(a), p = Math.max(0, Math.min(100, Math.round(a.p || 0)));
  const yr = a.e ? ` ${String(a.e).slice(0, 4)}` : "";
  let when = "";
  if (ph === "klar") when = a.ae ? `klar ${tcocShort(a.ae)}` : "";
  else if (a.s && a.s > today) when = `start om ${tcocDays(today, a.s)} d`;
  else if (a.e && a.e < today) when = `${tcocDays(a.e, today)} d sen`;
  else if (a.e) when = `${tcocDays(today, a.e)} d kvar`;
  const lines = [
    String(a.name || "Aktivitet"),
    `${TCOC_LAB[ph] || ph} · ${p} %${when ? " · " + when : ""}`,
    `${tcocShort(a.s)} – ${tcocShort(a.e)}${yr}`,
  ];
  if (a.c) lines.push(String(a.c));
  return { text: lines.join("\n"), phase: ph };
}

let tcocMarkupIds = [], tcocPickSeq = 0;
async function tcocClear() {
  const ids = tcocMarkupIds; tcocMarkupIds = [];
  if (ids.length) { try { await API.markup.removeMarkups(ids); } catch (e) { /* redan borta */ } }
}
/* Ett klick i 3D-vyn (viewer.onPicked från app.js). Returnerar inget – händelsen får gå vidare som vanligt. */
function tcocOnPicked(d) {
  const seq = ++tcocPickSeq;
  tcocPicked(d, seq).catch(e => console.warn("Snabbcheck", e));
}
async function tcocPicked(d, seq) {
  if (!tcocOn() || typeof API === "undefined" || !API || !API.viewer || !API.markup) return;
  await tcocClear();
  const p = d && (d.position || d.point || d.hitPoint);
  if (!p || p.x === undefined || !d.modelId || d.objectRuntimeId === undefined) return;
  const st = await tcocLoadState();
  if (!st.list.length || seq !== tcocPickSeq) return; // ingen tidplan skickad till Organizer än
  const ext = await API.viewer.convertToObjectIds(d.modelId, [d.objectRuntimeId]);
  const guid = ext && ext[0] ? String(ext[0]) : null;
  if (!guid) return;
  let token; try { token = await tcAccessToken(); } catch (e) { return; }
  const ctx = await tcocOrgCtx(token);
  const nodes = await tcocSearch(ctx, guid);
  if (seq !== tcocPickSeq) return;
  const acts = new Map();
  nodes.forEach(n => {
    const e = st.byNode.get(n.id);
    if (e) { if (!acts.has(e.k)) acts.set(e.k, e.a || tcocParseName(n.name)); }
    else if (String(n.id).startsWith(TCOS_PREFIX)) { const a = tcocParseName(n.name); if (a.s && !acts.has("n:" + a.name)) acts.set("n:" + a.name, a); }
  });
  if (!acts.size) return; // inte kopplat: ingen snabbcheck
  const list = [...acts.values()].sort((x, y) => String(x.s || "").localeCompare(String(y.s || "")));
  const first = tcocLabel(list[0]);
  const text = first.text + (list.length > 1 ? `\n+ ${list.length - 1} aktivitet${list.length > 2 ? "er" : ""} till` : "");
  const col = (typeof settings !== "undefined" && settings.statusColors && settings.statusColors[first.phase]) || ({ planerad: "#94a3b8", pagaende: "#f5a623", forsenad: "#e5484d", klar: "#3fb950", pausad: "#a1a1aa" })[first.phase];
  const s = String(col || "#2f7bff").replace("#", "");
  const color = { r: parseInt(s.slice(0, 2), 16) || 0, g: parseInt(s.slice(2, 4), 16) || 0, b: parseInt(s.slice(4, 6), 16) || 0, a: 255 };
  // Pekare från klickpunkten, etiketten en bit upp och åt sidan (bredvid muspekaren).
  const mm = v => v * 1000;
  const start = { positionX: mm(p.x), positionY: mm(p.y), positionZ: mm(p.z || 0) };
  const end = { positionX: mm(p.x) + 600, positionY: mm(p.y) + 600, positionZ: mm(p.z || 0) + 1200 };
  try {
    const created = await API.markup.addTextMarkup([{ text, start, end, color }]);
    const ids = (created || []).map(m => m.id).filter(id => id !== undefined);
    if (seq !== tcocPickSeq) { try { await API.markup.removeMarkups(ids); } catch (e) {} return; }
    tcocMarkupIds = ids;
  } catch (e) { console.warn("Snabbcheck: kunde inte visa etiketten", e); }
}
/* Markeringen tömd (klick i tomma luften): ta bort snabbchecken. */
async function tcocOnSelection() {
  try { const sel = await API.viewer.getSelection(); if (!(sel || []).some(m => m.objectRuntimeIds && m.objectRuntimeIds.length)) { tcocPickSeq++; await tcocClear(); } } catch (e) { /* ingen visare */ }
}
if (typeof module !== "undefined") module.exports = { tcocLabel, tcocParseName, tcocPicked, _set: (k, v) => { if (k === "state") { tcocState = v; tcocStateAt = Date.now(); } if (k === "org") tcocOrg = v; } };
