// Tidplanen till Organizer i TC (tc-organizer-sync.js, Victor 2026-12-16): träden byggs ur planeringen och skrivs
// mot ett låtsat Organizer-API – nya träd får typ/åtkomst från ett befintligt, omsynk flyttar/döper om, tar bort
// synkens egna grupper som försvunnit och rör aldrig Victors egna träd eller egna grupper.
const assert = require('assert');
global.tcOrgBase = async () => 'https://org/v1/';
global.tcOrgPaged = async (url, H, fetchFn) => { const r = await fetchFn(url, { headers: H }); if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; } const d = await r.json(); return d.items || []; };
const S = require('../docs/tc-organizer-sync.js');
const G = i => ('3' + String(i).padStart(21, 'B')).slice(0, 22);

const items = [
  { id: 'r1', sourceKey: 'PP A||1', area: 'PRODUKTION / 742A Krönlinje J', objectName: '742A Krönlinje J', startDate: '2026-12-14', endDate: '2026-12-23', status: 'pagaende', modelId: 'M', objectId: G(1) },
  { id: 'r2', sourceKey: 'PP A||1', area: 'PRODUKTION / 742A Krönlinje J', objectName: '742A Krönlinje J', startDate: '2026-12-14', endDate: '2026-12-23', status: 'pagaende', modelId: 'M', objectId: G(2) },
  { id: 'r3', sourceKey: 'PP A||2', area: 'PRODUKTION / 742B', objectName: 'Gjutning a/b', startDate: '2026-12-21', endDate: '2026-12-22', status: 'planerad', modelId: 'M', objectId: G(3) },
  { id: 'r4', sourceKey: 'PP A||3', area: 'PRODUKTION / 742B', objectName: 'Okopplad', startDate: '2027-01-05', endDate: '2027-01-06', status: 'planerad', modelId: null, objectId: 'excel-x' },
];

