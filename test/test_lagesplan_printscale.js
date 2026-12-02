// Valfri skala i kartpanelen för DXF-linjerna i utskriftslayoutens ritning (Victor 2026-12-01).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9093;
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await require('./_dialogs').bridge(page); // appens egna dialogrutor
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.reject(new Error("x")) }) };' }));
    await page.route('https://api.github.com/**', r => r.fulfill({ status: 404, body: '{}' }));
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(800);
    await page.evaluate(async () => {
      viewport = { transform: [1, 0, 0, 1, 0, 0], width: 1000, height: 800, convertToPdfPoint: (x, y) => [x, y], convertToViewportPoint: (x, y) => [x, y] };
      plan = { id: 'pl', name: 'P', zones: [], photos: [], calib: { model: [[0, 0, 0], [100, 0, 0]], pdf: [[0, 0], [1000, 0]] } };
      const rec = { id: 'c1', type: 'cad', name: 'Konstruktion', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'VÄGG', color: '#ff0000', n: 1 }, { name: 'MÅTT', color: '#0000ff', n: 1 }, { name: 'RUTNÄT', color: '#00aa00', n: 1 }], stats: { lines: 3, texts: 0, kb: 1 } };
      siteItems.push(rec); ls('cad:c1').visible = true;
      // röd vågrät linje (y=60), blå vågrät (y=65), grön vågrät (y=55); origo [60,60] m, mm-enheter
      cadGeom.set('c1', buildCadGeom({ origin: [50, 60], groups: [{ l: 0, c: '#ff0000', p: [[0, 0, 20000, 0]], t: [] }, { l: 1, c: '#0000ff', p: [[0, 5000, 20000, 5000]], t: [] }, { l: 2, c: '#00aa00', p: [[0, -5000, 20000, -5000]], t: [] }] }));
      await openPrint();
      pr.tpl.elements = [{ id: 'm1', type: 'map', x: 20, y: 20, w: 200, h: 140, scale: 200, center: [60, 60], border: true, cadLw: 1, layers: { follow: true } }];
      setSel(['m1']); renderPrintPanel(); drawPrintPage();
    });
    await page.waitForTimeout(400);
    await page.fill('#prScaleNum', '1200'); await page.press('#prScaleNum', 'Enter');
    const a = await page.evaluate(() => ({ s: pr.tpl.elements[0].scale, v: document.getElementById('prScaleNum').value, opt: document.querySelector('#prProps select[data-f="scale"]').value }));
    if (a.s !== 1200 || a.v !== '1200' || a.opt !== '1200') fail('Valfri skala 1:1200: ' + JSON.stringify(a));
    await page.selectOption('#prProps select[data-f="scale"]', '500');
    const b = await page.evaluate(() => ({ s: pr.tpl.elements[0].scale, v: document.getElementById('prScaleNum').value }));
    if (b.s !== 500 || b.v !== '500') fail('Dropdown uppdaterar fältet: ' + JSON.stringify(b));
    await page.fill('#prScaleNum', '0'); await page.press('#prScaleNum', 'Enter');
    const c = await page.evaluate(() => pr.tpl.elements[0].scale);
    if (c !== 500) fail('Ogiltig skala ignoreras: ' + c);
    console.log('OK: valfri skala via fält, dropdown synkar, ogiltigt ignoreras');
    if (errors.length) fail('JS-fel: ' + errors.join('; '));
    console.log('OK test_lagesplan_printscale');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
