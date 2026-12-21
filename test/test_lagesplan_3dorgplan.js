// Tidplanen från Organizer i TC i 3D-editorn (Victor 2026-12-21: "koppla 3d-editorns tidplanering på samma sätt som vi
// gjorde i grafik html … lägga till så att [man] loggar in i 3d-editorns organizer funktion också").
// Del 1: inloggning med Trimble ID (tc-login.js) – popup, svaret via grafik.html, kodbyte med PKCE, projekten.
// Del 2: Organizer hämtas direkt (utan 4D-planering) och blir 4D-flikens tidplan: aktiviteter, status efter datum,
// 3D-färger, skrivskydd i Gantten och Koppla → Organizer-gruppen.
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9031;
const EXE = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium'].find(p => fs.existsSync(p));
const PDFJS = `window.pdfjsLib = { GlobalWorkerOptions: {}, AnnotationMode: { DISABLE: 0, ENABLE: 1 },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => {
    const vp = (s, ox = 0, oy = 0) => ({ width: 1000 * s, height: 500 * s, transform: [s, 0, 0, -s, ox, 500 * s + oy],
      convertToViewportPoint: (x, y) => [x * s + ox, (500 - y) * s + oy], convertToPdfPoint: (x, y) => [(x - ox) / s, 500 - (y - oy) / s] });
    return { view: [0, 0, 1000, 500], getViewport: ({ scale, offsetX, offsetY }) => vp(scale, offsetX || 0, offsetY || 0), render: ({ canvasContext: c, viewport: v }) => { c.fillStyle = '#fff'; c.fillRect(0, 0, v.width, v.height); return { promise: Promise.resolve(), cancel() {} }; } };
  } }) }) };`;
