// Montagesekvenser i Montageordningen (Victor 2026-12-21): kranen kör in, svänger och lyfter ett stålparti på plats – bara visning.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9937;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const PP = [
  { id: 'p1', group_id: 'G1', object_id: '1hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K10', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-12', end_date: '2026-10-16', progress: 40 },
  { id: 'p2', group_id: 'G1', object_id: '2hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K11', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-12', end_date: '2026-10-16', progress: 20 },
  { id: 'p3', object_id: '3hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Tak', activity: 'Takmontage', area: 'Hus B', contractor: 'Peab', start_date: '2026-10-13', end_date: '2026-10-14', progress: 0 },
  { id: 'p4', object_id: '4hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Fasad', activity: 'Fasadmontage', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-17', end_date: '2026-10-20', progress: 0, depends_on: ['p1'] },
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await require('./_dialogs').bridge(page);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('lagesplan-3d-prefs', JSON.stringify({ plan: true })); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
    await page.route('https://api.github.com/**', r => {
      const f = decodeURIComponent(new URL(r.request().url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
      if (global.__mockWrite && r.request().method() === 'PUT' && f === 'projects/p1/pp/plan_items.json') { try { const nw = JSON.parse(Buffer.from(JSON.parse(r.request().postData()).content, 'base64').toString()); PP.splice(0, PP.length, ...nw); } catch (e) { /* ignoreras */ } }
      if (r.request().method() !== 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 'x' } }) });
      const data = { 'projects/p1/pp/plan_items.json': PP, 'projects/p1/plan_items.json': [{ id: 'x1', object_id: 'X1', object_name: 'Bod', activity: 'Etablering bodar', area: 'Etablering', start_date: '2026-10-10', end_date: '2026-10-15' }], 'projects/p1/plan_milestones.json': [{ id: 'm1', name: 'Stomme klar', target_date: '2026-10-14', done: false }] }[f];
      r.fulfill(data ? { status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(JSON.stringify(data)).toString('base64'), sha: 's' }) } : { status: 404, body: '{}' });
    });
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
    await page.evaluate(async () => {
      plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
      pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
      renderPlanSelect(); await openPlan('A');
      $('dateInput').value = '2026-10-12';
      open3d();
    });
    await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer && typeof l3plRenderTab === 'function', null, { timeout: 15000 });
    await page.evaluate(() => { $('dateInput').value = '2026-10-12'; l3SyncDate(); });   // 3D startar på dagens datum – testet vill ha ett fast datum
    const J = v => JSON.stringify(v); await page.evaluate(() => { window.showSaveFilePicker = undefined; });




    // Scen: en LR 1300 ur kranbiblioteket, ett upplag och ett IFC-stålparti (två balkar) 18 m från kranen.
    const O = await page.evaluate(async () => {
      const O = l3.O, X = (dx, dy) => [O[0] + dx, O[1] + dy, O[2]];
      const add = (type, at, extra) => { const p = Object.assign(placeNew(type, at), extra || {}); placements.push(p); l3AddPlacementMesh(p); return p; };
      add('model:kran-liebherr-lr1300-main29m-main83deg-jib47m-cw124t', X(0, 0), { id: 'kr1', name: 'LR 1300', rot: 0 }); add('upplag', X(-6, 20), { id: 'up1', name: 'Upplag stål' });
      const gz = l3GroundZ(), box = (x, y, z, dx, dy, dz) => { const P = []; for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) P.push(x + a * dx, y + b * dy, z + c * dz); return P; };
      const P = [...box(16, -4, gz + 10, 1, 8, 1), ...box(20, -4, gz + 10, 1, 8, 1)], F = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
      const I = [...F, ...F.map(v => v + 8)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(48).fill(0.55), 3)); g.setIndex(I); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), ranges = [{ start: 0, count: 8, idxStart: 0, idxCount: 36, guid: 'B1', name: 'Balk 1', base: [.55, .55, .55] }, { start: 8, count: 8, idxStart: 36, idxCount: 36, guid: 'B2', name: 'Balk 2', base: [.55, .55, .55] }];
      mesh.userData.l3b = { ranges, hidden: new Set(), origIdx: g.index.array.slice() }; const m = { id: 'stal', name: 'Stål.ifc', visible: true, tris: 24, O: l3.O, meshes: [mesh], ranges }; l3b.models.push(m); l3.groups.bldg.add(mesh); mesh.userData.l3b.model = m;
      for (let k = 0; k < 60 && !(l3.placeMeshes.get('kr1') && l3.placeMeshes.get('kr1').children.some(o => o.userData.kranSlew && o.children.length)); k++) await new Promise(r => setTimeout(r, 100));
      l3Render(); return O;
    });
    const R = await page.evaluate(async () => {
      const r = {}, g = l3.placeMeshes.get('kr1'), base = { x: g.position.x, y: g.position.y, rz: g.rotation.z };
      l3mt.cur = { id: 'S1', name: 'Stålparti', start: '2026-10-12', steps: [l3mtNewStep('Etablering kran', { start: '2026-10-12' }), l3mtNewStep('Stålparti 1', { start: '2026-10-13', objs: [{ modelId: 'stal', modelName: 'Stål.ifc', objectId: 'B1' }, { modelId: 'stal', modelName: 'Stål.ifc', objectId: 'B2' }] })] };
      l3mt.loaded = true; l3mtToggle(true); l3mt.i = l3mt.sel = 0; l3mtTouch(); l3mtRender(); l3mtApply({ noCam: true });
      // steg 1: Kör in (via panelen) – banan läggs automatiskt, klickläget avbryts med Esc
      document.querySelector('[data-sq="add"][data-k="drive"][data-mode="in"]').click(); await new Promise(res => setTimeout(res, 50));
      r.picking = !!l3sq.pick; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.pickOff = !l3sq.pick;
      const ev1 = l3mt.cur.steps[0].ev[0]; ev1.pts = [[O0() - 50, O1() - 20], [O0() - 20, O1() - 20], [O0(), O1()]]; ev1.min = 12; l3mtTouch(); l3sq.sim = null;
      function O0() { return l3.O[0]; } function O1() { return l3.O[1]; }
      r.row1 = document.querySelectorAll('.v3-sq-ev').length;
      // innan steget: kranen syns inte (första händelsen är Kör in); halvvägs: på banan
      l3mtApply({ noCam: true }); r.hidden0 = l3sqSim().steps[0].start.get('kr1').vis === false; l3sqDraw(0, 0); l3sqDraw(0, 6); r.mid = [g.position.x + l3.O[0] - O0(), g.position.y + l3.O[1] - O1()].map(v => Math.round(v)); r.vis6 = g.visible; l3sqDraw(0, 12); r.end = [g.position.x, g.position.y].map(v => Math.round(v * 10) / 10);
      // steg 2: lyft stålpartiet från upplaget
      l3mtGo(1); l3mt.sel = 1; l3mtRender(); document.querySelector('[data-sq="add"][data-k="lift"]').click(); await new Promise(res => setTimeout(res, 50));
      const ev2 = l3mt.cur.steps[1].ev[0]; r.pick = ev2.pick && [Math.round(ev2.pick[0] - O0()), Math.round(ev2.pick[1] - O1())]; r.crane = ev2.crane;
      const u = mesh => mesh.userData.l3b, mesh = l3b.models.find(m => m.id === 'stal').meshes[0];
      l3sqDraw(1, 0); r.atPick = l3sq.ov.size === 1 && u(mesh).animOff.size === 2; const ov = [...l3sq.ov.values()][0]; ov.updateMatrixWorld(true); const c0 = new THREE.Box3().setFromObject(ov).getCenter(new THREE.Vector3());
      r.ovAtPick = [Math.round(c0.x + l3.O[0] - O0()), Math.round(c0.y + l3.O[1] - O1())];
      l3sqDraw(1, 10); const ov2 = [...l3sq.ov.values()][0]; ov2.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(ov2); r.airZ = Math.round(b2.min.z - l3GroundZ()); r.slewMid = Math.round(g.children.find(o => o.userData.kranSlew).rotation.z * 180 / Math.PI);
      r.lines = l3sq.G.userData.ln.geometry.getAttribute('position').count;
      l3sqDraw(1, 20); r.done = l3sq.ov.size === 0 && u(mesh).animOff.size === 0;
      // placeringen i 3D-editorn ändrades aldrig
      const p = placements.find(q => q.id === 'kr1'); r.pl = [p.x - O0(), p.y - O1(), p.rot || 0, p.slew || 0];
      // spela steget i realtid
      l3sq.spd = 0.1; l3sq.u = 0; document.querySelector('[data-sq="run"]').click(); await new Promise(res => setTimeout(res, 1200)); r.runU = l3sq.u; r.clk = document.querySelector('.v3-sq-clk').textContent;
      await new Promise(res => setTimeout(res, 2400)); r.ran = !l3sq.run && l3sq.u >= 19.9;
      // sparas i stegen
      r.saved = JSON.stringify(l3mt.cur.steps.map(s => (s.ev || []).map(e => e.k)));
      // stäng: kranen tillbaka där den står i editorn
      l3mtToggle(false); r.back = Math.abs(g.position.x - base.x) < 1e-6 && Math.abs(g.position.y - base.y) < 1e-6 && g.visible && !l3sq.G && !l3sq.ov.size;
      return r;
    });
    console.log(JSON.stringify(R), errors.slice(0, 3));
    if (!R.picking || !R.pickOff || R.row1 !== 1) fail('Kör in läggs till och klickläget: ' + J(R));
    if (!R.hidden0 || !R.vis6 || !(R.mid[0] < -5 && R.mid[0] > -40) || R.end[0] !== 0 || R.end[1] !== 0) fail('Kör in: ' + J(R));
    if (!R.pick || R.pick[0] !== -6 || R.pick[1] !== 20 || R.crane !== 'kr1') fail('Upplaget hittas: ' + J(R));
    if (!R.atPick || R.ovAtPick[0] !== -6 || R.ovAtPick[1] !== 20) fail('Lasten ligger på upplaget före lyftet: ' + J(R));
    if (!(R.airZ > 12) || !(R.lines >= 10)) fail('Lasten i luften med lina och slingor: ' + J(R));
    if (!R.done || R.pl.join() !== '0,0,0,0') fail('Efter lyftet och placeringen orörd: ' + J(R));
    if (!(R.runU > 0.5) || !R.ran || R.saved !== '[["drive"],["lift"]]' || !R.back) fail('Uppspelning, sparning och återställning: ' + J(R));
    console.log('OK: kör in, lyft från upplaget, uppspelning, placeringen orörd');
    const shots = process.env.MSPNG;
    if (shots) {
      await page.setViewportSize({ width: 1800, height: 1150 });
      await page.evaluate(() => { l3mt.loaded = true; l3mtToggle(true); l3mt.i = l3mt.sel = 1; l3mt.follow = false; l3mtTouch(); l3mtRender(); l3mtSetH(360); l3mtApply({ noCam: true }); const gz = l3GroundZ(); l3FlyTo(new THREE.Vector3(6, 6, gz + 22), 150, new THREE.Vector3(0.75, -1, 0.42), 0); });
      await page.waitForTimeout(600);
      for (const m of [0, 2, 4, 10, 17]) { await page.evaluate(m => { l3sq.u = m; l3sqDraw(1, m); l3sqBarSync(); l3Render(); }, m); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}-lyft-${m}.png` }); }
      await page.evaluate(() => { l3sqDraw(1, 10); l3sq.u = 10; l3mtSetH(560); l3mtRender(); l3sqBarSync(); }); await page.waitForTimeout(300); await (await page.$('#v3MontDock')).screenshot({ path: `${shots}-panel.png` });
    }
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3dmontseq');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
