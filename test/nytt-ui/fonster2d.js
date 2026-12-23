// Öppnar varje fönster/meny i 2D och fotar det. node fonster2d.js <namn> [filter]
const S=require('./start2d'),U='/tmp/claude-0/s/877830914521/scratchpad/2d/',n=process.argv[2]||'fore',flt=process.argv[3];
const klick=(id,t)=>[`site-${id}`,async p=>{await p.evaluate(([id])=>{const r=siteItems.find(x=>x.id===id);selectedSiteId=id;renderZones();openSitePop(r,false)},[id])}];
const V=[...['n1','k1','s1','u1','f1','g1','v1','b1','c1','cr1','de1'].map(klick),
['zon',async p=>p.evaluate(()=>openEditor('z0'))],
['prick',async p=>{const q=await p.evaluate(()=>{const m=mToPx([12+14,12+11]),r=$('viewport').getBoundingClientRect();return[r.x+view.tx+m[0]*view.scale,r.y+view.ty+m[1]*view.scale]});await p.mouse.click(q[0],q[1],{button:'right'})}],
['hdr',async p=>p.click('#btnHdrMore')],['tangenter',async p=>p.evaluate(()=>{$('keysModal').classList.contains('hidden')&&$('btnKeys').click()})],['token',async p=>p.evaluate(()=>openTokenModal())],
['film',async p=>p.evaluate(()=>openFilm())],['utskrift',async p=>{await p.evaluate(()=>openPrint());await p.waitForTimeout(1500)}],
['justera',async p=>p.evaluate(()=>$('btnObjAdj').click())],['aterstall',async p=>p.evaluate(()=>$('btnLayerRestore').click())],['nyaktivitet',async p=>p.evaluate(()=>$('btnObjNewAct').click())],['placera',async p=>p.evaluate(()=>$('btnApPlace').click())],['html',async p=>p.evaluate(()=>$('btnHtmlOffline').click())],['prompt',async p=>p.evaluate(()=>{$('btnRenamePlan').click()})],['bekrafta',async p=>p.evaluate(()=>{$('btnDeletePlan').click()})]].filter(v=>!flt||new RegExp(flt).test(v[0]));
(async()=>{const a=await S(JSON.parse(process.env.O||'{}')),p=a.p;for(const[k,f]of V){try{await f(p);await p.waitForTimeout(600);await p.screenshot({path:U+n+'-w-'+k+'.png'})}catch(e){console.log('FEL',k,e.message.slice(0,160))}
await p.evaluate(()=>{document.querySelectorAll('.ui-dlg-wrap,.na-modal').forEach(e=>e.remove());['keysModal','tokenModal','filmModal','printModal'].forEach(i=>$(i).classList.add('hidden'));$('sitePop').classList.add('hidden');$('labelMenu')?.classList.add('hidden');$('hdrMenu').classList.add('hidden');const x=document.querySelector('#adjPanel .adj-x,#adjPanel [title*=Stäng]');if(x)x.click()});await p.keyboard.press('Escape');await p.waitForTimeout(150)}
console.log(V.length,a.fel);await a.slut()})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
