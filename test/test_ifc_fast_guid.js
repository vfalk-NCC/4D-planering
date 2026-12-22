const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9187;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ scale: s, width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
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
  // Fast GUID per objekt (Victor 2026-12-22): varje export körs två gånger, och mellan gångerna ändras det som får ändras (namn, status, läge, nummer, vy, urval).
  await page.addScriptTag({ url: `http://localhost:${PORT}/volume-ifc.js` });
  const R = await page.evaluate(async () => {
    const out = {}, prod = t => [...t.matchAll(/^#\d+=(IFC(?:BUILDINGELEMENTPROXY|REINFORCINGBAR))\('([^']{22})'/gm)].map(m => m[2]);
    const all = t => [...t.matchAll(/^#\d+=IFC\w+\('([0-9A-Za-z_$]{22})',\$/gm)].map(m => m[1]);
    // a, b = två exporter av samma objekt. Hela filens GUID:er ska vara unika, giltiga (första tecknet 0-3) och lika.
    const cmp = (name, a, b) => { const A = prod(a), B = prod(b), X = all(a); out[name] = { n: A.length, same: A.length > 0 && A.join() === B.join(), rels: X.join() === all(b).join(), uniq: new Set(X).size === X.length, valid: X.every(g => /^[0-3]/.test(g)) }; return [A, B]; };
    const turn = () => { l3.camera.position.x += 37; l3.camera.position.y -= 21; };
    const O = l3.O, W = (x, y, z) => [O[0] + x, O[1] + y, O[2] + z];
    // Kommentarer
    const C = ['k1', 'k2'].map((id, i) => ({ id, pos: W(i * 5, 0, 0), text: 'Text ' + i, by: 'V', at: '2026-12-22T08:00:00Z', replies: [] }));
    const k1 = l3kIfcBuild(C.map((c, i) => ({ c, nr: i + 1 }))).text; turn(); C[0].text = 'Helt ny text'; C[0].pos = W(9, 9, 1);
    const ks = cmp('kommentar', k1, l3kIfcBuild(C.map((c, i) => ({ c, nr: i + 7 }))).text);
    out.urval = prod(l3kIfcBuild([{ c: C[1], nr: 2 }]).text).every(g => ks[0].includes(g));
    // Mått
    const M = [{ id: 'm1', kind: 'poly', text: '12 m', pts: [W(0, 0, 0), W(5, 0, 0), W(5, 7, 0), W(9, 9, 0)] }, { id: 'm2', kind: 'dist', text: '5 m', pts: [W(0, 0, 0), W(5, 0, 0)] }];
    const m1 = l3mIfcBuild(M.map((m, i) => ({ m, nr: i + 1 })), true).text; turn(); M[1].note = 'ny'; cmp('matt', m1, l3mIfcBuild(M.map((m, i) => ({ m, nr: i + 3 })), true).text);
    // Dagsplan
    l3day.items = [{ id: 'd1', kind: 'pin', cat: 'info', text: 'Lossning', pts: [W(1, 1, 0).slice(0, 2)] }, { id: 'd2', kind: 'area', cat: 'info', text: 'Yta', pts: [W(0, 0, 0), W(9, 0, 0), W(9, 9, 0)].map(p => p.slice(0, 2)) }];
    const d1 = l3dayIfcBuild(l3day.items).text; turn(); l3day.items[0].text = 'Annat'; cmp('dagsplan', d1, l3dayIfcBuild(l3day.items).text);
    // Zoner och zonvolymer
    const Z = [{ name: 'Zon A', ph: 'pagaende', parent: '', polys: [[[0, 0], [20, 0], [20, 20], [0, 20]]], lp: [10, 10], area: 400, items: [], start: '', end: '', progress: 0, z: { id: 'z1', code: 'A', name: 'A' } }];
    window.zoneCadList = () => Z; const z1 = buildZonesIfc().text, v1 = buildZoneVolumesIfc().text; Z[0].ph = 'klar'; Z[0].name = 'Zon B'; cmp('zon', z1, buildZonesIfc().text); cmp('zonvolym', v1, buildZoneVolumesIfc().text);
    // Lag och noteringar
    const S = [{ id: 's1', type: 'crew', pts: [[1, 1]], task: 'Gjuta', persons: 3 }, { id: 's2', type: 'note', pts: [[1, 1], [5, 5]], text: 'Hej', name: 'N' }];
    window.siteIfcItems = () => S; const s1 = buildSiteIfc().text; S[1].text = 'Hopp'; cmp('lag', s1, buildSiteIfc().text);
    // Ritning: samma lager med två färger
    const rec = { id: 'r1', name: 'Rit.dxf', layers: [{ name: 'VÄGG' }] }; cadGeom.set('r1', { origin: [0, 0], groups: [1, 2].map(c => ({ l: 0, c, raw: [[0, 0, 5000, 0]] })) }); window.cadLayerOn = () => true; window.cadLayerColor = () => '#ff0000';
    const cad = () => { const doc = ifcDoc('x', 'y'), e = []; siteIfcCad(doc, e, [rec]); return doc.finish(e, 'a.ifc'); }; const c1 = cad(); rec.z3 = 4; cmp('ritning', c1, cad());
    // 3D-objektens markeringar
    const K = [{ x: 1, y: 1, zTop: 3, ph: 'pagaende', members: [{ id: 'i1' }], it: { id: 'i1', object_name: 'L1' }, key: 'pp:f1', name: 'L1' }, { x: 9, y: 1, zTop: 3, ph: 'klar', members: [{ id: 'i2' }], it: { id: 'i2' }, key: 'pp:f2', name: 'L2' }];
    window.objExportFileMarkers = () => K; const o1 = buildObjectsIfc().text; K[0].ph = 'klar'; K[0].name = 'L1 (2)'; K[0].it = { id: 'i9' }; cmp('objekt', o1, buildObjectsIfc().text);
    // Volymer: två på samma aktivitet
    window.DEFAULT_STATUS_COLORS = {}; window.STATUS_LABELS = {}; window.markPhase = () => 'klar';
    const V = ['v1', 'v2'].map((id, i) => ({ id, itemId: 'i1', shape: 'volume', height: 2, pts: [[i, 0, 0], [i + 5, 0, 0], [i + 5, 5, 0], [i, 5, 0]] })); items = [{ id: 'i1', objectName: 'Vol' }];
    window.volumeMarks = () => V; const vo = prod(buildVolumesIfc('p').text), v0 = buildVolumesIfc('p').text; V[0].height = 3; cmp('volym', v0, buildVolumesIfc('p').text); V.shift(); out.volymBort = prod(buildVolumesIfc('p').text).join() === vo.slice(2).join();
    // Fordon
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())); const f = n => l3vIfcBuild(g, { name: n, tag: 'lv1' }).text; const f1 = f('Kran 1'); g.position.x = 5; cmp('fordon', f1, f('Kran 2'));
    // Mesh: tre likadana namn, sedan bara ett urval
    const obj = ['0', '3', '6'].map(x => `o Balk\nv ${x} 0 0\nv ${+x + 1} 0 0\nv ${x} 1 0\nv ${x} 0 1\n`).join('').split('o Balk').slice(1).map((t, i) => 'o Balk' + t + `f ${i * 4 + 1} ${i * 4 + 2} ${i * 4 + 3}\nf ${i * 4 + 1} ${i * 4 + 2} ${i * 4 + 4}\n`).join('');
    const lm = await l3msLoadFile(new File([obj], 'b.obj')), lm2 = await l3msLoadFile(new File([obj], 'b.obj')); const me = cmp('mesh', (await l3msIfcBuild(lm, [])).text, (await l3msIfcBuild(lm2, [])).text)[0]; const kids = []; lm.root.traverse(x => { if (x.isMesh) kids.push(x); });
    out.meshUrval = prod((await l3msIfcBuild(lm, [kids[2]])).text).join() === me[2];
    // Mesh från punktmoln
    const pr = { V: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]], F: [0, 1, 2, 1, 3, 2], FC: [[255, 0, 0], [0, 0, 255]], bb: { min: [0, 0, 0], max: [1, 1, 0] }, area: 1 }; cmp('punktmoln', l3pmIfc(pr, 'moln', true, 8), l3pmIfc(pr, 'moln', true, 8));
    // Armering: gruppstavar + fria stavar; en borttagen stav får inte flytta de andras GUID
    const set = { id: 'a1', kind: 'manual', name: 'S', obb: { cx: O[0], cy: O[1], z0: O[2], yaw: 0, L: 5, B: 5, H: 1 }, groups: [], bars: [0, 1, 2].map(i => ({ d: 12, shape: 'rak', code: 'R', len: 1, mark: 'M', abs: true, pts: [W(0, i, 0), W(1, i, 0)] })) };
    set.groups.push(l3rbNewGroup('R', W(0, 0, 0), { dist: { mode: 'n', cc: 150, n: 3, len: 1, dir: 'y' } }), l3rbNewGroup('R', W(2, 0, 0), {}));
    const a1 = l3rbIfcBuild([set], 'a').text; set.name = 'Nytt namn'; const ar = cmp('armering', a1, l3rbIfcBuild([set], 'a').text)[0];
    set.bars.splice(1, 1); out.stavBort = prod(l3rbIfcBuild([set], 'a').text).join() === ar.filter((_, i) => i !== 1).join();
    set.bars.pop(); l3rbSetBars(set); set.bars.push({ ...set.bars[0] }); const nya = prod(l3rbIfcBuild([set], 'a').text); out.stavNy = !ar.includes(nya[1]) && new Set(nya).size === nya.length;
    // Algoritmen är låst: ändras den tappas kopplingarna till redan exporterade filer.
    out.last = [ifcKeyGuid('4D-kommentar|k1'), placeGuid('11111111-2222-3333-4444-555555555555')];
    return out;
  });
  console.log(JSON.stringify(R, null, 1));
  // Fordonets fil får projektnamn efter fordonet, som testet döper om – därför jämförs inte projektets GUID där.
  for (const [k, v] of Object.entries(R)) { if (v === false) fail(k); if (v && v.n !== undefined && !(v.same && (v.rels || k === 'fordon') && v.uniq && v.valid)) fail(k + ': ' + JSON.stringify(v)); }
  if (R.last[0] !== '20LjTuk_szjA1xKxL0XEyB' || R.last[1] !== '0H4H4H8Y8pCqH4LLLLLLLL') fail('GUID-algoritmen har ändrats: ' + R.last);
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  console.log('OK: samma GUID vid varje export');
  await browser.close(); server.close(); process.exit(0);
})().catch(e => { console.error('FEL', e.message); process.exit(1); });
