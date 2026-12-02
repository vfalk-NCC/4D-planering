// Redigera DXF-linjer i lägesplanen (Victor 2026-11-05): markera, ändra längd, flytta, vrid, ta bort, ångra och spara som ny DXF.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9037;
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
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: /pako/.test(r.request().url()) ? `window.pako = { gzip: s => new TextEncoder().encode(String(s)), ungzip: (u, o) => new TextDecoder().decode(u) };` : PDFJS }));
  const gh = new Map();
  await page.route('https://api.github.com/**', r => {
    const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
    if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
    const body = JSON.parse(req.postData()); gh.set(f, Buffer.from(body.content, 'base64').toString());
    if (/ifc_groups\.json$/.test(f)) page.evaluate(t => { window.__gsaved = JSON.parse(t); }, gh.get(f)).catch(() => {});
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
  });
  await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
  await page.evaluate(async () => {
    plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
    pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
    renderPlanSelect(); await openPlan('A');
    const rec = { id: 'c1', type: 'cad', name: 'Utsättning', path: 'x', colorMode: 'orig', weight: 1, layers: [{ name: 'AXLAR', color: '#ff0000', n: 1 }, { name: 'MÅTT', color: '#0000ff', n: 1 }], stats: { lines: 2, texts: 0, kb: 1 } };
    siteItems.push(rec); ls('cad:c1').visible = true;
    cadGeom.set('c1', buildCadGeom({ origin: [6512350, 150120], groups: [{ l: 0, c: '#ff0000', p: [[0, 0, 10000, 0, 10000, 5000], [5000, -2000, 5000, 2000]], t: [] }, { l: 1, c: '#0000ff', p: [[0, 1000, 2000, 1000]], t: [] }] }));
    Object.defineProperty(window, 'opener', { value: { closed: false }, configurable: true, writable: true });
    window.__up = []; askOpener = async (type, extra) => { if (type === 'tcUpload') { window.__up.push([extra.folder, extra.files[0].name]); window.__upText = await extra.files[0].text(); return { uploaded: 1, folder: extra.folder }; } return {}; };
    renderCadSettings(); view.scale = 1; view.tx = 0; view.ty = 0; view.rot = 0; applyView();
  });
  await page.evaluate(() => { document.getElementById('cadSettings').classList.remove('hidden'); });
  const scr = (x, y) => page.evaluate(([x, y]) => { const p = mToPx([x, y]), s = stageToScreen(p), r = document.getElementById('viewport').getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, [x, y]);
  await page.evaluate(() => { const p = mToPx([6512355, 150122]); view.scale = 1; view.tx = 473 - p[0]; view.ty = 425 - p[1]; applyView(); });
  await page.evaluate(() => cdeStart('c1')); await page.waitForSelector('#cdeBar');
  const st0 = await page.evaluate(() => ({ n: cde.ents.length, hidden: cdeActive() === 'c1' }));
  if (st0.n !== 3 || !st0.hidden) fail('Redigeringen ska läsa in två linjer: ' + JSON.stringify(st0));
  { const cu = await page.evaluate(() => getComputedStyle(document.getElementById('viewport')).cursor); if (cu !== 'default') fail('Pil (inte hand) i redigeringsläget: ' + cu); }
  { const on = await page.evaluate(() => ({ cls: document.body.classList.contains('cde-on'), bar: document.getElementById('cdeBar').textContent, after: getComputedStyle(document.getElementById('viewport'), '::after').borderTopWidth })); if (!on.cls || !/DXF-redigering/i.test(on.bar) || on.after !== '4px') fail('Tydlig märkning av redigeringsläget (2D): ' + JSON.stringify(on)); }
  // 1) Markera den korta linjen (mått, 2 m) med ett klick
  const [mx, my] = await scr(6512351, 150121);
  await page.mouse.click(mx, my); await page.waitForTimeout(100);
  const s1 = await page.evaluate(() => ({ sel: [...cde.sel], len: document.getElementById('cdeLen').value, info: document.getElementById('cdeInfo').textContent }));
  if (s1.sel.length !== 1 || s1.len !== '2' || !/1 linje/.test(s1.info)) fail('Klick ska markera linjen: ' + JSON.stringify(s1));
  // 2) Ändra längd till 5 m med Start still
  await page.fill('#cdeLen', '5'); await page.click('#cdeLenGo'); await page.waitForTimeout(80);
  let L = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return { len: cdeLen(e.pts), x0: e.pts[0][0], x1: e.pts[1][0] }; });
  if (Math.abs(L.len - 5) > 1e-3 || Math.abs(L.x0 - 6512350) > 1e-3 || Math.abs(L.x1 - 6512355) > 1e-3) fail('Längden ska bli 5 m med start still: ' + JSON.stringify(L));
  // slut still
  await page.selectOption('#cdeAnc', 'end'); await page.fill('#cdeLen', '3'); await page.click('#cdeLenGo');
  L = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return { len: cdeLen(e.pts), x0: e.pts[0][0], x1: e.pts[1][0] }; });
  if (Math.abs(L.len - 3) > 1e-3 || Math.abs(L.x1 - 6512355) > 1e-3 || Math.abs(L.x0 - 6512352) > 1e-3) fail('Slut still: ' + JSON.stringify(L));
  // förläng +1 med mitten still
  await page.selectOption('#cdeAnc', 'mid'); await page.fill('#cdeGrow', '1'); await page.click('#cdeGrowGo');
  L = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return { len: cdeLen(e.pts), x0: e.pts[0][0], x1: e.pts[1][0] }; });
  if (Math.abs(L.len - 4) > 1e-3 || Math.abs((L.x0 + L.x1) / 2 - 6512353.5) > 1e-3) fail('Förläng med mitten still: ' + JSON.stringify(L));
  // 3) Ångra / gör om
  await page.click('#cdeUndo'); await page.click('#cdeUndo'); await page.click('#cdeUndo');
  L = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return cdeLen(e.pts); }); if (Math.abs(L - 2) > 1e-3) fail('Ångra ska ge tillbaka 2 m: ' + L);
  await page.click('#cdeRedo'); L = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return cdeLen(e.pts); }); if (Math.abs(L - 5) > 1e-3) fail('Gör om ska ge 5 m: ' + L);
  // 4) Flytta med piltangent och dX/dY, vrid
  await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  const x0 = await page.evaluate(() => cde.ents.find(x => cde.sel.has(x.id)).pts[0][0]);
  await page.keyboard.press('ArrowRight'); const x1 = await page.evaluate(() => cde.ents.find(x => cde.sel.has(x.id)).pts[0][0]); if (Math.abs(x1 - x0 - 0.1) > 1e-6) fail('Piltangent flyttar 0,1 m: ' + (x1 - x0));
  await page.fill('#cdeDx', '2'); await page.fill('#cdeDy', '-1'); await page.click('#cdeMove'); const y1 = await page.evaluate(() => cde.ents.find(x => cde.sel.has(x.id)).pts[0]); if (Math.abs(y1[0] - (x1 + 2)) > 1e-6 || Math.abs(y1[1] - (150121 - 1)) > 1e-6) fail('dX/dY: ' + JSON.stringify(y1));
  await page.fill('#cdeRot', '90'); await page.click('#cdeRotGo'); const rot = await page.evaluate(() => { const e = cde.ents.find(x => cde.sel.has(x.id)); return { dx: e.pts[1][0] - e.pts[0][0], dy: e.pts[1][1] - e.pts[0][1] }; }); if (Math.abs(rot.dx) > 1e-3 || Math.abs(rot.dy - 5) > 1e-3) fail('Vrid 90°: ' + JSON.stringify(rot));
  // 5) Ruta: höger → vänster markerar allt som nuddas; Delete tar bort
  const [a1, a2] = await scr(6512340, 150115), [b1, b2] = await scr(6512362, 150128);
  await page.mouse.move(b1, b2); await page.mouse.down(); await page.mouse.move((a1 + b1) / 2, (a2 + b2) / 2, { steps: 4 }); await page.mouse.move(a1, a2, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100);
  const sel2 = await page.evaluate(() => cde.sel.size); if (sel2 < 1) fail('Rutan ska markera linjer: ' + sel2);
  await page.keyboard.press('Delete'); const alive = await page.evaluate(() => cde.ents.filter(e => !e.del).length); if (alive >= 3) fail('Delete ska ta bort markerade: ' + alive);
  await page.keyboard.press('Control+z'); const back = await page.evaluate(() => cde.ents.filter(e => !e.del).length); if (back !== 3) fail('Ctrl+Z ska ta tillbaka: ' + back);
  console.log('OK: markera, ändra längd (start/mitt/slut), förläng, flytta, vrid, ruta, ta bort och ångra');
  // 5b) Trimma: tryck på den del av linjen som ska bort (mellan närmaste skärningar)
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
  const n0t = await page.evaluate(() => cde.ents.filter(e => !e.del).length);
  await page.click('#cdeTrim'); const [tx, ty] = await scr(6512352, 150120);
  await page.mouse.move(tx, ty); await page.waitForTimeout(80);
  const prev = await page.evaluate(() => !!(cde.trimPrev && cde.trimPrev.length >= 2)); if (!prev) fail('Trimma ska förhandsvisa delen som tas bort');
  await page.mouse.click(tx, ty); await page.waitForTimeout(100);
  const tr = await page.evaluate(() => { const alive = cde.ents.filter(e => !e.del); const long = alive.find(e => e.pts.length === 3 && e.layer === 'AXLAR'); return { n: alive.length, start: long && long.pts[0], len: long && cdeLen(long.pts) }; });
  if (tr.n !== n0t || !tr.start || Math.abs(tr.start[0] - 6512354.6) > 1e-3 || Math.abs(tr.start[1] - 150120) > 1e-3 || Math.abs(tr.len - 10.4) > 1e-3) fail('Trimma bort den vänstra delen fram till närmaste skärning (354,6): ' + JSON.stringify(tr));
  // mitt-trim: dela en linje mellan två skärningar → två delar
  await page.evaluate(() => { cde.ents.push({ id: cde.next++, layer: 'AXLAR', color: '#ff0000', pts: [[6512358, 150118], [6512358, 150122]] }); cde.ver++; });
  const [t2x, t2y] = await scr(6512356.5, 150120); await page.mouse.click(t2x, t2y); await page.waitForTimeout(100);
  const tr2 = await page.evaluate(() => cde.ents.filter(e => !e.del && e.layer === 'AXLAR').map(e => [Math.round(e.pts[0][0] * 100) / 100, Math.round(e.pts[e.pts.length - 1][0] * 100) / 100, e.pts.length]));
  if (tr2.length !== 4 || !tr2.some(x => x[0] === 6512354.6 && x[1] === 6512355) || !tr2.some(x => x[0] === 6512358 && x[1] === 6512360)) fail('Trimma mellan två skärningar (355–358 bort): ' + JSON.stringify(tr2));
  await page.click('#cdeUndo'); await page.click('#cdeUndo');
  const tr3 = await page.evaluate(() => cde.ents.filter(e => !e.del).length); if (tr3 !== n0t + 1) fail('Ångra trimningen ska ge tillbaka linjerna: ' + tr3 + ' vs ' + (n0t + 1));
  await page.keyboard.press('Escape'); if (await page.evaluate(() => cde.tool)) fail('Esc ska avsluta trimverktyget');
  console.log('OK: trimma (förhandsvisning, bort fram till skärning, mellan skärningar, ångra)', JSON.stringify(tr2));
  // 5c) Extend: dra ut en ände till närmaste linje
  await page.evaluate(() => { cde.ents.push({ id: cde.next++, layer: 'AXLAR', color: '#ff0000', pts: [[6512340, 150110], [6512342, 150110]] }, { id: cde.next++, layer: 'AXLAR', color: '#ff0000', pts: [[6512346, 150107], [6512346, 150113]] }); cde.ver++; cde.tool = null; cdeBarSync(); });
  await page.evaluate(() => { const p = mToPx([6512343, 150110]); view.scale = 1; view.tx = 473 - p[0]; view.ty = 425 - p[1]; applyView(); });
  await page.click('#cdeExt'); const [ex1, ey1] = await scr(6512341.8, 150110);
  await page.mouse.move(ex1, ey1); await page.waitForTimeout(80);
  if (!(await page.evaluate(() => !!(cde.trimPrev && cde.trimPrev.length === 2)))) fail('Extend ska förhandsvisa förlängningen');
  await page.mouse.click(ex1, ey1); await page.waitForTimeout(100);
  const xt = await page.evaluate(() => { const e = cde.ents.find(x => !x.del && x.pts.length === 2 && Math.abs(x.pts[0][1] - 150110) < 1e-6 && x.pts[0][0] === 6512340); return e && e.pts[1].slice(); });
  if (!xt || Math.abs(xt[0] - 6512346) > 1e-3 || Math.abs(xt[1] - 150110) > 1e-3) fail('Extend ska dra änden till närmaste linje (6512346): ' + JSON.stringify(xt));
  await page.click('#cdeUndo'); const xu = await page.evaluate(() => cde.ents.find(x => !x.del && x.pts.length === 2 && x.pts[0][0] === 6512340 && Math.abs(x.pts[0][1] - 150110) < 1e-6).pts[1][0]); if (xu !== 6512342) fail('Ångra Extend: ' + xu);
  const [ex2, ey2] = await scr(6512340.2, 150110); await page.mouse.click(ex2, ey2); await page.waitForTimeout(80);
  const nx = await page.evaluate(() => cde.ents.find(x => !x.del && x.pts.length === 2 && Math.abs(x.pts[1][1] - 150110) < 1e-6 && x.pts[1][0] === 6512342).pts[0][0]); if (nx !== 6512340) fail('Start-änden har ingen linje att nå – ska vara oförändrad: ' + nx);
  await page.keyboard.press('Escape'); await page.evaluate(() => { cde.ents = cde.ents.filter(e => !(e.pts.length === 2 && (e.pts[0][0] === 6512346 || (e.pts[0][0] === 6512340 && Math.abs(e.pts[0][1] - 150110) < 1e-6)))); cde.ver++; cde.undo = []; cde.redo = []; cdeRefresh(); });
  await page.evaluate(() => { const p = mToPx([6512355, 150122]); view.scale = 1; view.tx = 473 - p[0]; view.ty = 425 - p[1]; applyView(); });
  console.log('OK: extend (förhandsvisning, till närmaste linje, ångra, ingen linje = oförändrad)');
  // 5d) Lagermarkering, byt lager, kopiera och rita linje (Victor 2026-11-30)
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); renderLayerPanel(); });
  await page.evaluate(() => { const e = cde.ents.find(x => !x.del && x.layer === 'MÅTT'); cde.sel = new Set([e.id]); cdeRefresh(); });
  const hi = await page.evaluate(() => ({ n: cde.hiLayers.size, rows: [...document.querySelectorAll('.layer-row.cde-hi')].map(r => r.dataset.layer) }));
  console.log('lagermarkering', JSON.stringify(hi)); if (hi.n !== 1 || hi.rows.length !== 1 || !/:MÅTT$/.test(hi.rows[0])) fail('Markerad linjes lager lyfts fram i lagerlistan: ' + JSON.stringify(hi));
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); if ((await page.evaluate(() => document.querySelectorAll('.layer-row.cde-hi').length)) !== 0) fail('Ingen markering = ingen lyft rad');
  await page.evaluate(() => { const e = cde.ents.find(x => !x.del && x.layer === 'MÅTT'); cde.sel = new Set([e.id]); cdeRefresh(); window.__eid = e.id; });
  await page.selectOption('#cdeLayer', 'AXLAR'); await page.waitForTimeout(80);
  const bl = await page.evaluate(() => { const e = cde.ents.find(x => x.id === window.__eid); return { layer: e.layer, col: e.color, hi: [...cde.hiLayers] }; });
  if (bl.layer !== 'AXLAR' || bl.col !== '#ff0000' || !/:AXLAR$/.test(bl.hi[0] || '')) fail('Byt lager: ' + JSON.stringify(bl));
  await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.find(x => x.id === window.__eid).layer)) !== 'MÅTT') fail('Ångra byt lager');
  const nC = await page.evaluate(() => cde.ents.filter(e => !e.del).length);
  await page.fill('#cdeDx', '3'); await page.fill('#cdeDy', '0'); await page.click('#cdeCopy'); await page.waitForTimeout(80);
  const cp = await page.evaluate(() => { const e = cde.ents.find(x => x.id === window.__eid), sel = cdeSelEnts(); return { n: cde.ents.filter(x => !x.del).length, same: sel.length === 1 && sel[0].id !== window.__eid, dx: sel[0] && sel[0].pts[0][0] - e.pts[0][0], layer: sel[0] && sel[0].layer }; });
  if (cp.n !== nC + 1 || !cp.same || Math.abs(cp.dx - 3) > 1e-6 || cp.layer !== 'MÅTT') fail('Kopiera: ' + JSON.stringify(cp));
  await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.filter(x => !x.del).length)) !== nC) fail('Ångra kopiera');
  // rita linje med tre klick, Enter avslutar; hamnar på valt lager
  await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); await page.selectOption('#cdeLayer', 'AXLAR');
  await page.click('#cdeDraw'); for (const [x, y] of [[6512348, 150116], [6512352, 150116], [6512352, 150119]]) { const [px, py] = await scr(x, y); await page.mouse.click(px, py); await page.waitForTimeout(60); }
  const dp = await page.evaluate(() => (cde.drawPts || []).length); if (dp !== 3) fail('Tre klick ger tre punkter i ritverktyget: ' + dp);
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  const dl = await page.evaluate(() => { const e = cde.ents[cde.ents.length - 1]; return { n: cde.ents.filter(x => !x.del).length, pts: e.pts.length, layer: e.layer, col: e.color, sel: cde.sel.has(e.id) }; });
  if (dl.n !== nC + 1 || dl.pts !== 3 || dl.layer !== 'AXLAR' || !dl.sel) fail('Rita linje: ' + JSON.stringify(dl));
  await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.filter(x => !x.del).length)) !== nC) fail('Ångra ritad linje');
  await page.keyboard.press('Escape'); if (await page.evaluate(() => cde.tool)) fail('Esc avslutar ritverktyget');
  console.log('OK: lagermarkering, byt lager, kopiera och rita linje');
  // Klick på lagret i listan markerar lagrets linjer (och klick igen släpper)
  await page.evaluate(() => { cde.sel = new Set(); layerState['cadopen:c1'] = true; renderLayerPanel(); cdeRefresh(); });
  await page.click('.layer-row[data-layer="cadl:c1:AXLAR"] .ln'); await page.waitForTimeout(80);
  const ls1 = await page.evaluate(() => ({ n: cde.sel.size, layers: [...new Set(cdeSelEnts().map(e => e.layer))].join(), all: cde.ents.filter(e => !e.del && e.layer === 'AXLAR').length }));
  if (ls1.n !== ls1.all || ls1.layers !== 'AXLAR' || ls1.n < 1) fail('Klick på lagret markerar dess linjer: ' + JSON.stringify(ls1));
  await page.click('.layer-row[data-layer="cadl:c1:MÅTT"] .ln', { modifiers: ['Shift'] }); await page.waitForTimeout(80);
  const ls2 = await page.evaluate(() => [...new Set(cdeSelEnts().map(e => e.layer))].sort().join()); if (ls2 !== 'AXLAR,MÅTT') fail('Skift lägger till lagret: ' + ls2);
  await page.click('.layer-row[data-layer="cadl:c1:AXLAR"] .ln', { modifiers: ['Shift'] }); await page.waitForTimeout(80);
  const ls3 = await page.evaluate(() => [...new Set(cdeSelEnts().map(e => e.layer))].join()); if (ls3 !== 'MÅTT') fail('Skift + klick igen tar bort lagret: ' + ls3);
  await page.click('.layer-row[data-layer="cadl:c1:MÅTT"] .ln'); await page.waitForTimeout(80);
  if ((await page.evaluate(() => cde.sel.size)) !== 0) fail('Klick igen på ensamt markerat lager släpper det');
  console.log('OK: klick på lager markerar lagrets linjer');
  // Samma geometri på två lager: översta först, klick igen växlar
  await page.evaluate(() => { cde.sel = new Set(); const e0 = cde.ents.find(x => !x.del && x.pts.length >= 2); window.__e0 = e0.id; const other = e0.layer === 'AXLAR' ? 'MÅTT' : 'AXLAR'; window.__other = other; const dup = { id: cde.next++, layer: other, color: '#00ff00', pts: e0.pts.map(p => p.slice()) }; window.__dup = dup.id; cde.ents.push(dup); cde.ver++; cdeRefresh(); });
  const [cx1, cy1] = await page.evaluate(() => { const e0 = cde.ents.find(x => x.id === window.__e0), m = [e0.pts[0][0] + (e0.pts[1][0] - e0.pts[0][0]) * 0.3, e0.pts[0][1] + (e0.pts[1][1] - e0.pts[0][1]) * 0.3]; return m; }).then(m => scr(m[0], m[1]));
  const seqs = []; for (let i = 0; i < 6; i++) { await page.mouse.click(cx1, cy1); await page.waitForTimeout(80); seqs.push(await page.evaluate(() => ({ l: cdeSelEnts().map(x => x.id + ':' + x.layer).join(), n: cde.cyc ? cde.cyc.ids.length : 1 }))); }
  const N = seqs[0].n, o2 = await page.evaluate(() => window.__other), dupId = await page.evaluate(() => window.__dup);
  if (N < 2 || seqs[0].l !== dupId + ':' + o2 || new Set(seqs.slice(0, N).map(x => x.l)).size !== N || seqs[N].l !== seqs[0].l) fail('Klick på samma ställe växlar mellan linjerna (översta först, varv på ' + N + '): ' + JSON.stringify(seqs));
  await page.evaluate(() => { cde.ents = cde.ents.filter(x => x.id !== window.__dup); cde.sel = new Set(); cde.ver++; cdeRefresh(); });
  console.log('OK: flera lager på samma ställe växlas', N);
  // Släcka/tända lager under redigeringen: banorna byggs om
  { const r = await page.evaluate(() => { const n0 = [...cdeBuildPaths().keys()].length; ls('cadl:c1:AXLAR').visible = false; const off = [...cdeBuildPaths().keys()]; ls('cadl:c1:AXLAR').visible = true; const on = [...cdeBuildPaths().keys()].length; return { n0, off: off.length, on }; });
    console.log('släck/tänd', JSON.stringify(r)); if (r.off >= r.n0 || r.on !== r.n0) fail('Släckt lager ritas inte, tänt ritas igen: ' + JSON.stringify(r)); }
  // Direkt vid klick i bocken (ingen extra tryckning i bilden)
  { await page.evaluate(() => { layerState['cadopen:c1'] = true; renderLayerPanel(); cde.paths = null; cdeBuildPaths(); window.__k0 = cdeBuildPaths().size; });
    await page.click('.layer-row[data-layer="cadl:c1:AXLAR"] input.lr-vis'); await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({ k0: window.__k0, k1: [...cdeBuildPaths().keys()].length, pv: cde.pathSig })); if (r.k1 >= r.k0) fail('Släckt lager ritas bort direkt vid klick i bocken: ' + JSON.stringify(r));
    await page.click('.layer-row[data-layer="cadl:c1:AXLAR"] input.lr-vis'); await page.waitForTimeout(250);
    const r2 = await page.evaluate(() => [...cdeBuildPaths().keys()].length); if (r2 !== r.k0) fail('Tänt lager ritas direkt vid klick: ' + r2 + ' vs ' + r.k0); }
  // Linjer utanför PDF-sidan klipps inte: redigeringsritningen har en egen duk över hela synliga ytan
  { const r = await page.evaluate(async () => {
      const st = [[-300, 200], [-200, 200]].map(p => cdeToModel(p)); cde.ents.push({ id: cde.next++, layer: 'AXLAR', color: '#ff0000', pts: st }); cde.ver++; window.__outId = cde.ents[cde.ents.length - 1].id;
      window.__vt = [view.tx, view.ty]; view.scale = 1; view.tx = 473 + 250; view.ty = 425 - 200; applyView(); await new Promise(r => setTimeout(r, 200)); cdeRenderCanvas(); await new Promise(r => setTimeout(r, 100));
      const c = document.getElementById('cdeCanvas'); if (!c) return { err: 'ingen duk' };
      const [x0, y0] = visibleStageBox(), s = view.scale * (window.devicePixelRatio || 1), px = Math.round((-250 - x0) * s), py = Math.round((200 - y0) * s), d = c.getContext('2d').getImageData(Math.max(0, px - 2), Math.max(0, py - 3), 5, 7).data; let a = 0; for (let i = 3; i < d.length; i += 4) a = Math.max(a, d[i]);
      const pc = document.getElementById('pdfCanvas'); return { alpha: a, outsidePdf: -250 < 0, cw: c.width, pdfW: pc.width, px, py };
    });
    console.log('utanför PDF-sidan', JSON.stringify(r)); if (r.err || !(r.alpha > 0)) fail('Linjer utanför PDF-sidan ritas (inte klippta): ' + JSON.stringify(r));
    await page.evaluate(() => { cde.ents = cde.ents.filter(e => e.id !== window.__outId); cde.ver++; view.tx = window.__vt[0]; view.ty = window.__vt[1]; applyView(); cdeRefresh(); }); }
  // Texter går att markera (klick och ruta), flytta, vrida, byta lager, ta bort och ångra
  { await page.evaluate(() => { cde.sel = new Set(); const t = cdeMkText({ id: 't' + cde.next++, layer: 'AXLAR', color: '#ff0000', x: 6512356, y: 150119.5, h: 1, rot: 30, s: 'FG +415,00', al: 'lb' }); cde.texts.push(t); window.__tid = t.id; cde.ver++; cdeRefresh(); });
    const ctr = await page.evaluate(() => { const t = cde.texts.find(x => x.id === window.__tid), Q = cdeTextQuad(t); return [Q.reduce((a, q) => a + q[0], 0) / 4, Q.reduce((a, q) => a + q[1], 0) / 4]; });
    const [tx0, ty0] = await scr(ctr[0], ctr[1]); await page.mouse.click(tx0, ty0); await page.waitForTimeout(80);
    const c1 = await page.evaluate(() => ({ sel: [...cde.sel], tid: window.__tid, info: document.getElementById('cdeInfo').textContent })); if (c1.sel.join() !== c1.tid || !/text/.test(c1.info)) fail('Klick på en text markerar den: ' + JSON.stringify(c1));
    await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); });
    await page.evaluate(() => { view.tx -= 260; applyView(); renderCad(); renderZones(); }); await page.waitForTimeout(100);   // panelen till höger tar plats: flytta ritningen så rutan ryms
    const q0 = await page.evaluate(() => { const Q = cdeTextQuad(cde.texts.find(x => x.id === window.__tid)); return Q.map(q => q.slice()); }); const xs = q0.map(q => q[0]), ys = q0.map(q => q[1]);
    const [bx0, by0] = await scr(Math.min(...xs) - 0.5, Math.max(...ys) + 0.5), [bx1, by1] = await scr(Math.max(...xs) + 0.5, Math.min(...ys) - 0.5);
    await page.mouse.move(bx0, by0); await page.mouse.down(); await page.mouse.move((bx0 + bx1) / 2, (by0 + by1) / 2, { steps: 3 }); await page.mouse.move(bx1, by1, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(100);
    const c2 = await page.evaluate(() => ({ sel: [...cde.sel], tid: window.__tid })); if (!c2.sel.includes(c2.tid)) fail('Ruta över en text markerar den: ' + JSON.stringify(c2));
    await page.evaluate(() => { cde.sel = new Set([window.__tid]); cdeRefresh(); }); await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
    await page.keyboard.press('ArrowRight'); const mx1 = await page.evaluate(() => cde.texts.find(x => x.id === window.__tid).x); if (Math.abs(mx1 - 6512356.1) > 1e-6) fail('Piltangent flyttar markerad text 0,1 m: ' + mx1);
    await page.fill('#cdeRot', '90'); await page.click('#cdeRotGo'); const rt = await page.evaluate(() => cde.texts.find(x => x.id === window.__tid).rot); if (Math.abs(rt - 120) > 1e-6) fail('Vrid ändrar textens vinkel: ' + rt);
    await page.keyboard.press('Delete'); if (!(await page.evaluate(() => cde.texts.find(x => x.id === window.__tid).del))) fail('Delete tar bort texten');
    await page.keyboard.press('Control+z'); if (await page.evaluate(() => cde.texts.find(x => x.id === window.__tid).del)) fail('Ångra tar tillbaka texten');
    await page.evaluate(() => { const i = cde.texts.findIndex(x => x.id === window.__tid); cde.texts.splice(i, 1); cde.sel = new Set(); cde.undo = []; cde.redo = []; cde.ver++; cdeRefresh(); });
  { // Många texter: träff ska gå snabbt och vara exakt (minsta rutan under pekaren vinner, närmaste kant annars)
    const r = await page.evaluate(() => {
      const base = [6512300, 150100], hh = 1;
      for (let i = 0; i < 4000; i++) cde.texts.push(cdeMkText({ id: 'tp' + i, layer: 'AXLAR', color: '#ff0000', x: base[0] + (i % 80) * 6, y: base[1] + Math.floor(i / 80) * 4, h: hh, rot: 0, s: 'TXT ' + i, al: 'lb' }));
      cde.ver++;
      const t0 = performance.now(); let hit = null; for (let k = 0; k < 20; k++) hit = cdeTextHit([base[0] + 12 + 0.3, base[1] + 8 + 0.4]); const ms = (performance.now() - t0) / 20;
      const t1 = performance.now(); let hit2 = null; for (let k = 0; k < 20; k++) hit2 = cdeTextHit([base[0] + 12 + 0.3, base[1] + 8 + 0.4]); const ms2 = (performance.now() - t1) / 20;
      // stor text med liten text ovanpå: den lilla ska väljas
      cde.texts.push(cdeMkText({ id: 'big', layer: 'AXLAR', color: '#f00', x: base[0] + 1000, y: base[1], h: 8, rot: 0, s: 'STOR RUBRIK', al: 'lb' }), cdeMkText({ id: 'small', layer: 'AXLAR', color: '#f00', x: base[0] + 1002, y: base[1] + 2, h: 1, rot: 0, s: 'liten', al: 'lb' }));
      const both = cdeTextHit([base[0] + 1002.5, base[1] + 2.5]);
      cde.texts = cde.texts.filter(t => !/^tp\d+$|^big$|^small$/.test(t.id)); cde.ver++;
      return { id: hit && hit.id, ms, ms2, both: both && both.id };
    });
    if (r.id !== 'tp' + (2 + 80 * 2) || r.both !== 'small' || r.ms2 > 5) fail('Textträff (många texter): ' + JSON.stringify(r));
    console.log('OK: textträff med 4000 texter ' + r.ms.toFixed(2) + ' ms (cachad ' + r.ms2.toFixed(2) + ' ms), minsta rutan väljs', JSON.stringify(r));
  }
    console.log('OK: texter markeras (klick, ruta), flyttas, vrids, tas bort och ångras'); }
  // Lagrets färg i listan byter färg på linjerna i redigeringsvyn direkt
  { const r = await page.evaluate(async () => { const before = [...cdeBuildPaths().keys()]; await setCadColor('AXLAR', '#12ab34'); await new Promise(r => setTimeout(r, 300)); const after = [...cdeBuildPaths().keys()]; await setCadColor('AXLAR', null); return { before, after }; });
    console.log('lagerfärg 2D', JSON.stringify(r)); if (!r.after.includes('#12ab34') || r.before.includes('#12ab34')) fail('Ny lagerfärg syns direkt i redigeringsvyn: ' + JSON.stringify(r)); }
  // Högerklick på en hörnpunkt tar bort den; Fortsätt lägger till punkter på samma linje
  { await page.evaluate(() => { const e = cde.ents.find(x => !x.del && x.pts.length === 3); window.__e3 = e.id; cde.sel = new Set([e.id]); cdeRefresh(); });
    const vp = await page.evaluate(() => cde.ents.find(x => x.id === window.__e3).pts[1].slice()); const [vx, vy] = await scr(vp[0], vp[1]);
    const rcr = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y), ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }); el.dispatchEvent(ev); return { n: cde.ents.find(q => q.id === window.__e3).pts.length, prevented: ev.defaultPrevented }; }, [vx, vy]);
    if (rcr.n !== 2 || !rcr.prevented) fail('Högerklick på hörnpunkt tar bort den (2D): ' + JSON.stringify(rcr));
    await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.find(q => q.id === window.__e3).pts.length)) !== 3) fail('Ångra högerklick (2D)');
    const last = await page.evaluate(() => cde.ents.find(x => x.id === window.__e3).pts[2].slice()); const [lx, ly] = await scr(last[0], last[1]), [nx, ny] = await scr(last[0] + 3, last[1] + 1), [mx2, my2] = await scr(last[0] + 5, last[1] + 3);
    await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); }); await page.click('#cdeCont');
    await page.mouse.click(lx + 2, ly + 1); await page.waitForTimeout(80); const st = await page.evaluate(() => ({ cont: !!(cde.contSel && cde.contSel.en.id === window.__e3), pts: (cde.drawPts || []).length })); if (!st.cont || st.pts !== 1) fail('Fortsätt: klick nära änden väljer linjen: ' + JSON.stringify(st));
    await page.mouse.click(nx, ny); await page.mouse.click(mx2, my2); await page.waitForTimeout(80); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    const ct = await page.evaluate(() => ({ n: cde.ents.find(x => x.id === window.__e3).pts.length, ents: cde.ents.filter(x => !x.del).length })); if (ct.n !== 5) fail('Fortsätt lägger till två punkter på samma linje: ' + JSON.stringify(ct));
    await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.find(q => q.id === window.__e3).pts.length)) !== 3) fail('Ångra fortsätt (2D)');
    await page.keyboard.press('Escape'); console.log('OK: högerklick tar bort hörnpunkt, Fortsätt linje (2D)'); }
  // + mitt på en sträcka (markerad linje): ny punkt som dras direkt
  { await page.evaluate(() => { const e = cde.ents.find(x => !x.del && x.pts.length === 3); window.__e3 = e.id; cde.sel = new Set([e.id]); cdeRefresh(); });
    const mid = await page.evaluate(() => { const e = cde.ents.find(x => x.id === window.__e3), a = e.pts[0], b = e.pts[1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); const [px, py] = await scr(mid[0], mid[1]), [qx, qy] = await scr(mid[0] + 0.5, mid[1] + 1);
    await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move((px + qx) / 2, (py + qy) / 2, { steps: 3 }); await page.mouse.move(qx, qy, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const e = cde.ents.find(x => x.id === window.__e3); return { n: e.pts.length, p1: e.pts[1].slice() }; }); if (r.n !== 4 || Math.hypot(r.p1[0] - (mid[0] + 0.5), r.p1[1] - (mid[1] + 1)) > 0.3) fail('+ lägger till en punkt som dras direkt: ' + JSON.stringify(r) + ' ' + JSON.stringify(mid));
    await page.click('#cdeUndo'); if ((await page.evaluate(() => cde.ents.find(q => q.id === window.__e3).pts.length)) !== 3) fail('Ångra + (2D)'); console.log('OK: + på linjen lägger till punkt (2D)'); }
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#cdeDl')]); const txt = require('fs').readFileSync(await dl.path(), 'latin1');
    console.log('2D nedladdning', dl.suggestedFilename(), txt.length); if (!/AXLAR/.test(txt) || !/POLYLINE|LWPOLYLINE/.test(txt)) fail('Nedladdad DXF (2D) innehåller linjerna och lagren'); }
  { await page.evaluate(() => { ls('cadl:c1:AXLAR').visible = false; }); const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#cdeDl')]); const tx = require('fs').readFileSync(await dl2.path(), 'latin1'); const m = /LAYER\r?\n2\r?\nAXLAR\r?\n70\r?\n0\r?\n62\r?\n(-?\d+)/.exec(tx); console.log('2D lager av i fil', m && m[1]); if (!m || Number(m[1]) >= 0) fail('Släckt lager är släckt i exporterad DXF (2D)'); await page.evaluate(() => { ls('cadl:c1:AXLAR').visible = true; }); }
  { const st = await page.evaluate(() => document.getElementById('cdeState').textContent); if (!/Osparade|Inga/.test(st)) fail('Tillståndsmärkning i verktygsfältet: ' + st); }
  // 6) Hörnpunkt: dra
  await page.evaluate(() => { cde.sel = new Set([cde.ents[0].id]); cdeRefresh(); });
  const ge = await page.evaluate(() => cde.ents[0].pts.map(p => p.slice())); const [g1, g2] = await scr(ge[2][0], ge[2][1]), [t1, t2] = await scr(ge[2][0] + 2, ge[2][1] + 1);
  await page.mouse.move(g1, g2); await page.mouse.down(); await page.mouse.move(t1, t2, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(100);
  const ge2 = await page.evaluate(() => cde.ents[0].pts.map(p => p.slice())); if (Math.hypot(ge2[2][0] - (ge[2][0] + 2), ge2[2][1] - (ge[2][1] + 1)) > 0.2 || ge2[0][0] !== ge[0][0]) fail('Hörnpunkten ska flyttas: ' + JSON.stringify({ ge, ge2 }));
  // 6b) Spara (Ctrl+S) skriver till samma ritning: ny datafil, gamla kvar i prevPaths, redigeringen fortsätter, ingen ny ritning
  { const b0 = await page.evaluate(() => ({ n: cads().length, path: cads().find(r => r.id === 'c1').path, len: cde.ents.filter(e => !e.del).length, x: cde.ents[0].pts[2].slice() }));
    await page.evaluate(() => { cde.sel = new Set(); cdeRefresh(); document.activeElement && document.activeElement.blur(); });
    await page.keyboard.press('Control+s'); await page.waitForFunction(() => cde.rec && !cde.dirty && cads().find(r => r.id === 'c1').path !== 'x', null, { timeout: 15000 });
    const a = await page.evaluate(() => { const r = cads().find(x => x.id === 'c1'); const g = cadGeom.get('c1'); return { n: cads().length, path: r.path, prev: r.prevPaths, active: cdeActive(), dirty: cde.dirty, len: cde.ents.filter(e => !e.del).length, raw: g.groups.reduce((t, x) => t + x.raw.length, 0), x: cde.ents[0].pts[2].slice(), bar: !!document.getElementById('cdeBar'), tcUp: (window.__up || []).length }; });
    if (a.n !== b0.n || a.path === b0.path || !a.prev || a.prev[0] !== 'x' || !a.active || a.dirty || a.raw !== b0.len || !a.bar) fail('Spara över: ' + JSON.stringify({ b0, a }));
    if (Math.hypot(a.x[0] - b0.x[0], a.x[1] - b0.x[1]) > 0.002) fail('Koordinaterna ska bevaras vid spara: ' + JSON.stringify({ b0, a }));
    console.log('OK: Spara (Ctrl+S) skriver till samma ritning, gamla versionen kvar, redigeringen fortsätter', a.path); 
    await page.evaluate(() => { cde.sel = new Set([cde.ents[0].id]); cdeDoMove(0.5, 0); });
    await page.click('#cdeSaveOver'); await page.waitForFunction(() => cde.rec && !cde.dirty && (cads().find(r => r.id === 'c1').prevPaths || []).length === 2, null, { timeout: 15000 });
    console.log('OK: andra sparningen via knappen');
    await page.evaluate(() => { cde.sel = new Set([cde.ents[0].id]); cdeDoMove(0.5, 0); cde.sel = new Set(); cdeRefresh(); }); }
  // 7) Spara som ny DXF
  const before = await page.evaluate(() => cads().length);
  await page.click('#cdeSave'); await page.waitForFunction(() => !document.getElementById('cdeBar'), null, { timeout: 15000 });
  const res = await page.evaluate(() => ({ n: cads().length, up: window.__up, text: window.__upText || '', origVisible: ls('cad:c1').visible, active: cdeActive() }));
  if (res.n !== before + 1 || res.up.length !== 1 || res.up[0][0] !== 'Lägesplan' || !/redigerad/.test(res.up[0][1]) || !/\.dxf$/.test(res.up[0][1]) || res.origVisible || res.active) fail('Spara som ny DXF: ' + JSON.stringify({ n: res.n, up: res.up, vis: res.origVisible }));
  if (!/AXLAR/.test(res.text) || !/POLYLINE|LWPOLYLINE/.test(res.text)) fail('DXF-texten ska innehålla linjerna');
  console.log('OK: sparad som ny DXF (nytt lager, originalet släckt)', JSON.stringify(res.up));
  if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  { const cu2 = await page.evaluate(() => getComputedStyle(document.getElementById('viewport')).cursor); if (cu2 !== 'grab') fail('Handen tillbaka efter redigeringen: ' + cu2); }
  console.log('OK test_lagesplan_cadedit');
  await browser.close(); server.close();
})().catch(e => { console.error('FEL:', e.message); process.exit(1); });
