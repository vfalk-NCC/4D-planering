const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9097;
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
  const R = await page.evaluate(async () => {
    const out = {}; const O = l3.O;
    out.lib = typeof SM !== 'undefined' && !!SM.trapptorn && !SM.trapptorn.hidden;
    const cnt = (p) => { let deck = 0, rods = 0, boxes = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box') { boxes++; if (a[0] === '#b4bcc6') deck++; } if (k === 'rod') rods++; return null; } }); trapptornBuild(p, c); return { deck, rods, boxes }; };
    const base = { H: 8, L: 3.07, B: 1.5, f: {} };
    out.base = cnt(base); out.calc = trapptornCalc(base);
    out.conn = cnt({ ...base, f: { anslut: 'Båda' } }); out.off = cnt({ ...base, f: { utan: '2' } }); out.tall = cnt({ ...base, H: 16 }); out.ladder = cnt({ ...base, f: { trapptyp: 'Stege' } });
    out.g = trapptornGeo(base);
    // riktig 3D-modell bredvid en ställning
    const A = [O[0], O[1], O[2]];
    const t = placeNew('sm:trapptorn', A); t.H = 8; placements.push(t); placeTouch(t); l3AddPlacementMesh(t);
    const s = placeNew('sm:stallning', [A[0] + 4.2, A[1], A[2]]); s.L = 5; s.H = 8; placements.push(s); placeTouch(s); l3AddPlacementMesh(s);
    t.f = { anslut: 'Höger', ljus: 'Ja' }; l3RebuildOne(t); await new Promise(r => setTimeout(r, 300));
    const g = l3.placeMeshes.get(t.id); let meshes = 0, tris = 0; g.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    const bb = new THREE.Box3().setFromObject(g); out.meshes = meshes; out.tris = Math.round(tris); out.h = Math.round((bb.max.z - bb.min.z) * 10) / 10; out.w = Math.round((bb.max.x - bb.min.x) * 10) / 10;
    // kamera mot tornet för skärmbild
    const cx = A[0] - O[0] + 2.1, cy = A[1] - O[1];
    if (l3.orbit) { l3.orbit.target.set(cx - 1.6, cy, 3.5); l3.camera.position.set(cx - 5.5, cy - 7, 7.5); l3.orbit.update(); } l3Render();
    return out;
  });
  const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
  ok(R.lib, 'Trapptorn finns i biblioteket');
  ok(R.base.deck > 0 && R.base.rods > 100, 'Bygger delar');
  ok(R.g.nl === 4 && R.g.nst === 11 && Math.abs(R.g.deg - 45) < 12, 'Geometri (våningar, steg, lutning)');
  ok(R.conn.boxes > R.base.boxes, 'Anslutningsbryggor tillkommer');
  ok(R.off.deck < R.base.deck, 'Vilplan kan tas bort per våning');
  ok(R.tall.rods > R.base.rods * 1.6, 'Dynamiskt: dubbel höjd ger fler delar');
  ok(R.ladder.boxes < R.base.boxes && R.ladder.rods > 0, 'Stege-variant');
  ok(R.meshes > 0 && R.h >= 8.9 && R.h <= 14, 'Tornet blir ett 3D-objekt med rätt höjd');
  ok(R.calc.some(r => r[0] === 'Steg'), 'Beräkning med steg');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/trapptorn.png' });
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log('OK: trapptorn – dynamiskt, med anslutning, borttagbara vilplan, stege och beräkning', JSON.stringify({ deck: R.base.deck, rods: R.base.rods, tris: R.tris, h: R.h }));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
