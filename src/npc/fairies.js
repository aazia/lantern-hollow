// The small fairies and the fairy folk of the glade, and their updates.
// (Split from the single-file client in P2; behaviour unchanged.)
import { actx, chime, humG, noise, panOf, pluck, soundOn } from '../audio/audio.js';
import { anchors, cone, glowB, lam, mesh, sph, toLayer } from '../render/materials.js';
import { camera, scene } from '../render/renderer.js';
import { wingMatF, wingTex } from '../render/textures.js';
import { fireC, fireP, orb, orbC, stalls } from '../world/glade.js';
import { shroomTops } from '../world/mushrooms.js';
import { dpush } from '../world/particles.js';
import { C, COMM, DANCE, H, PLAZA, R, T, V, WY, clamp, pal, pick, rand, side } from '../world/terrain.js';
import { brewC, chimneys } from '../world/village.js';
import { angWrap, handW, tmpV } from './anim.js';
import { goblins } from './goblins.js';
import { G } from '../state.js';

let fNames,fairies,fairyHome,faeNames,offers,wants,faes,gladePt;
function fairy(home){const g=new T.Group(),hue=pick([[.5,1.8,3],[3,.9,2.2],[3,2.2,.7],[1.2,3,1.4],[2,1.2,3]]),col=new T.Color(...hue);
 g.add(mesh(sph,glowB(hue[0]*.8,hue[1]*.8,hue[2]*.8),[0,0,0],[.035,.1,.035]),mesh(sph,glowB(2.6,2.3,2),[0,.13,0],[.04,.04,.04]));
 const wm=new T.MeshBasicMaterial({map:wingTex,color:col.clone().multiplyScalar(.55),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 const wg=new T.PlaneGeometry(.24,.36);wg.translate(.12,.1,0);
 const wings=[];[-1,1].forEach(s=>[[1,.45],[.7,-.5]].forEach(([k,tilt])=>{const p=new T.Group();p.position.set(0,.04,-.03);const w=new T.Mesh(wg,wm);w.scale.set(s*k,k,1);w.rotation.z=s*tilt;p.add(w);g.add(p);wings.push([p,s])}));
 g.position.copy(home);scene.add(g);
 const f={g,wings,home:home.clone(),vel:new T.Vector3(),c:col,hist:Array.from({length:16},()=>home.clone()),t0:R()*50,curious:R()<.35,next:rand(8,20),name:fNames[fairies.length%fNames.length]};
 anchors.push({p:g.position,r:5,i:1.1,c:col.clone().multiplyScalar(.35),dyn:1});fairies.push(f)}
function fae(x,z,role,ext={}){const g=new T.Group();const skin=lam(pick(['#f2d2c0','#c9a08a','#8a6a5a','#b8c8f0','#c8b0f0','#a8e0c8','#f0c0d8']));
 const hc=pick(['#ff5ab0','#6ad0ff','#b070ff','#ffd050','#50f0b0','#ff8040','#f0f0ff']),hair=new T.MeshLambertMaterial({color:C(hc),emissive:C(hc).multiplyScalar(.25)});
 const dc=pick(['#ff70c0','#70a0ff','#a070ff','#60e0b0','#ffb050','#e0f070']),dress=new T.MeshLambertMaterial({color:C(dc),emissive:C(dc).multiplyScalar(.25)});
 const legs=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.05,.42,0);p.add(mesh(sph,skin,[0,-.21,0],[.032,.21,.032]));g.add(p);return p});
 const body=new T.Group();g.add(body);
 for(let i=0;i<7;i++){const pv=new T.Group();pv.rotation.y=i/7*6.283;pv.position.y=.52;pv.add(mesh(sph,dress,[0,-.09,.08],[.075,.17,.03],[-.45,0,0]));body.add(pv)}
 body.add(mesh(sph,dress,[0,.66,0],[.085,.15,.065]));
 const head=new T.Group();head.position.set(0,.9,0);body.add(head);
 head.add(mesh(sph,skin,null,[.09,.1,.09]),mesh(sph,hair,[0,.025,-.02],[.1,.095,.095]),mesh(sph,hair,[0,-.11,-.06],[.08,.16,.05]));
 [-1,1].forEach(s=>{head.add(mesh(sph,glowB(2,2.6,3),[s*.035,.01,.08],[.014,.016,.01]),mesh(cone,skin,[s*.095,.02,0],[.02,.09,.02],[0,0,-s*1.1]))});
 const cc=pal(R());for(let i=0;i<6;i++){const a=i/6*6.283;head.add(mesh(sph,glowB(cc[0]*3,cc[1]*3,cc[2]*3),[Math.cos(a)*.09,.08,Math.sin(a)*.09],[.018,.018,.018]))}
 const arms=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.1,.77,0);p.rotation.z=s*.15;p.add(mesh(sph,skin,[0,-.14,0],[.025,.14,.025]));body.add(p);return p});
 const wm=wingMatF(),wg=new T.PlaneGeometry(.5,.75);wg.translate(.25,.15,0);const wings=[];
 [-1,1].forEach(s=>[[1,.35],[.65,-.6]].forEach(([k,tilt])=>{const p=new T.Group();p.position.set(0,.72,-.06);const w=new T.Mesh(wg,wm);w.scale.set(s*k,k,1);w.rotation.z=s*tilt;p.add(w);body.add(p);wings.push([p,s])}));
 g.scale.setScalar(rand(.95,1.1));g.position.set(x,H(x,z),z);toLayer(g,1);scene.add(g);
 const f={g,body,head,legs,arms,wings,role,name:faeNames[faes.length%faeNames.length],ph:R()*6,yaw:0,spin:0,dress:C(dc),state:'idle',wait:rand(0,4),tgt:null,st:0,...ext};
 f.offer=pick(offers);f.want=pick(wants);faes.push(f);return f}
