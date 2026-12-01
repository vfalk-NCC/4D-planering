const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9356;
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
  const r = await page.evaluate(async () => {
    // Modell: en platta 0..30 x 0..30, överkant z = 2 (som en grundplatta / projekterad yta).
    const cube = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]], tri = [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
    const pos = new Float32Array(24 * 3), col = new Uint8Array(24 * 3), idx = new Uint32Array(36), ranges = [];
    for (let v = 0; v < 8; v++) { const o = v * 3; pos[o] = cube[v][0] * 30; pos[o + 1] = cube[v][1] * 30; pos[o + 2] = cube[v][2] * 2; col[o] = col[o + 1] = col[o + 2] = 200; }
    for (let t = 0; t < 36; t++) idx[t] = tri[t];
    ranges.push({ start: 0, count: 8, idxStart: 0, idxCount: 36, guid: 'g0', name: 'Platta', cls: 'IFCSLAB', base: [0.8, 0.8, 0.8] });
    const m = { id: 'vm', name: 'Platta', visible: true, meshes: [], ranges, tris: 12, O: [0, 0, 0], src: { id: 'vm', version: 'v1' } };
    const mesh = l3bMeshFromArrays(pos, col, idx, ranges, m, null); m.meshes.push(mesh); l3.groups.bldg.add(mesh); l3b.models.push(m); l3bPosition();
    mesh.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(mesh), lo = bb.min.clone().add(new THREE.Vector3(l3.O[0], l3.O[1], l3.O[2]));
    // Punktmoln: platå z = lo.z + 1.5 över hela ytan (tät rutnät), i molnets egna koordinater runt mitten.
    const c0 = [lo.x + 15, lo.y + 15, lo.z + 1.5], P = [];
    for (let y = -15; y <= 15; y += 0.25) for (let x = -15; x <= 15; x += 0.25) P.push(x, y, 0);
    l3pc.clouds.push({ id: 'pcA', name: 'Moln A', visible: false, dz: 0, nTot: P.length / 3, info: { center: c0, min: [lo.x, lo.y, c0[2]], max: [lo.x + 30, lo.y + 30, c0[2]] }, chunks: [{ pos: new Float32Array(P) }] });
    window.__lo = [lo.x, lo.y, lo.z];
    const c = l3.camera, ce = bb.getCenter(new THREE.Vector3()); l3.orbit.target.copy(ce); c.position.set(ce.x + 25, ce.y - 30, ce.z + 22); c.lookAt(ce); c.updateMatrixWorld(); l3.orbit.update(); l3Render();
    return { lo: window.__lo };
  });
  const lo = r.lo;
  const S = '/tmp/claude-0/-home-user-4D-planering/867d5061-8c43-5fe8-9725-74ef03d6c450/scratchpad/';
  await page.evaluate(() => { window.l3pcPick = () => null; });
  // Mät → Stråk: via verktygets egen väg (punkter i l3t.mp, sedan start)
  const open = async () => { await page.evaluate(lo => { l3SetPref('measure', 'glow'); l3SetTool('measure'); const O = l3.O; l3t.mp = [[4, 6], [12, 6], [16, 14], [24, 16]].map(([x, y]) => new THREE.Vector3(lo[0] + x - O[0], lo[1] + y - O[1], lo[2] + 2 - O[2])); l3glowStart(); }, lo); await page.waitForSelector('#v3GlowPanel'); };
  await open();
  const styles = ['tube', 'band', 'arrows', 'corridor', 'dashed'], made = [];
  for (const st of styles) {
    if (st !== 'tube') await open();
    await page.click(`[data-gst="${st}"]`); await page.waitForTimeout(150);
    if (st === 'tube') { await page.click('[data-gsw="arrowsOn"]'); await page.waitForTimeout(100); }
    const pv = await page.evaluate(() => l3.groups.glow.children[0] ? l3.groups.glow.children[0].children.length : 0);
    if (pv < 2) fail('Förhandsvisning med glow-skal (' + st + '): ' + pv);
    if (process.env.SHOT && st === 'tube') { await page.evaluate(() => { const c = l3.camera, lo = window.__lo, O = l3.O, t = new THREE.Vector3(lo[0] + 14 - O[0], lo[1] + 10 - O[1], lo[2] + 2 - O[2]); l3.orbit.target.copy(t); c.position.set(t.x + 10, t.y - 18, t.z + 14); c.lookAt(t); c.updateMatrixWorld(); l3.orbit.update(); l3Render(); }); await page.waitForTimeout(300); await page.screenshot({ path: S + 'glow_' + st + '.png' }); }
    await page.click('[data-gb="make"]'); await page.waitForTimeout(250);
    const r = await page.evaluate(() => { const p = placements[placements.length - 1]; const g = l3.placeMeshes.get(p.id); let halos = 0, solid = 0; g.traverse(o => { if (o.userData.glowHalo) halos++; else if (o.isMesh) solid++; }); return { name: p.name, k: p.m.k, closed: p.m.closed, faces: p.m.faces.length, hasSrc: !!p.glowSrc, halos, solid, color: p.color }; });
    console.log(st, JSON.stringify(r)); made.push(r);
    if (r.k !== 'mesh' || !r.closed || r.faces < 20 || !r.hasSrc || r.halos < 6 || r.solid < 1) fail('Stråket blir ett IFC-bart nät med glow (' + st + '): ' + JSON.stringify(r));
  }
  // Redigera: öppna igen och gör om rör -> pilkedja; objektet ersätts (inte dubblas)
  const before = await page.evaluate(() => placements.length);
  await page.evaluate(() => { const p = placements.find(q => q.glowSrc && q.glowSrc.style === 'tube'); l3SelectIds([p.id]); l3glowEdit(p); });
  await page.waitForSelector('#v3GlowPanel'); await page.click('[data-gst="arrows"]'); await page.click('[data-gb="make"]'); await page.waitForTimeout(250);
  const after = await page.evaluate(() => ({ n: placements.length, tube: placements.filter(q => q.glowSrc && q.glowSrc.style === 'tube').length, arrows: placements.filter(q => q.glowSrc && q.glowSrc.style === 'arrows').length }));
  console.log('redigera', JSON.stringify({ before, after })); if (after.n !== before || after.tube !== 0 || after.arrows !== 2) fail('Redigera ersätter stråket: ' + JSON.stringify(after));
  // Export till IFC: stråken följer med som egna objekt
  const ifc = await page.evaluate(() => { const r = buildPlacementsIfc('Test'); const t = typeof r === 'string' ? r : (r && (r.text || r.ifc)) || String(r); return { len: t.length, sets: (t.match(/IFCTRIANGULATEDFACESET/g) || []).length, named: placements.filter(q => q.glowSrc && t.includes(q.name.replace(/[^\x00-\x7f]/g, '')) ).length, strak: (t.match(/Str\\X2\\00E5\\X0\\k|Str.k/g) || []).length, col: /IFCCOLOURRGB\(\$,0\.13/.test(t) || /IFCCOLOURRGB/.test(t) }; });
  console.log('ifc', JSON.stringify(ifc)); if (ifc.sets < 5 || !ifc.col) fail('IFC får stråken som geometri med färg: ' + JSON.stringify(ifc));
  // Dragbara punkter: markera stråket -> ringar vid varje punkt och + mellan; dra en ring -> objektet byggs om med den nya punkten
  await page.evaluate(() => { placements.length = 0; l3BuildPlacements(); });
  await open(); await page.click('[data-gst="band"]'); await page.click('[data-gb="make"]'); await page.waitForTimeout(300);
  await page.evaluate(() => { const p = placements.find(q => q.glowSrc); l3SelectIds([p.id]); l3Render(); window.__gid = p.id; window.__gpts = JSON.stringify(p.glowSrc.pts); });
  await page.waitForFunction(() => document.querySelectorAll('.v3-mhandle').length === 4, null, { timeout: 5000 });
  const nPlus = await page.evaluate(() => document.querySelectorAll('.v3-mplus').length); if (nPlus !== 5) fail('Plus mellan punkterna (3) och förlängning vid ändarna (2): ' + nPlus);
  const bb = await page.evaluate(() => { const r = document.querySelectorAll('.v3-mhandle')[1].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.move(bb[0], bb[1]); await page.mouse.down(); await page.mouse.move(bb[0] + 30, bb[1] + 20, { steps: 4 }); await page.mouse.move(bb[0] + 60, bb[1] + 40, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500);
  const dr = await page.evaluate(() => { const ps = placements.filter(q => q.glowSrc); return { n: ps.length, changed: ps[0] && JSON.stringify(ps[0].glowSrc.pts) !== window.__gpts, idNew: ps[0] && ps[0].id !== window.__gid, pts: ps[0] && ps[0].glowSrc.pts.length, handles: document.querySelectorAll('.v3-mhandle').length }; });
  console.log('dra punkt', JSON.stringify(dr)); if (dr.n !== 1 || !dr.changed || dr.pts !== 4) fail('Dra en punkt bygger om stråket: ' + JSON.stringify(dr));
  // plus lägger till punkt
  await page.evaluate(() => document.querySelectorAll('.v3-mplus')[0].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForTimeout(500);
  const pl = await page.evaluate(() => placements.filter(q => q.glowSrc)[0].glowSrc.pts.length); if (pl !== 5) fail('Plus lägger till en punkt: ' + pl);
  // Plus vid ändarna förlänger stråket (sist och först i listan)
  const ex0 = await page.evaluate(() => JSON.stringify(placements.filter(q => q.glowSrc)[0].glowSrc.pts));
  await page.evaluate(() => { const b = document.querySelectorAll('.v3-mplus'); b[b.length - 2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await page.waitForTimeout(500);
  const ex1 = await page.evaluate(() => placements.filter(q => q.glowSrc)[0].glowSrc.pts);
  await page.evaluate(() => { const b = document.querySelectorAll('.v3-mplus'); b[b.length - 1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await page.waitForTimeout(500);
  const ex2 = await page.evaluate(() => placements.filter(q => q.glowSrc)[0].glowSrc.pts), old = JSON.parse(ex0);
  const dEnd = Math.hypot(ex1[ex1.length - 1][0] - old[old.length - 1][0], ex1[ex1.length - 1][1] - old[old.length - 1][1]), dStart = Math.hypot(ex2[0][0] - old[0][0], ex2[0][1] - old[0][1]);
  const sp = await page.evaluate(() => { const p = placements.filter(q => q.glowSrc)[0]; l3SelectIds([p.id]); const sd = document.getElementById('v3Side'); if (sd) sd.dataset.id = ''; l3RenderSide(); return { btn: !!document.querySelector('[data-gsd="edit"]'), hint: /utanför ändarna/.test(document.getElementById('v3Side').textContent) }; });
  if (!sp.btn || !sp.hint) fail('Panelen för ett placerat stråk har hjälptext och redigeraknapp: ' + JSON.stringify(sp));
  console.log('förläng', JSON.stringify({ n0: old.length, n1: ex1.length, n2: ex2.length, dEnd: +dEnd.toFixed(2), dStart: +dStart.toFixed(2) }));
  if (ex1.length !== old.length + 1 || ex2.length !== old.length + 2 || dEnd < 1.9 || dStart < 1.9 || JSON.stringify(ex2.slice(1, old.length + 1)) !== ex0) fail('Plus vid ändarna förlänger stråket');
  // Slå av glow: switch i panelen och snabbknapp på markerat stråk; formen är kvar
  await page.evaluate(() => { placements.length = 0; l3BuildPlacements(); });
  await open(); await page.click('[data-gsw="glowOn"]'); await page.waitForTimeout(150);
  const gp = await page.evaluate(() => { const g = l3.groups.glow.children[0]; let h = 0, so = 0; g.traverse(o => { if (o.userData.glowHalo) h++; else if (o.isMesh) so++; }); return { h, so, sl: !!document.querySelector('[data-gs="glow"]') }; });
  if (gp.h !== 0 || gp.so < 1 || gp.sl) fail('Glow av i förhandsvisningen: ' + JSON.stringify(gp));
  await page.click('[data-gb="make"]'); await page.waitForTimeout(300);
  const g0 = await page.evaluate(() => { const p = placements.find(q => q.glowSrc), g = l3.placeMeshes.get(p.id); let h = 0; g.traverse(o => { if (o.userData.glowHalo) h++; }); return { h, on: p.glowSrc.glowOn }; });
  if (g0.h !== 0 || g0.on !== false) fail('Glow av på objektet: ' + JSON.stringify(g0));
  await page.evaluate(() => { const p = placements.find(q => q.glowSrc); l3SelectIds([p.id]); }); await page.waitForSelector('[data-gtog]'); await page.click('[data-gtog]'); await page.waitForTimeout(300);
  const g1 = await page.evaluate(() => { const p = placements.find(q => q.glowSrc), g = l3.placeMeshes.get(p.id); let h = 0; g.traverse(o => { if (o.userData.glowHalo) h++; }); return { h, on: p.glowSrc.glowOn }; });
  if (g1.h < 6 || g1.on !== true) fail('Snabbknappen slår på glow igen: ' + JSON.stringify(g1));
  const err = errors.filter(e => !/updateWorldMatrix|reading 'visible'/.test(e)); if (err.length) fail('Fel i sidan: ' + err.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dglow');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
