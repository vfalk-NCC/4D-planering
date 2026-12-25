// Skalan ur rummets mått: node skalprov.js. Ett soffbord får inte göra rummet jättestort.
const src=require('fs').readFileSync(__dirname+'/docs/skanna-motor.js','utf8'),i=src.indexOf('function smSkala'),j=src.indexOf('/* Rummet med rätt skala',i),f=new Function(src.slice(i,j)+';return smSkala')();let fel=0;
const t=(n,R,vill,tol)=>{const s=f(R),k=s&&s.k,ok=k&&Math.abs(Math.log(k/vill))<Math.log(1+tol);if(!ok)fel++;console.log(ok?'ok ':'FEL',n,k&&k.toFixed(3),'väntat',vill,s&&s.av.join(', '))},bord=h=>({typ:'bord',stor:1,hojd:h}),dorr=(h,kant)=>({typ:'dorr',hel:1,kant,hojd:h}),tv=b=>({typ:'pavagg',namn:'TV',bredd:b});
const varv=[1,.7,1.4];for(const q of varv){const v=1/q;
t('soffbord 51 cm, tak 2,45',{obj:[bord(.51*q)],plan:{hojd:2.45*q}},v,.03);
t('matbord 74, tak 2,45',{obj:[bord(.74*q)],plan:{hojd:2.45*q}},v,.03);
t('matbord 74, tak 2,95',{obj:[bord(.74*q)],plan:{hojd:2.95*q}},v,.06);
t('soffbord och dörr',{obj:[bord(.5*q),dorr(2.04*q,true)],plan:{hojd:2.4*q}},v,.04);
if(q<=1)t('soffbord och tv 1,74 utan tak',{obj:[bord(.5*q),tv(1.74*q)],plan:{hojd:null}},v,.05);
t('bara matbord',{obj:[bord(.74*q)],plan:{hojd:null}},v,.01);
t('bara tak',{obj:[],plan:{hojd:2.45*q}},v,.01)}
process.exit(fel?1:0);
