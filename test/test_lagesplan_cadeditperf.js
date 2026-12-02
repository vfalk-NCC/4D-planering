// Redigera DXF-linjer i lägesplanen (Victor 2026-11-05): markera, ändra längd, flytta, vrid, ta bort, ångra och spara som ny DXF.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9113;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ scale: s, width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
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
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: /pako/.test(r.request().url()) ? `window.pako = { gzip: s => new TextEncoder().encode(String(s)), ungzip: (u, o) => new TextDecoder().decode(u) };` : PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData()); gh.set(f, Buffer.from(body.content, 'base64').toString());
    if (/ifc_groups\.json$/.test(f)) page.evaluate(t => { window.__gsaved = JSON.parse(t); }, gh.get(f)).catch(() => {});
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  await page.evaluate(async () => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    // stor syntetisk DXF: N polylinjer à 8 punkter i 6 lager + T texter
    const N = Number(window.__N || 20000), T = Number(window.__T || 3000), groups = [], rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let l = 0; l < 6; l++) { const p = []; for (let i = 0; i < N / 6; i++) { const x = rnd() * 90000, y = (rnd() - 0.5) * 60000, a = []; for (let k = 0; k < 8; k++) a.push(Math.round(x + k * 120 + rnd() * 40), Math.round(y + Math.sin(k) * 80 + rnd() * 40)); p.push(a); } const t = []; for (let i = 0; i < T / 6; i++) t.push([Math.round(rnd() * 90000), Math.round((rnd() - 0.5) * 60000), 500, 0, 'T' + l + '_' + i, 'lb']); groups.push({ l, c: ['#ff0000', '#0000ff', '#00aa00', '#aa00aa', '#888888', '#ff8800'][l], p, t }); }
    const rec = { id: 'c1', type: 'cad', name: 'Stor', path: 'x', colorMode: 'orig', weight: 1, layers: groups.map((g, i) => ({ name: 'L' + i, color: g.c, n: 1 })), stats: { lines: N, texts: T, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512300, 150100], groups }));
    renderCadSettings(); view.scale = 1; view.tx = 0; view.ty = 0; view.rot = 0; applyView();
  });
  await page.evaluate(() => { document.getElementById('cadSettings').classList.remove('hidden'); });
  const scr = (x, y) => page.evaluate(([x, y]) => { const p = mToPx([x, y]), s = stageToScreen(p), r = document.getElementById('viewport').getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, [x, y]);
  // zooma så att en del av ritningen ligger i bild
  await page.evaluate(() => { const p = mToPx([6512300 + 40, 150100]); view.scale = 4; view.tx = 400 - p[0] * 4; view.ty = 400 - p[1] * 4; applyView(); });
  const t0 = Date.now(); await page.evaluate(() => cdeStart('c1')); await page.waitForSelector('#cdeBar'); console.log('start ms', Date.now() - t0);
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const tm = (fn, n = 5) => page.evaluate(async ([src, n]) => { const f = eval('(' + src + ')'), ts = []; for (let i = 0; i < n; i++) { const t = performance.now(); await f(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return ts[Math.floor(n / 2)]; }, [fn.toString(), n]);
  await page.evaluate(() => { window.__m = (() => { const e = cde.ents.find(x => x.pts[0][0] > 6512300 + 36 && x.pts[0][0] < 6512300 + 44 && Math.abs(x.pts[0][1] - 150100) < 20); return e.pts[3]; })(); const p = mToPx(window.__m); view.scale = 4; const r = document.getElementById('viewport').getBoundingClientRect(); view.tx = r.width / 2 - p[0] * 4; view.ty = r.height / 2 - p[1] * 4; applyView(); renderCad(); });
  await frame();
  const R = { hit: await tm(() => cdeHit(window.__m)), cands: await tm(() => cdeHitCands(window.__m)), idx: await tm(() => { cde.ver++; return cdeIdx(); }), refresh: await tm(() => { cde.sel = new Set([cde.ents[Math.floor(Math.random() * 1000)].id]); cdeRefresh(); }), base: await tm(() => { cde.baseKey = ''; cde.paths = null; return cdeRenderCanvas(); }), pack: await tm(() => dxs.pack({ id: 'c1', name: 'x', ts: 1, next: 1, dirty: true, ents: cde.ents, texts: cde.texts, newLayers: [] })) };
  console.log('ms', JSON.stringify(Object.fromEntries(Object.entries(R).map(([k, v]) => [k, +v.toFixed(1)]))));
  if (R.hit > 3 || R.cands > 3 || R.idx > 60 || R.refresh > 40 || R.base > 60 || R.pack > 120) fail('För långsamt på en stor fil (20 000 linjer, 3 000 texter): ' + JSON.stringify(R));
  // riktiga musklick markerar linjen under pekaren
  const pos = await page.evaluate(() => { const p = mToPx(window.__m), s = stageToScreen(p), r = document.getElementById('viewport').getBoundingClientRect(); return { x: r.left + s[0], y: r.top + s[1] }; });
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); await page.mouse.click(pos.x, pos.y); await frame();
  const n = await page.evaluate(() => cde.sel.size); if (n !== 1) fail('Klick markerar linjen: ' + n);
  // markerad linje kan dras och ritas om utan att resten byggs om (cachen behålls)
  const k0 = await page.evaluate(() => cde.baseKey), v0 = await page.evaluate(() => cde.ver);
  await page.mouse.move(pos.x, pos.y); await page.mouse.down(); for (let i = 1; i <= 5; i++) { await page.mouse.move(pos.x + i * 8, pos.y + i * 3); await frame(); }
  const mid = await page.evaluate(() => ({ ver: cde.ver, key: cde.baseKey })); await page.mouse.up(); await frame();
  if (mid.ver !== v0 || mid.key !== k0) fail('Bakgrunden byggs inte om medan en markerad linje dras: ' + JSON.stringify({ v0, mid }));
  if ((await page.evaluate(() => cde.ver)) === v0) fail('Släpp ökar versionen (ändringen är en ångra-bar operation)');
  console.log('OK test_lagesplan_cadeditperf');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
