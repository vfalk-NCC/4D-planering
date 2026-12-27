// Påhittat kontorshus för proven av Utrymning: två trapphus, korridor, rum med dörrar och två entréer. node gen/utr.mjs <ut.ifc> [plan] [utan = inga entréer]
import fs from 'fs';
const UTAN=process.argv[4]==='utan',[,,ut='gen/Utrhus.ifc',PL='6']=process.argv,N=+PL;let n=0;const L=[],a=s=>{n++;L.push(`#${n}=${s};`);return n},f=x=>{const s=(+x).toFixed(4);return s};
const C='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let gn=5e6;const gid=()=>{let s='',x=++gn;for(let i=0;i<22;i++){s=C[x%64]+s;x=Math.floor(x/64)}return s};
const T=s=>s.replace(/[^\x20-\x7e]/g,c=>'\\X2\\'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'\\X0\\');
const O=a('IFCCARTESIANPOINT((0.,0.,0.))'),Z=a('IFCDIRECTION((0.,0.,1.))'),X=a('IFCDIRECTION((1.,0.,0.))'),X1=a('IFCDIRECTION((1.,0.,0.))'),AX=a(`IFCAXIS2PLACEMENT3D(#${O},#${Z},#${X1})`),ROT=a(`IFCAXIS2PLACEMENT3D(#${O},#${Z},#${X})`),O2=a('IFCCARTESIANPOINT((0.,0.))'),AX2=a(`IFCAXIS2PLACEMENT2D(#${O2},$)`);
const ctx=a(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#${AX},$)`),ua=a(`IFCUNITASSIGNMENT((#${a('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)')},#${a('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`),pro=a(`IFCPROJECT('${gid()}',$,'Prov',$,$,$,$,(#${ctx}),#${ua})`);
const root=a(`IFCLOCALPLACEMENT($,#${ROT})`),site=a(`IFCSITE('${gid()}',$,'Tomt',$,$,#${root},$,$,.ELEMENT.,$,$,$,$,$)`),bld=a(`IFCBUILDING('${gid()}',$,'Kontorshus',$,$,#${root},$,$,.ELEMENT.,$,$,$)`);a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${pro},(#${site}))`);a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${site},(#${bld}))`);
const F={},farg=(r,g,b,t=0)=>{const k=[r,g,b,t].join();if(F[k])return F[k];const c=a(`IFCCOLOURRGB($,${f(r)},${f(g)},${f(b)})`),s=a(`IFCSURFACESTYLESHADING(#${c},${f(t)})`);return F[k]=a(`IFCSURFACESTYLE($,.BOTH.,(#${s}))`)};
const lager={},plan=[];const K={bet:farg(.74,.73,.7),stal:farg(.36,.4,.46),tegel:farg(.66,.36,.28),glas:farg(.55,.72,.8),tra:farg(.72,.55,.36),vit:farg(.92,.92,.9),plat:farg(.62,.66,.7),kop:farg(.72,.45,.3),mork:farg(.25,.27,.3)};
export const lador=[];const el=(typ,namn,pl,x,y,z,sx,sy,sz,k,lag,cyl,extra='')=>{lador.push({typ,namn,x,y,z,sx,sy,sz});const prof=cyl?a(`IFCCIRCLEPROFILEDEF(.AREA.,$,#${AX2},${f(cyl)})`):a(`IFCRECTANGLEPROFILEDEF(.AREA.,$,#${AX2},${f(sx)},${f(sy)})`);let ax=AX,p=[x,y,z],h=sz;
 if(cyl==null||!cyl)0;else if(sx>sz){ax=a(`IFCAXIS2PLACEMENT3D(#${O},#${X1},#${Z})`);p=[x-sx/2,y,z];h=sx}else if(sy>sz){const Y=a('IFCDIRECTION((0.,1.,0.))');ax=a(`IFCAXIS2PLACEMENT3D(#${O},#${Y},#${Z})`);p=[x,y-sy/2,z];h=sy}
 const s=a(`IFCEXTRUDEDAREASOLID(#${prof},#${ax},#${Z},${f(h)})`);a(`IFCSTYLEDITEM(#${s},(#${k}),$)`);const r=a(`IFCSHAPEREPRESENTATION(#${ctx},'Body','SweptSolid',(#${s}))`),ps=a(`IFCPRODUCTDEFINITIONSHAPE($,$,(#${r}))`),q=a(`IFCCARTESIANPOINT((${p.map(f)}))`),b=a(`IFCAXIS2PLACEMENT3D(#${q},$,$)`),l=a(`IFCLOCALPLACEMENT(#${root},#${b})`);
 (lager[lag]=lager[lag]||[]).push(r);const o=a(`${typ}('${gid()}',$,'${T(namn)}',$,$,#${l},#${ps},$${extra})`);(plan[pl]=plan[pl]||[]).push(o);return o};
const H=3.4,W=42,D=16,E=',$',tr=[-10,12],RI=H/20;
// Väggbit längs x (y fast) eller y (x fast) med dörröppningar: L = [[mitt, bredd], …]
const vagg=(p,namn,langs,fast,a,b,z,tj,k,lag,L=[],h=H-.25)=>{const bit=(s,t,z0,hh)=>{if(t-s<.02)return;const m=(s+t)/2;langs?el('IFCWALL',namn,p,m,fast,z0,t-s,tj,hh,k,lag,0,E):el('IFCWALL',namn,p,fast,m,z0,tj,t-s,hh,k,lag,0,E)};let s=a;for(const [m,w]of[...L].sort((x,y)=>x[0]-y[0])){bit(s,m-w/2,z,h);bit(m-w/2,m+w/2,z+2.1,h-2.1);s=m+w/2}bit(s,b,z,h)};
const dorr=(p,namn,langs,fast,m,w,z)=>langs?el('IFCDOOR',namn,p,m,fast,z,w,.08,2.1,K.tra,'A-DORR',0,',$,$,$,$,$'):el('IFCDOOR',namn,p,fast,m,z,.08,w,2.1,K.tra,'A-DORR',0,',$,$,$,$,$');
el('IFCSLAB','Bottenplatta',0,0,0,-.6,W+.4,D+.4,.6,K.bet,'K-GRUND',0,E);
for(let p=0;p<N;p++){const z=p*H,sist=p===N-1;
 // Bjälklag med hål för trapphusen
 if(sist)el('IFCSLAB','Takbjälklag',N,0,0,z+H-.25,W,D,.25,K.bet,'K-STOMME',0,E);else{el('IFCSLAB','Bjälklag',p+1,0,(D/2-2.9)/2,z+H-.25,W,D/2+2.9,.25,K.bet,'K-STOMME',0,E);let s=-W/2;for(const x of[...tr,1e9]){const t=x>1e8?W/2:x-1.35;el('IFCSLAB','Bjälklag',p+1,(s+t)/2,(-D/2-2.9)/2,z+H-.25,t-s,D/2-2.9,.25,K.bet,'K-STOMME',0,E);s=x+1.35}}
 for(const s of[-1,1]){const rum=[];for(let x=-18;x<=18;x+=6)if(s>0||!tr.some(t=>Math.abs(t-x)<2.6))rum.push([x,.9]);if(s<0)rum.push([-13.2,.9]);vagg(p,'Innervägg korridor',true,s*1.2,-W/2+.3,W/2-.3,z,.12,K.vit,'A-INNERVAGG',s<0?[...rum,...tr.map(t=>[t,1.2])]:rum);rum.forEach(([x])=>dorr(p,'Innerdörr 9x21',true,s*1.2,x,.9,z));
  for(let x=-15;x<=15;x+=6)if(s>0||!tr.some(t=>Math.abs(t-x)<1.6))vagg(p,'Innervägg gips',false,x,s>0?1.26:-D/2+.3,s>0?D/2-.3:-1.26,z,.12,K.vit,'A-INNERVAGG');
  for(let x=-18;x<=18;x+=3)if(s>0||!tr.some(t=>Math.abs(t-x)<2.6))el('IFCFURNISHINGELEMENT','Skrivbord',p,x+(x%6?0:.9),s*5.9,z,1.6,.8,.74,K.tra,'A-INREDNING',0,'')}
 for(const t of tr){dorr(p,'Branddörr trapphus 12x21',true,-1.2,t,1.2,z);for(const s of[-1,1])vagg(p,'Betongvägg trapphus',false,t+s*1.45,-D/2+.3,-1.26,z,.2,K.bet,'K-STOMME');
  if(!sist){for(let i=0;i<10;i++){el('IFCSTAIRFLIGHT','Trapplopp',p,t-.65,-2.9-(i+.5)*.28,z+i*RI-(i?.05:0),1.2,.3,RI+(i?.05:0),K.bet,'K-STOMME',0,',$,$,$,$,$');el('IFCSTAIRFLIGHT','Trapplopp',p,t+.65,-2.9-(9-i+.5)*.28,z+H/2+i*RI-.05,1.2,.3,RI+.05,K.bet,'K-STOMME',0,',$,$,$,$,$')}el('IFCSLAB','Vilplan',p,t,-6.7,z+H/2-.2,2.5,1.8,.2,K.bet,'K-STOMME',0,E)}}
 // Fasad med fönsterband och entréer i gavlarna
 for(const s of[-1,1]){for(let i=0;i<14;i++){const x=-19.5+i*3;el('IFCWALL','Fasad bröstning',p,x,s*(D/2-.15),z,3,.3,.9,K.tegel,'A-FASAD',0,E);el('IFCWALL','Fasad överstycke',p,x,s*(D/2-.15),z+2.5,3,.3,H-2.5,K.tegel,'A-FASAD',0,E);el('IFCWINDOW','Fönster 24x16',p,x,s*(D/2-.15),z+.9,2.4,.12,1.6,K.glas,'A-FASAD',0,',$,$,$,$,$');el('IFCWALL','Fasad pelare',p,x+1.35,s*(D/2-.15),z+.9,.6,.3,1.6,K.tegel,'A-FASAD',0,E)}
  const w=p?0:s<0?1.8:1;vagg(p,'Fasad gavel',false,s*(W/2-.15),-D/2+.3,D/2-.3,z,.3,K.tegel,'A-FASAD',w&&!UTAN?[[0,w]]:[],H);if(w&&!UTAN)dorr(p,s<0?'Entrédörr 18x21':'Utrymningsdörr 10x21',false,s*(W/2-.15),0,w,z)}
}
const zt=N*H;el('IFCROOF','Taktäckning papp',N,0,0,zt,W+.6,D+.6,.15,K.mork,'A-TAK',0,E);
const pl=[];for(let p=0;p<=N;p++){const s=a(`IFCBUILDINGSTOREY('${gid()}',$,'${T(p===N?'Tak':'Plan '+(10+p))}',$,$,#${root},$,$,.ELEMENT.,${f(p*H)})`);pl.push(s);if(plan[p])a(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${gid()}',$,$,$,(${plan[p].map(x=>'#'+x)}),#${s})`)}a(`IFCRELAGGREGATES('${gid()}',$,$,$,#${bld},(${pl.map(x=>'#'+x)}))`);
for(const k in lager)a(`IFCPRESENTATIONLAYERASSIGNMENT('${k}',$,(${lager[k].map(x=>'#'+x)}),$)`);
fs.writeFileSync(ut,`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('v.ifc','2026-12-24T00:00:00',(''),(''),'gen','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`);console.log(ut,n);
