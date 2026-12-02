// Autosparat DXF-utkast och 2D/3D-synk (Victor 2026-11-30).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9061;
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
  await page.evaluate(() => cdeStart('c1')); await page.waitForSelector('#cdeBar');
  // 1) Ändra i 2D: autosparas som utkast (efter ~1 s) och finns i minnet
  const moved = await page.evaluate(() => { const e = cde.ents[0]; cde.sel = new Set([e.id]); cdeDoMove(3, 2); return { id: e.id, x: e.pts[0][0] }; });
  await page.waitForTimeout(3500);
  const d1 = await page.evaluate(async () => { const d = await dxsDraftGet('c1'), u = d ? dxs.unpack(d) : null; return d ? { dirty: d.dirty, n: u.ents.length, x: u.ents[0].pts[0][0], tip: document.getElementById('cdeState').title } : null; });
  if (!d1 || !d1.dirty || Math.abs(d1.x - moved.x) > 1e-6 || !/autosparade/.test(d1.tip)) fail('Utkastet autosparas: ' + JSON.stringify(d1));
  console.log('OK: ändring i 2D autosparas som utkast', JSON.stringify(d1).slice(0, 120));
  // 2) Synk 2D → 3D: den andra redigeringen (3D) tar över och följer med
  const sy = await page.evaluate(async () => {
    window.l3dRebuild = () => {}; window.l3RenderSide = () => {}; window.l3Render = () => {};   // 3D finns inte i det här testet: bara tillståndet kontrolleras
    l3d.rec = cde.rec; l3d.ents = JSON.parse(JSON.stringify(cde.ents.map(e => ({ ...e, pts: e.pts.map(p => [p[0] - 5, p[1]]) })))); l3d.texts = []; l3d.newLayers = new Map(); l3d.next = 1; l3d.dirty = false; l3d.sel = new Set(); l3d.tver = 0;
    cde.sel = new Set([cde.ents[0].id]); cdeDoMove(0, 1);   // ny ändring i 2D
    await new Promise(r => setTimeout(r, 3500));
    return { x3: l3d.ents[0].pts[0][0], x2: cde.ents[0].pts[0][0], y3: l3d.ents[0].pts[0][1], y2: cde.ents[0].pts[0][1], dirty: l3d.dirty };
  });
  if (Math.abs(sy.x3 - sy.x2) > 1e-6 || Math.abs(sy.y3 - sy.y2) > 1e-6 || !sy.dirty) fail('2D-ändringen följer med till 3D: ' + JSON.stringify(sy));
  console.log('OK: 2D-ändringar följer med till 3D-redigeringen', JSON.stringify(sy));
  // 3) Synk 3D → 2D
  const sy2 = await page.evaluate(async () => {
    const e = l3d.ents[0]; e.pts = e.pts.map(p => [p[0] + 7, p[1]]); l3d.dirty = true; dxs.changed('l3d');   // (i testet är l3dRebuild utbytt mot en tom funktion)
    await new Promise(r => setTimeout(r, 3500));
    return { x3: l3d.ents[0].pts[0][0], x2: cde.ents[0].pts[0][0] };
  });
  if (Math.abs(sy2.x3 - sy2.x2) > 1e-6) fail('3D-ändringen följer med till 2D: ' + JSON.stringify(sy2));
  console.log('OK: 3D-ändringar följer med till 2D-redigeringen', JSON.stringify(sy2));
  // 4) Ladda om sidan (utkastet ligger kvar i IndexedDB): öppna samma DXF → erbjuds återställning
  await page.evaluate(() => { l3d.rec = null; });
  const keepX = await page.evaluate(() => cde.ents[0].pts[0][0]);
  await page.reload(); await page.waitForTimeout(900);
  await page.evaluate(async () => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    const rec = { id: 'c1', type: 'cad', name: 'Utsättning', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'AXLAR', color: '#ff0000', n: 1 }, { name: 'MÅTT', color: '#0000ff', n: 1 }], stats: { lines: 2, texts: 0, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512350, 150120], groups: [{ l: 0, c: '#ff0000', p: [[0, 0, 10000, 0, 10000, 5000], [5000, -2000, 5000, 2000]], t: [] }, { l: 1, c: '#0000ff', p: [[0, 1000, 2000, 1000]], t: [] }] }));
    view.scale = 1; view.tx = 0; view.ty = 0; view.rot = 0; applyView();
  });
  let asked = ''; page.on('dialog', d => { asked = d.message(); d.accept(); });
  await page.evaluate(() => cdeStart('c1')); await page.waitForTimeout(500);
  if (!/utkast/i.test(asked)) fail('Frågan om att återställa utkastet visas: ' + asked);
  const rs = await page.evaluate(() => ({ x: cde.ents[0].pts[0][0], dirty: cde.dirty }));
  if (Math.abs(rs.x - keepX) > 1e-6 || !rs.dirty) fail('Återställt utkast: ' + JSON.stringify({ rs, keepX }));
  console.log('OK: efter omladdning erbjuds utkastet och återställs', JSON.stringify(rs));
  // 5) Avsluta utan att spara tömmer utkastet
  await page.evaluate(() => cdeEnd(true)); await page.waitForTimeout(300);
  const gone = await page.evaluate(async () => !(await dxsDraftGet('c1')));
  if (!gone) fail('Avsluta tömmer utkastet');
  console.log('OK: Avsluta tömmer utkastet');
  await page.evaluate(() => cdeStart('c1')); await page.waitForTimeout(500);
  asked = ''; await page.evaluate(() => cdeEnd(true)); await page.evaluate(() => cdeStart('c1')); await page.waitForTimeout(400);
  if (asked) fail('Ingen fråga när utkastet är tömt: ' + asked);
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  console.log('OK test_lagesplan_dxfsession');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
