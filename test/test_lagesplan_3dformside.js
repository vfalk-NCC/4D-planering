const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9115;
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
    const O = l3.O, out = {};
    const g = placeNew('sm:gjutetapp', [O[0], O[1], O[2]]); g.L = 6; g.B = 4; g.H = 1; placements.push(g); placeTouch(g); l3AddPlacementMesh(g); l3SelectIds([g.id]);
    const count = p => { let n = 0; const parts = smartParts(p, 0); parts.forEach(q => { if (q.color === '#c9a15f' || q.color === '#a9824a') n += q.tris ? q.tris.faces.length : 0; }); return n; };
    out.base = count(g);
    const hs = l3HandleDefs(g); out.sides = hs.filter(h => h.key === 'sd').length; out.studs = hs.filter(h => h.key === 'sb').length;
    l3SdRemove(g.id, '0'); out.after1 = count(g); out.sides1 = l3HandleDefs(g).filter(h => h.key === 'sd').length; out.studs1 = l3HandleDefs(g).filter(h => h.key === 'sb').length; out.fld = g.f.sdx;
    l3SdRemove(g.id, '2'); out.after2 = count(g);
    g.f.sdx = ''; out.restored = count(g);
    const poly = gjutPoly(g), st = gjutStats(g, poly); g.f.sdx = '0'; const st1 = gjutStats(g, poly); out.side = [Math.round(st.side * 100) / 100, Math.round(st1.side * 100) / 100];
    // pills: markanspråk och stöttor av/på
    const orange = q => { let n = 0; smartParts(q, 0).forEach(x => { if (x.color === '#f97316' || x.color === '#fb923c' || x.color === '#fdba74') n += x.tris ? x.tris.faces.length : (x.poly ? 1 : 0); }); return n; };
    g.f.sdx = ''; out.markOn = orange(g); g.f.mark = 'Av'; out.markOff = orange(g); out.claimStat = [gjutStats({ ...g, f: {} }, poly).claim, gjutStats(g, poly).claim]; g.f.mark = 'På';
    out.stotOn = count(g); g.f.stot = 'Av'; out.stotOff = count(g); out.studsOff = l3HandleDefs(g).filter(h => h.key === 'sb').length; g.f.stot = 'På';
    out.fields = ['mark', 'stot'].map(k => { const f = SM.gjutetapp.fields.find(x => x[0] === k); return !!f && f[4] && f[4].seg === true; });
    return out;
  });
  const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
  ok(R.sides === 4, 'Ett × per formsida');
  ok(R.after1 < R.base && R.after2 < R.after1, 'Borttagen sida: mindre form och färre stöttor');
  ok(R.sides1 === 3 && R.studs1 < R.studs, 'Handtag och stödben försvinner med sidan');
  ok(R.fld === '0', 'Sparas i Borttagna formsidor');
  ok(R.restored === R.base, 'Rensa fältet ger tillbaka formen');
  ok(R.side[1] < R.side[0], 'Formsidans yta räknas utan borttagna sidor');
  ok(R.markOn > 0 && R.markOff === 0 && R.claimStat[1] < R.claimStat[0], 'Markanspråk Av tar bort den orange ytan och arealen');
  ok(R.stotOff < R.stotOn && R.studsOff === 0, 'Stöttor Av tar bort stöttor och snedstag');
  ok(R.fields.every(Boolean), 'Pills (På/Av) finns som val');
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log('OK: formsidor kan tas bort med × per sida', JSON.stringify(R));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
