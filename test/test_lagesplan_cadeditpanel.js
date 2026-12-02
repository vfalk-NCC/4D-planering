// DXF-redigeringens panel i AutoCAD-stil: verktyg (rektangel, cirkel, förskjut, spegla, genvägar) och lagerhanterare (tänd/släck, lås, färg, aktivt lager) (Victor 2026-12-02).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9121;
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
    const rec = { id: 'c1', type: 'cad', name: 'Utsättning', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'AXLAR', color: '#ff0000', n: 1 }, { name: 'MÅTT', color: '#0000ff', n: 1 }], stats: { lines: 2, texts: 0, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512350, 150120], groups: [{ l: 0, c: '#ff0000', p: [[0, 0, 10000, 0, 10000, 5000], [5000, -2000, 5000, 2000]], t: [] }, { l: 1, c: '#0000ff', p: [[0, 1000, 2000, 1000]], t: [] }] }));
    Object.defineProperty(window, 'opener', { value: { closed: false }, configurable: true, writable: true });
    window.__up = []; askOpener = async (type, extra) => { if (type === 'tcUpload') { window.__up.push([extra.folder, extra.files[0].name]); window.__upText = await extra.files[0].text(); return { uploaded: 1, folder: extra.folder }; } return {}; };
    renderCadSettings(); view.scale = 1; view.tx = 0; view.ty = 0; view.rot = 0; applyView();
  });
  await page.evaluate(() => { document.getElementById('cadSettings').classList.remove('hidden'); });
  const scr = (x, y) => page.evaluate(([x, y]) => { const p = mToPx([x, y]), s = stageToScreen(p), r = document.getElementById('viewport').getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, [x, y]);
  await page.evaluate(() => { const p = mToPx([6512355, 150122]); view.scale = 1; view.tx = 473 - p[0]; view.ty = 425 - p[1]; applyView(); });
  await page.evaluate(() => { const p = mToPx([6512350, 150115]); view.scale = 0.6; view.tx = 300 - p[0] * 0.6; view.ty = 400 - p[1] * 0.6; applyView(); });
  await page.evaluate(() => cdeStart('c1')); await page.waitForSelector('#cdeBar');
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const click = async (x, y) => { const p = await scr(x, y); await page.mouse.click(p[0], p[1]); await frame(); };
  // 1) Panelens uppbyggnad
  const ui = await page.evaluate(() => ({ secs: [...document.querySelectorAll('#cdeBar .cb-sec')].map(x => x.textContent.trim().replace(/\s+\d+\/\d+$/, '')).join(), tools: document.querySelectorAll('#cdeBar .cb-t').length, rows: document.querySelectorAll('#cdeBar .cb-ly').length, names: [...document.querySelectorAll('#cdeBar .cb-ly .n')].map(x => x.textContent.trim()).join() }));
  if (ui.secs !== 'Rita,Ändra,Markerat,Lager' || ui.tools !== 13 || ui.rows !== 2) fail('Panelens delar: ' + JSON.stringify(ui));
  console.log('OK: panelen har Rita / Ändra / Markerat / Lager (Spara-knapparna överst), 13 verktyg och en rad per lager', JSON.stringify(ui));
  // 2) Rektangel (genväg R) på det aktiva lagret
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
  await page.keyboard.press('r'); if ((await page.evaluate(() => cde.tool)) !== 'rect' || !(await page.evaluate(() => document.getElementById('cdeRect').classList.contains('on')))) fail('R väljer rektangelverktyget');
  const n0 = await page.evaluate(() => cde.ents.length);
  await click(6512340, 150112); await click(6512346, 150116);
  const rc = await page.evaluate(() => { const e = cde.ents[cde.ents.length - 1]; return { n: cde.ents.length, pts: e.pts.length, w: Math.abs(e.pts[2][0] - e.pts[0][0]), h: Math.abs(e.pts[2][1] - e.pts[0][1]), layer: e.layer, closed: e.pts[0][0] === e.pts[4][0] && e.pts[0][1] === e.pts[4][1] }; });
  if (rc.n !== n0 + 1 || rc.pts !== 5 || Math.abs(rc.w - 6) > 0.01 || Math.abs(rc.h - 4) > 0.01 || !rc.closed) fail('Rektangel 6×4 m: ' + JSON.stringify(rc));
  await page.keyboard.press('Control+z'); if ((await page.evaluate(() => cde.ents.length)) !== n0) fail('Ångra tar bort rektangeln');
  console.log('OK: rektangel (R) 6 × 4 m på aktivt lager, sluten, ångra-bar', JSON.stringify(rc));
  // 3) Cirkel (C)
  await page.keyboard.press('c'); await click(6512340, 150110); await click(6512345, 150110);
  const ci = await page.evaluate(() => { const e = cde.ents[cde.ents.length - 1], c = e.pts[0]; return { pts: e.pts.length, r: Math.hypot(e.pts[18][0] - (e.pts[0][0] + e.pts[36][0]) / 2, e.pts[18][1] - (e.pts[0][1] + e.pts[36][1]) / 2), n: cde.ents.length }; });
  if (ci.pts !== 73 || Math.abs(ci.r - 5) > 0.05) fail('Cirkel radie 5 m: ' + JSON.stringify(ci));
  await page.keyboard.press('Control+z'); console.log('OK: cirkel (C) med radie 5 m', JSON.stringify(ci));
  // 4) Förskjut (O): linje 1 (L-form), avstånd 2 m åt höger/vänster
  await page.keyboard.press('Escape');
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
  await page.keyboard.press('o'); await page.fill('#cdeOff', '2'); await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const L1 = await page.evaluate(() => { const e = cde.ents.find(x => x.layer === 'AXLAR' && x.pts.length === 3); return e.pts.map(p => p.slice()); });
  await click((L1[0][0] + L1[1][0]) / 2, L1[0][1]); await click((L1[0][0] + L1[1][0]) / 2, L1[0][1] + 5);
  const of = await page.evaluate(() => { const e = cde.ents[cde.ents.length - 1]; return { n: e.pts.length, p0: e.pts[0], p1: e.pts[1], layer: e.layer }; });
  if (of.layer !== 'AXLAR' || Math.abs(Math.abs(of.p0[1] - L1[0][1]) - 2) > 0.01 || Math.abs(of.p0[1] - L1[0][1]) < 1.9) fail('Förskjutning 2 m från linjen: ' + JSON.stringify({ L1, of }));
  const side = of.p0[1] > L1[0][1] ? 'upp' : 'ned'; if (side !== 'upp') fail('Kopian ligger åt det håll man klickade: ' + side);
  console.log('OK: förskjut (O) 2 m åt klickat håll, samma lager', JSON.stringify(of)); await page.keyboard.press('Control+z'); await page.keyboard.press('Escape');
  // 5) Spegla (M): markera linjen, spegellinje vertikal x = 6512350
  await page.evaluate(() => { cde.tool = null; const e = cde.ents.find(x => x.layer === 'AXLAR' && x.pts.length === 3); cde.sel = new Set([e.id]); cdeRefresh(); });
  const nm = await page.evaluate(() => cde.ents.length);
  await page.keyboard.press('m'); await click(6512350, 150100); await click(6512350, 150110);
  const mr = await page.evaluate(() => { const o = cde.ents.find(x => x.layer === 'AXLAR' && x.pts.length === 3), c = cde.ents[cde.ents.length - 1]; return { n: cde.ents.length, ox: o.pts[2][0], cx: c.pts[2][0], oy: o.pts[2][1], cy: c.pts[2][1], sel: [...cde.sel].length }; });
  if (mr.n !== nm + 1 || Math.abs((mr.ox + mr.cx) / 2 - 6512350) > 0.01 || Math.abs(mr.oy - mr.cy) > 0.01 || mr.sel !== 1) fail('Spegling över x = 6512350: ' + JSON.stringify(mr));
  console.log('OK: spegla (M) – kopian ligger spegelvänd över linjen och är markerad', JSON.stringify(mr)); await page.keyboard.press('Control+z'); await page.keyboard.press('Escape');
  // 6) Lagerhanteraren
  await page.evaluate(() => { cde.sel = new Set(); cde.tool = null; cdeRefresh(); });
  const row = n => `#cdeLayers [data-ly="${n}"]`;
  await page.click(row('MÅTT') + ' .n'); const cur = await page.evaluate(() => cde.curLayer); if (cur !== 'MÅTT' || !(await page.evaluate(() => document.querySelector('#cdeLayers [data-ly="MÅTT"]').classList.contains('cur')))) fail('Klick gör lagret aktivt: ' + cur);
  await page.dblclick(row('AXLAR') + ' .n'); const dbl = await page.evaluate(() => ({ n: cde.sel.size, all: cde.ents.filter(e => e.layer === 'AXLAR').length })); if (dbl.n !== dbl.all || !dbl.n) fail('Dubbelklick markerar allt på lagret: ' + JSON.stringify(dbl));
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
  // lås: går inte att markera med klick
  const target = await page.evaluate(() => { const e = cde.ents.find(x => x.layer === 'AXLAR' && x.pts.length === 3); return e.pts[0]; });
  await page.click(row('AXLAR') + ' [data-lyk="lock"]'); await click(target[0] + 3, target[1]); const lk = await page.evaluate(() => ({ sel: cde.sel.size, locked: [...cde.locked].join() }));
  if (lk.sel !== 0 || lk.locked !== 'AXLAR') fail('Låst lager går inte att markera: ' + JSON.stringify(lk));
  await page.click(row('AXLAR') + ' [data-lyk="lock"]'); await click(target[0] + 3, target[1]); if (!(await page.evaluate(() => cde.sel.size))) fail('Upplåst lager går att markera');
  // släck/tänd
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
  await page.click(row('AXLAR') + ' [data-lyk="eye"]'); if (await page.evaluate(() => cde.layerOn('AXLAR'))) fail('Ögat släcker lagret'); if (!(await page.evaluate(() => document.querySelector('#cdeLayers [data-ly="AXLAR"]').classList.contains('off')))) fail('Släckt lager markeras i listan');
  await page.click(row('AXLAR') + ' [data-lyk="eye"]'); if (!(await page.evaluate(() => cde.layerOn('AXLAR')))) fail('Ögat tänder lagret');
  // färg
  await page.evaluate(() => { const i = document.querySelector('#cdeLayers [data-ly="MÅTT"] input[type=color]'); i.value = '#00aa00'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  const pv = await page.evaluate(() => ({ k: cadColorPreview && cadColorPreview.k, c: cadColorPreview && cadColorPreview.c, drawn: cdeLayerColor('MÅTT', '#0000ff') })); if (pv.c !== '#00aa00' || pv.drawn !== '#00aa00') fail('Färgrutan förhandsvisar lagerfärgen: ' + JSON.stringify(pv));
  await page.evaluate(() => { cadColorPreview = null; });
  // sök
  await page.fill('#cdeLyQ', 'må'); const q1 = await page.evaluate(() => document.querySelectorAll('#cdeLayers .cb-ly').length); await page.fill('#cdeLyQ', ''); const q2 = await page.evaluate(() => document.querySelectorAll('#cdeLayers .cb-ly').length); if (q1 !== 1 || q2 !== 2) fail('Sök bland lagren: ' + q1 + '/' + q2);
  // isolera markerat lagers objekt
  await page.evaluate(() => { const e = cde.ents.find(x => x.layer === 'MÅTT'); cde.sel = new Set([e.id]); cdeRefresh(); });
  await page.click('#cdeLyIso'); const iso = await page.evaluate(() => ({ a: cde.layerOn('AXLAR'), m: cde.layerOn('MÅTT') })); if (iso.a || !iso.m) fail('Isolera släcker övriga lager: ' + JSON.stringify(iso));
  await page.click('#cdeLyAll'); if (!(await page.evaluate(() => cde.layerOn('AXLAR')))) fail('Tänd alla');
  // nytt lager blir aktivt och nya linjer hamnar där
  page.once('dialog', d => d.accept('NYTT')); await page.click('#cdeLyNew'); await frame();
  const nl = await page.evaluate(() => ({ cur: cde.curLayer, rows: document.querySelectorAll('#cdeLayers .cb-ly').length, newRow: !!document.querySelector('#cdeLayers [data-ly="NYTT"].cur') })); if (nl.cur !== 'NYTT' || nl.rows !== 3 || !nl.newRow) fail('Nytt lager: ' + JSON.stringify(nl));
  await page.keyboard.press('r'); await click(6512340, 150112); await click(6512344, 150115); const onNew = await page.evaluate(() => cde.ents[cde.ents.length - 1].layer); if (onNew !== 'NYTT') fail('Nya linjer ritas på det aktiva lagret: ' + onNew);
  // Delete efter att fokus legat kvar i ett fält/en lista i panelen: klick på en linje i ritningen ska flytta tangentbordet dit
  await page.evaluate(() => { cde.tool = null; cde.sh = null; cde.sel = new Set(); cdeRefresh(); });
  const tg = await page.evaluate(() => { const e = cde.ents.find(x => x.layer === 'AXLAR' && x.pts.length === 3 && !x.del); return { id: e.id, p: e.pts[0].slice() }; });
  for (const sel of ['#cdeLayer', '#cdeLen', '#cdeLyQ', '#cdeOff']) {
    await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); await page.focus(sel);
    await click(tg.p[0] + 3, tg.p[1]); await page.keyboard.press('Delete');
    const gone = await page.evaluate(id => (cde.ents.find(x => x.id === id) || {}).del === true, tg.id);
    if (!gone) fail('Delete tar bort den markerade linjen även när fokus låg i ' + sel);
    await page.keyboard.press('Control+z');
  }
  console.log('OK: Delete tar bort markerad linje även när fokus låg kvar i ett fält i panelen');
  console.log('OK: lagerhanteraren – aktivt lager, dubbelklick markerar, lås, tänd/släck, färg, sök, isolera, tänd alla, nytt lager');
  await page.screenshot({ path: '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/dxf_panel.png' });
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  console.log('OK test_lagesplan_cadeditpanel');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
