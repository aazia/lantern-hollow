// Goblins: the lantern carriers and the village goblins at work, and their update.
// (Split from the single-file client in P2; behaviour unchanged.)
import { panOf, soundOn, tock } from '../audio/audio.js';
import { collide } from '../player/player.js';
import { anchors, cone, cyl, glowB, lam, limb, mesh, sph, toLayer } from '../render/materials.js';
import { camera, scene } from '../render/renderer.js';
import { ripple } from '../world/fauna.js';
import { wood } from '../world/glade.js';
import { C, H, PLAZA, R, T, V, WY, ZMAX, bankPt, clamp, edgeD, pick, rand, rw, rx, side, sstep } from '../world/terrain.js';
import { houses } from '../world/village.js';
import { angWrap, headWatch, tV2, walkAnim } from './anim.js';

let gNames,gDo,goblins,fishers;
function goblin(x,z,opts){const g=new T.Group(),skin=lam(pick(['#5d8a3a','#6f9a48','#4c7a52','#7a8a3a','#5a7a6a'])),cloth=lam(pick(['#5a3a22','#3d2f4a','#6a2f2a','#2f4a3a','#4a2a5a'])),dark=lam('#2a1c14');
 const legs=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.08,.32,0);p.add(mesh(sph,dark,[0,-.16,0],[.05,.17,.05]),mesh(sph,dark,[0,-.31,.04],[.06,.035,.09]));g.add(p);return p});
 const body=new T.Group();g.add(body);
 body.add(mesh(sph,cloth,[0,.5,0],[.2,.24,.17]),mesh(sph,dark,[0,.4,0],[.205,.035,.175]));
 const head=new T.Group();head.position.set(0,.78,0);body.add(head);
 head.add(mesh(sph,skin,null,[.15,.14,.15]),mesh(cone,skin,[0,-.015,.16],[.035,.13,.035],[Math.PI/2.2,0,0]));
 [-1,1].forEach(s=>{head.add(mesh(cone,skin,[s*.19,.04,-.02],[.05,.28,.035],[0,s*.35,-s*(Math.PI/2-.35)]),mesh(sph,glowB(3.2,2.4,.4),[s*.06,.035,.125],[.026,.026,.02]))});
 head.add(mesh(sph,dark,[0,-.06,.13],[.05,.012,.02]));
 if(R()<.6)head.add(mesh(cone,cloth,[0,.15,-.02],[.15,.3,.15],[-.3,0,rand(-.3,.3)]));
 const arms=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.19,.62,0);p.rotation.z=s*.25;p.add(mesh(sph,skin,[0,-.14,0],[.04,.15,.04]));body.add(p);return p});
 let lantern=null;if(opts.lantern){lantern=new T.Group();lantern.position.set(0,-.3,.06);arms[1].add(lantern);lantern.add(mesh(sph,dark,[0,0,0],[.012,.08,.012]),mesh(sph,glowB(4,2,.6),[0,-.1,0],[.05,.06,.05]))}
 if(opts.sack)body.add(mesh(sph,lam('#8a6a3a'),[0,.58,-.2],[.17,.2,.14]));
 let tool=null;if(opts.tool==='hammer'){tool=new T.Group();tool.position.set(0,-.28,0);arms[1].add(tool);tool.add(mesh(cyl,wood,[0,0,.1],[.015,.22,.015],[Math.PI/2,0,0]),mesh(cyl,lam('#6a6a7a'),[0,0,.22],[.04,.1,.04]))}
 if(opts.tool==='spoon'){tool=new T.Group();tool.position.set(0,-.28,0);arms[1].add(tool);tool.add(mesh(cyl,wood,[0,-.2,0],[.015,.45,.015]))}
 if(opts.tool==='cloth'){tool=mesh(new T.PlaneGeometry(.2,.2),new T.MeshLambertMaterial({color:C(pick(['#c04080','#40a0c0','#d0c040'])),side:T.DoubleSide}),[0,-.3,.05]);arms[1].add(tool)}
 const sc=opts.small?rand(.55,.65):rand(.85,1.1);g.scale.setScalar(sc);g.position.set(x,H(x,z),z);scene.add(g);
 const gb={g,body,head,legs,arms,lantern,tool,name:gNames[goblins.length%gNames.length],doing:opts.doing||pick(gDo),speed:rand(.9,1.3)*(opts.small?1.6:1),phase:R()*6,yaw:opts.yaw||0,tgt:null,wait:0,lead:opts.lead,side:opts.side,dir:opts.dir||0,lp:new T.Vector3(),h:.85*sc,sc,act:opts.act,route:opts.route,ri:0,home:V(x,0,z),ext:opts.ext||{}};
 if(lantern)anchors.push({p:gb.lp,r:7,i:1.6,c:C('#ffb060'),dyn:1});if(opts.layer)toLayer(g,1);goblins.push(gb);return gb}
