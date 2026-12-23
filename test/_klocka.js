// Testerna har fasta datum i sina exempel. Sidan får därför en fast dag i stället för dagens. require('./_klocka')('2026-10-01')
module.exports = dag => {
  const { chromium } = require('playwright'), start = chromium.launch.bind(chromium), t = Date.parse(dag + 'T10:00:00Z');
  const js = `(()=>{const D=Date,d=${t}-D.now();class F extends D{constructor(...a){a.length?super(...a):super(D.now()+d)}static now(){return D.now()+d}}window.Date=F})()`;
  chromium.launch = async (...a) => { const b = await start(...a); for (const n of ['newContext', 'newPage']) { const f = b[n].bind(b); b[n] = async (...x) => { const r = await f(...x); await r.addInitScript(js); return r; }; } return b; };
};
