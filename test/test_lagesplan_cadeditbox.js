// Fönsterval i DXF-redigeringen är exakt även när ritningen är vriden mot modellen (Victor 2026-12-02: "markerar linjer långt utanför boxen").
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9131;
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
    // PDF-sidan är vriden 30° mot modellens axlar
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [866, 500]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    const groups = [{ l: 0, c: '#ff0000', p: [], t: [] }];
    for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) groups[0].p.push([i * 2000, j * 2000, i * 2000 + 1500, j * 2000 + 700]);   // korta lutande linjer i ett rutnät (2 m delning)
    const rec = { id: 'c1', type: 'cad', name: 'Rutnät', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'L0', color: '#ff0000', n: 441 }], stats: { lines: 441, texts: 0, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512330, 150100], groups }));
    renderCadSettings(); view.scale = 1; view.tx = 0; view.ty = 0; view.rot = 0; applyView();
  });
  await page.evaluate(() => { document.getElementById('cadSettings').classList.remove('hidden'); });
  await page.evaluate(() => { const p = mToPx([6512350, 150120]); view.scale = 1; view.tx = 300 - p[0]; view.ty = 420 - p[1]; applyView(); });
  await page.evaluate(() => cdeStart('c1')); await page.waitForSelector('#cdeBar');
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const rect = await page.evaluate(() => document.getElementById('viewport').getBoundingClientRect().toJSON());
  const info = await page.evaluate(() => { const a = mToPx([0, 0]), b = mToPx([1, 0]); return { rot: Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI), n: cde.ents.length }; });
  console.log('modellens x-axel mot skärmen:', info.rot, '°, linjer', info.n);
  if (Math.abs(info.rot) < 15) fail('Testet kräver en vriden ritning');
  // referens: brute force i skärmens koordinater
  const expected = (x0, y0, x1, y1, cross) => page.evaluate(([x0, y0, x1, y1, cross]) => {
    const r = document.getElementById('viewport').getBoundingClientRect(), sp = (cx, cy) => stagePoint({ clientX: cx + r.left, clientY: cy + r.top }), A = sp(x0, y0), B = sp(x1, y1);
    const ax0 = Math.min(A[0], B[0]), ax1 = Math.max(A[0], B[0]), ay0 = Math.min(A[1], B[1]), ay1 = Math.max(A[1], B[1]), inR = p => p[0] >= ax0 && p[0] <= ax1 && p[1] >= ay0 && p[1] <= ay1;
    const segHit = (p, q) => { for (let t = 0; t <= 1; t += 0.02) if (inR([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])) return true; return false; };
    return cde.ents.filter(e => { const S = e.pts.map(mToPx); return cross ? S.some(inR) || segHit(S[0], S[1]) : S.every(inR); }).map(e => e.id).sort((a, b) => a - b).join();
  }, [x0, y0, x1, y1, cross]);
  const drag = async (x0, y0, x1, y1) => { await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); await page.mouse.move(rect.left + x0, rect.top + y0); await page.mouse.down(); await page.mouse.move(rect.left + (x0 + x1) / 2, rect.top + (y0 + y1) / 2, { steps: 3 }); await page.mouse.move(rect.left + x1, rect.top + y1, { steps: 4 }); await page.mouse.up(); await frame(); return page.evaluate(() => [...cde.sel].sort((a, b) => a - b).join()); };
  for (const [name, a, b] of [['fönster (→)', [150, 250], [330, 400]], ['kors (←)', [330, 400], [150, 250]], ['kors smal remsa (←)', [420, 200], [380, 520]], ['fönster stor (→)', [60, 150], [520, 620]]]) {
    const cross = a[0] > b[0], want = await expected(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), cross), got = await drag(a[0], a[1], b[0], b[1]);
    const wn = want ? want.split(',').length : 0, gn = got ? got.split(',').length : 0;
    console.log(name.padEnd(22), 'förväntat', wn, 'fick', gn);
    if (want !== got) fail(`Fönsterval ${name}: förväntade ${wn} linjer (i rutans skärmkoordinater), fick ${gn}`);
  }
  // tunn ruta: ritas med 1 px (skärmkonstant), streckad vid kors
  const sty = await page.evaluate(() => { let rec = null; const o = CanvasRenderingContext2D.prototype.strokeRect; CanvasRenderingContext2D.prototype.strokeRect = function (...a) { rec = { lw: this.lineWidth, scale: view.scale, dash: this.getLineDash().length }; return o.apply(this, a); }; cde.box = { a: [100, 100], b: [50, 160] }; cdeRenderCanvas(); CanvasRenderingContext2D.prototype.strokeRect = o; cde.box = null; return rec; });
  if (!sty || sty.lw * sty.scale > 1.2 || !sty.dash) fail('Markeringsfönstret är tunt (≈1 px) och streckat vid kors: ' + JSON.stringify(sty));
  console.log('OK: markeringsfönstret ritas 1 px tunt, streckat vid kors', JSON.stringify(sty));
  console.log('OK test_lagesplan_cadeditbox');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
