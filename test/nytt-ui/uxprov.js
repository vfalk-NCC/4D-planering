// Granskar 2D, 3D och Fotogrammetri mot mätbara UX-regler: kontrast, namn på ikonknappar, fokusram, små texter, emoji som ikon, tryckytor
const S = require('./start2d'), A = require('./arstart');

const M = tel => {
  const ut = {};
  const add = (k, e, x) => {
    const n = (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') || e.tagName;
    (ut[k] = ut[k] || {})[(n + ' ' + (x || '')).slice(0, 90)] = 1;
  };
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const bg = e => {
    const L = [];
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' && n !== e) return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) { L.push(c); if (c[3] > 0.98) break; }
    }
    let r = [255, 255, 255];
    L.reverse().forEach(c => { r = r.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); });
    return r;
  };
  const syns = e => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return null;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const t = document.elementFromPoint(x, y);
    return t && (e.contains(t) || t.contains(e)) ? r : null;
  };
  document.querySelectorAll('body *').forEach(e => {
    if (e.closest('svg')) return;
    const r = syns(e); if (!r) return;
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity < 0.1) return;
    const av = e.disabled || e.closest(':disabled,[aria-disabled=true]');
    const T = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(' ').trim();
    if (T && !av && /[\wåäöÅÄÖ]/.test(T)) {
      const b = bg(e);
      if (b) {
        const c = rgba(s.color), k = c.slice(0, 3).map((v, i) => v * c[3] + b[i] * (1 - c[3])), a = lum(k), q = lum(b), R = (Math.max(a, q) + 0.05) / (Math.min(a, q) + 0.05);
        if (R < 4.5) add('kontrast', e, R.toFixed(1) + ' "' + T.slice(0, 24) + '"');
      }
      if (parseFloat(s.fontSize) < 11) add('liten text', e, s.fontSize + ' "' + T.slice(0, 20) + '"');
    }
    if (/\p{Emoji_Presentation}/u.test(T)) add('emoji', e, T.slice(0, 16));
    if (e.matches('button,a[href],[role=button],[role=tab],input:not([type=hidden]),select,textarea')) {
      const n = (e.getAttribute('aria-label') || e.title || e.innerText || '').trim() || (e.labels && e.labels.length && e.labels[0].innerText.trim()) || (e.getAttribute('aria-labelledby') ? 'x' : '');
      if (!n) add('utan namn', e, e.type || '');
      if (tel && (r.width < 40 || r.height < 40) && !e.matches('input[type=checkbox],input[type=range]')) add('liten tryckyta', e, Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + n.slice(0, 18));
    }
  });
  return ut;
};

const fokus = async (p, n) => {
  const F = {};
  for (let i = 0; i < n; i++) {
    await p.keyboard.press('Tab');
    const x = await p.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      return { n: String(e.id || e.className || e.tagName), ok: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none', v: r.width > 1 };
    });
    if (x && !x.ok && x.v) F[x.n.slice(0, 50)] = 1;
  }
  return Object.keys(F);
};

const R = {};
const lagg = (v, u) => { for (const k in u) for (const x in u[k]) { R[k] = R[k] || {}; (R[k][x] = R[k][x] || []).push(v); } };

const dator = async () => {
  const a = await S({ w: 1500, h: 860 }), p = a.p, v = ms => p.waitForTimeout(ms);
  const F2 = await fokus(p, 30);
  lagg('2D', await p.evaluate(M, false));
  await p.click('#n2Top [data-sk-sida="3d"]'); await v(3500);
  lagg('3D', await p.evaluate(M, false));
  const F3 = await fokus(p, 40);
  await p.click('.v3-bar [data-sk-sida=foto]'); await v(500);
  lagg('Foto', await p.evaluate(M, false));
  console.log('utan fokusram 2D', F2, '3D', F3, 'Foto', await fokus(p, 8), a.fel);
};
const telefon = async () => {
  const a = await A(), p = a.p, v = ms => p.waitForTimeout(ms); await v(1200);
  await p.screenshot({ path: '/tmp/claude-0/s/877830914521/scratchpad/2d/ux-3d.png' });
  lagg('tel 3D', await p.evaluate(M, true));
  await p.click('.v3-bar [data-sk-meny]'); await p.click('#skMeny [data-sk-sida=foto]'); await v(500);
  lagg('tel Foto', await p.evaluate(M, true));
  await p.click('#skTop [data-sk-meny]'); await p.click('#skMeny [data-sk-sida="2d"]'); await v(700);
  await p.screenshot({ path: '/tmp/claude-0/s/877830914521/scratchpad/2d/ux-2d.png' });
  lagg('tel 2D', await p.evaluate(M, true));
};
Promise.all([dator(), telefon()]).catch(e => console.log(e.message.slice(0, 400))).then(() => {
  for (const k in R) { const L = Object.entries(R[k]); console.log('\n== ' + k, L.length); L.slice(0, 45).forEach(([x, v]) => console.log('  ', x, '[' + v.join() + ']')); }
  process.exit();
});
