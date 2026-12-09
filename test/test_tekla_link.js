// Teklas kopplingar (tekla_items.json från Tekla-verktyget) i tidslinjen: reglaget "Tekla" färgar dem efter datum,
// rätt modell hittas via getObjects + convertToObjectIds, egna kopplingar går före, inget skrivs till plan_items.json.
const { chromium } = require('playwright');
const path = require('path');
const http = require('http');
const fs = require('fs');

const DOCS_DIR = path.join(__dirname, '..', 'docs');
const PORT = 8997;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const PID = 'test-project';
const A = '0aaaaaaaaaaaaaaaaaaaaa', B = '0bbbbbbbbbbbbbbbbbbbbb', C = '0ccccccccccccccccccccc', D = '0ddddddddddddddddddddd';

const store = new Map(); let n = 0;
const put = (f, c) => store.set(`projects/${PID}/${f}`, { content: JSON.stringify(c), sha: 's' + (++n) });
const base = { project_id: PID, area: 'Hus A', status: 'planerad', progress: 0, depends_on: [] };
put('plan_items.json', [{ ...base, id: 'egen', model_id: 'm1', object_id: A, object_name: 'Vägg', activity: 'Gjutning', start_date: '2026-10-01', end_date: '2026-10-10' }]);
put('plan_item_activities.json', []);
put('plan_item_comments.json', []);
const tekla = [
  { ...base, id: 'tekla-a', object_id: A, activity: 'a1 Tekla vägg', start_date: '2026-01-01', end_date: '2026-01-02', origin: 'tekla' }, // egen koppling går före
  { ...base, id: 'tekla-b', object_id: B, activity: 'a2 Pelare', start_date: '2026-10-01', end_date: '2026-10-20', progress: 30, origin: 'tekla' }, // m1, pågående
  { ...base, id: 'tekla-c', object_id: C, activity: 'a3 Balk', start_date: '2026-11-01', end_date: '2026-11-05', origin: 'tekla' },          // m2, planerad
  { ...base, id: 'tekla-d', object_id: D, activity: 'a4 Saknas', start_date: '2026-10-01', end_date: '2026-10-05', origin: 'tekla' },        // finns inte i någon modell
  { ...base, id: 'trasig', object_id: '123', activity: 'x', start_date: '2026-10-01', end_date: '2026-10-05' }                              // ogiltigt ID
];
put('tekla_items.json', tekla);
const planItemsFore = store.get(`projects/${PID}/plan_items.json`).content;

