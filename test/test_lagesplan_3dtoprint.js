const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9368;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} };
    } };
  } }) }) };`;

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 850 } })).newPage();
  await require('./_dialogs').bridge(page);
  const errors = []; page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData()); gh.set(f, Buffer.from(body.content, 'base64').toString());
    if (/ifc_groups\.json$/.test(f)) page.evaluate(t => { window.__gsaved = JSON.parse(t); }, gh.get(f)).catch(() => {});
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  await page.evaluate(async ifc => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer);
    items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    window.__fetch = 0;
    Object.defineProperty(window, 'opener', { value: { closed: false }, configurable: true, writable: true });
    // UTF-8 rakt i filen ("Stålbolaget") – som en del program skriver.
  }, '');

  await page.click('#btn3d');
  await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer, null, { timeout: 15000 });
  const r = await page.evaluate(async () => {
    // Modell: en platta 0..30 x 0..30, överkant z = 2 (som en grundplatta / projekterad yta).
    const cube = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]], tri = [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
    const pos = new Float32Array(24 * 3), col = new Uint8Array(24 * 3), idx = new Uint32Array(36), ranges = [];
    for (let v = 0; v < 8; v++) { const o = v * 3; pos[o] = cube[v][0] * 30; pos[o + 1] = cube[v][1] * 30; pos[o + 2] = cube[v][2] * 2; col[o] = col[o + 1] = col[o + 2] = 200; }
    for (let t = 0; t < 36; t++) idx[t] = tri[t];
    ranges.push({ start: 0, count: 8, idxStart: 0, idxCount: 36, guid: 'g0', name: 'Platta', cls: 'IFCSLAB', base: [0.8, 0.8, 0.8] });
    const m = { id: 'vm', name: 'Platta', visible: true, meshes: [], ranges, tris: 12, O: [0, 0, 0], src: { id: 'vm', version: 'v1' } };
    const mesh = l3bMeshFromArrays(pos, col, idx, ranges, m, null); m.meshes.push(mesh); l3.groups.bldg.add(mesh); l3b.models.push(m); l3bPosition();
    mesh.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(mesh), lo = bb.min.clone().add(new THREE.Vector3(l3.O[0], l3.O[1], l3.O[2]));
    // Punktmoln: platå z = lo.z + 1.5 över hela ytan (tät rutnät), i molnets egna koordinater runt mitten.
    const c0 = [lo.x + 15, lo.y + 15, lo.z + 1.5], P = [];
    for (let y = -15; y <= 15; y += 0.25) for (let x = -15; x <= 15; x += 0.25) P.push(x, y, 0);
    l3pc.clouds.push({ id: 'pcA', name: 'Moln A', visible: false, dz: 0, nTot: P.length / 3, info: { center: c0, min: [lo.x, lo.y, c0[2]], max: [lo.x + 30, lo.y + 30, c0[2]] }, chunks: [{ pos: new Float32Array(P) }] });
    window.__lo = [lo.x, lo.y, lo.z];
    const c = l3.camera, ce = bb.getCenter(new THREE.Vector3()); l3.orbit.target.copy(ce); c.position.set(ce.x + 25, ce.y - 30, ce.z + 22); c.lookAt(ce); c.updateMatrixWorld(); l3.orbit.update(); l3Render();
    return { lo: window.__lo };
  });
  const lo = r.lo;
  const S = '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/';
  await page.evaluate(() => { window.l3pcPick = () => null; l3Render(); });
  // Ritningen (PDF) släckt i 3D ska förbli släckt genom hela utskriftsflödet (förut skrev planeringsinställningarna över av/på med ett objekt = "på")
  await page.evaluate(() => { const c = document.getElementById('v3ShowPlan'); c.checked = false; c.dispatchEvent(new Event('change')); });
  await page.waitForSelector('#v3PrintBtn', { state: 'attached', timeout: 5000 }).catch(() => fail('Knappen Utskrift saknas i 3D-verktygsfältet'));
  await page.$eval('#v3PrintBtn', e => e.click()); await page.waitForSelector('#v3PrintPanel');
  const p0 = await page.evaluate(() => ({ tpl: document.getElementById('v3PrTpl').value, name: document.getElementById('v3PrName').value }));
  if (p0.tpl !== '__new' || !/^Utskriftsvy/.test(p0.name)) fail('Panelen: nytt blad och förslag på namn: ' + JSON.stringify(p0));
  await page.click('[data-prs="fill"]'); await page.waitForTimeout(450);
  const fr = await page.evaluate(() => { const f = document.getElementById('v3PrFrame'); return f ? { w: parseFloat(f.style.width), h: parseFloat(f.style.height) } : null; });
  if (!fr || Math.abs(fr.w / fr.h - 404 / 212) > 0.05) fail('Ram med bladets bildförhållande visas över 3D-vyn: ' + JSON.stringify(fr));
  await page.click('[data-prs="view"]'); await page.selectOption('#v3PrScale', '200'); await page.waitForTimeout(100); if (!(await page.evaluate(() => /ortho/.test(document.getElementById('v3PrintPanel').textContent)))) fail('Skala i perspektiv ger upplysning om ortho'); await page.fill('#v3PrName', 'Test-vy'); await page.click('[data-prsw="white"]');
  await page.click('[data-prb="go"]'); await page.waitForFunction(() => typeof pr !== 'undefined' && pr && !document.getElementById('printModal').classList.contains('hidden'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  const rr = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.type === 'view3d'), sv = l3SavedViews().find(v => v.name === 'Test-vy'); return { n: pr.tpl.elements.length, hasMap: pr.tpl.elements.some(x => x.type === 'map'), el: e && { w: Math.round(e.w), h: Math.round(e.h), viewRef: e.viewRef, bg: e.bg3d, hasView: !!e.view, p: e.view && e.view.p.length }, saved: !!sv, sel: pr.sels.length, panel: !!document.getElementById('v3PrintPanel'), frame: !!document.getElementById('v3PrFrame') }; });
  console.log('till utskrift', JSON.stringify(rr));
  if (!rr.el || rr.el.viewRef !== 'Test-vy' || rr.el.bg !== 'white' || !rr.el.hasView || !rr.saved || rr.hasMap || rr.panel || rr.frame) fail('3D-vy-elementet ligger på bladet och vyn är sparad: ' + JSON.stringify(rr));
  /*GRID*/
  { const sc = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.type === 'view3d'), sv = l3SavedViews().find(v => v.name === 'Test-vy'); return { ortho: e.view.ortho, scale: e.view.ortho ? Math.round(L3_ORTHO_H / e.view.zoom * 1000 / e.h) : null, saved: sv && sv.ortho, shown: p3dScaleOf(e) }; }); console.log('skala', JSON.stringify(sc)); if (!sc.ortho || !sc.saved || sc.scale !== 200 || sc.shown !== 200) fail('Vald skala 1:200 ger ortho med rätt zoom (även i den sparade vyn): ' + JSON.stringify(sc)); }
  const asp = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.type === 'view3d'); return e.w / e.h; }); if (asp < 1 || asp > 3) fail('Bildförhållande från 3D-vyn: ' + asp);
  await page.evaluate(async () => { pr.dirty = false; await closePrint(); }); await page.waitForTimeout(300);
  { const pp = await page.evaluate(() => ({ vis: l3.planMesh.visible, pref: l3Prefs().plan, chk: document.getElementById('v3ShowPlan').checked })); if (pp.vis || pp.pref !== false || pp.chk) fail('PDF-ritningen tändes av Till utskrift: ' + JSON.stringify(pp)); console.log('OK: släckt PDF förblir släckt efter Till utskrift'); }
  // Rikta efter rutnät: planvy (ortho) där rutnätets x-axel ligger vågrätt på skärmen; ↻ vrider 90°
  await page.evaluate(() => { l3gd.loaded = true; l3gd.list = [{ ...l3gdDef(), id: 'g1', name: 'Axlar', rot: 30, x: window.__lo[0], y: window.__lo[1] }]; if (l3pr.open) l3prPanel(); });
  await page.evaluate(() => { l3prOpen(); }); await page.waitForSelector('#v3PrGrid');
  await page.selectOption('#v3PrGrid', 'g1'); await page.waitForTimeout(200);
  const gr = await page.evaluate(() => { const lo = window.__lo, O = l3.O, rr = 30 * Math.PI / 180, a = new THREE.Vector3(lo[0] - O[0], lo[1] - O[1], lo[2] - O[2]), b = a.clone().add(new THREE.Vector3(Math.cos(rr) * 10, Math.sin(rr) * 10, 0)); l3.camera.updateMatrixWorld(); const sa = l3ToScreen(a), sb = l3ToScreen(b); return { ortho: l3.camera.isOrthographicCamera, dy: sb.y - sa.y, dx: sb.x - sa.x, down: l3.camera.position.z > 100 }; });
  console.log('rutnät', JSON.stringify(gr)); if (!gr.ortho || Math.abs(gr.dy) > 0.5 || Math.abs(gr.dx) < 5) fail('Rutnätets x-axel ligger vågrätt i vyn: ' + JSON.stringify(gr));
  await page.click('#v3PrGridR'); await page.waitForTimeout(200);
  const gr2 = await page.evaluate(() => { const lo = window.__lo, O = l3.O, rr = 120 * Math.PI / 180, a = new THREE.Vector3(lo[0] - O[0], lo[1] - O[1], lo[2] - O[2]), b = a.clone().add(new THREE.Vector3(Math.cos(rr) * 10, Math.sin(rr) * 10, 0)); const sa = l3ToScreen(a), sb = l3ToScreen(b); return { dy: sb.y - sa.y, dx: sb.x - sa.x }; });
  if (Math.abs(gr2.dy) > 0.5) fail('↻ vrider vyn 90° (rutnätets y-axel vågrät): ' + JSON.stringify(gr2));
  await page.click('#v3PrGridL'); await page.waitForTimeout(100); await page.evaluate(() => l3prClose());
  // När vyn läggs på bladet följer norrpilen med riktningen
  await page.evaluate(() => { l3prOpen(); }); await page.waitForSelector('#v3PrName'); await page.fill('#v3PrName', 'Rutnätsvy'); await page.click('[data-prb="go"]'); await page.waitForFunction(() => typeof pr !== 'undefined' && pr && pr.tpl.elements.some(e => e.type === 'view3d' && e.viewRef === 'Rutnätsvy'), null, { timeout: 15000 });
  const na = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.viewRef === 'Rutnätsvy'); return { a: p3dNorthAngle(e) * 180 / Math.PI }; });
  console.log('norrpil', JSON.stringify(na)); if (Math.abs(Math.abs(na.a) - 30) > 1.5) fail('Norrpilen följer rutnätsriktningen (≈30°): ' + JSON.stringify(na));
  // Skala efteråt på en perspektivvy i layouten: görs om till ortho med vald skala
  await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.viewRef === 'Rutnätsvy'); const v = JSON.parse(JSON.stringify(p3dResolve(e))); v.ortho = false; e.view = v; delete e.viewRef; setSel([e.id]); renderPrintProps(); });
  await page.waitForSelector('#prV3ScaleSel'); await page.selectOption('#prV3ScaleSel', '200'); await page.waitForTimeout(200);
  const ps = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.type === 'view3d' && !x.viewRef); return { ortho: e.view.ortho, shown: p3dScaleOf(e) }; });
  console.log('skala efteråt', JSON.stringify(ps)); if (!ps.ortho || ps.shown !== 200) fail('Skala efteråt på perspektivvy: ' + JSON.stringify(ps));
  // Samma rutnätsval i layoutens "Ställ in vyn" (live): kamerans vy riktas, vyn sparas på elementet vid Klar
  await page.evaluate(async () => { const e = pr.tpl.elements.find(x => x.type === 'view3d' && !x.viewRef); setSel([e.id]); await p3dPick(e); });
  await page.waitForSelector('#prV3Grid', { timeout: 8000 }); await page.selectOption('#prV3Grid', 'g1'); await page.waitForTimeout(300);
  const lv = await page.evaluate(() => { const lo = window.__lo, O = l3.O, rr = 30 * Math.PI / 180, a = new THREE.Vector3(lo[0] - O[0], lo[1] - O[1], lo[2] - O[2]), b = a.clone().add(new THREE.Vector3(Math.cos(rr) * 10, Math.sin(rr) * 10, 0)); const sa = l3ToScreen(a), sb = l3ToScreen(b); return { dy: sb.y - sa.y, dx: sb.x - sa.x }; });
  if (Math.abs(lv.dy) > 0.5 || Math.abs(lv.dx) < 5) fail('Rikta efter rutnät i Ställ in vyn: ' + JSON.stringify(lv));
  await page.click('#prV3Done'); await page.waitForTimeout(500);
  console.log('OK: rutnät i Ställ in vyn');
  await page.waitForTimeout(1500); await page.screenshot({ path: S + 'till_utskrift.png' });
  const err = errors.filter(e => !/updateWorldMatrix|reading 'visible'/.test(e)); if (err.length) fail('Fel i sidan: ' + err.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dtoprint');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
