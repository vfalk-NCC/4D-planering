// Uppdragsgenomgång (Victor 2026-12-20): filmisk genomspelning av veckan – rutter, kranlyft med lyftzon, krockkontroll i tid, mörkt läge.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9931;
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



    // Scen: två pelare (planerade lådor) inom mobilkranens räckvidd, ett upplag, ett tak utanför, grävmaskin och lastbil som kör in i lyftzonen.
    const O = await page.evaluate(() => {
      const O = l3.O, X = (dx, dy) => [O[0] + dx, O[1] + dy, O[2]];
      positions = [
        { id: 'p1', x0: O[0] + 14, x1: O[0] + 15, y0: O[1] + 4, y1: O[1] + 5, z0: 0, z1: 9 },
        { id: 'p2', x0: O[0] + 14, x1: O[0] + 15, y0: O[1] - 6, y1: O[1] - 5, z0: 0, z1: 9 },
        { id: 'p3', x0: O[0] + 80, x1: O[0] + 100, y0: O[1] + 40, y1: O[1] + 60, z0: 8, z1: 10 }];
      const add = (type, at, extra) => { const p = Object.assign(placeNew(type, at), extra || {}); placements.push(p); l3AddPlacementMesh(p); return p; };
      add('mobilkran', X(0, 0), { name: 'Mobilkran 1' }); add('upplag', X(-10, 18), { name: 'Upplag stål' });
      add('mach:excavator', X(60, 0), { name: 'Grävmaskin 1', anim: [{ date: '2026-10-12', x: O[0] + 60, y: O[1], dz: 0, rot: 0 }, { date: '2026-10-13', x: O[0] + 10, y: O[1] + 5, dz: 0, rot: 0 }] });
      add('mach:truck', X(60, 10), { name: 'Lastbil 1', anim: [{ date: '2026-10-12', x: O[0] + 62, y: O[1] + 3, dz: 0, rot: 0 }, { date: '2026-10-13', x: O[0] + 13, y: O[1] + 6, dz: 0, rot: 0 }] });
      l3Render(); return O;
    });
    await page.evaluate(() => l3brOpen()); await page.waitForFunction(() => l3br.on && l3br.beats.length > 1, null, { timeout: 10000 });
    const R = await page.evaluate(() => ({ ev: l3br.ev.map(e => [e.type, e.name, e.sub]), cl: l3br.clashes.map(c => [c.kind, c.a, c.b]), len: l3br.len, beats: l3br.beats.length, panel: document.querySelector('#v3Brief .v3br-panel').textContent, menu: l3Commands().some(c => /Uppdragsgenomgång/.test(c.label)) }));
    console.log(JSON.stringify(R.ev), JSON.stringify(R.cl));
    const lifts = R.ev.filter(e => e[0] === 'lift'), routes = R.ev.filter(e => e[0] === 'route'), works = R.ev.filter(e => e[0] === 'work');
    if (lifts.length !== 2 || !/Mobilkran 1/.test(lifts[0][2]) || !/upplag stål/.test(lifts[0][2])) fail('Två lyft från upplaget med mobilkranen: ' + J(lifts));
    if (routes.length !== 2) fail('Två transporter: ' + J(routes));
    if (works.length !== 1 || works[0][1] !== 'Takmontage') fail('Taket utanför räckvidden är ett arbete: ' + J(works));
    if (!R.cl.some(c => c[0] === 'mz' && c[1] === 'Grävmaskin 1')) fail('Grävmaskinen i lyftzonen ska vara en konflikt: ' + J(R.cl));
    if (!R.cl.some(c => c[0] === 'mm')) fail('Grävmaskinen och lastbilen på samma plats: ' + J(R.cl));
    if (!R.menu || !/konflikter/.test(R.panel)) fail('Kommando och panel: ' + J(R));
    console.log(`OK: ${R.ev.length} steg (${lifts.length} lyft, ${routes.length} transporter, ${works.length} arbete, ${R.cl.length} konflikter), ${R.len.toFixed(1)} s`);

    // Spela: varje steg ritas utan fel, linjerna ritas fram, maskinen flyttas.
    const shots = process.env.BRIEFPNG;
    const st = await page.evaluate(() => {
      const out = [];
      l3br.beats.forEach((b, i) => { l3br.T = b.t + b.d * 0.6; l3br.beatIx = -1; l3brApply(l3br.T, true, true); l3brRenderScene(); l3brHud(); out.push(b.kind === 'ev' ? b.e.type : b.kind); });
      const lift = l3br.ev.find(e => e.type === 'lift'); l3br.T = l3br.beats[lift.beat].t + l3br.beats[lift.beat].d * 0.5; l3brApply(l3br.T, true, true);
      const prog = lift.line.mats[0].uniforms.prog.value, zone = lift.zone.grp.visible;
      const r = l3br.ev.find(e => e.type === 'route'); l3br.T = l3br.beats[r.beat].t + l3br.beats[r.beat].d * 0.5; l3brApply(l3br.T, true, true);
      const g = l3.placeMeshes.get(r.p.id), gx = g.position.x + l3.O[0];
      return { out, prog, zone, gx, rprog: r.line.mats[0].uniforms.prog.value };
    });
    if (!(st.prog > 0.2 && st.prog < 0.9) || !st.zone || !(st.gx - O[0] < 60 && st.gx - O[0] > 10) || !(st.rprog > 0.05 && st.rprog < 0.98)) fail('Uppspelningen: ' + J(st));
    console.log('OK: alla steg ritade (' + st.out.join(', ') + '), lyftbanan ' + Math.round(st.prog * 100) + ' %, maskinen på x+' + (st.gx - O[0]).toFixed(1));

    // Mörka läget: bilden är mörk med ljusa linjer.
    const px = await page.evaluate(() => { const b = l3br.beats.find(x => x.kind === 'ev' && x.e.type === 'lift'); l3br.T = b.t + b.d * 0.55; l3br.beatIx = -1; l3brApply(l3br.T, true, true); l3brRenderScene(); const gl = l3.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); let dark = 0, bright = 0, n = 0; for (let i = 0; i < a.length; i += 4 * 97) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; n++; if (l < 40) dark++; if (l > 160) bright++; } return { dark: dark / n, bright: bright / n }; });
    if (!(px.dark > 0.4) || !(px.bright > 0.0005)) fail('Mörkt läge med lysande linjer: ' + J(px));
    console.log(`OK: mörkt läge (${Math.round(px.dark * 100)} % mörkt, ${(px.bright * 100).toFixed(2)} % lysande)`);
    if (shots) {
      for (const [k, f] of [['intro', 0.55], ['route', 0.6], ['lift', 0.6], ['clash', 0.5], ['outro', 0.7]]) {
        await page.evaluate(([k, f]) => { const b = l3br.beats.find(x => (x.kind === 'ev' ? x.e.type : x.kind) === k); l3br.play = false; l3brPanelMin(k !== 'intro'); l3br.T = b.t + b.d * f; l3br.beatIx = -1; l3br.dirty = 'cam'; }, [k, f]);
        await page.waitForTimeout(500); await page.screenshot({ path: `${shots}-${k}.png` });
      }
    }
    // Spela i realtid en stund, stäng: allt återställt.
    const C = await page.evaluate(async () => { l3br.T = 0; l3brPlay(true); await new Promise(r => setTimeout(r, 1200)); const T = l3br.T; l3brClose(); return { T, on: l3br.on, el: !!document.getElementById('v3Brief'), cls: document.getElementById('v3Canvas').classList.contains('v3-br-on'), g: l3.scene.children.some(o => o.name === 'uppdragsgenomgang'), date: $('dateInput').value }; });
    if (!(C.T > 0.3) || C.on || C.el || C.cls || C.g || C.date !== '2026-10-12') fail('Uppspelning och stängning: ' + J(C));
    console.log('OK: spelades ' + C.T.toFixed(1) + ' s och stängdes, datumet tillbaka');
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3dbrief');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
