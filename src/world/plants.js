// Ground cover: ferns, bell flowers, canopy, vines, grass, flowers, little mushrooms, puffballs, the arrival bank, lantern flowers, dandelions, orb pods, lily pads and reeds.
// (Split from the single-file client in P2; behaviour unchanged.)
import { painted } from '../art/painted.js';
import { colorize, glowPts, inst, merge, plantMat, sph, sway, tints } from '../render/materials.js';
import { scene } from '../render/renderer.js';
import { fernTex, orbMat, vineTex } from '../render/textures.js';
import { KIT } from './models.js';
import { shroomTops } from './mushrooms.js';
import { C, DANCE, H, R, SX, SZ, T, V, WY, bankPt, inClear, lerp, pal, pick, rand, rw, rx } from './terrain.js';
import { btc, curves, glowGeos, trees, woodGeos } from './trees.js';

let green,bells,lanternSpots,pads;
export function initPlants1(){
// fiddlehead ferns (spirals) and arching bell-flower stems
green=(X,Y,Z,ny)=>btc.copy(C('#2f6a2a')).lerp(C('#6aa84a'),.5+.5*ny);
for(let i=0;i<90;i++){const[x,z]=bankPt(1.5,22);const y=H(x,z);if(y<WY)continue;const h=rand(1.2,3),r0=rand(.25,.5),a=R()*6.28,pts=[];
 for(let k=0;k<=24;k++){const u=k/24;if(u<.5)pts.push(V(0,u*2*h,0));else{const th=(u-.5)/.5*Math.PI*2.6,rr=r0*(1-(u-.5)*1.6);pts.push(V(Math.sin(th)*rr,h+r0-Math.cos(th)*rr,0))}}
 const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,rand(.04,.07),5);tg.rotateY(a);tg.translate(x,y,z);woodGeos.push(colorize(tg,green))}
bells=[];
for(let i=0;i<70;i++){const[x,z]=bankPt(1.5,20);const y=H(x,z);if(y<WY)continue;const h=rand(2,4.2),a=R()*6.28,reach=rand(.8,1.6),d=V(Math.cos(a),0,Math.sin(a));
 const cv=new T.CatmullRomCurve3([V(x,y,z),V(x,y+h*.7,z).addScaledVector(d,reach*.2),V(x,y+h,z).addScaledVector(d,reach*.7),V(x,y+h*.85,z).addScaledVector(d,reach*1.2)]);
 woodGeos.push(colorize(new T.TubeGeometry(cv,16,.035,4),green));const col=pick([[.4,2.2,3],[1.6,.8,3],[.6,3,2],[3,1,2.2]]);
 for(let k=0;k<Math.floor(rand(3,6));k++){const p=cv.getPoint(rand(.55,1));bells.push({x:p.x,y:p.y-.05,z:p.z,sx:rand(.7,1.2),rx:rand(-.2,.2),rz:rand(-.2,.2),c:new T.Color(...col).multiplyScalar(.7)});glowPts.push([p.x,p.y-.32,p.z,col[0]*.22,col[1]*.22,col[2]*.22,.9])}}
