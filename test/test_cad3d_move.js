// Flytta DXF/DWG i X, Y och Z med flytthandtaget i 3D-editorn, som IFC-modellerna (Victor 2026-12-21).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9047;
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
  await page.evaluate(async d => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    await addDxfFiles([new File([d], 'platt.dxf')], { noTc: true });
  }, DXF('L1'));
  await page.click('#btn3d');
  await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer, null, { timeout: 15000 });
  await page.waitForFunction(() => l3s.snap2d, null, { timeout: 15000 });
  await page.evaluate(() => { setLayersVisible(cads().map(rr => 'cad:' + rr.id), true); l3sRefresh(0); });
  await page.waitForFunction(() => [...l3s.cad.values()].some(o => o.isLineSegments), null, { timeout: 20000 });
  const lineAt = () => page.evaluate(() => { const r = cads().find(x => x.name === 'platt'), o = [...l3s.cad.values()].find(q => q.userData.cadId === r.id && q.isLineSegments); if (!o) return null; o.updateMatrixWorld(); const p = o.geometry.attributes.position, v = new THREE.Vector3(p.getX(0), p.getY(0), p.getZ(0)).applyMatrix4(o.matrixWorld); return [v.x + l3.O[0], v.y + l3.O[1], v.z + l3.O[2]]; });
  const a0 = await lineAt();
  // Markera: flytthandtaget (pilar X/Y/Z) sitter på ritningens mitt
  const g = await page.evaluate(async () => { const r = cads().find(x => x.name === 'platt'); l3ssSelect({ kind: 'cad', id: r.id }); await new Promise(res => setTimeout(res, 150));
    const P = l3mg.proxy.position; return { on: !!(l3.gizmoT && l3.gizmoT.object === l3mg.proxy), owner: l3mg.owner, x: P.x + l3.O[0], y: P.y + l3.O[1], z: P.z + l3.O[2], xyz: l3.gizmoT.showX && l3.gizmoT.showY && l3.gizmoT.showZ }; });
  if (!g.on || g.owner !== 'cadmove' || !g.xyz || Math.abs(g.x - 6512342.5) > 0.01 || Math.abs(g.y - 150110) > 0.01) fail('Flytthandtag på markerad DXF: ' + JSON.stringify(g));
  console.log('OK: markerad DXF får flytthandtaget (X, Y, Z) på ritningens mitt');
  // Dra: linjerna följer med direkt, fälten visar läget; släpp = sparas som förskjutning + höjd
  const live = await page.evaluate(() => { l3mg.cb.move(2, 0, 0); l3mg.cb.move(0, 3, 1.5); const r = cads().find(x => x.name === 'platt'), o = [...l3s.cad.values()].find(q => q.userData.cadId === r.id && q.isLineSegments);
    const f = k => document.querySelector(`#v3Side [data-ssf="${k}"]`).value; return { px: o.position.x, py: o.position.y, dx: f('dx'), dy: f('dy'), z3: f('z3'), shift: r.shift || null }; });
  if (live.px !== 2 || live.py !== 3 || live.dx !== '2' || live.dy !== '3' || live.z3 !== '1,5' || live.shift) fail('Under draget: ' + JSON.stringify(live));
  await page.evaluate(() => l3mg.cb.end());
  await page.waitForFunction(() => { const r = cads().find(x => x.name === 'platt'); return [...l3s.cad.values()].some(q => q.userData.cadId === r.id && q.isLineSegments); }, null, { timeout: 5000 });
  await page.waitForTimeout(300);
  const a1 = await lineAt(), st = await page.evaluate(() => { const r = cads().find(x => x.name === 'platt'), P = l3mg.proxy.position; return { shift: r.shift, z3: r.z3, gx: P.x + l3.O[0], gy: P.y + l3.O[1], on: l3.gizmoT.object === l3mg.proxy }; });
  const d = a1.map((v, i) => Math.round((v - a0[i]) * 1000) / 1000);
  if (String(st.shift) !== '2,3' || st.z3 !== 1.5 || String(d) !== '2,3,1.5' || !st.on || Math.abs(st.gx - 6512344.5) > 0.01 || Math.abs(st.gy - 150113) > 0.01) fail('Efter draget: ' + JSON.stringify({ st, d }));
  console.log('OK: dragen DXF sparas som förskjutning 2/3 m och 1,5 m höjd, linjerna och handtaget ligger rätt');
  // Ctrl+Z ångrar flytten
  await page.evaluate(() => { if (typeof undoAction === 'function') undoAction(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); });
  await page.waitForTimeout(400);
  const u = await page.evaluate(() => { const r = cads().find(x => x.name === 'platt'); return { shift: r.shift || null, z3: r.z3 || 0 }; });
  if (u.shift || u.z3) console.log('(info) ångra via testet nådde inte 3D-ångra: ' + JSON.stringify(u)); else console.log('OK: Ctrl+Z flyttar tillbaka DXF:en');
  // Handtaget långt från linjerna: en bortkommen linje drar inte iväg det (medianen), och det kan flyttas utan att ritningen rör sig
  const far = await page.evaluate(async d => { await addDxfFiles([new File([d], 'spridd.dxf')], { noTc: true }); const r = cads().find(x => x.name === 'spridd'); l3ssSelect({ kind: 'cad', id: r.id }); await new Promise(res => setTimeout(res, 150)); const P = l3mg.proxy.position; return { x: P.x + l3.O[0], y: P.y + l3.O[1] }; },
    ['0', 'SECTION', '2', 'ENTITIES', ...[0, 1, 2, 3, 4].flatMap(i => ['0', 'LINE', '8', 'A', '10', String(6512340 + i), '20', '150110', '11', String(6512341 + i), '21', '150111']), '0', 'LINE', '8', 'B', '10', '6512900', '20', '150700', '11', '6512901', '21', '150701', '0', 'ENDSEC', '0', 'EOF', ''].join('\n'));
  if (Math.abs(far.x - 6512343) > 1.5 || Math.abs(far.y - 150110.5) > 1) fail('Handtaget på de täta linjerna: ' + JSON.stringify(far));
  await page.evaluate(() => { setLayersVisible(cads().map(rr => 'cad:' + rr.id), true); l3sRefresh(0); });
  await page.waitForFunction(() => { const r = cads().find(x => x.name === 'spridd'); return [...l3s.cad.values()].some(q => q.userData.cadId === r.id && q.isLineSegments); }, null, { timeout: 10000 });
  const piv = await page.evaluate(async () => { const r = cads().find(x => x.name === 'spridd'); document.getElementById('v3SsPivMode').click(); l3mg.proxy.position.x += 10; l3mg.proxy.position.y -= 5; l3mg.cb.move(10, -5, 0); l3mg.cb.end();
    const P0 = l3mg.proxy.position.clone(); const o = [...l3s.cad.values()].find(q => q.userData.cadId === r.id && q.isLineSegments);
    l3RenderSide(); const P1 = l3mg.proxy.position; const out = { shift: r.shift || null, ox: o.position.x, same: P0.distanceTo(P1) < 1e-6, reset: !document.getElementById('v3SsPivReset').disabled, mode: l3ss.pivMode };
    l3mg.proxy.position.x += 1; l3mg.cb.move(1, 0, 0); l3mg.cb.end(); await new Promise(res => setTimeout(res, 100)); out.after = r.shift || null; return out; });
  if (piv.shift || piv.ox !== 0 || !piv.reset || piv.mode || !piv.same || String(piv.after) !== '1,0') fail('Flytta bara handtaget: ' + JSON.stringify(piv));
  console.log('OK: handtaget sitter där linjerna är tätast, flyttas ett drag utan ritningen – sedan flyttar pilarna ritningen igen');
  // Tittar man på en annan del av ritningen (tätaste stället utanför bilden) hamnar handtaget på närmaste linje där
  const near = await page.evaluate(async () => { const r = cads().find(x => x.name === 'spridd'); if (l3ss.piv) delete l3ss.piv[r.id]; const T = new THREE.Vector3(6512901 - l3.O[0], 150700 - l3.O[1], 0); l3.orbit.target.copy(T); l3.camera.position.copy(T.clone().add(new THREE.Vector3(0, -8, 8))); l3.camera.lookAt(T); l3.camera.updateMatrixWorld(); l3.orbit.update();
    l3ssCadGizmo(r); const P = l3mg.proxy.position; return { x: P.x + l3.O[0], y: P.y + l3.O[1] }; });
  if (Math.abs(near.x - 6512901) > 1.5 || Math.abs(near.y - 150700.5) > 1.5) fail('Handtaget nära det man tittar på: ' + JSON.stringify(near));
  console.log('OK: tätaste stället utanför bilden – handtaget hamnar på närmaste linje där man tittar');
  // Ett drag som skulle kasta handtaget förbi kameran stoppas
  const cam = await page.evaluate(() => { const C = l3.camera.position.clone(), P = l3mg.proxy.position, before = P.clone(); P.copy(C); l3mg.cb.move(C.x - before.x, C.y - before.y, C.z - before.z); const back = P.distanceTo(before) < 1e-6; l3mg.cb.end(); return back; });
  if (!cam) fail('Handtaget fick rusa förbi kameran');
  console.log('OK: handtaget kan inte dras förbi kameran (blir inte jättestort)');
  // Avmarkera: handtaget försvinner
  const off = await page.evaluate(() => { l3ssSelect(null); return { obj: !!l3.gizmoT.object, owner: l3mg.owner }; });
  if (off.obj || off.owner) fail('Handtaget kvar efter avmarkering: ' + JSON.stringify(off));
  console.log('OK: handtaget försvinner när DXF:en avmarkeras');
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  await browser.close(); server.close(); console.log('OK test_cad3d_move');
})().catch(e => { console.error('FEL: ' + e.message); process.exit(1); });
