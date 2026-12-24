// Låtsad vandring runt ett hörn: en vägg i sidled, vridning i hörnet nästan på stället, sedan nästa vägg. node hornsim.js <mapp> [antal]
const fs=require('fs');let s=fs.readFileSync(__dirname+'/rumsim.js','utf8');
const a="const a=i/N*Math.PI*2*.92,D=RAD+rnd()*.15,X=Math.cos(a)*D*1.15,Y=Math.sin(a)*D;",b="cam.lookAt(X+Math.cos(u)*2,Y+Math.sin(u)*2,1.05+rnd()*.2)";if(!s.includes(a)||!s.includes(b)||!s.includes("const u=a+Math.PI*.82;"))throw 'rumsim ändrad';
// norra väggen från väster till öster, vrid 90° med bara handens rörelse, östra väggen söderut
s=s.replace(a,"const t=i/(N-1),v=t<.35?t/.35:1,e=t>.65?(t-.65)/.35:0,m=Math.max(0,Math.min(1,(t-.35)/.3)),X=-1.4+v*2.3+Math.sin(m*1.57)*.12,Y=.7-e*1.9-(1-Math.cos(m*1.57))*.12;").replace("const u=a+Math.PI*.82;","const u=Math.PI/2*(1-m);").replace(b,b.replace('1.05+rnd()*.2',(process.env.NER?'(1.2-.75*Math.sin(m*3.14))+rnd()*.1':'1.2+rnd()*.1')));
const f=__dirname+'/.hornsim-tmp.js';fs.writeFileSync(f,s);try{require('child_process').execFileSync('node',[f,process.argv[2],process.argv[3]||'60'],{stdio:'inherit'})}finally{fs.unlinkSync(f)}
