// Funktionstest: Placera i 3D – bibliotek, tryck i modellen (viewer.onPicked), justera mått/
// vridning/rikta mot kant, staket längs punkter, få linjer i förhandsvisningen, ångra, sparning i
// plan_placements.json (utan att röra andra filer), 4D-koppling och IFC med fasta id:n.
const { chromium } = require('playwright');
const path = require('path');
const http = require('http');
const fs = require('fs');

const DOCS_DIR = path.join(__dirname, '..', 'docs');
const PORT = 8971;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const PID = 'test-project';

const store = new Map(); let n = 0;
const put = (f, c) => store.set(`projects/${PID}/${f}`, { content: JSON.stringify(c), sha: 's' + (++n) });
const get = f => { const e = store.get(`projects/${PID}/${f}`); return e ? JSON.parse(e.content) : null; };
const base = { project_id: PID, area: 'Sektionsfickor', contractor: 'NCC', status: 'planerad', progress: 0, depends_on: [] };
put('plan_items.json', [
  { ...base, id: 'a', model_id: 'm1', object_id: '10', object_name: 'Borrning', activity: 'Borrning', start_date: '2026-06-01', end_date: '2026-06-10' },
  { ...base, status: 'klar', id: 'f', model_id: null, object_id: 'excel-f', object_name: 'Fyllning Del 1', activity: 'Fyllning', start_date: '2026-01-02', end_date: '2026-01-13' },
]);
put('plan_item_activities.json', []); put('plan_item_comments.json', []);