(async () => {
  // Bygget.
  const b = S.tcosBuildNodes(items);
  const names = b.plan.map(n => n.name);
  assert.deepStrictEqual(names.sort(), ['PRODUKTION', 'PRODUKTION/2026-12-14 → 12-23 · 742A Krönlinje J', 'PRODUKTION/742B', 'PRODUKTION/742B/2026-12-21 → 12-22 · Gjutning a∕b', 'PRODUKTION/742B/2027-01-05 → 01-06 · Okopplad'].sort());
  assert.deepStrictEqual(b.month.filter(n => /^\d{4}-\d{2} \w+$/.test(n.name)).map(n => n.name), ['2026-12 December', '2027-01 Januari']);
  assert.strictEqual(b.month.filter(n => n.name.includes('Krönlinje')).length, 1, 'bara i startmånaden');
  assert.ok(b.month.some(n => n.name.includes('Okopplad')), 'okopplade med');
  const kr = b.plan.find(n => n.name.endsWith('742A Krönlinje J'));
  assert.deepStrictEqual(kr.links, [`frn:entity:${G(1)}`, `frn:entity:${G(2)}`]);
  assert.ok(b.week.some(n => n.name.startsWith('2026 v51')) && b.week.some(n => n.name.startsWith('2026 v52')));
  assert.ok(b.week.some(n => n.name.includes('Okopplad')) && b.status.some(n => n.name.includes('Okopplad')), 'okopplade med i alla träd');
  assert.strictEqual(b.week.filter(n => n.name.includes('742A')).length, 2, 'Krönlinje i v51 och v52');
  assert.deepStrictEqual(b.status.filter(n => !n.ak).map(n => n.name).sort(), ['Kommande', 'Pågår']);
  assert.strictEqual(S.tcosIsoWeek(new Date('2027-01-01T00:00:00Z')).week, 53);
  assert.strictEqual(S.tcosIsoWeek(new Date('2026-12-16T00:00:00Z')).week, 51);
  // Stabila id:n: samma nyckel, annat namn/område → samma id.
  const moved = S.tcosBuildNodes([{ ...items[2], area: 'PRODUKTION / 742C', objectName: 'Gjutning' }], { which: { plan: true } });
  const idA = b.plan.find(n => n.name.includes('Gjutning a∕b')).id, idB = moved.plan.find(n => n.name.endsWith('· Gjutning')).id;
  assert.strictEqual(idA, idB);

  // Låtsat API.
  const db = { trees: [{ id: 'T1', name: 'Mina etapper', type: 'tc-org', description: '' }], nodes: { T1: [{ id: 'X', name: 'Etapp 1', links: [] }] }, calls: [] };
  let nextTree = 100;
  const json = (d, s = 200) => ({ ok: s < 300, status: s, json: async () => d, text: async () => JSON.stringify(d) });
  const fetchFn = async (url, o = {}) => {
    const m = o.method || 'GET'; db.calls.push(`${m} ${url}`);
    const body = o.body ? JSON.parse(o.body) : null;
    let r;
    if (m === 'GET' && /forests\/P1\/trees\?/.test(url)) return json({ items: db.trees.map(t => ({ ...t })) });
    if (m === 'GET' && /forests\/[^/]+\/trees\?/.test(url)) return json({}, 404);
    if (m === 'GET' && (r = url.match(/trees\/(\w+)\/policy$/))) return json({ statements: ['p-' + r[1]] });
    if (m === 'POST' && /forests\/P1\/trees$/.test(url)) { const t = { id: 'N' + nextTree++, ...body }; db.trees.push(t); db.nodes[t.id] = []; return json(t, 201); }
    if (m === 'GET' && (r = url.match(/trees\/(\w+)\/nodes\?/))) return json({ items: db.nodes[r[1]].map(n => ({ ...n })) });
    if (m === 'POST' && (r = url.match(/trees\/(\w+)\/changeset$/))) {
      const list = db.nodes[r[1]];
      body.nodes.forEach(c => { const i = list.findIndex(n => n.id === c.id); if (c.deleted) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) Object.assign(list[i], c); else list.push({ ...c }); });
      return json({ status: 'Done', itemCount: body.nodes.length, errorCount: 0 });
    }
    return json({}, 404);
  };
  const run = its => S.tcOrganizerSyncPlan('tok', { id: 'P1', location: 'europe' }, { items: its, srcKey: 'pp', srcName: 'Powerproject' }, fetchFn);
  const r1 = await run(items);
  assert.strictEqual(r1.results.length, 4);
  assert.ok(r1.results.every(x => x.created));
  const created = db.trees.filter(t => t.id.startsWith('N'));
  assert.deepStrictEqual(created.map(t => t.name), ['Tidplan – Powerproject', 'Tidplan per vecka – Powerproject', 'Tidplan per månad – Powerproject', 'Tidplan per status – Powerproject']);
  assert.ok(created.every(t => t.type === 'tc-org' && t.policy && t.policy.statements[0] === 'p-T1'), 'typ och åtkomst kopierade');
  const planTree = created[0];
  assert.strictEqual(db.nodes[planTree.id].length, 5);
  // Victor lägger till en egen grupp i det synkade trädet.
  db.nodes[planTree.id].push({ id: 'egen1', name: 'PRODUKTION/Min grupp', links: ['frn:entity:x'] });
  // Ny import: Gjutning flyttad och omdöpt, Okopplad borta.
  const r2 = await run([items[0], items[1], { ...items[2], area: 'PRODUKTION / 742C', objectName: 'Gjutning' }]);
  assert.ok(r2.results.every(x => !x.created), 'inga nya träd vid omsynk');
  assert.strictEqual(db.trees.length, 5);
  const pn = db.nodes[planTree.id].map(n => n.name).sort();
  assert.deepStrictEqual(pn, ['PRODUKTION', 'PRODUKTION/2026-12-14 → 12-23 · 742A Krönlinje J', 'PRODUKTION/742C', 'PRODUKTION/742C/2026-12-21 → 12-22 · Gjutning', 'PRODUKTION/Min grupp'].sort());
  assert.ok(db.nodes[planTree.id].find(n => n.id === idA).name === 'PRODUKTION/742C/2026-12-21 → 12-22 · Gjutning', 'samma grupp flyttad');
  assert.deepStrictEqual(db.nodes.T1, [{ id: 'X', name: 'Etapp 1', links: [] }], 'Victors eget träd orört');
  assert.ok(!db.calls.some(c => /trees\/T1\/(nodes|changeset)/.test(c) && !c.startsWith('GET')), 'inga skrivningar i T1');
  assert.strictEqual(r2.results[0].removed, 2);

  // Utan changeset: grupp för grupp.
  const db2calls = [];
  const fetch2 = async (url, o = {}) => { db2calls.push(`${o.method || 'GET'} ${url}`); if (/changeset$/.test(url)) return json({}, 404); if ((o.method || 'GET') !== 'GET' && /\/nodes(\/|$)/.test(url)) return json({}); return fetchFn(url, o); };
  const r3 = await S.tcOrganizerSyncPlan('tok', { id: 'P1' }, { items, srcKey: 'excel', srcName: 'Excel 4v', which: { plan: true } }, fetch2);
  assert.ok(r3.results[0].created && db2calls.filter(c => c.startsWith('POST') && /\/nodes$/.test(c)).length === 5, 'POST per grupp');
  // Ny tidplan från fil: objekten från kopplingarna i 4D, områden/namn/datum från filen.
  const parsed = [
    { sourceKey: 'PP A||1', area: 'PRODUKTION / 742A Ny', objectName: 'Nytt namn', activity: 'x', startDate: '2027-02-01', endDate: '2027-02-03', progress: 0 },
    { sourceKey: 'PP A||9', area: 'PRODUKTION / Ny del', objectName: 'Helt ny', activity: 'y', startDate: '2027-03-01', endDate: '2027-03-02', progress: 0 },
  ];
  const existing = [{ ...items[0], groupId: 'G1' }, { ...items[1], groupId: 'G1' }, items[3]];
  const match = new Map([[parsed[0], existing[0]]]);
  const fr = S.tcosRowsFromFile(parsed, existing, match, null);
  assert.strictEqual(fr.total, 2); assert.strictEqual(fr.coupled, 1);
  assert.deepStrictEqual(fr.rows.filter(r => r.modelId).map(r => r.objectId), [G(1), G(2)]);
  assert.ok(fr.rows.every(r => r.status === 'planerad'));
  const fb = S.tcosBuildNodes(fr.rows, { which: { plan: true } });
  assert.deepStrictEqual(fb.plan.find(n => n.name === 'PRODUKTION/742A Ny/2027-02-01 → 02-03 · Nytt namn').links.length, 2);
  // Samma grupp-id som när 4D-planeringen (group_id G1) synkas → omsynk flyttar i stället för att dubblera.
  const viaPlan = S.tcosBuildNodes([{ ...items[0], groupId: 'G1' }], { which: { plan: true } }).plan.find(n => n.links.length);
  assert.strictEqual(fb.plan.find(n => n.name.includes('Nytt namn')).id, viaPlan.id);
  // Kopplingar mellan träden: koppla i ett träd → alla träd; ta bort i ett → borta i alla; filen skriver inte över.
  {
    const db3 = { trees: [{ id: 'T1', name: 'Mina', type: 'tc-org' }], nodes: { T1: [] } };
    let nt = 1;
    const f3 = async (url, o = {}) => {
      const m = o.method || 'GET', body = o.body ? JSON.parse(o.body) : null; let r;
      if (m === 'GET' && /forests\/P1\/trees\?/.test(url)) return json({ items: db3.trees.map(t => ({ ...t })) });
      if (m === 'GET' && /forests\/[^/]+\/trees\?/.test(url)) return json({}, 404);
      if (m === 'GET' && /\/policy$/.test(url)) return json({}, 404);
      if (m === 'POST' && /forests\/P1\/trees$/.test(url)) { const t = { id: 'Z' + nt++, ...body }; db3.trees.push(t); db3.nodes[t.id] = []; return json(t, 201); }
      if (m === 'GET' && (r = url.match(/trees\/(\w+)\/nodes\?/))) return json({ items: db3.nodes[r[1]].map(n => ({ ...n, links: [...(n.links || [])] })) });
      if (m === 'POST' && (r = url.match(/trees\/(\w+)\/changeset$/))) { const list = db3.nodes[r[1]]; body.nodes.forEach(c => { const i = list.findIndex(n => n.id === c.id); if (c.deleted) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) Object.assign(list[i], c); else list.push({ links: [], ...c }); }); return json({ status: 'Done', errorCount: 0 }); }
      if (m === 'PATCH' && (r = url.match(/trees\/(\w+)\/nodes\/([^/?]+)$/))) { const n = db3.nodes[r[1]].find(x => x.id === decodeURIComponent(r[2])); if (body.add) n.links = [...new Set([...n.links, ...body.add])]; if (body.remove) n.links = n.links.filter(l => !body.remove.includes(l)); return json(n); }
      return json({}, 404);
    };
    const P = { id: 'P1' };
    const one = [items[0], items[1]]; // en aktivitet, två objekt, 14–23 dec
    const s1 = await S.tcOrganizerSyncPlan('t', P, { items: one, srcKey: 'pp', srcName: 'Powerproject' }, f3);
    const leavesOf = () => Object.values(db3.nodes).flat().filter(n => String(n.id).startsWith('nsv4d-') && n.links.some(l => l.startsWith('frn:')));
    assert.strictEqual(leavesOf().length, 5, 'plan + 2 veckor + månad + status');
    // Victor kopplar G(7) i veckoträdet och lägger något på en mapp.
    const wk = db3.nodes[s1.results[1].id].find(n => n.links.length); wk.links.push('frn:entity:' + G(7));
    const folder = db3.nodes[s1.results[0].id].find(n => n.name === 'PRODUKTION'); folder.links = ['egen'];
    const s2 = await S.tcOrganizerSyncLinks('t', P, s1.linkState, f3);
    assert.strictEqual(s2.changed, 4);
    assert.ok(leavesOf().every(n => n.links.includes('frn:entity:' + G(7))), 'G7 i alla träd');
    // Tar bort G(1) i statusträdet.
    const st = db3.nodes[s1.results[3].id].find(n => n.links.length); st.links = st.links.filter(l => !l.includes(G(1)));
    const s3 = await S.tcOrganizerSyncLinks('t', P, s2.linkState, f3);
    assert.ok(leavesOf().every(n => !n.links.some(l => l.includes(G(1)))), 'G1 borta i alla');
    // Ny fil: G7 kvar, G1 kommer inte tillbaka, mappens egna länk kvar.
    await S.tcOrganizerSyncPlan('t', P, { items: one, srcKey: 'pp', srcName: 'Powerproject', linkState: s3.linkState }, f3);
    assert.ok(leavesOf().filter(n => n.id.startsWith('nsv4d-')).every(n => n.links.includes('frn:entity:' + G(7)) && !n.links.some(l => l.includes(G(1)))));
    assert.deepStrictEqual(db3.nodes[s1.results[0].id].find(n => n.name === 'PRODUKTION').links, ['egen']);
    // Ny fil utan aktiviteten: kontrollen listar den (en rad, ihopslagen över träden) och avbryt ändrar inget.
    const before = JSON.stringify(db3.nodes);
    let asked = null;
    await assert.rejects(S.tcOrganizerSyncPlan('t', P, { items: [items[2]], srcKey: 'pp', srcName: 'Powerproject', linkState: s3.linkState, confirm: async l => { asked = l; return false; } }, f3), e => e.cancelled);
    assert.strictEqual(JSON.stringify(db3.nodes), before, 'inget ändrat vid avbryt');
    assert.ok(asked.some(g => g.name.endsWith('742A Krönlinje J') && g.links === 2 && g.trees.length === 4), JSON.stringify(asked));
    assert.ok(asked.some(g => g.name === 'PRODUKTION' && g.links === 1) === false, 'mappen PRODUKTION finns kvar i nya filen');
    await S.tcOrganizerSyncPlan('t', P, { items: [items[2]], srcKey: 'pp', srcName: 'Powerproject', linkState: s3.linkState, confirm: async () => true }, f3);
    assert.ok(!Object.values(db3.nodes).flat().some(n => n.name.includes('Krönlinje')));
  }
  console.log('OK test_tc_organizer_sync');
})().catch(e => { console.error(e); process.exit(1); });
