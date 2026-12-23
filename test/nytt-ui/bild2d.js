const S=require('./start2d'),U='/tmp/claude-0/s/877830914521/scratchpad/2d/';require('fs').mkdirSync(U,{recursive:true});const n=process.argv[2]||'fore';
(async()=>{const a=await S(),p=a.p;console.log(await p.evaluate(()=>[items.length,siteItems.length,plan.zones.length,document.querySelectorAll('.tabs button').length,document.body.className]));
const T=await p.evaluate(()=>[...document.querySelectorAll('.tabs button')].map(b=>b.dataset.tab));
for(const t of T){await p.evaluate(t=>{showTab(t);document.querySelectorAll('aside .tab.on details').forEach(d=>d.open=true)},t);await p.waitForTimeout(500);await p.evaluate(()=>document.querySelectorAll('.ui-dlg-wrap').forEach(e=>e.remove()));await p.screenshot({path:U+n+'-'+t+'.png'});
const h=await p.evaluate(()=>{const b=document.querySelector('.tab-body');return[b.scrollHeight,b.clientHeight]});if(h[0]>h[1]){await p.evaluate(()=>{document.querySelector('.tab-body').scrollTop=99999});await p.waitForTimeout(250);await p.screenshot({path:U+n+'-'+t+'2.png'})}console.log(t,h)}
console.log(a.fel);await a.slut()})().catch(e=>{console.log(e.message.slice(0,600));process.exit(1)})
