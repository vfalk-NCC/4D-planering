// DXF-redigering i 3D, hopfällbar lagerhanterare, vänstermenyn, mätning med Skift och sparade mått,
// nålad historik (Victor 2026-10-10).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9367;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} };
    } };
  } }) }) };`;
// pako (komprimering av CAD-geometrin): en enkel ersättare – testet läser aldrig tillbaka filen.
const PAKO = `window.pako = { gzip: s => new TextEncoder().encode(String(s)), ungzip: (u, o) => new TextDecoder().decode(u) };`;
const DXF = n => ['0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', n, '10', '6512340', '20', '150110', '11', '6512345', '21', '150110', '0', 'ENDSEC', '0', 'EOF', ''].join('\n');

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fail = m => { throw new Error(m); };
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 850 } })).newPage();
  await require('./_dialogs').bridge(page);
  const errors = []; page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: /pako/.test(r.request().url()) ? PAKO : PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData() || '{}'); gh.set(f, Buffer.from(body.content || '', 'base64').toString());
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  await page.evaluate(async grund => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer);
    items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    // En inlagd DXF (Utsättning) med två CAD-lager, i modellens koordinater.
    const rec = { id: 'c1', type: 'cad', name: 'Utsättning', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'AXLAR', color: '#ff0000', n: 1 }, { name: 'MÅTT', color: '#0000ff', n: 1 }], stats: { lines: 2, texts: 0, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512350, 150120], groups: [{ l: 0, c: '#ff0000', p: [[0, 0, 10000, 0, 10000, 5000]], t: [] }, { l: 1, c: '#0000ff', p: [[0, 1000, 2000, 1000]], t: [] }] }));
    Object.defineProperty(window, 'opener', { value: { closed: false }, configurable: true, writable: true });
    window.__calls = [];
    askOpener = async (type, extra) => {
      window.__calls.push([type, extra && (extra.fileId || extra.folderId) || null]);
      if (type === 'tcFolder' && !extra.folderId) return { folderId: 'root', projectName: 'Kvarteret', items: [{ id: 'f1', name: 'CAD', type: 'folder' }] };
      if (type === 'tcFolder' && extra.folderId === 'f1') return { folderId: 'f1', items: [{ id: 'D1', name: 'Grund.dxf', type: 'file', size: 300 }, { id: 'P1', name: 'Plan.pdf', type: 'file', size: 10 }] };
      if (type === 'tcFile' && extra.fileId === 'D1') return { bytes: new TextEncoder().encode(grund).buffer };
      if (type === 'tcUpload') { window.__calls.push(['upload', extra.files.map(f => f.name).join()]); window.__upText = await extra.files[0].text(); window.__upFolder = extra.folder; return { uploaded: 1, folder: extra.folder }; }
      return {};
    };
  }, DXF('GRUND'));
  await page.click('#btn3d');
  await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer, null, { timeout: 15000 });
  // 2D-lagren är släckta när 3D öppnas – DXF:en tänds i 3D (som användaren gör under Lager).
  await page.waitForFunction(() => l3s.snap2d, null, { timeout: 10000 });
  await page.evaluate(() => { setLayersVisible(cads().map(r => 'cad:' + r.id), true); l3sRefresh(0); });
  await page.waitForFunction(() => l3.groups.cad && l3.groups.cad.children.length === 2, null, { timeout: 10000 });


  const cvb = await page.locator('#v3Canvas canvas').boundingBox();
  const scr = (x, y) => page.evaluate(([x, y]) => { const q = l3ToScreen(new THREE.Vector3(x - l3.O[0], y - l3.O[1], l3dZ ? l3dZ() : 0.035)); return [q.x, q.y]; }, [x, y]);
  // Vy rakt uppifrån över ritningen.
  await page.evaluate(() => { l3StopFly(); const c = new THREE.Vector3(6512355 - l3.O[0], 150122 - l3.O[1], 0); l3.camera.position.set(c.x, c.y - 0.01, 40); l3.orbit.target.copy(c); l3.orbit.update(); l3.renderer.render(l3.scene, l3.camera); });

  // Lagerhanteraren: blocken fälls ihop och ut, även alla på en gång.
  await page.click('[data-paltab="layers"]');
  await page.waitForSelector('#v3PalLayers [data-lsec-t="site2d"]');
  await page.click('#v3PalLayers [data-lsec-t="site2d"]');
  if (await page.$('#v3PalLayers [data-l3s="cad:c1"]')) fail('2D-lager ska fällas ihop');
  await page.click('#v3PalLayers [data-lsec-t="site2d"]');
  await page.click('#v3LayFold');
  const allShut = await page.evaluate(() => ['site2d', 'models'].every(id => (l3Prefs().layClosed || []).includes(id)) && !document.querySelector('#v3PalLayers .v3-lsec-b'));
  /* hoppar över */
  await page.click('#v3LayFold');
  if (!(await page.$('#v3PalLayers [data-lsub-t="models"]')) || !(await page.$('#v3PalLayers [data-l3s="cad:c1"]'))) fail('Fäll ut alla');

  // Sök i lagermenyn: bara det som matchar syns (även i ihopfällda block).
  await page.click('#v3PalLayers [data-lsec-t="site2d"]');
  await page.fill('#v3LayQ', 'utsätt'); await page.waitForTimeout(100);
  const sq = await page.evaluate(() => [...document.querySelectorAll('#v3PalLayers .v3-lr')].filter(r => r.offsetParent).map(r => r.textContent.trim().slice(0, 12)));
  if (sq.length !== 1 || !/Utsättning/.test(sq[0])) fail('Sök i lagermenyn: ' + JSON.stringify(sq));
  await page.fill('#v3LayQ', ''); await page.waitForTimeout(100);
  await page.click('#v3PalLayers [data-lsec-t="site2d"]');

  // Vänstermenyn: Ctrl+B döljer och visar, bredden går att dra.
  await page.keyboard.press('Control+b'); await page.waitForTimeout(150);
  if (!(await page.isHidden('#v3Pal')) || await page.isHidden('#v3PalOpen')) fail('Ctrl+B ska dölja vänstermenyn');
  await page.click('#v3PalOpen'); await page.waitForTimeout(150);
  if (await page.isHidden('#v3Pal')) fail('Fliken Meny ska visa vänstermenyn igen');
  const rsl = await page.locator('#view3d .v3-rs-left').boundingBox(), pw0 = await page.evaluate(() => document.getElementById('v3Pal').getBoundingClientRect().width);
  await page.mouse.move(rsl.x + 3, rsl.y + rsl.height / 2); await page.mouse.down(); await page.mouse.move(rsl.x + 103, rsl.y + rsl.height / 2, { steps: 4 }); await page.mouse.up();
  const pw1 = await page.evaluate(() => ({ w: document.getElementById('v3Pal').getBoundingClientRect().width, pref: l3Prefs().palW }));
  if (Math.abs(pw1.w - pw0 - 100) > 3 || Math.abs(pw1.pref - pw1.w) > 2) fail('Vänstermenyns bredd: ' + JSON.stringify({ pw0, ...pw1 }));
  await page.dblclick('#view3d .v3-rs-left');
  await page.evaluate(() => { l3StopFly(); const c = new THREE.Vector3(6512355 - l3.O[0], 150122 - l3.O[1], 0); l3.camera.position.set(c.x, c.y - 0.01, 40); l3.orbit.target.copy(c); l3.orbit.update(); l3Resize(); l3.renderer.render(l3.scene, l3.camera); });
  await page.waitForTimeout(200);
  const cv = await page.locator('#v3Canvas canvas').boundingBox();
  const click = async (x, y, mods) => { const [sx, sy] = await scr(x, y); if (mods) await page.keyboard.down(mods); await page.mouse.click(cv.x + sx, cv.y + sy); if (mods) await page.keyboard.up(mods); await page.waitForTimeout(120); };

  // DXF-redigering: pennan startar, tryck på en linje markerar den.
  await page.click('#v3PalLayers [data-l3s-edit="c1"]');
  await page.waitForSelector('#v3Side #v3DxDraw');
  await click(6512355, 150120);
  let st = await page.evaluate(() => ({ sel: [...l3d.sel], n: l3d.ents.length, orig: l3s.cad.size ? [...l3s.cad.values()].filter(o => o.visible).length : 0 }));
  if (st.sel.length !== 1 || st.n !== 2 || st.orig) fail('Tryck ska markera linjen (originalets linjer dolda under redigeringen): ' + JSON.stringify(st));
  // Flytta 2 m i X, ta bort, Ctrl+Z.
  await page.fill('#v3DxX', '2'); await page.click('#v3DxMove');
  const mv = await page.evaluate(() => l3d.ents.find(e => l3d.sel.has(e.id)).pts[0][0]);
  if (Math.abs(mv - 6512352) > 1e-6) fail('Flytta linjen: ' + mv);
  await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  if ((await page.evaluate(() => l3d.ents.filter(e => !e.del).length)) !== 1) fail('Delete ska ta bort linjen');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(100);
  if ((await page.evaluate(() => l3d.ents.filter(e => !e.del).length)) !== 2) fail('Ctrl+Z ska ta tillbaka linjen');
  // Rita en egen linje på ett nytt lager: tre punkter, Skift = 5°, Enter avslutar.
  page.on('dialog', d => d.accept('4D-RITAT'));
  await page.selectOption('#v3DxLayer', '__new'); await page.waitForTimeout(150);
  await page.click('#v3DxDraw');
  await click(6512340, 150130); await click(6512346, 150130.1, 'Shift'); await click(6512346, 150136);
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  const nl = await page.evaluate(() => { const e = l3d.ents.find(x => x.added); return e && { layer: e.layer, n: e.pts.length, y1: e.pts[1][1], dirty: l3d.dirty }; });
  if (!nl || nl.layer !== '4D-RITAT' || nl.n !== 3 || Math.abs(nl.y1 - 150130) > 1e-6 || !nl.dirty) fail('Rita linje (Skift låser 0°): ' + JSON.stringify(nl));
  await page.keyboard.press('Escape'); // ur ritläget
  // Ruta: höger -> vänster runt den nya linjens mitt markerar den.
  const [ax, ay] = await scr(6512347, 150133), [bx, by] = await scr(6512345, 150131);
  await page.mouse.move(cv.x + ax, cv.y + ay); await page.mouse.down(); await page.mouse.move(cv.x + bx, cv.y + by, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
  if ((await page.evaluate(() => [...l3d.sel].map(id => l3d.ents.find(e => e.id === id).layer).join())) !== '4D-RITAT') fail('Kryssruta ska markera den ritade linjen');
  // Spara som ny DXF: ny fil i TC och nytt CAD-lager; originalet släckt och orört.
  await page.click('#v3DxSave');
  await page.waitForFunction(() => !l3d.rec && cads().length === 2, null, { timeout: 15000 });
  const sv = await page.evaluate(() => { const r = cads().find(x => x.id !== 'c1'); return { name: r.name, layers: r.layers.map(l => l.name).sort().join(), orig: ls('cad:c1').visible, nyOn: ls('cad:' + r.id).visible, up: window.__calls.filter(c => c[0] === 'upload').map(c => c[1]), folder: window.__upFolder, txt: window.__upText }; });
  if (!/^Utsättning redigerad \d{4}-\d\d-\d\d kl \d\d\.\d\d\.\d\d$/.test(sv.name) || sv.layers !== '4D-RITAT,AXLAR,MÅTT' || sv.orig || !sv.nyOn || sv.up.length !== 1 || !/redigerad .*\.dxf$/.test(sv.up[0]) || sv.folder !== 'Lägesplan' || !/POLYLINE/.test(sv.txt) || !/6512352\.000/.test(sv.txt))
    fail('Spara som ny DXF: ' + JSON.stringify({ ...sv, txt: (sv.txt || '').length }));

  // Fortsatt redigering (Victor 2026-10-10 "utveckla"): hörnpunkter, Alt, vrid, texter.
  await page.evaluate(async () => { await l3dStart('c1'); l3StopFly(); const c = new THREE.Vector3(6512355 - l3.O[0], 150122 - l3.O[1], 0); l3.camera.position.set(c.x, c.y - 0.01, 40); l3.orbit.target.copy(c); l3.orbit.update(); l3.renderer.render(l3.scene, l3.camera); });
  const L1 = await page.evaluate(() => { const e = l3d.ents.find(x => x.pts.length === 3); l3d.sel = new Set([e.id]); l3dRebuild(); l3RenderSide(); return e.id; });
  // Lagermarkering: den markerade linjens lager lyfts fram i lagerlistan (Victor 2026-11-30)
  const hi = await page.evaluate(() => { const e = l3d.ents.find(x => l3d.sel.has(x.id)); l3LayersRender(); return { layer: e.layer, hi: [...l3d.hiLayers], rows: [...document.querySelectorAll('.v3-ly-r.dxsel, .v3-lr-pick.dxsel')].map(r => r.textContent.trim().slice(0, 40)) }; });
  console.log('3D lagermarkering', JSON.stringify(hi)); if (hi.hi.join() !== hi.layer || hi.rows.length !== 1 || !hi.rows[0].includes(hi.layer)) fail('Markerad linjes lager lyfts fram: ' + JSON.stringify(hi));
  await page.evaluate(() => { l3d.sel = new Set(); l3dRebuild(); }); const none = await page.evaluate(() => document.querySelectorAll('.v3-ly-r.dxsel, .v3-lr-pick.dxsel').length); if (none !== 0) fail('Ingen markering = ingen lyft rad: ' + none);
  const lyr = await page.evaluate(() => { l3d.sel = new Set(); l3dRebuild(); const n = l3d.ents.filter(e => !e.del && e.layer === 'MÅTT').length; l3lySelectCad('c1|MÅTT', false); const a = l3d.sel.size; l3lySelectCad('c1|MÅTT', false); return { n, a, b: l3d.sel.size, layers: 0 }; });
  console.log('3D klick på lager', JSON.stringify(lyr)); if (lyr.a !== lyr.n || lyr.n < 1 || lyr.b !== 0) fail('Klick på lagret markerar dess linjer och klick igen släpper: ' + JSON.stringify(lyr));
  // Samma geometri på två lager: översta först, upprepat tryck växlar mellan lagren
  const cy = await page.evaluate(() => {
    const e0 = l3d.ents.find(x => x.pts.length === 3), other = e0.layer === 'AXLAR' ? 'MÅTT' : 'AXLAR'; const dup = { id: l3d.next++, layer: other, color: '#00ff00', pts: e0.pts.map(p => p.slice()), added: true }; l3d.ents.push(dup); l3dRebuild();
    const { r, proj } = l3dScreen(), a = proj(e0.pts[0]), b = proj(e0.pts[1]), ev = { clientX: r.left + (a[0] + b[0]) / 2, clientY: r.top + (a[1] + b[1]) / 2, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {}, stopPropagation() {} };
    l3d.sel = new Set(); const seq = []; for (let i = 0; i < 3; i++) { l3dTap(ev); seq.push(l3dSelEnts().map(x => x.layer).join()); }
    return { seq, cands: l3dHitCands(ev).length, first: e0.layer, other };
  });
  console.log('3D samma ställe', JSON.stringify(cy)); if (cy.cands !== 2 || cy.seq[0] !== cy.other || cy.seq[1] !== cy.first || cy.seq[2] !== cy.other) fail('Upprepat tryck växlar mellan lagren (översta/senaste först): ' + JSON.stringify(cy));
  // Släcka/tända lager under redigeringen: redigeringsnätet byggs om
  const tg = await page.evaluate(async () => { const cnt = () => l3d.mesh.geometry.attributes.position ? l3d.mesh.geometry.attributes.position.count : 0, wait = ms => new Promise(r => setTimeout(r, ms)); l3Render(); await wait(300); const n0 = cnt(); ls('cadl:c1:AXLAR').visible = false; l3Render(); await wait(400); const nOff = cnt(); ls('cadl:c1:AXLAR').visible = true; l3Render(); await wait(400); return { n0, nOff, nOn: cnt() }; });
  console.log('3D släck/tänd', JSON.stringify(tg)); if (!(tg.nOff < tg.n0) || tg.nOn !== tg.n0) fail('Släckt lager försvinner ur redigeringsnätet och kommer tillbaka: ' + JSON.stringify(tg));
  // Färgrutan framför lagret i lagerlistan byter lagrets färg
  const cc = await page.evaluate(async () => { l3s.open.add('cad:c1'); l3LayersRender(); const i = document.querySelector('[data-l3s-col="AXLAR"]') || document.querySelector('[data-lycadcol$="|AXLAR"]'); if (!i) return { err: 'ingen färgruta', n: document.querySelectorAll('.v3-lr-pick').length }; const kind = i.hasAttribute('data-l3s-col') ? 'dot' : 'mlay'; i.value = '#12ab34'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 700)); const rec = cads().find(r => r.id === 'c1'); return { kind, col: cadLayerColor(rec, 'AXLAR', '#ff0000') }; });
  console.log('lagerfärg', JSON.stringify(cc)); if (cc.err || cc.col.toLowerCase() !== '#12ab34') fail('Färgrutan byter lagrets färg: ' + JSON.stringify(cc));
  // Högerklick på en hörnpunkt tar bort den
  const rc = await page.evaluate(() => { const e = l3d.ents.find(x => x.pts.length === 3 && !x.del); l3d.sel = new Set([e.id]); l3dRebuild(); const { r, proj } = l3dScreen(), q = proj(e.pts[1]), n0 = e.pts.length; const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + q[0], clientY: r.top + q[1], button: 2 }); l3.noCtx = false; l3.renderer.domElement.dispatchEvent(ev); window.__rcId = e.id; return { n0, n1: e.pts.length, prevented: ev.defaultPrevented }; });
  console.log('3D högerklick', JSON.stringify(rc)); if (rc.n1 !== rc.n0 - 1 || !rc.prevented) fail('Högerklick på hörnpunkt tar bort den: ' + JSON.stringify(rc));
  await page.evaluate(() => { l3Undo(); }); await page.waitForTimeout(200); { const n = await page.evaluate(() => l3d.ents.find(x => x.id === window.__rcId).pts.length); if (n !== 3) fail('Ångra ger tillbaka hörnpunkten: ' + n); }
  // Fortsätt linje: tryck nära änden och rita vidare -> punkterna läggs till på samma linje
  const ct = await page.evaluate(() => {
    const e = l3d.ents.find(x => x.id === window.__rcId), n0 = e.pts.length, last = e.pts[n0 - 1], { r, proj } = l3dScreen(), q = proj(last), nEnts = l3d.ents.filter(x => !x.del).length;
    l3dStartDraw(false, true); const mk = (x, y) => ({ clientX: r.left + x, clientY: r.top + y, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, button: 0, preventDefault() {}, stopPropagation() {} });
    l3dTap(mk(q[0] + 2, q[1] - 1)); const started = !!(l3d.draw && l3d.draw.cont && l3d.draw.cont.en && l3d.draw.cont.en.id === e.id);
    l3dTap(mk(q[0] + 60, q[1] + 20)); l3dTap(mk(q[0] + 110, q[1] + 10)); l3dFinishLine(); l3dStopDraw();
    return { started, n0, n1: e.pts.length, same: nEnts === l3d.ents.filter(x => !x.del).length, first: JSON.stringify(e.pts[n0 - 1]) === JSON.stringify(last) };
  });
  console.log('3D fortsätt', JSON.stringify(ct)); if (!ct.started || ct.n1 !== ct.n0 + 2 || !ct.same || !ct.first) fail('Fortsätt linje lägger till punkter på samma linje: ' + JSON.stringify(ct));
  await page.evaluate(() => { l3Undo(); }); await page.waitForTimeout(200); { const n = await page.evaluate(() => l3d.ents.find(x => x.id === window.__rcId).pts.length); if (n !== 3) fail('Ångra fortsätt linje: ' + n); }
  // + mitt på markerade linjer: tryck lägger till en hörnpunkt
  await page.evaluate(() => { const e = l3d.ents.find(x => x.id === window.__rcId); l3d.sel = new Set([e.id]); l3.tool = 'select'; l3dRebuild(); l3Render(); });
  await page.waitForFunction(() => document.querySelectorAll('.v3-mplus').length >= 1, null, { timeout: 4000 }).catch(() => fail('+ visas mitt på markerad DXF-linje'));
  const pl = await page.evaluate(() => { const n0 = l3d.ents.find(x => x.id === window.__rcId).pts.length, k = document.querySelectorAll('.v3-mplus').length; document.querySelectorAll('.v3-mplus')[0].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return { n0, k, n1: l3d.ents.find(x => x.id === window.__rcId).pts.length }; });
  console.log('3D plus', JSON.stringify(pl)); if (pl.n1 !== pl.n0 + 1) fail('+ lägger till en hörnpunkt: ' + JSON.stringify(pl));
  await page.evaluate(() => { l3Undo(); }); await page.waitForTimeout(200); { const n = await page.evaluate(() => l3d.ents.find(x => x.id === window.__rcId).pts.length); if (n !== 3) fail('Ångra + : ' + n); }
  // Lås 2D: planvy uppifrån, ingen rotation; läses upp igen
  const lk = await page.evaluate(() => { l3dLock2d(true); const a = { ortho: l3.camera.isOrthographicCamera, rot: l3.orbit.enableRotate, down: l3.camera.position.z > l3.orbit.target.z + 10 }; l3dLock2d(false); return { ...a, rotAfter: l3.orbit.enableRotate }; });
  console.log('lås 2D', JSON.stringify(lk)); if (!lk.ortho || lk.rot || !lk.down || !lk.rotAfter) fail('Lås 2D: ' + JSON.stringify(lk));
  // Ladda ner redigerad DXF till datorn
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.evaluate(() => l3dDownload())]); const fs2 = require('fs'), pth = await dl.path(), txt = fs2.readFileSync(pth, 'latin1');
    console.log('3D nedladdning', dl.suggestedFilename(), txt.length); if (!/AXLAR/.test(txt) || !/POLYLINE|LWPOLYLINE/.test(txt) || !/EOF/.test(txt)) fail('Nedladdad DXF innehåller linjerna och lagren'); }
  // släckta lager förblir släckta i exporten (negativt färgnummer i LAYER-tabellen)
  { await page.evaluate(() => { ls('cadl:c1:AXLAR').visible = false; }); const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.evaluate(() => l3dDownload())]); const tx = require('fs').readFileSync(await dl2.path(), 'latin1'); const m = /LAYER\r?\n2\r?\nAXLAR\r?\n70\r?\n0\r?\n62\r?\n(-?\d+)/.exec(tx), m2 = /LAYER\r?\n2\r?\nM.TT\r?\n70\r?\n0\r?\n62\r?\n(-?\d+)/.exec(tx); console.log('3D lager av/på i fil', JSON.stringify([m && m[1], m2 && m2[1]])); if (!m || Number(m[1]) >= 0 || !m2 || Number(m2[1]) <= 0) fail('Släckt lager är släckt i exporterad DXF, tänt lager tänt'); await page.evaluate(() => { ls('cadl:c1:AXLAR').visible = true; }); }
  // Tydligt redigeringsläge: märkning och ram medan man redigerar, borta när man lämnar
  const bn = await page.evaluate(async () => { const st0 = (document.querySelector('#v3DxBanner .st') || {}).textContent; l3d.dirty = true; l3dRebuild(); const st1 = (document.querySelector('#v3DxBanner .st') || {}).textContent; const on = { st0, st1, banner: !!document.getElementById('v3DxBanner'), frame: document.getElementById('v3Canvas').classList.contains('v3-dxedit'), txt: (document.getElementById('v3DxBanner') || {}).textContent || '' }; await l3dEnd(true); return { on, off: { banner: !!document.getElementById('v3DxBanner'), frame: document.getElementById('v3Canvas').classList.contains('v3-dxedit') } }; });
  console.log('3D redigeringsläge', JSON.stringify(bn)); if (!/Osparade/.test(bn.on.st1 || '') || !bn.on.banner || !bn.on.frame || !/REDIGERAR DXF/.test(bn.on.txt) || bn.off.banner || bn.off.frame) fail('Tydlig märkning av redigeringsläget: ' + JSON.stringify(bn));
  await browser.close(); server.close(); console.log('OK test_lagesplan_3ddxfhi');
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
