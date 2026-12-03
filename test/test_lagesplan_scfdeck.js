// Ställning: ta bort plattformar manuellt för DXF-linjerna i utskriftslayoutens ritning (Victor 2026-12-01).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9096;
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await require('./_dialogs').bridge(page); // appens egna dialogrutor
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.reject(new Error("x")) }) };' }));
    await page.route('https://api.github.com/**', r => r.fulfill({ status: 404, body: '{}' }));
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(800);
    const R = await page.evaluate(() => {
      const cnt = (build, p) => { let deck = 0, rails = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box' && a[0] === '#b4bcc6') deck++; if (k === 'rod') rails++; return null; } }); build(p, c); return { deck, rails }; };
      const N = (txt) => ({ L: 10, B: 0.75, H: 10, f: txt ? { utan: txt } : {} });
      const base = cnt(stallningBuild, N('')), v3 = cnt(stallningBuild, N('3')), f = cnt(stallningBuild, N('2:1')), col = cnt(stallningBuild, N(':2')), rng = cnt(stallningBuild, N('2-3'));
      const F = t => ({ pts: [[0, 0, 0, 0], [8, 0, 0, 0], [16, 0, 0, 0]], x: 0, y: 0, dz: 0, H: 6, B: 0.75, f: t ? { utan: t } : {} });
      const fb = cnt(stallningFriBuild, F('')), fv = cnt(stallningFriBuild, F('2')), ff = cnt(stallningFriBuild, F('1:1'));
      const off = smDeckOff({ f: { utan: '3, 2:4, :1' } });
      return { base, v3, f, col, rng, fb, fv, ff, parse: [off(3, 9), off(2, 4), off(2, 3), off(5, 1), off(5, 2)] };
    });
    const T = await page.evaluate(() => { const cnt = (build, p) => { let rods = 0, boxes = 0, far = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'rod') { rods++; if (Math.abs(a[2][1] - a[1][1]) > 0.9) far++; } if (k === 'box') boxes++; return null; } }); build(p, c); return { rods, boxes, far }; };
      const S = v => ({ L: 10, B: 0.75, H: 10, f: { avst: v } }), TT = v => ({ H: 8, L: 3.07, B: 1.5, f: { avst: v } });
      return { s05: cnt(stallningBuild, S('0.5')), s15: cnt(stallningBuild, S('1.5')), t05: cnt(trapptornBuild, TT('0.5')), t2: cnt(trapptornBuild, TT('2')) }; });
    const W = await page.evaluate(() => { const g = trapptornGeo({ H: 8, L: 20, B: 12, f: {} }), n = { H: 8, L: 20, B: 12, f: {} }; let rods = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'rod') rods++; return null; } }); trapptornBuild(n, c); return { L: g.L, B: g.B, sw: g.sw, rods, min: SM.trapptorn.fields.find(f => f[0] === 'L')[4].max, bmax: SM.trapptorn.fields.find(f => f[0] === 'B')[4].max, bmin: trapptornGeo({ B: 1, f: {} }).B }; });
    if (W.L !== 20 || W.B !== 12 || W.min !== 20 || W.bmax !== 12 || W.bmin !== 1 || W.rods < 500) fail('Större spann: ' + JSON.stringify(W));
    console.log('OK: trapptorn upp till 20 × 12 m', JSON.stringify(W));
    const V = await page.evaluate(() => { const cnt = f => { let deck = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box' && a[0] === '#b4bcc6' && a[4] === 0.6 && a[5] > 1.3) deck++; return null; } }); trapptornBuild({ H: 8, L: 3.07, B: 1.5, f }, c); return deck; };
      return { none: cnt({ anslut: 'Höger', brygga: '0.6' }), sel: cnt({ anslut: 'Höger', brygga: '0.6', anvan: '2' }), sel2: cnt({ anslut: 'Höger', brygga: '0.6', anvan: '1, 3-4' }), no: cnt({ brygga: '0.6', anvan: '2' }) }; });
    if (!(V.sel === 1 && V.sel2 === 3 && V.none === 4 && V.no === 0)) fail('Brygga på valda våningar: ' + JSON.stringify(V));
    console.log('OK: brygga på valda våningar', JSON.stringify(V));
    const Q = await page.evaluate(() => { const r = (k, n) => SM[k].fields.find(f => f[0] === n);
      const cnt = (b, p) => { let rods = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'rod') rods++; return null; } }); b(p, c); return rods; };
      const w = (b, B) => cnt(b, { L: 10, B, H: 8, f: {}, pts: [[0, 0, 0, 0], [8, 0, 0, 0], [16, 0, 0, 0]], x: 0, y: 0, dz: 0 });
      return { t: r('trapptorn', 'vh')[2], s: r('stallning', 'vh')[2], f: r('stallningfri', 'vh')[2], smax: r('stallningfri', 'B')[4].max, nmax: r('stallning', 'B')[4].max,
        g: [trapptornGeo({ H: 8, f: { vh: '2.37' } }).vh, trapptornGeo({ H: 8, f: { vh: '1.13' } }).vh], wide: w(stallningFriBuild, 8) > w(stallningFriBuild, 0.75) * 1.15 }; });
    if (Q.t !== 'range' || Q.s !== 'range' || Q.f !== 'range' || Q.smax !== 12 || Q.nmax !== 12 || Q.g[0] !== 2.37 || Q.g[1] !== 1.13 || !Q.wide) fail('Steglös våningshöjd och bredare ställning: ' + JSON.stringify(Q));
    console.log('OK: våningshöjd steglös (1–4 m) och ställning upp till 12 m bred', JSON.stringify(Q));
    const E = await page.evaluate(() => { const bridgeX = f => { const xs = []; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box' && a[0] === '#b4bcc6' && a[4] === 0.6 && a[5] > 1.3) xs.push(a[1] > 0 ? 'H' : 'V'); return null; } }); trapptornBuild({ H: 8, L: 3.07, B: 1.5, f: Object.assign({ brygga: '0.6' }, f) }, c); return xs.join(''); };
      const land = f => { let n = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box' && a[0] === '#b4bcc6') n++; return null; } }); trapptornBuild({ H: 8, L: 3.07, B: 1.5, f }, c); return n; };
      return { side5: bridgeX({ anvan: '1V, 2H' }), none: bridgeX({ anvan: '3' }), flipBridge: bridgeX({ anvan: '1H', entre: 'Höger' }), extra: land({ anvan: '1V' }) > land({}), calc: trapptornCalc({ H: 8, L: 3.07, B: 1.5, f: { entre: 'Höger' } }).find(r => r[0] === 'Vilplanets sida')[1], calc0: trapptornCalc({ H: 8, L: 3.07, B: 1.5, f: {} }).find(r => r[0] === 'Vilplanets sida')[1] }; });
    if (E.side5 !== 'HV' || E.none !== '' || E.flipBridge !== 'H' || !E.extra || !/höger: 2, 4/.test(E.calc) || !/höger: 1, 3/.test(E.calc0)) fail('Brygga per sida/entré: ' + JSON.stringify(E));
    console.log('OK: brygga per våning och sida (V/H), entré vänster/höger, extra tillträdesplan', JSON.stringify(E));
    const U = await page.evaluate(() => { const cnt = (b, p) => { let rods = 0, wood = 0; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'rod') rods++; if (k === 'box' && (a[0] === '#c9a15f')) wood++; return null; } }); b(p, c); return { rods, wood }; };
      const N = f => ({ L: 10, B: 0.75, H: 10, f }), F = f => ({ pts: [[0, 0, 0, 0], [8, 0, 0, 0], [16, 0, 0, 0]], x: 0, y: 0, dz: 0, H: 6, B: 0.75, f }), T = f => ({ H: 8, L: 3.07, B: 1.5, f });
      const r = {}; [['s', stallningBuild, N], ['f', stallningFriBuild, F], ['t', trapptornBuild, T]].forEach(([k, b, mk]) => { const base = cnt(b, mk({})); r[k] = { rack: cnt(b, mk({ utanrack: '2' })).rods < base.rods, rackSide: cnt(b, mk({ utanrack: k === 'f' ? '2Y' : '2F' })).rods < base.rods, rackAll: cnt(b, mk({ utanrack: '2' })).rods <= cnt(b, mk({ utanrack: k === 'f' ? '2Y' : '2F' })).rods, diag: cnt(b, mk({ utandiag: '1-2' })).rods < base.rods, spark: cnt(b, mk({ utanspark: '2' })).wood < base.wood, same: JSON.stringify(cnt(b, mk({ utanrack: '99' }))) === JSON.stringify(base) }; });
      r.fields = ['stallning', 'stallningfri', 'trapptorn'].map(k => ['utanrack', 'utanspark', 'utandiag'].every(n => SM[k].fields.some(f => f[0] === n) && SM[k].groups.some(g => g[1].includes(n))));
      r.rule = (q => [q(4, 'F'), q(4, 'V'), q(5, 'V'), q(3, 'F'), q(6, 'F')])(smSideRule('4, 5V, 2-3F'));
      return r; });
    const okU = ['s', 'f', 't'].every(k => Object.values(U[k]).every(Boolean)) && U.fields.every(Boolean) && U.rule.join() === 'true,true,true,true,false';
    if (!okU) fail('Ta bort räcken/sparkplåt/diagonaler per våning och sida: ' + JSON.stringify(U));
    console.log('OK: räcken, sparkplåt och diagonalstag kan tas bort per våning och sida på alla tre', JSON.stringify(U.rule));
    const BL = await page.evaluate(() => { const w = f => { const ws = []; const c = new Proxy({ z: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'box' && a[0] === '#b4bcc6' && a[5] > 1.3 && a[4] <= 5 && a[1] > 1) ws.push(Math.round(a[4] * 100) / 100); return null; } }); trapptornBuild({ H: 8, L: 3.07, B: 1.5, f: Object.assign({ anslut: 'Höger', brygga: '0.4' }, f) }, c); return ws; };
      return { glob: w({ anvan: '1, 3' }), own: w({ anvan: '1H=1.2, 3' }), dec: w({ anvan: '2H:0.8' }), cap: w({ anvan: '1H=9' }) }; });
    if (BL.glob.join() !== '0.4,0.4' || BL.own.join() !== '1.2,0.4' || BL.dec.join() !== '0.8' || BL.cap.join() !== '5') fail('Egen bryggelängd per våning: ' + JSON.stringify(BL));
    console.log('OK: egen bryggelängd per våning och sida (5H=1.2)', JSON.stringify(BL));
    if (!(T.s15.rods > T.s05.rods && T.s15.far > 0 && T.s05.far === 0 && T.t2.rods > T.t05.rods && T.t2.far > 0)) fail('Avstånd till vägg: ' + JSON.stringify(T));
    console.log('OK: förankring på valt avstånd – långt avstånd får triangelstag', JSON.stringify(T));
    const ok = (c, m) => { if (!c) fail(m + ' ' + JSON.stringify(R)); };
    ok(R.base.deck > 0, 'Plattformar finns från början');
    ok(R.v3.deck < R.base.deck && R.v3.rails < R.base.rails, 'Våning 3 bort (däck och räcken minskar)');
    ok(R.f.deck < R.base.deck && R.f.deck > R.v3.deck, 'Bara ett fack i våning 2 bort');
    ok(R.col.deck < R.base.deck, 'Fack 2 bort i alla våningar');
    ok(R.rng.deck < R.v3.deck, 'Våning 2–3 bort (intervall)');
    ok(R.fv.deck < R.fb.deck && R.ff.deck < R.fb.deck && R.ff.deck > R.fv.deck, 'Ställning som följer berget: våning och enskilt fack');
    ok(R.parse.join() === 'true,true,false,true,false', 'Tolkningen av texten');
    console.log('OK: plattformar tas bort per våning, fack eller intervall – däck, räcken och sparkplåt följer med', JSON.stringify({ base: R.base.deck, v3: R.v3.deck, f: R.f.deck, fri: [R.fb.deck, R.fv.deck, R.ff.deck] }));
    if (errors.length) fail('JS-fel: ' + errors.join('; '));
    console.log('OK test_lagesplan_scfdeck');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
