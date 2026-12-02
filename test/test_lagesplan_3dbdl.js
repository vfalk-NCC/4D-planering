// Spara ändringar som ny IFC: alltid nedladdning till datorn för DXF-linjerna i utskriftslayoutens ritning (Victor 2026-12-01).
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const DOCS = path.join(__dirname, '..', 'docs');
const PORT = 9095;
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
    const r = await page.evaluate(async () => {
      const dl = [], toasts = [];
      window.downloadBlob = (f, n) => dl.push(n);
      window.l3Toast = t => toasts.push(t);
      window.l3bmCount = () => 1;
      window.l3bmFetchIfc = async () => ({ text: 'ISO-10303-21;', moved: 1, copied: 0, missing: 0 });
      const m = { name: 'Modell', id: 'm1', src: {} }; l3bm.edits.set('m1', { model: m, moves: new Map([['g', 1]]), copies: new Map(), dirty: true });
      window.l3bmUpload = async () => { throw new Error('4D-planering är inte öppen. Öppna lägesplanen'); };
      const a = await l3bmSave('m1');
      const o1 = { dl: dl.length, tcFailed: !!a.tcFailed, dirty: l3bm.edits.get('m1').dirty, toast: /nedladdad på datorn/.test(toasts.join()) };
      window.l3bmUpload = async () => ({ folder: 'X' });
      const b = await l3bmSave('m1');
      return { o1, dl2: dl.length, tc: !b.tcFailed, dirty2: l3bm.edits.get('m1').dirty };
    });
    if (r.o1.dl !== 1 || !r.o1.tcFailed || !r.o1.dirty || !r.o1.toast || r.dl2 !== 2 || !r.tc || r.dirty2) fail('Nedladdning vid spara: ' + JSON.stringify(r));
    console.log('OK: filen laddas alltid ner till datorn; TC-fel ger tydligt besked och osparat i TC');
    if (errors.length) fail('JS-fel: ' + errors.join('; '));
    console.log('OK test_lagesplan_3dbdl');
  } catch (e) { console.log('FEL: ' + e.message); process.exitCode = 1; } finally { await browser.close(); server.close(); }
})();
