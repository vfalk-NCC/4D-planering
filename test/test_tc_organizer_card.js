// Snabbchecken vid klick på kopplat objekt i TC (tc-organizer-card.js, Victor 2026-12-16): etikett i 3D vid klickpunkten.
const assert = require('assert');
global.tcOrgPaged = async (url) => { global.__urls.push(url); return url.includes(encodeURIComponent('frn:entity:' + encodeURIComponent('G$1'))) ? [{ id: 'nsv4d-plan-aa', name: 'P/2026-12-14 → 12-23 · Gjutning', treeId: 'T' }, { id: 'egen', name: 'Mina/Etapp 1', treeId: 'T2' }] : []; };
global.__urls = [];
Object.assign(global, require('../docs/tc-organizer-sync.js'));
global.TCOS_PREFIX = 'nsv4d-'; global.TCOS_MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
global.localStorage = { getItem: () => null, setItem() {} };
const C = require('../docs/tc-organizer-card.js');
(async () => {
  assert.deepStrictEqual(C.tcocParseName('P/2026-12-20 → 2027-01-08 · X'), { name: 'X', s: '2026-12-20', e: '2027-01-08' });
  assert.deepStrictEqual(C.tcocParseName('P/2026-12-14 → 12-23 · Gjutning'), { name: 'Gjutning', s: '2026-12-14', e: '2026-12-23' });
  const l = C.tcocLabel({ name: 'Hardox-montage', s: '2020-01-01', e: '2020-01-10', p: 100, ae: '2020-01-09', c: 'UE Stål' });
  assert.strictEqual(l.phase, 'klar');
  assert.strictEqual(l.text, 'Hardox-montage\nKlar · 100 % · klar 9 jan\n1 jan – 10 jan 2020\nUE Stål');
  const markups = [];
  global.API = { viewer: { convertToObjectIds: async () => ['G$1'] }, markup: { addTextMarkup: async m => { markups.push(...m); return [{ id: 7 }]; }, removeMarkups: async () => {} } };
  global.tcAccessToken = async () => 'tok';
  C._set('state', { list: [{ k: 'a' }], byNode: new Map([['nsv4d-plan-aa', { k: 'a', a: { name: 'Gjutning', s: '2099-01-05', e: '2099-01-09', p: 0 } }]]) });
  C._set('org', { token: 'tok', base: 'https://org/v1/', forest: 'F', trees: new Map() });
  await C.tcocPicked({ position: { x: 1, y: 2, z: 3 }, modelId: 'M', objectRuntimeId: 5 }, 0);
  assert.strictEqual(markups.length, 1);
  assert.ok(markups[0].text.startsWith('Gjutning\nKommande · 0 % · start om'), markups[0].text);
  assert.deepStrictEqual(markups[0].start, { positionX: 1000, positionY: 2000, positionZ: 3000 });
  assert.ok(global.__urls[0].includes('/forests/F/search?link='));
  // Ej kopplat objekt: ingen etikett.
  global.API.viewer.convertToObjectIds = async () => ['ANNAT'];
  await C.tcocPicked({ position: { x: 1, y: 2, z: 3 }, modelId: 'M', objectRuntimeId: 6 }, 0);
  assert.strictEqual(markups.length, 1);
  console.log('OK test_tc_organizer_card');
})().catch(e => { console.error(e); process.exit(1); });
