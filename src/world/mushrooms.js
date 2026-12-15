// The giant mushrooms: Blender models when loaded, procedural ones otherwise.
// (Split from the single-file client in P2; behaviour unchanged.)
import { anchors, colliders, glowPts, psy } from '../render/materials.js';
import { scene } from '../render/renderer.js';
import { gillTex } from '../render/textures.js';
import { C, H, R, T, V, bankPt, lerp, pick, rand, rw, rx, sstep } from './terrain.js';
import { G } from '../state.js';

let stemMat,gillMat,gillMatT,capStd,capMats,amanitaMat,parasolMat,bellMat,funnelMat,spotM,spotW,shroomTops,MODEL_FOR,cStemDk,cStemLt,cStemTop,stc;
function shroomModel(x,z,s,type){const M=G.MODELS[pick(MODEL_FOR[type]||MODEL_FOR.dome)],o=M.root.clone(),y=H(x,z),sc=s*rand(.85,1.05);
 o.scale.setScalar(sc);o.position.set(x,y-sc*.02,z);o.rotation.y=R()*6.28;scene.add(o);o.updateMatrixWorld(true);
 const under=M.gill.clone().applyMatrix4(o.matrixWorld),capR=M.capR*sc,col=C('#ff9a6a');
 const glowC=type==='bell'?C('#5fe0d8'):type==='funnel'?C('#ffc060'):col;
 anchors.push({p:under,r:capR*4.5,i:2.6,c:glowC});
 glowPts.push([under.x,under.y+capR*.15,under.z,glowC.r*.9,glowC.g*.5,glowC.b*.4,capR*2.2]);
 shroomTops.push({p:under,r:capR});colliders.push([x,z,M.stemR*sc*1.8])}
function stemGeo(sh,sr,bend,prof,c1=cStemLt,c2=cStemTop){const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new T.Vector2(sr*prof(t),t*sh))}
 const sg=new T.LatheGeometry(pts,20),sp=sg.attributes.position,sc=[];
 for(let i=0;i<sp.count;i++){const t=sp.getY(i)/sh;sp.setX(i,sp.getX(i)+bend*t*t);stc.copy(cStemDk).lerp(c1,sstep(0,.45,t)).lerp(c2,sstep(.85,1,t));sc.push(stc.r,stc.g,stc.b)}
 sg.setAttribute('color',new T.Float32BufferAttribute(sc,3));sg.computeVertexNormals();return sg}
function addSpots(arr,cap,n,R0,Hc,prof,sz){for(let i=0;i<n;i++){const t=rand(.12,.85),th=R()*6.28,[r,y,nr,ny]=prof(t);
 const m=new T.Matrix4().compose(V(Math.cos(th)*r,y,Math.sin(th)*r),new T.Quaternion().setFromUnitVectors(V(0,1,0),V(Math.cos(th)*nr,ny,Math.sin(th)*nr).normalize()),V(1,.35,1).multiplyScalar(R0*rand(sz[0],sz[1])));
 arr.push(new T.Matrix4().multiplyMatrices(cap.matrixWorld,m))}}