(async () => {
  const server = http.createServer((req, res) => fs.readFile(path.join(DOCS_DIR, req.url === '/' ? 'index.html' : req.url.split('?')[0]), (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(req.url.split('?')[0])] || 'application/octet-stream' }); res.end(data);
  })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await (await browser.newContext({ viewport: { width: 520, height: 1600 } })).newPage();
  require('./_reveal').autoReveal(page);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.addInitScript(() => {
    localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-test-modelctl', '1');
    localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' }));
  });
  // m1: runtime 1 = A, 2 = B; m2: runtime 3 = C. Saknade GUID ger fel i convertToObjectRuntimeIds (som i TC).
  await page.route('https://components.connect.trimble.com/**', r => r.fulfill({ contentType: 'application/javascript', body: `
    window.__states = []; window.__getObjects = 0;
    const MOD = { m1: { 1: '${A}', 2: '${B}' }, m2: { 3: '${C}' } };
    window.TrimbleConnectWorkspace = { connect: function(t, cb) { return Promise.resolve({
      project: { getProject: () => Promise.resolve({ id: '${PID}' }) },
      extension: { requestPermission: () => Promise.resolve('x') },
      markup: { addLineMarkups: a => Promise.resolve(a), removeMarkups: () => Promise.resolve(), getLineMarkups: () => Promise.resolve([]) },
      viewer: {
        getSelection: () => Promise.resolve([]),
        getObjects: () => { window.__getObjects++; return Promise.resolve(Object.keys(MOD).map(m => ({ modelId: m, objects: Object.keys(MOD[m]).map(id => ({ id: Number(id) })) }))); },
        convertToObjectIds: (m, r) => Promise.resolve(r.map(id => (MOD[m] || {})[id])),
        convertToObjectRuntimeIds: (m, ids) => { const inv = {}; Object.entries(MOD[m] || {}).forEach(([k, v]) => inv[v] = Number(k));
          return ids.every(g => inv[g] !== undefined) ? Promise.resolve(ids.map(g => inv[g])) : Promise.reject(new Error('saknas')); },
        setSelection: () => Promise.resolve(), setCamera: () => Promise.resolve(), getCamera: () => Promise.resolve({ position: { x: 0, y: 0, z: 10 } }),
        getObjectBoundingBoxes: (m, ids) => Promise.resolve([]), getObjectProperties: (m, ids) => Promise.resolve([]),
        setObjectState: (sel, st) => { window.__states.push({ sel, st }); return Promise.resolve(); }, getModels: () => Promise.resolve([]), toggleModel: () => Promise.resolve()
      } }); } };` }));
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('https://api.github.com/**', r => {
    const req = r.request(); const f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    const e = store.get(f);
    if (req.method() === 'GET') return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e.content).toString('base64'), sha: e.sha }) }) : r.fulfill({ status: 404, body: '{}' });
    const body = JSON.parse(req.postData() || '{}'); if (e && body.sha !== e.sha) return r.fulfill({ status: 409, body: '{}' });
    const sha = 's' + (++n); store.set(f, { content: Buffer.from(body.content || '', 'base64').toString(), sha });
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha } }) });
  });
  const fail = m => { throw new Error(m); };
  await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle' });
  if (!(await page.locator('#teklaSwitch').count())) fail('Reglaget Tekla saknas i tidslinjen');

  // Färgade runtime-id per modell i senaste körningen
  const colored = () => page.evaluate(() => {
    const out = {};
    for (const s of window.__states) if (s.st && s.st.color && s.st.color !== 'reset')
      for (const mo of s.sel.modelObjectIds) for (const id of mo.objectRuntimeIds) out[mo.modelId + ':' + id] = s.st.color;
    return out;
  });
  const run = d => page.evaluate(d => { window.__states = []; document.getElementById('timelineDate').value = d; return applyTimelineColors(); }, d);

  // 1) Av (standard): bara den egna kopplingen färgas
  await run('2026-10-05');
  let c = await colored();
  if (!c['m1:1']) fail('Den egna kopplingen ska färgas: ' + JSON.stringify(c));
  if (c['m1:2'] || c['m2:3']) fail('Med Tekla av ska Teklas objekt inte färgas: ' + JSON.stringify(c));
  console.log('OK: av som standard – bara egna kopplingar färgas');

  // 2) På: B (m1) och C (m2) färgas, A behåller den egna kopplingens färg
  await page.click('#teklaSwitch'); await page.waitForTimeout(400);
  const before = await page.evaluate(() => window.__getObjects);
  await run('2026-10-05');
  c = await colored();
  if (!c['m1:2']) fail('Teklas pågående objekt B i m1 ska färgas: ' + JSON.stringify(c));
  if (!c['m2:3']) fail('Teklas planerade objekt C i m2 ska färgas: ' + JSON.stringify(c));
  const farg = k => page.evaluate(k => hexToRgba({ ...DEFAULT_STATUS_COLORS, ...(settings.statusColors || {}) }[k], { ...DEFAULT_PHASE_OPACITIES, ...(settings.statusOpacities || {}) }[k]), k);
  // A: egen koppling 1–10/10 utan framdrift = försenad den 5/10 (Teklas rad för A är klar sedan januari och ska inte vinna)
  if (JSON.stringify(c['m1:1']) !== JSON.stringify(await farg('forsenad'))) fail('A ska ha den egna kopplingens status (försenad), inte Teklas (klar): ' + JSON.stringify(c['m1:1']));
  if (JSON.stringify(c['m1:2']) !== JSON.stringify(await farg('pagaende'))) fail('B ska vara pågående den 5/10: ' + JSON.stringify(c['m1:2']));
  if (JSON.stringify(c['m2:3']) !== JSON.stringify(await farg('planerad'))) fail('C ska vara planerad den 5/10: ' + JSON.stringify(c['m2:3']));
  const info = await page.evaluate(() => tkl.info);
  if (!/2 av 4/.test(info) || !/1 finns inte/.test(info) || !/1 är redan kopplade/.test(info)) fail('Sammanfattningen stämmer inte: ' + info);
  console.log('OK: på – Teklas objekt färgas i rätt modell, egna går före (' + info + ')');

  // 3) Modellkartan byggs inte om vid nästa datum (samma tända modeller)
  await run('2026-11-02');
  const after = await page.evaluate(() => window.__getObjects);
  if (after - before > 2) fail('Modellkartan ska återanvändas mellan datum, getObjects anropades ' + (after - before) + ' gånger');
  console.log('OK: modellkartan återanvänds');

  // 4) Inget skrivs till plan_items.json, reglaget sparas
  if (store.get(`projects/${PID}/plan_items.json`).content !== planItemsFore) fail('plan_items.json får inte ändras av Tekla-lagret');
  if ((await page.evaluate(() => localStorage.getItem('4dplan-tekla-on'))) !== '1') fail('Reglaget ska sparas lokalt');
  console.log('OK: plan_items.json orörd, reglaget sparas');

  // 5) Av igen: Teklas objekt återställs och färgas inte längre
  await page.evaluate(() => { window.__states = []; });
  await page.click('#teklaSwitch'); await page.waitForTimeout(400);
  const reset = await page.evaluate(() => window.__states.filter(s => s.st && s.st.color === 'reset').flatMap(s => s.sel.modelObjectIds.map(m => m.modelId + ':' + m.objectRuntimeIds.join(','))));
  if (!reset.includes('m1:2') || !reset.includes('m2:3')) fail('Teklas objekt ska återställas när reglaget slås av: ' + JSON.stringify(reset));
  await run('2026-10-05');
  c = await colored();
  if (c['m1:2'] || c['m2:3']) fail('Efter av ska Teklas objekt inte färgas: ' + JSON.stringify(c));
  console.log('OK: av igen – Teklas färger återställs');

  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  await browser.close(); server.close();
  console.log('Alla Tekla-test OK');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