export function updFairies(dt,t){const pp=camera.position;
 fairies.forEach(f=>{const o=f.g.position,tt=t+f.t0;f.next-=dt;if(f.next<0){f.home.copy(fairyHome());f.home.y=Math.max(f.home.y,H(f.home.x,f.home.z)+1,WY+1);f.next=rand(12,28)}
  const dP=o.distanceTo(pp);let tgt;
  if(f.curious&&dP<10){tgt=tmpV.set(pp.x+Math.sin(tt*.9)*1.4,pp.y+.2+Math.sin(tt*1.7)*.3,pp.z+Math.cos(tt*.9)*1.4)}
  else{if(dP<2.5){f.home.add(V(o.x-pp.x,0,o.z-pp.z).normalize().multiplyScalar(dt*4))}tgt=tmpV.set(f.home.x+Math.sin(tt*.7)*2.5,f.home.y+Math.sin(tt*1.3)*.8,f.home.z+Math.cos(tt*.5)*2.5)}
  f.vel.lerp(tgt.sub(o).multiplyScalar(1.6),1-Math.exp(-dt*2.5));o.addScaledVector(f.vel,dt);o.y=Math.max(o.y,H(o.x,o.z)+.4,WY+.3);
  const sp=Math.hypot(f.vel.x,f.vel.z);if(sp>.05)f.g.rotation.y+=angWrap(Math.atan2(f.vel.x,f.vel.z)-f.g.rotation.y)*Math.min(1,dt*5);f.g.rotation.x=Math.min(sp*.12,.6);
  const fl=Math.sin(tt*38);f.wings.forEach(([p,s])=>p.rotation.y=-s*(.35+fl*.55));
  if(Math.sin(tt*20)>0){f.hist.pop();f.hist.unshift(o.clone())}
  dpush(o.x,o.y+.05,o.z,f.c.r*.4,f.c.g*.4,f.c.b*.4,1.1);
  f.hist.forEach((h,i)=>{const a=1-i/f.hist.length;dpush(h.x+Math.sin(i*7+tt)*.03,h.y+.05-i*.012,h.z,f.c.r*.3*a,f.c.g*.3*a,f.c.b*.3*a,.12*a+.02)});
  if(soundOn&&dP<3&&t>G.chimeT){G.chimeT=t+rand(1.5,4);chime(pick([1319,1568,1760,2093]),.03)}});
 goblins.forEach(b=>{if(b.lantern)dpush(b.lp.x,b.lp.y,b.lp.z,1.3,.65,.2,1.6)})}
