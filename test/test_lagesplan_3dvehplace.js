const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9093;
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
  await page.evaluate(() => { window.l3pcPick = () => null; l3Render(); });
  // Fordonsgrupp (två färger + en hjälpring som inte ska med) -> vanligt objekt med radie och cylinder
  const res = await page.evaluate(() => {
    const g = new THREE.Group(); g.position.set(5, 5, 0);
    const mk = (w, h, d, col, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, 0, 1); return m; };
    g.add(mk(4, 2, 2, 0xf4b400, 0), mk(1, 1, 3, 0x2a2e34, 3));
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 11, 24), new THREE.MeshBasicMaterial({ color: 0x00ff00 })); ring.userData.noIfc = true; g.add(ring);
    l3Prefs; l3SetPref('walkReach', { mode: 'cyl', h: 25, op: 30, col: '#38bdf8', fx: true });
    const n0 = placements.length, p = l3wPlaceFromGroup(g, { kind: 'crane', info: [['Radie', '23,5 m'], ['Lyfthöjd (bomspets)', '40,0 m']], title: 'Mobilkran' });
    return { added: placements.length - n0, k: p.m.k, pal: p.m.pal, faces: p.m.faces.length, fci: atob(p.m.fci).length, R: p.R, mode: p.reachMode, H: p.reachH, op: p.reachOp, col: p.reachCol, name: p.name, inScene: !!l3.placeMeshes.get(p.id), hasCyl: !!(l3.placeMeshes.get(p.id) && (() => { let f = false; l3.placeMeshes.get(p.id).traverse(o => { if (o.userData && o.userData.reach) f = true; }); return f; })()), anchorX: p.x - l3.O[0] };
  });
  console.log('placera', JSON.stringify(res));
  if (res.added !== 1 || res.k !== 'mesh' || res.pal.join() !== '#f4b400,#2a2e34' || res.faces !== 24 || res.fci !== 24 || res.R !== 23.5 || res.mode !== 'cyl' || res.H !== 25 || res.op !== 30 || !res.inScene || !res.hasCyl) fail('Fordonet som objekt (mesh, färg per yta, ring utan, radie + cylinder): ' + JSON.stringify(res));
  // ring-läge: ingen cylinder, radie ändå satt
  const r2 = await page.evaluate(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xff0000 }))); l3SetPref('walkReach', { mode: 'ring' }); const p = l3wPlaceFromGroup(g, { kind: 'excavator', info: [['Räckvidd (skopspets)', '8,2 m']], title: 'Grävmaskin' }); return { R: p.R, mode: p.reachMode }; });
  if (r2.R !== 8.2 || r2.mode !== 'ring') fail('Grävmaskin i ringläge: ' + JSON.stringify(r2));
  // Räckviddspanelen har ett Radie-fält för objekt utan egen räckvidd (nät): ändrar cylinderns radie direkt
  const rf = await page.evaluate(async () => {
    const p = placements.find(x => x.name === 'Mobilkran 1'); l3SelectIds([p.id]); l3RenderSide(); await new Promise(r => setTimeout(r, 300));
    const inp = document.querySelector('[data-reach="R"]'); if (!inp) return { has: false };
    const before = inp.value; inp.value = '31,5'; inp.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 400));
    let rad = 0; l3.placeMeshes.get(p.id).traverse(o => { if (o.userData.reach && o.geometry && o.geometry.boundingSphere !== undefined) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; rad = Math.max(rad, b.max.x); } });
    return { has: true, before, R: p.R, rad: Math.round(rad * 10) / 10 };
  });
  if (!rf.has || rf.before !== '23,5' || rf.R !== 31.5 || Math.abs(rf.rad - 31.5) > 0.2) fail('Radie-fält i räckviddspanelen: ' + JSON.stringify(rf));
  console.log('OK: Radie-fältet i Räckvidd ändrar cylinderns radie', JSON.stringify(rf));
  // Manuell ställning för en placerad animerad maskin: reglage i panelen, radie räknas ut, räckvidden följer
  const mp = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    placements = [{ id: 'mc9', type: 'mach:crane', name: 'Mobilkran A', x: 6512340, y: 150105, z: 0, L: 12, B: 3, H: 3.6, R: 30, rot: 0, dz: 0, color: '#dc2626', reachMode: 'cyl', reachH: 20, reachOp: 35, reachCol: '#22c55e' }]; l3BuildPlacements(); l3Render();
    const p = placements[0]; l3SelectIds([p.id]); l3RenderSide(); await wait(300);
    out.noPose = !!document.querySelector('[data-pose="on"]') && !document.querySelector('[data-pose-c]');
    const sw = document.querySelector('[data-pose="on"]'); sw.checked = true; sw.dispatchEvent(new Event('change')); await wait(500);
    out.panel = [...document.querySelectorAll('[data-pose-c]')].map(i => i.dataset.poseC).join();
    out.solve = !!document.querySelector('[data-pose-s="rad"]');
    // Bomvinkel 60° och utskjut 50 %, sväng 30°
    const set = (k, v) => { const i = document.querySelector('[data-pose-n="' + k + '"]'); i.value = String(v); i.dispatchEvent(new Event('change')); };
    set('ext', 50); await wait(400); set('ang', 60); await wait(400); set('slew', 30); await wait(400);
    out.ctl = { ang: Math.round(p.pose.ctl.ang * 180 / Math.PI), ext: Math.round(p.pose.ctl.ext * 100), slew: Math.round(p.pose.ctl.slew * 180 / Math.PI), out: p.pose.ctl.out };
    const info = l3mpApply(p), R = parseFloat(String(info.find(x => x[0] === 'Radie')[1]).replace(',', '.'));
    out.R = R; out.pR = p.R; out.exp = Math.round(((19.4 + 41.4 * 0.5) * Math.cos(60 * Math.PI / 180) - 0.8) * 10) / 10;
    // skriv in radie 25 m: bomvinkel räknas ut, räckvidden följer
    const ri = document.querySelector('[data-pose-s="rad"]'); ri.value = '25'; ri.dispatchEvent(new Event('change')); await wait(500);
    out.R25 = p.R; out.cylR = (() => { let r = 0; l3.placeMeshes.get(p.id).traverse(o => { if (o.userData.reach && o.geometry) { o.geometry.computeBoundingBox(); r = Math.max(r, o.geometry.boundingBox.max.x); } }); return Math.round(r * 10) / 10; })();
    // tidslinjens anrop ändrar inte den manuella ställningen
    const g = l3.placeMeshes.get(p.id), before = JSON.stringify(p.pose.ctl); l3machApply(p, g, { w: 1 }, [{ date: '2026-01-01', x: 0, y: 0 }, { date: '2026-01-10', x: 10, y: 0 }], Date.now(), false); l3machRest(g);
    out.stable = JSON.stringify(p.pose.ctl) === before && Math.abs(parseFloat(String(l3mpApply(p).find(x => x[0] === 'Radie')[1]).replace(',', '.')) - 25) < 0.3;
    // fast räckvidd (följer inte): eget mått
    const fr = document.querySelector('[data-pose="followR"]'); fr.checked = false; fr.dispatchEvent(new Event('change')); await wait(300);
    p.R = 40; set('ang', 30); await wait(300); out.fixedR = p.R;
    return out;
  });
  console.log('ställning', JSON.stringify(mp));
  if (!mp.noPose || mp.panel !== 'slew,ang,ext,hook' || !mp.solve || mp.ctl.ang !== 60 || mp.ctl.ext !== 50 || mp.ctl.slew !== 30 || mp.ctl.out !== 1 || Math.abs(mp.R - mp.exp) > 0.6 || Math.abs(mp.pR - mp.R) > 0.2 || Math.abs(mp.R25 - 25) > 0.4 || Math.abs(mp.cylR - mp.R25) > 0.3 || !mp.stable || mp.fixedR !== 40) fail('Manuell ställning: ' + JSON.stringify(mp));
  console.log('OK: manuell ställning – reglage, inskriven radie, räckvidden följer (och kan låsas), tidslinjen rör den inte');
  // IFC-exporten av en placerad animerad kran: kranens riktiga delar (färg per yta, i ställningen) och en genomskinlig cylinder
  const mi = await page.evaluate(async () => {
    const p = placements.find(x => x.id === 'mc9'); p.reachMode = 'cyl'; p.reachH = 20; p.reachOp = 22; p.reachCol = '#38bdf8'; p.followDummy = 1; l3RebuildOne(p); await new Promise(r => setTimeout(r, 300));
    const r = buildPlacementsIfc('Test'), t = r ? r.text : '', body = (t.match(/IFCTRIANGULATEDFACESET/g) || []).length;
    const rend = (t.match(/IFCSURFACESTYLERENDERING\(#\d+,([0-9.]+),/g) || []).map(x => parseFloat(x.split(',')[1]));
    const groups = l3machIfcGroups(p), tris = groups.reduce((n, g) => n + g.faces.length, 0), cols = new Set(groups.map(g => g.hex)).size;
    const closedT = (t.match(/IFCTRIANGULATEDFACESET\(#\d+,\$,\.T\./g) || []).length, openF = (t.match(/IFCTRIANGULATEDFACESET\(#\d+,\$,\.F\./g) || []).length;
    const ring = (t.match(/ckviddsring/g) || []).length, cyl = (t.match(/ckviddscylinder/g) || []).length;
    // röret: ytterväggens och innerväggens trianglar (2 × 2 × 128 = 512), inga lock eller botten (då vore det 1024)
    const fsets = [...t.matchAll(/IFCTRIANGULATEDFACESET\(#\d+,\$,\.F\.,\(([^;]*)\),\$\)/g)], last = fsets[fsets.length - 1], tube = last ? (last[1].match(/\(/g) || []).length === 512 : false;
    const names = [...t.matchAll(/IFCSURFACESTYLE\('([^']*)',/g)].map(m => m[1]), uniq = new Set(names.filter(n => /Mobilkran/.test(n))).size, nm = names.filter(n => /Mobilkran/.test(n)).length;
    const ext = groups.map(g => { let x0 = 1e9, x1 = -1e9; g.pts.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); }); return x1 - x0; }), maxExt = Math.max(...ext), hasGrey = groups.some(g => g.hex === '#999999'), sel = l3SelList().some(q => q.id === 'mc9');
    return { uniq, nm, tube, ring, cyl, closedT, maxExt: Math.round(maxExt), hasGrey, sel, openF, sets: body, tris, cols, trans: rend.filter(v => v > 0.7 && v < 0.85).length, hasCylName: /räckviddscylinder/.test(t) };
  });
  console.log('maskinen till IFC', JSON.stringify(mi));
  if (mi.uniq !== mi.nm || mi.uniq < 10 || mi.maxExt > 40 || mi.hasGrey || !mi.sel || mi.tris > 25000 || mi.openF < 10 || mi.sets < 4 || mi.tris < 2000 || mi.cols < 4 || mi.trans < 1 || mi.cyl !== 2 || mi.ring !== 0 || !mi.tube) fail('Animerad kran till IFC: riktiga delar med färg och genomskinlig cylinder: ' + JSON.stringify(mi));
  console.log('OK: IFC av den animerade kranen = kranens riktiga delar i sin ställning (inte en låda), cylindern genomskinlig');
  // Importen i 3D-editorn: den exporterade kranen (ett IFC-objekt, många färger) behåller sina färger efter färgningen (förut blev hela objektet första delens färg = svart)
  const imp = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const t = buildPlacementsIfc('Test').text, m = await l3bParse(new TextEncoder().encode(t), null, 1e7);
    m.name = 'Kran-test'; m.id = 'kt1'; m.visible = true; l3b.models.push(m); m.meshes.forEach(x => l3.groups.bldg.add(x));
    l3bRecolor(); await wait(200); l3bRecolor();
    const distinct = ri => { const mesh = m.meshes.find(x => x.userData.l3b.ranges.some(r => r === m.ranges[ri])), r = m.ranges[ri], c = mesh.geometry.getAttribute('color'), set = new Set(); for (let i = r.start; i < r.start + r.count; i++) set.add([c.getX(i), c.getY(i), c.getZ(i)].map(v => Math.round(v * 255)).join(',')); return set.size; };
    const out = { ranges: m.ranges.length, crane: distinct(0), cyl: distinct(1), mc: m.ranges.map(r => !!r.mc) };
    l3b.models.pop(); m.meshes.forEach(x => l3.groups.bldg.remove(x)); return out;
  });
  console.log('import', JSON.stringify(imp));
  if (imp.crane < 10 || imp.cyl !== 1 || imp.mc[0] !== true) fail('Flerfärgat objekt behåller sina färger vid färgning: ' + JSON.stringify(imp));
  console.log('OK: den exporterade kranen behåller alla sina färger när den läses in i 3D-editorn', JSON.stringify(imp));
  // Spara som IFC utan Trimble Connect: laddas ner till datorn i stället (både när 4D-planering inte är öppen på förhand och när uppladdningen avvisas)
  const ifc = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), out = {}, dl = [];
    const dbo = window.downloadBlob; window.downloadBlob = (b, n) => { dl.push(n); }; const bw0 = window.bridgeWin, ao0 = window.askOpener, up0 = window.uiPrompt;
    placements = [{ id: 'ifc1', type: 'tornkran', name: 'Kran 1', x: 6512320, y: 150110, z: 0, L: 1.6, B: 1.6, H: 40, R: 50, rot: 0, dz: 0, color: '#facc15' }]; l3BuildPlacements();
    uiPrompt = async () => 'Utan TC'; bridgeWin = () => null; await l3SaveIfc(); out.noOpener = dl.slice(); dl.length = 0;
    bridgeWin = () => ({}); askOpener = async () => { throw new Error('4D-planering är inte öppen. Öppna lägesplanen via 🗺️-knappen'); }; uiPrompt = async () => 'Min kran';
    await l3SaveIfc(); out.rejected = dl.slice();
    window.downloadBlob = dbo; bridgeWin = bw0; askOpener = ao0; uiPrompt = up0; return out;
  });
  if (ifc.noOpener.length !== 1 || !/^Utan TC .*\.ifc$/.test(ifc.noOpener[0]) || ifc.rejected.length !== 1 || !/^Min kran .*\.ifc$/.test(ifc.rejected[0])) fail('IFC till hårddisken när Trimble Connect saknas: ' + JSON.stringify(ifc));
  console.log('OK: Spara som IFC utan 4D-planering/Trimble Connect laddar ner filen till datorn', JSON.stringify(ifc));
  // Skylten: välj vilka rader som visas
  const sg = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), O = l3.O, p = placeNew('sm:grav', [O[0] + 30, O[1] + 30, 0]); l3BuildPlacements(); placeParts(p); l3SelectIds([p.id]); document.getElementById('v3Side').dataset.id = ''; l3RenderSide(); await wait(400);
    const F = SM_SIGN_FIELDS.get(p.id), host = document.createElement('div'); host.innerHTML = smSignHtml(p); smSignBind(host, p, () => {});
    const boxes = [...host.querySelectorAll('[data-sgf]')].map(i => i.dataset.sgf), first = F && F.rows[0], i0 = first ? host.querySelector('[data-sgf="' + first + '"]') : null;
    if (i0) { i0.checked = false; i0.dispatchEvent(new Event('change')); }
    await wait(300);
    const spec = smSignSpec(p, { title: 'T', rows: [['A', '1'], ['B', '2'], ['C', '3']], left: ['x', '9'], bar: 0.5 }), hidden = p.signHide ? p.signHide.slice() : [];
    p.signHide = ['B', '§left', '§bar']; const s2 = smSignSpec(p, { title: 'T', rows: [['A', '1'], ['B', '2'], ['C', '3']], left: ['x', '9'], bar: 0.5 });
    return { rows: F && F.rows, boxes, first, hidden, specRows: spec.rows.length, s2rows: s2.rows.map(r => r[0]).join(), s2left: !!s2.left, s2bar: !!s2.bar };
  });
  if (!sg.rows || !sg.rows.length || sg.boxes.length < sg.rows.length || sg.hidden.join() !== sg.first || sg.s2rows !== 'A,C' || sg.s2left || sg.s2bar) fail('Välj vad som visas på skylten: ' + JSON.stringify(sg));
  console.log('OK: skylten – raderna går att välja (ikryssning i panelen, bortvalda rader/stor siffra/stapel ritas inte)', JSON.stringify(sg));
  console.log('OK: fordonet placeras som vanligt objekt (nät med färg per yta, radie och cylinder/ring följer med, hjälpringen utan)');
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3dvehplace');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
