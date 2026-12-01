// 3D-modellens fundament som plan i utskriftslayoutens 2D-ritning (Victor 2026-11-30): IFC-klass/Organizer-urval, tänd/släck, färg, vektorer.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9073;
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
    await page.evaluate(async () => {
      viewport = { transform: [1, 0, 0, 1, 0, 0], width: 1000, height: 800, convertToPdfPoint: (x, y) => [x, y], convertToViewportPoint: (x, y) => [x, y] };
      plan = { id: 'pl', name: 'P', zones: [], photos: [], calib: { model: [[0, 0, 0], [100, 0, 0]], pdf: [[0, 0], [1000, 0]] } };
      // Syntetisk modell (utan THREE): en fyrkantig platta 4×4 m och en ring 10×10 m med hål 4×4 m; undersidor och sidor finns med
      const P = [], R = [];
      const tri = (a, b, c, z) => [a, b, c].forEach(p => P.push(p[0], p[1], z));
      const quadUp = (x0, y0, x1, y1, z) => { tri([x0, y0], [x1, y0], [x1, y1], z); tri([x0, y0], [x1, y1], [x0, y1], z); };
      let s0 = 0; const rng = (cls, name) => { R.push({ start: s0, count: P.length / 3 - s0, cls, name, guid: name }); s0 = P.length / 3; };
      quadUp(50, 50, 54, 54, 1); tri([50, 50], [54, 54], [54, 50], 0); tri([50, 50], [50, 54], [54, 54], 0);                       // överdel + underdel (nedåtvänd)
      tri([50, 50], [54, 50], [54, 50], 0.5);                                                                                      // lodrät sida (ingen yta i plan)
      rng('IFCFOOTING', 'F1');
      // ring: yttre 70..80, hål 73..77 – överdel som 8 trianglar
      const o = [[70, 70], [80, 70], [80, 80], [70, 80]], i = [[73, 73], [77, 73], [77, 77], [73, 77]];
      for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; tri(o[k], o[k2], i[k2], 1); tri(o[k], i[k2], i[k], 1); }
      rng('IFCFOOTING', 'F2');
      quadUp(60, 60, 63, 63, 1); rng('IFCWALL', 'W1');
      const mesh = { geometry: { getAttribute: () => ({ array: new Float32Array(P) }), index: null }, userData: { l3b: { ranges: R } }, updateMatrixWorld() {}, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
      const fm = { name: 'Syntetisk', meshes: [mesh], capped: false }; if (typeof l3b !== 'undefined') l3b.models = [fm]; else window.l3b = { models: [fm] };
      await openPrint();
      pr.tpl.elements = [{ id: 'm1', type: 'map', x: 20, y: 20, w: 200, h: 140, scale: 200, center: [62, 62], border: true }];
      setSel(['m1']); renderPrintPanel(); drawPrintPage();
    });
    await page.waitForTimeout(300);
    // 1) Konturerna: yta och antal
    const st = await page.evaluate(() => { const c = { src: 'cls', cls: 'IFCFOOTING' }, s = prMdlStats(c); return { ...s, classes: prMdlClasses().map(x => x.join(':')), loops: prMdlEnts(c).map(e => prMdlLoopsOf(e).map(l => Math.round(prMdlArea(l) * 100) / 100)) }; });
    if (st.n !== 2 || Math.abs(st.area - (16 + 84)) > 0.01 || st.none !== 0 || JSON.stringify(st.loops) !== '[[16],[100,-16]]') fail('Konturer och hål: ' + JSON.stringify(st));
    console.log('OK: konturer – platta 16 m², ring 100 − 16 m² (hål bevaras)', JSON.stringify(st.loops), st.classes.join(' '));
    // 2) Panelen: lägg till, välj klass, färg
    await page.click('#prMdlAdd'); await page.waitForTimeout(150);
    const pn = await page.evaluate(() => { const m = pr.tpl.elements[0].mdl; return { n: m && m.length, cls: m && m[0].cls, src: m && m[0].src, opts: [...document.querySelectorAll('.pr-mdl select[data-k="cls"] option')].map(o => o.value) }; });
    if (pn.n !== 1 || pn.cls !== 'IFCFOOTING' || !pn.opts.includes('IFCWALL')) fail('Panel: nytt lager med fundament förvalt: ' + JSON.stringify(pn));
    await page.evaluate(() => { const i = document.querySelector('.pr-mdl input[data-k="color"]'); i.value = '#0000ff'; i.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(150);
    console.log('OK: panelen lägger till lagret med IFCFOOTING förvald och går att färga', JSON.stringify(pn.opts));
    // 3) Ritning: pixlar inne i plattan vs utanför; släck/tänd
    const px = (mx, my) => page.evaluate(async ([mx, my]) => {
      const el = pr.tpl.elements[0], { k } = pageDims(), c = await renderMapCanvas(el, el.w * k, el.h * k, 1000, 700, {});
      const s = mToPx([mx, my]), P = mapPlate(el, el.w * k, el.h * k, 1000, 700), x = Math.round((s[0] - P.x0) * P.S), y = Math.round((s[1] - P.y0) * P.S);
      return Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
    }, [mx, my]);
    const on1 = await px(52, 52), out = await px(65, 65), hole = await px(75, 75), ring = await px(71.5, 75);
    if (!(on1[2] > on1[0] + 60) || out.some(v => v < 250) || hole.some(v => v < 250) || !(ring[2] > ring[0] + 60)) fail('Fylld plan i vald färg, hål och utsida vita: ' + JSON.stringify({ on1, out, hole, ring }));
    console.log('OK: fundamenten ritas i blått, hålet och utsidan vita', JSON.stringify({ on1, hole, ring }));
    await page.evaluate(() => { document.querySelector('.pr-mdl input[data-k="on"]').click(); }); await page.waitForTimeout(150);
    const off1 = await px(52, 52); if (off1.some(v => v < 250)) fail('Släckt lager ritas inte: ' + JSON.stringify(off1));
    await page.evaluate(() => { document.querySelector('.pr-mdl input[data-k="on"]').click(); }); await page.waitForTimeout(150);
    console.log('OK: släckt lager ritas inte, tänt igen');
    // 4) Filter: bara IFCWALL → plattan syns inte, väggen syns
    await page.evaluate(() => { const s = document.querySelector('.pr-mdl select[data-k="cls"]'); s.value = 'IFCWALL'; s.dispatchEvent(new Event('change')); }); await page.waitForTimeout(150);
    const wall = await px(61, 61), slab = await px(52, 52);
    if (!(wall[2] > wall[0] + 60) || slab.some(v => v < 250)) fail('Filtret på IFC-klass: ' + JSON.stringify({ wall, slab }));
    console.log('OK: filter på IFC-klass (väggen syns, plattan inte)');
    // 4b) Organizer-grupp som urval (syntetisk Organizer: en grupp "Fundament zon A" med F1; en med F2)
    const og = await page.evaluate(async () => {
      l3org.loaded = true; l3org.data = { trees: [{ id: 't1', name: 'WBS', groups: [{ id: 'gA', name: 'Fundament zon A', guids: ['F1'] }, { id: 'gB', name: 'Fundament zon B', guids: ['F2'] }] }] };
      const c = pr.tpl.elements[0].mdl[0]; c.src = 'org'; renderPrintProps();
      const opts = [...document.querySelectorAll('.pr-mdl select[data-k="org"] option')].map(o => o.textContent.trim());
      const s = document.querySelector('.pr-mdl select[data-k="org"]'); s.value = 'gB'; s.dispatchEvent(new Event('change'));
      return { opts, n: prMdlStats(pr.tpl.elements[0].mdl[0]).n, name: pr.tpl.elements[0].mdl[0].name };
    });
    await page.waitForTimeout(150);
    const gB = await px(75, 72.5), gA = await px(52, 52);
    if (og.n !== 1 || !og.opts.some(o => /zon A/.test(o)) || !(gB[2] > gB[0] + 60) || gA.some(v => v < 250)) fail('Organizer-grupp som urval: ' + JSON.stringify({ og, gB, gA }));
    console.log('OK: Organizer-grupp som urval (bara gruppens objekt ritas)', JSON.stringify(og));
    await page.evaluate(() => { const c = pr.tpl.elements[0].mdl[0]; c.src = 'cls'; c.cls = 'IFCFOOTING'; renderPrintProps(); });
    // 4c) Dölj genom klick, Visa dolda, Ångra; tunnare linjer; heldragen ram runt namnen
    const hid = await page.evaluate(async () => {
      const el = pr.tpl.elements[0], c = el.mdl[0];
      document.getElementById('prMdlPick').click();
      const act = pr.mdlPick;
      // klick mitt i plattan F1 (50..54 × 50..54) i layoutens enheter
      const { k } = pageDims(), c0 = mToPx(el.center), ppm = pxPerMeter(), f = k * el.scale / 1000 * ppm, s = mToPx([52, 52]);
      const mx = el.x + el.w / 2 + (s[0] - c0[0]) / f, my = el.y + el.h / 2 + (s[1] - c0[1]) / f;
      prMdlPickDown(el, mx, my, {});
      return { act, hide: (c.hide || []).slice(), n: prMdlStats(c).n, btn: !!document.querySelector('.pr-mdl [data-k="unhide"]') };
    });
    if (!hid.act || hid.hide.join() !== 'F1' || hid.n !== 1 || !hid.btn) fail('Dölj genom klick: ' + JSON.stringify(hid));
    await page.waitForTimeout(150);
    const gone = await px(52, 52); if (gone.some(v => v < 250)) fail('Dolt objekt ritas inte: ' + JSON.stringify(gone));
    await page.evaluate(() => { prUndo(); });
    const back = await px(52, 52); if (!(back[2] > back[0] + 60)) fail('Ångra tar tillbaka objektet: ' + JSON.stringify(back));
    await page.evaluate(() => { pr.tpl.elements[0].mdl[0].hide = ['F1']; renderPrintProps(); });
    await page.click('.pr-mdl [data-k="unhide"]'); await page.waitForTimeout(150);
    const back2 = await px(52, 52); if (!(back2[2] > back2[0] + 60) || (await page.evaluate(() => pr.tpl.elements[0].mdl[0].hide.length)) !== 0) fail('Visa dolda: ' + JSON.stringify(back2));
    await page.evaluate(() => { pr.mdlPick = false; });
    const lwT = await page.evaluate(() => { const el = pr.tpl.elements[0]; el.mdl[0].lw = 0.02; const { k } = pageDims(), wMm = el.w * k, r = pdfVecRecorder(), P = mapPlate(el, wMm, el.h * k, 1000, 700); prMdlDraw(r, P, el, 1000 / wMm); return r.items.filter(i => i.t === 'S').map(i => +i.lw.toFixed(2)); });
    if (!lwT.length || lwT.some(v => v > 0.35)) fail('Tunn linje (0,02 mm på 10 px/mm → golv 0,3 px): ' + JSON.stringify(lwT));
    const sl = await page.evaluate(() => { const el = pr.tpl.elements[0]; el.labelSolid = true; renderPrintProps(); return !!document.querySelector('#prProps input[data-f="labelSolid"]:checked'); });
    if (!sl) fail('Valet heldragen ram runt namnen finns och är ikryssat');
    const solid = await page.evaluate(async () => { const el = pr.tpl.elements[0], seen = [], o = renderFilmOverlay; renderFilmOverlay = function () { seen.push(!!window.prLabelSolid); return o.apply(this, arguments); };
      const { k } = pageDims(); el.labelSolid = true; await renderMapCanvas(el, el.w * k, el.h * k, 300, 200, {}); el.labelSolid = false; await renderMapCanvas(el, el.w * k, el.h * k, 300, 200, {}); renderFilmOverlay = o; return { seen, after: !!window.prLabelSolid }; });
    if (solid.seen.join() !== 'true,false' || solid.after) fail('Heldragen ram når etikettritningen: ' + JSON.stringify(solid));
    console.log('OK: dölj genom klick (F1 döljs, ångra och Visa dolda tar tillbaka), tunn linje golv 0,3 px', JSON.stringify(lwT));
    // 4d) DXF-exporten (ritningslayout och koordinatriktig) tar med modell-lagren som slutna polylinjer i eget lager
    const dx = await page.evaluate(async () => {
      const el = pr.tpl.elements[0], c = el.mdl[0], sc0 = el.scale; el.scale = 300; c.on = true; c.src = 'cls'; c.cls = 'IFCFOOTING'; c.name = 'Fundament'; c.hide = []; c.color = '#0000ff'; delete el.pens;
      const { k } = pageDims(), r = await printDxfMapEnts(el, pr.tpl, k, null), ents = r.ents.filter(e => e.mdl);
      const files = await buildPrintDxf(pr.tpl, () => {}, 'model4d'), sheet = await buildPrintDxf(pr.tpl, () => {}, 'sheet');
      const has = (f, re) => f.length && re.test(f[0].text);
      // dolt objekt följer inte med
      c.hide = ['F1']; const r2 = await printDxfMapEnts(el, pr.tpl, k, null); c.hide = []; el.scale = sc0;
      return { n: ents.length, layers: [...new Set(ents.map(e => e.layer))].join(), closed: ents.every(e => e.closed), aci: [...new Set(ents.map(e => e.aci))].join(), coordFile: has(files, /3D_Fundament/), sheetFile: has(sheet, /3D_Fundament/), n2: r2.ents.filter(e => e.mdl).length };
    });
    if (dx.n !== 3 || dx.layers !== '3D_Fundament' || !dx.closed || !dx.coordFile || !dx.sheetFile || dx.n2 !== 2) fail('3D-objekt i DXF-exporten: ' + JSON.stringify(dx));
    console.log('OK: DXF-exporten tar med 3D-objekten (3 konturer i lagret 3D_Fundament, slutna; koordinatriktig + ritningslayout; dolda följer inte med)', JSON.stringify(dx));
    // 5) Svartvitt: färgen blir grå, PDF-vektorer innehåller konturer
    await page.evaluate(() => { const s = document.querySelector('.pr-mdl select[data-k="cls"]'); s.value = 'IFCFOOTING'; s.dispatchEvent(new Event('change')); prSetColorMode('bw'); }); await page.waitForTimeout(200);
    const bw = await px(52, 52); if (Math.abs(bw[0] - bw[1]) > 3 || Math.abs(bw[1] - bw[2]) > 3 || bw[0] > 250) fail('Svartvitt: ljusgrå yta: ' + JSON.stringify(bw));
    const vec = await page.evaluate(async () => { const el = pr.tpl.elements[0], { k } = pageDims(), r = await renderMapCanvas(el, el.w * k, el.h * k, 1000, 700, { vectorCad: true }); const it = r.P.overlayVecUnder.items; return { n: it.length, kinds: [...new Set(it.map(x => x.t))].join(), strokes: it.filter(x => x.t === 'S').map(x => x.hex).join() }; });
    if (vec.n < 2 || !/F/.test(vec.kinds) || !/S/.test(vec.kinds)) fail('PDF-vektorer för modellens konturer: ' + JSON.stringify(vec));
    console.log('OK: svartvitt grå yta; PDF-vektorer (yta + kontur)', JSON.stringify(vec));
    await page.evaluate(() => { prSetColorMode('color'); pr.dirty = false; closePrint(); });
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('OK test_lagesplan_printmdl');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