function fisher(z,s,doing){const d=edgeD(z,s)+.15,[x]=side(s,z,d);const b=goblin(x,z,{act:'fish',yaw:s>0?-Math.PI/2:Math.PI/2,layer:1,doing:doing||'fishing for glowfish'});
 const rod=new T.Mesh(limb(V(.17,.45,.12),V(.25,1.25,1.7),.018,.008,4,1),wood);b.body.add(rod);
 const bob=mesh(sph,glowB(3,.6,.5),null,[.05,.05,.05]);scene.add(bob);const line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:C('#c8d8e8')}));line.frustumCulled=false;scene.add(line);
 b.ext={bob,line,bite:rand(8,25),tip:V(.25,1.25,1.7)};fishers.push(b);return b}
export function updGoblins(dt,t){const pp=camera.position;goblins.forEach(b=>{const o=b.g.position;const dP=Math.hypot(pp.x-o.x,pp.z-o.z);let moving=false;
 if(b.act&&b.act!=='kid'){b.g.rotation.y=b.yaw;const y0=H(o.x,o.z);const a=b.arms,L=b.legs;
  if(b.act==='fish'||b.act==='doze'){o.y=y0-.27*b.sc;L[0].rotation.x=L[1].rotation.x=-1.45;b.body.position.y=0}else if(b.act==='wash'){o.y=y0-.15*b.sc;L[0].rotation.x=L[1].rotation.x=-1.6;b.body.rotation.x=.45}else o.y=y0;
  if(b.act==='fish'){const e=b.ext;e.bite-=dt;let jerk=0;if(e.bite<0){jerk=Math.max(0,1+e.bite/1.2);if(e.bite<-1.2){e.bite=rand(10,30);b.doing=pick(['caught a tiny glowfish!','lost the bait again','caught an old boot']);setTimeout(()=>b.doing=b.ext.d0||'fishing for glowfish',6000)}}
   if(!e.d0)e.d0=b.doing;a[1].rotation.x=-.9-jerk*.6;a[0].rotation.x=-.7;b.body.updateMatrixWorld(true);const tip=b.body.localToWorld(tV2.copy(e.tip));
   const bx=tip.x,bz=tip.z;const dip=e.bite<0&&e.bite>-1?-.06*Math.abs(Math.sin(t*20)):0;e.bob.position.set(bx,WY+.02+Math.sin(t*2.2+b.phase)*.015+dip,bz);
   const lp=e.line.geometry.attributes.position;lp.setXYZ(0,tip.x,tip.y,tip.z);lp.setXYZ(1,bx,e.bob.position.y,bz);lp.needsUpdate=true;
   if(e.bite<0&&e.bite>-dt*1.5)ripple(bx,bz,.4);if(Math.sin(t*.4+b.phase)>.995)ripple(bx,bz,.25)}
  else if(b.act==='wash'){a[0].rotation.x=-1.2+Math.sin(t*6+b.phase)*.35;a[1].rotation.x=-1.2-Math.sin(t*6+b.phase)*.35;if(Math.sin(t*1.5+b.phase)>.99){const w=b.g.localToWorld(tV2.set(0,0,.5));ripple(w.x,w.z,.35)}}
  else if(b.act==='stir'){a[1].rotation.x=-1.1+Math.sin(t*2.2)*.25;a[1].rotation.z=.25+Math.cos(t*2.2)*.35;a[0].rotation.x=-.3;b.body.rotation.z=Math.sin(t*2.2)*.05}
  else if(b.act==='hammer'){const c=(t*1.4+b.phase)%1,up=c<.7?sstep(0,.7,c):1-sstep(.7,.8,c);a[1].rotation.x=-.4-up*2.2;a[0].rotation.x=-.6;if(c>.79&&c<.79+dt*1.4+.001&&soundOn&&dP<14)tock(panOf(o),.05*Math.exp(-dP/6))}
  else if(b.act==='chat'){a[0].rotation.x=-.5+Math.sin(t*3+b.phase)*.5*(Math.sin(t*.5+b.phase)>0?1:.1);a[1].rotation.x=-.3+Math.cos(t*2.6+b.phase)*.3;b.head.rotation.x=Math.sin(t*4+b.phase)*.12;b.body.position.y=Math.max(0,Math.sin(t*.9+b.phase)>.97?Math.abs(Math.sin(t*12))*.06:0)}
  else if(b.act==='doze'){a[0].rotation.x=a[1].rotation.x=-.2;b.head.rotation.x=.4+Math.sin(t*.8)*.05;b.body.position.y=Math.sin(t*.8)*.01}
  if(b.act!=='doze')headWatch(b,dt,t,dP,o);return}
 if(b.act==='kid'){b.ka=(b.ka??R()*6)+dt*(1.1+.3*Math.sin(t*.3+b.phase));const r=1.6+.6*Math.sin(t*.7+b.phase*2);const tx=PLAZA[0]+1.4+Math.cos(b.ka)*r,tz=PLAZA[1]+.5+Math.sin(b.ka)*r*1.3;
  const dx=tx-o.x,dz=tz-o.z;b.yaw=Math.atan2(dx,dz);o.x=tx;o.z=tz;o.y=H(o.x,o.z);b.phase+=dt*14;b.g.rotation.y=b.yaw;walkAnim(b,true,dt,t);b.arms[0].rotation.x=-1.5;b.arms[1].rotation.x=-1.5+Math.sin(t*8)*.4;return}
 if(b.route){if(b.wait>0)b.wait-=dt;else{const tp=b.route[b.ri];const dx=tp.x-o.x,dz=tp.z-o.z,l=Math.hypot(dx,dz);if(l<.4){b.ri=(b.ri+1)%b.route.length;b.wait=rand(2,5)}else{b.yaw+=angWrap(Math.atan2(dx,dz)-b.yaw)*Math.min(1,dt*4);o.x+=Math.sin(b.yaw)*b.speed*dt;o.z+=Math.cos(b.yaw)*b.speed*dt;moving=true;b.phase+=dt*b.speed*7}}
  collide(o,.25);o.y=H(o.x,o.z);b.g.rotation.y=b.yaw;walkAnim(b,moving,dt,t);headWatch(b,dt,t,dP,o);return}
 if(b.lead){const Lp=b.lead.g.position,ly=b.lead.yaw;const i=goblins.indexOf(b)-goblins.indexOf(b.lead);b.tgt=V(Lp.x-Math.sin(ly)*1.3*i+Math.cos(ly)*.3*(i%2?1:-1),0,Lp.z-Math.cos(ly)*1.3*i);if(Math.hypot(b.tgt.x-o.x,b.tgt.z-o.z)<.35)b.tgt=null}
 else if(b.wait>0)b.wait-=dt;
 else if(!b.tgt||Math.hypot(b.tgt.x-o.x,b.tgt.z-o.z)<.5){if(b.tgt&&!b.dir){b.wait=rand(2,6);b.tgt=null}else{let z=b.dir?o.z+b.dir*rand(8,18):o.z+rand(-20,20);if(b.dir&&Math.abs(z)>ZMAX-8){b.dir*=-1;z=o.z+b.dir*10}z=clamp(z,-ZMAX+4,ZMAX-4);b.tgt=V(rx(z)+b.side*(rw(z)+rand(3,b.dir?7:16)),0,z);b.tt=0}}
 if(b.tgt){b.tt=(b.tt||0)+dt;if(b.tt>40&&!b.lead){b.tgt=null}}
 const shy=dP<1.6,watch=dP<6;
 if(b.tgt&&!(watch&&!b.lead&&b.wait<=0&&dP<2.5)){const dx=b.tgt.x-o.x,dz=b.tgt.z-o.z,l=Math.hypot(dx,dz);if(l>.05){const sp=b.speed*(b.lead&&l>2?1.5:1)*(shy?.5:1);b.yaw+=angWrap(Math.atan2(dx,dz)-b.yaw)*Math.min(1,dt*4);o.x+=Math.sin(b.yaw)*sp*dt;o.z+=Math.cos(b.yaw)*sp*dt;moving=true;b.phase+=dt*sp*7}}
 if(shy){o.x+=(o.x-pp.x)/dP*dt*.8;o.z+=(o.z-pp.z)/dP*dt*.8}
 collide(o,.25);o.y=Math.max(H(o.x,o.z),WY-.3);b.g.rotation.y=b.yaw;walkAnim(b,moving,dt,t);
 headWatch(b,dt,t,moving?99:dP,o);b.head.rotation.x=watch?-.25:0;
 if(b.lantern)b.lantern.getWorldPosition(b.lp)})}
