/* Tidplanen som Organizer-träd i Trimble Connect (Victor 2026-12-16: "få in hela min tidplan i organizer i TC per
   automatik så att jag kan lägga till organizer-grupperingar där").

   Bygger upp till fyra egna träd ur planeringen som visas (Excel eller Powerproject):
     – "Tidplan – Powerproject":  område > del > aktivitet (samma nivåer som tidplanen, området delas vid "/"),
     – "… per vecka":             vecka > aktivitet (aktiviteten ligger i varje vecka den pågår),
     – "… per månad":             månad > aktivitet (på samma sätt),
     – "… per status":            Klar / Pågår / Försenad / Kommande / Pausad > aktivitet.
   Varje aktivitet blir en grupp med sina kopplade objekt, med start och slut efter namnet ("Hardox-montage · 12 jan–30 jan 2027"), (länkar "frn:entity:<IFC-id>", samma som Organizer själv).
   I vecka/månad/status-träden tas bara aktiviteter med kopplade objekt med (annars blir det tusentals tomma grupper).

   Omsynk efter en ny import: grupperna har egna, stabila id:n (räknade ur aktivitetens nyckel), så en aktivitet som
   bytt namn eller område flyttas/döps om i stället för att dyka upp två gånger. Nya läggs till, och grupper som
   inte längre finns i tidplanen tas bort – men bara de som synken själv har skapat (id som börjar med TCOS_PREFIX).
   Grupper Victor lägger till för hand i de här träden och alla andra träd i Organizer rörs aldrig.
   Träden känns igen på markeringen i beskrivningen ("[4d:<nyckel>]").

   Skrivningen sker med Organizer-tjänstens changeset (upp till 400 grupper per anrop); svarar tjänsten inte på det
   görs samma sak grupp för grupp (POST/PATCH/DELETE). Ett nytt träd får samma typ och åtkomstregler som ett av
   projektets befintliga träd, så att det syns i Trimble Connect som de andra. */

const TCOS_PREFIX = "nsv4d-";
const TCOS_CHUNK = 400;
const TCOS_MAX_WEEKS = 52; // en aktivitet läggs i högst så här många veckor (skydd mot felaktiga datum)

