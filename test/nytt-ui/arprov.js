const A=require('./arstart');let ok=0,f=0;const t=(n,v,x)=>{v?ok++:f++;console.log((v?'ok  ':'FEL ')+n+(x!==undefined?'  '+JSON.stringify(x):''))};
(async()=>{const a=await A(),p=a.p,v=ms=>p.waitForTimeout(ms),k=s=>p.click(s);
await p.evaluate(()=>l3arOpen());await v(2500);await a.f('grov');t('kameran igång',await p.evaluate(()=>l3arVideo.videoWidth>0));t('grovt läge',/Grovt läge ±7/.test(await p.textContent('#l3arLage')),await p.textContent('#l3arLage'));const g=await p.evaluate(()=>sim.fel());console.log('   grovt fel px',g);
await k('[data-ar=pass]');await a.f('pass0');
const H=[[0,0,9],[24,0,9],[36,4,5.5],[0,0,0]];for(const[i,P]of H.slice(0,3).entries()){await k('[data-ar=ny]');await v(500);if(!i){await p.evaluate(()=>{l3.camera.position.set(14-l3.O[0],-75-l3.O[1],40);l3.orbit.target.set(16-l3.O[0],4-l3.O[1],3);l3.orbit.update();l3Render()});await v(500);await a.f('valj')}const q=await p.evaluate(P=>sim.horn(...P),P);await p.mouse.click(q[0]+5,q[1]+4);await v(700)}
t('tre hörn valda',await p.evaluate(()=>l3ar.pts.length)===3,await p.evaluate(()=>l3ar.pts.map(p=>p.P)));await a.f('pass3');
await k('[data-ar=sikta]');for(let i=0;i<3;i++){await p.evaluate(P=>sim.pek(P),H[i]);await v(900);if(i===1)await a.f('sikta');await k('[data-ar=har]');await v(250)}
await v(300);await p.evaluate(()=>{sim.az=14;sim.el=4});await v(600);await a.f('inpassad');const r=await p.evaluate(()=>({l:document.getElementById("l3arLage").textContent,info:document.getElementById("l3arInfo").textContent,obs:l3ar.obs,gps:l3ar.gps,fel:Math.hypot(...[0,1,2].map(i=>l3ar.t[i]+l3.O[i]-sim.pos[i])),acc:l3ar.fix&&l3ar.fix.acc,px:sim.fel()}));t('inpassad inom 40 cm',r.fel<.4,r);t('hörnen inom 8 px i bilden',r.px.max<8);t('uppgivet fel är ärligt',r.fel<r.acc*2.5);
await p.evaluate(()=>{const m=document.getElementById("l3arMixR");m.value=45;m.dispatchEvent(new Event('input',{bubbles:true}))});await a.f('bland');await k('[data-ar=visa]');await a.f('visa');await k('[data-ar=klar]');
await p.evaluate(()=>{sim.pos=[-12,-20,1.65];sim.gf();});await v(300);t('flyttat sig märks',/flyttat/.test(await p.textContent('#l3arLage')));await a.f('flyttad');
// sikta fel: ska sägas ifrån
await k('[data-ar=pass]');await k('[data-ar=sikta]');for(const P of[[0,0,9],[24,0,9],[6,4,12]]){await p.evaluate(P=>sim.pek(P),P);await v(700);await k('[data-ar=har]');await v(200)}await v(300);t('fel hörn upptäcks',/stämmer inte/.test(await p.textContent('#l3arInfo')),await p.textContent('#l3arInfo'));await a.f('felhorn');
await k('[data-ar=stang]').catch(()=>{});await v(600);t('stängd, 3D tillbaka',await p.evaluate(()=>!document.body.classList.contains('l3ar')&&l3.renderer.domElement.parentNode.id==='v3Canvas'&&!!l3.scene.background&&!l3ar.stream));await a.f('efter');
// nästa gång: hörnen finns kvar
await p.evaluate(()=>l3arOpen());await v(800);t('hörnen sparade',await p.evaluate(()=>l3ar.pts.length)===3);
t('inga fel',!a.fel.length,a.fel);console.log(ok,'ok',f,'fel');process.exit()})().catch(e=>{console.log(e.message.slice(0,600));process.exit(1)})
