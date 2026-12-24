// Påhittat kontorshus för proven av Visualisering: grund, stomme, fasad, installationer. node gen/vis.mjs <ut.ifc> [plan] [utan]
import fs from 'fs';
const [,,ut='gen/Vishus.ifc',PL='6',utan='']=process.argv,N=+PL;let n=0;const L=[],a=s=>{n++;L.push(`#${n}=${s};`);return n},f=x=>{const s=(+x).toFixed(4);return s};
const C='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let gn=5e6;const gid=()=>{let s='',x=++gn;for(let i=0;i<22;i++){s=C[x%64]+s;x=Math.floor(x/64)}return s};
const T=s=>s.replace(/[^\x20-\x7e]/g,c=>'\\X2\\'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'\\X0\\');
const O=a('IFCCARTESIANPOINT((0.,0.,0.))'),Z=a('IFCDIRECTION((0.,0.,1.))'),X=a('IFCDIRECTION((0.9397,0.342,0.))'),X1=a('IFCDIRECTION((1.,0.,0.))'),AX=a(`IFCAXIS2PLACEMENT3D(#${O},#${Z},#${X1})`),ROT=a(`IFCAXIS2PLACEMENT3D(#${O},#${Z},#${X})`),O2=a('IFCCARTESIANPOINT((0.,0.))'),AX2=a(`IFCAXIS2PLACEMENT2D(#${O2},$)`);
const ctx=a(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#${AX},$)`),ua=a(`IFCUNITASSIGNMENT((#${a('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)')},#${a('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`),pro=a(`IFCPROJECT('${gid()}',$,'Prov',$,$,$,$,(#${ctx}),#${ua})`);
const root=a(`IFCLOCALPLACEMENT($,#${ROT})`),site=a(`IFCSITE('${gid()}',$,'Tomt',$,$,#${root},$,$,.ELEMENT.,$,$,$,$,$)`),bld=a(`IFCBUILDING('${gid()}',$,'Kontorshus',$,$,#${root},$,$,.ELEMENT.,$,$,$)`);a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${pro},(#${site}))`);a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${site},(#${bld}))`);
const F={},farg=(r,g,b,t=0)=>{const k=[r,g,b,t].join();if(F[k])return F[k];const c=a(`IFCCOLOURRGB($,${f(r)},${f(g)},${f(b)})`),s=a(`IFCSURFACESTYLESHADING(#${c},${f(t)})`);return F[k]=a(`IFCSURFACESTYLE($,.BOTH.,(#${s}))`)};
const lager={},plan=[];const K={bet:farg(.74,.73,.7),stal:farg(.36,.4,.46),tegel:farg(.66,.36,.28),glas:farg(.55,.72,.8),tra:farg(.72,.55,.36),vit:farg(.92,.92,.9),plat:farg(.62,.66,.7),kop:farg(.72,.45,.3),mork:farg(.25,.27,.3)};
const el=(typ,namn,pl,x,y,z,sx,sy,sz,k,lag,cyl,extra='')=>{const prof=cyl?a(`IFCCIRCLEPROFILEDEF(.AREA.,$,#${AX2},${f(cyl)})`):a(`IFCRECTANGLEPROFILEDEF(.AREA.,$,#${AX2},${f(sx)},${f(sy)})`);let ax=AX,p=[x,y,z],h=sz;
 if(cyl==null||!cyl)0;else if(sx>sz){ax=a(`IFCAXIS2PLACEMENT3D(#${O},#${X1},#${Z})`);p=[x-sx/2,y,z];h=sx}else if(sy>sz){const Y=a('IFCDIRECTION((0.,1.,0.))');ax=a(`IFCAXIS2PLACEMENT3D(#${O},#${Y},#${Z})`);p=[x,y-sy/2,z];h=sy}
 const s=a(`IFCEXTRUDEDAREASOLID(#${prof},#${ax},#${Z},${f(h)})`);a(`IFCSTYLEDITEM(#${s},(#${k}),$)`);const r=a(`IFCSHAPEREPRESENTATION(#${ctx},'Body','SweptSolid',(#${s}))`),ps=a(`IFCPRODUCTDEFINITIONSHAPE($,$,(#${r}))`),q=a(`IFCCARTESIANPOINT((${p.map(f)}))`),b=a(`IFCAXIS2PLACEMENT3D(#${q},$,$)`),l=a(`IFCLOCALPLACEMENT(#${root},#${b})`);
 (lager[lag]=lager[lag]||[]).push(r);const o=a(`${typ}('${gid()}',$,'${T(namn)}',$,$,#${l},#${ps},$${extra})`);(plan[pl]=plan[pl]||[]).push(o);return o};
const H=3.4,W=36,D=15,E=',$',rum=[];
for(const x of[-15,-9,-3,3,9,15])for(const y of[-6.5,0,6.5]){el('IFCFOOTING','Grundsula',0,x,y,-1.1,2,2,.5,K.bet,'K-GRUND',0,E);el('IFCPILE','Betongpåle',0,x,y,-7,.35,.35,6,K.bet,'K-GRUND',0,',$,$')}
el('IFCSLAB','Bottenplatta',0,0,0,-.6,W+.4,D+.4,.6,K.bet,'K-GRUND',0,E);
for(let p=0;p<N;p++){const z=p*H;
 for(const x of[-15,-9,-3,3,9,15]){for(const y of[-6.5,0,6.5])el('IFCCOLUMN','Pelare HEB 300',p,x,y,z,.3,.3,H-.5,K.stal,'K-STOMME',0,E);el('IFCBEAM','Balk HSQ',p,x,0,z+H-.5,.35,D-.8,.25,K.stal,'K-STOMME',0,E)}
 el('IFCSLAB',p===N-1?'Takbjälklag':'Bjälklag HDF',p+1,0,0,z+H-.25,W,D,.25,K.bet,'K-STOMME',0,E);
 for(const [x,y,sx,sy]of[[0,2.2,6,.2],[0,-2.2,6,.2],[-3,0,.2,4.4],[3,0,.2,4.4]])el('IFCWALL','Betongvägg trapphus',p,x,y,z,sx,sy,H-.25,K.bet,'K-STOMME',0,E);
 for(let i=0;i<12;i++){const x=-16.5+i*3;for(const s of[-1,1]){el('IFCWALL','Fasadelement tegel bröstning',p,x,s*7.4,z,3,.3,.9,K.tegel,'A-FASAD',0,E);el('IFCWALL','Fasadelement tegel överstycke',p,x,s*7.4,z+2.7,3,.3,.7,K.tegel,'A-FASAD',0,E);el('IFCWINDOW','Fönster 24x18',p,x,s*7.4,z+.9,2.4,.12,1.8,K.glas,'A-FASAD',0,',$,$,$,$,$');el('IFCWALL','Fasadelement tegel pelare',p,x+1.35,s*7.4,z+.9,.3,.3,1.8,K.tegel,'A-FASAD',0,E)}}
 for(let i=0;i<5;i++)for(const s of[-1,1])el('IFCCURTAINWALL','Glasparti gavel',p,s*17.9,-5.8+i*2.9,z,.12,2.8,H,K.glas,'A-FASAD',0,E);
 for(const x of[-12,-6,6,12])for(const s of[-1,1]){el('IFCWALL','Innervägg gips',p,x,s*4.4,z,.12,5.6,2.7,K.vit,'A-INNERVAGG',0,E);el('IFCDOOR','Innerdörr 9x21',p,x+1.2,s*1.65,z,.9,.08,2.1,K.tra,'A-DORR',0,',$,$,$,$,$')}
 for(const x of[-14,-9,-7.5,8,10,14])for(const s of[-1,1])el('IFCFURNISHINGELEMENT','Skrivbord',p,x,s*4.8,z,1.6,.8,.74,K.tra,'A-INREDNING',0,'');
 for(let i=0;i<9;i++)el('IFCSTAIR','Trappsteg',p,-1.2+i*.28,-1.2,z+i*.34,.28,1.3,.17,K.bet,'K-STOMME',0,E);
 if(utan!=='utan'){const t=z+2.85;
  el('IFCDUCTSEGMENT','Tilluftskanal',p,-10,3.4,t,14,.6,.35,K.plat,'V-57-T',0,E);el('IFCDUCTSEGMENT','Tilluftskanal',p,10,3.4,t,14,.6,.35,K.plat,'V-57-T',0,E);el('IFCDUCTSEGMENT','Frånluftskanal',p,-10,-3.4,t,14,.6,.35,K.plat,'V-57-F',0,E);el('IFCDUCTSEGMENT','Frånluftskanal',p,10,-3.4,t,14,.6,.35,K.plat,'V-57-F',0,E);
  for(const x of[-15,-11,-7,7,11,15])for(const s of[-1,1])el('IFCAIRTERMINAL',s>0?'Tilluftsdon':'Frånluftsdon',p,x,s*4.6,t-.25,.6,.6,.25,K.vit,'V-57-T',0,E);
  const ror=(nm,y,dz,r,k,lg)=>{for(const x of[-10,10])el('IFCPIPESEGMENT',nm,p,x,y,t+dz,14,.01,.01,k,lg,r,E)};ror('Kallvatten',1.4,.2,.03,K.kop,'V-52-KV');ror('Varmvatten',1.6,.2,.03,K.kop,'V-52-VV');ror('Kylvatten tillopp',1.9,.15,.05,K.kop,'V-55-KB');ror('Värme tillopp',2.15,.15,.04,K.kop,'V-56-VS');ror('Spillvatten',-1.6,.05,.055,K.mork,'V-53-S');ror('Sprinklerrör',-2.1,.3,.04,K.mork,'V-54-SPR');
  for(const x of[-16,-13,-10,-7,7,10,13,16])for(const s of[-1,1]){el('IFCPIPESEGMENT','Sprinklerrör gren',p,x,s*2.4-2.1*.5,t+.3,.01,4.6,.01,K.mork,'V-54-SPR',.02,E);el('IFCLIGHTFIXTURE','Belysningsarmatur',p,x+1,s*4,t-.1,1.2,.2,.08,K.vit,'E-63-BEL',0,E)}
  for(const x of[-10,10]){el('IFCCABLECARRIERSEGMENT','Kabelstege el',p,x,.6,t+.1,14,.3,.06,K.plat,'E-63-STEGE',0,E);el('IFCCABLECARRIERSEGMENT','Kabelstege data',p,x,-.6,t+.1,14,.2,.06,K.plat,'E-64-DATA',0,E)}
  for(const [nm,x,y,r,k,lg]of[['Kallvatten stam',-2.4,1.4,.04,K.kop,'V-52-KV'],['Varmvatten stam',-2.2,1.6,.04,K.kop,'V-52-VV'],['Kylvatten stam',-2,1.9,.06,K.kop,'V-55-KB'],['Värme stam',-1.8,1.9,.05,K.kop,'V-56-VS'],['Spillvatten stam',-2.4,-1.6,.055,K.mork,'V-53-S'],['Sprinklerrör stam',2.4,-1.6,.06,K.mork,'V-54-SPR']])el('IFCPIPESEGMENT',nm,p,x,y,z,.01,.01,H,k,lg,r,E);
  el('IFCDUCTSEGMENT','Tilluftskanal schakt',p,2.2,1.5,z,.8,.6,H,K.plat,'V-57-T',0,E);el('IFCTRANSPORTELEMENT','Personhiss schakt',p,1.6,-.2,z,1.6,1.6,H-.3,K.mork,'A-HISS',0,E)}
}
const zt=N*H;el('IFCROOF','Taktäckning papp',N,0,0,zt,W+.6,D+.6,.15,K.mork,'A-TAK',0,E);for(const s of[-1,1])el('IFCRAILING','Räcke tak',N,0,s*7.4,zt+.15,W,.05,1,K.stal,'A-TAK',0,E);if(utan!=='utan')for(const x of[-6,6])el('IFCUNITARYEQUIPMENT','Luftbehandlingsaggregat LB0'+(x<0?1:2),N,x,0,zt+.15,6,3,2.4,K.plat,'V-57-AGG',0,E);
const pl=[];for(let p=0;p<=N;p++){const s=a(`IFCBUILDINGSTOREY('${gid()}',$,'${T(p===N?'Tak':'Plan '+(10+p))}',$,$,#${root},$,$,.ELEMENT.,${f(p*H)})`);pl.push(s);if(plan[p])a(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${gid()}',$,$,$,(${plan[p].map(x=>'#'+x)}),#${s})`)}a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${bld},(${pl.map(x=>'#'+x)}))`);
for(const k in lager)a(`IFCPRESENTATIONLAYERASSIGNMENT('${k}',$,(${lager[k].map(x=>'#'+x)}),$)`);
fs.writeFileSync(ut,`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('v.ifc','2026-12-24T00:00:00',(''),(''),'gen','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`);console.log(ut,n);
