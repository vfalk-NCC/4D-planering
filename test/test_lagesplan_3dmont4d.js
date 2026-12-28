// Montageordningen som 4D (Victor 2026-12-28, efter 4DX): flera kranar i samma lyft, senast kända läge, materialtransport, kalender och automatiska steg.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9941;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const row = (id, guid, name, activity, s, e) => ({ id, object_id: guid, object_name: name, activity, area: 'Tak', start_date: s, end_date: e, progress: 0 });
const PP = [
  row('a1', 'BAGE1', 'Båge 1', 'Montage båge 1', '2026-10-12', '2026-10-16'),
  row('a2', 'BALK1', 'Balk 1', 'Montage balk 1', '2026-10-14', '2026-10-20'),
  row('a3', '', '', 'Montage pelare K10', '2026-10-21', '2026-10-23'),
  row('a4', '', '', 'Städning', '2026-10-24', '2026-10-24'),
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.css') ? 'text/css' : q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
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




    // Scen: två LR 1300, en lastbil, ett upplag och stål: en 36 m båge i två halvor, en balk och en pelare.
    await page.evaluate(async () => {
      const O = l3.O, X = (dx, dy) => [O[0] + dx, O[1] + dy, O[2]], KR = 'model:kran-liebherr-lr1300-main29m-main83deg-jib47m-cw124t';
      const add = (type, at, extra) => { const p = Object.assign(placeNew(type, at), extra || {}); placements.push(p); l3AddPlacementMesh(p); return p; };
      add(KR, X(-14, 0), { id: 'kr1', name: 'Kran 1', rot: 0 }); add(KR, X(14, 0), { id: 'kr2', name: 'Kran 2', rot: 180 }); add('mach:truck', X(-40, -30), { id: 'lb1', name: 'Lastbil', rot: 0 });
      const gz = l3GroundZ(), F = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
      const S = [['BAGE1', 'Båge 1', -18, 16, 12, 18, 1.2, 1.6], ['BAGE2', 'Båge 2', 0, 16, 12, 18, 1.2, 1.6], ['BALK1', 'Balk 1', -20, 14, 8, 8, 0.6, 0.8], ['K10G', 'K10', 20, 14, 0, 0.8, 0.8, 8]], P = [], I = [];
      S.forEach(([, , x, y, z, dx, dy, dz], k) => { for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) P.push(x + a * dx, y + b * dy, gz + z + c * dz); I.push(...F.map(v => v + k * 8)); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(P.length).fill(0.55), 3)); g.setIndex(I); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), ranges = S.map((s, k) => ({ start: k * 8, count: 8, idxStart: k * 36, idxCount: 36, guid: s[0], name: s[1], base: [.55, .55, .55] }));
      mesh.userData.l3b = { ranges, hidden: new Set(), origIdx: g.index.array.slice() }; const m = { id: 'stal', name: 'Stål.ifc', visible: true, tris: 48, O: l3.O, meshes: [mesh], ranges }; l3b.models.push(m); l3.groups.bldg.add(mesh); mesh.userData.l3b.model = m;
      for (let k = 0; k < 80 && !['kr1', 'kr2'].every(id => l3.placeMeshes.get(id) && l3.placeMeshes.get(id).children.some(o => o.userData.kranSlew && o.children.length)); k++) await new Promise(r => setTimeout(r, 100));
      await l3plLoad(); l3Render();
      window.T = { o: g => ({ modelId: 'stal', modelName: 'Stål.ifc', objectId: g }), at: g => { const k = S.findIndex(s => s[0] === g), sim = T.P.mats, e = sim.get(mesh.uuid + ':' + k), s = S[k], c = [s[2] + s[5] / 2, s[3] + s[6] / 2]; if (!e || !e.T) return 'modell'; const q = l3sqAp(e.T, c[0], c[1]); return [Math.round(q[0]), Math.round(q[1]), Math.round((s[4] + e.T.z) * 10) / 10]; }, pose: (i, m) => { T.P = l3sqPose(i, m); l3sqDraw(i, m); return T.P; }, w: (x, y) => [l3.O[0] + x, l3.O[1] + y] };
    });
    // 1. Samma objekt i flera steg: lastbilen levererar halvorna, de läggs på förmonteringen och lyfts på plats med två kranar.
    const A = await page.evaluate(() => {
      const r = {}, o = T.o, W = T.w, z = l3GroundZ() + l3.O[2], both = [o('BAGE1'), o('BAGE2')];
      l3mt.cur = { id: 'S1', name: 'Båge', start: '2026-10-12', steps: [
        l3mtNewStep('Leverans', { start: '2026-10-12', objs: both, ev: [{ id: 'h1', k: 'haul', crane: 'lb1', min: 10, pts: [W(-50, 18), W(0, 18)] }] }),
        l3mtNewStep('Förmontering', { start: '2026-10-13', objs: both, ev: [{ id: 'l1', k: 'lift', crane: 'kr1', min: 20, from: 'last', objs: [o('BAGE1')], dest: [...W(0, 8), z] }, { id: 'l2', k: 'lift', crane: 'kr2', min: 20, from: 'last', objs: [o('BAGE2')], dest: [...W(0, 8), z] }] }),
        l3mtNewStep('Montage', { start: '2026-10-14', objs: both, ev: [{ id: 'l3', k: 'lift', crane: 'kr1', cr2: ['kr2'], min: 20, from: 'last' }] })] };
      l3mt.loaded = true; l3mt.follow = false; l3mtToggle(true); l3mt.i = l3mt.sel = 0; l3mtTouch(); l3mtApply({ noCam: true }); l3mtRender();
      const veh = l3.placeMeshes.get('lb1'); T.pose(0, 0); r.vehStart = [Math.round(veh.position.x), Math.round(veh.position.y)]; T.pose(0, 10); r.del = [T.at('BAGE1'), T.at('BAGE2')]; r.vehEnd = [Math.round(veh.position.x), Math.round(veh.position.y)]; r.vehVis = veh.visible;
      T.pose(1, 0); r.kept = T.at('BAGE1'); T.pose(1, 20); r.pre1 = [T.at('BAGE1'), T.at('BAGE2')]; T.pose(1, 40); r.pre = [T.at('BAGE1'), T.at('BAGE2')];
      T.pose(2, 0); r.rigid = l3sq.ov.size; let P = T.pose(2, 10); const h = [...P.hooks.values()]; r.hooks = h.length; r.hookGap = Math.round(Math.hypot(h[0][0] - h[1][0], h[0][1] - h[1][1]) * 10) / 10; r.sameZ = Math.abs(h[0][2] - h[1][2]) < 0.01;
      // krokarna sitter där kranarna pekar
      r.tip = [...P.hooks].every(([id, q]) => { const s = P.cranes.get(id), a = (s.rot + s.slew) * Math.PI / 180; return Math.hypot(s.x - l3.O[0] + s.r * Math.cos(a) - q[0], s.y - l3.O[1] + s.r * Math.sin(a) - q[1]) < 0.01; });
      // inga hopp i lastens väg
      let mx = 0, pv = null; for (let m = 0; m <= 20; m += 0.05) { P = l3sqPose(2, m); const e = [...P.mats.values()][0], T0 = e && e.T ? e.T : { x: 0, y: 0, z: 0 }; if (pv) mx = Math.max(mx, Math.hypot(T0.x - pv.x, T0.y - pv.y, T0.z - pv.z)); pv = T0; } r.jump = Math.round(mx * 100) / 100;
      T.pose(2, 20); r.fin = [T.at('BAGE1'), T.at('BAGE2')]; r.clean = l3sq.ov.size === 0;
      l3mtGo(2); r.ui = document.querySelectorAll('[data-sqf="cr2"]').length; return r;
    });
    console.log(J(A));
    if (A.vehStart.join() !== '-50,18' || A.vehEnd.join() !== '0,18' || !A.vehVis || J(A.del) !== '[[-9,18,1.3],[9,18,1.3]]') fail('Leverans med lastbil: ' + J(A));
    if (J(A.kept) !== J(A.del[0])) fail('Senast kända läge mellan stegen: ' + J(A));
    if (J(A.pre1[1]) !== J(A.del[1]) || J(A.pre) !== '[[-9,8,0.1],[9,8,0.1]]' || A.rigid !== 1) fail('Förmonteringen lägger delarna rätt mot varandra: ' + J(A));
    if (A.hooks !== 2 || A.hookGap !== 25.2 || !A.sameZ || !A.tip || A.jump > 1.5) fail('Lyft med två kranar: ' + J(A));
    if (A.fin.join() !== 'modell,modell' || !A.clean || A.ui < 1) fail('På plats i modellen: ' + J(A));
    console.log('OK: leverans, förmontering och lyft med två kranar utan kopior');
    // 2. Kalendern följer datumen
    const B = await page.evaluate(async () => {
      const r = {}, wait = ms => new Promise(f => setTimeout(f, ms)); document.querySelector('[data-m4="cal"]').click(); await wait(50); const D = (d, h) => Date.parse(d + 'T00:00:00Z') + h * 36e5;
      r.on = l3m4On() && !!document.getElementById('v3M4Date') && !document.querySelector('.v3-sq-bar'); l3m4Seek(D('2026-10-14', 12)); r.date = document.getElementById('v3M4Date').textContent; r.now = document.querySelector('.v3-m4-now').textContent; r.air = l3sq.ov.size; r.ph = l3mtCache().ph.join();
      l3mt.cur.steps[2].start = '2026-10-20'; l3mtTouch(); l3m4Seek(D('2026-10-14', 12)); r.moved = document.querySelector('.v3-m4-now').textContent; l3m4Seek(D('2026-10-20', 12)); r.moved2 = document.querySelector('.v3-m4-now').textContent;
      l3mt.cur.steps[2].start = '2026-10-13'; l3mtTouch(); l3mtRender(); r.warn = l3m4Cal().warn.map(w => w.txt); l3mt.cur.steps[2].start = '2026-10-14'; l3mtTouch();
      l3m4.dur = 20; l3m4.t = l3m4Cal().lo; const t0 = l3m4.t; l3m4Play(); await wait(700); l3m4Play(); r.played = l3m4.t > t0 && !l3m4.play; document.querySelector('[data-m4="cal"]').click(); await wait(50); r.warn0 = l3m4Cal().warn.length; r.off = !l3m4On() && !document.getElementById('v3M4Date'); return r;
    });
    console.log(J(B));
    if (!B.on || !/14 okt/.test(B.date) || !/Kran 1 \+ Kran 2/.test(B.now) || B.air !== 1 || B.ph !== 'done,done,cur') fail('Kalendern: ' + J(B));
    if (/Lyft/.test(B.moved) || !/Lyft/.test(B.moved2)) fail('Lyftet följer med när datumet ändras: ' + J(B));
    if (!B.warn.some(w => /Kran 1 är bokad i både/.test(w)) || !B.played || !B.off || B.warn0) fail('Dubbelbokning, uppspelning och av: ' + J(B));
    console.log('OK: kalendern följer datumen och hittar dubbelbokad kran');
    // 3. Bygg automatiskt från tidplanen
    const G = await page.evaluate(async () => {
      const r = {}, wait = ms => new Promise(f => setTimeout(f, ms)); l3mt.cur = { id: 'S2', name: 'Auto', start: '2026-10-12', steps: [] }; l3mt.i = l3mt.sel = 0; l3mtTouch(); l3mtRender();
      document.querySelector('[data-m4="auto"]').click(); await wait(200); r.list = l3m4.auto.list.map(x => [x.a.name, x.n, x.hit.join()]); r.none = l3m4.auto.none; document.querySelector('[data-m4="ago"]').click(); await wait(100);
      r.steps = l3mt.cur.steps.map(s => [s.kind, s.name, (s.ev || []).map(e => [e.crane, e.name, l3sqSim().xs.find(x => x.ev === e).m.reach <= 1.02])]); r.dirty = l3mt.dirty; r.msg = l3mt.msg;
      // tidplanen ändras: steget och lyftet flyttas med
      const s0 = l3mtCache().views[1].s; l3pl.rows.find(x => x.id === 'a2').start_date = '2026-10-26'; l3pl.rows.find(x => x.id === 'a2').end_date = '2026-10-30'; await wait(600); l3mtRender(); const c = l3m4Cal(), x = c.xs.find(q => q.i === 1); r.follow = [s0, l3mtCache().views[1].s, l3m4Iso(x.a), l3m4Iso(x.b - 1)];
      return r;
    });
    console.log(J(G));
    if (J(G.list) !== J([['Montage båge 1', 1, ''], ['Montage balk 1', 1, ''], ['Montage pelare K10', 1, 'k10']]) || G.none !== 1) fail('Förslag från tidplanen: ' + J(G));
    if (G.steps.length !== 3 || !G.steps.every(s => s[0] === 'act' && s[2].length === 1 && s[2][0][2]) || !G.dirty) fail('Steg och lyft skapas: ' + J(G));
    if (J(G.follow) !== J(['2026-10-14', '2026-10-26', '2026-10-26', '2026-10-30'])) fail('Tidplanen styr lyftet: ' + J(G));
    // stängs panelen är allt tillbaka
    const Z = await page.evaluate(() => { l3mtToggle(false); const p = placements.find(q => q.id === 'lb1'), g = l3.placeMeshes.get('lb1'); return { ov: l3sq.ov.size, g: !l3sq.G, x: Math.round(g.position.x), px: p.x - l3.O[0], vis: g.visible, off: (l3b.models.find(m => m.id === 'stal').meshes[0].userData.l3b.animOff || new Set()).size }; });
    if (Z.ov || !Z.g || Z.x !== -40 || Z.px !== -40 || !Z.vis || Z.off) fail('Återställning: ' + J(Z));
    console.log('OK: automatiska steg och lyft följer tidplanen, allt återställs');
    const shots = process.env.M4PNG;
    if (shots) {
      await page.setViewportSize({ width: 1800, height: 1150 });
      await page.evaluate(() => { const o = T.o, W = T.w, z = l3GroundZ() + l3.O[2], both = [o('BAGE1'), o('BAGE2')]; l3mt.cur = { id: 'S1', name: 'Takbåge', start: '2026-10-12', steps: [l3mtNewStep('Leverans takbåge', { start: '2026-10-12', objs: both, ev: [{ id: 'h1', k: 'haul', crane: 'lb1', min: 10, pts: [W(-50, 18), W(0, 18)] }] }), l3mtNewStep('Förmontering', { start: '2026-10-13', objs: both, ev: [{ id: 'l1', k: 'lift', crane: 'kr1', min: 20, from: 'last', objs: [o('BAGE1')], dest: [...W(0, 8), z] }, { id: 'l2', k: 'lift', crane: 'kr2', min: 20, from: 'last', objs: [o('BAGE2')], dest: [...W(0, 8), z] }] }), l3mtNewStep('Montage takbåge', { start: '2026-10-14', objs: both, ev: [{ id: 'l3', k: 'lift', crane: 'kr1', cr2: ['kr2'], min: 20, from: 'last', name: 'takbågen' }] })] }; l3mtToggle(true); l3mt.i = l3mt.sel = 2; l3mtTouch(); l3mtSetH(330); l3mtApply({ noCam: true, full: true }); l3m4Set(true); l3mtRender(); l3FlyTo(new THREE.Vector3(-4, 14, l3GroundZ() + 8), 95, new THREE.Vector3(-0.35, 1, 0.4), 0); });
      for (const [n, t] of [['leverans', '2026-10-12T14:00:00Z'], ['formontering', '2026-10-13T18:00:00Z'], ['tvakranar', '2026-10-14T14:00:00Z']]) { await page.evaluate(t => { l3m4Seek(Date.parse(t)); }, t); await page.waitForTimeout(500); await page.screenshot({ path: `${shots}-${n}.png` }); }
      await page.evaluate(() => { l3m4Set(false); l3mtSetH(600); l3mtRender(); }); await page.waitForTimeout(300); await (await page.$('#v3MontDock')).screenshot({ path: `${shots}-panel.png` });
      await page.evaluate(async () => { l3mt.cur.steps = []; l3mtTouch(); await l3m4AutoOpen(); }); await page.waitForTimeout(300); await (await page.$('#v3MontDock')).screenshot({ path: `${shots}-auto.png` });
    }
    // panelens val: andra kranen bort, till en punkt (klickläge), senast kända läge av och på
    const U = await page.evaluate(async () => {
      const r = {}, wait = ms => new Promise(f => setTimeout(f, ms)), set = (q, v) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, both = [T.o('BAGE1'), T.o('BAGE2')];
      l3mt.cur = { id: 'S3', name: 'UI', start: '2026-10-12', steps: [l3mtNewStep('Lyft', { start: '2026-10-12', objs: both })] }; l3mtToggle(false); l3mtToggle(true); l3mt.i = l3mt.sel = 0; l3mtTouch(); l3mtRender();
      document.querySelector('[data-sq="add"][data-k="lift"]').click(); await wait(30); const ev = l3mt.cur.steps[0].ev[0]; r.from = ev.from; const other = ev.crane === 'kr1' ? 'kr2' : 'kr1';
      set('[data-sqf="cr2"]', other); r.two = (ev.cr2 || []).join() === other; set('[data-sqf="cr2"]', ''); r.one = !ev.cr2;
      set('[data-sqf="dest"]', 'p'); r.dest = !!ev.dest && l3sq.pick && l3sq.pick.mode === 'dest'; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.esc = !l3sq.pick && !!ev.dest; set('[data-sqf="dest"]', ''); r.model = !ev.dest;
      document.querySelector('[data-sq="add"][data-k="haul"]').click(); await wait(30); const h = l3mt.cur.steps[0].ev[1]; r.haul = h.crane === 'lb1' && l3sq.pick && l3sq.pick.mode === 'path'; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.warn = [...document.querySelectorAll('.v3-sq-warn')].map(x => x.textContent).join();
      l3mtToggle(false); return r;
    });
    console.log(J(U));
    if (U.from !== 'last' || !U.two || !U.one || !U.dest || !U.esc || !U.model || !U.haul || !/rita en bana/.test(U.warn)) fail('Panelens val: ' + J(U));
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3dmont4d');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
