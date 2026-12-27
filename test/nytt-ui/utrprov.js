// Utrymningen i fliken Visualisering, i en riktig webbläsare. node utrprov.js (kräver gen/Utrhus.ifc, se gen/utr.mjs)
const S=require('./start'),U=(process.env.UT||'/tmp')+'/utr-';let ok=0,f=0;const t=(n,v,x)=>{v?ok++:f++;console.log((v?'ok  ':'FEL ')+n+(x!==undefined?'  '+JSON.stringify(x):''))};
(async()=>{const a=await S(),p=a.p;p.setDefaultTimeout(20000);p.on('console',m=>{if(/error|warn/.test(m.type())&&/THREE|Utrym|shader/i.test(m.text()))console.log('KONSOL',m.text().slice(0,900))});const w=ms=>p.waitForTimeout(ms),b=n=>p.screenshot({path:U+n+'.png'}),E=(f,...x)=>p.evaluate(f,...x);
await a.oppna('gen/Utrhus.ifc');await E(()=>l3Frame(false));await w(500);await p.click('#view3d .v3-bar [data-sk-sida=vis]');await w(800);await p.click('#visPanel [data-vis-flik=utrym]');
await p.waitForFunction(()=>vu.klar,null,{timeout:90000});t('räknat',true,await E(()=>({N:vu.N,tid:vu.klar.tid,ut:vu.klar.ut,utg:vu.nat.utgangar.length-1})));t('alla ute',await E(()=>vu.klar.ut===vu.N));
const till=async(T,plan)=>{await E(([T,pl])=>{vuSpela(false);vu.T=T;vu.nyT=true;vu.plan=pl;vuPanel();l3Render()},[T,plan]);await w(700)};
await till(45,-1);await b('1hus');await till(70,2);await E(()=>vuPlanVy());await w(1500);await b('2plan');await till(75,2);await E(()=>{l3FlyTo(new THREE.Vector3(-10,-2.5,7.5),7,new THREE.Vector3(-.5,-.5,.9),0)});await w(500);await b('3trappa');
await till(90,0);await E(()=>{l3FlyTo(new THREE.Vector3(-22,0,0),12,new THREE.Vector3(-.6,-.6,.6),0)});await w(600);await b('4utgang');
t('inga fel',!a.fel.length,a.fel);console.log(ok,'ok',f,'fel');process.exit(f?1:0)})().catch(e=>{console.log(e.message.slice(0,700));process.exit(1)})