scene.add(new T.Mesh(merge(woodGeos),new T.MeshLambertMaterial({vertexColors:true})));
scene.add(new T.Mesh(merge(glowGeos),new T.MeshBasicMaterial({vertexColors:true})));
{const bg=new T.ConeGeometry(.17,.32,10,1,true);bg.translate(0,-.16,0);inst(bg,new T.MeshBasicMaterial({side:T.DoubleSide}),bells)}
// canopy
{const items=[];trees.forEach(t=>{for(let i=0;i<3;i++){const p=t.at(1);items.push({x:p.x+rand(-10,10),y:p.y+rand(-10,4),z:p.z+rand(-10,10),sx:rand(9,17),sy:rand(5,9),sz:rand(9,17),ry:R()*6,c:C(pick(['#13261f','#182a2c','#1c2a1c','#221a30']))})}});
 // soft leafy clumps instead of faceted gems: lumpy smooth blob, lit from the moon with a teal rim
 const cg=new T.SphereGeometry(1,28,20),cp=cg.attributes.position,v=new T.Vector3();
 for(let i=0;i<cp.count;i++){v.fromBufferAttribute(cp,i);const k=1+.22*Math.sin(v.x*4.1+v.y*2.3)*Math.sin(v.z*3.7-v.y*1.9)+.1*Math.sin(v.x*9.+v.z*8.)+.06*Math.sin(v.y*14.+v.x*11.);v.multiplyScalar(k);cp.setXYZ(i,v.x,v.y,v.z)}
 cg.computeVertexNormals();
 const cm=new T.MeshLambertMaterial({emissive:C('#04080a')});
 cm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
  vec3 vd=normalize(vViewPosition);gl_FragColor.rgb+=vec3(.02,.12,.14)*pow(1.-abs(dot(normalize(vNormal),vd)),3.);`)};
 inst(cg,cm,items)}
// hanging vines
{const pl=new T.PlaneGeometry(1,1,1,10);pl.translate(0,-.5,0);const vg=merge([pl,pl.clone().rotateY(Math.PI/2)],['position','normal','uv']);const items=[];
 curves.forEach(cv=>{const n=Math.floor(cv.getLength()/1.1);for(let k=0;k<n;k++){const p=cv.getPoint(rand(.1,1));const len=Math.min(rand(3,18),p.y-Math.max(H(p.x,p.z),WY)-2.5);if(len>1)items.push({x:p.x,y:p.y,z:p.z,sx:rand(.7,1.5),sy:len,sz:rand(.7,1.5),ry:R()*6})}});
 inst(vg,sway(new T.MeshLambertMaterial({map:vineTex,alphaTest:.45,side:T.DoubleSide,emissive:C('#16330e')}),'vine',.9,true),items)}
// grass (tall to a tiny person)
{const bl=[];for(let i=0;i<7;i++){const g=new T.PlaneGeometry(.09,1,1,4);g.translate(0,.5,0);const p=g.attributes.position,c=[];
  for(let j=0;j<p.count;j++){const y=p.getY(j);p.setX(j,p.getX(j)*(1-y*.9));p.setZ(j,y*y*.3);const v=.25+.75*y;c.push(v,v,v)}
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();g.rotateX(rand(-.15,.15));g.rotateY(R()*6.28);g.translate(rand(-.2,.2),0,rand(-.2,.2));bl.push(g)}
 const items=[];for(let i=0;i<16000;i++){const z=rand(-175,175),s=R()<.5?-1:1,d=rw(z)+1.6+Math.pow(R(),1.7)*30,x=rx(z)+s*d,y=H(x,z);if(y<WY+.15||Math.hypot(x-SX,z-SZ)<7||Math.hypot(x-SX,z-SZ-10)<4)continue;
  if(inClear(x,z)&&R()<.85)continue;
  if(KIT){items.push({x,y:y-.03,z,sx:rand(1.1,2),sy:rand(.9,2.4),ry:R()*6,c:tints(['#ffffff','#e8f4ee','#dcefe8','#f4fff0','#d8e8f8'])})}
  else items.push({x,y:y-.05,z,sx:rand(.8,1.4),sy:rand(.5,2.2),ry:R()*6,c:C(pick(['#4d8a34','#3a7a3a','#5f9a3a','#2f6a44','#6aa04a','#3a8a6a']))})}
 if(KIT)inst(KIT.grass,plantMat('grassK',.12),items,1);
 else inst(merge(bl),sway(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:C('#06120a')}),'grass',.12),items,1)}
// ferns
{const fr=[];for(let i=0;i<6;i++){const g=new T.PlaneGeometry(.5,1.6,1,5);g.translate(0,.8,0);const p=g.attributes.position;for(let j=0;j<p.count;j++){const y=p.getY(j);p.setZ(j,(y/1.6)**2*.5)}g.computeVertexNormals();g.rotateX(-.75);g.rotateY(i/6*6.28+R()*.4);fr.push(g)}
 const items=[];for(let i=0;i<1400;i++){const[x,z]=bankPt(2,26);const y=H(x,z);if(y<WY)continue;items.push({x,y,z,sx:rand(1.2,2.6),ry:R()*6,c:C(pick(['#7fb860','#5f9a4a','#9ac070']))})}
 if(KIT)inst(KIT.fern,plantMat('fernK',.05),items.map(it=>({...it,sx:it.sx*.9,c:tints(['#ffffff','#e6f2ea','#f0fff4'])})),1);
 else inst(merge(fr,['position','normal','uv']),sway(new T.MeshLambertMaterial({map:fernTex,alphaTest:.5,side:T.DoubleSide,emissive:C('#08160a')}),'fern',.05),items,1)}
// lavender spikes and pink coral blooms
{const items=[];for(let k=0;k<150;k++){const[cx,cz]=bankPt(1.5,22);for(let i=0;i<rand(10,22);i++){const x=cx+rand(-2.5,2.5),z=cz+rand(-2.5,2.5),y=H(x,z);if(y<WY||inClear(x,z))continue;items.push({x,y,z,sx:rand(1.2,2.2),sy:rand(2,4.2),rx:rand(-.15,.15),rz:rand(-.15,.15),c:C(pick(['#8a5ae0','#a070f0','#6a48c8','#b48af5']))})}}
 if(KIT)inst(KIT.spike,plantMat('spikeK',.04,{selfLit:.45}),items.map(it=>({...it,sx:it.sx*.8,sy:it.sy*.45,c:tints(['#ffffff','#e8e0ff','#ffe8f8'])})));
 else{const g=new T.ConeGeometry(.08,.6,6,4);g.translate(0,.3,0);inst(g,new T.MeshLambertMaterial({emissive:C('#3a1a78'),emissiveIntensity:.8}),items)}}
{const items=[];for(let k=0;k<100;k++){const near=k<14;const[cx,cz]=near?bankPt(1.5,10,rand(110,126),-1):bankPt(1.5,20);for(let i=0;i<rand(14,26);i++){const x=cx+rand(-1.8,1.8),z=cz+rand(-1.8,1.8),y=H(x,z);if(y<WY||inClear(x,z))continue;items.push({x,y:y+rand(.1,1),z,sx:rand(.8,1.8),c:C(pick(['#ff4a6a','#ff6a9a','#e0306a','#ff8ab0']))})}}
 if(KIT)inst(KIT.blooms,plantMat('bloomK',.03,{selfLit:.5}),items.filter((_,i)=>i%6===0).map(it=>({...it,y:H(it.x,it.z)-.02,sx:it.sx*.85,ry:R()*6,c:tints(['#ffffff','#fff0f4','#ffe4ec'])})));
 else inst(new T.IcosahedronGeometry(.12,1),new T.MeshLambertMaterial({emissive:C('#6a1030'),emissiveIntensity:.9}),items)}
// little mushrooms (still bigger than you) in three shapes, plus the fairy ring
{const st=[],caps=[[],[],[]];
 const addSmall=(x,z,h,r,col,glow,ty)=>{const y=H(x,z);if(y<WY)return;const tilt=rand(-.2,.2);st.push({x,y,z,sx:r*.25,sy:h,rz:tilt,c:C('#d8d0e0')});const tx=x-Math.sin(tilt)*h,ty2=y+Math.cos(tilt)*h;
  caps[ty].push({x:tx,y:ty2,z,sx:r*(ty===2?1.4:1),sy:r*(ty===1?1.1:ty===2?.22:.45),rz:tilt,c:new T.Color(...col).multiplyScalar(.8)});if(glow)glowPts.push([tx,ty2,z,col[0]*.25,col[1]*.25,col[2]*.25,r*3.5])};
 const cols=[[1.8,.6,1],[2,.9,.4],[1.2,.8,1.8],[1.6,1.4,1.3],[.4,1.4,2],[.5,2,1],[2.2,.4,.4]];
 for(let i=0;i<800;i++){let x,z;if(R()<.5){const b=pick(shroomTops);x=b.p.x+rand(-b.r,b.r);z=b.p.z+rand(-b.r,b.r)}else[x,z]=bankPt(1.5,25);if(inClear(x,z))continue;const h=rand(.4,3.2);addSmall(x,z,h,rand(.25,.25+h*.35),pick(cols),R()<.35,Math.floor(R()*3))}
 for(let i=0;i<26;i++){const a=i/26*6.283,x=DANCE[0]+Math.cos(a)*3.4,z=DANCE[1]+Math.sin(a)*3.4;addSmall(x,z,rand(.35,.7),rand(.25,.4),pal(i/26).map(v=>v*2.2),true,i%3)}
 if(KIT){inst(KIT.smallstem,painted(new T.MeshLambertMaterial({vertexColors:true}),{top:.3,selfLit:.4,rim:.2}),st.map(it=>({...it,sx:it.sx*2.8,c:C('#ffffff')})));
  const capG=KIT.smallcap.clone().translate(0,-1,0);
  inst(capG,new T.MeshBasicMaterial({vertexColors:true}),[...caps[0],...caps[1],...caps[2]].map(it=>({...it,sx:it.sx/.42,sy:Math.min(it.sy,it.sx*.55)/.26,c:it.c.clone().multiplyScalar(.45)})))}
 else{const sg=new T.CylinderGeometry(.7,1,1,8);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial({emissive:C('#2a2030')}),st);
 inst(new T.SphereGeometry(1,16,8,0,6.29,0,Math.PI/2),new T.MeshBasicMaterial(),caps[0]);
 const bc=new T.ConeGeometry(1,1,14,1,true);bc.translate(0,.4,0);inst(bc,new T.MeshBasicMaterial({side:T.DoubleSide}),caps[1]);
 inst(new T.SphereGeometry(1,16,6,0,6.29,0,Math.PI/2),new T.MeshBasicMaterial(),caps[2])}}
// puffballs
{const items=[];for(let k=0;k<70;k++){const[cx,cz]=bankPt(2,24);for(let i=0;i<rand(2,7);i++){const x=cx+rand(-1.2,1.2),z=cz+rand(-1.2,1.2),y=H(x,z);if(y<WY||inClear(x,z))continue;const s=rand(.25,.9);items.push({x,y:y+s*.6,z,sx:s,sy:s*.85,c:C(pick(['#e8e0f0','#f0e8d8','#d8e8ff']))});if(R()<.25)glowPts.push([x,y+s*.6,z,.3,.35,.45,s*2.5])}}
 if(KIT)inst(KIT.puffball,painted(new T.MeshLambertMaterial({vertexColors:true}),{top:.3,selfLit:.45,rim:.35,rimColor:C('#c8d8ff')}),items.map(it=>({...it,y:H(it.x,it.z)-it.sx*.1,sx:it.sx*2,sy:it.sy*2,c:C('#ffffff')})));
 else inst(new T.SphereGeometry(1,20,14),new T.MeshLambertMaterial({emissive:C('#2a2838')}),items)}
// the bank where you arrive: lush and close, like the foreground in the reference (moss, flowers, ferns)
if(KIT){const g=[],b=[],f=[],sp=[];
 for(let i=0;i<1600;i++){const a=rand(-Math.PI*.95,Math.PI*.95),d=2.2+Math.pow(R(),1.4)*16,x=SX+Math.sin(a)*d*.8-1,z=SZ-Math.cos(a)*d,y=H(x,z);if(y<WY+.12)continue;
  const r=R();if(r<.72)g.push({x,y:y-.03,z,sx:rand(1,1.9),sy:rand(.8,2),ry:R()*6,c:tints(['#ffffff','#e8f4ee','#dcefe8'])});
  else if(r<.84)b.push({x,y:y-.02,z,sx:rand(.8,1.5),ry:R()*6,c:tints(['#ffffff','#fff0f4','#ffe0f0','#f0e4ff'])});
  else if(r<.94)f.push({x,y,z,sx:rand(1,1.8),ry:R()*6,c:tints(['#ffffff','#e6f2ea'])});
  else sp.push({x,y,z,sx:rand(.9,1.4),sy:rand(.8,1.4),ry:R()*6,c:tints(['#ffffff','#e8e0ff'])})}
 inst(KIT.grass,plantMat('grassK',.12),g,1);inst(KIT.blooms,plantMat('bloomK',.03,{selfLit:.5}),b);inst(KIT.fern,plantMat('fernK',.05),f,1);inst(KIT.spike,plantMat('spikeK',.04,{selfLit:.45}),sp)}
// lantern flowers
lanternSpots=[];
{const st=[],bu=[];for(let k=0;k<110;k++){const[cx,cz]=k<12?bankPt(1.5,9,rand(110,126),k%2?1:-1):bankPt(1.5,18);for(let i=0;i<rand(1,5);i++){const x=cx+rand(-1.5,1.5),z=cz+rand(-1.5,1.5),y=H(x,z);if(y<WY||inClear(x,z))continue;const h=rand(1.5,5),t=rand(-.15,.15),r=rand(.12,.24);
  st.push({x,y,z,sx:1,sy:h,rz:t,c:C('#2f5a2a')});const bx=x-Math.sin(t)*h,by=y+Math.cos(t)*h;bu.push({x:bx,y:by,z,sx:r,c:new T.Color(3.4,1.8,.6)});glowPts.push([bx,by,z,1.1,.6,.18,r*9]);if(i===0)lanternSpots.push(V(bx,by,z))}}
 const sg=new T.CylinderGeometry(.025,.04,1,5);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial(),st);inst(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial(),bu)}
// dandelion puffs of glowing seeds
{const st=[];for(let k=0;k<60;k++){const[x,z]=bankPt(2,22);const y=H(x,z);if(y<WY||inClear(x,z))continue;const h=rand(2.5,5);st.push({x,y,z,sx:.8,sy:h,c:C('#6a8a5a')});
  for(let i=0;i<40;i++){const u=i/40,th=i*2.39996,yy=1-2*u,rr=Math.sqrt(1-yy*yy);glowPts.push([x+Math.cos(th)*rr*.5,y+h+.45+yy*.5,z+Math.sin(th)*rr*.5,.35,.4,.5,.1])}glowPts.push([x,y+h+.45,z,.3,.35,.5,1.2])}
 const sg=new T.CylinderGeometry(.025,.04,1,5);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial(),st)}
// rainbow orb pods
{const st=[],orbs=[];for(let k=0;k<55;k++){const[x,z]=bankPt(2,24);const y=H(x,z);if(y<WY||inClear(x,z))continue;for(let i=0;i<rand(1,4);i++){const ox=x+rand(-.6,.6),oz=z+rand(-.6,.6),h=rand(1.5,5),r=rand(.25,.7);st.push({x:ox,y,z:oz,sx:1.4,sy:h,rz:rand(-.1,.1),c:C('#3a5a4a')});orbs.push({x:ox,y:y+h+r*.8,z:oz,sx:r})}}
 const sg=new T.CylinderGeometry(.025,.04,1,5);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial(),st);inst(new T.SphereGeometry(1,20,14),orbMat(),orbs)}
// lily pads, lotus and reeds on the river
pads=[];
{const pi=[],lo=[];for(let i=0;i<170;i++){const z=rand(-170,170),s=R()<.5?-1:1,x=rx(z)+s*(rw(z)-rand(.1,2.6));if(H(x,z)>WY-.15)continue;const r=rand(.5,1.4);pads.push({x,z,r});pi.push({x,y:WY+.03+R()*.01,z,sx:r,ry:R()*6.28,c:C(pick(['#2f7a3a','#3a8a2a','#2a6a4a']))});
  if(R()<.35){const ls=rand(.35,.55);lo.push({x:x+rand(-.2,.2),y:WY+.05,z:z+rand(-.2,.2),sx:ls,ry:R()*6});glowPts.push([x,WY+.3,z,.55,.2,.38,ls*2.2])}}
 const pg=new T.CircleGeometry(1,24,.25,5.9);pg.rotateX(-Math.PI/2);inst(pg,new T.MeshLambertMaterial({emissive:C('#06220e'),side:T.DoubleSide}),pi,1);
 const cp=[];for(let i=0;i<=10;i++){const a=i/10;cp.push(new T.Vector2(.08+.92*Math.sin(a*1.4),a*.9))}const lg=new T.LatheGeometry(cp,48),p=lg.attributes.position,c=[];
 for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),Y=p.getY(i),k=.55+.45*Math.abs(Math.cos(Math.atan2(Z,X)*4));p.setX(i,X*k);p.setZ(i,Z*k);p.setY(i,Y*(.6+.4*k));const tt=Y/.9;c.push(lerp(1.6,2.4,tt),lerp(1.4,.6,tt),lerp(1.5,1.3,tt))}
 lg.setAttribute('color',new T.Float32BufferAttribute(c,3));inst(lg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),lo,1)}
{const st=[],hd=[];for(let i=0;i<800;i++){const z=rand(-172,172),s=R()<.5?-1:1,x=rx(z)+s*(rw(z)+rand(-1,1.8)),y=H(x,z);if(y<WY-1||inClear(x,z))continue;const h=rand(2,4.5),rxx=rand(-.12,.12),rzz=rand(-.12,.12);
  st.push({x,y,z,sx:1,sy:h,rx:rxx,rz:rzz,c:C(pick(['#4a7a3a','#5a8a3a','#3a6a3a']))});if(R()<.6){const glow=R()<.18;hd.push({x:x-Math.sin(rzz)*h,y:y+h*.93,z:z+Math.sin(rxx)*h,sx:.07,sy:.36,rx:rxx,rz:rzz,c:glow?C('#40ffe0'):C('#5a3422')});if(glow)glowPts.push([x-Math.sin(rzz)*h,y+h*.93,z+Math.sin(rxx)*h,.15,.9,.8,.9])}}
 const sg=new T.CylinderGeometry(.02,.035,1,4);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial({emissive:C('#081808')}),st,1);inst(sph,new T.MeshLambertMaterial({emissive:C('#140a08')}),hd,1)}
}
export { lanternSpots, pads };
