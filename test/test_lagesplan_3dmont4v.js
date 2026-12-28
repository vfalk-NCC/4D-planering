// Kalendern i Montageordningen som videofil (Victor 2026-12-28: "det måste ju gå att spela in så att jag kan delge mitt arbete").
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9942, SEC = Number(process.env.M4SEC) || 2, RES = Number(process.env.M4RES) || 360;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const row = (id, guid, name, activity, s, e) => ({ id, object_id: guid, object_name: name, activity, area: 'Tak', start_date: s, end_date: e, progress: 0 });
const PP = [
  row('a1', 'BAGE1', 'Båge 1', 'Montage båge 1', '2026-10-12', '2026-10-16'),
  row('a2', 'BALK1', 'Balk 1', 'Montage balk 1', '2026-10-14', '2026-10-20'),
  row('a3', '', '', 'Montage pelare K10', '2026-10-21', '2026-10-23'),
  row('a4', '', '', 'Städning', '2026-10-24', '2026-10-24'),
];
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.css') ? 'text/css' : q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } })).newPage();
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




    // Scen: två LR 1300, en lastbil, ett upplag och stål: en 36 m båge i två halvor, en balk och en pelare.
    await page.evaluate(async () => {
      const O = l3.O, X = (dx, dy) => [O[0] + dx, O[1] + dy, O[2]], KR = 'model:kran-liebherr-lr1300-main29m-main83deg-jib47m-cw124t';
      const add = (type, at, extra) => { const p = Object.assign(placeNew(type, at), extra || {}); placements.push(p); l3AddPlacementMesh(p); return p; };
      add(KR, X(-14, 0), { id: 'kr1', name: 'Kran 1', rot: 0 }); add(KR, X(14, 0), { id: 'kr2', name: 'Kran 2', rot: 180 }); add('mach:truck', X(-40, -30), { id: 'lb1', name: 'Lastbil', rot: 0 });
      const gz = l3GroundZ(), F = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
      const S = [['BAGE1', 'Båge 1', -18, 16, 12, 18, 1.2, 1.6], ['BAGE2', 'Båge 2', 0, 16, 12, 18, 1.2, 1.6], ['BALK1', 'Balk 1', -20, 14, 8, 8, 0.6, 0.8], ['K10G', 'K10', 20, 14, 0, 0.8, 0.8, 8]], P = [], I = [];
      S.forEach(([, , x, y, z, dx, dy, dz], k) => { for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) P.push(x + a * dx, y + b * dy, gz + z + c * dz); I.push(...F.map(v => v + k * 8)); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(P.length).fill(0.55), 3)); g.setIndex(I); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), ranges = S.map((s, k) => ({ start: k * 8, count: 8, idxStart: k * 36, idxCount: 36, guid: s[0], name: s[1], base: [.55, .55, .55] }));
      mesh.userData.l3b = { ranges, hidden: new Set(), origIdx: g.index.array.slice() }; const m = { id: 'stal', name: 'Stål.ifc', visible: true, tris: 48, O: l3.O, meshes: [mesh], ranges }; l3b.models.push(m); l3.groups.bldg.add(mesh); mesh.userData.l3b.model = m;
      for (let k = 0; k < 80 && !['kr1', 'kr2'].every(id => l3.placeMeshes.get(id) && l3.placeMeshes.get(id).children.some(o => o.userData.kranSlew && o.children.length)); k++) await new Promise(r => setTimeout(r, 100));
      await l3plLoad(); l3Render();
      window.T = { o: g => ({ modelId: 'stal', modelName: 'Stål.ifc', objectId: g }), at: g => { const k = S.findIndex(s => s[0] === g), sim = T.P.mats, e = sim.get(mesh.uuid + ':' + k), s = S[k], c = [s[2] + s[5] / 2, s[3] + s[6] / 2]; if (!e || !e.T) return 'modell'; const q = l3sqAp(e.T, c[0], c[1]); return [Math.round(q[0]), Math.round(q[1]), Math.round((s[4] + e.T.z) * 10) / 10]; }, pose: (i, m) => { T.P = l3sqPose(i, m); l3sqDraw(i, m); return T.P; }, w: (x, y) => [l3.O[0] + x, l3.O[1] + y] };
    });
    // MP4-skrivaren: riktiga H.264-bilder (från ffmpeg, om det finns) ska bli en fil som ffprobe läser
    const cp = require('child_process'), os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm4v-')), has = c => { try { cp.execFileSync(c, ['-version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } }, ff = has('ffmpeg') && has('ffprobe');
    if (ff) for (const bf of [0, 2]) {
      cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=320x180:r=30:d=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-bf', String(bf), '-g', '30', path.join(tmp, 'a.mp4')]);
      const pk = JSON.parse(cp.execFileSync('ffprobe', ['-v', 'error', '-show_packets', '-show_streams', '-show_data', '-of', 'json', path.join(tmp, 'a.mp4')], { maxBuffer: 1e8 })), hex = d => d.split('\n').filter(Boolean).map(l => l.slice(10, 50).replace(/ /g, '')).join(''), p0 = Math.min(...pk.packets.map(p => p.pts * 1));
      const src = { avcc: hex(pk.streams[0].extradata), s: pk.packets.map(p => [hex(p.data), (p.pts - p0) / 15360 * 1000, /K/.test(p.flags)]) };
      const b64 = await page.evaluate(async src => { const H = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), m = new L3V4Mp4(320, 180, 30); m.avcc = H(src.avcc); src.s.forEach(([d, ms, k]) => m.add(H(d), ms, k)); const b = new Uint8Array(await m.finish().arrayBuffer()); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }, src);
      const f = path.join(tmp, `b${bf}.mp4`); fs.writeFileSync(f, Buffer.from(b64, 'base64')); const md = x => cp.execFileSync('ffmpeg', ['-v', 'error', '-i', x, '-f', 'framemd5', '-'], { encoding: 'utf8' }).split('\n').filter(l => /^0,/.test(l)).map(l => l.split(',').pop().trim()).join();
      const inf = JSON.parse(cp.execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f])); if (inf.streams[0].codec_name !== 'h264' || inf.streams[0].nb_frames !== '60' || Math.abs(inf.format.duration - 2) > 0.05 || md(f) !== md(path.join(tmp, 'a.mp4'))) fail('MP4-filen: ' + J([bf, inf.streams[0].nb_frames, inf.format.duration]));
    }
    console.log(ff ? 'OK: MP4-filen avkodas bild för bild likadant som originalet' : 'ffmpeg saknas, MP4-skrivaren inte provad');
    // Inspelning från knappen
    await page.evaluate(() => {
      const o = T.o, W = T.w, z = l3GroundZ() + l3.O[2], both = [o('BAGE1'), o('BAGE2')]; l3mt.cur = { id: 'S1', name: 'Takbåge hall A', start: '2026-10-12', steps: [l3mtNewStep('Leverans takbåge', { start: '2026-10-12', objs: both, ev: [{ id: 'h1', k: 'haul', crane: 'lb1', min: 10, pts: [W(-50, 18), W(0, 18)] }] }), l3mtNewStep('Förmontering', { start: '2026-10-13', objs: both, ev: [{ id: 'l1', k: 'lift', crane: 'kr1', min: 20, from: 'last', objs: [o('BAGE1')], dest: [...W(0, 8), z] }, { id: 'l2', k: 'lift', crane: 'kr2', min: 20, from: 'last', objs: [o('BAGE2')], dest: [...W(0, 8), z] }] }), l3mtNewStep('Montage takbåge', { start: '2026-10-14', objs: both, ev: [{ id: 'l3', k: 'lift', crane: 'kr1', cr2: ['kr2'], min: 20, from: 'last', name: 'takbågen' }] })] };
      l3mt.loaded = true; l3mt.follow = false; l3mtToggle(true); l3mt.i = l3mt.sel = 0; l3mtTouch(); l3mtRender(); l3mtApply({ noCam: true }); l3FlyTo(new THREE.Vector3(-4, 14, l3GroundZ() + 16), 105, new THREE.Vector3(-0.35, 1, 0.4), 0); document.querySelector('[data-m4="cal"]').click();
    });
    await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('[data-m4="rec"]').click()); await page.waitForTimeout(150);
    const shots = process.env.M4PNG; if (shots) { await page.setViewportSize({ width: 1800, height: 1100 }); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}-installningar.png` }); }
    const s0 = await page.evaluate(([RES, SEC]) => { const o = l3v4Opt(); o.res = RES; l3m4.dur = SEC; return { cam: l3.camera.position.toArray(), w: l3.renderer.domElement.width, t: l3m4.t, asp: l3.camera.aspect }; }, [RES, SEC]);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 150000 }), page.evaluate(() => { document.querySelector('[data-m4="recgo"]').click(); })]);
    const file = path.join(process.env.M4OUT || tmp, dl.suggestedFilename()); await dl.saveAs(file); await page.waitForTimeout(300);
    const Q = await page.evaluate(async () => { const v = document.querySelector('#v3V4 video'), f = l3v4.last; if (v && !v.videoWidth) await new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 4000); }); return { ext: f.ext, w: f.w, h: f.h, frames: f.frames, size: f.blob.size, ms: f.ms, vw: v && v.videoWidth, dur: v && v.duration, cam: l3.camera.position.toArray(), rw: l3.renderer.domElement.width, t: l3m4.t, asp: l3.camera.aspect, st: l3v4.st }; });
    console.log(J(Q), path.basename(file)); const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-3);
    if (Q.frames !== SEC * 30 + 45 || Q.vw !== Q.w || Math.abs(Q.dur - Q.frames / 30) > 0.1 || Q.size < 20000) fail('Filmen: ' + J(Q));
    if (!near(Q.cam, s0.cam) || Q.rw !== s0.w || Math.abs(Q.t - s0.t) > 1 || Math.abs(Q.asp - s0.asp) > 1e-6 || Q.st) fail('Vyn tillbaka som före inspelningen: ' + J([s0, Q]));
    if (ff) { const g = path.join(tmp, 'g.txt'); const n = cp.execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim(); if (Number(n) !== Q.frames) fail('Alla bilder går att avkoda: ' + n); }
    if (shots) await page.screenshot({ path: `${shots}-klar.png` });
    // renderad bild, kameran runt och avbryt
    const X = await page.evaluate(async () => { l3v4CoverEnd(); const r = {}, f = await l3v4Film({ sec: 1, fps: 5, res: 360, cam: 'orbit', look: 'render', title: 'Test', from: '2026-10-14', to: '2026-10-14' }); r.n = f.frames; r.name = f.name; const p = l3v4Film({ sec: 30, res: 360, cam: 'still', look: 'view', title: '' }); await new Promise(z => setTimeout(z, 400)); document.querySelector('[data-v4="stop"]').click(); const g = await p; r.stop = g.stopped && g.frames < 900; l3v4CoverEnd(); l3mtToggle(false); r.clean = !document.getElementById('v3V4') && !l3sq.ov.size; return r; });
    console.log(J(X)); if (X.n !== 13 || !/2026-10-14 – 2026-10-14/.test(X.name) || !X.stop || !X.clean) fail('Renderad film och avbryt: ' + J(X));
    if (errors.length) fail('Sidan gav fel: ' + errors.slice(0, 3).join(' | '));
    console.log('OK test_lagesplan_3dmont4v');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