function faeMove(f,tx,tz,dt,sp){const o=f.g.position,dx=tx-o.x,dz=tz-o.z,l=Math.hypot(dx,dz);if(l<.12)return true;f.yaw+=angWrap(Math.atan2(dx,dz)-f.yaw)*Math.min(1,dt*5);const s=Math.min(sp*dt,l);o.x+=Math.sin(f.yaw)*s;o.z+=Math.cos(f.yaw)*s;f.phase=(f.phase||0)+dt*sp*7;return false}
export function updFae(dt,t){const pp=camera.position;
 faes.forEach(f=>{const o=f.g.position;const dP=Math.hypot(pp.x-o.x,pp.z-o.z);let moving=false,armL=.15,armR=.15,armXL=0,armXR=0,flap=5,amp=.35,headX=0,seated=false;f.st+=dt;
  if(f.role==='dance'){f.a+=dt*.55;const r=2.3+.25*Math.sin(t*1.3+f.ph);o.x=DANCE[0]+Math.cos(f.a)*r;o.z=DANCE[1]+Math.sin(f.a)*r;
   const hov=Math.pow(Math.max(0,Math.sin(t*.7+f.ph*3)),8)*.9;o.y=H(o.x,o.z)+hov+Math.abs(Math.sin(t*4+f.ph))*.07;
   if(Math.sin(t*.37+f.ph*5)>.96)f.spin+=dt*9;f.yaw=Math.atan2(-Math.sin(f.a),Math.cos(f.a))+f.spin;moving=true;f.phase=(f.phase||0)+dt*5;
   armL=armR=2.4+Math.sin(t*4+f.ph)*.45;flap=hov>.05?30:7;amp=hov>.05?.6:.35}
  else if(f.role==='commune'){seated=true;const pu=.5+.5*Math.sin(t*.6);armL=armR=1.1+pu*1.5;headX=.35-pu*.7;flap=1.3;amp=.55}
  else if(f.role==='vendor'){const s=f.stall,c=s.busy;f.yaw=Math.PI/2;if(c&&c.state==='trade'){const k=c.st;armXR=k>1.2&&k<3.8?-1.3:-.4;armXL=k<1.2?-.6+Math.sin(t*6)*.3:-.2;headX=k>3.8?.4:0}else{armXL=-.3+Math.sin(t*.8+f.ph)*.1;armXR=-.3}}
  else if(f.role==='cust'){if(f.state==='idle'){f.wait-=dt;if(f.wait<=0){const r=R();if(r<.6){f.tStall=pick(stalls);f.state='go';const q=f.tStall.busy?1.1:0;f.tgt=[f.tStall.cp.x+q,f.tStall.cp.z+rand(-.3,.3)*(q?1:0)]}else if(r<.8){const a=R()*6.28;f.state='go';f.tStall=null;f.tgt=[DANCE[0]+Math.cos(a)*4.4,DANCE[1]+Math.sin(a)*4.4]}else{f.state='go';f.tStall=null;f.tgt=gladePt()}}}
   else if(f.state==='go'){if(faeMove(f,f.tgt[0],f.tgt[1],dt,.85)){if(f.tStall){if(!f.tStall.busy&&Math.hypot(o.x-f.tStall.cp.x,o.z-f.tStall.cp.z)<.3){f.tStall.busy=f;f.state='trade';f.st=0;f.offer=pick(offers);f.want=pick(wants)}else if(!f.tStall.busy){f.tgt=[f.tStall.cp.x,f.tStall.cp.z]}else{f.state='idle';f.wait=rand(1,3);if(R()<.5)f.tStall=null}}else{f.state='idle';f.wait=rand(3,8);if(f.tgt&&Math.hypot(f.tgt[0]-DANCE[0],f.tgt[1]-DANCE[1])<5)f.yaw=Math.atan2(DANCE[0]-o.x,DANCE[1]-o.z)}}else moving=true}
   else if(f.state==='trade'){const s=f.tStall,k=f.st;f.yaw=-Math.PI/2;armXR=k>1.2&&k<3.8?-1.3:-.3;armXL=k<1.2?-.6+Math.sin(t*5+1)*.3:-.2;headX=k>3.8?.4:0;
    const[ta,tb]=s.tok;if(k>1.2&&k<2.5){const u=(k-1.2)/1.3,a=handW(f,1),b=handW(s.vendor,1);ta.visible=true;ta.position.lerpVectors(a,b,u);ta.position.y+=Math.sin(u*Math.PI)*.25}else ta.visible=false;
    if(k>2.5&&k<3.8){const u=(k-2.5)/1.3,a=handW(s.vendor,1),b=handW(f,1);tb.visible=true;tb.position.lerpVectors(a,b,u);tb.position.y+=Math.sin(u*Math.PI)*.25}else tb.visible=false;
    if(k>4.6){s.busy=null;f.state='go';f.tStall=null;f.tgt=gladePt();f.last='just traded '+f.offer+' for '+f.want}}}
  const L=f.legs;if(seated){o.y=H(o.x,o.z)-.37;L[0].rotation.x=L[1].rotation.x=-1.45;L[0].rotation.z=-.3;L[1].rotation.z=.3}else{if(f.role!=='dance')o.y=H(o.x,o.z);const sw=moving?Math.sin(f.phase):0;L[0].rotation.x=sw*.6;L[1].rotation.x=-sw*.6;if(moving&&f.role!=='dance'){armXL=-sw*.4;armXR=sw*.4}}
  f.arms[0].rotation.z=-armL;f.arms[1].rotation.z=armR;f.arms[0].rotation.x=armXL;f.arms[1].rotation.x=armXR;
  f.g.rotation.y=f.yaw;f.body.position.y=moving?Math.abs(Math.cos(f.phase||0))*.03:Math.sin(t*1.6+f.ph)*.01;
  let hy=0;if(dP<4.5&&f.role!=='dance'&&f.role!=='commune')hy=clamp(angWrap(Math.atan2(pp.x-o.x,pp.z-o.z)-f.yaw),-1.2,1.2);f.head.rotation.y+=(hy-f.head.rotation.y)*Math.min(1,dt*4);f.head.rotation.x+=(headX-f.head.rotation.x)*Math.min(1,dt*3);
  f.wings.forEach(([p,s],i)=>p.rotation.y=-s*(.45+Math.sin(t*flap+f.ph+i*.3)*amp));
  if(dP<1&&f.role==='cust'&&f.state!=='trade'){o.x+=(o.x-pp.x)/dP*dt*.6;o.z+=(o.z-pp.z)/dP*dt*.6}
  dpush(o.x,o.y+.65,o.z,f.dress.r*.25,f.dress.g*.25,f.dress.b*.25,.9)});
 // psychedelic bonfire and communing motes
 const fc=pal(t*.06);fireC.setRGB(.6+fc[0]*.8,.35+fc[1]*.6,.15+fc[2]*.6);
 for(let i=0;i<46;i++){const l=(t*.75+i/46*7.3)%1,h=t*.06+l*.35+i*.013,c=pal(h),k=(1-l)*1.6;dpush(fireP.x+Math.sin(i*7.3+t*2)*.28*(1-l),fireP.y-.25+l*1.8,fireP.z+Math.cos(i*5.1+t*1.7)*.28*(1-l),c[0]*k+.3*(1-l),c[1]*k*.8,c[2]*k*.7,.55*(1-l)+.12)}
 const oc=pal(t*.08);orbC.setRGB(oc[0]*1.5,oc[1]*1.5,oc[2]*1.5);orb.position.y=H(...COMM)+1+Math.sin(t*.6)*.15;orb.scale.setScalar(1+.15*Math.sin(t*.6));
 for(let i=0;i<34;i++){const l=(t*.12+i/34)%1,a=i*2.4+t*.5,r=1.6*(1-l)+.15,c=pal(i/34+t*.05);dpush(COMM[0]+Math.cos(a)*r,orb.position.y-.6+l*5,COMM[1]+Math.sin(a)*r,c[0]*.6*(1-l),c[1]*.6*(1-l),c[2]*.6*(1-l),.18)}
 // chimney smoke and brew bubbles
 chimneys.forEach((c,ci)=>{if(c.isMesh){c.rotation.x=Math.sin(t*1.3+c.userData.ph)*.25;return}for(let i=0;i<5;i++){const l=(t*.22+i/5+ci*.13)%1;dpush(c.x+Math.sin(t*.5+i)*l*.5,c.y+l*3,c.z+l*.6,.18*(1-l),.12*(1-l),.28*(1-l),.5+l*1.2)}});
 for(let i=0;i<10;i++){const l=(t*.9+i/10)%1;dpush(PLAZA[0]+Math.sin(i*3.1)*.25,H(...PLAZA)+.78+l*.5,PLAZA[1]+Math.cos(i*4.7)*.25,.1*(1-l),.9*(1-l),.25*(1-l),.18)}
 const pc=pal(t*.05+.5);brewC.setRGB(.3+pc[0]*.4,2.2,.5+pc[2]*.6);
 if(soundOn){const dD=Math.hypot(pp.x-DANCE[0],pp.z-DANCE[1]);if(dD<16&&t>G.danceT){G.danceT=t+.3;const sc=[392,440,523,587,659,784,880];const pat=[0,2,4,2,5,4,2,1,0,2,4,6,5,4,2,4];const n=pat[G.danceI++%pat.length];if(R()<.9)pluck(sc[n],.06*Math.exp(-dD/6),panOf(fireP));if(G.danceI%4===0)noise(.15,180,1,.05*Math.exp(-dD/6),panOf(fireP))}
  if(humG&&G.frame%10===0)humG.gain.setTargetAtTime(.12*Math.exp(-Math.hypot(pp.x-COMM[0],pp.z-COMM[1])/4),actx.currentTime,.3)}}
