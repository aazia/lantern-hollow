// The fairy glade: market stalls, bonfire and the communing orb.
// (Split from the single-file client in P2; behaviour unchanged.)
import { anchors, colliders, colorize, cyl, glowB, glowPts, lam, limb, merge, mesh, sph } from '../render/materials.js';
import { scene, uT } from '../render/renderer.js';
import { orbMat } from '../render/textures.js';
import { amanitaMat, capMats } from './mushrooms.js';
import { ACC, C, COMM, DANCE, H, R, STALLS, T, V, pal, pick, rand } from './terrain.js';
import { btc } from './trees.js';

let wood,wood2,goods,stalls,fireC,fireP,orbC,orb;
export function initGlade1(){
// fairy glade: market stalls, bonfire, communing orb
wood=lam('#5a4030');wood2=lam('#3a2a20');
goods=['glow-jars and bottled moonlight','spore bread and dew honey','river pearls and beetle-shell cups'];
stalls=STALLS.map(([x,z],si)=>{const y=H(x,z);const g=new T.Group();g.position.set(x,y,z);g.rotation.y=Math.PI/2;scene.add(g);
 [[-.8,-.55],[.8,-.55],[-.8,.55],[.8,.55]].forEach(([px,pz])=>g.add(mesh(cyl,wood,[px,.85,pz],[.035,1.7,.035])));
 const cap=new T.Mesh(new T.SphereGeometry(1,28,8,0,6.29,0,Math.PI/2),si?amanitaMat:pick(capMats));cap.position.y=1.65;cap.scale.set(1.35,.5,1.1);g.add(cap);
 g.add(mesh(cyl,wood,[0,.55,.12],[.9,.06,.42]),mesh(cyl,wood2,[0,.27,.12],[.25,.54,.25]));
 const jars=[];for(let i=0;i<5;i++){const c=pick([[.5,2.4,3],[3,1,2.4],[3,2.4,.6],[1.2,3,1.2],[2.4,.8,3]]);const j=mesh(cyl,glowB(c[0]*.7,c[1]*.7,c[2]*.7),[-.62+i*.31,.67,.25+rand(-.1,.1)],[.06,.18,.06]);g.add(j);jars.push([j,c])}
 for(let i=0;i<7;i++)g.add(mesh(sph,lam(pick(['#a01040','#5a1a8a','#e05a20'])),[rand(-.6,.6),.64,rand(-.05,.05)],[.05,.05,.05]));
 for(let i=0;i<3;i++)g.add(mesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:C('#a0e8ff'),emissive:C('#3080c0'),roughness:.2}),[rand(-.6,.6),.72,-.1],[.06,.12,.06],[0,R()*3,0]));
 const lan=mesh(sph,glowB(3.5,1.8,.6),[0,1.4,.5],[.07,.09,.07]);g.add(lan);
 g.updateMatrixWorld(true);jars.forEach(([j,c])=>{const p=j.getWorldPosition(V());glowPts.push([p.x,p.y,p.z,c[0]*.18,c[1]*.18,c[2]*.18,.7])});
 const lp=lan.getWorldPosition(V());glowPts.push([lp.x,lp.y,lp.z,1.2,.6,.2,1.4]);anchors.push({p:lp,r:6,i:2,c:C('#ffb070')});
 colliders.push([x,z,1.05]);
 const tok=[0,1].map(()=>{const m=mesh(sph,glowB(3,2.2,3),null,[.045,.045,.045]);m.visible=false;scene.add(m);return m});
 return{x,z,vp:g.localToWorld(V(0,0,-.78)),cp:g.localToWorld(V(0,0,1.2)),busy:null,tok,goods:goods[si]}});
fireC=new T.Color(1,.6,.2);fireP=V(DANCE[0],H(...DANCE)+.5,DANCE[1]);
{const lg=[];for(let i=0;i<6;i++){const a=i/6*6.283;lg.push(colorize(limb(V(DANCE[0]+Math.cos(a)*.55,fireP.y-.5,DANCE[1]+Math.sin(a)*.55),V(DANCE[0],fireP.y+.3,DANCE[1]),.07,.04,6,1),()=>btc.copy(C('#3a2618'))))}
 for(let i=0;i<9;i++){const a=i/9*6.283;lg.push(colorize(new T.IcosahedronGeometry(.13,1).translate(DANCE[0]+Math.cos(a)*.7,fireP.y-.45,DANCE[1]+Math.sin(a)*.7),()=>btc.copy(C('#4a4a5a'))))}
 scene.add(new T.Mesh(merge(lg),new T.MeshLambertMaterial({vertexColors:true})));anchors.push({p:fireP,r:14,i:3.4,c:fireC});colliders.push([DANCE[0],DANCE[1],.8])}
orbC=new T.Color();orb=new T.Mesh(new T.SphereGeometry(.32,24,16),orbMat());orb.position.set(COMM[0],H(...COMM)+1,COMM[1]);scene.add(orb);
anchors.push({p:orb.position,r:9,i:2.4,c:orbC});
{const y=H(...COMM);for(let i=0;i<9;i++){const a=i/9*6.283;const c=pal(i/9);scene.add(mesh(sph,glowB(c[0]*1.5,c[1]*1.5,c[2]*1.5),[COMM[0]+Math.cos(a)*.6,y+.05,COMM[1]+Math.sin(a)*.6],[.06,.04,.06]))}
 const col=new T.Mesh(new T.CylinderGeometry(.22,.3,14,20,1,true).translate(0,7,0),new T.ShaderMaterial({uniforms:{uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT;varying vec2 vU;varying vec3 vN,vW;${ACC}void main(){vec3 v=normalize(cameraPosition-vW);float a=pow(abs(dot(v,vN)),2.)*(1.-vU.y)*(.6+.4*sin(vU.y*30.-uT*3.));vec3 c=acc(vU.y*2.-uT*.1);gl_FragColor=vec4(c*a*.35,1.);}`}));
 col.position.set(COMM[0],y,COMM[1]);col.layers.set(1);scene.add(col)}
}
export { wood, wood2, stalls, fireC, fireP, orbC, orb };
