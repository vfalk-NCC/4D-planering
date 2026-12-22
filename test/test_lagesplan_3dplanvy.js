const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9097;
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
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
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
  const shot = process.env.PV_SHOT;
  await page.evaluate(() => { placements = [{ id: 'b1', type: 'bod', name: 'Bod', x: 6512340, y: 150105, z: 0, L: 8, B: 3, H: 2.7, rot: 0, dz: 0, color: '#f59e0b' }, { id: 'b2', type: 'container', name: 'Container', x: 6512352, y: 150110, z: 0, L: 6, B: 2.5, H: 2.6, rot: 0, dz: 0, color: '#2563eb' }]; l3BuildPlacements(); l3Frame(false); l3Render(); });
  const wait = ms => page.waitForTimeout(ms);
  // 1) Knappen och öppning: 3D krymper, planvyn ligger bredvid
  const o = await page.evaluate(async () => {
    const out = {}; l3spSync(); out.btn = !!document.getElementById('v3PvBtn'); const cvEl = document.getElementById('v3Canvas'), w0 = cvEl.clientWidth;
    document.getElementById('v3PvBtn').click(); await new Promise(r => setTimeout(r, 400));
    const pv = document.getElementById('v3Pv'); out.open = l3pv.open && !!pv; out.side = pv && pv.getBoundingClientRect().left >= cvEl.getBoundingClientRect().right - 1;
    out.shrunk = cvEl.clientWidth < w0 * 0.7; out.rend = Math.abs(l3.renderer.getSize(new THREE.Vector2()).x - cvEl.clientWidth) < 2; out.btnOn = document.getElementById('v3PvBtn').classList.contains('on');
    out.cmd = l3Commands().some(c => /Delad vy/.test(c.label)); out.menu = !!document.getElementById('v3MnPv');
    return out;
  });
  if (!o.btn || !o.open || !o.side || !o.shrunk || !o.rend || !o.btnOn || !o.cmd) fail('Delad vy ska öppnas bredvid 3D: ' + JSON.stringify(o));
  await wait(500);
  // 2) Planbilden är ritad (objekten syns i rätt läge, uppifrån)
  const img = await page.evaluate(() => {
    const cv = l3pv.cv, g = cv.getContext('2d'), d = l3pv.cv.width / l3pv.wrap.clientWidth;
    const at = (x, y) => { const [sx, sy] = l3pvToScr(x - l3.O[0], y - l3.O[1]); const p = g.getImageData(Math.round(sx * d), Math.round(sy * d), 1, 1).data; return [p[0], p[1], p[2]]; };
    return { w: cv.width, bod: at(6512340, 150105), cont: at(6512352, 150110), empty: at(6512346, 150114) };
  });
  const blue = c => c[2] > 140 && c[0] < 120;
  const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  if (!img.w || diff(img.bod, img.empty) < 25 || !blue(img.cont) || blue(img.empty) || img.empty[0] < 150) fail('Planbilden ska visa boden och containern uppifrån: ' + JSON.stringify(img));
  // 3) Tryck markerar
  const scr = (x, y) => page.evaluate(([x, y]) => { const r = l3pv.wrap.getBoundingClientRect(), [sx, sy] = l3pvToScr(x - l3.O[0], y - l3.O[1]); return [r.left + sx, r.top + sy]; }, [x, y]);
  let [bx, by] = await scr(6512352, 150110); await page.mouse.click(bx, by); await wait(150);
  if ((await page.evaluate(() => [...l3.sel].join(','))) !== 'b2') fail('Tryck i planvyn ska markera containern');
  // 4) Dra flyttar (och sparas som ett ångra-steg)
  [bx, by] = await scr(6512340, 150105); const k = await page.evaluate(() => l3pv.mpp);
  await page.mouse.move(bx, by); await page.mouse.down(); await page.mouse.move(bx + 20, by, { steps: 4 }); await page.mouse.move(bx + 4 / k, by - 2 / k, { steps: 4 }); await page.mouse.up(); await wait(200);
  const mv = await page.evaluate(() => { const p = placements.find(x => x.id === 'b1'); return { x: p.x, y: p.y, sel: [...l3.sel].join(','), g: l3.placeMeshes.get('b1').position.x + l3.O[0], undo: placeUndoStack.length }; });
  if (Math.abs(mv.x - 6512344) > 0.15 || Math.abs(mv.y - 150107) > 0.15 || mv.sel !== 'b1' || Math.abs(mv.g - mv.x) > 0.01 || !mv.undo) fail('Dra boden 4 m öster och 2 m norr: ' + JSON.stringify(mv));
  // 5) Hjul zoomar mot markören, tom yta panorerar, dubbelklick flyger 3D dit
  const z0 = await page.evaluate(() => l3pv.mpp); await page.mouse.move(bx, by); await page.mouse.wheel(0, -300); await wait(100);
  if (!(await page.evaluate(z => l3pv.mpp < z * 0.8, z0))) fail('Hjulet ska zooma in');
  const c0 = await page.evaluate(() => l3pv.c.slice()); const [ex, ey] = await page.evaluate(() => { const r = l3pv.wrap.getBoundingClientRect(); return [r.left + 140, r.top + 60]; });
  await page.mouse.move(ex, ey); await page.mouse.down(); await page.mouse.move(ex - 60, ey + 30, { steps: 5 }); await page.mouse.up(); await wait(100);
  const c1 = await page.evaluate(() => l3pv.c.slice());
  if (!(c1[0] > c0[0] && c1[1] > c0[1])) fail('Dra på tom yta ska panorera: ' + JSON.stringify({ c0, c1 }));
  if ((await page.evaluate(() => [...l3.sel].length)) !== 1) fail('Panorering ska inte ändra markeringen');
  await page.evaluate(() => l3pvFit()); await wait(150);
  const [fx, fy] = await scr(6512350, 150103); await page.mouse.dblclick(fx, fy); await wait(800);
  const t = await page.evaluate(() => [l3.orbit.target.x + l3.O[0], l3.orbit.target.y + l3.O[1]]);
  if (Math.hypot(t[0] - 6512350, t[1] - 150103) > 0.5) fail('Dubbelklick ska flyga 3D-målet dit: ' + JSON.stringify(t));
  if (shot) { await page.evaluate(() => { l3pvFit(); l3SelectIds(['b2']); }); await wait(500); await page.screenshot({ path: shot }); }
  // 6) Ritningspanelen och planvyn delar inte plats samtidigt; stäng återställer 3D-bredden
  const cl = await page.evaluate(async () => { const o = {}; l3pvToggle(false); await new Promise(r => setTimeout(r, 200)); o.gone = !document.getElementById('v3Pv') && !l3pv.open; const cvEl = document.getElementById('v3Canvas'); o.full = Math.abs(l3.renderer.getSize(new THREE.Vector2()).x - cvEl.clientWidth) < 2 && !cvEl.parentElement.classList.contains('v3-pvon');
    l3pvToggle(true); await l3spOpen(); o.excl = l3sp.open && !l3pv.open; l3spClose(); return o; });
  if (!cl.gone || !cl.full || !cl.excl) fail('Stänga planvyn: ' + JSON.stringify(cl));
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  console.log('OK: delad vy 3D + planvy – planbild, markera, flytta, zooma, panorera, flyga', JSON.stringify({ o, mv }));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
