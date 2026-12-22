// 3D-editorn: valet IFC eller IFCZIP vid export (ifc-format.js). Menyn Exportera, dialogerna, filen till datorn och till Trimble Connect.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9147;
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
  const ok = (c, m) => { if (!c) fail(m); };
  await page.waitForFunction(() => document.getElementById('v3MnExp'), null, { timeout: 15000 });
  await page.evaluate(() => {
    window.__dl = []; window.__ask = []; window.__toast = [];
    downloadBlob = window.downloadBlob = (f, n) => __dl.push({ f, n }); l3Toast = window.l3Toast = t => __toast.push(t);
    askOpener = window.askOpener = async (type, extra) => { __ask.push({ type, extra }); return type === 'placeSaveIfc' ? { n: 1, files: ['x'] } : { folder: 'Lägesplan' }; };
    const t = placeNew('sm:trapptorn', [l3.O[0], l3.O[1], l3.O[2]]); placements.push(t); placeTouch(t); l3AddPlacementMesh(t); window.__id = t.id;
  });
  const last = () => page.evaluate(async () => { const x = __dl[__dl.length - 1]; return { n: x.n, size: x.f.size, b: [...new Uint8Array(await x.f.arrayBuffer())] }; });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ifcfmt-'));
  // Förvalt: vanlig IFC
  await page.evaluate(() => l3DownloadIfc({ name: 'Test', ids: [__id] }));
  const plain = await last(); ok(/\.ifc$/.test(plain.n) && Buffer.from(plain.b.slice(0, 13)).toString() === 'ISO-10303-21;', 'Förvalt format är IFC: ' + plain.n);
  // Innan man valt packas stora filer som förut (autoZip); små lämnas
  ok(await page.evaluate(async () => { const big = new File(['x'.repeat(2000)], 'a.ifc'); return (await ifcOutFile(big, { autoZip: 1000 })).name === 'a.ifczip' && (await ifcOutFile(big, { autoZip: 5000 })).name === 'a.ifc'; }), 'autoZip gäller tills man valt');
  // Menyn Exportera har växeln, och valet sparas
  await page.click('#v3MnExp'); await page.waitForSelector('#v3MnExpPop [data-ifcfmt="ifczip"]');
  ok(await page.evaluate(() => document.querySelector('#v3MnExpPop [data-ifcfmt="ifc"]').classList.contains('on')), 'IFC är markerat från början');
  await page.click('#v3MnExpPop [data-ifcfmt="ifczip"]');
  ok(await page.evaluate(() => !document.getElementById('v3MnExpPop').classList.contains('hidden') && document.querySelector('#v3MnExpPop [data-ifcfmt="ifczip"]').classList.contains('on') && JSON.parse(localStorage.getItem('lagesplan-3d-prefs')).ifcFmt === 'ifczip'), 'IFCZIP väljs och sparas');
  if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT + '/meny.png' }); }
  // Raderna under växeln gör fortfarande rätt sak
  await page.evaluate(() => { window.__csv = 0; l3ExportCsv = window.l3ExportCsv = () => { __csv++; }; }); await page.click('#v3MnExpPop .v3-mn-it:has-text("Etableringen till Excel")'); ok(await page.evaluate(() => __csv === 1), 'Menyraderna är inte förskjutna');
  // IFCZIP: giltig zip med exakt samma sorts innehåll
  await page.evaluate(() => l3DownloadIfc({ name: 'Test', ids: [__id] }));
  const zip = await last(); ok(/\.ifczip$/.test(zip.n) && zip.size < plain.size / 2, `IFCZIP är mindre: ${zip.n} ${zip.size} mot ${plain.size}`);
  const zf = path.join(tmp, 'a.zip'); fs.writeFileSync(zf, Buffer.from(zip.b)); const cp = require('child_process');
  const names = cp.execFileSync('unzip', ['-Z1', zf]).toString().trim(), body = cp.execFileSync('unzip', ['-p', zf], { maxBuffer: 1e9 }).toString();
  ok(names === zip.n.replace(/zip$/, '') && body.startsWith('ISO-10303-21;') && body.trim().endsWith('END-ISO-10303-21;') && (body.match(/^#/gm) || []).length === (Buffer.from(plain.b).toString().match(/^#/gm) || []).length, 'Zippen innehåller hela IFC-filen med rätt namn');
  // Dialogen: växeln finns, går att ändra där, och Spara i TC skickar formatet vidare
  await page.evaluate(() => { l3SelectIds([__id]); window.__p = l3SaveIfc(); });
  await page.waitForSelector('.ui-dlg [data-ifcfmt="ifczip"].on');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/dialog.png' });
  await page.click('.ui-dlg-ok'); await page.evaluate(() => __p);
  const a1 = await page.evaluate(() => { const c = __ask.filter(x => x.type === 'placeSaveIfc').pop(); return { fmt: c.extra.fmt, dl: __dl[__dl.length - 1].n }; });
  ok(a1.fmt === 'ifczip' && /\.ifczip$/.test(a1.dl), 'Spara i TC som IFCZIP: ' + JSON.stringify(a1));
  await page.evaluate(() => { window.__p = l3SaveIfc(); }); await page.click('.ui-dlg [data-ifcfmt="ifc"]'); await page.click('.ui-dlg-ok'); await page.evaluate(() => __p);
  const a2 = await page.evaluate(() => { const c = __ask.filter(x => x.type === 'placeSaveIfc').pop(); return { fmt: c.extra.fmt || null, dl: __dl[__dl.length - 1].n }; });
  ok(a2.fmt === null && /\.ifc$/.test(a2.dl), 'Tillbaka till IFC i dialogen: ' + JSON.stringify(a2));
  // Valt IFC gäller strikt, även för stora filer; går det inte att packa blir det IFC
  ok(await page.evaluate(async () => (await ifcOutFile(new File(['x'.repeat(2000)], 'a.ifc'), { autoZip: 1000 })).name === 'a.ifc'), 'Valt IFC packas aldrig');
  ok(await page.evaluate(async () => { const z = fflate.zip; fflate.zip = (a, b, cb) => cb(new Error('x')); const f = await ifcOutFile(new File(['x'], 'a.ifc'), { fmt: 'ifczip' }); fflate.zip = z; return f.name === 'a.ifc'; }), 'Misslyckad packning ger IFC');
  // Markerade IFC-objekt, fordon och mesh följer samma val
  const o = await page.evaluate(async () => {
    l3SetPref('ifcFmt', 'ifczip'); const n0 = __ask.length;
    const P = [0,0,0, 1,0,0, 1,1,0, 0,1,0], model = { id: 'mdl', name: 'Modell.ifc', meshes: [], ranges: [], visible: true, tris: 0, src: {} }; l3b.models.push(model);
    const mesh = l3bMeshFromArrays(new Float32Array(P), new Uint8Array(12).fill(160), new Uint32Array([0, 1, 2, 0, 2, 3]), [{ start: 0, count: 4, idxStart: 0, idxCount: 6, guid: 'G1', name: 'Del' }], model); model.meshes.push(mesh); l3.groups.bldg.add(mesh);
    l3bmFetchIfc = window.l3bmFetchIfc = async () => ({ text: 'ISO-10303-21;DATA;ENDSEC;' }); ifcSubset = window.ifcSubset = () => ({ text: 'ISO-10303-21;DATA;ENDSEC;', found: ['G1'], missing: [] });
    l3bsSet([{ mesh, ri: 0 }]); const r = await l3bsExportIfc();
    await l3msDeliver({ text: 'ISO-10303-21;', fileName: 'mesh.ifc', n: 1, stats: {} });
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())); await l3vIfcExport({ name: 'Bil', title: 'Bil', id: 'b', g });
    return { ret: r[0].name, up: __ask.slice(n0).filter(x => x.type === 'tcUpload').map(x => x.extra.files[0].name) };
  });
  ok(/\.ifczip$/.test(o.ret) && o.up.length === 3 && o.up.every(n => /\.ifczip$/.test(n)), 'Alla exporter följer valet: ' + JSON.stringify(o));
  ok(!errors.length, 'JS-fel: ' + errors.join(' | '));
  console.log(`OK: IFC eller IFCZIP vid export (${plain.size} → ${zip.size} byte)`);
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
