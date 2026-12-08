const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9116;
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
  const R = await page.evaluate(async () => {
    const out = { box: !!document.getElementById('v3TcViews') }, calls = [];
    const views = [{ id: 'v1', name: 'Infart' }, { id: 'v2', name: 'Kran 2' }, { id: 'v3', name: 'Utan kamera' }];
    window.bridgeWin = () => true;
    window.askOpener = async (type, data) => { calls.push(type + ':' + (data && data.id || ''));
      if (type === 'tcViewsList') return { views };
      if (type === 'tcViewRead') { if (data.id === 'v3') return { name: 'Utan kamera', camera: null, farger: [], dolda: [] };
        return { name: data.name, camera: { position: { x: l3.O[0] + 10, y: l3.O[1] + 5, z: l3.O[2] + 8 }, lookAt: { x: l3.O[0], y: l3.O[1], z: l3.O[2] + 1 } }, farger: data.id === 'v1' ? [{ color: '#ff0000', guids: ['G1'] }, { color: '#00ff00', guids: ['G2'] }] : [], dolda: data.id === 'v1' ? ['G9'] : [] }; }
      return null; };
    // en modell med två objekt (G1, G2) att färga
    const P = [0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1], idx = [0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7];
    const pos = new Float32Array([...P, ...P.map((v, i) => i % 3 === 0 ? v + 3 : v)]), ix = new Uint32Array([...idx, ...idx.map(i => i + 8)]);
    const model = { id: 'mdl', name: 'M', meshes: [], ranges: [], visible: true, tris: 0 }; l3b.models.push(model);
    const mesh = l3bMeshFromArrays(pos, new Uint8Array(pos.length).fill(160), ix, [{ start: 0, count: 8, idxStart: 0, idxCount: 36, guid: 'G1', name: 'A' }, { start: 8, count: 8, idxStart: 36, idxCount: 36, guid: 'G2', name: 'B' }], model); model.meshes.push(mesh); l3.groups.bldg.add(mesh); mesh.updateMatrixWorld(true);
    mesh.userData.l3b.ranges.forEach(r => { r.base = [160 / 255, 160 / 255, 160 / 255]; });
    await l3TcViewsFetch(true); out.rows = document.querySelectorAll('#v3TcViews [data-tcvgo]').length;
    // tryck på Infart: hämtas, sparas och öppnas – med färger
    document.querySelector('#v3TcViews [data-tcvgo="0"]').click(); await new Promise(r => setTimeout(r, 900));
    const col = i => { const c = mesh.geometry.getAttribute('color').array; const o = mesh.userData.l3b.ranges[i].start * 3; return [c[o], c[o + 1], c[o + 2]]; };
    out.col1 = col(0); out.col2 = col(1); out.saved = !!l3SavedViews().find(v => v.name === 'Infart' && v.from === 'tc'); out.tick = /sparad/.test(document.getElementById('v3TcViews').textContent);
    // en annan vy utan färger tar bort dem
    document.querySelector('#v3TcViews [data-tcvgo="1"]').click(); await new Promise(r => setTimeout(r, 900));
    out.col1b = col(0); out.vt = !!(mesh.userData.l3b.vtint && mesh.userData.l3b.vtint.size);
    // en vanlig sparad vy rensar också
    const v1 = l3SavedViews().find(v => v.name === 'Infart'); l3GoView(v1); await new Promise(r => setTimeout(r, 500)); out.col1c = col(0);
    l3SaveView('Egen vy'); l3GoView(l3SavedViews().findIndex(v => v.name === 'Egen vy')); await new Promise(r => setTimeout(r, 500)); out.col1d = col(0);
    // genomskinlighet (8-siffrig färg): G1 halvt genomskinlig
    const vA = { name: 'Glas', p: [l3.O[0] + 5, l3.O[1] + 5, l3.O[2] + 5], t: [l3.O[0], l3.O[1], l3.O[2]], ortho: false, zoom: 1, asp: 0, parts: ['farg'], from: 'tc', tcColors: [{ color: '#00ff0080', guids: ['G1'] }, { color: '#ff0000', guids: ['G2'] }] };
    l3GoView(vA); await new Promise(r => setTimeout(r, 500));
    const uu = mesh.userData.l3b; out.alpha = [uu.vAlpha && uu.vAlpha.get(0), uu.vAlpha && uu.vAlpha.get(1)]; out.glasCol = col(0);
    l3GoView(l3SavedViews().find(v => v.name === 'Egen vy')); await new Promise(r => setTimeout(r, 500)); out.alphaGone = !(uu.vAlpha && uu.vAlpha.size);
    // objekt utan egen färg i TC-vyn visar sina IFC-färger (inte planeringens statusfärger) medan en TC-vy är aktiv
    const items0 = items; items = [{ id: 'it1', object_id: 'G2', start_date: '2020-01-01', end_date: '2020-01-02', progress: 100, status: 'done', name: 'Test' }];
    const vNo = { name: 'Bara kamera', p: [l3.O[0] + 5, l3.O[1] + 5, l3.O[2] + 5], t: [l3.O[0], l3.O[1], l3.O[2]], ortho: false, zoom: 1, asp: 0, parts: [], from: 'tc' };
    l3b.tcView = false; l3bRecolor(); const statusCol = col(1);
    l3GoView(vNo); await new Promise(r => setTimeout(r, 500)); out.tcFlag = l3b.tcView; out.tcCol = col(1); out.statusCol = statusCol;
    l3GoView(l3SavedViews().find(v => v.name === 'Egen vy')); await new Promise(r => setTimeout(r, 500)); out.flagOff = !l3b.tcView; out.afterCol = col(1);
    items = items0;
    // hämtade vyer ligger kvar: tryck öppnar den sparade utan TC; ↻ uppdaterar; utan TC finns de kvar i listan
    const nBefore = calls.length;
    document.querySelector('#v3TcViews [data-tcvgo="0"]').click(); await new Promise(r => setTimeout(r, 600));
    out.noFetch = calls.length === nBefore; out.upBtns = document.querySelectorAll('#v3TcViews [data-tcvup]').length;
    document.querySelector('#v3TcViews [data-tcvup="0"]').click(); await new Promise(r => setTimeout(r, 900));
    out.refetched = calls.length > nBefore;
    window.bridgeWin = () => false; l3tcv.list = null; l3tcv.err = ''; l3tcv.tried = true; await l3TcViewsFetch(true);
    out.offRows = document.querySelectorAll('#v3TcViews [data-tcvgo]').length; out.offUp = document.querySelectorAll('#v3TcViews [data-tcvup]').length; out.offMsg = /inte ansluten/.test(document.getElementById('v3TcViews').textContent);
    const nOff = calls.length; document.querySelector('#v3TcViews [data-tcvgo="0"]').click(); await new Promise(r => setTimeout(r, 500)); out.offGo = calls.length === nOff;
    window.bridgeWin = () => true; l3tcv.list = null; await l3TcViewsFetch(true);
    // Alla
    await l3TcViewAll(); out.all = l3SavedViews().filter(v => v.from === 'tc').length;
    out.calls = calls.join(',');
    return out;
  });
  const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
  ok(R.box && R.rows === 3, 'TC-vyerna listas automatiskt i Vyer-menyn');
  ok(R.saved && R.tick, 'Tryck hämtar in vyn och markerar den som hämtad');
  ok(R.col1[0] === 255 && R.col1[1] === 0 && R.col2[0] === 0 && R.col2[1] === 255, 'Färgerna från TC läggs på objekten (G1 röd, G2 grön)');
  ok(R.col1b[0] === 160 && !R.vt, 'En annan vy tar bort TC-färgerna');
  ok(R.col1c[0] === 255, 'Öppnas vyn igen kommer färgerna tillbaka');
  ok(R.col1d[0] === 160, 'Egen sparad vy utan TC-färger rensar dem');
  ok(R.alpha[0] > 0.45 && R.alpha[0] < 0.55 && R.alpha[1] === undefined && R.glasCol[1] === 255 && R.alphaGone, 'Genomskinlighet i TC-färgen (#rrggbbaa) följer med och tas bort igen');
  ok(R.tcFlag && R.tcCol[0] === 160 && R.statusCol.join() !== '160,160,160' && R.afterCol.join() === R.statusCol.join() && R.flagOff, 'TC-vy: objekt utan färg visar IFC-färgen, flaggan släpps när du lämnar vyn');
  ok(R.noFetch && R.upBtns >= 2 && R.refetched, 'Hämtad vy öppnas utan TC; ↻ per vy uppdaterar från TC');
  ok(R.offRows >= 2 && R.offUp === 0 && R.offMsg && R.offGo, 'Utan TC: hämtade vyer finns kvar i listan och går att öppna');
  ok(R.all === 2, 'Alla hämtar de vyer som har kamera');
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log('OK: TC-vyer listas automatiskt, hämtas med ett tryck, med kamera, dolda objekt och färger', JSON.stringify(R));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
