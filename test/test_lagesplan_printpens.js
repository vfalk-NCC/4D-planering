// Penntabell: linjetjocklek per färg för DXF-linjerna i utskriftslayoutens ritning (Victor 2026-12-01).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9081;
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
    await page.waitForTimeout(600);
    // 1) Tabellen listar färgerna i ritningen
    const tb = await page.evaluate(() => [...document.querySelectorAll('#prPenHost select[data-pen]')].map(s => s.dataset.pen).sort());
    if (tb.join() !== '#0000ff,#00aa00,#ff0000') fail('Tabellen listar alla färger i ritningen: ' + JSON.stringify(tb));
    console.log('OK: tabellen listar färgerna', tb.join(' '));
    // 2) Tjocklek per färg: mäter tjockleken (px) tvärs över linjerna vid 1000 px bred bild (200 mm → 5 px/mm)
    const thick = (mx, my) => page.evaluate(async ([mx, my]) => {
      const el = pr.tpl.elements[0], { k } = pageDims(), c = await renderMapCanvas(el, el.w * k, el.h * k, 1000, 700, {});
      const P = mapPlate(el, el.w * k, el.h * k, 1000, 700), s = mToPx([mx, my]), x = Math.round((s[0] - P.x0) * P.S), y0 = Math.round((s[1] - P.y0) * P.S);
      const d = c.getContext('2d').getImageData(x, y0 - 25, 1, 50).data; let sum = 0; for (let i = 0; i < 50; i++) sum += (255 - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) / 255;   // täckning i px
      return sum;
    }, [mx, my]);
    const t0r = await thick(60, 60), t0b = await thick(60, 65);
    await page.evaluate(() => { const s = document.querySelector('#prPenHost select[data-pen="#ff0000"]'); s.value = '1'; s.dispatchEvent(new Event('change')); const b = document.querySelector('#prPenHost select[data-pen="#0000ff"]'); b.value = '0.13'; b.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(200);
    const t1r = await thick(60, 60), t1b = await thick(60, 65), t1g = await thick(60, 55);
    if (!(t1r > 4 && t1r < 6.5) || !(t1b > 0.4 && t1b < 1.2) || !(t1r > t1b * 4)) fail('Rött 1 mm (≈5 px) och blått 0,13 mm (≈0,65 px): ' + JSON.stringify({ t0r, t0b, t1r, t1b, t1g }));
    if (Math.abs(t1g - (await thick(60, 55))) > 0.01 || !(t1g > 0.3)) fail('Grönt utan val ritas som förut: ' + t1g);
    console.log('OK: tjocklek per färg – röd 1 mm ≈ ' + t1r.toFixed(1) + ' px, blå 0,13 mm ≈ ' + t1b.toFixed(2) + ' px, grön oförändrad', JSON.stringify({ t0r, t0b }));
    // 3) Dölj
    await page.evaluate(() => { const s = document.querySelector('#prPenHost select[data-pen="#ff0000"]'); s.value = '0'; s.dispatchEvent(new Event('change')); }); await page.waitForTimeout(150);
    const hid = await thick(60, 60); if (hid > 0.05) fail('Dold färg ritas inte: ' + hid);
    console.log('OK: Dölj tar bort färgen');
    // 4) PDF-vektorer: tjockleken i mm följer tabellen (via cadVectorPlan)
    const vp = await page.evaluate(() => { const o = cadPrintOpts; cadPrintOpts = { lw: 1, pxPerMm: 5, pens: { '#ff0000': 0.5, '#0000ff': 0 } }; const l = cadVectorPlan(); cadPrintOpts = o; return l[0].groups.map(x => [x.color.toLowerCase(), x.pen]); });
    if (JSON.stringify(vp) !== JSON.stringify([['#ff0000', 0.5], ['#00aa00', null]])) fail('Vektorplanen: ' + JSON.stringify(vp));
    console.log('OK: PDF-vektorerna: röd 0,5 mm, blå dold, grön standard', JSON.stringify(vp));
    // 5) Alla färger, Standard, spara i mallen, ångra
    await page.evaluate(() => { const s = document.getElementById('prPenAll'); s.value = '0.25'; s.dispatchEvent(new Event('change')); }); await page.waitForTimeout(200);
    const al = await page.evaluate(() => JSON.stringify(pr.tpl.elements[0].pens)); if (al !== '{"#ff0000":0.25,"#0000ff":0.25,"#00aa00":0.25}') fail('Alla färger: ' + al);
    await page.evaluate(() => prUndo()); const un = await page.evaluate(() => JSON.stringify(pr.tpl.elements[0].pens)); if (un === al) fail('Ångra: ' + un);
    console.log('OK: Alla färger, ångra');
    await page.evaluate(() => { pr.dirty = false; closePrint(); });
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('OK test_lagesplan_printpens');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
