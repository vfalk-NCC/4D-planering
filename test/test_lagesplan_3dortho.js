const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9369;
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
  const glErr = []; page.on('console', m => { if (m.type() === 'error') glErr.push(m.text()); });
  await page.evaluate(() => { window.l3pcPick = () => null; });
  // Ortofoto som är mycket större än ritningens blad (PDF:en är 100 × 50 m): ska ligga som egen yta i hela sin utsträckning
  const res = await page.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 2; cv.height = 2; const cx = cv.getContext('2d'); cx.fillStyle = '#3a7d44'; cx.fillRect(0, 0, 2, 2);
    const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = cv.toDataURL('image/png'); });
    const rec = { id: 'o1', type: 'ortho', name: 'Flygfoto', date: '2026-11-01', path: 'x', width: 2, height: 2, world: { A: 150, B: 0, C: 6512200, D: 0, E: -150, F: 150300 } };
    siteItems.push(rec); orthoImages.set('o1', im); ls('ortho:o1').visible = true; saveLayerState && saveLayerState();
    await l3sBuildGround(); await new Promise(r => setTimeout(r, 400));
    const g = l3sGroup('ground2d'); const full = g.children.find(m => m.userData.orthoFull === 'o1'); if (!full) return { err: 'ingen hel ortoyta', n: g.children.length };
    const bb = new THREE.Box3().setFromObject(full); const page = (() => { const p = l3PdfToModel(0, 0), q = l3PdfToModel(1000, 500); return [Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])]; })();
    return { w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, page, n: g.children.length };
  });
  console.log('ortofoto', JSON.stringify(res)); if (res.err || res.w < 299 || res.h < 299 || res.w <= res.page[0] * 2) fail('Ortofotot ligger i hela sin utsträckning (300 m), inte klippt till bladet (100 m): ' + JSON.stringify(res));
  // Höjd (z) på ortofotot: fältet flyttar fotot direkt, sparas på fotot och byggs om utan att tappa höjden
  const zr = await page.evaluate(async () => {
    const zOf = () => { const g = l3sGroup('ground2d'); const out = []; g.children.forEach(m => { if (m.userData.orthoZ) { const bb = new THREE.Box3().setFromObject(m); out.push(Math.round((bb.min.z + l3.O[2]) * 100) / 100); } }); return out; };
    const base = zOf(); l3orthoZOpen('o1'); const inp = document.getElementById('v3OzVal'); inp.value = '12,5'; inp.dispatchEvent(new Event('change', { bubbles: true }));
    const live = zOf(); await new Promise(r => setTimeout(r, 900)); const rebuilt = zOf(); const rec = siteItems.find(x => x.id === 'o1'); const savedZ = rec ? rec.zAbs : 'ingen post';
    document.querySelector('[data-oz="reset"]').click(); await new Promise(r => setTimeout(r, 900)); const reset = zOf();
    return { base, live, rebuilt, saved: savedZ, reset, resetRec: (siteItems.find(x => x.id === 'o1') || {}).zAbs === undefined ? 'borta' : 'kvar' };
  });
  console.log('ortofoto z', JSON.stringify(zr));
  if (!zr.live.length || !zr.live.every(z => Math.abs(z - 12.502) < 0.02 || Math.abs(z - 12.5) < 0.02) || !zr.rebuilt.every(z => Math.abs(z - 12.5) < 0.02) || zr.saved !== 12.5 || zr.reset.some(z => Math.abs(z - 12.5) < 0.02) || zr.resetRec !== 'borta') fail('Ortofotots z-höjd: ' + JSON.stringify(zr));
  // Ljusstyrka, kontrast, mättnad och opacitet
  const ad = await page.evaluate(async () => {
    const mats = () => { const out = []; l3sGroup('ground2d').children.forEach(m => { if (m.material && m.material.userData && m.material.userData.ozU) out.push(m.material); }); return out; };
    l3orthoZClose(); l3orthoZOpen('o1'); await new Promise(r => setTimeout(r, 50));
    const set = (k, v) => { const r = document.querySelector('[data-ozadj="' + k + '"]'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); };
    set('b', 150); set('c', 120); set('s', 40); await new Promise(r => setTimeout(r, 200));
    const u = mats().map(m => [m.userData.ozU.b.value, m.userData.ozU.c.value, m.userData.ozU.s.value]);
    l3Render(); await new Promise(r => setTimeout(r, 200)); l3.renderer.compile(l3.scene, l3.camera); l3.renderer.render(l3.scene, l3.camera); window.__pk = mats().map(m => { const pr = l3.renderer.properties.get(m); return pr && pr.currentProgram ? String(pr.currentProgram.cacheKey).slice(-60) : 'inget program'; }); const prog = mats().length > 0 && mats().every(m => { const pr = l3.renderer.properties.get(m); return !!(pr && pr.currentProgram && pr.currentProgram.cacheKey && /ozadj/.test(pr.currentProgram.cacheKey)); });
    const op = document.querySelector('[data-ozop]'); op.value = 60; op.dispatchEvent(new Event('input', { bubbles: true })); const full = l3sGroup('ground2d').children.find(m => m.userData.orthoFull === 'o1'); const opLive = full.material.opacity; op.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 900)); const rec = siteItems.find(x => x.id === 'o1'), saved = { ...rec.adj }, op2 = ls('ortho:o1').opacity;
    const rebuilt = mats().map(m => m.userData.ozU.b.value);
    document.querySelector('[data-oz="resetimg"]').click(); await new Promise(r => setTimeout(r, 900));
    return { pk: window.__pk, u, prog, opLive, saved, op2, rebuilt, after: { adj: rec.adj === undefined, op: ls('ortho:o1').opacity }, uAfter: mats().map(m => m.userData.ozU.b.value) };
  });
  console.log('ortofoto ljus', JSON.stringify(ad));
  if (!ad.u.length || !ad.u.every(x => Math.abs(x[0] - 1.5) < 1e-6 && Math.abs(x[1] - 1.2) < 1e-6 && Math.abs(x[2] - 0.4) < 1e-6) || !ad.prog || Math.abs(ad.opLive - 0.6) > 1e-6 || ad.saved.b !== 1.5 || ad.op2 !== 60 || !ad.rebuilt.every(b => b === 1.5) || !ad.after.adj || ad.after.op !== 100 || !ad.uAfter.every(b => b === 1)) fail('Ortofotots ljus och inställningar: ' + JSON.stringify(ad));
  const gle = glErr.filter(e => /shader|program|GLSL|WebGL/i.test(e)); if (gle.length) fail('Shaderfel: ' + gle.join(' | ').slice(0, 400));
  const err = errors.filter(e => !/updateWorldMatrix|reading 'visible'/.test(e)); if (err.length) fail('Fel i sidan: ' + err.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dortho');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
