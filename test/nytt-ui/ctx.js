// Fotar alla högerklicksmenyer. node ctx.js <del> <delar>
const S=require('./start');const [,,D=0,N=1]=process.argv,O='/tmp/claude-0/s/877830914521/scratchpad/';
(async()=>{const a=await S({},{},'&ui=ny'),p=a.p;p.setDefaultTimeout(5000);await a.oppna(__dirname+'/gen/Exempelbyggnad.ifc');
await p.evaluate(async()=>{const o=l3.O,x=o[0]+5,y=o[1]-15,L=(a,b,c,d)=>['0','LINE','8','A','10',a,'20',b,'30','0','11',c,'21',d,'31','0'].join('\n');await lokalFilOppna(await lokalFilAdd(new File([['0','SECTION','2','ENTITIES',L(x,y,x+10,y),L(x,y,x,y+4),'0','ENDSEC','0','EOF'].join('\n')],'Prov.dxf')));
const c=document.createElement('canvas');c.width=400;c.height=200;c.getContext('2d').fillRect(10,10,300,100);const b=await new Promise(q=>c.toBlob(q));await l3rdImportFiles([new File([b],'Skiss.png',{type:'image/png'})],{});
for(const [t,i] of [['container',0],['tornkran',1]]){const q=placeNew(t,[o[0]-5-i*8,o[1]-8,o[2]]);placements.push(q);l3AddPlacementMesh(q);window['_'+t]=q.id}
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)},m=l3b.models[0].meshes[0].userData.l3b.ranges;l3pl.rows=['Gjutning','Pelare'].map((n,i)=>({id:'r'+i,object_id:m[i].guid,object_name:'Del '+i,area:'7421',activity:n,activity_name:n,contractor:'Betong AB',start_date:day(i*5-7),end_date:day(i*5+2),progress:30}))});
const e={clientX:700,clientY:300,pointerType:'mouse',button:2};
const P=(n,k)=>[n,()=>p.evaluate(k)],R=(n,flik,s)=>[n,async()=>{await p.evaluate(f=>l3PalTab(f),flik);await p.waitForTimeout(500);await p.locator(s).first().click({button:'right'})}];
const visa=(k)=>`(()=>{const e={clientX:700,clientY:120};const m=${k};l3Pop(700,120,m[0],m[1])})()`;
const alla=[
P('byggdel',visa(`(()=>{const q=l3b.models[0].meshes[0];return l3nmByggdel(0,0,e,{point:new THREE.Vector3(),object:q,face:{normal:new THREE.Vector3(0,0,1)}},{mesh:q,ri:2})})()`)),
P('container',visa(`l3nmPlacerat(0,0,e,_container)`)),P('tornkran',visa(`l3nmPlacerat(0,0,e,_tornkran)`)),
P('dxf',visa(`l3nmBlad('cad',cads()[0],e,new THREE.Vector3())`)),P('ritning',visa(`l3nmBlad('rd',l3rd.list[0],e,new THREE.Vector3())`)),
P('marken',visa(`l3nmTomt(e,{point:new THREE.Vector3(),object:l3.planMesh})`)),
P('mäta',`l3muMeasure('poly')`+';'+visa(`l3nmVerktygMeny(0,0,e)`)),P('rita',`l3SetTool('draw')`+';'+visa(`l3nmVerktygMeny(0,0,e)`)),P('flytta',`l3SetTool('move')`+';'+visa(`l3nmVerktygMeny(0,0,e)`)),
R('rad-modell','layers','#v3PalLayers [data-l3l-model]'),R('rad-byggdel','layers','#v3PalLayers .v3-nl-t, #v3PalLayers .v3-lr:has-text("Pelare")'),R('rad-dxf','layers','#v3PalLayers .v3-lr:has([data-l3s^="cad:"])'),R('rad-lager','layers','#v3PalLayers .v3-lr:has-text("Zoner")'),
R('rad-bibliotek','add','#v3PalAdd [data-v3add]'),R('rad-4d','plan','#v3PalPlan [data-plk]'),R('rubrik-lager','layers','#v3PalLayers :text("3D-modeller")')];
for(const [n,k] of alla.filter((_,i)=>i%N==D)){try{await k();await p.waitForTimeout(350);const b=await p.evaluate(()=>{const m=[...document.querySelectorAll('.v3-pop-menu,.v3-ctx,.v3-pop,.v3-lyfm,.v3-ga-menu,[class*=ctx-menu],[role=menu]')].filter(e=>e.getClientRects().length&&e.offsetWidth>90&&e.offsetHeight>30&&e.id!=='v3CtxBar').pop();if(!m)return null;const r=m.getBoundingClientRect(),c=getComputedStyle(m);return[r.x,r.y,r.width,r.height,m.className+'#'+m.id+' '+c.fontSize+' '+c.borderRadius]});
if(!b){console.log(n,'INGEN MENY');}else{console.log(n,b[4]);await p.screenshot({path:O+'ctx-'+n+'.png',clip:{x:Math.max(0,b[0]-6),y:Math.max(0,b[1]-6),width:b[2]+12,height:Math.min(b[3]+12,850)}})}}catch(x){console.log(n,'FEL',x.message.split('\n')[0].slice(0,140))}
await p.keyboard.press('Escape');await p.evaluate(()=>{l3HideMenus();l3SetTool('select');l3SelectIds([]);l3bsSet([])})}
await a.slut()})().catch(e=>console.log(e.message.slice(0,300)))
