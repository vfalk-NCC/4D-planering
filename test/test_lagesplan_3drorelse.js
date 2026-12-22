// Spara ett läge för de rörliga delarna och kör dit (Victor 2026-12-22).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9947;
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


    // Fast klocka: testet flyttar tiden själv
    await page.evaluate(() => { window.__t = 1000; performance.now = () => window.__t; window.__fram = ms => { window.__t += ms; l3rkTick(); }; });
    const ny = (id, dx = 0) => page.evaluate(async ([id, dx]) => { await placeMeshEnsure(id); const O = l3.O, p = placeNew('model:' + id, [O[0] + 5 + dx, O[1] + 5, O[2]]); placements.push(p); l3AddPlacementMesh(p); l3SelectIds([p.id]); l3RenderSide(); return p.id; }, [id, dx]);
    const fram = ms => page.evaluate(ms => __fram(ms), ms);
    const klick = q => page.evaluate(q => { const b = document.querySelector('#v3Side ' + q); if (!b) throw new Error('Saknas: ' + q); b.click(); }, q);
    const kor = namn => page.evaluate(n => { const b = [...document.querySelectorAll('#v3Side [data-rk-kor]')].find(x => x.textContent.startsWith(n)); if (!b) throw new Error('Saknar läget ' + n); b.click(); }, namn);
    const spara = namn => page.evaluate(n => { document.querySelector('[data-rk-namn]').value = n; document.querySelector('[data-rk-spara]').click(); }, namn);
    const tempo = v => page.evaluate(v => { const s = document.querySelector('[data-rk-tempo]'); s.value = v; s.onchange({ target: s }); }, String(v));
    const satt = (id, v) => page.evaluate(([id, v]) => { const i = document.querySelector(`[data-rigg="${id}"]`); i.focus(); i.value = v; i.oninput(); i.onchange(); return Number(i.value); }, [id, v]);
    // ritad = värdena som bilden visar (mastdel 1:s matris jämförs med riggen), sparad = det som ligger på placeringen
    const S = id => page.evaluate(id => { const p = placements.find(q => q.id === id), j = [...l3rk.jobb].flatMap(x => x.delar).find(d => d.id === id && !d.klar), L = placeRiggLos(p);
      const g = l3.placeMeshes.get(id), rig = placeRiggOf(p), v = j ? j.varden : L.varden, R = riggBerakna(rig, { ...v, slew: 0 }); let fel = 0, sl = null;
      g.traverse(o => { if (o.userData.kranSlew) sl = o.rotation.z * 180 / Math.PI; if (o.userData.riggD) { const m = R.matris(R.del(o.userData.riggD), placeScale(p) / 1000); m.forEach((x, i) => { fel = Math.max(fel, Math.abs(x - o.matrix.elements[i])); }); } });
      return { kor: !!j, m1: v.m1, slew: v.slew, sl, fel, led: p.led || null, pslew: p.slew || 0, lagen: (p.rlagen || []).map(x => x.namn), n: placeUndoStack.length, falt: (document.querySelector('[data-rigg="m1"]') || {}).value, stopp: (document.querySelector('[data-rk-stopp]') || { style: {} }).style.display !== 'none' }; }, id);
    const nara = (a, b, e = 0.02) => Math.abs(a - b) <= e;

    // 1) spara läget: alla leder utom de som följer, samma namn skriver över, och det hamnar i projektets fil
    const B = await ny('maskin-betongpump'); await satt('m1', 80); await satt('slew', 40); await spara('Dockad');
    const A = await page.evaluate(id => { const p = placements.find(q => q.id === id); return { x: p.rlagen, leder: placeRiggOf(p).leder.filter(l => !l.folj).map(l => l.id) }; }, B);
    if (A.x.length !== 1 || J(Object.keys(A.x[0].varden)) !== J(A.leder) || A.x[0].varden.m1 !== 80 || A.x[0].varden.slew !== 40) fail('Sparat läge: ' + J(A));
    await satt('m1', 70); await spara('dockad'); let s = await S(B);
    if (J(s.lagen) !== '["dockad"]') fail('Samma namn: ' + J(s));
    await page.evaluate(() => placeSaveNow()); const fil = JSON.parse(Buffer.from(lager.get('projects/p1/plan_placements.json'), 'base64'));
    if (fil.find(p => p.id === B).rlagen[0].varden.m1 !== 70) fail('Filen: ' + J(fil));
    console.log('OK: läget sparas i projektet, samma namn skriver över');

    // 2) kör till Transport: rätt tid, mjuk start, placeringen orörd under tiden, ett steg i ångra
    const T = await page.evaluate(id => { const p = placements.find(q => q.id === id), rig = placeRiggOf(p), f = placeRiggLos(p).varden, t = rig.lagen.find(x => x.namn === 'Transport').varden;
      return { t, s: Math.max(1, Math.min(12, Math.max(...rig.leder.filter(l => !l.folj).map(l => Math.abs((t[l.id] ?? l.v0) - f[l.id]) / (l.typ === 'vrid' ? 9 : 0.8))))) }; }, B);
    const s0 = await S(B); await kor('Transport'); await fram(T.s * 250); s = await S(B); const k = 0.25 * 0.25 * 2.5;
    if (!s.kor || !s.stopp || !nara(s.m1, 70 + (T.t.m1 - 70) * k) || !nara(s.sl, 40 + (T.t.slew - 40) * k) || s.fel > 1e-4 || J(s.led) !== J(s0.led) || s.n !== s0.n) fail('En fjärdedel in: ' + J([T, s]));
    await page.waitForFunction(() => document.querySelector('.v3-hds').classList.contains('hidden'));
    await fram(T.s * 740); if (!(await S(B)).kor) fail('Klar för tidigt'); await fram(T.s * 20); s = await S(B);
    if (s.kor || s.stopp || !nara(s.m1, T.t.m1) || !nara(Math.abs(s.pslew), Math.abs(T.t.slew), 0.06) || s.n !== s0.n + 1 || !nara(Number(s.falt), T.t.m1, 0.5) || s.fel > 1e-4) fail('Framme: ' + J(s));
    await page.evaluate(() => l3Undo()); s = await S(B); if (J(s.led) !== J(s0.led) || s.pslew !== 40) fail('Ångra: ' + J(s));
    console.log(`OK: kör till Transport på ${T.s.toFixed(1)} s med ett steg i ångra`);

    // 3) stoppa, dra i ett reglage och Ctrl+Z medan den kör
    let n = (await S(B)).n; await kor('Transport'); await fram(3000); const m = (await S(B)).m1; await klick('[data-rk-stopp]'); s = await S(B);
    if (s.kor || !nara(s.led.m1, m) || s.n !== n + 1) fail('Stoppa: ' + J([m, s]));
    await kor('dockad'); await fram(500); const v = await satt('m1', 33); s = await S(B); await fram(5000);
    if (s.kor || v !== 33 || (await S(B)).led.m1 !== 33 || s.fel > 1e-4) fail('Reglaget avbryter: ' + J([v, s]));
    await kor('dockad'); await fram(500); await page.evaluate(() => l3Undo()); s = await S(B); if (s.kor || s.led.m1 !== 33) fail('Ctrl+Z under körning: ' + J(s));
    console.log('OK: Stoppa, reglagen och ångra avbryter körningen');

    // 4) tempot: snabbt är 2,5 gånger fortare, direkt hoppar
    await tempo(2.5); await kor('dockad'); const ms = await page.evaluate(() => [...l3rk.jobb][0].delar[0].ms), vantat = Math.max(1, Math.min(12, await page.evaluate(() => { const d = [...l3rk.jobb][0].delar[0]; return Math.max(...Object.keys(d.till).map(i => Math.abs(d.till[i] - d.fran[i]) / (i === 'fot' || i.startsWith('stod') ? 0.8 : 9))); }))) * 400;
    if (!nara(ms, vantat, 0.5)) fail('Snabbt: ' + J([ms, vantat]));
    await fram(ms + 1); await tempo(0); await kor('Transport'); s = await S(B); if (s.kor || !nara(s.m1, T.t.m1)) fail('Direkt: ' + J(s));
    console.log('OK: tempot');

    // 5) spela upp alla: börjar i det första, 0,5 s paus, kör till nästa, ett steg i ångra
    await tempo(1); await satt('m1', 85); await spara('Lyft'); await satt('slew', 90); await spara('Utsvängd'); await kor('Transport'); await fram(13000);
    await kor('Utsvängd'); await fram(100); s = await S(B); if (!(s.slew > 170)) fail('Från 180° åt fel håll: ' + J(s)); await kor('Transport'); await fram(13000);
    n = (await S(B)).n; await klick('[data-rk-spela]'); s = await S(B); if (!s.kor || !nara(s.m1, 70)) fail('Första läget: ' + J(s));
    await fram(490); s = await S(B); if (!nara(s.m1, 70)) fail('Pausen: ' + J(s));
    await fram(20); await fram(12001); s = await S(B); if (!s.kor || !nara(s.m1, 85)) fail('Andra läget: ' + J(s));
    await fram(501); await fram(12001); s = await S(B); if (s.kor || !nara(s.slew, 90, 0.06) || s.n !== n + 1) fail('Sista läget: ' + J(s));
    console.log('OK: spelar upp alla i ordning');

    // 6) två markerade kör samtidigt, som ett steg i ångra; kameran följer slangen
    const C = await page.evaluate(id => { const p = placeCopies(placements.find(q => q.id === id), 1, 30)[0]; placements.push(p); l3AddPlacementMesh(p); l3SelectIds([id, p.id]); l3RenderSide(); return p.id; }, B);
    n = (await S(B)).n; await kor('Transport'); await fram(2000); const [x1, x2] = [await S(B), await S(C)];
    if (!x1.kor || !x2.kor || !nara(x1.m1, x2.m1) || !x1.stopp) fail('Två samtidigt: ' + J([x1, x2]));
    await fram(12000); if ((await S(C)).kor || (await S(C)).n !== n + 1) fail('Två klara: ' + J(await S(C)));
    await page.evaluate(id => { l3SelectIds([id]); l3RenderSide(); const f = document.querySelector('[data-rk-folj]'); f.checked = true; f.onchange(); }, B);
    await kor('Utsvängd'); await fram(1000); await fram(3000);
    const K = await page.evaluate(id => { const p = placements.find(q => q.id === id), d = [...l3rk.jobb][0].delar[0], q = l3rkKopia(d, p), g = l3.placeMeshes.get(id); return g.localToWorld(new THREE.Vector3(...placeRiggPunkt(q, 'slang'))).distanceTo(l3.orbit.target); }, B);
    if (K > 0.05) fail('Kameran är ' + K + ' m från slangen');
    await fram(12000); console.log('OK: flera samtidigt, och kameran följer slangens ände');

    // 7) kranens ring följer med, och krysset tar bort läget
    await page.evaluate(() => l3SetPref('rkFolj', false)); const D = await ny('kran-bibliotek-mobilkran-ltm-1070', 60);
    await page.evaluate(() => { const r = document.querySelector('[data-kran="ring"]'); r.checked = true; r.onchange(); }); await spara('Start'); await satt('bom', 30); const R1 = await page.evaluate(id => placements.find(q => q.id === id).R, D);
    await kor('Start'); await fram(1500); const mitt = await page.evaluate(id => ({ R: [...l3rk.jobb][0].delar[0].R, p: placements.find(q => q.id === id).R }), D); await fram(12000);
    const slut = await page.evaluate(id => { const p = placements.find(q => q.id === id); return { R: p.R, spets: placeKranSpets(p).R }; }, D);
    if (mitt.p !== R1 || mitt.R === R1 || !nara(slut.R, slut.spets, 0.006)) fail('Ringen: ' + J([R1, mitt, slut]));
    await klick('[data-rk-bort="0"]'); if ((await S(D)).lagen.length) fail('Krysset'); await page.evaluate(() => l3Undo()); if ((await S(D)).lagen.length !== 1) fail('Ångra krysset');
    console.log('OK: kranens ring följer, lägen går att ta bort och ångra');

    if (process.env.RORELSE_PNG) {
      await page.evaluate(async id => { placements.forEach(p => { const g = l3.placeMeshes.get(p.id); if (g) g.visible = p.id === id; }); l3SelectIds([id]); l3RenderSide(); l3.camera.position.set(20, -48, 26); l3.orbit.target.set(14, 6, 9); l3.orbit.update(); }, B);
      await kor('Transport'); await fram(13000); await page.setViewportSize({ width: 1400, height: 1100 }); await klick('[data-rk-spela]'); await fram(501); await fram(12001); await fram(501); await fram(1500);
      await page.waitForTimeout(1500); await page.screenshot({ path: process.env.RORELSE_PNG });
    }
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('Alla kontroller OK');
  } catch (e) { console.error('FEL:', e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
