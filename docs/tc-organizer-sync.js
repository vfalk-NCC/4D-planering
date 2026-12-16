/* Tidplanen som Organizer-träd i Trimble Connect (Victor 2026-12-16: "få in hela min tidplan i organizer i TC per
   automatik så att jag kan lägga till organizer-grupperingar där").

   Bygger upp till fyra egna träd ur planeringen som visas (Excel eller Powerproject):
     – "Tidplan – Powerproject":  område > del > aktivitet (samma nivåer som tidplanen, området delas vid "/"),
     – "… per vecka":             vecka > aktivitet (aktiviteten ligger i varje vecka den pågår),
     – "… per månad":             månad > aktivitet (alla aktiviteter, i startmånaden),
     – "… per status":            Klar / Pågår / Försenad / Kommande / Pausad > aktivitet.
   Varje aktivitet blir en grupp med sina kopplade objekt, med start och slut först i namnet ("2027-01-12 → 01-30 · Hardox-montage", så att Organizer sorterar i tidsordning), (länkar "frn:entity:<IFC-id>", samma som Organizer själv).
   Alla aktiviteter är med i alla träd, även de utan objekt.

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
/* "2027-01-12 → 01-30" (samma år), "2026-12-20 → 2027-01-08" (över årsskiftet), "2027-01-12" (en dag). */
function tcosDatePrefix(a) {
  const s = /^\d{4}-\d{2}-\d{2}/.exec(String((a && a.start) || "")), e = /^\d{4}-\d{2}-\d{2}/.exec(String((a && (a.end || a.start)) || ""));
  if (!s) return "";
  if (!e || e[0] === s[0]) return s[0];
  return `${s[0]} → ${e[0].slice(0, 4) === s[0].slice(0, 4) ? e[0].slice(5) : e[0]}`;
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
      a = { key, area: it.area || "", name: it.objectName || it.activity || "Aktivitet", activity: it.activity || "", start: it.startDate || null, end: it.endDate || null, status: it.status || "planerad", progress: Number(it.progress) || 0, actualStart: it.actualStartDate || null, actualEnd: it.actualEndDate || null, contractor: it.contractor || null, guids: new Set() };
      map.set(key, a);
    }
    if (it.startDate && (!a.start || it.startDate < a.start)) a.start = it.startDate;
    if (it.endDate && (!a.end || it.endDate > a.end)) a.end = it.endDate;
    if (it.modelId && it.objectId) a.guids.add(String(it.objectId));
    if ((Number(it.progress) || 0) > a.progress) a.progress = Number(it.progress) || 0;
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
      // Datumet först (Victor 2026-12-16: "sorterat på datum också i organizern"): Organizer sorterar på namnet,
      // och "2027-01-12 → 01-30 · Hardox-montage" hamnar då i tidsordning utan numrering som måste göras om.
      const dt = act ? tcosDatePrefix(act) : "";
      if (dt) seg = `${dt} · ${seg}`;
      let name = parentPath ? `${parentPath}/${seg}` : seg;
      for (let n = 2; used.has(name.toLowerCase()) && used.get(name.toLowerCase()) !== id; n++) name = (parentPath ? `${parentPath}/` : "") + `${seg} (${n})`;
      used.set(name.toLowerCase(), id);
      nodes.set(id, { id, name, links: guids.map(g => "frn:entity:" + encodeURIComponent(g)), ...(act ? { ak: act.key } : {}) });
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
  // Alla aktiviteter i alla träd, även utan objekt (Victor 2026-12-16: "alla akt. ska vara med, även om det inte är länkar").
  const coupled = acts;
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
    // Månad › aktivitet (Victor 2026-12-16): ALLA aktiviteter (även okopplade), i den månad de börjar –
    // "börjar i mars och slutar i juni, då lägger du den i mars". "2026-12 December" sorteras rätt.
    const t = mkTree("month");
    acts.filter(a => a.start).sort((x, y) => String(x.start).localeCompare(String(y.start))).forEach(a => {
      const sm = /^(\d{4})-(\d{2})/.exec(a.start);
      if (!sm) return;
      const m = Number(sm[2]), mk = `${sm[1]}-${sm[2]}`, label = `${mk} ${TCOS_MONTHS[m - 1]}`;
      t.folder("m:" + mk, label);
      const segs = tcosSplitArea(a.area), tail = segs[segs.length - 1];
      const seg = tcosSeg(tail && tail.toLowerCase() !== String(a.name).trim().toLowerCase() ? `${a.name} – ${tail}` : a.name);
      t.leaf(a.key, label, seg, a.guids, a);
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
      startDate: p.startDate, endDate: p.endDate, progress: p.progress, actualStartDate: p.actualStartDate, actualEndDate: p.actualEndDate, contractor: p.contractor || (ex && ex.contractor) || null };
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
  month: { name: src => `Tidplan per månad – ${src}`, desc: "Tidplanen från Powerproject per månad: varje aktivitet ligger i den månad den börjar." },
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
/* Trädets befintliga grupper, med länkarna (även utlagda länklistor, linksUrl). */
async function tcosReadNodes(ctx, tree) {
  const { base, H, forest, log, fetchFn } = ctx;
  const tUrl = `${base}forests/${encodeURIComponent(forest)}/trees/${encodeURIComponent(tree.id)}`;
  let nodes = [];
  try { nodes = (await tcOrgPaged(`${tUrl}/nodes?top=500`, { Authorization: H.Authorization }, fetchFn)).filter(n => !n.deleted); }
  catch (e) { log.push(`Trädet ${tree.name}: grupperna gick inte att läsa (${e.status || e.message}).`); const x = new Error(`Trädet "${tree.name}" gick inte att läsa – inget ändrades.`); x.log = log; throw x; }
  for (const n of nodes) {
    if (Array.isArray(n.links) || !n.linksUrl || !String(n.id).startsWith(TCOS_PREFIX)) continue;
    try { let r = await fetchFn(n.linksUrl); if (r.status === 401 || r.status === 403) r = await fetchFn(n.linksUrl, { headers: { Authorization: H.Authorization } }); const d = r.ok ? await r.json() : null; n.links = Array.isArray(d) ? d : (d && (d.links || d.items)) || []; }
    catch (e) { n.links = null; } // okänt: rörs inte
  }
  return nodes;
}

/* Kopplingarna synkas mellan träden (Victor 2026-12-16: "så att jag inte behöver koppla samma aktivitet fyra gånger").
   En aktivitet finns som grupp i flera träd (tidplan, vecka, månad, status). Det som lagts till i NÅGON av dem
   sedan förra synken läggs in i alla, och det som tagits bort ur någon tas bort ur alla. state = förra synkens
   läge per aktivitet: { k, l: [länkar], x: [bortplockade], n: [grupp-id], t: [träd-id] }. existing = Map(grupp-id → grupp med links).
   Svar: Map(aktivitet → slutliga länkar). fourD = Map(aktivitet → länkar från kopplingarna i 4D). */
function tcosMergeLinks(keysToIds, existing, state, fourD) {
  const prev = new Map((state || []).map(x => [x.k, x]));
  const out = new Map(), sups = new Map();
  keysToIds.forEach((ids, key) => {
    const pe = prev.get(key), prevL = new Set(pe ? pe.l || [] : []), prevIds = new Set(pe ? pe.n || [] : []);
    const added = new Set(), removed = new Set();
    new Set([...ids, ...prevIds]).forEach(id => {
      const n = existing.get(id);
      if (!n || !Array.isArray(n.links)) return;
      const L = new Set(n.links);
      if (pe && prevIds.has(id)) { L.forEach(l => { if (!prevL.has(l)) added.add(l); }); prevL.forEach(l => { if (!L.has(l)) removed.add(l); }); }
      else L.forEach(l => added.add(l)); // första gången: allt som finns räknas
    });
    // Bortplockat i Organizer kommer inte tillbaka från 4D-kopplingarna vid nästa fil (x = bortplockade).
    const sup = new Set(pe ? pe.x || [] : []);
    removed.forEach(l => sup.add(l)); added.forEach(l => sup.delete(l));
    const fin = new Set([...prevL, ...added, ...[...(fourD && fourD.get(key) || [])].filter(l => !sup.has(l))]);
    removed.forEach(l => { if (!added.has(l)) fin.delete(l); });
    out.set(key, [...fin].sort());
    sups.set(key, [...sup].sort());
  });
  out.sup = sups;
  return out;
}

/* Egna undergrupper i synkens träd (Victor 2026-12-16: "Jag vill inte att det raderas i organizern om jag skapar
   undergrupper i tidplaneplaneringen via organizern … då ska den ligga kvar jämt"):
   – en av synkens grupper som inte längre finns i filen tas INTE bort om någon egen grupp ligger under den
     (namnet börjar med dess sökväg + "/" eller parentId pekar på den) – den och dess föräldrar får ligga kvar,
   – när en av synkens grupper byter namn (datum, område, namn) flyttas de egna grupperna under den med, så att de
     hamnar under den nya sökvägen. Egna grupper tas aldrig bort.
   existing = trädets grupper nu, nodes = synkens nya grupper. Svar: { stale (tas bort), kept (behålls), moves }. */
function tcosOwnPlan(existing, nodes) {
  const want = new Map(nodes.map(n => [n.id, n]));
  const own = existing.filter(n => !String(n.id).startsWith(TCOS_PREFIX));
  const byId = new Map(existing.map(n => [n.id, n]));
  const staleAll = existing.filter(n => String(n.id).startsWith(TCOS_PREFIX) && !want.has(n.id));
  const keep = new Set();
  const protect = n => {
    for (let x = n, g = 0; x && g < 50; g++) {
      if (String(x.id).startsWith(TCOS_PREFIX) && !want.has(x.id)) keep.add(x.id);
      x = x.parentId ? byId.get(x.parentId) : null;
    }
    const name = String(n.name || "");
    staleAll.forEach(st => { if (name.startsWith(String(st.name) + "/")) keep.add(st.id); });
  };
  own.forEach(protect);
  // Omdöpta grupper: gammal sökväg → ny (längsta först, så att den närmaste föräldern vinner).
  const ren = existing.filter(n => want.has(n.id) && n.name && want.get(n.id).name !== n.name).map(n => [String(n.name), want.get(n.id).name]).sort((a, b) => b[0].length - a[0].length);
  const moves = [];
  if (ren.length) own.forEach(n => {
    const name = String(n.name || "");
    const hit = ren.find(([o]) => name.startsWith(o + "/"));
    if (hit) moves.push({ id: n.id, name: hit[1] + name.slice(hit[0].length) });
  });
  return { stale: staleAll.filter(n => !keep.has(n.id)), kept: staleAll.filter(n => keep.has(n.id)), moves };
}

/* Aktivitetsgrupper med länkar som en ny fil skulle ta bort: [{ name, links, trees }], en rad per aktivitet
   (grupperna för samma aktivitet i olika träd slås ihop med hjälp av förra synkens läge). */
function tcosLostGroups(perTree, state) {
  const keyOfId = new Map();
  (state || []).forEach(x => (x.n || []).forEach(id => keyOfId.set(id, x.k)));
  const byKey = new Map(), order = { plan: 0, month: 1, week: 2, status: 3 };
  perTree.forEach(({ kind, nodes, want, kept }) => nodes.forEach(n => {
    if (!String(n.id).startsWith(TCOS_PREFIX) || want.has(n.id) || (kept && kept.has(n.id)) || !Array.isArray(n.links) || !n.links.length) return;
    if (!String(n.id).startsWith(TCOS_PREFIX + kind + "-")) return;
    const k = keyOfId.get(n.id) || n.name;
    if (!byKey.has(k)) byKey.set(k, { name: "", rank: 9, links: new Set(), trees: new Set() });
    const g = byKey.get(k);
    n.links.forEach(l => g.links.add(l)); g.trees.add(kind);
    // Namnet: helst från tidplansträdet (hela sökvägen), annars sista nivån.
    const r = order[kind] ?? 9;
    if (r < g.rank) { g.rank = r; g.name = kind === "plan" ? n.name : String(n.name).split("/").pop(); }
  }));
  return [...byKey.values()].map(g => ({ name: g.name, links: g.links.size, trees: [...g.trees] })).sort((a, b) => b.links - a.links);
}

async function tcosSyncTree(ctx, kind, nodes, tree, created, existing) {
  const { base, H, forest, log, fetchFn } = ctx;
  const tUrl = `${base}forests/${encodeURIComponent(forest)}/trees/${encodeURIComponent(tree.id)}`;
  const exist = new Map(existing.map(n => [n.id, n]));
  const want = new Set(nodes.map(n => n.id));
  const own = tcosOwnPlan(existing, nodes), stale = own.stale;
  if (own.kept.length) log.push(`Trädet "${tree.name}": ${own.kept.length} grupper som inte finns i filen ligger kvar, eftersom dina egna grupper ligger under dem.`);
  const stats = { tree: tree.name || TCOS_TREE_META[kind].name(ctx.srcName), id: tree.id, created, added: 0, updated: 0, removed: 0, errors: 0, links: 0 };
  nodes.forEach(n => { if (exist.has(n.id)) stats.updated++; else stats.added++; stats.links += n.links.length; });
  stats.removed = stale.length;
  // Mapparna (område, vecka, månad, status) skickas utan länkar, så att objekt Victor lagt direkt på en mapp i Organizer blir kvar.
  const body = n => n.ak ? { id: n.id, name: n.name, links: n.links } : { id: n.id, name: n.name };
  // Egna undergrupper flyttas med när föräldern byter namn (bara namnet ändras – deras länkar rörs inte).
  const changes = [...nodes.map(body), ...own.moves, ...stale.map(n => ({ id: n.id, deleted: true }))];
  stats.moved = own.moves.length; stats.kept = own.kept.length;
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
        ? await fetchFn(`${tUrl}/nodes`, { method: "POST", headers: H, body: JSON.stringify(body(n)) })
        : await fetchFn(`${tUrl}/nodes/${encodeURIComponent(n.id)}`, { method: "PATCH", headers: H, body: JSON.stringify((({ id, ...b }) => b)(body(n))) });
      if (!res.ok) { stats.errors++; if (stats.errors === 1) log.push(`Trädet "${stats.tree}": gruppen "${n.name}" svarade ${res.status}.`); if (res.status === 401 || res.status === 403) throw await tcosFail(res, `Trädet "${stats.tree}"`); }
    }
    for (const m of own.moves) {
      const res = await fetchFn(`${tUrl}/nodes/${encodeURIComponent(m.id)}`, { method: "PATCH", headers: H, body: JSON.stringify({ name: m.name }) });
      if (!res.ok) stats.errors++;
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
  const built = tcosBuildNodes(req.items, { which: req.which, linked: new Set((req.linkState || []).filter(x => x.l && x.l.length).map(x => x.k)) });
  const ctx = { base, H, forest, trees, srcKey: req.srcKey || "plan", srcName: req.srcName || "4D-planering", log, fetchFn };
  const kinds = ["plan", "week", "month", "status"].filter(k => built[k]);
  // Alla träd först (skapa/hitta och läs grupperna med länkar), så att kopplingarna kan synkas mellan dem.
  const tr = {}, existing = new Map();
  for (const kind of kinds) {
    const { tree, created } = await tcosEnsureTree(ctx, kind);
    const nodes = created ? [] : await tcosReadNodes(ctx, tree);
    nodes.forEach(n => existing.set(n.id, n));
    tr[kind] = { tree, created, nodes };
  }
  // Aktivitet → dess grupper i alla träd, och länkarna från 4D-kopplingarna.
  const keysToIds = new Map(), fourD = new Map(), treeOf = new Map();
  kinds.forEach(kind => built[kind].forEach(n => {
    if (!n.ak) return;
    if (!keysToIds.has(n.ak)) { keysToIds.set(n.ak, []); fourD.set(n.ak, new Set()); }
    keysToIds.get(n.ak).push(n.id); treeOf.set(n.id, tr[kind].tree.id);
    n.links.forEach(l => fourD.get(n.ak).add(l));
  }));
  const merged = tcosMergeLinks(keysToIds, existing, req.linkState, fourD);
  kinds.forEach(kind => built[kind].forEach(n => { if (n.ak) n.links = merged.get(n.ak); }));
  // Kontroll före skrivningen (Victor 2026-12-16: "så får jag konfirmera"): synkens egna aktivitetsgrupper med länkar
  // som inte finns i den nya filen skulle tas bort – visa dem och låt Victor avbryta.
  const lost = tcosLostGroups(kinds.map(k => ({ kind: k, nodes: tr[k].nodes, want: new Set(built[k].map(n => n.id)), kept: new Set(tcosOwnPlan(tr[k].nodes, built[k]).kept.map(n => n.id)) })), req.linkState);
  if (lost.length && req.confirm && !(await req.confirm(lost))) { const e = new Error("Avbrutet – inget ändrades i Organizer."); e.cancelled = true; e.log = log; throw e; }
  const results = [];
  for (const kind of kinds) results.push({ kind, ...(await tcosSyncTree(ctx, kind, built[kind], tr[kind].tree, tr[kind].created, tr[kind].nodes)) });
  // Aktivitetens uppgifter följer med (för aktivitetskortet när man markerar ett objekt i TC, tc-organizer-card.js).
  const info = new Map(tcosActivities(req.items).map(a => [a.key, { name: a.name, area: a.area, s: a.start, e: a.end, p: a.progress, as: a.actualStart, ae: a.actualEnd, c: a.contractor }]));
  const linkState = [...keysToIds.entries()].map(([k, ids]) => ({ k, l: merged.get(k), x: merged.sup.get(k), n: ids, t: ids.map(id => treeOf.get(id)), a: info.get(k) }));
  return { forest, results, log, linkState, at: new Date().toISOString() };
}

/* ---- Dialogen i 4D-planering (⋯-menyn i listan: "Synka tidplanen till Organizer i TC…"). ---- */
const tcosPrefKey = () => "4dplan-orgsync-" + (typeof projectId !== "undefined" ? projectId : "") + "-pp";
function tcosPrefs() {
  try { const p = JSON.parse(localStorage.getItem(tcosPrefKey()) || "null"); if (p && p.which) { if (p.which.month === undefined) p.which.month = true; return p; } } catch (e) { /* standard */ }
  return { which: { plan: true, week: true, month: true, status: true }, auto: false, last: null };
}
function tcosSavePrefs(p) { try { localStorage.setItem(tcosPrefKey(), JSON.stringify(p)); } catch (e) { /* bara minnet */ } }
const tcosEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function tcosResultHtml(r) {
  if (!r) return "";
  const when = r.at ? new Date(r.at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";
  const rows = (r.results || []).map(x => `<li><b>${tcosEsc(x.tree)}</b>${x.created ? " <span class=\"os-new\">nytt</span>" : ""}: ${x.added} nya, ${x.updated} uppdaterade${x.removed ? `, ${x.removed} borttagna` : ""}${x.moved ? `, ${x.moved} egna flyttade med` : ""}${x.kept ? `, ${x.kept} kvar för dina egna grupper` : ""} · ${x.links} objektlänkar${x.errors ? ` · <span class="os-err">${x.errors} fel</span>` : ""}</li>`).join("");
  return `<div class="os-res"><div>Senaste synk ${tcosEsc(when)}</div><ul>${rows}</ul></div>`;
}

/* Bara kopplingarna mellan träden, utan ny fil (knappen "Synka kopplingar mellan träden"): läser de grupper som
   förra synken skapade och lägger till/tar bort länkar med PATCH { add } / { remove } där de skiljer sig. */
async function tcOrganizerSyncLinks(tokenVal, project, state, fetchFn = fetch) {
  if (!state || !state.length) throw new Error("Skicka en Powerproject-fil till Organizer först – sedan kan kopplingarna synkas mellan träden.");
  const log = [];
  const base = await tcOrgBase(tokenVal, project, log, fetchFn);
  const H = { Authorization: `Bearer ${tokenVal}`, "Content-Type": "application/json" };
  const { forest, trees } = await tcosFindForest(base, { Authorization: H.Authorization }, project, log, fetchFn);
  const ctx = { base, H, forest, log, fetchFn };
  const treeIds = [...new Set(state.flatMap(x => x.t || []))].filter(id => trees.some(t => t.id === id && !t.deleted));
  const existing = new Map();
  for (const id of treeIds) (await tcosReadNodes(ctx, trees.find(t => t.id === id))).forEach(n => existing.set(n.id, { ...n, treeId: id }));
  const keysToIds = new Map(state.map(x => [x.k, (x.n || []).filter(id => existing.has(id))]));
  const merged = tcosMergeLinks(keysToIds, existing, state, null);
  let changed = 0, addedN = 0, removedN = 0, errors = 0;
  for (const [k, ids] of keysToIds) {
    const want = new Set(merged.get(k));
    for (const id of ids) {
      const n = existing.get(id);
      if (!n || !Array.isArray(n.links)) continue;
      const have = new Set(n.links), add = [...want].filter(l => !have.has(l)), remove = [...have].filter(l => !want.has(l));
      if (!add.length && !remove.length) continue;
      const url = `${base}forests/${encodeURIComponent(forest)}/trees/${encodeURIComponent(n.treeId)}/nodes/${encodeURIComponent(id)}`;
      for (const [key, list] of [["add", add], ["remove", remove]]) {
        for (let i = 0; i < list.length; i += 500) {
          const res = await fetchFn(url, { method: "PATCH", headers: H, body: JSON.stringify({ [key]: list.slice(i, i + 500) }) });
          if (!res.ok) { errors++; if (errors === 1) log.push(`Gruppen "${n.name}" svarade ${res.status}.`); if (res.status === 401 || res.status === 403) throw await tcosFail(res, `Gruppen "${n.name}"`); }
        }
      }
      changed++; addedN += add.length; removedN += remove.length;
    }
  }
  const linkState = state.map(x => ({ ...x, l: merged.get(x.k) || x.l, x: merged.sup.get(x.k) || x.x || [] }));
  return { changed, added: addedN, removed: removedN, errors, log, linkState, at: new Date().toISOString() };
}

/* Förra synkens läge per aktivitet sparas i 4D-data (pp/tc_organizer_links.json), så att det fungerar från alla datorer. */
const tcosStatePath = () => `projects/${encodeURIComponent(projectId)}/pp/tc_organizer_links.json`;
async function tcosLoadState() {
  if (typeof ghReadJSON !== "function" || typeof settings === "undefined" || !settings.githubToken) return [];
  try { return await ghReadJSON(settings.githubToken, tcosStatePath(), { fresh: true }); } catch (e) { return []; }
}
async function tcosSaveState(st) {
  if (typeof ghWriteJSON !== "function" || typeof settings === "undefined" || !settings.githubToken) return;
  try { await ghWriteJSON(settings.githubToken, tcosStatePath(), () => st, "Organizer: kopplingar per aktivitet"); } catch (e) { console.warn("Kunde inte spara Organizer-läget", e); }
}

async function tcosRun(opts = {}) {
  const prefs = tcosPrefs();
  const which = opts.which || prefs.which;
  if (!which.plan && !which.week && !which.month && !which.status) throw new Error("Välj minst ett träd.");
  // Bara från en Powerproject-fil (Victor 2026-12-16: "Jag ska inte kunna synka mellan min tidplan i tc och organizer,
  // endast från importerad Powerproject") – planeringen i 4D-planering skickas aldrig.
  const list = opts.rows || [];
  if (!list.length) throw new Error("Filen innehöll inga aktiviteter.");
  const token = await tcAccessToken();
  const project = await API.project.getProject();
  const srcKey = opts.srcKey || (planSource === "pp" ? "pp" : "excel");
  const linkState = await tcosLoadState();
  const r = await tcOrganizerSyncPlan(token, project, { items: list, srcKey, srcName: srcKey === "pp" ? "Powerproject" : "Excel 4v", which, linkState, confirm: opts.confirm }); 
  await tcosSaveState(r.linkState);
  if (typeof tcocState !== "undefined") tcocState = null;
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
  const parsed = ppToParsedItems(pp, { groups: groups.size ? groups : new Set(pp.groups.map(g => g.id)), areaOff: new Set(saved.offAreas || []), areaLib, contractorLib: saved.contr ? (pp.libs.find(l => l.name === saved.contr) || {}).id || null : null, resources: false });
  let existing = [];
  if (typeof planSource !== "undefined" && planSource === "pp" && typeof items !== "undefined" && items.length) existing = items;
  else if (typeof ghReadJSON === "function" && typeof settings !== "undefined" && settings.githubToken) {
    try { existing = (await ghReadJSON(settings.githubToken, `projects/${encodeURIComponent(projectId)}/pp/plan_items.json`)).map(fromRowStored); } catch (e) { existing = []; }
  }
  const match = typeof ppMatchExisting === "function" ? ppMatchExisting(parsed, existing) : new Map();
  const phase = typeof computeItemPhase === "function" ? it => computeItemPhase(it, new Date().toISOString().slice(0, 10)) : null;
  return { ...tcosRowsFromFile(parsed, existing, match, phase), name: pp.project.name || file.name };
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
        <p class="hint">Välj Powerproject-filen (.pp). Bara aktiviteterna i filen läggs in i Organizer – träden nollställs och byggs upp på nytt efter filen vid varje import. Objekten tas från dina kopplingar i 4D-planering, men planeringen där (och dina justeringar) rörs inte och skickas aldrig till Organizer. Dina egna träd i Organizer rörs aldrig.</p>
        <p class="hint"><b>Koppla bara en gång:</b> objekt du lägger till eller tar bort i en aktivitet i Organizer – i vilket av träden som helst – förs över till samma aktivitet i de andra träden när du trycker <i>↔ Synka kopplingar</i> (och vid varje ny fil). De skrivs aldrig över av filen.</p>
        <label class="os-chk"><input type="checkbox" data-w="plan" /> <span><b>Tidplanen</b> – område › del › aktivitet</span></label>
        <label class="os-chk"><input type="checkbox" data-w="week" /> <span><b>Per vecka</b> – vecka › aktivitet (alla aktiviteter, i varje vecka de pågår)</span></label>
        <label class="os-chk"><input type="checkbox" data-w="month" /> <span><b>Per månad</b> – månad › aktivitet (alla aktiviteter, i den månad de börjar)</span></label>
        <label class="os-chk"><input type="checkbox" data-w="status" /> <span><b>Per status</b> – Klar / Pågår / Försenad / Kommande i dag</span></label>
        <label class="os-chk os-auto"><input type="checkbox" class="os-quick" /> <span><b>Snabbcheck i 3D</b> – klicka på ett kopplat objekt i TC så visas aktivitet, status, framdrift och datum vid klickpunkten</span></label>
        <div class="os-msg"></div>
        <div class="os-last"></div>
      </div>
      <div class="os-foot"><input type="file" class="os-file" accept=".pp" hidden /><button type="button" class="os-fromfile primary" title="Läs en ny Powerproject-fil (.pp) och skicka den direkt till Organizer. Planeringen i 4D-planering rörs inte – dina justeringar där är kvar. Objekten tas från kopplingarna i 4D (samma aktiviteter känns igen som vid en import).">📂 Skicka .pp-fil…</button><button type="button" class="os-links" title="Det du kopplat eller tagit bort i en aktivitetsgrupp i Organizer (i något av träden) läggs in i samma aktivitet i de andra träden. Görs också automatiskt vid varje ny fil.">↔ Synka kopplingar</button><span class="os-sp"></span><button type="button" class="os-cancel">Stäng</button></div>
    </div>`;
    document.body.appendChild(dlg);
    const q = c => dlg.querySelector(c);
    const close = () => dlg.classList.add("hidden");
    q(".os-x").onclick = close; q(".os-cancel").onclick = close;
    dlg.addEventListener("click", ev => { if (ev.target === dlg) close(); });
    document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !dlg.classList.contains("hidden")) close(); });
    dlg.querySelectorAll("[data-w]").forEach(c => c.onchange = () => { const p = tcosPrefs(); p.which[c.dataset.w] = c.checked; tcosSavePrefs(p); });
    q(".os-quick").onchange = () => { if (typeof tcocSetOn === "function") tcocSetOn(q(".os-quick").checked); };
    q(".os-links").onclick = async () => {
      const msg = q(".os-msg"), btns = [q(".os-fromfile"), q(".os-links")];
      btns.forEach(b => b.disabled = true); msg.className = "os-msg"; msg.textContent = "Synkar kopplingarna mellan träden…";
      try {
        const st = await tcosLoadState();
        const r = await tcOrganizerSyncLinks(await tcAccessToken(), await API.project.getProject(), st);
        await tcosSaveState(r.linkState); if (typeof tcocState !== "undefined") tcocState = null;
        msg.className = "os-msg " + (r.errors ? "os-warn" : "os-ok");
        msg.innerHTML = r.changed ? `Klart – ${r.changed} grupper uppdaterade (${r.added} objekt tillagda, ${r.removed} borttagna).${r.errors ? ` ${r.errors} gick inte att spara.` : ""}` : "Klart – kopplingarna var redan lika i alla träd.";
      } catch (e) {
        msg.className = "os-msg " + (e.cancelled ? "" : "os-err");
        msg.innerHTML = `${tcosEsc(e.message)}${e.log && !e.cancelled ? `<details><summary>Vad som provades</summary><pre>${tcosEsc(e.log.join("\n"))}</pre></details>` : ""}`;
      } finally { btns.forEach(b => b.disabled = false); }
    };
    q(".os-fromfile").onclick = () => { q(".os-file").value = ""; q(".os-file").click(); };
    q(".os-file").onchange = async () => {
      const f = q(".os-file").files && q(".os-file").files[0];
      if (!f) return;
      const msg = q(".os-msg"), btns = [q(".os-fromfile"), q(".os-links")];
      btns.forEach(b => b.disabled = true); msg.className = "os-msg"; msg.textContent = `Läser ${f.name}…`;
      try {
        const fr = await tcosRowsFromPpFile(f);
        msg.textContent = `${fr.name}: ${fr.total} aktiviteter, ${fr.coupled} med objekt från kopplingarna i 4D. Synkar till Organizer…`;
        const r = await tcosRun({ rows: fr.rows, srcKey: "pp", confirm: async lost => {
          const tot = lost.reduce((a, g) => a + g.links, 0);
          const rows = lost.slice(0, 15).map(g => `• ${g.name} – ${g.links} objekt`).join("\n") + (lost.length > 15 ? `\n… och ${lost.length - 15} till` : "");
          msg.textContent = "Väntar på ditt svar…";
          const ok = typeof uiConfirm === "function"
            ? await uiConfirm(`${lost.length} aktiviteter med kopplade objekt försvinner ur Organizer\n\nDe finns inte (eller känns inte igen) i ${f.name}, så deras grupper tas bort tillsammans med ${tot} objektlänkar:\n\n${rows}\n\nFortsätta ändå? Avbryter du ändras ingenting i Organizer.`, { ok: "Importera ändå", danger: true })
            : confirm(`${lost.length} aktiviteter med ${tot} objektlänkar försvinner ur Organizer:\n\n${rows}\n\nFortsätta ändå?`);
          msg.textContent = ok ? "Synkar till Organizer…" : "";
          return ok;
        } });
        const errs = r.results.reduce((s, x) => s + x.errors, 0);
        msg.className = "os-msg " + (errs ? "os-warn" : "os-ok");
        msg.innerHTML = `${tcosEsc(fr.name)} skickad till Organizer – ${fr.total} aktiviteter, ${fr.coupled} med objekt. Planeringen i 4D-planering är orörd.${errs ? ` ${errs} grupper gick inte att spara.<details><summary>Detaljer</summary><pre>${tcosEsc(r.log.join("\n"))}</pre></details>` : ""}`;
        q(".os-last").innerHTML = tcosResultHtml(r);
      } catch (e) {
        msg.className = "os-msg " + (e.cancelled ? "" : "os-err");
        msg.innerHTML = `${tcosEsc(e.message)}${e.log && !e.cancelled ? `<details><summary>Vad som provades</summary><pre>${tcosEsc(e.log.join("\n"))}</pre></details>` : ""}`;
      } finally { btns.forEach(b => b.disabled = false); }
    };
  }
  const p = tcosPrefs();
  dlg.querySelectorAll("[data-w]").forEach(c => { c.checked = !!p.which[c.dataset.w]; });
  dlg.querySelector(".os-quick").checked = typeof tcocOn === "function" ? tcocOn() : true;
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
if (typeof module !== "undefined") module.exports = { tcosOwnPlan, tcosLostGroups, tcosBuildNodes, tcosActivities, tcosIsoWeek, tcOrganizerSyncPlan, tcosRowsFromFile, tcosMergeLinks, tcOrganizerSyncLinks };