function bigShroom(x,z,s,type='dome'){
 if(G.MODELS){shroomModel(x,z,s,type);return}
 const y=H(x,z);const g=new T.Group();g.position.set(x,y-.4,z);g.rotation.y=R()*6.28;scene.add(g);
 if(type==='bell'){for(let k=0;k<Math.floor(rand(3,6));k++){const ss=s*rand(.55,1),a=R()*6.28,o=rand(0,.08)*s;bellOne(g,Math.cos(a)*o,Math.sin(a)*o,ss,(R()-.5)*.3*ss)}colliders.push([x,z,s*.12]);return}
 let sh=s*rand(.8,1),sr=s*.055*rand(.8,1.2),bend=s*rand(-.14,.14),R0=s*rand(.36,.48),Hc=R0*rand(.42,.6);
 let prof=t=>1+1.5*Math.pow(1-t,4)-.15*t+.05*Math.sin(t*20),c1=cStemLt,c2=cStemTop;
 if(type==='parasol'){sh=s*rand(1,1.2);sr=s*.035;R0=s*rand(.42,.52);Hc=R0*.2;prof=t=>1+1.8*Math.pow(1-t,6)-.2*t+.08*(t>.62&&t<.68?6:0);c2=C('#e8d8c0')}
 if(type==='amanita'){sr=s*.065;prof=t=>1+2.6*Math.exp(-t*14)-.12*t+(Math.abs(t-.72)<.03?.35:0);c1=C('#f4f0ea');c2=C('#fff6ea');Hc=R0*rand(.38,.5)}
 if(type==='funnel'){sh=s*rand(.6,.8);sr=s*.07;R0=s*rand(.34,.42);Hc=R0*.7;prof=t=>1+.6*Math.pow(1-t,3)+Math.pow(t,6)*3.5;c1=C('#f0a040');c2=C('#ffc060')}
 g.add(new T.Mesh(stemGeo(sh,sr,bend,prof,c1,c2),stemMat));
 const cap=new T.Group();cap.position.set(bend,sh,0);cap.rotation.set(rand(-.12,.12),0,-bend/sh*.8+rand(-.08,.08));g.add(cap);
 let under=V(0,-Hc*.9,0),cp=[];
 if(type==='dome'||type==='amanita'){for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;cp.push(new T.Vector2(R0*Math.sin(a)*(1+.05*i/16),Hc*Math.pow(Math.cos(a),.75)))}
  cp.push(new T.Vector2(R0*1.04,-Hc*.06),new T.Vector2(R0*.99,-Hc*.12));
  cap.add(new T.Mesh(new T.LatheGeometry(cp,48),type==='amanita'?amanitaMat:pick(capMats)));
  const gp=[];for(let i=0;i<=8;i++){const t=i/8;gp.push(new T.Vector2(lerp(sr*.8,R0*.985,t),lerp(-Hc*.38,-Hc*.1,Math.sqrt(t))))}
  cap.add(new T.Mesh(new T.LatheGeometry(gp,64),gillMat));g.updateMatrixWorld(true);
  const pr=t=>{const a=t*Math.PI/2;return[R0*Math.sin(a)*(1+.05*t),Hc*Math.pow(Math.cos(a),.75),Math.sin(a),Math.cos(a)]};
  if(type==='amanita')addSpots(spotW,cap,Math.floor(rand(25,45)),R0,Hc,pr,[.035,.08]);else addSpots(spotM,cap,Math.floor(rand(10,30)),R0,Hc,pr,[.03,.06])}
 else if(type==='parasol'){const pp=[[0,1.5],[.08,1.45],[.18,1.1],[.4,.75],[.7,.35],[1,0],[.99,-.12]];cp=pp.map(([r,h])=>new T.Vector2(R0*r,Hc*h));
  cap.add(new T.Mesh(new T.LatheGeometry(cp,56),parasolMat));
  const gp=[];for(let i=0;i<=8;i++){const t=i/8;gp.push(new T.Vector2(lerp(sr*1.2,R0*.98,t),lerp(-Hc*.25,-Hc*.1,t)))}
  cap.add(new T.Mesh(new T.LatheGeometry(gp,64),gillMat));g.updateMatrixWorld(true);under=V(0,-Hc*.6,0);
  addSpots(spotM,cap,Math.floor(rand(40,70)),R0,Hc,t=>[R0*lerp(.15,.95,t),Hc*lerp(1.15,.05,t),.3,1],[.02,.04])}
 else if(type==='funnel'){const n=48;for(let i=0;i<=12;i++){const t=i/12;cp.push(new T.Vector2(R0*(.05+t),Hc*(Math.pow(t,1.6)*.9-.05)))}
  const fg=new T.LatheGeometry(cp,n),p=fg.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),r=Math.hypot(X,Z);p.setY(i,p.getY(i)+Math.sin(Math.atan2(Z,X)*7)*Hc*.12*Math.pow(r/R0,3))}fg.computeVertexNormals();
  cap.add(new T.Mesh(fg,funnelMat));under=V(0,Hc*.2,0);g.updateMatrixWorld(true)}
 under.applyMatrix4(cap.matrixWorld);
 const col=type==='amanita'?C('#ff6a40'):type==='funnel'?C('#ffc050'):C('#ff9a55');
 anchors.push({p:under,r:R0*4.5,i:2.6,c:col});
 glowPts.push([under.x,under.y+Hc*.4,under.z,col.r*.9,col.g*.5,col.b*.4,R0*2.4]);
 shroomTops.push({p:under,r:R0});
 colliders.push([x,z,sr*1.7]);
}
function bellOne(g,ox,oz,s,bend){const sh=s,sr=s*.03,R0=s*.15,Hc=R0*1.7;
 const st=stemGeo(sh,sr,bend,t=>1+.8*Math.pow(1-t,5),C('#c0f0e8'),C('#e0fff8'));st.translate(ox,0,oz);g.add(new T.Mesh(st,stemMat));
 const cap=new T.Group();cap.position.set(ox+bend,sh,oz);cap.rotation.set(rand(-.2,.2),0,rand(-.2,.2));g.add(cap);
 const cp=[];for(let i=0;i<=14;i++){const a=i/14;cp.push(new T.Vector2(R0*(Math.pow(a,.6)+(a>.85?(a-.85)*.8:0)),Hc*(1-a)))}
 cap.add(new T.Mesh(new T.LatheGeometry(cp,32),bellMat));
 const gp=[];for(let i=0;i<=6;i++){const t=i/6;gp.push(new T.Vector2(lerp(sr,R0*.97,t),lerp(Hc*.55,.02,t)))}cap.add(new T.Mesh(new T.LatheGeometry(gp,40),gillMatT));
 g.updateMatrixWorld(true);const u=V(0,Hc*.1,0).applyMatrix4(cap.matrixWorld);glowPts.push([u.x,u.y,u.z,.2,1.2,1.1,R0*3]);anchors.push({p:u,r:R0*6,i:1.8,c:C('#40ffe0')});shroomTops.push({p:u,r:R0})}
