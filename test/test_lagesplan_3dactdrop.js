// Dra en lapp från Gantten och släpp på ett 3D-objekt → kopplas till aktiviteten (Victor 2026-12-21: "dra lappar från tidplanen och släppa på
// 3d-objekten som dom ska paras med"). Dragningen görs med riktiga DragEvent + DataTransfer över 3D-vyns canvas (som när lappen dras från
// Gantten i panelen eller i ett eget fönster). ACTDROPPNG=sökväg ger en skärmbild medan man drar.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9037;
const EXE = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium'].find(p => fs.existsSync(p));
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch(EXE ? { executablePath: EXE, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 850 } })).newPage();
    const dialogs = [];
    await require('./_dialogs').bridge(page, d => { dialogs.push(d.message()); d.accept(); });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
    const gh = new Map();
    gh.set('projects/p1/pp/plan_items.json', JSON.stringify([
      { id: 'r1', activity: 'SF2, nivå 2: Bjälklagsmontage Prefab', area: '741 Sektionsfickor', start_date: '2026-12-21', end_date: '2026-12-30', status: 'planerad' },
      { id: 'r2', activity: 'Gjutning väggar', area: '742 Sikthall', start_date: '2027-01-04', end_date: '2027-01-15', status: 'planerad' },
    ]));
    await page.route('https://api.github.com/**', r => {
      const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
      if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
      const body = JSON.parse(req.postData() || '{}'); gh.set(f, Buffer.from(body.content || '', 'base64').toString());
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
    });
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
    await page.evaluate(async () => {
      plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
      pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
      renderPlanSelect(); await openPlan('A'); open3d();
    });
    await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer && typeof l3adDrop === 'function', null, { timeout: 15000 });
    // Två lådor i en modell: Bjälklag (g0) och Vägg (g1).
    await page.evaluate(() => {
      const cube = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]], tri = [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
      const pos = new Float32Array(16 * 3), col = new Uint8Array(16 * 3), idx = new Uint32Array(72), ranges = [];
      [[0, 0, 0, 12, 12, 1.5], [20, 0, 0, 3, 12, 8]].forEach(([x, y, z, sx, sy, sz], k) => {
        for (let v = 0; v < 8; v++) { const o = (k * 8 + v) * 3; pos[o] = x + cube[v][0] * sx; pos[o + 1] = y + cube[v][1] * sy; pos[o + 2] = z + cube[v][2] * sz; col[o] = col[o + 1] = col[o + 2] = 190; }
        for (let t = 0; t < 36; t++) idx[k * 36 + t] = tri[t] + k * 8;
        ranges.push({ start: k * 8, count: 8, idxStart: k * 36, idxCount: 36, guid: 'g' + k, name: k ? 'Vägg V1' : 'Bjälklag HDF 2', cls: k ? 'IFCWALL' : 'IFCSLAB', base: [0.75, 0.75, 0.75] });
      });
      const m = { id: 'vm', name: 'Bygg.ifc', visible: true, meshes: [], ranges, tris: 24, O: [0, 0, 0], src: { id: 'vm', fileId: 'file-vm', version: 'v1' } };
      const mesh = l3bMeshFromArrays(pos, col, idx, ranges, m, null); m.meshes.push(mesh); l3.groups.bldg.add(mesh); l3b.models.push(m); l3bPosition();
      mesh.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(mesh), ce = bb.getCenter(new THREE.Vector3()), c = l3.camera;
      l3.orbit.target.copy(ce); c.position.set(ce.x + 6, ce.y - 30, ce.z + 22); c.lookAt(ce); c.updateMatrixWorld(); l3.orbit.update(); l3Render();
      window.__mesh = mesh;
    });
    // Skärmpunkten mitt på ett objekt.
    const at = k => page.evaluate(k => { const m = window.__mesh, p = m.geometry.getAttribute('position'), v = new THREE.Vector3(); for (let i = k * 8; i < k * 8 + 8; i++) v.add(new THREE.Vector3().fromBufferAttribute(p, i)); v.multiplyScalar(1 / 8); m.localToWorld(v); v.project(l3.camera); const r = l3.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }, k);
    // Drar en lapp: dragenter/dragover över canvasen (med eller utan datatypen), sedan släpp.
    const drag = (pt, pay, { mime = true, drop = true } = {}) => page.evaluate(async ({ pt, pay, mime, drop }) => {
      const c = l3.renderer.domElement, dt = new DataTransfer(); if (mime) dt.setData('application/x-nsv-plan', JSON.stringify(pay)); dt.setData('text/plain', pay.name);
      const ev = t => { const e = new DragEvent(t, { bubbles: true, cancelable: true, clientX: pt.x, clientY: pt.y, dataTransfer: dt }); c.dispatchEvent(e); return e.defaultPrevented; };
      const acc = ev('dragenter') && ev('dragover'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const tag = document.getElementById('v3ActDropTag'), out = { acc, tag: tag && tag.style.display !== 'none' ? tag.textContent : '', ok: !!(tag && tag.classList.contains('ok')), ov: l3ad.ov.length };
      if (drop) { ev('drop'); await new Promise(r => setTimeout(r, 900)); }
      return out;
    }, { pt, pay, mime, drop });

    await page.waitForTimeout(800);
    const p0 = await at(0), p1 = await at(1);
    // 1) Över bjälklaget: objektet lyser, etiketten säger vad som kopplas. Bilden visas för Victor.
    const hov = await drag(p0, { ids: ['r1'], name: 'SF2, nivå 2: Bjälklagsmontage Prefab' }, { drop: false });
    if (!hov.acc || !/Koppla till SF2, nivå 2: Bjälklagsmontage Prefab/.test(hov.tag) || !/Bjälklag HDF 2/.test(hov.tag) || !hov.ok || hov.ov !== 1) fail('Under dragningen: ' + JSON.stringify(hov));
    if (process.env.ACTDROPPNG) await page.screenshot({ path: process.env.ACTDROPPNG });
    // Utanför objekten: etiketten ber om ett objekt, inget lyser.
    const miss = await drag({ x: p0.x, y: 120 }, { ids: ['r1'], name: 'SF2' }, { drop: false });
    if (!miss.acc || miss.ok || miss.ov !== 0 || !/Dra till objektet/.test(miss.tag)) fail('Utanför objekten: ' + JSON.stringify(miss));
    await page.evaluate(() => l3adStop());
    console.log('OK: dragning över 3D-vyn – objektet lyser och etiketten visar aktivitet och objekt');

    // 2) Släpp på bjälklaget → frågan som vid Koppla, sedan sparat i Powerproject-tidplanen.
    await drag(p0, { ids: ['r1'], name: 'SF2, nivå 2: Bjälklagsmontage Prefab' });
    await page.waitForFunction(() => (l3pl.rows || []).some(r => r.object_id === 'g0'), null, { timeout: 5000 }).catch(() => fail('Kopplingen sparades inte: ' + gh.get('projects/p1/pp/plan_items.json') + ' ' + JSON.stringify(dialogs)));
    const rows1 = JSON.parse(gh.get('projects/p1/pp/plan_items.json'));
    const r1 = rows1.find(r => r.id === 'r1');
    if (!r1 || r1.object_id !== 'g0' || r1.model_id !== 'file-vm' || !r1.group_id) fail('Raden efter släpp: ' + JSON.stringify(rows1));
    if (!/Koppla 1 objekt till SF2, nivå 2: Bjälklagsmontage Prefab/.test(dialogs[dialogs.length - 1] || '')) fail('Frågan: ' + dialogs[dialogs.length - 1]);
    console.log('OK: släpp på objektet → kopplat till aktiviteten (efter samma fråga som Koppla)');

    // 3) Markerade objekt: släpp på ett av dem → alla markerade kopplas. Reserven utan datatyp: Gantten meddelar dragningen.
    await page.evaluate(() => { const m = window.__mesh; l3bsSet([{ mesh: m, ri: 0 }, { mesh: m, ri: 1 }]); l3tgOnMsg({ t: 'dragAct', ids: ['r2'], name: 'Gjutning väggar' }, true); });
    const hov2 = await drag(p1, { ids: ['r2'], name: 'Gjutning väggar' }, { mime: false, drop: false });
    if (!/2 markerade objekt/.test(hov2.tag) || !/Gjutning väggar/.test(hov2.tag)) fail('Markeringen under dragningen: ' + JSON.stringify(hov2));
    await drag(p1, { ids: ['r2'], name: 'Gjutning väggar' }, { mime: false });
    await page.waitForFunction(() => (l3pl.rows || []).filter(r => r.activity === 'Gjutning väggar' && r.object_id).length === 2, null, { timeout: 5000 }).catch(() => fail('Markeringen kopplades inte: ' + gh.get('projects/p1/pp/plan_items.json')));
    const g2 = JSON.parse(gh.get('projects/p1/pp/plan_items.json')).filter(r => r.activity === 'Gjutning väggar').map(r => r.object_id).sort();
    if (g2.join() !== 'g0,g1') fail('Gjutning väggar: ' + g2);
    console.log('OK: släpp på ett markerat objekt kopplar hela markeringen (även när bara Gantten meddelat dragningen)');

    // 4) Filer som släpps i 3D-vyn hanteras som förut (inte som en lapp).
    await page.evaluate(() => { l3tgOnMsg({ t: 'dragActEnd' }, true); });
    await page.waitForTimeout(500);
    const files = await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.xyz')); const e = new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: 600, clientY: 400, dataTransfer: dt }); l3.renderer.domElement.dispatchEvent(e); return { tag: !!(document.getElementById('v3ActDropTag') && document.getElementById('v3ActDropTag').style.display !== 'none'), drag: l3ad.drag }; });
    if (files.tag || files.drag) fail('Filer ska inte räknas som lappar: ' + JSON.stringify(files));
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('OK: filer hanteras som förut');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
