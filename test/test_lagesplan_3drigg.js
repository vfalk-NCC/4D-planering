// Modeller från Mitt 3D-bibliotek rakt in i 3D-editorn, med rörliga delar (Victor 2026-12-21).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9931;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const PP = [
  { id: 'p1', group_id: 'G1', object_id: '1hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K10', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-05', end_date: '2026-10-16', progress: 40, baseline_start_date: '2026-10-08', baseline_end_date: '2026-10-19' },
  { id: 'p2', group_id: 'G1', object_id: '2hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'K11', activity: 'Gjutning pelare', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-06', end_date: '2026-10-18', progress: 20 },
  { id: 'p3', object_id: '3hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Tak', activity: 'Takmontage', area: 'Hus B', contractor: 'Peab', start_date: '2026-11-02', end_date: '2026-11-20', progress: 0 },
  { id: 'p4', object_id: '4hZq3$Bq9Fxu8nZK0bW1aA', object_name: 'Fasad', activity: 'Fasadmontage', area: 'Hus A', contractor: 'NCC', start_date: '2026-10-17', end_date: '2026-10-20', progress: 0, depends_on: ['p1'] },
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await require('./_dialogs').bridge(page);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('lagesplan-3d-prefs', JSON.stringify({ plan: true })); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
    const lager = new Map(), github = r => {   // lager: det som skrivs går att läsa igen, även från ett annat projekt
      const f = decodeURIComponent(new URL(r.request().url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
      if (global.__mockWrite && r.request().method() === 'PUT' && f === 'projects/p1/pp/plan_items.json') { try { const nw = JSON.parse(Buffer.from(JSON.parse(r.request().postData()).content, 'base64').toString()); PP.splice(0, PP.length, ...nw); } catch (e) { /* ignoreras */ } }
      if (r.request().method() === 'PUT') lager.set(f, JSON.parse(r.request().postData()).content);
      if (r.request().method() !== 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 'x' } }) });
      if (lager.has(f) && /raw/.test(r.request().headers().accept || '')) return r.fulfill({ status: 200, body: Buffer.from(lager.get(f), 'base64') });
      if (lager.has(f)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: lager.get(f), sha: 's', size: Buffer.from(lager.get(f), 'base64').length }) });
      const data = { 'projects/p1/pp/plan_items.json': PP, 'projects/p1/plan_items.json': [{ id: 'x1', object_id: 'X1', object_name: 'Bod', activity: 'Etablering bodar', area: 'Etablering', start_date: '2026-10-10', end_date: '2026-10-15' }], 'projects/p1/plan_milestones.json': [{ id: 'm1', name: 'Stomme klar', target_date: '2026-10-14', done: false }] }[f];
      r.fulfill(data ? { status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(JSON.stringify(data)).toString('base64'), sha: 's' }) } : { status: 404, body: '{}' });
    }; await page.route('https://api.github.com/**', github);
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
    await page.evaluate(async () => {
      plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
      pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
      renderPlanSelect(); await openPlan('A');
      $('dateInput').value = '2026-10-12';
      open3d();
    });
    await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer && typeof l3plRenderTab === 'function', null, { timeout: 15000 });
    await page.evaluate(() => { $('dateInput').value = '2026-10-12'; l3SyncDate(); });   // 3D startar på dagens datum – testet vill ha ett fast datum
    const J = v => JSON.stringify(v); await page.evaluate(() => { window.showSaveFilePicker = undefined; });


    // 1) Ctrl+V med en modell från Mitt 3D-bibliotek: sparas i det gemensamma biblioteket och är redo att placeras
    const kub = (x, y, z, s) => { const p = []; for (const c of [0, 1]) for (const b of [0, 1]) for (const a of [0, 1]) p.push(x + a * s, y + b * s, z + c * s); return { p, i: [0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5] }; };
    const modell = s => ({ format: 'nsv3d', v: 1, modeller: [{ namn: 'Testkran', grupp: 'Kranar', mesh: { v: 1, parts: [{ c: '#e0a010', t: 0, ...kub(-500, -500, 0, 1000) }, { c: '#e0a010', t: 0, d: 'bom', s: 1, ...kub(9000, -100, 1000, s) }, { c: '#333333', t: 0, d: 'krok', s: 1, ...kub(9900, -100, 400, 200) }, { c: '#333333', t: 0, d: 'lina', s: 1, ...kub(9950, -50, 600, 400) }],
      rig: { leder: [{ id: 'slew', namn: 'Vrid', typ: 'vrid', p: [0, 0, 0], a: [0, 0, 1], min: -180, max: 180, v0: 0, enhet: '°' }, { id: 'bom', namn: 'Bomvinkel', par: 'slew', typ: 'vrid', p: [0, 0, 1000], a: [0, -1, 0], min: 0, max: 85, v0: 0, enhet: '°' }, { id: 'krok', namn: 'Krokhöjd', typ: 'krok', hang: 'spets', v0: 0.4, min: 0.3, marg: 0.5, enhet: 'm' }],
        punkter: { spets: { led: 'bom', p: [10000, 0, 1000] }, krok: { led: 'krok', p: [10000, 0, 400] }, block: { led: 'krok', p: [10000, 0, 600] } }, delar: { lina: { mellan: ['spets', 'block'], satt: 'toj' } } } } }] });
    const klistra = async d => { const t = 'NSV3D:' + require('zlib').gzipSync(JSON.stringify(d)).toString('base64');
      await page.evaluate(t => { const dt = new DataTransfer(); dt.setData('text/plain', t); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, t);
      await page.waitForFunction(() => bib3d.klistrat && !bib3d.upptagen, null, { timeout: 15000 }); };
    await klistra(modell(1000));
    const A = await page.evaluate(() => { const a = placeAssets.find(x => x.uid === 'bib3d:Testkran'); return a && { id: a.id, add: l3.addType, mapp: l3libFolderOf('model:' + a.id), rig: !!placeMeshCache.get(a.id).rig, tris: a.tris }; });
    if (!A || A.add !== 'model:' + A.id || A.mapp !== 'g:Kranar' || !A.rig || A.tris !== 48) fail('Inklistrad modell: ' + J(A));
    console.log('OK: Ctrl+V lägger modellen i Kranar, redo att placeras');

    // 2) rörliga delar: reglaget lyfter bommen, kroken hänger kvar på sin höjd, svängen tar med allt
    const P = await page.evaluate(id => { l3.addType = null; const O = l3.O, p = placeNew('model:' + id, [O[0] + 5, O[1] + 5, O[2]]); placements.push(p); l3AddPlacementMesh(p); l3SelectIds([p.id]); l3RenderSide(); return { id: p.id, falt: [...document.querySelectorAll('[data-rigg]')].map(i => i.dataset.rigg) }; }, A.id);
    if (J(P.falt) !== J(['slew', 'bom', 'krok'])) fail('Reglagen: ' + J(P));
    const lage = () => page.evaluate(id => { const p = placements.find(q => q.id === id), g = l3.placeMeshes.get(id); g.updateMatrixWorld(true);
      const c = d => { let r; g.traverse(o => { if (o.userData.riggD === d) { const b = new THREE.Box3().setFromObject(o), q = b.getCenter(new THREE.Vector3()).sub(g.position); r = [q.x, q.y, q.z].map(v => Math.round(v * 100) / 100); } }); return r; };
      return { led: p.led, slew: p.slew, krok: c('krok'), bom: c('bom'), lina: c('lina'), spets: placeRiggPunkt(p, 'spets').map(v => Math.round(v * 100) / 100) }; }, P.id);
    const satt = (id, v) => page.evaluate(([id, v]) => { const i = document.querySelector(`[data-rigg="${id}"]`); i.value = v; i.oninput(); i.onchange(); }, [id, v]);
    await satt('bom', 60); let s = await lage();
    if (J(s.led) !== '{"bom":60}' || J(s.spets) !== '[5,0,9.66]' || Math.abs(s.krok[0] - 5) > 0.02 || Math.abs(s.krok[2] - 0.5) > 0.02 || !(s.lina[2] > 4)) fail('Bommen upp: ' + J(s));
    await satt('slew', 90); s = await lage();
    if (s.slew !== 90 || Math.abs(s.krok[1] - 5) > 0.02 || Math.abs(s.krok[0]) > 0.02) fail('Svängen: ' + J(s));
    console.log('OK: bom, krok, lina och sväng följer reglagen');

    // 3) IFC-exporten har samma ställning som vyn, och egenskaperna de ställda värdena
    const I = await page.evaluate(id => { const p = placements.find(q => q.id === id), doc = { s: [], E(x) { this.s.push(x); return '#' + this.s.length; }, style: () => '#1' }; placeModelMeshes(doc, p, [p.x, p.y, p.z]);
      const c = doc.s.filter(x => x.startsWith('IFCCARTESIANPOINTLIST3D')).map(x => { const n = x.match(/-?\d+\.?\d*(?:E-?\d+)?/g).slice(1).map(Number), m = [0, 1, 2].map(j => { const v = n.filter((_, k) => k % 3 === j); return Math.round((Math.min(...v) + Math.max(...v)) * 50) / 100; }); return m; }); return { c, info: placeRiggInfo(p) }; }, P.id);
    if (Math.abs(I.c[2][1] - 5) > 0.02 || Math.abs(I.c[2][2] - 0.5) > 0.02 || !I.info.some(x => x[0] === 'Bomvinkel' && x[1] === '60°')) fail('IFC: ' + J(I));
    console.log('OK: IFC-exporten får samma ställning');

    // 4) samma modell igen: uppdateras på samma id, placeringen behåller ställningen
    await klistra(modell(2000));
    const U = await page.evaluate(id => ({ n: placeAssets.filter(x => x.uid === 'bib3d:Testkran').length, id: placeAssets.find(x => x.uid === 'bib3d:Testkran').id, led: placements.find(q => q.id === id).led, bom: (() => { let r; l3.placeMeshes.get(id).traverse(o => { if (o.userData.riggD === 'bom') { o.geometry.computeBoundingBox(); r = o.geometry.boundingBox.max.x - o.geometry.boundingBox.min.x; } }); return r; })() }), P.id);
    if (U.n !== 1 || U.id !== A.id || J(U.led) !== '{"bom":60}' || Math.abs(U.bom - 2) > 0.01) fail('Uppdateringen: ' + J(U));
    console.log('OK: ny version uppdaterar de placerade');

    // 5) vanlig Ctrl+C / Ctrl+V fungerar som förut
    const n0 = await page.evaluate(() => { l3CopySel(); return placements.length; }); await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
    const n1 = await page.evaluate(() => placements.length); if (n1 !== n0 + 1) fail(`Ctrl+V av ett objekt: ${n0} -> ${n1}`);
    console.log('OK: Ctrl+V klistrar in objekt som förut');

    // 6) kranarna ur biblioteket är inbyggda, och alla riggar går att räkna
    const K = await page.evaluate(async () => { const ut = []; for (const k of PLACE_KRANAR.filter(x => x.rig)) { const m = await placeKranMesh(k), L = riggBerakna(m.rig, {}); let e = 0; m.parts.forEach(q => { const M = L.del(q.d), a = q.p.slice(0, 3), b = L.flytta(M, a); e = Math.max(e, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }); ut.push([k.id, e]); } return { ut, bib: PLACE_KRANAR.filter(k => k.src).map(k => k.family) }; });
    if (K.bib.length !== 4 || K.ut.some(x => !(x[1] < 1))) fail('Kranarna: ' + J(K));
    console.log(`OK: ${K.ut.length} kranar med rörliga delar, varav ur biblioteket ${K.bib.join(', ')}`);

    // 7) gemensamt bibliotek: modellen finns i ett annat projekt, tas den bort där står den kvar här, och en ny inklistring tar tillbaka den
    const lista = f => { if (!lager.has(f)) return []; const b = Buffer.from(lager.get(f), 'base64'); return JSON.parse(b[0] === 0x1f ? require('zlib').gunzipSync(b) : b); };
    if (lista('projects/p1/plan_models.json').length || lista('library/models.json').map(x => x.id).join() !== A.id) fail('Modellen ska ligga i library/models.json');
    const sida2 = async proj => { const q = await page.context().newPage(); await require('./_dialogs').bridge(q); q.on('pageerror', e => errors.push(e.message));
      await q.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); });
      await q.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS })); await q.route('https://api.github.com/**', github);
      await q.goto(`http://localhost:${PORT}/lagesplan.html?project=${proj}`); await q.waitForTimeout(900); return q; };
    lager.set('projects/p2/plan_models.json', Buffer.from(JSON.stringify([{ id: 'egen', name: 'Egen', kind: 'mesh', uid: 'bib3d:Gammal', path: 'projects/p2/models/egen.json', bbox: { min: [0, 0, 0], max: [1, 1, 1] } }])).toString('base64'));
    const p2 = await sida2('p2');
    const B = await p2.evaluate(async id => { await place3dLoad({ editor: true, fresh: true }); const a = placeAssetOf(id), m = a && await placeMeshEnsure(id); return { pid: projectId, alla: placeAssets.map(x => x.id), rig: !!(m && m.rig) }; }, A.id);
    if (B.pid !== 'p2' || J(B.alla) !== J(['egen', A.id]) || !B.rig) fail('Annat projekt: ' + J(B));
    console.log('OK: modellen finns i ett annat projekt, bredvid projektets egna');

    const G = await p2.evaluate(async d => { const r = await bib3dSpara(bib3dKolla(d)); return { id: r.a.id, ny: r.ny }; }, { ...modell(1000).modeller[0], namn: 'Gammal' });
    if (G.id !== 'egen' || G.ny || lista('projects/p2/plan_models.json').length || !lista('library/models.json').some(x => x.id === 'egen' && x.delad)) fail('Flytt till det gemensamma: ' + J(G));
    console.log('OK: en modell som låg i ett projekt flyttas över med samma id');

    await p2.evaluate(async id => { window.l3Status = () => {}; window.l3RenderLib = () => {}; window.uiConfirm = async () => true; l3 = l3 || { sel: new Set() }; await l3libDeleteModel(id); }, A.id);
    const R = await page.evaluate(async ([id, pl]) => { await placeAssetsLoad({ fresh: true }); return { ibib: placeAssets.some(x => x.id === id), kvar: !!placeAssetOf(id), ritad: l3.placeMeshes.has(pl) }; }, [A.id, P.id]);
    if (R.ibib || !R.kvar || !R.ritad) fail('Borttagen i ett annat projekt: ' + J(R));
    await klistra(modell(1000));
    const T = await page.evaluate(() => placeAssets.filter(x => x.uid === 'bib3d:Testkran').map(x => x.id)); if (J(T) !== J([A.id])) fail('Tillbaka: ' + J(T));
    console.log('OK: borttagen ur biblioteket står kvar där den är placerad, och kommer tillbaka på samma id');
    await p2.close();

    if (process.env.RIGG_PNG) {
      await page.evaluate(async () => { placements.slice().forEach(p => { const g = l3.placeMeshes.get(p.id); if (g) g.visible = false; }); const O = l3.O; let i = 0, sist;
        for (const [id, led, slew] of [['bibliotek-bandkran-lr-1300', { bom: 65, jibb: 30, krok: 12 }, 25], ['bibliotek-mobilkran-ltm-1750', { bom: 55, tele: 34, jibb: 40, krok: 15 }, -20], ['bibliotek-tornkran', { vagn: 36, krok: 12 }, 40], ['bibliotek-mobilkran-ltm-1070', { bom: 45, tele: 30, krok: 6 }, 10]]) {
          const k = placeKranById.get('kran-' + id); await placeKranMesh(k); const p = placeNew('model:' + k.id, [O[0] + 10 + (i % 2) * 45, O[1] + 60 - i * 28, O[2]]); p.led = led; p.slew = slew; placements.push(p); l3AddPlacementMesh(p); i++; if (i === 1) sist = p; }
        l3SelectIds([sist.id]); l3RenderSide(); l3.camera.position.set(75, -110, 60); (l3.orbit || l3.controls || l3.ctrl).target.set(40, 20, 22); (l3.orbit || l3.controls || l3.ctrl).update(); l3Render(); });
      await page.waitForTimeout(1500); await page.screenshot({ path: process.env.RIGG_PNG });
    }
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('Alla kontroller OK');
  } catch (e) { console.error('FEL:', e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
