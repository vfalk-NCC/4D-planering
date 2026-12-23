// Fotar verktygspanelerna till höger i full höjd. node panel.js
const S=require('./start');(async()=>{const a=await S({},{},'&ui=ny'),p=a.p;await a.oppna(__dirname+'/gen/Exempelbyggnad.ifc');const O=process.env.SCR||'/tmp/claude-0/s/877830914521/scratchpad/';let n=0;
const alla=['v3RebarBtn','v3PrintBtn','v3XhBtn','v3SunBtn','v3ScenBtn','v3PtsBtn','v3VerBtn','v3PhotoBtn','v3ClipBtn','v3ClBtn','v3BoltBtn','v3BoltDocBtn','v3GridBtn','v3RenderBtn'];
const [,,d=0,N=1]=process.argv;for(const b of alla.filter((_,i)=>i%N==d)){await p.evaluate(b=>{const e=document.getElementById(b);e?e.click():console.log('saknas')},b);await p.waitForTimeout(1000);await p.screenshot({path:O+'pan-'+b+'.png',clip:{x:1180,y:0,width:320,height:860}});
await p.evaluate(()=>{document.querySelectorAll('.v3-dock-body button, #view3d .v3-canvas > div button').forEach(b=>{if(b.getClientRects().length&&/^Stäng/.test(b.title||''))try{b.click()}catch(e){}})});await p.keyboard.press('Escape');await p.waitForTimeout(250)}
console.log(a.fel.slice(0,3));await a.slut()})().catch(e=>console.log(e.message.slice(0,300)))
