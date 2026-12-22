// Inbyggda maskiner och etablering med rörliga delar (Victor 2026-12-22: "Bygg alla maskiner du föreslog som också dom är parametriska").
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9934;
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


    // 1) alla maskiner finns i sina mappar och går att räkna i ändlägena, utan trasiga värden
    const A = await page.evaluate(async () => { const fel = [], mappar = {};
      for (const m of PLACE_MASKINER) {
        mappar[l3libFolderOf('model:' + m.id)] = (mappar[l3libFolderOf('model:' + m.id)] || 0) + 1;
        const g = await placeKranMesh(m), leder = g.rig.leder.filter(l => !l.folj && !l.dold);
        for (const v of [{}, ...leder.flatMap(l => [{ [l.id]: l.min ?? 0 }, { [l.id]: l.max ?? 90 }]), Object.fromEntries(leder.map(l => [l.id, l.max ?? 90])), Object.fromEntries(leder.map(l => [l.id, l.min ?? 0]))]) {
          const L = riggBerakna(g.rig, v); let syns = 0;
          g.parts.forEach(q => { if (L.dold(q.d)) return; syns++; if (!L.flytta(L.del(q.d), q.p.slice(0, 3)).every(Number.isFinite)) fel.push([m.id, q.d, JSON.stringify(v)]); }); if (!syns) fel.push([m.id, 'inget syns', JSON.stringify(v)]);
          Object.keys(g.rig.punkter).forEach(n => { if (!L.punkt(n).every(Number.isFinite)) fel.push([m.id, 'punkt ' + n, JSON.stringify(v)]); });
        }
      }
      return { fel: fel.slice(0, 5), mappar, n: PLACE_MASKINER.length }; });
    if (A.fel.length || A.n !== 21 || !(A.mappar['g:Maskiner'] === 10 && A.mappar['g:Etablering'] === 10 && A.mappar['g:Säkerhet'] === 1)) fail('Maskinerna: ' + J(A));
    console.log(`OK: ${A.n} maskiner och etableringsobjekt, alla ändlägen går att räkna`);

    const ny = id => page.evaluate(async id => { await placeMeshEnsure(id); const O = l3.O, p = placeNew('model:' + id, [O[0] + 5, O[1] + 5, O[2]]); placements.push(p); l3AddPlacementMesh(p); l3SelectIds([p.id]); l3RenderSide(); return p.id; }, id);
    const satt = (id, v) => page.evaluate(([id, v]) => { const i = document.querySelector(`[data-rigg="${id}"]`); i.value = v; (i.oninput || i.onchange).call(i); i.onchange && i.onchange(); }, [id, v]);
    const lage = pid => page.evaluate(pid => { const p = placements.find(q => q.id === pid), g = l3.placeMeshes.get(pid), b = new THREE.Box3().setFromObject(g), doc = { s: [], E(x) { this.s.push(x); return '#' + this.s.length; }, style: () => '#1' }; let n = 0; g.traverse(o => { if (o.userData.riggD !== undefined) n++; });
      placeModelMeshes(doc, p, [p.x, p.y, p.z]); const z = doc.s.filter(x => x.startsWith('IFCCARTESIANPOINTLIST3D')).flatMap(x => x.match(/-?\d+\.?\d*(?:E-?\d+)?/g).slice(1).map(Number).filter((_, k) => k % 3 === 2));
      return { led: p.led || null, slew: p.slew || 0, R: p.R, ring: p.reachMode, n, ifc: doc.s.filter(x => x.startsWith('IFCTRIANGULATEDFACESET')).length, topp: Math.round((b.max.z - g.position.z) * 10) / 10, ifcTopp: Math.round(z.reduce((a, v) => Math.max(a, v), -1e9) * 10) / 10, hojd: Math.round(placeRiggHojd(p) * 10) / 10, rader: [...document.querySelectorAll('[data-rigg-rad]')].filter(r => r.style.display !== 'none').map(r => r.dataset.riggRad), info: document.querySelector('[data-rigg-info]').textContent, egen: placeRiggInfo(p) }; }, pid);

    // 2) redskapet på teleskoplastaren: bara det valda ritas och exporteras, och bara dess reglage syns
    const T = await ny('maskin-teleskoplastare'), t0 = await lage(T); await satt('redskap', 1); const t1 = await lage(T); await satt('redskap', 2); const t2 = await lage(T);
    if (t0.rader.includes('krok') || !t2.rader.includes('krok') || !/Krok/.test(t2.info) || !/Korggolv/.test(t1.info) || /Gaffelspets/.test(t1.info) || t0.n !== t0.ifc || t1.n !== t1.ifc || !t1.egen.some(x => x[1] === 'Personkorg' || /korg/i.test(x[1]))) fail('Redskapet: ' + J([t0, t1, t2]));
    console.log('OK: redskapet byter delar, reglage och mått');

    // 3) bygghissen: högre mast ger fler sektioner, både i vyn och i IFC:n, och reglaget lever kvar medan man drar
    const H = await ny('maskin-bygghiss'), h0 = await lage(H); await page.evaluate(() => { window.__r = document.querySelector('[data-rigg="mast"]'); });
    await satt('mast', 45); const h1 = await lage(H), kvar = await page.evaluate(() => window.__r.isConnected);
    if (!(h1.topp > h0.topp + 10) || Math.abs(h1.topp - h1.ifcTopp) > 0.2 || h1.n !== h1.ifc || !kvar || Math.abs(h1.hojd - h1.topp) > 0.5) fail('Hissen: ' + J([h0, h1, kvar]));
    console.log(`OK: hissmasten växer från ${h0.topp} till ${h1.topp} m, likadant i IFC:n`);

    // 4) betongpumpen: färdigt läge med en tryckning, räckvidden som ring, ett ångra-steg, återställ
    await page.evaluate(() => l3SetPref('rkTempo', 0)); const B = await ny('maskin-betongpump'), b0 = await lage(B); await page.evaluate(() => document.querySelector('[data-rigg-lage="1"]').onclick()); const b1 = await lage(B);
    await page.evaluate(() => { const r = document.querySelector('[data-rigg-ring]'); r.checked = true; r.onchange(); }); const b2 = await lage(B);
    if (!b1.led || b1.topp === b0.topp || b2.ring !== 'ring' || Math.abs(b2.R - 37.3) > 0.01) fail('Pumpen: ' + J([b0, b1, b2]));
    await page.evaluate(() => document.querySelector('[data-rigg-0]').onclick()); const b3 = await lage(B); if (b3.led || b3.topp !== b0.topp) fail('Återställ: ' + J(b3));
    console.log('OK: färdiga lägen, räckviddsring och återställ');

    // 5) en modell som kopieras med ställning placeras i den ställningen
    const S = await page.evaluate(async () => { const m = JSON.parse(JSON.stringify(await placeKranMesh(placeMaskinById.get('maskin-bomlift')))); m.rig.start = { slew: 40, bom: 60, tele: m.rig.leder.find(l => l.id === 'tele').v0 }; const k = bib3dKolla({ namn: 'Lift', mesh: m }), p = (() => { placeAssets.push({ id: 'st', ...k }); return placeNew('model:st', [0, 0, 0]); })(); placeAssets.pop(); return { led: p.led, slew: p.slew, topp: k.bbox.max[2] }; });
    if (S.slew !== 40 || S.led.bom !== 60 || !(S.topp > 8)) fail('Startställningen: ' + J(S));
    console.log('OK: ställningen följer med från biblioteket');

    if (process.env.MASK_PNG) {
      await page.evaluate(async () => { placements.slice().forEach(p => { const g = l3.placeMeshes.get(p.id); if (g) g.visible = false; }); const O = l3.O; let i = 0, sist;
        for (const m of PLACE_MASKINER) { await placeKranMesh(m); const p = placeNew('model:' + m.id, [O[0] + (i % 6) * 24, O[1] + 70 - Math.floor(i / 6) * 24, O[2]]); placements.push(p); l3AddPlacementMesh(p); i++; if (/betongpump/.test(m.id)) sist = p; }
        l3SelectIds([sist.id]); l3RenderSide(); l3.camera.position.set(60, -90, 75); const c = l3.orbit || l3.controls || l3.ctrl; c.target.set(60, 35, 5); c.update(); l3Render(); });
      await page.waitForTimeout(1500); await page.screenshot({ path: process.env.MASK_PNG });
    }
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('Alla kontroller OK');
  } catch (e) { console.error('FEL:', e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
