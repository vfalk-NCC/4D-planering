// Telefonen öppnar Fotogrammetri direkt; därifrån till 2D (fältläget) och tillbaka via menyn
const S = require('./start2d'), U = '/tmp/claude-0/s/877830914521/scratchpad/2d/ms-'; let ok = 0, f = 0;
const t = (n, v, x) => { v ? ok++ : f++; console.log((v ? 'ok  ' : 'FEL ') + n + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const a = await S({ w: 390, h: 844, telefon: true, viewport: { width: 390, height: 844 }, hasTouch: true }, { 'lagesplan-field': '1' }), p = a.p, v = ms => p.waitForTimeout(ms), bild = n => p.screenshot({ path: U + n + '.png' });
  
  const u = new URL(p.url()); u.searchParams.set('start', 'foto'); const t0 = Date.now(); await p.goto(u.href, { waitUntil: 'commit' });
  await p.waitForSelector('[data-sk=kamera]', { state: 'visible', timeout: 15000 }); t('skanna syns direkt', true, (Date.now() - t0) + ' ms'); await v(2500); await bild('1');
  t('ligger överst även när planen laddat', await p.evaluate(() => { const r = document.querySelector('[data-sk=kamera]').getBoundingClientRect(), e = document.elementFromPoint(r.left + 40, r.top + 20); return !!e.closest('#skSida'); }));
  t('ingen fråga om 2D eller 3D', !await p.$('#v3Start'));
  await p.evaluate(async () => { await skNy('Prov'); skRita(); }); await v(300); await p.click('[data-sk=bort]'); await v(500); if (/PDF/.test(await p.innerText('.ui-dlg-wrap'))) { await p.keyboard.press('Enter'); await v(600); }
  t('frågan ligger överst', await p.evaluate(() => { const d = document.querySelector('.ui-dlg-wrap button'), r = d.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('.ui-dlg-wrap') !== null; })); await bild('2');
  await p.keyboard.press('Escape'); await v(300); await p.click('#skTop [data-sk-meny]'); await p.click('#skMeny [data-sk-sida="2d"]'); await v(900); await bild('3');
  t('2D nås', await p.evaluate(() => !document.body.classList.contains('sk-on')));
  await p.evaluate(() => document.querySelectorAll('.ui-dlg-wrap').forEach(e => e.remove())); await p.evaluate(() => document.getElementById('apAvatar').click()); await v(800); await bild('4'); await p.click('[data-dr-btn=btnSkFoto]'); await v(900);
  t('tillbaka från fältlägets meny', await p.evaluate(() => sk.on)); u.searchParams.delete('start'); u.searchParams.set('view', '3d'); await p.goto(u.href); await v(2500); t('3D-länk går till 3D', await p.evaluate(() => !sk.on)); t('inga fel', !a.fel.length, a.fel);
  console.log(ok, 'ok', f, 'fel'); process.exit();
})().catch(e => { console.log(e.message.slice(0, 500)); process.exit(1); });
