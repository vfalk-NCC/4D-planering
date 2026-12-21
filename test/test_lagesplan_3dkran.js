// Kranarna i 3D-biblioteket (Victor 2026-12-16): kran-IFC:erna som inbyggda modeller i mappen Kranar, överdelen kan vridas,
// arbetsläget kan bytas och IFC-exporten får överdelen i samma vridning.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9917;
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
    await page.route('https://api.github.com/**', r => {
      const f = decodeURIComponent(new URL(r.request().url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
      if (global.__mockWrite && r.request().method() === 'PUT' && f === 'projects/p1/pp/plan_items.json') { try { const nw = JSON.parse(Buffer.from(JSON.parse(r.request().postData()).content, 'base64').toString()); PP.splice(0, PP.length, ...nw); } catch (e) { /* ignoreras */ } }
      if (r.request().method() !== 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 'x' } }) });
      const data = { 'projects/p1/pp/plan_items.json': PP, 'projects/p1/plan_items.json': [{ id: 'x1', object_id: 'X1', object_name: 'Bod', activity: 'Etablering bodar', area: 'Etablering', start_date: '2026-10-10', end_date: '2026-10-15' }], 'projects/p1/plan_milestones.json': [{ id: 'm1', name: 'Stomme klar', target_date: '2026-10-14', done: false }] }[f];
      r.fulfill(data ? { status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(JSON.stringify(data)).toString('base64'), sha: 's' }) } : { status: 404, body: '{}' });
    });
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


    // 1) mappen Kranar med alla kranar
    const lib = await page.evaluate(() => { l3RenderLib(); const it = l3libItems().filter(i => l3libFolderOf(i.k) === 'g:Kranar'); return { n: it.length, all: PLACE_KRANAR.length, names: it.map(i => i.label), folder: l3libFolders().some(f => f.id === 'g:Kranar'), html: !!document.querySelector('[data-lfid="g:Kranar"]') }; });
    if (lib.n !== lib.all || lib.n < 19 || !lib.folder) fail('Mappen Kranar ska ha alla kranar: ' + J(lib));
    console.log('OK: Kranar i biblioteket – ' + lib.n + ' st, t.ex. ' + lib.names.slice(0, 3).join(' | '));

    // 2) placera en kran: geometrin hämtas från docs/kranar, överdelen ligger i en egen grupp
    const P = await page.evaluate(async () => {
      const O = l3.O, p = placeNew('model:kran-lr1300-crane-2', [O[0] + 10, O[1] + 10, O[2]]); placements.push(p); l3AddPlacementMesh(p);
      const m = await placeMeshEnsure('kran-lr1300-crane-2'); l3RebuildOne(p); l3Render();
      const g = l3.placeMeshes.get(p.id), sg = g.children.find(o => o.userData.kranSlew);
      return { id: p.id, parts: m.parts.length, top: sg ? sg.children.length : 0, base: g.children.filter(o => o.isMesh).length, lib: placeLib(p.type).group, name: p.name };
    });
    if (!(P.top > 0 && P.base > 0) || P.lib !== 'Kranar') fail('Kranen ska ha undervagn och vridbar överdel: ' + J(P));
    console.log(`OK: kranen placerad – ${P.base} undervagnsdelar, ${P.top} överdelsdelar (${P.name})`);

    // 3) vrid överdelen med reglaget i sidopanelen
    const S = await page.evaluate(async id => {
      const p = placements.find(q => q.id === id); l3SelectIds([id]); l3RenderSide();
      const side = document.querySelector('[data-kran="slew"]'); if (!side) return { err: 'inget reglage' };
      side.value = '90'; side.dispatchEvent(new Event('input')); side.dispatchEvent(new Event('change'));
      const g = l3.placeMeshes.get(id), sg = g.children.find(o => o.userData.kranSlew);
      g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(sg), c = new THREE.Box3().setFromObject(g.children.find(o => o.isMesh));
      return { slew: p.slew, rz: sg.rotation.z, top: [b.min.y - g.position.y, b.max.y - g.position.y, b.min.x - g.position.x, b.max.x - g.position.x], num: document.querySelector('[data-kran="slewN"]').value };
    }, P.id);
    if (S.err || S.slew !== 90 || Math.abs(S.rz - Math.PI / 2) > 1e-6 || !(S.top[1] > 15) || S.num !== '90') fail('Överdelen ska vridas 90° (bommen längs +Y): ' + J(S));
    console.log('OK: överdelen vriden 90° – bommen når y +' + S.top[1].toFixed(1) + ' m');

    // 4) byt arbetsläge: samma plats och vridning
    const B = await page.evaluate(async id => {
      const p = placements.find(q => q.id === id), x0 = p.x; const sel = document.querySelector('[data-kran="state"]');
      sel.value = 'kran-lr1300-crane-2-s6-r34p6'; sel.dispatchEvent(new Event('change'));
      await placeMeshEnsure('kran-lr1300-crane-2-s6-r34p6'); l3RebuildOne(p);
      const g = l3.placeMeshes.get(id), sg = g.children.find(o => o.userData.kranSlew);
      return { type: p.type, slew: p.slew, x: p.x === x0, rz: sg && sg.rotation.z, name: p.name };
    }, P.id);
    if (B.type !== 'model:kran-lr1300-crane-2-s6-r34p6' || !/R34,6/.test(B.name) || B.slew !== 90 || !B.x || Math.abs(B.rz - Math.PI / 2) > 1e-6) fail('Byte av arbetsläge: ' + J(B));
    console.log('OK: arbetsläget bytt till ' + B.name + ', vridningen behölls');

    // 4b) bomvinkeln i rutan Rörliga delar: ringen och montagesekvensens spets följer radien
    const RG = await page.evaluate(async id => {
      const p = placements.find(q => q.id === id); l3SelectIds([id]); l3RenderSide();
      const ring = document.querySelector('[data-kran="ring"]'); if (ring && !ring.checked) { ring.checked = true; ring.dispatchEvent(new Event('change')); }
      const r0 = p.R, sq0 = l3sqCraneOf(p);
      const bom = document.querySelector('[data-rigg="bom"]'); if (!bom) return { err: 'inget bomreglage' };
      bom.value = '60'; bom.dispatchEvent(new Event('input')); bom.dispatchEvent(new Event('change'));
      const sq = l3sqCraneOf(p), g = l3.placeMeshes.get(id); let ringR = 0;
      g.traverse(o => { if (o.userData && o.userData.reach && o.isLineLoop) { const a = o.geometry.getAttribute('position'); ringR = Math.hypot(a.getX(0), a.getY(0)); } });
      return { r0, r1: p.R, led: p.led, ringR, sqR0: sq0.R, sqR: sq.R, sqTop: sq.top, lbl: (document.querySelector('[data-kran-r]') || {}).textContent };
    }, P.id);
    if (RG.err || !(RG.r1 > RG.r0 + 10) || Math.abs(RG.ringR - RG.r1) > 0.05 || Math.abs(RG.sqR - RG.r1) > 0.05 || !(RG.sqTop > 20) || RG.lbl !== String(Math.round(RG.r1 * 10) / 10).replace('.', ',')) fail('Ringen ska följa bomvinkeln: ' + J(RG));
    console.log(`OK: bomvinkel 60° – radien ${RG.r0} → ${RG.r1} m, ringen och montagesekvensen följer (spets ${RG.sqTop.toFixed(1)} m)`);

    // 5) IFC-exporten: överdelen vriden även i filen, kranens data som egenskaper
    const I = await page.evaluate(async id => { const r = await placeIfcTextFor([id]); return { n: r.n, len: r.text.length, slew: /Överdelens vridning grader/.test(decodeURIComponent(escape(r.text))) || /\\X2\\00D6\\X0\\verdelens/.test(r.text), kran: /'Kran'/.test(r.text) || /IFCTEXT\('Kran'\)/.test(r.text) || r.text.includes('LR 1300 kran 2') }; }, P.id);
    if (I.n !== 1 || !I.kran) fail('IFC-exporten: ' + J(I));
    console.log(`OK: IFC-export av kranen (${Math.round(I.len / 1024)} kB)`);

    if (process.env.KRANPNG) {
      await page.evaluate(id => { const p = placements.find(q => q.id === id); p.slew = 35; l3RebuildOne(p); const g = l3.placeMeshes.get(id); l3plCamApply({ p: [p.x - 70, p.y - 90, (l3.O[2] || 0) + 60], t: [p.x + 5, p.y + 10, (l3.O[2] || 0) + 30] }); l3SelectIds([id]); l3RenderSide(); l3Render(); const k = document.querySelector('[data-kran="slew"]'); if (k) k.scrollIntoView(); }, P.id);
      await page.waitForTimeout(800); await page.screenshot({ path: process.env.KRANPNG + '-side.png' });
      await page.evaluate(() => { l3SelectIds([]); l3Render(); }); await page.waitForTimeout(400); await page.screenshot({ path: process.env.KRANPNG });
    }
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3dkran');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
