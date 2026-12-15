// Ambient creatures: river dolphins, splashes and ripples, frogs, luna moths, glow snails, sky jellies, dragonflies, and their updates.
// (Split from the single-file client in P2; behaviour unchanged.)
import { croak, noise, panOf, soundOn } from '../audio/audio.js';
import { angWrap } from '../npc/anim.js';
import { colorize, glowB, lam, mesh, sph, toLayer } from '../render/materials.js';
import { camera, scene, uT } from '../render/renderer.js';
import { mothTex, wingMatF } from '../render/textures.js';
import { dpush, glowGeo, glowMat } from './particles.js';
import { lanternSpots, pads } from './plants.js';
import { ACC, C, H, R, T, V, WY, ZMAX, bankD, bankPt, clamp, pal, pick, rand, rw, rx, side, sstep } from './terrain.js';
import { btc } from './trees.js';
import { G } from '../state.js';

let botos,SPN,spl,splPts,spp,spI,ripG,rips,ripI,frogs,moths,snails,jellies,dflies;
// pink river dolphins
export function dolphinMesh(s){const g=new T.Group();g.rotation.order='YXZ';
 const pts=[[0,0],[.035,.06],[.07,.16],[.12,.32],[.16,.5],[.17,.6],[.16,.7],[.15,.76],[.12,.81],[.07,.84],[.045,.87],[.035,.95],[.02,1.02],[0,1.04]].map(p=>new T.Vector2(p[0],p[1]));
 const bg=new T.LatheGeometry(pts,20);bg.rotateX(Math.PI/2);bg.translate(0,0,-.5);bg.scale(1,.92,1);
 colorize(bg,(x,y,z,ny)=>btc.copy(C('#c86a90')).lerp(C('#ffc4d8'),sstep(.3,-.7,ny)));
 const pm=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,emissive:C('#3a0c20')}),pk=new T.MeshStandardMaterial({color:C('#e88aac'),roughness:.4,emissive:C('#3a0c20')});
 g.add(new T.Mesh(bg,pm),mesh(sph,pk,[0,.05,.3],[.12,.11,.13]),mesh(sph,pk,[0,.14,-.1],[.025,.05,.16]));
 [-1,1].forEach(s=>g.add(mesh(sph,pk,[s*.17,-.06,.16],[.13,.015,.07],[0,s*.4,s*.45]),mesh(sph,lam('#1a0a10'),[s*.105,.03,.36],[.012,.012,.012])));
 const fl=new T.Group();fl.position.z=-.48;g.add(fl);fl.add(mesh(sph,pk,[0,0,-.06],[.27,.015,.08]));
 g.scale.setScalar(s);return{g,fl}}