(async () => {
  const server = http.createServer((req, res) => fs.readFile(path.join(DOCS_DIR, req.url === '/' ? 'index.html' : req.url.split('?')[0]), (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(req.url.split('?')[0])] || 'application/octet-stream' }); res.end(data);
  })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: { width: 520, height: 1400 } });
  require('./_reveal').autoReveal(page);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.addInitScript(() => { 
    localStorage.setItem('4dplan-unlocked', '1');
    localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' }));
  });
  await page.route('https://components.connect.trimble.com/**', r => r.fulfill({ contentType: 'application/javascript', body: `
    window.__markups = new Map(); window.__nextId = 1; window.__camera = null; window.__toggled = [];
    window.__noIds = false;
    const addLines = arr => Promise.resolve(arr.map(m => { const id = window.__nextId++; window.__markups.set(id, { type: 'line', ...m, id }); return window.__noIds ? { ...m } : { ...m, id }; }));
    window.TrimbleConnectWorkspace = { connect: function(t, cb) { window.__cb = cb; return Promise.resolve({
      project: { getProject: () => Promise.resolve({ id: '${PID}' }) },
      extension: { requestPermission: () => Promise.resolve('x') },
      markup: {
        addLineMarkups: addLines,
        getLineMarkups: () => Promise.resolve([...window.__markups.values()]),
        removeMarkups: ids => { (ids || []).forEach(id => window.__markups.delete(id)); return Promise.resolve(); },
      },
      viewer: {
        getSelection: () => Promise.resolve([]), convertToObjectIds: (m, r) => Promise.resolve(r.map(String)),
        convertToObjectRuntimeIds: (m, ids) => Promise.resolve(ids.map(Number)), setSelection: () => Promise.resolve(),
        setCamera: c => { window.__camera = c; return Promise.resolve(); }, getCamera: () => Promise.resolve(window.__camera || { position: { x: 0, y: -40, z: 30 }, lookAt: { x: 0, y: 0, z: 0 }, quaternion: { x: 0.3, y: 0, z: 0, w: 0.95 }, fieldOfView: 60 }),
        getObjectBoundingBoxes: (m, ids) => Promise.resolve(ids.map(id => ({ id, boundingBox: { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } } }))),
        getObjectProperties: () => Promise.resolve([]),
        setObjectState: () => Promise.resolve(),
        getModels: () => Promise.resolve([{ id: 'm1', name: 'Modell 1', state: 'unloaded' }]),
        toggleModel: (id, loaded) => { window.__toggled.push([id, loaded]); return Promise.resolve(); }
      } }); } };` }));
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('https://api.github.com/**', r => {
    const req = r.request(); const f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    const e = store.get(f);
    if (req.method() === 'GET') return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e.content).toString('base64'), sha: e.sha }) }) : r.fulfill({ status: 404, body: '{}' });
    const body = JSON.parse(req.postData()); if (e && body.sha !== e.sha) return r.fulfill({ status: 409, body: '{}' });
    const sha = 's' + (++n); store.set(f, { content: Buffer.from(body.content, 'base64').toString(), sha });
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha } }) });
  });
  const fail = m => { throw new Error(m); };
  const pick = (x, y, z) => page.evaluate(([x, y, z]) => window.__cb('viewer.onPicked', { data: { position: { x, y, z }, modelId: 'm1', objectRuntimeId: 1 } }), [x, y, z]);
  const shown = () => page.evaluate(() => placePreviewLines());   // förhandsvisningens linjer räknas fortfarande fram men ritas inte i TC
  await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);


  const itemsBefore = store.get(`projects/${PID}/plan_items.json`).content;
  const st = () => page.evaluate(() => ({ list: placements.map(p => ({ ...p })), active: placeActiveId, mode: placeMode && placeMode.kind }));
  const wait = ms => page.waitForTimeout(ms);

  // Design: tredje valet i Planering-raden, döljer planeringsflikarna, Excel/PP tar en tillbaka.
  await page.click('#planSourceBar [data-design]');
  if (!(await page.locator('section[data-panel-id="place3d"]').isVisible()) || await page.locator('#mainTabs').isVisible()) fail('Design ska visa Placera i 3D utan planeringsflikarna');
  if (await page.locator('section[data-panel-id="items"]').isVisible()) fail('Planeringslistan ska inte synas i Design');
  await page.click('#planSourceBar [data-src="excel"]');
  if (!(await page.locator('section[data-panel-id="items"]').isVisible()) || !(await page.locator('#mainTabs').isVisible())) fail('Excel ska ta tillbaka till planeringen');
  await page.click('#planSourceBar [data-design]');
  await page.evaluate(() => { window.__vol = 0; document.getElementById('btnExportVolumesIfc').onclick = () => { window.__vol++; }; });
  await page.click('[data-design-click="btnExportVolumesIfc"]');
  if (await page.evaluate(() => window.__vol) !== 1) fail('Design-knappen ska köra volymexporten');

  // Bod: välj, tryck i modellen.
  await page.click('[data-place-type="bod"]');
  if (!(await page.locator('.place-mode').innerText()).includes('Tryck i modellen')) fail('Läget ska visa instruktion');
  // Ett tryck som markering ska inte koppla/markera medan man placerar.
  const handled = await page.evaluate(() => place3dEvent('viewer.onSelectionChanged', {}));
  if (!handled) fail('Markeringshändelser ska slukas i placeringsläget');
  await pick(100, 200, 5);
  await wait(400);
  let s = await st();
  if (s.list.length !== 1 || s.list[0].type !== 'bod' || s.list[0].x !== 100 || s.list[0].z !== 5 || s.mode) fail('Boden ska placeras i punkten: ' + JSON.stringify(s));
  let m = await shown();
  const BOX = m.length;   // detaljerad bod: många fler än 12 linjer
  if (m.length < 12) fail('Aktiv låda ska ritas med minst 12 linjer (detaljerad bod har fler), fick ' + m.length);

  // Ändra längden: linjerna följer med, fortfarande 12.
  await page.fill('[data-pf="L"]', '10');
  await wait(400);
  m = await shown();
  const xs = m.flatMap(l => [l.start.positionX, l.end.positionX]);
  if (m.length < 12 || Math.abs(Math.max(...xs) - 105000) > 1 || Math.abs(Math.min(...xs) - 95000) > 1) fail('Längden 10 m ska synas i förhandsvisningen');
  await page.click('[data-rot="15"]'); await wait(50);
  if ((await st()).list[0].rot !== 15) fail('Vrid 15° ska ge rot 15');
  await page.click('#placeAim');
  await pick(100, 210, 5); await wait(300);
  if ((await st()).list[0].rot !== 90) fail('Rikta mot kant ska ge 90°, fick ' + (await st()).list[0].rot);
  await page.fill('[data-pf="dz"]', '0.5'); await wait(50);

  // Finjustering: knappar (steg 0,5 m) och tangentbord (bara i Design, inte i fält).
  await page.click('[data-nudge="1,0,0"]'); await page.click('[data-nudge="0,1,0"]'); await page.click('[data-nudge="0,0,1"]');
  await page.click('[data-nudge-rot="1"]');
  s = await st();
  if (s.list[0].x !== 100.5 || s.list[0].y !== 200.5 || s.list[0].dz !== 1 || s.list[0].rot !== 91) fail('Finjusteringsknapparna: ' + JSON.stringify(s.list[0]));
  await page.selectOption('#placeStepSel', '0.1');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('PageDown'); await page.keyboard.press(','); await page.keyboard.press('Shift+ArrowLeft');
  s = await st();
  if (s.list[0].x !== 99.4 || s.list[0].y !== 200.4 || s.list[0].dz !== 0.9 || s.list[0].rot !== 90) fail('Piltangenterna: ' + JSON.stringify(s.list[0]));
  await page.click('[data-pf="name"]'); await page.keyboard.press('ArrowLeft');
  if ((await st()).list[0].x !== 99.4) fail('Pilar i ett textfält ska inte flytta objektet');
  // En följd av finjusteringar (utan paus) är ett enda steg i ångra.
  await page.click('#placeUndo'); await wait(50);
  s = await st();
  if (s.list[0].x !== 100 || s.list[0].y !== 200 || s.list[0].dz !== 0.5 || s.list[0].rot !== 90) fail('Ångra ska ta tillbaka hela finjusteringen: ' + JSON.stringify(s.list[0]));
  if (!(await page.locator('#placeStepSel').count())) await page.click('.place-row:nth-child(1)');

  // Kopiera: 2 kopior längs (rot 90° = längs Y), 10,5 m isär.
  if (await page.locator('#placeArrD').inputValue() !== '10.5') fail('Avståndet ska föreslås som längden + 0,5 m');
  await page.fill('#placeArrN', '2');
  await page.click('#placeCopy'); await wait(50);
  s = await st();
  const cps = s.list.filter(p => p.type === 'bod');
  if (cps.length !== 3 || Math.abs(cps[1].y - 210.5) > 1e-6 || Math.abs(cps[2].y - 221) > 1e-6 || Math.abs(cps[1].x - 100) > 1e-6 || cps[1].name !== 'Bod 2' || cps[2].name !== 'Bod 3') fail('Kopiorna: ' + JSON.stringify(cps.map(p => [p.name, p.x, p.y, p.itemId])));
  await page.click('#placeUndo'); await wait(50);
  if ((await st()).list.length !== 1) fail('Ångra ska ta bort kopiorna');
  if (!(await page.locator('[data-pf="itemId"]').count())) await page.click('.place-row:nth-child(1)');

  // Exakt i TC: punkt till punkt (hörn -> mål) och vrid kring punkt (fäster var 15:e grad).
  await page.click('#placeP2P');
  if (!(await page.locator('.place-mode').innerText()).includes('punkt på objektet')) fail('Punkt till punkt ska förklara första trycket');
  await pick(101, 201, 5); await wait(150);
  if ((await shown()).length !== BOX + 2) fail('Första punkten ska markeras med ett kryss: ' + (await shown()).length);
  await pick(111, 206, 6); await wait(150);
  s = await st();
  if (s.list[0].x !== 110 || s.list[0].y !== 205 || s.list[0].dz !== 1.5 || s.mode) fail('Punkt till punkt: ' + JSON.stringify(s.list[0]));
  await page.click('#placeUndo'); await wait(50);
  s = await st();
  if (s.list[0].x !== 100 || s.list[0].dz !== 0.5) fail('Punkt till punkt ska vara ett steg i ångra: ' + JSON.stringify(s.list[0]));
  if (!(await page.locator('[data-pf="itemId"]').count())) await page.click('.place-row:nth-child(1)');
  await page.click('#placeRot3');
  await pick(90, 200, 5); await pick(80, 200, 5); await pick(90.2, 190, 5); await wait(150);
  s = await st();
  if (s.list[0].rot !== 180 || Math.abs(s.list[0].x - 90) > 1e-6 || Math.abs(s.list[0].y - 210) > 1e-6) fail('Vrid kring punkt (90° kring (90,200)): ' + JSON.stringify(s.list[0]));
  await page.click('#placeUndo'); await wait(50);
  if ((await st()).list[0].rot !== 90) fail('Vrid kring punkt ska gå att ångra');
  if (!(await page.locator('[data-pf="itemId"]').count())) await page.click('.place-row:nth-child(1)');

  // 4D-koppling: aktivitet ger start/slut.
  await page.selectOption('[data-pf="itemId"]', 'a'); await wait(50);
  s = await st();
  if (s.list[0].itemId !== 'a' || s.list[0].start !== '2026-06-01' || s.list[0].end !== '2026-06-10') fail('Kopplingen ska hämta aktivitetens datum');

  // Tornkran: aktiv trådmodell + bodens fotavtryck (4 linjer) – inte mer.
  await page.click('[data-place-type="tornkran"]');
  await pick(150, 250, 4); await wait(400);
  m = await shown();
  if (m.length < 12 + 12 + 24 + 4) fail('Kran (mast+bom+räckvidd) + bodens fotavtryck ska ge 52 linjer, fick ' + m.length);

  // Staket längs tre punkter.
  await page.click('[data-place-type="staket"]');
  await pick(0, 0, 1); await pick(10, 0, 1); await pick(10, 5, 1);
  await page.click('#placeFenceDone'); await wait(400);
  s = await st();
  const fence = s.list.find(p => p.type === 'staket');
  if (!fence || fence.pts.length !== 3) fail('Staketet ska ha tre punkter');
  m = await shown();
  if (m.length < (3 + 2 * 2) + 4 + 4) fail('Staket (3 stolpar + 4 linjer) + två fotavtryck ska ge 15 linjer, fick ' + m.length);

  // Ångra: ta bort kranen och ångra.
  await page.click('.place-row:nth-child(2)'); await wait(50);
  await page.click('#placeDelete'); await wait(50);
  if ((await st()).list.length !== 2) fail('Kranen ska tas bort');
  await page.click('#placeUndo'); await wait(50);
  if ((await st()).list.length !== 3) fail('Ångra ska ta tillbaka kranen');

  // Sparat i egen fil, inget annat rört.
  await wait(1500);
  const saved = get('plan_placements.json');
  if (!saved || saved.length !== 3) fail('plan_placements.json ska ha 3 objekt: ' + JSON.stringify(saved));
  if (store.get(`projects/${PID}/plan_items.json`).content !== itemsBefore) fail('plan_items.json får inte ändras');
  if (saved.find(p => p.type === 'bod').dz !== 0.5) fail('Höjd över punkten ska sparas');

  // En kollegas placering i filen ska ligga kvar när vi sparar.
  const cur = get('plan_placements.json'); cur.push({ id: 'kollega', type: 'container', name: 'Kollegans', x: 1, y: 1, z: 0, L: 6, B: 2.4, H: 2.6, rot: 0, dz: 0 });
  put('plan_placements.json', cur);
  await page.click('.place-row:nth-child(2)'); await wait(50);
  await page.fill('[data-pf="name"]', 'Kran A'); await page.dispatchEvent('[data-pf="name"]', 'change');
  await wait(1500);
  const after = get('plan_placements.json');
  if (!after.some(p => p.id === 'kollega') || !after.some(p => p.name === 'Kran A')) fail('Sparningen ska slå ihop med kollegans ändringar');

  // IFC: uppladdning fångas.
  await page.evaluate(() => { window.__up = []; window.__fid = 0; window.tcUploadFiles = async (files, folder) => { const out = []; for (const f of files) { window.__up.push({ name: f.name, folder, text: await f.text() }); out.push({ name: f.name, res: { id: 'file-' + (++window.__fid) } }); } return { uploaded: files.length, files: out }; }; });
  await page.evaluate(() => { placeNameOpt.reach = true; }); await page.click('#placeSaveIfc'); await wait(1500);
  let up = await page.evaluate(() => window.__up);
  if (up.length !== 1 || up[0].folder !== '4D Etablering' || !up[0].name.endsWith('.ifc')) fail('IFC ska laddas upp till 4D Etablering: ' + JSON.stringify(up.map(u => [u.name, u.folder])));
  const proxies = t => (t.match(/IFCBUILDINGELEMENTPROXY\('([^']+)'/g) || []).map(x => x.slice(26, 48)).sort();
  const g1 = proxies(up[0].text);
  if (g1.length !== 4) fail('3 objekt + kranens räckvidd = 4 proxies, fick ' + g1.length);
  if (await page.locator('.place-state.new').count()) fail('Efter sparning ska alla vara "i IFC"');
  m = await shown();
  if (m.length < 48) fail('Bara det aktiva objektet ska ritas efter sparning, fick ' + m.length);
  await page.click('#placeDone'); await wait(400);
  m = await shown();
  if (m.length !== 0) fail('Sparade objekt ska inte ritas med linjer, fick ' + m.length);
  if (process.env.PLACE_IFC_OUT) fs.writeFileSync(process.env.PLACE_IFC_OUT, up[0].text);
  // Ny version: samma GUID:er.
  await page.click('#placeSaveIfc'); await wait(1500);
  up = await page.evaluate(() => window.__up);
  if (JSON.stringify(proxies(up[1].text)) !== JSON.stringify(g1)) fail('IFC-id:n ska vara desamma i nästa version');
  // 4D: boden (kopplad till aktivitet a) blir ett 3D-objekt i aktiviteten, i den nya filen – utan dubbletter.
  const bodGuid = await page.evaluate(() => placeGuid(placements.find(p => p.type === 'bod').id, ''));
  const rowsNow = get('plan_items.json').filter(r => r.object_id === bodGuid);
  if (rowsNow.length !== 1 || rowsNow[0].model_id !== 'file-2' || rowsNow[0].activity !== 'Borrning') fail('4D-kopplingen ska följa med till den nya filen: ' + JSON.stringify(rowsNow));
  if (get('plan_items.json').length !== 3) fail('Bara en ny rad i planeringen: ' + get('plan_items.json').length);
  const tog = await page.evaluate(() => window.__toggled);
  if (JSON.stringify(tog) !== JSON.stringify([['file-1', true], ['file-2', true], ['file-1', false]])) fail('Den nya filen ska tändas och den förra släckas: ' + JSON.stringify(tog));
  if (!(await page.locator('#placeStatus').innerText()).includes('kopplat till sina aktiviteter')) fail('Statusen ska berätta om 4D-kopplingen');
  if (up[1].name === up[0].name || !/ \d{4}-\d\d-\d\d kl \d\d\.\d\d\.\d\d\.ifc$/.test(up[1].name)) fail('Varje sparning ska bli en ny fil med datum och klockslag: ' + up[0].name + ' / ' + up[1].name);

  // Exportera markerade (Victor 2026-10-13): bara urvalet, en ny fil, varken 4D-koppling eller tänd/släckt i TC rörs.
  {
    const ids = await page.evaluate(() => placements.filter(p => p.type === 'bod').map(p => p.id));
    const tog0 = await page.evaluate(() => window.__toggled.length), n0 = get('plan_items.json').length;
    await page.evaluate(ids => placeSaveIfc({ ids }), ids); await wait(800);
    const up3 = await page.evaluate(() => window.__up);
    if (up3.length !== 3 || !/ urval 1 objekt /.test(up3[2].name) || proxies(up3[2].text).length !== 1 || up3[2].name === up3[1].name) fail('Exportera markerade: en ny fil med bara urvalet: ' + JSON.stringify(up3.map(u => u.name)));
    if ((await page.evaluate(() => window.__toggled.length)) !== tog0 || get('plan_items.json').length !== n0) fail('Exportera markerade ska inte tända/släcka modeller eller ändra 4D-kopplingar');
  }
  // 3D-vyn i lägesplanen har sparat: blocket läser INTE in det (Victor 2026-10-24) och ritar inga linjer i TC.
  const ext = get('plan_placements.json'); ext.push({ id: 'fran3d', type: 'container', name: 'Från 3D', x: 5, y: 5, z: 0, L: 6, B: 2.4, H: 2.6, rot: 0, dz: 0 }); put('plan_placements.json', ext);
  const rep = await page.evaluate(() => new Promise(res => {
    window.addEventListener('message', e => { if (e.data && e.data.lagesplanReply && e.data.reqId === 77) res(e.data); });
    window.postMessage({ lagesplan: true, type: 'placementsChanged', reqId: 77 }, location.origin);
  }));
  await wait(300);
  if (rep.error || (await page.evaluate(() => placements.some(p => p.id === 'fran3d')))) fail('Blocket ska inte läsa in det som gjorts i 3D-editorn: ' + JSON.stringify(rep));
  if (await page.locator('.place-row', { hasText: 'Från 3D' }).count()) fail('Listan ska inte visa objekt från 3D-vyn');
  if ((await page.evaluate(() => window.__markups.size)) !== 0) fail('Inga linjer ska ritas i Trimble Connect');
  // Ett objekt i flera aktiviteter (montage → rivning): att spara den ena får inte skriva över den andra
  { const rows = get('plan_items.json'); const mk = (id, g, act, st) => ({ ...base, id, group_id: g, model_id: 'm1', object_id: 'GUID-X', object_name: act, activity: act, start_date: st, end_date: st });
    put('plan_items.json', [...rows, mk('dupA', 'gA', 'Ställningsmontage', '2026-11-01'), mk('dupB', 'gB', 'Rivning pelare', '2026-12-01')]);
    await page.evaluate(async () => { const row = { project_id: 'test-project', area: 'Sektionsfickor', contractor: 'NCC', status: 'planerad', progress: 0, depends_on: [], id: 'dupB', group_id: 'gB', model_id: 'm1', object_id: 'GUID-X', object_name: 'Rivning pelare', activity: 'Rivning pelare', start_date: '2027-01-15', end_date: '2027-01-20' }; await saveItems([fromRow(row)]); });
    await wait(300);
    const after = get('plan_items.json').filter(r => r.object_id === 'GUID-X'), A = after.find(r => r.id === 'dupA'), B = after.find(r => r.id === 'dupB');
    if (after.length !== 2 || !A || !B || A.start_date !== '2026-11-01' || A.activity !== 'Ställningsmontage' || B.start_date !== '2027-01-15') fail('Flera aktiviteter på samma objekt: ' + JSON.stringify(after.map(r => [r.id, r.activity, r.start_date]))); }
  // Exportera markerade från 3D-editorn: 4D-planering läser in placeringarna från datalagret först (annars "Inget att spara")
  { const ext2 = get('plan_placements.json'); ext2.push({ id: 'stall1', type: 'stallning', name: 'Ställning 1', x: 9, y: 9, z: 0, L: 10, B: 0.75, H: 10, rot: 0, dz: 0 }); put('plan_placements.json', ext2);
    const ex = await page.evaluate(() => new Promise(res => {
      window.addEventListener('message', e => { if (e.data && e.data.lagesplanReply && e.data.reqId === 78) res(e.data); });
      window.postMessage({ lagesplan: true, type: 'placeSaveIfc', reqId: 78, ids: ['fran3d', 'stall1'], fileName: 'Urval' }, location.origin);
    }));
    await wait(500);
    const r78 = ex.result || ex.reply || ex;
    if (ex.error || !(Number(r78.n) >= 2)) fail('Exportera markerade från 3D-editorn ska hitta objekten som placerats där: ' + JSON.stringify(ex)); }
    // Placeringarna följer med meddelandet (även om datalagret inte har dem ännu)
    const ex2 = await page.evaluate(() => new Promise(res => {
      window.addEventListener('message', e => { if (e.data && e.data.lagesplanReply && e.data.reqId === 79) res(e.data); });
      window.postMessage({ lagesplan: true, type: 'placeSaveIfc', reqId: 79, ids: ['inline1'], fileName: 'Inline', placementData: [{ id: 'inline1', type: 'container', name: 'Inline', x: 7, y: 7, z: 0, L: 6, B: 2.4, H: 2.6, rot: 0, dz: 0 }] }, location.origin);
    }));
    if (!(Number(ex2.n) >= 1)) fail('Placeringar som följer med meddelandet ska exporteras: ' + JSON.stringify(ex2));
    const ex3 = await page.evaluate(() => new Promise(res => {
      window.addEventListener('message', e => { if (e.data && e.data.lagesplanReply && e.data.reqId === 80) res(e.data); });
      window.postMessage({ lagesplan: true, type: 'placeSaveIfc', reqId: 80, ids: ['finnsinte'], fileName: 'X' }, location.origin);
    }));
    if (ex3.n || !/hittade 0 av 1/.test(ex3.why || '')) fail('Orsaken ska redovisas när inget hittas: ' + JSON.stringify(ex3));
    // Formatet .ifczip valt i 3D-editorn: både placeSaveIfc och placeUploadIfc laddar upp en packad fil
    const ex4 = await page.evaluate(async () => {
      const up0 = tcUploadFiles, got = []; tcUploadFiles = async files => { got.push(...files); return { folder: 'X', files: files.map(f => ({ name: f.name, res: {} })) }; };
      const ask = (reqId, m) => new Promise(res => { window.addEventListener('message', e => { if (e.data && e.data.lagesplanReply && e.data.reqId === reqId) res(e.data); }); window.postMessage({ lagesplan: true, reqId, ...m }, location.origin); });
      const a = await ask(81, { type: 'placeSaveIfc', ids: ['stall1'], fileName: 'Zip', fmt: 'ifczip' }), b = await ask(82, { type: 'placeUploadIfc', fileName: 'Ritat', text: 'ISO-10303-21;', n: 1, fmt: 'ifczip' }), c = await ask(83, { type: 'placeUploadIfc', fileName: 'Ritat', text: 'ISO-10303-21;', n: 1 });
      tcUploadFiles = up0; return { names: got.map(f => f.name), pk: (await Promise.all(got.map(f => f.slice(0, 2).text()))), rep: [a.name, b.name, c.name], err: a.error || b.error || c.error };
    });
    if (ex4.err || ex4.names.join() !== ex4.rep.join() || ex4.pk.join() !== 'PK,PK,IS' || !/\.ifczip$/.test(ex4.names[0]) || !/\.ifczip$/.test(ex4.names[1]) || !/\.ifc$/.test(ex4.names[2])) fail('IFCZIP från 3D-editorn: ' + JSON.stringify(ex4));
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  // Eget namn på filen (rutorna under Spara-knappen; överlever omritning av panelen).
  await page.check('#placeNameOn'); await page.fill('#placeNameTxt', 'Min etablering: v3');
  await page.evaluate(() => renderPlacePanel()); // omritning ska behålla valen
  if ((await page.inputValue('#placeNameTxt')) !== 'Min etablering: v3' || !(await page.isChecked('#placeNameOn'))) fail('Eget namn ska finnas kvar efter omritning');
  await page.click('#placeSaveIfc'); await wait(1500);
  up = await page.evaluate(() => window.__up);
  if (!/^Min etablering- v3 \d{4}-\d\d-\d\d kl [\d.]+\.ifc$/.test(up[up.length - 1].name)) fail("Eget namn med datum: " + up[up.length - 1].name);
  await page.uncheck('#placeNameOn');
  await page.click('#placeSaveIfc'); await wait(1500);
  up = await page.evaluate(() => window.__up);
  if (!/^Etablering .* kl [\d.]+\.ifc$/.test(up[up.length - 1].name)) fail("Autonamn när Eget namn är av: " + up[up.length - 1].name);
  console.log('OK test_place3d');
  await browser.close(); server.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
