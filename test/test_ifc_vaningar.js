// IFC-exporten delad per våning, egenskapsgruppen Filter, lager och våningsplan (Victor 2026-12-22: "filtrera och släcka objekt i datatabellen i Trimble Connect").
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const { ifcParse, ifcSplitArgs, ifcGraft } = require('../docs/ifc-subset.js');
const DOCS = path.join(__dirname, '..', 'docs'), PORT = 9189;
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 }, getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
  const vp = s => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, 0, 500 * s], convertToViewportPoint: (x, y) => [x * s, (500 - y) * s], convertToPdfPoint: (x, y) => [x / s, 500 - y / s] });
  return { view: [0, 0, 1000, 500], getViewport: ({ scale }) => vp(scale), render: () => ({ promise: Promise.resolve(), cancel() {} }) }; } }) }) };`;
const txt = s => String(s).replace(/^'|'$/g, '').replace(/\\X2\\([0-9A-F]+)\\X0\\/g, (_, h) => h.match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join(''));
// Läser filen som datatabellen gör: objekten med sina egenskaper (med IFC-typ), lager och våningsplan.
function las(text) {
  const P = ifcParse(text), a = k => ifcSplitArgs(P.text.slice(P.starts[k], P.ends[k])), ref = s => (String(s).match(/#\d+/g) || []).map(x => +x.slice(1)), at = id => a(P.index.get(id));
  const obj = new Map(), pset = new Map(), plan = new Map(), rep = new Map(), guids = []; let tris = 0, bygg = 0;
  P.ids.forEach((id, k) => {
    const t = P.types[k], g = /^'([0-3][0-9A-Za-z_$]{21})'$/.exec(a(k)[0]); if (g && /^IFC(BUILD|REL|PROPERTYSET|SITE|PROJECT)/.test(t)) guids.push(g[1]);
    if (t === 'IFCBUILDINGELEMENTPROXY') { const x = a(k), r = ref(at(ref(x[6])[0])[2])[0]; obj.set(id, { guid: g && g[1], namn: txt(x[2]), p: {}, plan: null, lager: null }); rep.set(r, id); }
    if (t === 'IFCTRIANGULATEDFACESET') tris += a(k)[3].split('),(').length;
    if (t === 'IFCBUILDING') bygg++;
    if (t === 'IFCBUILDINGSTOREY') plan.set(id, { namn: txt(a(k)[2]), niva: Number(a(k)[9]) });
    if (t === 'IFCPROPERTYSET') pset.set(id, { namn: txt(a(k)[2]), v: ref(a(k)[4]).map(q => { const x = at(q), m = /^(IFC\w+)\((.*)\)$/.exec(x[2]); return [txt(x[0]), m[1], m[1] === 'IFCLABEL' ? txt(m[2]) : Number(m[2])]; }) });
  });
  P.ids.forEach((id, k) => {
    const t = P.types[k], x = a(k);
    if (t === 'IFCRELDEFINESBYPROPERTIES') ref(x[4]).forEach(o => { const s = pset.get(ref(x[5])[0]); obj.get(o).p[s.namn] = Object.fromEntries(s.v.map(([n, ty, v]) => [n, [ty, v]])); });
    if (t === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') ref(x[4]).forEach(o => { const s = plan.get(ref(x[5])[0]); if (obj.has(o)) obj.get(o).plan = s ? s.namn : 'plats'; });
    if (t === 'IFCPRESENTATIONLAYERASSIGNMENT') ref(x[2]).forEach(r => { obj.get(rep.get(r)).lager = txt(x[0]); });
  });
  return { obj: [...obj.values()], tris, bygg, plan: [...plan.values()], guids };
}
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const J = v => JSON.stringify(v), fail = m => { throw new Error(m); }, lika = (a, b, m) => { if (J(a) !== J(b)) fail(`${m}: ${J(a)} ska vara ${J(b)}`); };
  try {
    const page = await (await browser.newContext()).newPage(); await require('./_dialogs').bridge(page);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
    await page.route('https://api.github.com/**', r => r.fulfill({ status: 404, body: '{}' }));
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
    // Fyra våningar à 3 m (en låda var, våning 2 har två), en bjälklagsdel per våning som är dold från början, och ev. en gemensam del.
    const exp = (o = {}) => page.evaluate(o => {
      const kub = (z, s) => { const p = []; for (const c of [0, 1]) for (const b of [0, 1]) for (const a of [0, 1]) p.push(a * 1000, b * 1000, z + c * s); return { p, i: [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5] }; };
      const parts = [], delar = {}; const del = (d, z, s, nar) => { parts.push({ c: '#e0a010', t: 0, d, ...kub(z, s) }); if (nar) delar[d] = { nar }; };
      [1, 2, 3, 4].forEach(v => { del('v' + v, (v - 1) * 3000, 3000, { e: [0, v] }); if (v === 2) del('v2b', 3000, 1000, { e: [0, 2] }); del('b' + v, v * 3000, 200, { e: [0, v], b: 1 }); });
      if (o.gemensam) del('mast', 0, 12500);
      const val = o.val || ['Alla våningar', 'Våning 1', 'Våning 2', 'Våning 3', 'Våning 4'];
      placeAssets = [{ id: 'st', name: 'Stämpställning', kind: 'mesh', bbox: { min: [0, 0, 0], max: [1, 1, 12] } }];
      placeMeshCache.set('st', { v: 1, parts, rig: { leder: [{ id: 'e', namn: o.namn || 'Våning', typ: 'val', val, min: 0, max: 4, v0: 0 }, { id: 'b', namn: 'Bjälklag', typ: 'val', val: ['Dölj', 'Visa'], min: 0, max: 1, v0: 0 }], delar } });
      placements = Array.from({ length: o.n || 23 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, type: 'model:st', name: `Stämpställning ${i + 1}`, x: i * 5, y: 0, z: 100.25, rot: 30, led: o.led || {} }));
      if (o.bod) placements.push({ id: '00000000-0000-4000-8000-0000000000ff', type: 'lada', name: 'Bod 7', x: 0, y: 50, z: 98, L: 6, B: 3, H: 2.5, rot: 0 });
      if (o.mapp) { l3lib.folders = [{ id: 'lf1', name: 'Formställning' }]; l3lib.map = { 'model:st': 'lf1' }; } else { l3lib.folders = []; l3lib.map = {}; }
      return buildPlacementsIfc('Test').text;
    }, o);
    const grupper = (R, n) => R.obj.reduce((m, x) => { const v = (x.p.Filter[n] || [])[1]; m[v] = (m[v] || 0) + 1; return m; }, {});

    // 1) Victors kontroll: 23 ställningar med fyra våningar = 92 objekt, samma trianglar som odelad, fyra grupper
    const text = await exp(), A = las(text), hel = las(await exp({ namn: 'Något annat' }));
    lika([hel.obj.length, hel.bygg, hel.plan.length], [23, 0, 0], 'Utan våningsval delas inget'); lika(A.obj.length, 92, 'Antal objekt'); lika(A.tris, hel.tris, 'Trianglar'); lika(A.tris, 23 * 12 * 5, 'Trianglar i filen');
    lika(grupper(A, 'Våning'), { 'Våning 1': 23, 'Våning 2': 23, 'Våning 3': 23, 'Våning 4': 23 }, 'Grupper på Våning');
    lika(new Set(A.guids).size, A.guids.length, 'Unika GUID');
    console.log('OK: 23 ställningar blir 92 objekt, samma trianglar, fyra grupper');

    // 2) Filter: rätt typer och nivåer, 4D-planering finns kvar
    const x = A.obj.find(q => q.namn === 'Stämpställning 12 – våning 3');
    lika(x.p.Filter, { Kategori: ['IFCLABEL', 'Egna modeller'], Typ: ['IFCLABEL', 'Stämpställning'], Objekt: ['IFCLABEL', 'Stämpställning 12'], Nr: ['IFCINTEGER', 12], 'Våning': ['IFCLABEL', 'Våning 3'], 'Våning nr': ['IFCINTEGER', 3], 'Underkant nivå m': ['IFCREAL', 106.25], 'Överkant nivå m': ['IFCREAL', 109.25], 'Höjd m': ['IFCREAL', 3] }, 'Filter');
    lika([x.p['4D-planering'].Namn[1], x.p['4D-planering']['Våning'][1]], ['Stämpställning 12', 'Våning 3'], '4D-planering');
    lika(grupper(las(await exp({ mapp: true })), 'Kategori'), { 'Formställning': 92 }, 'Kategori = mappen i 3D-biblioteket');
    console.log('OK: Filter har rena tal och rätt nivåer');

    // 3) Lager och våningsplan; objekt utan våning ligger kvar på platsen
    const B = las(await exp({ bod: true })), bod = B.obj.find(q => q.namn === 'Bod 7');
    lika([x.lager, x.plan, bod.lager, bod.plan, B.bygg], ['Stämpställning, våning 3', 'Våning 3', bod.p.Filter.Typ[1], 'plats', 1], 'Lager och plan');
    lika(B.plan, [1, 2, 3, 4].map(v => ({ namn: 'Våning ' + v, niva: 100.25 + (v - 1) * 3 })), 'Våningsplanen'); lika(['Våning' in bod.p.Filter, bod.p.Filter.Nr, bod.p.Filter['Överkant nivå m']], [false, ['IFCINTEGER', 7], ['IFCREAL', 100.5]], 'Boden');
    console.log('OK: lager per typ och våning, våningsplan i byggnaden');

    lika(await page.evaluate(() => ['STÖDMUR 4', 'Basic Wall:Concrete - 2500:10271346 1/3', 'BV001 ⌀25', 'HEA200 3'].map(name => placeTyp({ name }, { mod: true, label: 'Kropp' }))), ['STÖDMUR', 'Basic Wall:Concrete - 2500', 'BV ⌀25', 'HEA200'], 'Typ på ritade objekt');
    // 4) Äldre ställningar ("Visa", "Etapp 1") = våning 1–4 med samma GUID; bara det som syns; gemensamma delar för sig; samma GUID nästa gång
    const G = R => R.obj.map(q => q.guid), gl = las(await exp({ namn: 'Visa', val: ['Alla etapper', 'Etapp 1', 'Etapp 2', 'Etapp 3', 'Etapp 4'] }));
    lika([grupper(gl, 'Våning'), G(gl)], [grupper(A, 'Våning'), G(A)], 'Äldre ställningar'); lika(G(las(await exp())), G(A), 'Samma GUID igen');
    const v3 = las(await exp({ led: { e: 3 } })); lika([v3.obj.length, grupper(v3, 'Våning'), G(v3)], [23, { 'Våning 3': 23 }, G(A).filter((_, i) => i % 4 === 2)], 'Bara våning 3 vald');
    lika(las(await exp({ led: { b: 1 } })).tris, 23 * 12 * 9, 'Bjälklaget följer med när det visas');
    const gem = las(await exp({ gemensam: true, n: 1 })); lika([gem.obj.map(q => [q.namn, q.plan]), gem.tris], [[['Stämpställning 1', 'plats'], ...[1, 2, 3, 4].map(v => [`Stämpställning 1 – våning ${v}`, 'Våning ' + v])], 72], 'Gemensamma delar');
    lika(las(await exp({ namn: 'Visa', val: ['Alla delar', 'Stomme', 'Räcken', 'Trappor', 'Duk'] })).obj.length, 23, 'Visa med annat än etapper delas inte');
    // GUID-nyckeln är låst: ändras den tappas kopplingarna till redan exporterade filer.
    lika(G(A)[0], '2YuQlEi66ZFZDhM$h_MZ4A', 'GUID-nyckeln');
    console.log('OK: äldre ställningar, vald våning, gemensamma delar och fasta GUID');

    // 5) 4D-kopplingen: den gamla kopplingen till hela modellen tar över en våning, resten kopplas till samma aktivitet
    await exp(); const K = await page.evaluate(async () => {
      const p = placements[0], hel = placeGuid(p.id, ''); placements = [p]; p.itemId = 'i1'; items = [{ id: 'i1', objectId: hel, modelId: 'gammal', temporary: false }]; let skrivet = null; const nya = [];
      window.coupleItemToModelObjects = async (it, objs) => { objs.forEach(o => { nya.push(o.objectId); items.push({ id: 'n' + items.length, objectId: o.objectId, modelId: o.modelId, temporary: false }); }); };
      window.isBackendConfigured = () => true; window.itemsPath = () => 'x'; window.ghWriteJSON = async (t, f, fn) => { skrivet = fn([{ id: 'i1', object_id: hel, model_id: 'gammal' }]); };
      await placeCouple4D('ny'); const ett = items.map(i => i.objectId); await placeCouple4D('ny2'); return { ett, skrivet, n: items.length, nya: nya.length, vill: placeIfcObjekt(p).map(k => k.guid), modell: [...new Set(items.map(i => i.modelId))] };
    });
    lika([K.ett, K.n, K.nya, K.modell], [K.vill, 4, 3, ['ny2']], '4D-kopplingen'); lika(K.skrivet[0].object_id, K.vill[0], 'Sparad koppling');
    console.log('OK: 4D-kopplingen följer med till våningarna');

    // 6) Inlagd i en IFC-fil i millimeter (Exportera markerade tillsammans med IFC-objekt), IFC4 och IFC2X3
    for (const sch of ['IFC4', 'IFC2X3']) {
      const bas = `ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('${sch}'));\nENDSEC;\nDATA;\n#1=IFCOWNERHISTORY($,$,$,.ADDED.,$,$,$,0);\n#2=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);\n#3=IFCCARTESIANPOINT((0.,0.,0.));\n#4=IFCAXIS2PLACEMENT3D(#3,$,$);\n#5=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#4,$);\n#6=IFCLOCALPLACEMENT($,#4);\n#7=IFCSITE('0000000000000000000001',#1,'S',$,$,#6,$,$,.ELEMENT.,$,$,$,$,$);\nENDSEC;\nEND-ISO-10303-21;\n`;
      const g = ifcGraft(bas, text); if (!g.text) fail(sch + ': ' + g.why); const P = ifcParse(g.text), niv = []; P.ids.forEach((id, k) => { if (P.types[k] === 'IFCBUILDINGSTOREY') niv.push(Number(ifcSplitArgs(P.text.slice(P.starts[k], P.ends[k]))[9])); });
      lika([g.added, niv], [92, [100250, 103250, 106250, 109250]], 'Inlagd i ' + sch);
      for (const m of g.text.replace(/'(?:[^']|'')*'/g, '').matchAll(/#(\d+)(?!\d*=)/g)) if (!P.index.has(+m[1])) fail(`${sch}: #${m[1]} saknas`);
    }
    console.log('OK: våningsplanen följer med in i en annan IFC-fil');
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
  } catch (e) { console.error('FEL', e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