export function initMushrooms1(){
// giant mushrooms of several species
stemMat=new T.MeshLambertMaterial({vertexColors:true});
gillMat=new T.MeshBasicMaterial({map:gillTex,color:new T.Color(1.55,.95,.85),side:T.DoubleSide});
gillMatT=new T.MeshBasicMaterial({map:gillTex,color:new T.Color(.6,2.4,2.2),side:T.DoubleSide});
capStd=(c,e,ei=.7)=>psy(new T.MeshStandardMaterial({color:C(c),roughness:.55,emissive:C(e),emissiveIntensity:ei,side:T.DoubleSide}));
capMats=['#9c8ad4','#a896dc','#8c7cc6','#b39ad4','#8270bc','#b48cc8'].map(c=>capStd(c,'#3a2058',.55));
amanitaMat=capStd('#e0202c','#5a0614',.9);parasolMat=capStd('#c8a07c','#3a2014');bellMat=capStd('#40e8d8','#0a7a7a',1.3);funnelMat=capStd('#ffaa30','#7a3a08',1.1);
spotM=[];spotW=[];shroomTops=[];
// a painted giant mushroom from the Blender set; s = its height in metres
MODEL_FOR={dome:['a','b','c'],amanita:['spotted'],parasol:['parasol'],bell:['bell'],funnel:['funnel']};
cStemDk=C('#26372a');cStemLt=C('#ddd2ea');cStemTop=C('#ffcfa8');stc=new T.Color();
[[100,16,30,'dome'],[83,-10,19,'amanita'],[86,13,16,'funnel'],[70,-22,24,'parasol'],[58,15,26,'dome'],[44,-12,15,'bell'],[30,19,28,'amanita'],[15,-14,21,'parasol'],[0,12,18,'dome'],[-15,-18,30,'amanita'],[-30,10,20,'bell'],[-45,-11,24,'dome'],[-62,16,28,'parasol'],[-78,-15,19,'funnel'],[-95,12,22,'amanita'],[-110,-17,29,'dome'],[-125,14,20,'bell'],[-140,-12,22,'parasol'],[116,13,14,'bell'],[128,15,22,'amanita'],[140,-15,26,'dome']]
.forEach(([z,dx,s,ty])=>{const w=rw(z)+4.5;bigShroom(rx(z)+Math.sign(dx)*Math.max(Math.abs(dx),w),z,s,ty)});
for(let i=0;i<54;i++){const[x,z]=bankPt(3,28);bigShroom(x,z,rand(5,12),pick(['dome','dome','amanita','parasol','bell','funnel']))}
{const sg=new T.SphereGeometry(1,8,6);
 const a=new T.InstancedMesh(sg,new T.MeshLambertMaterial({color:C('#3a2a5a'),emissive:C('#1a0f2a')}),spotM.length);spotM.forEach((m,i)=>a.setMatrixAt(i,m));a.frustumCulled=false;scene.add(a);
 const b=new T.InstancedMesh(sg,new T.MeshBasicMaterial({color:new T.Color(1.5,1.4,1.3)}),spotW.length);spotW.forEach((m,i)=>b.setMatrixAt(i,m));b.frustumCulled=false;scene.add(b)}
}
export { capMats, amanitaMat, shroomTops };
