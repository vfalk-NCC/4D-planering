const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9370;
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
  await page.evaluate(() => { window.l3pcPick = () => null; });
  // Tre objekt: två nät med färg per yta (som från en IFC) och ett vanligt; alla markerade -> en färg på alla
  const ids = await page.evaluate(() => {
    const lo = window.__lo, cube = [[0,0,0],[2,0,0],[2,2,0],[0,2,0],[0,0,2],[2,0,2],[2,2,2],[0,2,2]], tri = [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7], faces = []; for (let i = 0; i < tri.length; i += 3) faces.push([tri[i] + 1, tri[i + 1] + 1, tri[i + 2] + 1]);
    const fci = btoa(String.fromCharCode(...faces.map((f, i) => i % 2)));
    const mk = (x, withCols) => modCreate({ k: 'mesh', pts: cube, faces, closed: true, ...(withCols ? { pal: ['#ff0000', '#0000ff'], fci } : {}) }, [lo[0] + x, lo[1] + 5, lo[2] + 2], { name: 'Del ' + x, color: '#a8b3c4' });
    const a = mk(4, true), b = mk(8, true), c = mk(12, false); l3SelectIds([a.id, b.id, c.id]); l3RenderSide(); return [a.id, b.id, c.id];
  });
  const cols = () => page.evaluate(ids => ids.map(id => { const g = l3.placeMeshes.get(id), out = []; g.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.userData.glowHalo && !o.userData.selHalo) out.push({ c: '#' + o.material.color.getHexString(), vc: !!o.material.vertexColors, t: o.material.type, tr: o.material.transparent, op: o.material.opacity, n: o.geometry.attributes.position.count, ud: Object.keys(o.userData).join() }); }); return out; }), ids);
  const before = await cols(); if (!before[0].some(x => x.vc)) fail('Förutsättning: nätet har färg per yta: ' + JSON.stringify(before[0]));
  // 1) Färgfältet i panelen för flera markerade
  await page.waitForSelector('#v3MeApply'); await page.evaluate(() => { const i = document.querySelector('[data-mev="color"]'); i.value = '#22c55e'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.click('#v3MeApply'); await page.waitForTimeout(300);
  const a1 = await cols(); const ok1 = a1.every(parts => parts.length && parts.every(x => x.c === '#22c55e' && !x.vc));
  if (!ok1) fail('Alla markerade får samma färg via panelen (även nät med färg per yta): ' + JSON.stringify(a1));
  // 2) Färgburken i snabbfältet
  await page.evaluate(() => { l3SelectIds([]); }); await page.evaluate(ids => { l3SelectIds(ids); l3RenderSide(); }, ids); await page.waitForTimeout(200);
  await page.evaluate(() => { const b = document.querySelector('[data-cb="p:paint"]'); if (!b) throw new Error('ingen färgburk'); b.click(); });
  await page.waitForSelector('#v3TintPop'); await page.click('#v3TintPop [data-tc="#ef4444"]'); await page.waitForTimeout(300);
  const a2 = await cols(); const ok2 = a2.every(parts => parts.length && parts.every(x => x.c === '#ef4444' && !x.vc));
  if (!ok2) fail('Färgburken färgar alla markerade: ' + JSON.stringify(a2));
  // 3) Återställ markerade: ursprungliga färgerna tillbaka
  await page.click('#v3PaintClr'); await page.waitForTimeout(300);
  const a3 = await cols(); if (!a3[0].some(x => x.vc)) fail('Återställ ger tillbaka färg per yta: ' + JSON.stringify(a3[0]));
  console.log('OK färg');
  const err = errors.filter(e => !/updateWorldMatrix|reading 'visible'/.test(e)); if (err.length) fail('Fel i sidan: ' + err.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dcolor');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
