const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9093;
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
  await page.evaluate(() => { window.l3pcPick = () => null; l3Render(); });
  // Fordonsgrupp (två färger + en hjälpring som inte ska med) -> vanligt objekt med radie och cylinder
  const res = await page.evaluate(() => {
    const g = new THREE.Group(); g.position.set(5, 5, 0);
    const mk = (w, h, d, col, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, 0, 1); return m; };
    g.add(mk(4, 2, 2, 0xf4b400, 0), mk(1, 1, 3, 0x2a2e34, 3));
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 11, 24), new THREE.MeshBasicMaterial({ color: 0x00ff00 })); ring.userData.noIfc = true; g.add(ring);
    l3Prefs; l3SetPref('walkReach', { mode: 'cyl', h: 25, op: 30, col: '#38bdf8', fx: true });
    const n0 = placements.length, p = l3wPlaceFromGroup(g, { kind: 'crane', info: [['Radie', '23,5 m'], ['Lyfthöjd (bomspets)', '40,0 m']], title: 'Mobilkran' });
    return { added: placements.length - n0, k: p.m.k, pal: p.m.pal, faces: p.m.faces.length, fci: atob(p.m.fci).length, R: p.R, mode: p.reachMode, H: p.reachH, op: p.reachOp, col: p.reachCol, name: p.name, inScene: !!l3.placeMeshes.get(p.id), hasCyl: !!(l3.placeMeshes.get(p.id) && (() => { let f = false; l3.placeMeshes.get(p.id).traverse(o => { if (o.userData && o.userData.reach) f = true; }); return f; })()), anchorX: p.x - l3.O[0] };
  });
  console.log('placera', JSON.stringify(res));
  if (res.added !== 1 || res.k !== 'mesh' || res.pal.join() !== '#f4b400,#2a2e34' || res.faces !== 24 || res.fci !== 24 || res.R !== 23.5 || res.mode !== 'cyl' || res.H !== 25 || res.op !== 30 || !res.inScene || !res.hasCyl) fail('Fordonet som objekt (mesh, färg per yta, ring utan, radie + cylinder): ' + JSON.stringify(res));
  // ring-läge: ingen cylinder, radie ändå satt
  const r2 = await page.evaluate(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xff0000 }))); l3SetPref('walkReach', { mode: 'ring' }); const p = l3wPlaceFromGroup(g, { kind: 'excavator', info: [['Räckvidd (skopspets)', '8,2 m']], title: 'Grävmaskin' }); return { R: p.R, mode: p.reachMode }; });
  if (r2.R !== 8.2 || r2.mode !== 'ring') fail('Grävmaskin i ringläge: ' + JSON.stringify(r2));
  // Räckviddspanelen har ett Radie-fält för objekt utan egen räckvidd (nät): ändrar cylinderns radie direkt
  const rf = await page.evaluate(async () => {
    const p = placements.find(x => x.name === 'Mobilkran 1'); l3SelectIds([p.id]); l3RenderSide(); await new Promise(r => setTimeout(r, 300));
    const inp = document.querySelector('[data-reach="R"]'); if (!inp) return { has: false };
    const before = inp.value; inp.value = '31,5'; inp.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 400));
    let rad = 0; l3.placeMeshes.get(p.id).traverse(o => { if (o.userData.reach && o.geometry && o.geometry.boundingSphere !== undefined) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; rad = Math.max(rad, b.max.x); } });
    return { has: true, before, R: p.R, rad: Math.round(rad * 10) / 10 };
  });
  if (!rf.has || rf.before !== '23,5' || rf.R !== 31.5 || Math.abs(rf.rad - 31.5) > 0.2) fail('Radie-fält i räckviddspanelen: ' + JSON.stringify(rf));
  console.log('OK: Radie-fältet i Räckvidd ändrar cylinderns radie', JSON.stringify(rf));
  console.log('OK: fordonet placeras som vanligt objekt (nät med färg per yta, radie och cylinder/ring följer med, hjälpringen utan)');
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dvehplace');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