export function initGoblins1(){
// goblins
gNames=['Mossbottom','Pikk','Grumbleroot','Nettle','Skarn','Old Burl','Tansy','Wort','Fizzwick','Knobble','Snig','Bramm','Gubbin','Moldy Pell','Hob','Tick','Rimble','Dross','Wenna','Crumb','Pobble','Skrit','Yarrow','Muckle','Fen','Grub','Lumpkin','Sorrow-Sam','Nib','Toadie','Quill','Bodge','Pimm','Gorse'];
gDo=['carrying a lantern downstream','hauling a sack of spores','looking for something shiny','humming to itself','on patrol','following the others','collecting snail shells','counting pebbles'];
goblins=[];
{const z0=110,s=-1;const lead=goblin(rx(z0)+s*(rw(z0)+5),z0,{lantern:1,side:s,dir:-1,doing:'leading the lantern walk downstream'});
 goblin(lead.g.position.x-.6,z0+1.4,{lead,sack:1,side:s,doing:'following the lantern'});goblin(lead.g.position.x+.4,z0+2.8,{lead,lantern:1,side:s,doing:'following the lantern'});
 const z1=40,l2=goblin(rx(z1)+(rw(z1)+6),z1,{lantern:1,side:1,dir:1,doing:'leading the lantern walk upstream'});goblin(l2.g.position.x+.5,z1-1.4,{lead:l2,sack:1,side:1});goblin(l2.g.position.x-.3,z1-2.8,{lead:l2,side:1});
 for(let i=0;i<12;i++){const[x,z,sd]=bankPt(3,16,i<2?rand(112,124):undefined);goblin(x,z,{lantern:R()<.5,sack:R()<.4,side:sd})}}
// village goblins at work
fishers=[];
fisher(61.5,1);fisher(68.2,1);fisher(77.6,1,'waiting for a bite');fisher(-20,-1,'fishing alone, very patiently');fisher(30,1,'fishing and telling fibs about the big one');fisher(-70,-1);
{const wd=edgeD(73.8,1)+.1,[wx]=side(1,73.8,wd);goblin(wx,73.8,{act:'wash',tool:'cloth',yaw:-Math.PI/2,layer:1,doing:'washing socks in the river'});
 const wd2=edgeD(75.2,1)+.1,[wx2]=side(1,75.2,wd2);goblin(wx2,75.2,{act:'wash',tool:'cloth',yaw:-Math.PI/2,layer:1,doing:'scrubbing a tablecloth'});
 const[px,pz]=PLAZA;goblin(px+.75,pz,{act:'stir',tool:'spoon',yaw:-Math.PI/2,layer:1,doing:'stirring a bubbling mushroom stew'});
 const[wx3,wz3]=side(1,67.2,7.4);goblin(wx3,wz3+.6,{act:'hammer',tool:'hammer',yaw:Math.PI,layer:1,doing:'mending a fence post'});
 const[cx,cz]=side(1,68.8,5.2);goblin(cx,cz,{act:'chat',yaw:0,layer:1,doing:'gossiping about the fairies'});goblin(cx,cz+1,{act:'chat',yaw:Math.PI,layer:1,doing:'arguing about the price of spores'});
 const[lx,lz]=side(1,71.8,6.6);goblin(lx,lz,{act:'doze',yaw:-2.3,layer:1,doing:'dozing after supper'});
 for(let i=0;i<3;i++)goblin(PLAZA[0]+1.5,PLAZA[1]+i,{act:'kid',small:1,layer:1,doing:pick(['playing tag','chasing the others','shrieking happily'])});
 const doors=houses.slice(0,5).map(h=>h.door);goblin(doors[0].x,doors[0].z,{sack:1,route:doors,layer:1,doing:'carrying spores between houses'});goblin(doors[3].x,doors[3].z,{sack:1,route:doors.slice().reverse(),layer:1,doing:'delivering stew bowls'})}
}
export { goblins };