export function initFairies1(){
// small fairies
fNames=['Lumen','Wisp','Fennel','Briar','Sorrel','Glimmer','Thistle','Mote','Dew','Fern','Ember','Quill','Sable','Pip','Linnet','Sylva'];
fairies=[];
fairyHome=()=>{const b=pick(shroomTops);return b.p.clone().add(V(rand(-b.r,b.r)*.7,rand(-4,-1),rand(-b.r,b.r)*.7))};
for(let i=0;i<18;i++){let h=i<6?shroomTops[i%3].p.clone().add(V(rand(-4,4),-rand(1.5,4),rand(-4,4))):fairyHome();h.y=Math.max(h.y,H(h.x,h.z)+1,WY+1);fairy(h)}
// fairy folk, your size
faeNames=['Aelin','Mira','Oriel','Peregrin','Saffi','Tamsin','Iolo','Vesper','Wren','Zephyrine','Calla','Rowan','Nimue','Faolan','Elowen','Lirael','Corin','Isla','Bryony','Thane'];
offers=['a jar of moonlight','three dewdrops','a moth-wing scarf','a firefly lantern','a pocket of starseed','a singing pebble','a thimble of honey'];
wants=['glow-honey','a spore loaf','a river pearl','a beetle-shell cup','dream tea','a bottled breeze','a spider-silk ribbon'];
faes=[];
stalls.forEach(s=>{const v=fae(s.vp.x,s.vp.z,'vendor',{stall:s});v.yaw=Math.PI/2;s.vendor=v});
for(let i=0;i<5;i++){const[x,z]=side(-1,rand(93,103),rand(4,10));fae(x,z,'cust')}
for(let i=0;i<7;i++)fae(DANCE[0],DANCE[1],'dance',{a:i/7*6.283,dirA:1});
for(let i=0;i<5;i++){const a=i/5*6.283,x=COMM[0]+Math.cos(a)*1.25,z=COMM[1]+Math.sin(a)*1.25;const f=fae(x,z,'commune');f.yaw=Math.atan2(COMM[0]-x,COMM[1]-z)}
gladePt=()=>side(-1,rand(91,106),rand(3,11));
}
export { fairies, faes };
