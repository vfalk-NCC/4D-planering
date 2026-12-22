// Ny DXF/DWG eller IFC långt från modellerna: ruta med avstånd, förslag på flytt och egna värden (Victor 2026-12-21).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9048;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} };
    } };
  } }) }) };`;
// pako (komprimering av CAD-geometrin): en enkel ersättare – testet läser aldrig tillbaka filen.
const PAKO = `window.pako = { gzip: s => new TextEncoder().encode(String(s)), ungzip: (u, o) => new TextDecoder().decode(u) };`;
const DXF = n => ['0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', n, '10', '6512340', '20', '150110', '11', '6512345', '21', '150110', '0', 'ENDSEC', '0', 'EOF', ''].join('\n');

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium'].find(p => fs.existsSync(p)), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 850 } })).newPage();
  await require('./_dialogs').bridge(page);
  const errors = []; page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: /pako/.test(r.request().url()) ? PAKO : PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData() || '{}'); gh.set(f, Buffer.from(body.content || '', 'base64').toString());
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  const HDR = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC'];
  const LN = (x0, y0, x1, y1) => [...HDR, '0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', 'A', '10', String(x0), '20', String(y0), '11', String(x1), '21', String(y1), '0', 'ENDSEC', '0', 'EOF', ''].join('\n');
  await page.evaluate(async () => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
  });
  await page.click('#btn3d');
  await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer, null, { timeout: 15000 });
  await page.waitForFunction(() => l3s.snap2d, null, { timeout: 15000 });
  // 1) En ritning på plats: ingen fråga
  await page.evaluate(async d => { await addDxfFiles([new File([d], 'nara.dxf')], { noTc: true }); }, LN(6512320, 150110, 6512380, 150130));
  await page.waitForTimeout(200);
  if (await page.$('#l3FarDlg')) fail('Fråga för en ritning som ligger rätt');
  console.log('OK: ritning på plats – ingen fråga');
  // 2) Avskurna koordinater (utan 6 500 000 / 140 000): rutan visar avstånd och föreslår den runda flytten
  const p = page.evaluate(async d => { await addDxfFiles([new File([d], 'avskuren.dxf')], { noTc: true }); }, LN(12330, 10105, 12370, 10125));
  await page.waitForSelector('#l3FarDlg', { timeout: 10000 });
  const dlg = await page.evaluate(() => { const w = document.getElementById('l3FarDlg'), v = k => w.querySelector(`[data-fk="${k}"]`).value; return { t: w.textContent, dx: v('dx'), dy: v('dy'), dz: v('dz') }; });
  if (dlg.dx !== '6500000' || dlg.dy !== '140000' || dlg.dz !== '0' || !/ligger ungefär/.test(dlg.t) || !/km/.test(dlg.t) || !/runt tal/.test(dlg.t)) fail('Rutan för avskuren ritning: ' + JSON.stringify(dlg));
  console.log('OK: rutan – ' + dlg.t.match(/ligger ungefär[^(]*/)[0].trim() + ', förslag dX 6 500 000 / dY 140 000');
  await page.click('#l3FarDlg [data-fa="ok"]'); await p; await page.waitForTimeout(300);
  const mv = await page.evaluate(() => { const r = cads().find(x => x.name === 'avskuren'), b = l3ssCadBox(r); return { shift: r.shift, b }; });
  if (String(mv.shift) !== '6500000,140000' || Math.abs(mv.b.x0 - 6512330) > 0.01 || Math.abs(mv.b.y0 - 150105) > 0.01) fail('Efter Flytta: ' + JSON.stringify(mv));
  console.log('OK: Flytta lägger ritningen exakt rätt (förskjutning sparad på ritningen)');
  // 3) Egna värden + Låt den ligga kommer ihåg valet
  const p2 = page.evaluate(async d => { await addDxfFiles([new File([d], 'langt.dxf')], { noTc: true }); }, LN(6522300, 150100, 6522350, 150150));
  await page.waitForSelector('#l3FarDlg', { timeout: 10000 });
  const c = await page.evaluate(() => { document.querySelector('#l3FarDlg [data-fa="center"]').click(); const w = document.getElementById('l3FarDlg'); return [w.querySelector('[data-fk="dx"]').value, w.querySelector('[data-fk="dy"]').value]; });
  await page.click('#l3FarDlg [data-fa="keep"]'); await p2; await page.waitForTimeout(300);
  const k = await page.evaluate(() => { const r = cads().find(x => x.name === 'langt'); return { shift: r.shift || null, farOk: r.farOk }; });
  if (k.shift || !k.farOk || !/^-9/.test(c[0])) fail('Låt den ligga / mitt på: ' + JSON.stringify({ k, c }));
  console.log('OK: "Mitt på" fyller i ' + c.join(' / ') + ', "Låt den ligga" flyttar inget och frågar inte igen');
  // 4) IFC-modell långt bort (lokal höjd): förslag med höjd, Flytta sätter modellens justering och läser in den på plats
  const ifc = await page.evaluate(async () => {
    const mk = (id, x, y, z) => { const g = new THREE.BoxGeometry(20, 20, 10); const me = new THREE.Mesh(g); me.position.set(x - l3.O[0], y - l3.O[1], z - l3.O[2]); l3.groups.bldg.add(me); const w = { id, name: id + '.ifc' }; const m = { id, name: w.name, meshes: [me], visible: true, src: w, tris: 12, O: [x, y, z] }; l3b.models.push(m); return m; };
    mk('hus', 6512350, 150120, 105);
    const far = mk('ny', 6512350 - 6500000, 150120 - 150000, 5);
    const calls = []; const orig = window.l3bLoad; window.l3bLoad = async (list, o) => { calls.push({ adj: list[0].adj, o }); };
    const pr = l3farCheckModels(['ny']); await new Promise(r => setTimeout(r, 200));
    const w = document.getElementById('l3FarDlg'), v = k2 => w && w.querySelector(`[data-fk="${k2}"]`).value; const out = { dx: v('dx'), dy: v('dy'), dz: v('dz'), t: w && w.textContent };
    w.querySelector('[data-fa="ok"]').click(); await pr; window.l3bLoad = orig; out.calls = calls; return out; });
  if (ifc.dx !== '6500000' || ifc.dy !== '150000' || ifc.dz !== '100' || !/Modellen/.test(ifc.t) || !/höjd/i.test(ifc.t) || ifc.calls.length !== 1 || ifc.calls[0].adj.x !== 6500000 || ifc.calls[0].adj.z !== 100 || !ifc.calls[0].o.replace) fail('IFC långt bort: ' + JSON.stringify(ifc));
  console.log('OK: IFC långt bort – förslag 6 500 000 / 150 000 och 100 m i höjd, Flytta sparar justeringen och läser in modellen på plats');
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  await browser.close(); server.close(); console.log('OK test_far_import');
})().catch(e => { console.error('FEL: ' + e.message); process.exit(1); });
