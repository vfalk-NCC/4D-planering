const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9114;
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
    const out = {}, dl = [], toasts = [];
    window.downloadBlob = (f, n) => dl.push(n); window.l3Toast = t => toasts.push(t);
    const P = [0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1], idx = [0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7];
    const model = { id: 'mdl', name: 'Modell', meshes: [], ranges: [], visible: true, tris: 0, src: {} }; l3b.models.push(model);
    const mesh = l3bMeshFromArrays(new Float32Array(P), new Uint8Array(P.length).fill(160), new Uint32Array(idx), [{ start: 0, count: 8, idxStart: 0, idxCount: 36, guid: 'G1', name: 'Del' }], model); model.meshes.push(mesh); l3.groups.bldg.add(mesh); mesh.updateMatrixWorld(true);
    window.l3bmFetchIfc = async () => ({ text: 'ISO-10303-21;DATA;ENDSEC;' }); window.ifcSubset = () => ({ text: 'ISO-10303-21;DATA;#1=X;ENDSEC;', found: ['G1'], missing: [] });
    l3bsSet([{ mesh, ri: 0 }]);
    window.l3bmUpload = async () => { throw new Error('4D-planering är inte öppen. Öppna'); };
    const r1 = await l3bsExportIfc(); out.fail = { dl: dl.length, tcFailed: !!(r1[0] && r1[0].tcFailed), toast: /nedladdad på datorn/.test(toasts.join()) };
    window.l3bmUpload = async () => ({ folder: 'X' });
    const r2 = await l3bsExportIfc(); out.ok = { dl: dl.length, tcFailed: !!(r2[0] && r2[0].tcFailed), toast: /och på datorn/.test(toasts.join()) };
    // etableringsobjekt: ids-alternativet i nedladdningen
    const t = placeNew('sm:trapptorn', [l3.O[0], l3.O[1], l3.O[2]]); placements.push(t); placeTouch(t); l3AddPlacementMesh(t);
    const before = dl.length; await l3DownloadIfc({ name: 'Test', ids: [t.id] }); out.ids = dl.length - before;
    return out;
  });
  const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
  ok(R.fail.dl === 1 && R.fail.tcFailed && R.fail.toast, 'TC-fel: filen laddas ändå ner och beskedet säger det');
  ok(R.ok.dl === 2 && !R.ok.tcFailed && R.ok.toast, 'TC-ok: filen laddas ner och sparas i TC');
  ok(R.ids === 1, 'Etableringsobjekt kan laddas ner via ids');
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log('OK: IFC-export laddas alltid ner till datorn (även när TC fallerar)', JSON.stringify(R));
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