const G = i => ('3' + String(i).padStart(21, 'B')).slice(0, 22);

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(DOCS, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': q.url.includes('.js') ? 'application/javascript' : 'text/html' }); r.end(d); } })).listen(PORT);
  const browser = await chromium.launch(EXE ? { executablePath: EXE, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const fail = m => { throw new Error(m); };
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 850 } })).newPage();
    await require('./_dialogs').bridge(page);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('4dplan-unlocked', '1'); localStorage.setItem('4dplan-settings', JSON.stringify({ githubToken: 't', userName: 'Victor' })); });
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: PDFJS }));
    const gh = new Map();
    await page.route('https://api.github.com/**', r => {
      const req = r.request(), f = decodeURIComponent(new URL(req.url()).pathname.replace('/repos/vfalk-NCC/4D-data/contents/', ''));
      if (req.method() === 'GET') { const e = gh.get(f); return e ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: Buffer.from(e).toString('base64'), sha: 's' + e.length }) }) : r.fulfill({ status: 404, body: '{}' }); }
      const body = JSON.parse(req.postData() || '{}'); gh.set(f, Buffer.from(body.content || '', 'base64').toString());
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 's' + gh.get(f).length } }) });
    });
    // Trimble ID, Trimble Connect och Organizer (låtsade).
    const tokenCalls = [], patches = [];
    await page.route('https://id.trimble.com/oauth/token', r => { const f = Object.fromEntries(new URLSearchParams(r.request().postData())); tokenCalls.push(f); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ access_token: 'AT' + tokenCalls.length, refresh_token: 'RT' + tokenCalls.length, expires_in: 3600 }) }); });
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    const nodes = [
      { id: 'A1', name: 'Hardox', links: [] },
      { id: 'A2', name: 'Hardox/2027-01-12 → 01-30 · Hardox-montage', parentId: 'A1', links: [`frn:entity:${G(1)}`, `frn:entity:${G(2)}`] },
      { id: 'A3', name: 'Hardox/2027-01-12 → 01-30 · Hardox-montage/Mina', parentId: 'A2', links: [`frn:entity:${G(3)}`] },
      { id: 'A4', name: encodeURIComponent('2027-02-01 → 02-10 · Gjutning väggar'), links: [`frn:entity:${G(4)}`] },
      { id: 'A5', name: '2027-03-01 → 03-05 · Utan objekt', links: [] },
    ];
    await page.route(/connect\.trimble\.com/, r => {
      const u = r.request().url(), m = r.request().method();
      const json = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(d) });
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (/app21\.connect.*\/projects\/P1$/.test(u)) return json({ id: 'P1', name: 'NSV - DP1, DP2 & DP3', rootId: 'R0' });
      if (/app21\.connect.*\/projects/.test(u)) return json([{ id: 'P1', name: 'NSV - DP1, DP2 & DP3', location: 'europe' }, { id: 'P2', name: 'Annat projekt', location: 'europe' }]);
      if (/folders\/R0\/items/.test(u)) return json([{ id: 'F1', name: 'Modeller', type: 'FOLDER' }, { id: 'f1', name: 'Hus.ifc', type: 'FILE', size: 11, versionId: 'v1' }]);
      if (/files\/fs\/f1\/downloadurl/.test(u)) return json({ url: 'https://dl.example.test/hus' });
      if (/files\/f1\/versions/.test(u)) return json([{ versionId: 'v0', version: 1, modifiedOn: '2026-12-01' }, { versionId: 'v1', version: 2, modifiedOn: '2026-12-20' }]);
      if (/\/projects/.test(u)) return json([]);
      if (u.endsWith('/regions')) return json([{ location: 'europe', orgApi: 'https://org-api.eu-west-1.connect.trimble.com/v1/' }]);
      if (/forests\/P1\/trees\?/.test(u)) return json({ items: [{ id: 'T1', name: 'Tidplan – NSV' }, { id: 'T2', name: 'Tidplan per vecka – NSV' }, { id: 'T3', name: 'WBS' }] });
      if (/forests\/[^/]+\/trees\?/.test(u)) return json({}, 404);
      if (/trees\/T1\/nodes\/A4$/.test(u) && m === 'PATCH') { patches.push(JSON.parse(r.request().postData())); return json({ count: 2 }); }
      if (/trees\/T1\/nodes\?/.test(u)) return json({ items: nodes });
      if (/trees\/T2\/nodes\?/.test(u)) return json({ items: [{ id: 'W1', name: 'v. 3/2027-01-12 → 01-30 · Hardox-montage', links: [`frn:entity:${G(1)}`] }] });
      if (/trees\/T3\/nodes\?/.test(u)) return json({ items: [{ id: 'X1', name: 'Bjälklag', links: [] }] });
      return json({}, 404);
    });

    await page.route('https://dl.example.test/**', r => r.fulfill({ status: 200, headers: { ...cors, 'Content-Length': '11' }, body: 'ISO-10303-21' .slice(0, 11) }));
    await page.goto(`http://localhost:${PORT}/lagesplan.html?project=p1`); await page.waitForTimeout(900);
    // ---- Del 1: inloggningen.
    const login = await page.evaluate(async () => {
      let openedUrl = null;
      window.open = url => { openedUrl = url; return { closed: false }; };
      const p = tclLogin();
      await new Promise(r => setTimeout(r, 50));
      const st = new URL(openedUrl).searchParams;
      // grafik.html i popupen skickar svaret till fönstret som öppnade den
      window.postMessage({ tcAuth: 1, code: 'KOD1', state: st.get('state') }, location.origin);
      await p;
      return { url: openedUrl, redirect: st.get('redirect_uri'), client: st.get('client_id'), method: st.get('code_challenge_method'), loggedIn: tclLoggedIn(), refresh: localStorage.getItem('grafik.tc.refresh'), access: await tclAccess() };
    });
    if (!/^https:\/\/id\.trimble\.com\/oauth\/authorize\?/.test(login.url) || login.redirect !== `http://localhost:${PORT}/grafik.html` || login.client !== 'a2b00287-faa5-43b4-b85b-fcc4d2576eb5' || login.method !== 'S256') fail('Inloggningsadressen: ' + JSON.stringify(login));
    if (!login.loggedIn || login.refresh !== 'RT1' || login.access !== 'AT1') fail('Inloggad efter kodbytet: ' + JSON.stringify(login));
    const ex = tokenCalls[0];
    if (ex.grant_type !== 'authorization_code' || ex.code !== 'KOD1' || ex.redirect_uri !== `http://localhost:${PORT}/grafik.html` || !ex.code_verifier || !ex.code_challenge) fail('Kodbytet: ' + JSON.stringify(ex));
    // Fel state avvisas
    const bad = await page.evaluate(async () => { localStorage.setItem('grafik.tc.pending', JSON.stringify({ ver: 'v', state: 'rätt' })); try { await tclExchange('K', 'fel'); return 'ok'; } catch (e) { return e.message; } });
    if (!/hörde inte till/.test(bad)) fail('Fel state ska avvisas: ' + bad);
    // Förnyelsen (seriell PKCE): verifieraren från förra gången skickas, nästa utmaning med.
    const ref = await page.evaluate(async () => { const ver = localStorage.getItem('grafik.tc.ver'); tcl.access = ''; tcl.until = 0; const a = await tclAccess(); return { a, ver }; });
    const rc = tokenCalls[tokenCalls.length - 1];
    if (rc.grant_type !== 'refresh_token' || rc.refresh_token !== 'RT1' || rc.code_verifier !== ref.ver || !rc.code_challenge || ref.a !== 'AT2') fail('Förnyelsen: ' + JSON.stringify({ rc, ref }));
    console.log('OK: inloggning med Trimble ID – popup via grafik.html, PKCE-kodbyte, fel state avvisas, seriell förnyelse');

    // ---- Del 2: 3D-vyn utan 4D-planering.
    await page.evaluate(async () => {
      plans = [{ id: 'A', name: 'Plan 1', file_path: 'a.pdf', calib: { model: [[6512300, 150100, 0], [6512400, 150100, 0]], pdf: [[0, 0], [1000, 0]] }, zones: [] }];
      pdfCache.set('A', new Uint8Array([1]).buffer); items = []; positions = [];
      renderPlanSelect(); await openPlan('A');
      open3d();
    });
    await page.waitForFunction(() => typeof l3 !== 'undefined' && l3 && l3.renderer && typeof l3opHtml === 'function', null, { timeout: 15000 });
    await page.evaluate(([g1, g2, g3, g4]) => {
      const fake = { id: 'm1', name: 'Bygg.ifc', visible: true };
      l3b.models.push(fake);
      const ents = new Map([g1, g2, g3, g4].map((g, i) => [g, [{ mesh: { userData: { l3b: { ranges: [], hidden: new Set() } } }, ri: i, g }]]));
      l3pEnts = m => (m === fake ? ents : new Map()); l3bs.sel = [];
    }, [G(1), G(2), G(3), G(4)]);
    if (await page.evaluate(() => l3orgBridge())) fail('Testet ska köras utan bryggan');
    await page.evaluate(() => l3PalTab('groups'));
    await page.waitForFunction(() => /Inloggad i TC/.test((document.querySelector('.v3-org-sec') || {}).textContent || ''), null, { timeout: 5000 });
    // Projektlistan: NSV-projektet förvalt (som i NSV Grafik) och Organizer hämtas direkt med egen inloggning.
    await page.waitForFunction(() => document.querySelector('#v3TcProj option[value="P1"]'), null, { timeout: 5000 });
    const proj = await page.evaluate(() => ({ sel: document.querySelector('#v3TcProj').value, saved: l3tcProj() }));
    if (proj.sel !== 'P1' || proj.saved.id !== 'P1' || proj.saved.location !== 'europe') fail('Projektet: ' + JSON.stringify(proj));
    await page.click('#v3OrgGet');
    await page.waitForFunction(() => l3org.data && l3org.data.trees.length === 3, null, { timeout: 8000 }).catch(async () => fail('Organizer direkt: ' + await page.evaluate(() => JSON.stringify({ err: l3org.err, log: l3org.log }))));
    console.log('OK: Grupper › Organizer – inloggad, NSV-projektet förvalt, Organizer hämtad direkt utan 4D-planering');

    // Tidplanen i 4D-fliken
    await page.evaluate(() => { l3PalTab('plan'); l3plRenderTab(); });
    await page.waitForSelector('#v3OpSrc');
    await page.selectOption('#v3OpSrc', 'org');
    await page.waitForSelector('#v3OpGet');
    const plan = await page.evaluate(() => {
      const acts = l3plActs(false);
      return { acts: acts.map(a => [a.name, a.area, a.start, a.end, a.rows.filter(r => r.object_id).length]), txt: document.querySelector('.v3-op').textContent, tree: l3op.tree && l3op.tree.name, trees: l3op.trees.map(t => t.name), film: l3plFilmActs().length };
    });
    const want = [['Hardox-montage', 'Hardox', '2027-01-12', '2027-01-30', 3], ['Gjutning väggar', '(utan område)', '2027-02-01', '2027-02-10', 1], ['Utan objekt', '(utan område)', '2027-03-01', '2027-03-05', 0]];
    if (JSON.stringify(plan.acts) !== JSON.stringify(want)) fail('Aktiviteterna från Organizer: ' + JSON.stringify(plan.acts));
    if (plan.tree !== 'Tidplan – NSV' || plan.trees.join('|') !== 'Tidplan – NSV|Tidplan per vecka – NSV' || plan.film !== 3) fail('Trädet och filmen: ' + JSON.stringify(plan));
    if (!/3\s*<\/?b?>?\s*aktiviteter|3 aktiviteter/.test(plan.txt) || !/4 kopplade objekt, 4 av dem i de inlästa modellerna/.test(plan.txt)) fail('Status i kortet: ' + plan.txt);
    // Status efter datum (ingen framdrift i Organizer)
    if (process.env.ORGPLANPNG) { const el = await page.$('#v3PalPlan'); await el.screenshot({ path: process.env.ORGPLANPNG }); await page.evaluate(() => l3PalTab('groups')); await (await page.$('.v3-org-sec')).screenshot({ path: process.env.ORGPLANPNG.replace(/\.png$/, '-grupper.png') }); await page.evaluate(() => { l3PalTab('plan'); l3plRenderTab(); }); }
    const ph = await page.evaluate(() => { const r = l3opRows().find(x => x.activity === 'Hardox-montage'); return ['2027-01-01', '2027-01-12', '2027-01-30', '2027-01-31'].map(d => computeItemPhase(r, d, 7)); });
    if (ph.join() !== 'planerad,pagaende,pagaende,klar') fail('Status efter datum: ' + ph);
    // Annat träd
    await page.selectOption('#v3OpTree', 'T2');
    const t2 = await page.evaluate(() => l3plActs(false).map(a => a.name + ':' + a.area));
    if (t2.join() !== 'Hardox-montage:v. 3') fail('Byte av träd: ' + t2);
    await page.selectOption('#v3OpTree', 'T1');
    // 3D-färgerna: en riktig mesh med två objekt, ett kopplat i Organizer
    const col = await page.evaluate(g1 => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(18).fill(0.5), 3));
      const mesh = new THREE.Mesh(geo); mesh.userData.l3b = { model: l3b.models[0], ranges: [{ start: 0, count: 3, guid: g1, base: [0.5, 0.5, 0.5] }, { start: 3, count: 3, guid: 'okopplad', base: [0.5, 0.5, 0.5] }], hidden: new Set() };
      l3b.models[0].meshes = [mesh];
      const at = d => { $('dateInput').value = d; l3bRecolor(); return Array.from(geo.getAttribute('color').array.slice(0, 3)).map(v => Math.round(v * 255)); };
      const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      const r = { mid: at('2027-01-20'), after: at('2027-02-05'), other: Array.from(geo.getAttribute('color').array.slice(9, 12)), want: hex(phaseColor('pagaende')), wantK: hex(phaseColor('klar')) };
      l3b.models[0].meshes = []; return r;
    }, G(1));
    if (JSON.stringify(col.mid) !== JSON.stringify(col.want) || JSON.stringify(col.after) !== JSON.stringify(col.wantK) || col.other[0] !== 0.5) fail('3D-färger efter Organizer-datum: ' + JSON.stringify(col));
    // Skrivskydd: flytt i Gantten sparas inte
    const ro = await page.evaluate(async () => { const a = l3plActs(false)[0]; const plan = new Map(a.rows.map(r => [String(r.id), { start_date: '2027-01-14' }])); const r = await l3gaCommit(plan, 'Flytta'); return { r, st: document.getElementById('v3Status') ? document.getElementById('v3Status').textContent : '' }; });
    if (ro.r !== false) fail('Organizer-tidplanen ska inte sparas från Gantten: ' + JSON.stringify(ro));
    // Koppla till markering → objekten läggs i aktivitetens grupp i Organizer (PATCH add)
    await page.evaluate(() => { l3bs.sel = [{ mesh: { userData: { l3b: { ranges: [{ guid: 'NYTT-OBJ-1' }] } } }, ri: 0 }]; });
    const asked = []; page.on('dialog', d => { asked.push(d.message()); d.accept(); });
    await page.evaluate(() => l3gaCouple(l3plActs(false).find(a => a.name === 'Gjutning väggar')));
    if (!asked.some(m => /Organizer/.test(m))) fail('Frågan före Koppla: ' + JSON.stringify(asked));
    await page.waitForFunction(() => l3oa.list.some(x => x.node === 'A4' && (x.synced || []).includes('NYTT-OBJ-1')), null, { timeout: 8000 }).catch(async () => fail('Koppla → Organizer: ' + await page.evaluate(() => JSON.stringify({ oa: l3oa.list, st: (document.getElementById('v3Status') || {}).textContent }))));
    if (JSON.stringify(patches) !== JSON.stringify([{ add: ['frn:entity:NYTT-OBJ-1'] }])) fail('PATCH till Organizer: ' + JSON.stringify(patches));
    const after = await page.evaluate(() => l3plActs(false).find(a => a.name === 'Gjutning väggar').rows.map(r => r.object_id).sort());
    if (!after.includes('NYTT-OBJ-1')) fail('Det kopplade objektet räknas in i aktiviteten direkt: ' + after);
    // Tillbaka till Powerproject
    await page.selectOption('#v3OpSrc', 'pp');
    if (await page.evaluate(() => l3opOn() || l3plActs(false).some(a => a.rows.some(r => r.org)))) fail('Powerproject igen');
    // ---- Del 3: Lager › 3D-modeller › ＋ – hämta modeller från TC med egen inloggning (Victor 2026-12-21)
    const lay = await page.evaluate(async () => {
      l3b.models.length = 0; l3PalTab('layers'); l3LayersRender();
      const menu = [...document.querySelectorAll('#v3PalLayers button, .v3-pal button')].map(b => b.textContent.trim());
      const dir = await askOpener('tcFolder', { folderId: null }, 30000);
      const f = await askOpener('tcFile', { fileId: 'f1', name: 'Hus.ifc' }, 0);
      const v = await askOpener('tcVersions', { fileId: 'f1' }, 30000);
      let up = null; try { await askOpener('tcUpload', { folder: 'x', files: [] }, 1000); } catch (e) { up = e.message; }
      return { menu, dir, txt: new TextDecoder().decode(f.bytes), vers: v.versions.map(x => x.versionId + ':' + x.no), up };
    });
    if (!lay.menu.some(t => /Bläddra i Trimble Connect/.test(t)) || lay.menu.some(t => /tända modeller/.test(t))) fail('＋-menyn med egen inloggning: ' + JSON.stringify(lay.menu));
    if (lay.dir.folderId !== 'R0' || lay.dir.items.map(x => x.type + ':' + x.name).join() !== 'folder:Modeller,file:Hus.ifc' || lay.dir.projectName !== 'NSV - DP1, DP2 & DP3') fail('Mapparna direkt: ' + JSON.stringify(lay.dir));
    if (lay.txt !== 'ISO-10303-2' || lay.vers.join() !== 'v0:1,v1:2') fail('Filen och versionerna direkt: ' + JSON.stringify(lay));
    if (!/4D-planering/.test(lay.up || '')) fail('Spara i TC går fortfarande via 4D-planering: ' + lay.up);
    // Bläddra-vyn: projektraden och mappträdet
    await page.evaluate(() => { l3SetPref('laySort', 'tree'); l3SetPref('layBrowse', 'models'); l3lay.root = null; l3lay.rootTried = false; l3LayersRender(); });
    await page.waitForFunction(() => /Hus\.ifc/.test(document.body.textContent) && document.querySelector('#v3TcProj'), null, { timeout: 6000 }).catch(async () => fail('Mappträdet: ' + await page.evaluate(() => JSON.stringify({ err: l3lay.err, root: l3lay.root }))));
    if (process.env.ORGPLANPNG) { const el = await page.$('#v3PalLayers') || await page.$('.v3-pal'); if (el) await el.screenshot({ path: process.env.ORGPLANPNG.replace(/\.png$/, '-lager.png') }); }
    // Sparade modeller i Lager som inte finns här hämtas via TC med inloggningen (Victor 2026-12-21)
    const sv = await page.evaluate(async () => {
      const calls = [], orig = askOpener;
      askOpener = function (type, x) { calls.push([type, x && (x.fileId || x.modelId)]); return orig.apply(this, arguments); };
      l3bRemember({ id: 'TCMOD1', name: 'Tänd.ifc', version: '', pl: { position: { x: 1, y: 2, z: 3 } } }, true);
      await l3bLoad([{ id: 'TCMOD1', name: 'Tänd.ifc', pl: null }]);
      const tand = calls.slice();
      // Efter inloggning: de som saknas lämnas till l3bLoad
      const real = l3bLoad; let got = null; l3bLoad = async list => { got = list.map(w => w.id); return { missing: [] }; };
      l3bRemember({ id: 'f:f1', fileId: 'f1', name: 'Hus.ifc', parentId: 'R0' }, true);
      await l3bAfterTcLogin(); l3bLoad = real;
      // Utloggad: modellen ligger kvar som tänd (ingen kontakt), inte släckt
      tclLogout(); l3tcProjChanged(); calls.length = 0;
      await l3bLoad([{ id: 'f:f1', fileId: 'f1', name: 'Hus.ifc' }]);
      const kept = l3bRememberedAll().find(x => x.id === 'f:f1');
      askOpener = orig;
      return { tand, got, kept: kept && kept.on, st: (document.getElementById('v3Status') || {}).textContent || '' };
    });
    if (JSON.stringify(sv.tand[0]) !== JSON.stringify(['tcFile', 'TCMOD1'])) fail('Tänd modell hämtas som fil via inloggningen: ' + JSON.stringify(sv));
    if (!sv.got || !sv.got.includes('f:f1')) fail('Efter inloggning hämtas de sparade modellerna: ' + JSON.stringify(sv));
    if (sv.kept !== true) fail('Utan kontakt ska modellen ligga kvar som tänd: ' + JSON.stringify(sv));
    console.log('OK: sparade modeller i Lager hämtas via TC med inloggningen (även tända TC-modeller), utan kontakt ligger de kvar tända');
    // Utloggad: ＋ erbjuder inloggning i stället
    const out = await page.evaluate(() => { l3SetPref('laySort', 'list'); l3LayersRender(); return [...document.querySelectorAll('[data-l3l-tclogin]')].length; });
    if (!out) fail('Utloggad: ＋ ska ha Hämta från Trimble Connect (logga in)');
    if (errors.length) fail('Sidfel: ' + errors.join(' | '));
    console.log('OK: Lager › 3D-modeller – mappar, filer och versioner från TC med egen inloggning, inloggning i ＋-menyn');
    console.log('OK: 4D-fliken med tidplanen från Organizer – aktiviteter, träd, status efter datum, 3D-färger, skrivskydd, Koppla → Organizer');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