export function ripple(x,z,s=1){const r=rips[ripI];ripI=(ripI+1)%rips.length;r.m.position.set(x,WY+.04,z);r.l=1;r.s=s;r.m.visible=true}
export function splash(x,z,n,pw){for(let k=0;k<n;k++){const s=spp[spI];spI=(spI+1)%SPN;s.p.set(x+rand(-.5,.5)*pw,WY+.05,z+rand(-.5,.5)*pw);const a=R()*6.28,h=rand(.4,2.2)*pw;s.v.set(Math.cos(a)*h,rand(1.5,4.5)*pw,Math.sin(a)*h);s.l=1}ripple(x,z,pw)}
// sky jellies
export function jellyMesh(sz,fd,sc){const g=new T.Group();const hue=R();
 const bm=new T.ShaderMaterial({uniforms:{uT,uH:{value:hue}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`varying vec3 vN,vV;varying float vY;void main(){vY=position.y;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT,uH;varying vec3 vN,vV;varying float vY;${ACC}void main(){float d=length(vV);float f=1.-abs(dot(vV/d,normalize(vN)));vec3 c=acc(uH+vY*.8+uT*.05);float a=(.12+pow(f,2.5)*1.2)*(.75+.25*sin(vY*30.-uT*3.));gl_FragColor=vec4(c*a*exp(-pow(d*${fd},2.)),1.);}`});
 const bell=new T.Mesh(new T.SphereGeometry(.5,24,12,0,6.29,0,Math.PI*.55),bm);g.add(bell);
 const pos=[],N=14;for(let i=0;i<N;i++){const a=i/N*6.28,r=.36*rand(.5,1),L=rand(1.2,2.8);for(let k=0;k<10;k++)pos.push(Math.cos(a)*r,-k/10*L,Math.sin(a)*r,Math.cos(a)*r,-(k+1)/10*L,Math.sin(a)*r)}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 const tl=new T.LineSegments(tg,new T.ShaderMaterial({uniforms:{uT,uH:{value:hue}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float uT;varying float vY;void main(){vec3 p=position;vec3 o=modelMatrix[3].xyz;float ph=o.x*.7+o.z*.3;p.x+=sin(uT*1.7+p.y*2.5+ph+p.z*3.)*.12*(-p.y);p.z+=cos(uT*1.3+p.y*2.+ph)*.12*(-p.y);vY=p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform float uT,uH;varying float vY;${ACC}void main(){vec3 c=acc(uH+vY*.3+uT*.05);gl_FragColor=vec4(c*.5*exp(vY*.8),1.);}`}));tl.frustumCulled=false;g.add(tl);
 g.scale.setScalar(sz);sc.add(g);return{g,bell,sz,ph:R()*20}}
export function updBotos(dt,t){const pp=camera.position;botos.forEach(b=>{if(b.arc<0){b.t-=dt;if(b.t<=0){b.dir=R()<.5?1:-1;const fz=-Math.cos(G.yaw);let z0=pp.z+fz*rand(8,22)+rand(-5,5);z0=clamp(z0,-ZMAX+12,ZMAX-12);b.z=z0-b.dir*3.5;b.off=rand(-.3,.3)*rw(z0);b.n=1+Math.floor(R()*3);b.arc=0;b.g.visible=true;b.py=-9}return}
 b.arc+=dt/1.9;const s=Math.min(b.arc,1),z=b.z+b.dir*s*7,x=rx(z)+b.off,y=WY-1.4+Math.sin(Math.PI*s)*2.9;const dyds=2.9*Math.PI*Math.cos(Math.PI*s),dxds=(rx(z+.1)-rx(z-.1))/.2*b.dir*7;
 b.g.position.set(x,y,z);b.g.rotation.y=Math.atan2(dxds,b.dir*7);b.g.rotation.x=-Math.atan2(dyds,7);b.fl.rotation.x=Math.sin(t*7)*.35;
 if((b.py-WY)*(y-WY)<0){splash(x,z,y>b.py?26:34,1.1);if(soundOn&&y>b.py){const d=Math.hypot(pp.x-x,pp.z-z);if(d<30)noise(.6,1400,.7,.25*Math.exp(-d/10),panOf(b.g.position))}}b.py=y;
 if(b.arc>=1){b.n--;if(b.n>0){b.z=z;b.arc=0}else{b.arc=-1;b.g.visible=false;b.t=rand(9,22)}}})}
export function updSplash(dt){const A=spl.attributes;spp.forEach((s,i)=>{if(s.l<=0){A.aS.setX(i,0);return}s.l-=dt*.9;s.v.y-=9*dt;s.p.addScaledVector(s.v,dt);if(s.p.y<WY)s.l=0;A.position.setXYZ(i,s.p.x,s.p.y,s.p.z);const k=Math.max(s.l,0);A.aC.setXYZ(i,.5*k,.8*k,1.1*k);A.aS.setX(i,.14)});A.position.needsUpdate=A.aC.needsUpdate=A.aS.needsUpdate=true;
 rips.forEach(r=>{if(r.l<=0)return;r.l-=dt*.55;const k=1-r.l;r.m.scale.setScalar((.4+k*3.2)*r.s);r.m.material.opacity=Math.max(r.l,0)*.8;if(r.l<=0)r.m.visible=false})}
export function updSmall(dt,t){const pp=camera.position;
 frogs.forEach(f=>{const o=f.g.position;const dP=Math.hypot(pp.x-o.x,pp.z-o.z);if(f.hop<0){f.t-=dt;f.cr-=dt;const cr=f.cr<0&&f.cr>-.4;f.sac.scale.setScalar(cr?.06+Math.abs(Math.sin(t*25))*.06:.06);if(f.cr<-.4){f.cr=rand(3,10);if(soundOn&&dP<12)croak(panOf(o),.04*Math.exp(-dP/5))}
  if(f.t<=0||dP<1.3){const near=pads.filter(p=>p!==f.pad&&Math.hypot(p.x-o.x,p.z-o.z)<7);if(near.length){f.from.copy(o);const np=pick(near);f.pad=np;f.to.set(np.x,WY+.04,np.z);f.hop=0;f.g.rotation.y=Math.atan2(np.x-o.x,np.z-o.z)}f.t=rand(5,15)}}
  else{f.hop+=dt/.75;const u=Math.min(f.hop,1);o.lerpVectors(f.from,f.to,u);o.y+=Math.sin(u*Math.PI)*1.3;if(f.hop>=1){f.hop=-1;ripple(o.x,o.z,.5)}}});
 moths.forEach(m=>{const tt=t+m.ph,o=m.g.position;o.set(m.home.x+Math.sin(tt*.53)*2.2+Math.sin(tt*2.3)*.2,m.home.y+Math.sin(tt*.91)*.7+Math.sin(tt*3.1)*.1,m.home.z+Math.cos(tt*.41)*2.2+Math.cos(tt*1.9)*.2);
  const dx=o.x-m.prev.x,dz=o.z-m.prev.z;if(dx*dx+dz*dz>1e-6)m.g.rotation.y=Math.atan2(dx,dz);m.prev.copy(o);m.wings.forEach(([p,s])=>p.rotation.z=s*(.15+Math.sin(tt*14)*.75))});
 snails.forEach(s=>{const o=s.g.position;s.yaw+=(Math.sin(t*.13+s.ph*9)*.25)*dt;const d=bankD(o.x,o.z);if(d<1.2||d>24){const toR=Math.atan2(rx(o.z)-o.x,0);s.yaw+=angWrap((d<1.2?toR+Math.PI:toR)-s.yaw)*dt*.5}
  o.x+=Math.sin(s.yaw)*.1*dt;o.z+=Math.cos(s.yaw)*.1*dt;o.y=H(o.x,o.z);s.g.rotation.y=s.yaw;const c=pal(t*.05+s.ph);s.sm.color.setRGB(c[0]*2,c[1]*2,c[2]*2);dpush(o.x,o.y+.35,o.z,c[0]*.35,c[1]*.35,c[2]*.35,1)});
 jellies.forEach(j=>{const tt=t+j.ph,p=Math.sin(tt*1.6);j.g.position.set(j.home.x+Math.sin(tt*.07)*4,j.home.y+Math.sin(tt*.2)*1.2+Math.max(0,p)*.15,j.home.z+Math.cos(tt*.05)*4);j.bell.scale.set(1+p*.1,1-p*.13,1+p*.1)});
 dflies.forEach(d=>{const o=d.g.position;if(d.t<1){d.t+=dt/.35;const u=sstep(0,1,Math.min(d.t,1));o.lerpVectors(d.from,d.to,u)}else{d.hold-=dt;o.x+=Math.sin(t*9+d.hold)*.004;o.y+=Math.cos(t*7)*.003;if(d.hold<=0){d.from.copy(o);let z=clamp(o.z+rand(-6,6),-ZMAX+5,ZMAX-5);d.to.set(rx(z)+rand(-.8,.8)*rw(z),WY+rand(.4,2.4),z);d.t=0;d.hold=rand(.6,2.6);d.yaw=Math.atan2(d.to.x-o.x,d.to.z-o.z)}}
  d.g.rotation.y+=angWrap(d.yaw-d.g.rotation.y)*Math.min(1,dt*10);d.wings.forEach(([p,s],i)=>p.rotation.z=s*Math.sin(t*70+i)*.5)})}
export function initFauna1(){
botos=[...Array(3)].map((_,i)=>{const d=dolphinMesh(rand(3.8,4.8));d.g.visible=false;scene.add(d.g);return{...d,t:i===0?5:rand(10,22),arc:-1,n:0,dir:1,z:0,off:0,py:-9,name:['Rosa','Iara','Boto Velho'][i]}});
// splashes and ripples
SPN=300;spl=glowGeo(SPN);splPts=new T.Points(spl,glowMat(false));splPts.frustumCulled=false;scene.add(splPts);spp=[];spI=0;
for(let i=0;i<SPN;i++)spp.push({p:new T.Vector3(),v:new T.Vector3(),l:0});
ripG=new T.RingGeometry(.9,1,48).rotateX(-Math.PI/2);
rips=[...Array(16)].map(()=>{const m=new T.Mesh(ripG,new T.MeshBasicMaterial({color:C('#a8e0ff'),transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));m.layers.set(1);m.visible=false;scene.add(m);return{m,l:0,s:1}});ripI=0;
// frogs on lily pads
frogs=[];
for(let i=0;i<10;i++){const pd=pads[Math.floor(R()*pads.length)];if(!pd)break;const g=new T.Group();const col=pick(['#18c8ff','#ff7a18','#8a3aff','#30ff90','#ff3a8a']);const skin=new T.MeshLambertMaterial({color:C(col),emissive:C(col).multiplyScalar(.35)}),dk2=lam('#101418');
 g.add(mesh(sph,skin,[0,.13,0],[.2,.12,.24]),mesh(sph,skin,[0,.17,.17],[.15,.09,.12]));
 [-1,1].forEach(s=>g.add(mesh(sph,skin,[s*.08,.25,.18],[.055,.055,.055]),mesh(sph,glowB(3,2.6,.4),[s*.1,.26,.21],[.03,.035,.03]),mesh(sph,skin,[s*.17,.07,-.08],[.07,.06,.16]),mesh(sph,skin,[s*.13,.03,.13],[.04,.04,.07])));
 for(let k=0;k<4;k++)g.add(mesh(sph,dk2,[rand(-.12,.12),.24,rand(-.15,.1)],[.035,.012,.035]));
 const sac=mesh(sph,lam('#fff0c0'),[0,.08,.26],[.06,.05,.04]);g.add(sac);
 g.scale.setScalar(rand(1.8,2.4));g.position.set(pd.x,WY+.04,pd.z);g.rotation.y=R()*6.28;toLayer(g,1);scene.add(g);
 frogs.push({g,sac,pad:pd,hop:-1,t:rand(4,14),cr:rand(2,8),from:V(),to:V(),name:['Glub','Pondweed','Sir Ribbit','Blink','Pepper','Mallow','Croaksworth','Dot','Bloop','Lily'][i]})}
// luna moths
moths=[];
{const mg=new T.PlaneGeometry(.7,.7);mg.translate(.35,0,0);mg.rotateX(Math.PI/2);const mm=new T.MeshBasicMaterial({map:mothTex,alphaTest:.35,side:T.DoubleSide,color:new T.Color(1.3,1.6,1.3)});
 for(let i=0;i<14;i++){const g=new T.Group();g.add(mesh(sph,glowB(1.4,1.6,1.3),[0,0,0],[.04,.04,.16]));const wings=[-1,1].map(s=>{const p=new T.Group();const w=new T.Mesh(mg,mm);w.scale.x=s;p.add(w);g.add(p);return[p,s]});
  const home=(i<10&&lanternSpots.length?pick(lanternSpots):V(...side(-1,rand(90,106),rand(3,9)).flatMap((v,k)=>k?[H(...side(-1,90,5))+2,v]:[v]))).clone();home.y+=rand(.5,2);
  g.scale.setScalar(rand(1.4,2));toLayer(g,1);scene.add(g);moths.push({g,wings,home,ph:R()*20,prev:home.clone()})}}
// glow snails
snails=[];
for(let i=0;i<16;i++){const[x,z]=bankPt(1.5,20);const g=new T.Group();const body=new T.MeshLambertMaterial({color:C('#c8d8c0'),emissive:C('#203028')});
 g.add(mesh(sph,body,[0,.04,0],[.07,.045,.26]),mesh(sph,body,[0,.08,.2],[.05,.05,.07]));
 [-1,1].forEach(s=>g.add(mesh(sph,body,[s*.025,.14,.24],[.008,.05,.008],[.4,0,-s*.3]),mesh(sph,glowB(2,2.4,2),[s*.04,.19,.27],[.015,.015,.015])));
 const sm=new T.MeshBasicMaterial({color:new T.Color()});const shell=new T.Group();shell.position.set(0,.15,-.04);shell.rotation.y=Math.PI/2;g.add(shell);
 shell.add(mesh(new T.TorusGeometry(.085,.055,10,22),sm),mesh(new T.TorusGeometry(.04,.032,8,16),sm,[0,.01,.03]),mesh(sph,sm,[0,.01,.05],[.03,.03,.03]));
 g.scale.setScalar(rand(1.8,2.6));g.position.set(x,H(x,z),z);toLayer(g,1);scene.add(g);snails.push({g,sm,yaw:R()*6.28,ph:R(),name:['Slowpoke','Lady Glim','Trundle','Ooze','Sheen'][i%5]})}
jellies=[];for(let i=0;i<10;i++){const z=rand(-120,125),j=jellyMesh(rand(1.5,3),.02,scene);j.home=V(rx(z)+rand(-9,9),WY+rand(5,13),z);jellies.push(j)}
// dragonflies
dflies=[];
for(let i=0;i<10;i++){const g=new T.Group();const col=pick([[.4,2.4,3],[3,.6,2],[.6,3,1]]),bm=glowB(col[0]*.5,col[1]*.5,col[2]*.5);
 g.add(mesh(sph,bm,[0,0,-.18],[.018,.018,.3]),mesh(sph,bm,[0,0,.08],[.04,.035,.06]),mesh(sph,glowB(2,2,2),[0,.01,.13],[.035,.03,.03]));
 const wm=wingMatF(),wg=new T.PlaneGeometry(.36,.07);wg.translate(.18,0,0);wg.rotateX(-Math.PI/2);const wings=[];
 [[-1,.05],[1,.05],[-1,-.04],[1,-.04]].forEach(([s,zz])=>{const p=new T.Group();p.position.set(0,.02,zz);const w=new T.Mesh(wg,wm);w.scale.x=s;p.add(w);g.add(p);wings.push([p,s])});
 g.scale.setScalar(2.2);const z=rand(-120,125);const p=V(rx(z),WY+rand(.5,2),z);g.position.copy(p);toLayer(g,1);scene.add(g);dflies.push({g,wings,from:p.clone(),to:p.clone(),t:1,hold:rand(.5,2),yaw:0})}
}
export { botos, frogs, moths, snails, jellies, dflies };
