const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9119;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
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
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData()); gh.set(f, Buffer.from(body.content, 'base64').toString());
    if (/ifc_groups\.json$/.test(f)) page.evaluate(t => { window.__gsaved = JSON.parse(t); }, gh.get(f)).catch(() => {});
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  await page.evaluate(async ifc => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer);
    items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    window.__fetch = 0;
    Object.defineProperty(window, 'opener', { value: { closed: false }, configurable: true, writable: true });
    // UTF-8 rakt i filen ("Stålbolaget") – som en del program skriver.
  }, '');

  await page.click('#btn3d');
  await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer, null, { timeout: 15000 });
  await page.evaluate(() => { l3PalTab('add'); }); await page.waitForTimeout(800);
  const SH = '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/';
  const ok = (c, m, d) => { if (!c) fail(m + ' ' + JSON.stringify(d)); };
  const E = async f => page.evaluate(f);
  const A = await E(async () => {
    const o = {}; const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
    o.tiles = qa('#v3LvBody .v3-lv-t [data-v3add]').map(b => b.dataset.v3add); o.secs = qa('#v3LvBody .v3-lv-sec').length; o.counts = [q('#v3LvCObj').textContent, q('#v3LvCLib').textContent];
    // öppna en grupp
    q('#v3LvBody .v3-lv-sec').click(); await new Promise(r => setTimeout(r, 100)); o.secOpen = qa('#v3LvBody .v3-lv-sec.open').length === 1 && qa('#v3LvBody .v3-lv-sec.open + .v3-lv-grid .v3-lv-t').length > 0;
    // lägg till favorit via Ändra
    q('[data-lvedit]').click(); await new Promise(r => setTimeout(r, 100)); const stars = qa('#v3LvBody .v3-lv-star'); o.starsInEdit = stars.length;
    const nb = qa('#v3LvBody .v3-lv-sec.open + .v3-lv-grid .v3-lv-star:not(.on)')[0]; o.favBefore = l3lvFavKeys().length; if (nb) nb.click(); await new Promise(r => setTimeout(r, 100));
    o.favAfter = l3lvFavKeys().length; q('[data-lvedit]').click(); await new Promise(r => setTimeout(r, 100));
    // placera via ruta → senast använda
    const b = q('#v3LvBody .v3-lv-t [data-v3add="container"]'); b.click(); await new Promise(r => setTimeout(r, 100)); o.add = l3.addType; o.rec = qa('#v3LvBody .v3-lv-rec button').map(x => x.dataset.v3add);
    q('#v3LvBody .v3-lv-t [data-v3add="container"]').click(); await new Promise(r => setTimeout(r, 100)); o.addOff = l3.addType;
    return o;
  });
  ok(A.tiles.length >= 3 && A.secs >= 6 && A.secOpen && A.starsInEdit > 4 && A.favAfter === A.favBefore + 1 && A.add === 'container' && A.rec[0] === 'container' && A.addOff === null, 'Utgångsläget (A)', A);
  console.log('OK A', JSON.stringify(A).slice(0, 200));
  await page.screenshot({ path: SH + 'lib_a.png', clip: { x: 0, y: 60, width: 420, height: 780 } });
  // C: sök
  await page.fill('#v3PalSearch', 'cont'); await page.waitForTimeout(300);
  const C = await E(() => ({ hits: [...document.querySelectorAll('#v3Lib [data-v3add]')].map(b => b.dataset.v3add), kbd: !!document.querySelector('.v3-lv-hit.sel kbd'), h: document.querySelector('#v3LvBody .v3-lv-h').textContent }));
  ok(C.hits.length === 1 && C.hits[0] === 'container' && C.kbd, 'Sökresultat (C)', C);
  await page.screenshot({ path: SH + 'lib_c.png', clip: { x: 0, y: 60, width: 420, height: 780 } });
  await page.press('#v3PalSearch', 'Enter'); await page.waitForTimeout(200);
  const C2 = await E(() => l3.addType); ok(C2 === 'container', 'Enter placerar markerad träff', C2);
  await page.press('#v3PalSearch', 'Escape'); await page.waitForTimeout(200);
  const C3 = await E(() => ({ q: document.getElementById('v3PalSearch').value, hits: !!document.querySelector('.v3-lv-hit') })); ok(C3.q === '' && !C3.hits, 'Esc rensar sökningen', C3);
  await E(() => { l3.addType = null; l3RenderLib(); });
  // pil upp/ned
  await page.fill('#v3PalSearch', 'a'); await page.waitForTimeout(250); await page.press('#v3PalSearch', 'ArrowDown'); await page.waitForTimeout(150);
  const C4 = await E(() => l3lv.sel); ok(C4 === 1, 'Pil ned flyttar markeringen', C4); await page.fill('#v3PalSearch', ''); await page.waitForTimeout(200);
  // B: kategori med grupper
  const B = await E(async () => {
    const o = {}, folders = l3libFolders(), items = l3libItems();
    const fid = folders.map(f => f.id).find(id => l3lvGroups(items.filter(it => l3libFolderOf(it.k) === id)).some(e => e.group)); o.fid = fid;
    if (!fid) return o;
    l3mu.libChip = fid; l3RenderLib(); await new Promise(r => setTimeout(r, 150));
    const g = document.querySelector('#v3LvBody [data-lvgrp]'); o.groups = document.querySelectorAll('#v3LvBody [data-lvgrp]').length; o.sec = document.querySelectorAll('#v3LvBody .v3-lv-sec').length;
    g.click(); await new Promise(r => setTimeout(r, 150)); o.drawer = !!document.querySelector('#v3LvBody .v3-lv-dr'); o.variants = document.querySelectorAll('#v3LvBody .v3-lv-v').length; o.hasR = !!document.querySelector('#v3LvBody .v3-lv-v b');
    document.querySelector('#v3LvBody .v3-lv-v').click(); await new Promise(r => setTimeout(r, 100)); o.pick = !!l3.addType; l3.addType = null;
    return o;
  });
  console.log('B', JSON.stringify(B));
  if (B.fid) { ok(B.groups >= 1 && B.sec === 0 && B.drawer && B.variants >= 2 && B.pick, 'Kategori med grupper (B)', B); await page.screenshot({ path: SH + 'lib_b.png', clip: { x: 0, y: 60, width: 420, height: 780 } }); }
  await E(() => { l3mu.libChip = ''; l3RenderLib(); });
  // Objekt-fliken och kugghjulet
  const T = await E(async () => {
    const o = {}; document.querySelector('[data-lvtab="obj"]').click(); await new Promise(r => setTimeout(r, 150));
    o.objSearchHidden = getComputedStyle(document.getElementById('v3PalSearch')).display === 'none'; o.bodyHidden = getComputedStyle(document.getElementById('v3LvBody')).display === 'none';
    document.querySelector('[data-lvtab="lib"]').click(); await new Promise(r => setTimeout(r, 150));
    document.getElementById('v3LvGearB').click(); await new Promise(r => setTimeout(r, 100));
    o.gear = !document.getElementById('v3LvGear').classList.contains('hidden'); o.sw = !!document.querySelector('#v3LvGear #v3PlacedSw') && !!document.querySelector('#v3LvGear #v3SignSw');
    document.querySelector('[data-lvgo="manage"]').click(); await new Promise(r => setTimeout(r, 200));
    o.legacy = [...document.querySelectorAll('#v3Lib > .v3-lf')].some(e => getComputedStyle(e).display !== 'none'); o.back = !!document.getElementById('v3LvBack');
    document.getElementById('v3LvBack').click(); await new Promise(r => setTimeout(r, 200)); o.backOk = !!document.querySelector('#v3LvBody .v3-lv-sec');
    return o;
  });
  ok(T.objSearchHidden && T.bodyHidden && T.gear && T.sw && T.legacy && T.back && T.backOk, 'Objekt-flik, ⚙ och Hantera mappar', T);
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '), errors);
  console.log('OK test_lagesplan_3dlibui');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
