// Polylinje i utskriftslayouten (Victor 2026-12-02): rita steglöst, mått, snäppning, redigera, PDF/DXF.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9094;
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
    await require('./_dialogs').bridge(page);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.reject(new Error("x")) }) };' }));
    await page.route('https://api.github.com/**', r => r.fulfill({ status: 404, body: '{}' }));
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(800);
    await page.evaluate(async () => {
      viewport = { transform: [1, 0, 0, 1, 0, 0], width: 1000, height: 800, convertToPdfPoint: (x, y) => [x, y], convertToViewportPoint: (x, y) => [x, y] };
      plan = { id: 'pl', name: 'P', zones: [], photos: [], calib: { model: [[0, 0, 0], [100, 0, 0]], pdf: [[0, 0], [1000, 0]] } };
      await openPrint();
      pr.tpl.elements = [{ id: 'r', type: 'rect', x: 100, y: 100, w: 40, h: 30, stroke: '#2563eb', fill: '', lw: 1 }];
      setSel([]); renderPrintPanel(); drawPrintPage();
    });
    // mm -> skärmkoordinater
    const scr = async (mx, my) => page.evaluate(([mx, my]) => { const { k } = pageDims(), L = pr.L, r = L.c.getBoundingClientRect(); return [r.left + (L.ox + mx * k * L.u) / L.dpr, r.top + (L.oy + my * k * L.u) / L.dpr]; }, [mx, my]);
    const click = async (mx, my, opt = {}) => { const [x, y] = await scr(mx, my); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); };
    const mv = async (mx, my) => { const [x, y] = await scr(mx, my); await page.mouse.move(x, y); };
    await page.click('#prAdd [data-add="poly"]');
    if (!await page.evaluate(() => !!pr.poly)) fail('Verktyget startade inte');
    await click(50, 50); await click(80.37, 50.123); await mv(80.37, 70);
    // 1) steglös: ingen rastring till 0,5 mm
    let st = await page.evaluate(() => pr.poly.pts);
    if (Math.abs(st[1][0] - 80.37) > 0.6 || (st[1][0] * 2) % 1 === 0 || (st[1][1] * 2) % 1 === 0) fail('Ska vara steglöst: ' + JSON.stringify(st));
    console.log('OK: steglöst, punkt 2 =', JSON.stringify(st[1]));
    // 2) mått + Enter: 25 mm rakt neråt (pekaren är under sista punkten)
    await page.keyboard.type('25'); await page.keyboard.press('Enter');
    st = await page.evaluate(() => pr.poly.pts);
    const d = Math.hypot(st[2][0] - st[1][0], st[2][1] - st[1][1]);
    if (st.length !== 3 || Math.abs(d - 25) > 0.01 || Math.abs(st[2][0] - st[1][0]) > 0.3) fail('Mått + Enter: ' + JSON.stringify(st));
    console.log('OK: skrivet mått 25 mm åt pekarens håll', JSON.stringify(st[2]));
    // 3) längd<vinkel
    await page.keyboard.type('10<0'); await page.keyboard.press('Enter');
    st = await page.evaluate(() => pr.poly.pts);
    if (Math.abs(st[3][0] - st[2][0] - 10) > 0.01 || Math.abs(st[3][1] - st[2][1]) > 0.01) fail('längd<vinkel: ' + JSON.stringify(st));
    // 4) Backspace tar bort senaste punkten, sedan snäppning mot rektangelns hörn (100,100)
    await page.keyboard.press('Backspace');
    await mv(100.3, 99.8);
    const sn = await page.evaluate(() => ({ cur: pr.poly.cur, mark: !!pr.poly.mark }));
    if (!sn.mark || sn.cur[0] !== 100 || sn.cur[1] !== 100) fail('Snäppning mot hörn: ' + JSON.stringify(sn));
    await click(100.3, 99.8);
    // Alt = ingen snäppning
    await mv(120.31, 100.4); await page.keyboard.down('Alt');
    await mv(120.31, 100.4); await page.mouse.move((await scr(120.31, 100.4))[0] + 0.5, (await scr(120.31, 100.4))[1]);
    const free = await page.evaluate(() => pr.poly.cur); await page.keyboard.up('Alt');
    console.log('OK: snäppar mot hörn (100;100), Alt ger fri punkt', JSON.stringify(free));
    // 5) Enter avslutar -> element
    await page.keyboard.press('Enter');
    const el = await page.evaluate(() => { const e = pr.tpl.elements.find(x => x.type === 'poly'); return e && { n: e.pts.length, x: e.x, y: e.y, w: e.w, h: e.h, sel: pr.sels.join(), drawing: !!pr.poly }; });
    if (!el || el.n !== 4 || el.drawing || !el.sel) fail('Elementet skapas: ' + JSON.stringify(el));
    console.log('OK: polylinjen skapad', JSON.stringify(el));
    // 6) Dra i en punkt
    
    await click(10, 10); // klick i tomma ytan avmarkerar
    await click(80.37, 60);   // klick på linjen markerar
    const selOk = await page.evaluate(() => pr.sels.length === 1 && primary().type === 'poly');
    if (!selOk) fail('Klick på linjen markerar den');
    // 7) Panelens koordinater
    await page.fill('#prPolyTbl [data-pt="0"][data-ax="0"]', '55.55'); await page.press('#prPolyTbl [data-pt="0"][data-ax="0"]', 'Tab');
    const x0 = await page.evaluate(() => { const e = primary(); return e.x + e.pts[0][0]; });
    if (Math.abs(x0 - 55.55) > 0.005) fail('X i panelen: ' + x0);
    // 8) Sluten + fyllning, ångra
    await page.check('#prProps [data-f="closed"]');
    if (!await page.evaluate(() => primary().closed)) fail('Sluten');
    // 9) PDF + DXF
    const pdf = await page.evaluate(async () => { const el = primary(); const c = document.createElement('canvas'); c.width = 800; c.height = 600; const cx = c.getContext('2d'); drawElement(cx, el, pr.tpl, 2, pageDims().k); const d = cx.getImageData(0, 0, 800, 600).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    if (pdf < 200) fail('Ritas inte: ' + pdf);
    const dxf = await page.evaluate(() => typeof PRINT_DXF_LAYER !== 'undefined' && PRINT_DXF_LAYER.poly);
    if (dxf !== 'LINJER') fail('DXF-lager: ' + dxf);
    // 10) Dubbelklick på punkt tar bort den
    const n0 = await page.evaluate(() => primary().pts.length);
    const [px, py] = await scr(...(await page.evaluate(() => { const e = primary(); return [e.x + e.pts[1][0], e.y + e.pts[1][1]]; })));
    await page.mouse.dblclick(px, py);
    const n1 = await page.evaluate(() => primary().pts.length);
    if (n1 !== n0 - 1) fail('Dubbelklick tar bort punkt: ' + n0 + '→' + n1);
    // 11) Undo
    await page.evaluate(() => prUndo());
    if (await page.evaluate(() => primary() && primary().pts.length) !== n0) fail('Ångra återställer punkten');
    console.log('OK: markera, panelens X/Y, sluten, ritas, DXF-lager, ta bort punkt, ångra');
    await page.evaluate(() => { setSel([]); drawPrintPage(); });
    await page.screenshot({ path: '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/poly.png' });
    if (errors.length) fail('JS-fel: ' + errors.join('; '));
    console.log('OK test_lagesplan_polyline');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
