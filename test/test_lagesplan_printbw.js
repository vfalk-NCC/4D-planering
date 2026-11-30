// Färgläge i utskriftslayouten (Victor 2026-11-30): Färg / Gråskala / Svartvitt som Teklas svartvita utskrift.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9047;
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
      await openPrint();
      pr.tpl.elements = [
        { id: 'r', type: 'rect', x: 20, y: 30, w: 40, h: 30, stroke: '#2563eb', fill: '#93c5fd', lw: 1 },
        { id: 'd', type: 'rect', x: 80, y: 30, w: 40, h: 30, stroke: '#2563eb', fill: '#dc2626', lw: 1 },
        { id: 't', type: 'text', x: 20, y: 80, w: 60, h: 20, text: 'Hej', size: 14, color: '#dc2626', fill: '', border: '' },
      ];
      setSel(['r']); renderPrintPanel(); drawPrintPage();
    });
    // Rendera hela bladets element till en bild i varje läge och läs pixlar.
    const sample = () => page.evaluate(() => {
      const { W, H, k } = pageDims(), u = 4, c = document.createElement('canvas'); c.width = Math.round(W * u); c.height = Math.round(H * u);
      const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
      pr.tpl.elements.forEach(el => drawElement(cx, el, pr.tpl, u, k));
      const px = (mx, my) => Array.from(cx.getImageData(Math.round(mx * k * u), Math.round(my * k * u), 1, 1).data.slice(0, 3));
      let dark = 0; const d = cx.getImageData(Math.round(20 * k * u), Math.round(80 * k * u), Math.round(60 * k * u), Math.round(20 * k * u)).data;
      let chroma = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] < 150) dark++; if (Math.abs(d[i] - d[i + 1]) > 20 || Math.abs(d[i + 1] - d[i + 2]) > 20) chroma++; }
      return { fillLight: px(40, 45), fillDark: px(100, 45), edge: px(20.0, 45), dark, chroma, mode: window.prColorMode || 'color' };
    });
    const col = await sample();
    if (!(col.fillLight[2] > col.fillLight[0] + 30) || !(col.fillDark[0] > col.fillDark[2] + 100) || col.mode !== 'color') fail('Färg ska vara som förut: ' + JSON.stringify(col));
    console.log('OK: Färg – som förut, ' + JSON.stringify(col.fillLight) + ' / ' + JSON.stringify(col.fillDark));
    // Gråskala
    await page.click('#prColorSeg [data-m="gray"]');
    const gr = await sample();
    const isGrey = p => Math.abs(p[0] - p[1]) < 4 && Math.abs(p[1] - p[2]) < 4;
    if (!isGrey(gr.fillLight) || !isGrey(gr.fillDark) || gr.chroma) fail('Gråskala ska ge bara gråtoner: ' + JSON.stringify(gr));
    if (gr.fillLight[0] <= gr.fillDark[0]) fail('Gråskala: ljus yta ska vara ljusare än mörk: ' + JSON.stringify(gr));
    console.log('OK: Gråskala – alla ytor och texten i gråtoner, olika ljushet bevaras ' + JSON.stringify([gr.fillLight[0], gr.fillDark[0]]));
    // Svartvitt
    await page.click('#prColorSeg [data-m="bw"]');
    const bw = await sample();
    if (!isGrey(bw.fillLight) || bw.chroma) fail('Svartvitt ska sakna färg: ' + JSON.stringify(bw));
    if (!(bw.fillLight[0] > 200 && bw.fillLight[0] < 255)) fail('Svartvitt: ljus yta ska bli ljusgrå: ' + JSON.stringify(bw));
    if (bw.fillDark[0] > 5) fail('Svartvitt: tät mörk yta ska bli svart: ' + JSON.stringify(bw));
    if (bw.dark < 20) fail('Svartvitt: texten ska vara svart: ' + JSON.stringify(bw));
    console.log('OK: Svartvitt – ljus yta ljusgrå ' + bw.fillLight[0] + ', mörk yta svart, texten svart, ingen färg');
    // Valet sparas i mallen, ångra går, panelens knapp följer.
    const st = await page.evaluate(() => { const o = { tpl: pr.tpl.colorMode, on: document.querySelector('#prColorSeg .on').dataset.m }; prUndo(); o.afterUndo = pr.tpl.colorMode; o.onAfter = document.querySelector('#prColorSeg .on').dataset.m; return o; });
    if (st.tpl !== 'bw' || st.on !== 'bw' || st.afterUndo !== 'gray' || st.onAfter !== 'gray') fail('Läget i mallen/ångra: ' + JSON.stringify(st));
    await page.evaluate(() => prSetColorMode('bw'));
    console.log('OK: läget sparas i mallen, ångra och knappar följer');
    // Vektor-PDF: inspelaren och jsPDF-anropen mappas också.
    const vec = await page.evaluate(() => {
      window.prColorMode = 'bw';
      const rec = pdfVecRecorder(); rec.beginPath(); rec.rect(0, 0, 10, 10); rec.strokeStyle = '#2563eb'; rec.stroke(); rec.fillStyle = '#93c5fd'; rec.fill();
      rec.fillStyle = '#dc2626'; rec.font = '12px Arial'; rec.fillText('Hej', 2, 8);
      const calls = []; const fake = { setDrawColor: (...a) => calls.push(['d', ...a]), setFillColor: (...a) => calls.push(['f', ...a]), setTextColor: (...a) => calls.push(['t', ...a]) };
      prCmDoc(fake); fake.setDrawColor('#2563eb'); fake.setFillColor(147, 197, 253); fake.setTextColor(220, 38, 38);
      window.prColorMode = undefined;
      return { items: rec.items.map(i => i.t + ':' + i.hex), calls };
    });
    if (vec.items.join() !== 'S:#000000,F:#e5e5e5,T:#000000'.replace('S:', vec.items[0].slice(0, 2)) && !(vec.items[0].endsWith('#000000') && vec.items[2].endsWith('#000000') && /#e[0-9a-f]{5}/.test(vec.items[1]))) fail('Inspelaren i svartvitt: ' + JSON.stringify(vec.items));
    if (vec.calls[0].slice(1).join() !== '0,0,0' || vec.calls[2].slice(1).join() !== '0,0,0' || vec.calls[1][1] < 200) fail('jsPDF-anrop i svartvitt: ' + JSON.stringify(vec.calls));
    console.log('OK: PDF-vektorerna och jsPDF-anropen följer färgläget ' + JSON.stringify(vec.items));
    // Snabbexporten (Bild/PDF A3 i Export-fliken) följer sitt eget färgläge
    const ex = await page.evaluate(() => {
      const seen = []; const orig = composeImage; composeImage = function () { seen.push(window.prColorMode || 'color'); return document.createElement('canvas'); };
      const out = {};
      document.querySelector('#expColorSeg [data-m="bw"]').click(); out.stored = prExportMode(); out.on = document.querySelector('#expColorSeg .on').dataset.m;
      exportPng(); out.bw = seen.pop(); out.after = window.prColorMode || 'color';
      document.querySelector('#expColorSeg [data-m="color"]').click(); exportPng(); out.color = seen.pop();
      composeImage = orig; return out;
    });
    if (ex.stored !== 'bw' || ex.on !== 'bw' || ex.bw !== 'bw' || ex.after !== 'color' || ex.color !== 'color') fail('Färgläge för snabbexporten: ' + JSON.stringify(ex));
    console.log('OK: Bild (PNG) i Export-fliken följer valt färgläge ' + JSON.stringify(ex));
    await page.evaluate(() => { pr.dirty = false; closePrint(); });
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('ALLA TESTER OK');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
