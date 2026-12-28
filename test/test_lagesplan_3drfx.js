// Renderingens effekter (Victor 2026-12-28): djup i berg, växter, urklippta nät, speglande och strömmande vatten, pölar, partiklar, ljusstrålar, lampor och natt.
// Allt ska finnas bara i den renderade bilden: scenen ska vara orörd efteråt.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9911;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const PP = [
  { id: 'p1', group_id: 'G1', object_id: '1hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K10', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-05', end_date: '2026-10-16', progress: 40, baseline_start_date: '2026-10-08', baseline_end_date: '2026-10-19' },
  { id: 'p2', group_id: 'G1', object_id: '2hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K11', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-06', end_date: '2026-10-18', progress: 20 },
  { id: 'p3', object_id: '3hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Tak', activity: 'Takmontage', area: 'Hus B', contractor: 'Peab', start_date: '2026-11-02', end_date: '2026-11-20', progress: 0 },
  { id: 'p4', object_id: '4hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Fasad', activity: 'Fasadmontage', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-17', end_date: '2026-10-20', progress: 0, depends_on: ['p1'] },
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : q.url.includes('.css') ? 'text/css' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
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
    const J = v => JSON.stringify(v);
    const R = await page.evaluate(async () => {
      const O = l3.O, P = (x, y) => [O[0] + x, O[1] + y], box = (x, y, L, B, H, c, z = 0) => { const p = placeNew('lada', [O[0] + x, O[1] + y, O[2] + z]); Object.assign(p, { L, B, H, color: c }); placements.push(p); l3AddPlacementMesh(p); return p; };
      const berg = box(0, 40, 20, 4, 8, '#777777'), rod = box(0, 22, 6, 1, 5, '#e01010'), nat = box(12, 20, 5, 0.06, 2, '#999999');
      l3rmSetRule({ t: 'obj', ref: berg.id }, 'berg'); l3rmSetRule({ t: 'obj', ref: nat.id }, 'stangsel'); l3rmSetGroundBase('grus');
      l3rmAddArea({ kind: 'area', pts: [P(-12, 8), P(12, 8), P(12, 20), P(-12, 20)], mat: 'vatten' }); l3rmAddArea({ kind: 'area', pts: [P(-40, 25), P(-20, 25), P(-20, 45), P(-40, 45)], mat: 'gras' }); l3rxAreaSet(l3rmData().ground.areas[1].id, { veg: 'skog' });
      window.CAM = (p, t) => { l3.camera.position.set(...p); l3.orbit.target.set(...t); l3.orbit.update(); l3.camera.updateMatrixWorld(); };
      window.DAT = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data; window.DIFF = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4) / 3; };
      // skillnad mellan bilder som 20×20-rutor: slumpmönstret (olika per ruta i bilden) räknas inte, bara riktiga fel
      window.BLK = (a, b, w, h) => { let mx = 0, s = 0, n = 0; for (let y = 0; y + 20 <= h; y += 20) for (let x = 0; x + 20 <= w; x += 20) { let p = 0, q = 0; for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) { const k = ((y + j) * w + x + i) * 4; p += a[k] + a[k + 1] + a[k + 2]; q += b[k] + b[k + 1] + b[k + 2]; } const d = Math.abs(p - q) / 1200; mx = Math.max(mx, d); s += d; n++; } return [s / n, mx]; };
      window.LUM = d => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; };
      const snap = () => { const o = []; l3.scene.traverse(m => o.push([m.uuid, m.visible, m.castShadow, m.geometry && m.geometry.uuid, m.material && !Array.isArray(m.material) && m.material.uuid, !!m.customDepthMaterial].join())); return o.join(';'); };
      CAM([0, -8, 4], [0, 20, 1]); const base = { width: 480, height: 270, samples: 3, bloom: 0, env: { time: 'formiddag' } }, au = l3.renderer.shadowMap.autoUpdate; await l3rnRender({ ...base, samples: 1, materials: false }); const s0 = snap();   // första bilden lägger in visningslägets egna hjälpnät
      const on = await l3rnRender(base), st = { ...l3rx.stats }, off = await l3rnRender({ ...base, fx: { refl: false } }), same = snap() === s0 && l3.renderer.shadowMap.autoUpdate === au;
      // rött i vattnet (under den röda lådan) = spegelbilden
      const red = d => { let n = 0; for (let y = 150; y < 270; y++) for (let x = 180; x < 300; x++) { const i = (y * 480 + x) * 4; if (d[i] > d[i + 1] * 1.35 && d[i] > d[i + 2] * 1.35) n++; } return n; };
      const g = [...l3rx.disp.values()][0], z = g.attributes.position; let hole = 0, mx = 0; { const m = new Map(); for (let i = 0; i < g.index.count; i += 3) for (let k = 0; k < 3; k++) { const a = g.index.getX(i + k), b = g.index.getX(i + (k + 1) % 3), q = Math.min(a, b) + '_' + Math.max(a, b); m.set(q, (m.get(q) || 0) + 1); } m.forEach(v => { if (v !== 2) hole++; }); g.computeBoundingBox(); mx = g.boundingBox.max.x - g.boundingBox.min.x; }
      return { st, same, redOn: red(DAT(on.canvas)), redOff: red(DAT(off.canvas)), hole, verts: z.count, wide: mx };
    });
    console.log('effekter:', J(R));
    if (R.st.displaced !== 1 || R.verts < 5000 || R.hole) fail('Berget ska delas till en tät yta med riktigt djup: ' + J(R));
    if (R.st.plants < 8 || R.st.water !== 1) fail('Skog och vatten ska finnas i bilden: ' + J(R));
    if (!(R.redOn > R.redOff + 150)) fail('Vattnet ska spegla den röda lådan: ' + J(R));
    if (!R.same) fail('Scenen ska vara orörd efter renderingen: ' + J(R));
    console.log('OK: djup i berg (' + R.verts + ' hörn, tätt), skog (' + R.st.plants + ' träd), spegling i vatten, scenen orörd');
    const F = await page.evaluate(async () => {
      const O = l3.O, base = { width: 360, height: 200, samples: 2, bloom: 0, env: { time: 'formiddag' } }, a = l3rmData().ground.areas[0], w = () => l3rx.water.get(a.id).map, V = (m, x, y) => { const i = Math.floor((x - m.box.x) / m.box.z * m.n), j = Math.floor((y - m.box.y) / m.box.w * m.n), e = (j * m.n + i) * 4; return [m.data[e] / 127.5 - 1, m.data[e + 1] / 127.5 - 1, m.data[e + 2] / 255]; };
      l3rxAreaSet(a.id, { fdir: 90, flow: 1.5 }); CAM([0, 2, 7], [0, 14, 0]); const t0 = await l3rnRender({ ...base, time: 0 }), t1 = await l3rnRender({ ...base, time: 0.7 }), t0b = await l3rnRender({ ...base, time: 0 }), mid = V(w(), 0, 14), edge = V(w(), 0, 8.2);
      const pel = placeNew('lada', [O[0] + 0, O[1] + 14, O[2] - 1]); Object.assign(pel, { L: 2, B: 2, H: 3, color: '#888888' }); placements.push(pel); l3AddPlacementMesh(pel); await l3rnRender({ ...base, samples: 1 }); const side = V(w(), 0, 15.8), ob = w().obstacles;
      const d = l3rxAdd('damm', [O[0] + 3, O[1] + 6, O[2]]); const p0 = await l3rnRender({ ...base, time: 0 }), p1 = await l3rnRender({ ...base, time: 2 }), p0b = await l3rnRender({ ...base, time: 0 }); l3rxRemove(d.id);
      return { flow: DIFF(DAT(t0.canvas), DAT(t1.canvas)), again: DIFF(DAT(t0.canvas), DAT(t0b.canvas)), mid, edge, side, ob, part: DIFF(DAT(p0.canvas), DAT(p1.canvas)), pagain: DIFF(DAT(p0.canvas), DAT(p0b.canvas)) };
    });
    console.log('ström och partiklar:', J(F));
    if (!(F.flow > 0.2) || F.again > 0.01) fail('Vattnet ska strömma med filmens tid och bli likadant för samma tid: ' + J(F));
    if (!(F.mid[0] > 0.4 && Math.abs(F.mid[1]) < 0.1 && F.edge[2] < 0.3) || F.ob !== 2 || !(F.side[0] > F.mid[0])) fail('Flödeskartan ska gå österut, känna stranden och gå fortare förbi pelaren: ' + J(F));
    if (!(F.part > 0.05) || F.pagain > 0.01) fail('Dammet ska röra sig med tiden och vara förutsägbart: ' + J(F));
    console.log('OK: flödeskarta med pelare, strömmen och dammet följer filmens tid');
    const N = await page.evaluate(async () => {
      const O = l3.O, base = { width: 360, height: 200, samples: 2, bloom: 0 }; CAM([0, -8, 5], [0, 20, 2]);
      const day = await l3rnRender({ ...base, env: { time: 'dag' } }), nat = await l3rnRender({ ...base, env: { time: 'natt' } }), it = l3rxAdd('mast', [O[0] - 9, O[1] + 24, O[2]]), lit = await l3rnRender({ ...base, env: { time: 'natt' } }), ls = l3rx.stats.lamps, dark = await l3rnRender({ ...base, env: { time: 'natt' }, fx: { lamps: 'off' } }); l3rxRemove(it.id);
      const vol = await l3rnRender({ ...base, env: { time: 'dag' }, fx: { vol: 0.7 } });
      const big = { width: 700, height: 390, samples: 2, bloom: 0, env: { time: 'formiddag', wet: 0.8 }, fx: { vol: 0.4 } }, one = await l3rnRender({ ...big, tile: 4096 }), pud = l3rx.stats.puddles, many = await l3rnRender({ ...big, tile: 512 }), rep = await l3rnRender({ ...big, tile: 4096 });
      let lights = 0; l3.scene.traverse(o => { if (o.isSpotLight || o.isPointLight) lights++; });
      return { day: LUM(DAT(day.canvas)), night: LUM(DAT(nat.canvas)), lit: LUM(DAT(lit.canvas)), dark: LUM(DAT(dark.canvas)), ls, lights, vol: DIFF(DAT(day.canvas), DAT(vol.canvas)), tiles: many.tiles, rep: DIFF(DAT(one.canvas), DAT(rep.canvas)), tile: BLK(DAT(one.canvas), DAT(many.canvas), 700, 390), pud };
    });
    console.log('natt och ljus:', J(N));
    if (!(N.night < N.day * 0.4 && N.lit > N.dark + 2) || N.ls !== 1 || N.lights) fail('Natten ska vara mörk, masten ska lysa och lampan tas bort efteråt: ' + J(N));
    if (!(N.vol > 2)) fail('Ljusstrålarna ska synas i diset: ' + J(N));
    if (N.tiles < 2 || !(N.tile[0] < 0.8 && N.tile[1] < 8) || N.rep > 0.01 || !N.pud) fail('Spegling, pölar och dis ska bli lika i en rutindelad bild: ' + J(N));
    console.log('OK: natt, belysningsmast, ljusstrålar, pölar och rutindelad bild');
    // menyn: fliken Effekter, klicka ut en gran, markerat objekt får damm
    await page.evaluate(() => { CAM([0, -8, 12], [0, 14, 0]); l3rnUi.tab = 'effekter'; if (l3.sel) l3.sel.clear(); if (!document.getElementById('v3Render')) l3rnOpen(); clearTimeout(l3rnUi.prevT); l3rnTab('effekter'); });
    await page.click('#v3Render [data-rx="gran"]'); if (!(await page.evaluate(() => l3rx.pick && l3rx.pick.k === 'gran'))) fail('Knappen Gran ska starta placeringen');
    const pt = await page.evaluate(() => {   // en punkt mitt på vyn, inte under någon panel, och var på marken den hamnar
      const r = l3.renderer.domElement.getBoundingClientRect(), x = r.left + r.width * 0.5, y = r.top + r.height * 0.62, c = l3.camera; c.updateMatrixWorld();
      const p = c.position.clone(), d = new THREE.Vector3((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2, 0.5).unproject(c).sub(p), t = -p.z / d.z; return [x, y, document.elementFromPoint(x, y).tagName, p.x + d.x * t, p.y + d.y * t];
    });
    await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(400); await page.keyboard.press('Escape');
    const U = await page.evaluate(async () => {
      const it = l3rxCfg().items.slice(), pick = !!l3rx.pick, rows = document.querySelectorAll('#v3Render [data-xd]').length, veg = document.querySelectorAll('#v3Render [data-xv]').length, flow = document.querySelectorAll('#v3Render [data-xf]').length;
      const id = placements[1].id, call = (m, p) => l3api.methods[m](p); const e = await call('add_render_effect', { kind: 'damm', object_id: id }), got = await call('get_render_effects', {}); await call('set_render_effects', { light_shafts: 0.5 }); const saved = JSON.parse(JSON.stringify(plan.render.fx)); await call('remove_render_effect', { all: true }); await call('set_render_effects', { light_shafts: 0 });
      return { n: it.length, k: it[0] && it[0].k, p: it[0] && [it[0].p[0] - l3.O[0], it[0].p[1] - l3.O[1]], pick, rows, veg, flow, e, items: got.items.length, saved, after: plan.render.fx || null };
    });
    console.log('meny:', J(U), J(pt));
    if (U.n !== 1 || U.k !== 'gran' || Math.hypot(U.p[0] - pt[3], U.p[1] - pt[4]) > 0.5 || U.pick || U.rows !== 1 || U.veg !== 1 || U.flow !== 1) fail('Granen ska hamna där man klickar och synas i listan: ' + J(U));
    if (U.items !== 2 || U.saved.vol !== 0.5 || U.after) fail('Effekterna ska sparas i projektet och gå att ta bort: ' + J(U));
    console.log('OK: fliken Effekter – klicka ut en gran, koppla damm till objekt, sparas i projektet');
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3drfx');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