/* Kort, stabilt id ur en textnyckel (två FNV-1a-varianter → 16 hex-tecken). */
function tcosHash(s) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c ^ (i & 0xff), 0x5bd1e995) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}
const tcosId = (tree, key) => TCOS_PREFIX + tree + "-" + tcosHash(key);
/* En nivå i sökvägen: "/" skiljer nivåer i Organizer, så ett snedstreck i ett namn byts mot "∕". */
const tcosSeg = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim().replace(/\//g, "∕") || "–";
const tcosSplitArea = a => String(a || "").split("/").map(x => x.trim()).filter(Boolean);

/* ISO-vecka för ett datum (YYYY-MM-DD) → { year, week, monday (Date, UTC) }. */
function tcosIsoWeek(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (t.getUTCDay() + 6) % 7; // mån = 0
  const monday = new Date(t); monday.setUTCDate(t.getUTCDate() - day);
  const thu = new Date(monday); thu.setUTCDate(monday.getUTCDate() + 3);
  const y = thu.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
  const week = 1 + Math.round(((thu - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return { year: y, week, monday };
}
const TCOS_MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
function tcosWeekLabel(w) {
  const sun = new Date(w.monday); sun.setUTCDate(sun.getUTCDate() + 6);
  const d = x => `${x.getUTCDate()} ${TCOS_MON[x.getUTCMonth()]}`;
  return `${w.year} v${String(w.week).padStart(2, "0")} (${d(w.monday)}–${d(sun)})`;
}
/* Start och slut efter gruppnamnet (Victor 2026-12-16): "12 jan–30 jan 2027", över årsskiftet "20 dec 2026–8 jan 2027". */
function tcosDates(a) {
  const p = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? { y: m[1], t: `${Number(m[3])} ${TCOS_MON[Number(m[2]) - 1]}` } : null; };
  const s = p(a && a.start), e = p(a && (a.end || a.start));
  if (!s) return "";
  if (!e || (s.t === e.t && s.y === e.y)) return `${s.t} ${s.y}`;
  return s.y === e.y ? `${s.t}–${e.t} ${e.y}` : `${s.t} ${s.y}–${e.t} ${e.y}`;
}
const TCOS_MONTHS = ["Januari", "Februari", "Mars", "April", "Maj", "Juni", "Juli", "Augusti", "September", "Oktober", "November", "December"];
const TCOS_STATUS = [
  ["klar", "Klar"], ["pagaende", "Pågår"], ["forsenad", "Försenad"], ["planerad", "Kommande"], ["pausad", "Pausad"],
];

/* Aktiviteterna ur planeringens rader: { key, area, name, start, end, status, guids[] }. Rader med samma
   group_id/source_key är samma aktivitet (en rad per kopplat objekt). */
function tcosActivities(items) {
  const map = new Map();
  (items || []).forEach(it => {
    const key = it.groupId ? `g:${it.groupId}` : it.sourceKey ? `s:${it.sourceKey}` : `i:${it.id}`;
    let a = map.get(key);
    if (!a) {
      a = { key, area: it.area || "", name: it.objectName || it.activity || "Aktivitet", activity: it.activity || "", start: it.startDate || null, end: it.endDate || null, status: it.status || "planerad", guids: new Set() };
      map.set(key, a);
    }
    if (it.startDate && (!a.start || it.startDate < a.start)) a.start = it.startDate;
    if (it.endDate && (!a.end || it.endDate > a.end)) a.end = it.endDate;
    if (it.modelId && it.objectId) a.guids.add(String(it.objectId));
  });
  return [...map.values()].map(a => ({ ...a, guids: [...a.guids].sort() }));
}

/* Grupperna (noderna) för de tre träden. opts.which = { plan, week, status } (standard: alla).
   Svar: { plan: [{ id, name, links }], week: […], status: […] } – föräldranivåerna finns med som egna grupper
   utan länkar, så att trädet ser likadant ut oavsett hur Organizer bygger upp nivåerna. */
function tcosBuildNodes(items, opts = {}) {
  const which = opts.which || { plan: true, week: true, month: true, status: true };
  const acts = tcosActivities(items).sort((x, y) => String(x.area).localeCompare(String(y.area), "sv") || String(x.start || "").localeCompare(String(y.start || "")) || String(x.name).localeCompare(String(y.name), "sv"));
  const out = {};
  const mkTree = tree => {
    const nodes = new Map(), used = new Map(); // id → node, sökväg → id (dubbletter får " (2)")
    const folder = (key, path) => {
      const id = tcosId(tree, "f:" + key);
      if (!nodes.has(id)) { nodes.set(id, { id, name: path, links: [] }); used.set(path.toLowerCase(), id); }
      return id;
    };
    const leaf = (key, parentPath, seg, guids, act) => {
      const id = tcosId(tree, "a:" + key);
      const dt = act ? tcosDates(act) : "";
      if (dt) seg = `${seg} · ${dt}`;
      let name = parentPath ? `${parentPath}/${seg}` : seg;
      for (let n = 2; used.has(name.toLowerCase()) && used.get(name.toLowerCase()) !== id; n++) name = (parentPath ? `${parentPath}/` : "") + `${seg} (${n})`;
      used.set(name.toLowerCase(), id);
      nodes.set(id, { id, name, links: guids.map(g => "frn:entity:" + encodeURIComponent(g)) });
    };
    return { nodes, folder, leaf };
  };
  const actSeg = a => tcosSeg(a.name);

  if (which.plan) {
    const t = mkTree("plan");
    // Aktiviteten står ofta redan sist i området (Powerproject: "PRODUKTION / 742A Krönlinje J" · "742A Krönlinje J"):
    // då blir områdets sista nivå själva aktivitetsgruppen (med aktivitetens id, så att den känns igen vid omsynk),
    // så länge ingen annan aktivitet behöver nivån som mapp.
    const segsOf = a => tcosSplitArea(a.area).map(tcosSeg);
    const isDup = a => { const g = segsOf(a); return g.length && g[g.length - 1].toLowerCase() === actSeg(a).toLowerCase(); };
    const needed = new Set();
    acts.forEach(a => { const g = segsOf(a), n = isDup(a) ? g.length - 1 : g.length; for (let i = 1; i <= n; i++) needed.add(g.slice(0, i).join("/").toLowerCase()); });
    acts.forEach(a => {
      const segs = segsOf(a);
      const full = segs.join("/"), asLeaf = isDup(a) && !needed.has(full.toLowerCase()); // två likadana: den andra får " (2)"
      const folders = asLeaf ? segs.slice(0, -1) : segs;
      let path = "";
      folders.forEach((s, i) => { path = path ? `${path}/${s}` : s; t.folder("area:" + folders.slice(0, i + 1).join("/").toLowerCase(), path); });
      if (asLeaf) t.leaf(a.key, path, segs[segs.length - 1], a.guids, a);
      else t.leaf(a.key, path, actSeg(a), a.guids, a);
    });
    out.plan = [...t.nodes.values()];
  }
  const coupled = acts.filter(a => a.guids.length);
  if (which.week) {
    const t = mkTree("week");
    coupled.filter(a => a.start).sort((x, y) => String(x.start).localeCompare(String(y.start))).forEach(a => {
      const s = new Date(a.start + "T00:00:00Z"), e = new Date((a.end && a.end >= a.start ? a.end : a.start) + "T00:00:00Z");
      if (isNaN(s) || isNaN(e)) return;
      let w = tcosIsoWeek(s);
      for (let i = 0; i < TCOS_MAX_WEEKS && w.monday <= e; i++) {
        const wk = `${w.year}-${w.week}`, label = tcosWeekLabel(w);
        t.folder("w:" + wk, label);
        const segs = tcosSplitArea(a.area), tail = segs[segs.length - 1];
        const seg = tcosSeg(tail && tail.toLowerCase() !== String(a.name).trim().toLowerCase() ? `${a.name} – ${tail}` : a.name);
        t.leaf(wk + "|" + a.key, label, seg, a.guids, a);
        const nx = new Date(w.monday); nx.setUTCDate(nx.getUTCDate() + 7); w = tcosIsoWeek(nx);
      }
    });
    out.week = [...t.nodes.values()];
  }
  if (which.month) {
    // Månad › aktivitet (Victor 2026-12-16): aktiviteten ligger i varje månad den pågår. "2026-12 December" sorteras rätt.
    const t = mkTree("month");
    coupled.filter(a => a.start).sort((x, y) => String(x.start).localeCompare(String(y.start))).forEach(a => {
      const sm = /^(\d{4})-(\d{2})/.exec(a.start), em = /^(\d{4})-(\d{2})/.exec(a.end && a.end >= a.start ? a.end : a.start);
      if (!sm || !em) return;
      let y = Number(sm[1]), m = Number(sm[2]);
      const ey = Number(em[1]), emo = Number(em[2]);
      for (let i = 0; i < 24 && (y < ey || (y === ey && m <= emo)); i++) {
        const mk = `${y}-${String(m).padStart(2, "0")}`, label = `${mk} ${TCOS_MONTHS[m - 1]}`;
        t.folder("m:" + mk, label);
        const segs = tcosSplitArea(a.area), tail = segs[segs.length - 1];
        const seg = tcosSeg(tail && tail.toLowerCase() !== String(a.name).trim().toLowerCase() ? `${a.name} – ${tail}` : a.name);
        t.leaf(mk + "|" + a.key, label, seg, a.guids, a);
        if (++m > 12) { m = 1; y++; }
      }
    });
    out.month = [...t.nodes.values()];
  }
  if (which.status) {
    const t = mkTree("status");
    const lab = new Map(TCOS_STATUS);
    TCOS_STATUS.forEach(([k, l]) => { if (coupled.some(a => (lab.has(a.status) ? a.status : "planerad") === k)) t.folder("s:" + k, l); });
    coupled.forEach(a => {
      const k = lab.has(a.status) ? a.status : "planerad";
      const segs = tcosSplitArea(a.area), tail = segs[segs.length - 1];
      const seg = tcosSeg(tail && tail.toLowerCase() !== String(a.name).trim().toLowerCase() ? `${a.name} – ${tail}` : a.name);
      t.leaf(a.key, lab.get(k), seg, a.guids, a);
    });
    out.status = [...t.nodes.values()];
  }
  return out;
}

/* Ny tidplan direkt från fil (Victor 2026-12-16: "importera en ny tidplan istället för att vara inne och kladda
   där"): filens aktiviteter (ppToParsedItems-form) blir rader för synken, och objekten hämtas från kopplingarna i
   4D-planerings Powerproject-planering (matchas som vid en vanlig import: aktivitets-id, GUID, unikt namn).
   Inget i 4D-planering ändras. match: Map(parsed → befintlig rad) (ppMatchExisting), existing: alla befintliga rader.
   phase(it) → status i dag (computeItemPhase), annars räknas den enkelt ur datum/framdrift. */
function tcosRowsFromFile(parsed, existing, match, phase) {
  const today = new Date().toISOString().slice(0, 10);
  const simple = p => (Number(p.progress) || 0) >= 100 ? "klar" : (Number(p.progress) || 0) >= 1 ? "pagaende" : p.endDate && p.endDate < today ? "forsenad" : p.startDate && p.startDate <= today ? "forsenad" : "planerad";
  const out = [];
  let coupled = 0;
  parsed.forEach((p, i) => {
    const ex = match && match.get(p);
    const base = { id: "fil-" + i, sourceKey: ex ? ex.sourceKey : p.sourceKey, groupId: ex ? ex.groupId || null : null, area: p.area, activity: p.activity, objectName: p.objectName,
      startDate: p.startDate, endDate: p.endDate, progress: p.progress, actualStartDate: p.actualStartDate, actualEndDate: p.actualEndDate };
    base.status = (phase && p.startDate && phase({ ...base, status: (Number(p.progress) || 0) >= 100 ? "klar" : "planerad" })) || simple(p);
    const objs = ex ? existing.filter(r => r.modelId && r.objectId && ((ex.groupId && r.groupId === ex.groupId) || r.sourceKey === ex.sourceKey)) : [];
    if (objs.length) coupled++;
    if (!objs.length) out.push({ ...base, modelId: null, objectId: null });
    objs.forEach((r, k) => out.push({ ...base, id: `fil-${i}-${k}`, modelId: r.modelId, objectId: r.objectId }));
  });
  return { rows: out, coupled, total: parsed.length };
}

const TCOS_TREE_META = {
  plan: { name: src => `Tidplan – ${src}`, desc: "Tidplanen från 4D-planering: område > del > aktivitet med kopplade objekt." },
  month: { name: src => `Tidplan per månad – ${src}`, desc: "Tidplanen från 4D-planering per månad: varje aktivitet ligger i de månader den pågår." },
  week: { name: src => `Tidplan per vecka – ${src}`, desc: "Tidplanen från 4D-planering per vecka: varje aktivitet ligger i de veckor den pågår." },
  status: { name: src => `Tidplan per status – ${src}`, desc: "Tidplanen från 4D-planering per status i dag: Klar, Pågår, Försenad, Kommande." },
};
const tcosMark = (kind, srcKey) => `[4d:${kind}:${srcKey}]`;

/* Projektets forest (samma sökning som tcOrganizerFetch). Svar { forest, trees }. */
async function tcosFindForest(base, H, project, log, fetchFn) {
  const cands = [project.forestId, project.id, `tc:${project.id}`, `tcp:${project.id}`, `connect:${project.id}`].filter((v, i, a) => v && a.indexOf(v) === i);
  for (const f of cands) {
    try { const trees = await tcOrgPaged(`${base}forests/${encodeURIComponent(f)}/trees?limit=500`, H, fetchFn); log.push(`Forest ${f}: ${trees.length} träd.`); return { forest: f, trees }; }
    catch (e) { log.push(`Forest ${f}: ${e.status ? "svar " + e.status : e.message}`); }
  }
  const e = new Error("Hittade inte projektets Organizer i Trimble Connect."); e.log = log; throw e;
}

async function tcosJson(res) { try { return await res.json(); } catch (e) { return null; } }
async function tcosFail(res, what) {
  let d = ""; try { d = (await res.text()).slice(0, 240); } catch (e) { /* inget svar */ }
  const e = new Error(`${what}: Organizer svarade ${res.status}${res.status === 403 ? " (saknar behörighet)" : ""}${d ? " – " + d : ""}`); e.status = res.status; return e;
}

/* Hittar trädet med markeringen, annars skapas det (med samma typ/åtkomst som projektets övriga träd). */
async function tcosEnsureTree(ctx, kind) {
  const { base, H, forest, trees, srcKey, srcName, log, fetchFn } = ctx;
  const mark = tcosMark(kind, srcKey), meta = TCOS_TREE_META[kind];
  const hit = trees.find(t => !t.deleted && ((t.description && String(t.description).includes(mark)) || (t.metadata && t.metadata.nsv4d === `${kind}:${srcKey}`)));
  if (hit) return { tree: hit, created: false };
  // Mall: det vanligaste trädtypen bland projektets egna träd (de som syns i Trimble Connect).
  const own = trees.filter(t => !t.deleted && !String(t.description || "").includes("[4d:"));
  const typeCount = new Map(); own.forEach(t => t.type && typeCount.set(t.type, (typeCount.get(t.type) || 0) + 1));
  const type = [...typeCount.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || (trees.find(t => t.type) || {}).type || "Organizer";
  const tmpl = own.find(t => t.type === type) || own[0];
  let policy = tmpl && tmpl.policy;
  if (!policy && tmpl) {
    try { const r = await fetchFn(`${base}forests/${encodeURIComponent(forest)}/trees/${encodeURIComponent(tmpl.id)}/policy`, { headers: H }); if (r.ok) policy = await tcosJson(r); } catch (e) { /* utan regler */ }
  }
  const body = { name: meta.name(srcName), description: `${meta.desc} Skapas och uppdateras av 4D-planering – egna grupper i trädet får vara kvar. ${mark}`, type, metadata: { nsv4d: `${kind}:${srcKey}` } };
  const url = `${base}forests/${encodeURIComponent(forest)}/trees`;
  let res = await fetchFn(url, { method: "POST", headers: H, body: JSON.stringify(policy ? { ...body, policy } : body) });
  if (!res.ok && policy && (res.status === 400 || res.status === 403)) { log.push(`Trädet ${body.name}: åtkomstreglerna gick inte att kopiera (${res.status}), skapas utan.`); res = await fetchFn(url, { method: "POST", headers: H, body: JSON.stringify(body) }); }
  if (!res.ok && res.status === 400) { const { metadata, ...b2 } = body; res = await fetchFn(url, { method: "POST", headers: H, body: JSON.stringify(b2) }); }
  if (!res.ok) throw await tcosFail(res, `Skapa trädet "${body.name}"`);
  const tree = await tcosJson(res);
  if (!tree || !tree.id) throw new Error(`Skapa trädet "${body.name}": inget id i svaret.`);
  log.push(`Skapade trädet "${body.name}" (typ ${type}${policy ? ", samma åtkomst som " + (tmpl.name || tmpl.id) : ""}).`);
  trees.push(tree);
  return { tree, created: true };
}

/* Skriver grupperna i ett träd: upsert av alla, borttagning av synkens egna som inte längre finns. */
async function tcosSyncTree(ctx, kind, nodes) {
  const { base, H, forest, log, fetchFn } = ctx;
  const { tree, created } = await tcosEnsureTree(ctx, kind);
  const tUrl = `${base}forests/${encodeURIComponent(forest)}/trees/${encodeURIComponent(tree.id)}`;
  let existing = [];
  if (!created) {
    try { existing = (await tcOrgPaged(`${tUrl}/nodes?top=500&nolinks`, H, fetchFn)).filter(n => !n.deleted); }
    catch (e) { log.push(`Trädet ${tree.name}: grupperna gick inte att läsa (${e.status || e.message}).`); }
  }
  const exist = new Map(existing.map(n => [n.id, n]));
  const want = new Set(nodes.map(n => n.id));
  const stale = existing.filter(n => String(n.id).startsWith(TCOS_PREFIX) && !want.has(n.id));
  const stats = { tree: tree.name || TCOS_TREE_META[kind].name(ctx.srcName), id: tree.id, created, added: 0, updated: 0, removed: 0, errors: 0, links: 0 };
  nodes.forEach(n => { if (exist.has(n.id)) stats.updated++; else stats.added++; stats.links += n.links.length; });
  stats.removed = stale.length;
  const changes = [...nodes.map(n => ({ id: n.id, name: n.name, links: n.links })), ...stale.map(n => ({ id: n.id, deleted: true }))];
  let useChangeset = ctx.changeset !== false;
  for (let i = 0; i < changes.length && useChangeset; i += TCOS_CHUNK) {
    const part = changes.slice(i, i + TCOS_CHUNK);
    const res = await fetchFn(`${tUrl}/changeset`, { method: "POST", headers: H, body: JSON.stringify({ nodes: part }) });
    if (!res.ok) {
      if (i === 0 && [400, 404, 405, 415, 501].includes(res.status)) { log.push(`Changeset svarade ${res.status} – skriver grupp för grupp i stället.`); useChangeset = false; ctx.changeset = false; break; }
      throw await tcosFail(res, `Trädet "${stats.tree}"`);
    }
    const d = await tcosJson(res);
    if (d && d.errorCount) {
      stats.errors += d.errorCount;
      const u = (d.unprocessed || [])[0];
      if (u) log.push(`Trädet "${stats.tree}": ${d.errorCount} grupper gick inte att spara (t.ex. ${u.code || ""} ${String(u.message || "").slice(0, 160)}).`);
    }
    if (d && d.status && /fail/i.test(d.status)) throw new Error(`Trädet "${stats.tree}": ${d.message || "changeset misslyckades"}`);
  }
  if (!useChangeset) {
    // Grupp för grupp (föräldrar före barn – noderna är redan i den ordningen).
    for (const n of nodes) {
      const isNew = !exist.has(n.id);
      const res = isNew
        ? await fetchFn(`${tUrl}/nodes`, { method: "POST", headers: H, body: JSON.stringify({ id: n.id, name: n.name, links: n.links }) })
        : await fetchFn(`${tUrl}/nodes/${encodeURIComponent(n.id)}`, { method: "PATCH", headers: H, body: JSON.stringify({ name: n.name, links: n.links }) });
      if (!res.ok) { stats.errors++; if (stats.errors === 1) log.push(`Trädet "${stats.tree}": gruppen "${n.name}" svarade ${res.status}.`); if (res.status === 401 || res.status === 403) throw await tcosFail(res, `Trädet "${stats.tree}"`); }
    }
    for (const n of stale) {
      const res = await fetchFn(`${tUrl}/nodes/${encodeURIComponent(n.id)}`, { method: "DELETE", headers: H });
      if (!res.ok && res.status !== 404) stats.errors++;
    }
  }
  return stats;
}

/* Hela synken. req = { items, srcKey ("pp"/"excel"), srcName, which: { plan, week, status } }. */
async function tcOrganizerSyncPlan(tokenVal, project, req, fetchFn = fetch) {
  const log = [];
  const base = await tcOrgBase(tokenVal, project, log, fetchFn);
  const H = { Authorization: `Bearer ${tokenVal}`, "Content-Type": "application/json" };
  const { forest, trees } = await tcosFindForest(base, { Authorization: H.Authorization }, project, log, fetchFn);
  const built = tcosBuildNodes(req.items, { which: req.which });
  const ctx = { base, H, forest, trees, srcKey: req.srcKey || "plan", srcName: req.srcName || "4D-planering", log, fetchFn };
  const results = [];
  for (const kind of ["plan", "week", "month", "status"]) {
    if (!built[kind]) continue;
    results.push({ kind, ...(await tcosSyncTree(ctx, kind, built[kind])) });
  }
  return { forest, results, log, at: new Date().toISOString() };
}

/* ---- Dialogen i 4D-planering (⋯-menyn i listan: "Synka tidplanen till Organizer i TC…"). ---- */
const tcosPrefKey = () => "4dplan-orgsync-" + (typeof projectId !== "undefined" ? projectId : "") + "-" + (typeof planSource !== "undefined" ? planSource : "");
function tcosPrefs() {
  try { const p = JSON.parse(localStorage.getItem(tcosPrefKey()) || "null"); if (p && p.which) { if (p.which.month === undefined) p.which.month = true; return p; } } catch (e) { /* standard */ }
  return { which: { plan: true, week: true, month: true, status: true }, auto: false, last: null };
}
function tcosSavePrefs(p) { try { localStorage.setItem(tcosPrefKey(), JSON.stringify(p)); } catch (e) { /* bara minnet */ } }
const tcosSrcName = () => (typeof planSource !== "undefined" && planSource === "pp" ? "Powerproject" : "Excel 4v");
const tcosEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function tcosResultHtml(r) {
  if (!r) return "";
  const when = r.at ? new Date(r.at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";
  const rows = (r.results || []).map(x => `<li><b>${tcosEsc(x.tree)}</b>${x.created ? " <span class=\"os-new\">nytt</span>" : ""}: ${x.added} nya, ${x.updated} uppdaterade${x.removed ? `, ${x.removed} borttagna` : ""} · ${x.links} objektlänkar${x.errors ? ` · <span class="os-err">${x.errors} fel</span>` : ""}</li>`).join("");
  return `<div class="os-res"><div>Senaste synk ${tcosEsc(when)}</div><ul>${rows}</ul></div>`;
}

async function tcosRun(opts = {}) {
  const prefs = tcosPrefs();
  const which = opts.which || prefs.which;
  if (!which.plan && !which.week && !which.month && !which.status) throw new Error("Välj minst ett träd.");
  const list = opts.rows || (typeof items !== "undefined" ? items : []).filter(it => !it._pending);
  if (!list.length) throw new Error("Tidplanen är tom – importera eller hämta den först.");
  const token = await tcAccessToken();
  const project = await API.project.getProject();
  const srcKey = opts.srcKey || (planSource === "pp" ? "pp" : "excel");
  const r = await tcOrganizerSyncPlan(token, project, { items: list, srcKey, srcName: srcKey === "pp" ? "Powerproject" : "Excel 4v", which });
  tcosSavePrefs({ ...tcosPrefs(), which, last: { at: r.at, results: r.results } });
  return r;
}

/* Läser en .pp-fil och gör om den till rader för synken (se tcosRowsFromFile). Kopplingarna läses ur
   Powerproject-planeringens plan_items.json i 4D-data, oavsett vilken planering som visas. */
async function tcosRowsFromPpFile(file) {
  if (typeof parsePowerproject !== "function") throw new Error("Powerproject-läsaren saknas.");
  const pp = await parsePowerproject(await file.arrayBuffer(), file.name);
  if (!pp.tasks.length) throw new Error("Hittade inga aktiviteter med datum i filen.");
  // Samma val som vid importen (område från kodbibliotek, bortvalda delar/rader) – annars hela tidplanen.
  const saved = typeof ppSavedOpts === "function" ? ppSavedOpts() : {};
  const areaLib = saved.area ? (pp.libs.find(l => l.name === saved.area) || {}).id || null : null;
  const groups = new Set(pp.groups.filter(g => !(saved.off || []).includes(g.name)).map(g => g.id));
  const parsed = ppToParsedItems(pp, { groups: groups.size ? groups : new Set(pp.groups.map(g => g.id)), areaOff: new Set(saved.offAreas || []), areaLib, contractorLib: null, resources: false });
  let existing = [];
  if (typeof planSource !== "undefined" && planSource === "pp" && typeof items !== "undefined" && items.length) existing = items;
  else if (typeof ghReadJSON === "function" && typeof settings !== "undefined" && settings.githubToken) {
    try { existing = (await ghReadJSON(settings.githubToken, `projects/${encodeURIComponent(projectId)}/pp/plan_items.json`)).map(fromRowStored); } catch (e) { existing = []; }
  }
  const match = typeof ppMatchExisting === "function" ? ppMatchExisting(parsed, existing) : new Map();
  const phase = typeof computeItemPhase === "function" ? it => computeItemPhase(it, new Date().toISOString().slice(0, 10)) : null;
  return { ...tcosRowsFromFile(parsed, existing, match, phase), name: pp.project.name || file.name };
}

/* Efter en import: synka om automatiskt om det är påslaget (och redan gjorts en gång). */
async function tcosAfterImport() {
  const p = tcosPrefs();
  if (!p.auto || !p.last) return;
  try {
    const r = await tcosRun();
    const n = r.results.reduce((s, x) => s + x.added + x.updated, 0);
    if (typeof showLagesplanBanner === "function") showLagesplanBanner(`🌳 Organizer i TC uppdaterad – ${n} grupper i ${r.results.length} träd.`, 6000);
  } catch (e) {
    if (typeof showLagesplanBanner === "function") showLagesplanBanner(`Organizer i TC kunde inte uppdateras: ${e.message}`, 8000);
  }
}

function openOrgSyncDialog() {
  let dlg = document.getElementById("orgSyncDialog");
  if (!dlg) {
    dlg = document.createElement("div");
    dlg.id = "orgSyncDialog";
    dlg.className = "dialog";
    dlg.innerHTML = `<div class="dialog-box os-box">
      <div class="os-head"><b>🌳 Tidplanen till Organizer i Trimble Connect</b><button type="button" class="os-x" title="Stäng">✕</button></div>
      <div class="os-body">
        <p class="hint">Tidplanen läggs in som egna träd i Organizer, med de kopplade objekten i varje aktivitet. Bygg dina egna grupperingar i Organizer – en ny synk uppdaterar bara de här träden (flyttar och döper om grupper, lägger till nya, tar bort de som försvunnit) och rör aldrig dina egna träd eller grupper du själv lagt till.</p>
        <p class="hint"><b>Ny tidplan från Powerproject?</b> Tryck på <i>📂 Ny tidplan från fil</i> nedan. Då skickas filen rakt till Organizer, och objekten tas från dina kopplingar i 4D. Planeringen i 4D-planering och dina justeringar där rörs inte.</p>
        <div class="os-src"></div>
        <label class="os-chk"><input type="checkbox" data-w="plan" /> <span><b>Tidplanen</b> – område › del › aktivitet</span></label>
        <label class="os-chk"><input type="checkbox" data-w="week" /> <span><b>Per vecka</b> – vecka › aktivitet (kopplade aktiviteter, i varje vecka de pågår)</span></label>
        <label class="os-chk"><input type="checkbox" data-w="month" /> <span><b>Per månad</b> – månad › aktivitet (kopplade aktiviteter, i varje månad de pågår)</span></label>
        <label class="os-chk"><input type="checkbox" data-w="status" /> <span><b>Per status</b> – Klar / Pågår / Försenad / Kommande i dag</span></label>
        <label class="os-chk os-auto"><input type="checkbox" class="os-autochk" /> <span>Uppdatera Organizer automatiskt efter varje import</span></label>
        <div class="os-msg"></div>
        <div class="os-last"></div>
      </div>
      <div class="os-foot"><input type="file" class="os-file" accept=".pp" hidden /><button type="button" class="os-fromfile" title="Läs en ny Powerproject-fil (.pp) och skicka den direkt till Organizer. Planeringen i 4D-planering rörs inte – dina justeringar där är kvar. Objekten tas från kopplingarna i 4D (samma aktiviteter känns igen som vid en import).">📂 Ny tidplan från fil (.pp)…</button><span class="os-sp"></span><button type="button" class="os-cancel">Stäng</button><button type="button" class="os-go primary">Synka nu</button></div>
    </div>`;
    document.body.appendChild(dlg);
    const q = c => dlg.querySelector(c);
    const close = () => dlg.classList.add("hidden");
    q(".os-x").onclick = close; q(".os-cancel").onclick = close;
    dlg.addEventListener("click", ev => { if (ev.target === dlg) close(); });
    document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !dlg.classList.contains("hidden")) close(); });
    dlg.querySelectorAll("[data-w]").forEach(c => c.onchange = () => { const p = tcosPrefs(); p.which[c.dataset.w] = c.checked; tcosSavePrefs(p); });
    q(".os-autochk").onchange = () => { const p = tcosPrefs(); p.auto = q(".os-autochk").checked; tcosSavePrefs(p); };
    q(".os-fromfile").onclick = () => { q(".os-file").value = ""; q(".os-file").click(); };
    q(".os-file").onchange = async () => {
      const f = q(".os-file").files && q(".os-file").files[0];
      if (!f) return;
      const msg = q(".os-msg"), btns = [q(".os-go"), q(".os-fromfile")];
      btns.forEach(b => b.disabled = true); msg.className = "os-msg"; msg.textContent = `Läser ${f.name}…`;
      try {
        const fr = await tcosRowsFromPpFile(f);
        msg.textContent = `${fr.name}: ${fr.total} aktiviteter, ${fr.coupled} med objekt från kopplingarna i 4D. Synkar till Organizer…`;
        const r = await tcosRun({ rows: fr.rows, srcKey: "pp" });
        const errs = r.results.reduce((s, x) => s + x.errors, 0);
        msg.className = "os-msg " + (errs ? "os-warn" : "os-ok");
        msg.innerHTML = `${tcosEsc(fr.name)} skickad till Organizer – ${fr.total} aktiviteter, ${fr.coupled} med objekt. Planeringen i 4D-planering är orörd.${errs ? ` ${errs} grupper gick inte att spara.<details><summary>Detaljer</summary><pre>${tcosEsc(r.log.join("\n"))}</pre></details>` : ""}`;
        q(".os-last").innerHTML = tcosResultHtml(r);
      } catch (e) {
        msg.className = "os-msg os-err";
        msg.innerHTML = `${tcosEsc(e.message)}${e.log ? `<details><summary>Vad som provades</summary><pre>${tcosEsc(e.log.join("\n"))}</pre></details>` : ""}`;
      } finally { btns.forEach(b => b.disabled = false); }
    };
    q(".os-go").onclick = async () => {
      const btn = q(".os-go"), msg = q(".os-msg");
      btn.disabled = true; msg.className = "os-msg"; msg.textContent = "Synkar till Organizer… (godkänn åtkomsten i Trimble Connect om den frågar)";
      try {
        const r = await tcosRun();
        const errs = r.results.reduce((s, x) => s + x.errors, 0);
        msg.className = "os-msg " + (errs ? "os-warn" : "os-ok");
        msg.innerHTML = errs ? `Klart, men ${errs} grupper gick inte att spara.<details><summary>Detaljer</summary><pre>${tcosEsc(r.log.join("\n"))}</pre></details>` : "Klart – öppna Organizer i Trimble Connect (uppdatera sidan om träden inte syns direkt).";
        q(".os-last").innerHTML = tcosResultHtml(r);
      } catch (e) {
        msg.className = "os-msg os-err";
        msg.innerHTML = `${tcosEsc(e.message)}${e.log ? `<details><summary>Vad som provades</summary><pre>${tcosEsc(e.log.join("\n"))}</pre></details>` : ""}`;
      } finally { btn.disabled = false; }
    };
  }
  const p = tcosPrefs();
  dlg.querySelectorAll("[data-w]").forEach(c => { c.checked = !!p.which[c.dataset.w]; });
  dlg.querySelector(".os-autochk").checked = !!p.auto;
  const list = typeof items !== "undefined" ? items : [];
  const acts = tcosActivities(list);
  dlg.querySelector(".os-src").innerHTML = `Planering: <b>${tcosEsc(tcosSrcName())}</b> · ${acts.length} aktiviteter, ${acts.filter(a => a.guids.length).length} med kopplade objekt`;
  dlg.querySelector(".os-msg").textContent = "";
  dlg.querySelector(".os-last").innerHTML = tcosResultHtml(p.last);
  dlg.classList.remove("hidden");
}

if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => {
  const b = document.getElementById("btnOrgSync");
  if (b) b.onclick = () => { const m = document.getElementById("listMenu"); if (m) m.classList.add("hidden"); openOrgSyncDialog(); };
  const b2 = document.getElementById("btnOrgSyncPp");
  if (b2) b2.onclick = () => openOrgSyncDialog();
});
if (typeof module !== "undefined") module.exports = { tcosBuildNodes, tcosActivities, tcosIsoWeek, tcOrganizerSyncPlan, tcosRowsFromFile };
