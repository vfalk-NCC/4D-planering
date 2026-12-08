const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9116;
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
    const out = { btn: !!document.getElementById('v3SvTc') }, calls = [];
    const views = [{ id: 'v1', name: 'Infart' }, { id: 'v2', name: 'Kran 2' }, { id: 'v3', name: 'Utan kamera' }];
    window.askOpener = async (type, data) => { calls.push(type + ':' + (data && data.id || ''));
      if (type === 'tcViewsList') return { views };
      if (type === 'tcViewRead') { if (data.id === 'v3') return { name: 'Utan kamera', camera: null, farger: [], dolda: [] };
        return { name: data.name, camera: { position: { x: 169000 + 10, y: 7456000 + 5, z: 440 }, lookAt: { x: 169000, y: 7456000, z: 432 } }, farger: data.id === 'v1' ? [{ color: '#ff0000', guids: ['A', 'B'] }] : [], dolda: data.id === 'v1' ? ['G1', 'G2', 'G3'] : [] }; }
      return null; };
    const before = l3SavedViews().length;
    const r = await l3TcViewsGet(views, () => {});
    out.saved = r.saved; out.bad = r.bad.length; out.added = l3SavedViews().length - before;
    const v = l3SavedViews().find(x => x.name === 'Infart'), k = l3SavedViews().find(x => x.name === 'Kran 2');
    out.infart = v && { p: v.p, t: v.t, parts: v.parts, hid: v.hid && v.hid.guids.length, col: v.tcColors && v.tcColors.length, from: v.from };
    out.kran = k && { parts: k.parts, hid: !!k.hid };
    // vyn går att öppna
    l3GoView(v); await new Promise(r => setTimeout(r, 700));
    out.cam = [Math.round(l3.camera.position.x + l3.O[0]), Math.round(l3.camera.position.y + l3.O[1])];
    // dialogen: lista, Alla, Hämta
    const pr = l3TcViews(); await new Promise(r => setTimeout(r, 400));
    const dlg = document.getElementById('v3TcvDlg'); out.rows = dlg ? dlg.querySelectorAll('[data-tcv]').length : 0;
    if (dlg) { dlg.querySelector('[data-tcvall]').click(); out.allOn = [...dlg.querySelectorAll('[data-tcv]')].every(c => c.checked); const nb = l3SavedViews().length; dlg.querySelector('[data-tcvok]').click(); await new Promise(r => setTimeout(r, 1200)); out.afterDlg = !document.getElementById('v3TcvDlg'); out.names = l3SavedViews().filter(x => x.from === 'tc').map(x => x.name).sort().join('|'); }
    out.calls = calls.join(',');
    return out;
  });
  const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
  ok(R.btn, 'Knappen finns under Vyer');
  ok(R.saved === 2 && R.bad === 1 && R.added === 2, 'Två vyer sparas, en utan kamera hoppas över med besked');
  ok(R.infart && R.infart.p[0] === 169010 && R.infart.t[2] === 432 && R.infart.parts.join() === 'dolt' && R.infart.hid === 3 && R.infart.col === 1 && R.infart.from === 'tc', 'Kamera, dolda objekt och färger följer med');
  ok(R.kran && R.kran.parts.length === 0 && !R.kran.hid, 'Vy utan dolda objekt är bara kamera');
  ok(Math.abs(R.cam[0] - 169010) <= 2 && Math.abs(R.cam[1] - 7456005) <= 2, 'Vyn öppnas på rätt plats');
  ok(R.rows === 3 && R.allOn && R.afterDlg && R.names === 'Infart|Kran 2', 'Dialogen: lista med tre vyer, Alla, Hämta stänger och sparar');
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log('OK: vyer från Trimble Connect hämtas till 3D-editorn', JSON.stringify(R));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
