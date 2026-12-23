// Fotar lägesplanen och 3D i telefonstorlek. node mobil.js <namn> [filter]
const S=require('./start2d'),U='/tmp/claude-0/s/877830914521/scratchpad/2d/';const[,,n='mb',flt]=process.argv;
(async()=>{const a=await S({w:390,h:800,touch:true}),p=a.p;await p.setViewportSize({width:390,height:800});await p.waitForTimeout(600);await p.evaluate(()=>document.querySelectorAll('.ui-dlg-wrap').forEach(e=>e.remove()));
const info=await p.evaluate(()=>[document.body.className,innerWidth,document.documentElement.scrollWidth,[...document.querySelectorAll('header button,header a,[data-tab]')].filter(e=>e.offsetParent).map(e=>(e.id||e.dataset.tab||'?')+':'+(e.title||e.textContent).trim().slice(0,22))]);console.log(JSON.stringify(info));
await p.screenshot({path:U+n+'-plan.png'});const flikar=await p.evaluate(()=>[...document.querySelectorAll('[data-tab]')].map(e=>e.dataset.tab).filter((v,i,A)=>A.indexOf(v)===i));console.log(flikar.join());
for(const t of flikar){if(flt&&!new RegExp(flt).test(t))continue;await p.evaluate(t=>{const b=[...document.querySelectorAll(`[data-tab="${t}"]`)].find(e=>e.tagName==='BUTTON');b&&b.click()},t);await p.waitForTimeout(350);await p.screenshot({path:U+n+'-'+t+'.png'})}
if(!flt||/3d/.test(flt)){await p.evaluate(()=>{const b=document.getElementById('btn3d')||document.querySelector('#n2Btn3d,[id*=3dBtn],#btnView3d');b?b.click():typeof open3d==='function'&&open3d()});await p.waitForTimeout(5000);await p.screenshot({path:U+n+'-3d.png'})}
await p.evaluate(()=>document.getElementById("btnHdrMore").click()).catch(()=>{});
console.log(a.fel||'');await a.slut?.();process.exit(0)})().catch(e=>{console.log(e.message.slice(0,400));process.exit(1)})
