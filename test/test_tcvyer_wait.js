// TC-vyer: väntan på att visaren färgat klart (Victor 2026-12-08: "läser in färgerna ibland men inte varje gång").
const vm = require('vm'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'docs', 'tc-vyer.js'), 'utf8');
const SCALE = 100, t00 = Date.now(), realST = setTimeout;
(async () => {
  const run = async (apiColored) => {
    let simNow = 0, calls = 0;
    const ctx = { console, document: { readyState: 'complete', getElementById: () => null, addEventListener() {} }, API: null,
      setTimeout: (fn, ms) => realST(() => { simNow += ms; fn(); }, Math.max(0, ms / SCALE)), Date: { now: () => simNow } };
    ctx.API = { viewer: { getColoredObjects: async () => { calls++; return apiColored(simNow, calls); }, getObjects: async () => [], convertToObjectIds: async (m, ids) => ids.map(i => 'G' + i), getCamera: async () => ({ position: { x: 1, y: 2, z: 3 }, lookAt: { x: 0, y: 0, z: 0 } }) },
      view: { selectView: async () => {} } };
    vm.createContext(ctx); vm.runInContext(src + '\nthis.tcvyLasVy = tcvyLasVy;', ctx);
    const r = await ctx.tcvyLasVy({ id: 'v', name: 'T' });
    return { n: r.farger.reduce((a, f) => a + f.guids.length, 0), simMs: simNow, calls };
  };
  const slow = await run((t) => t < 4000 ? [] : t < 5200 ? [{ modelId: 'm', objects: [{ id: 1, color: '#ff0000' }] }] : [{ modelId: 'm', objects: [1, 2, 3].map(i => ({ id: i, color: '#ff0000' })) }]);   // färgerna börjar 4 s in och växer
  const none = await run(() => []);
  const fast = await run(() => [{ modelId: 'm', objects: [1, 2].map(i => ({ id: i, color: '#00ff00' })) }]);
  const fail = m => { console.log('FEL: ' + m + ' ' + JSON.stringify({ slow, none, fast })); process.exit(1); };
  if (slow.n !== 3) fail('Sena färger ska läsas klart (3 objekt)');
  if (none.n !== 0 || none.simMs < 6000) fail('Utan färger väntar den minst ~6 s innan den ger upp');
  if (fast.n !== 2 || fast.simMs > 6000) fail('Färger direkt: klart snabbt');
  console.log('OK: sena färger läses in, tom vy ger upp efter väntan, snabb vy är snabb', JSON.stringify({ slow, none, fast }));
})();
