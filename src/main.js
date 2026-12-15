import * as THREE_ from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { painted, paleTips } from './art/painted.js';
window.THREE=THREE_;
// colours in this file are converted by hand (C() = sRGB hex to linear); keep the engine from converting twice
THREE_.ColorManagement.enabled=false;
{
const go=document.getElementById('go'),intro=document.getElementById('intro'),hud=document.getElementById('hud'),tagEl=document.getElementById('tag'),snd=document.getElementById('snd'),qual=document.getElementById('qual'),joy=document.getElementById('joy'),knob=joy.firstElementChild,act=document.getElementById('act'),fade=document.getElementById('fade'),fadeT=document.getElementById('fadeT');
const touch=matchMedia('(pointer:coarse)').matches;
if(touch)document.getElementById('keys').textContent='Left thumb to walk · right thumb to look · tap Dive in the river';
// hand-painted models made in Blender (tools/blender, assets/). If they can't load (offline, opened as a file),
// the procedural mushrooms are used instead so the game always works.
let MODELS=null,KIT=null,REEF=null,REEFM=[];
const lin=h=>new THREE_.Color(h).convertSRGBToLinear();
async function loadModels(){
 if(location.protocol==='file:')return null;
 try{const L=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names=['a','b','c','parasol','spotted','bell','funnel'];
  const gl=await Promise.all(names.map(v=>L.loadAsync(`assets/models/giant-mushroom-${v}.glb`)));
  const infos=gl.map(g=>{const root=g.scene,info={root};
   root.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name;
    if(n==='gill'){o.material=new THREE_.MeshBasicMaterial({map:m.map,color:new THREE_.Color(.6,.46,.48),side:THREE_.DoubleSide});
     const b=new THREE_.Box3().setFromObject(o);info.gill=b.getCenter(new THREE_.Vector3());info.gill.y=b.min.y}
    else if(n==='bell'||n==='funnel'){o.material=new THREE_.MeshBasicMaterial({map:m.map,color:new THREE_.Color(1,1,1).multiplyScalar(n==='bell'?1.3:.62),side:THREE_.DoubleSide});
     const b=new THREE_.Box3().setFromObject(o);info.gill=b.getCenter(new THREE_.Vector3());info.capR=Math.max(info.capR||0,(b.max.x-b.min.x)/2)}
    else if(n==='spots')o.material=new THREE_.MeshBasicMaterial({color:new THREE_.Color(1.0,.82,.68)});
    else if(n.startsWith('glow'))o.material=new THREE_.MeshBasicMaterial({color:m.emissive.clone().multiplyScalar(1.4)});
    else{o.material=painted(new THREE_.MeshLambertMaterial({map:m.map,vertexColors:true}),
     n==='cap'?{top:.5,selfLit:.5,rim:.45,rimColor:lin('#d8ccff'),shade:lin('#2a2350')}:{top:.35,selfLit:.3,rim:.25,rimColor:lin('#6fd8e8'),shade:lin('#2a2350')});
     if(n!=='cap')o.material.color.setScalar(.62)
     if(n==='cap'){const b=new THREE_.Box3().setFromObject(o);info.capR=(b.max.x-b.min.x)/2}}});
   info.stemR=.07;return info});
  // compressed meshes keep positions in a -1..1 box plus a node scale: bake that scale in (as plain floats)
  const bakeKit=gl=>{const out={};gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(!o.isMesh)return;const g=new THREE_.BufferGeometry();
   for(const[k,a]of Object.entries(o.geometry.attributes)){const f=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)f[i*a.itemSize+j]=a.getComponent(i,j);g.setAttribute(k,new THREE_.BufferAttribute(f,a.itemSize))}
   if(o.geometry.index)g.setIndex(o.geometry.index.clone());g.applyMatrix4(o.matrixWorld);g.computeBoundingSphere();out[o.name]=g});return out};
  KIT=bakeKit(await L.loadAsync('assets/models/groundcover.glb'));
  REEF=await L.loadAsync('assets/models/reef.glb').then(bakeKit,e=>{console.warn('Reef kit unavailable:',e.message);return null});
  return Object.fromEntries(names.map((n,i)=>[n,infos[i]]))}
 catch(e){console.warn('Mushroom models unavailable, using procedural ones:',e.message);KIT=null;return null}}
loadModels().then(m=>{MODELS=m;setTimeout(build,40)});

function build(){
const T=THREE;
let seed=20261215;const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const lerp=(a,b,t)=>a+(b-a)*t,rand=(a,b)=>a+(b-a)*R(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),pick=a=>a[Math.floor(R()*a.length)];
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const C=(h,m=1)=>new T.Color(h).convertSRGBToLinear().multiplyScalar(m);
const V=(x,y,z)=>new T.Vector3(x,y,z);
// accent palette (decision 2026-12-15: rainbow toned down to teal / violet / coral accents)
const ACCS=[[.3,.85,.95],[.62,.45,1],[1,.55,.7]];
const pal=h=>{h=((h%1)+1)%1*3;const i=Math.floor(h),f=h-i,a=ACCS[i],b=ACCS[(i+1)%3];return a.map((v,k)=>v+(b[k]-v)*f)};
const ACC='vec3 acc(float h){h=fract(h)*3.;vec3 a=vec3(.3,.85,.95),b=vec3(.62,.45,1.),c=vec3(1.,.55,.7);return h<1.?mix(a,b,h):h<2.?mix(b,c,h-1.):mix(c,a,h-2.);}';
function hash(x,y){const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)}
function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),ux),lerp(hash(ix,iy+1),hash(ix+1,iy+1),ux),uy)}
function fbm(x,y){let v=0,a=.5;for(let i=0;i<4;i++){v+=a*vn(x,y);x*=2.03;y*=2.03;a*=.5}return v/.9375}
const rx=z=>Math.sin(z*.045)*9+Math.sin(z*.013+1)*14;
const rw=z=>5.5+2.5*Math.sin(z*.031+2)+1.5*Math.sin(z*.07);
const WY=-.8,ZMAX=140,SZ=118;let SX=0;
function H(x,z){const d=Math.abs(x-rx(z)),w=rw(z);
 let h=fbm(x*.04+10,z*.04)*3.2-.3+fbm(x*.18,z*.18)*.7;
 h+=Math.pow(Math.max(0,d-26),1.25)*.35;
 return lerp(h,-2.3-fbm(x*.1,z*.1)*.6,sstep(w+3.5,w-.5,d))}
SX=rx(SZ)-(rw(SZ)+3);
// clearings: the fairy glade (left bank) and the goblin village (right bank)
const side=(s,z,d)=>[rx(z)+s*(rw(z)+d),z];
const bankD=(x,z)=>Math.abs(x-rx(z))-rw(z);
const inGlade=(x,z)=>z>84&&z<110&&x<rx(z)&&bankD(x,z)>-.5&&bankD(x,z)<15;
const inVillage=(x,z)=>z>59&&z<83&&x>rx(z)&&bankD(x,z)>-.5&&bankD(x,z)<14;
const inClear=(x,z)=>inGlade(x,z)||inVillage(x,z)||Math.hypot(x-(rx(118)-(rw(118)+3)),z-118)<6;
const COMM=side(-1,104.5,3.6),STALLS=[side(-1,99.5,7.5),side(-1,95,10)],DANCE=side(-1,90,6.8);
const PLAZA=side(1,70.5,5);
const bankPt=(dmin,dmax,z0,s0)=>{let r;for(let k=0;k<16;k++){const z=z0??rand(-175,175),s=s0??(R()<.5?-1:1);const x=rx(z)+s*(rw(z)+rand(dmin,dmax));r=[x,z,s];if(!inClear(x,z))break}return r};
const edgeD=(z,s)=>{for(let d=0;d<5;d+=.15){const[x]=side(s,z,d);if(H(x,z)>WY+.12)return d}return 5};

// renderer and targets
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:location.search.includes('shot')});
renderer.outputColorSpace=T.LinearSRGBColorSpace;const LI=Math.PI;// light units changed in three r155+: legacy intensities x PI
const canvas=renderer.domElement;document.body.prepend(canvas);
// Quality setting: high = full look; low = 1x resolution, no MSAA, cheaper reflections, no god rays, half the grass.
// Chosen from ?q=, then the saved choice, then a guess from the device.
let Q=new URLSearchParams(location.search).get('q');
try{Q=Q||localStorage.getItem('lh_quality')}catch(e){}
if(Q!=='high'&&Q!=='low')Q=matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4?'low':'high';
let PR=Q==="high"?Math.min(devicePixelRatio||1,1.5):1;
const gl2=renderer.capabilities.isWebGL2;
const ro={type:gl2?T.HalfFloatType:T.UnsignedByteType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
const rtMain=new T.WebGLRenderTarget(4,4,{...ro,samples:Q==='high'?4:0});rtMain.depthTexture=new T.DepthTexture(4,4);
const rtRay=new T.WebGLRenderTarget(4,4,ro);
const rtRefl=new T.WebGLRenderTarget(4,4,ro);
const blurs=[0,1,2].map(()=>[new T.WebGLRenderTarget(4,4,ro),new T.WebGLRenderTarget(4,4,ro)]);

const MOONDIR=V(.05,.35,-1).normalize();
{const SC=T.ShaderChunk;
 SC.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
 SC.fog_vertex='#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*(mvPosition.xyz-viewMatrix[3].xyz);\n#endif';
 SC.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;\n#endif';
 SC.fog_fragment=`#ifdef USE_FOG
 vec3 fv=vFogW-cameraPosition;float fd=length(fv);vec3 fdir=fv/max(fd,1e-4);
 float dens=fogDensity*(.55+1.1*exp(-max(vFogW.y+1.,0.)*.16));
 float ff=1.-exp(-pow(fd*dens,1.3));
 vec3 fc=mix(fogColor,vec3(.004,.012,.045),smoothstep(3.,40.,vFogW.y));
 fc+=vec3(.05,.3,.42)*pow(max(dot(fdir,vec3(${MOONDIR.x.toFixed(4)},${MOONDIR.y.toFixed(4)},${MOONDIR.z.toFixed(4)})),0.),5.)*.55;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff);
#endif`}
const scene=new T.Scene();
const FOG=C('#0f3150');
scene.fog=new T.FogExp2(FOG,.02);
const camera=new T.PerspectiveCamera(72,1,.05,1200);camera.rotation.order='YXZ';camera.layers.enable(1);
const uT={value:0},uS={value:600};

// sky with aurora
const sky=new T.Mesh(new T.SphereGeometry(800,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uT},
vertexShader:`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
fragmentShader:`uniform float uT;varying vec3 vP;float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){vec3 d=normalize(vP-cameraPosition);vec3 m=normalize(vec3(.05,.35,-1.));float g=max(dot(d,m),0.);float y=max(d.y,0.);
vec3 c=mix(vec3(.02,.04,.1),vec3(.004,.004,.03),pow(y,.6));
c+=vec3(.04,.3,.5)*pow(g,4.)*1.1+vec3(.25,.75,1.)*pow(g,30.)*2.2+vec3(1.)*pow(g,900.)*8.;
float az=atan(d.x,d.z);
for(int i=0;i<2;i++){float fi=float(i);float cy=.42+fi*.13+.06*sin(az*3.+uT*.07+fi*2.)+.03*sin(az*9.-uT*.11);float b=exp(-pow((d.y-cy)*(9.+fi*6.),2.));float cur=.55+.45*sin(az*26.+uT*.6+fi*3.+sin(az*7.)*2.);
 vec3 ac=mix(vec3(.1,.7,.8),vec3(.5,.3,.9),.5+.5*sin(az*2.+uT*.02+fi));c+=ac*b*cur*.05;}
vec3 p=d*260.;float s=h3(floor(p));
if(s>.996){float st=smoothstep(.3,0.,length(fract(p)-.5))*(s-.996)*700.*(.6+.4*sin(uT*2.+s*80.));c+=vec3(.8,.9,1.)*st*smoothstep(0.,.15,d.y);}
gl_FragColor=vec4(c,1.);}`}));
sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);

scene.add(new T.HemisphereLight(C('#4f86c0'),C('#1c1030'),.6*LI));
const moon=new T.DirectionalLight(C('#8fd0ff'),.65*LI);moon.position.set(-10,40,-80);scene.add(moon);

// helpers
function ctex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;return t}
function merge(gs,names=['position','normal','color']){gs=gs.map(g=>g.index?g.toNonIndexed():g);const out=new T.BufferGeometry();
 names.forEach(n=>{const sz=gs[0].attributes[n].itemSize;let L=0;gs.forEach(g=>L+=g.attributes[n].array.length);const a=new Float32Array(L);let o=0;gs.forEach(g=>{a.set(g.attributes[n].array,o);o+=g.attributes[n].array.length});out.setAttribute(n,new T.BufferAttribute(a,sz))});return out}
function colorize(g,fn){const p=g.attributes.position,n=g.attributes.normal,c=[];for(let i=0;i<p.count;i++){const k=fn(p.getX(i),p.getY(i),p.getZ(i),n.getY(i));c.push(k.r,k.g,k.b)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g}
// smooth tapered tube along a curve (roots, branches): radius r1 at the start to r2 at the end
function taperTube(cv,ts,rs,r1,r2){const g=new T.TubeGeometry(cv,ts,1,rs,false),p=g.attributes.position,c=new T.Vector3(),v=new T.Vector3();
 for(let i=0;i<=ts;i++){const t=i/ts,r=lerp(r1,r2,Math.pow(t,.8));cv.getPointAt(t,c);for(let j=0;j<=rs;j++){const k=i*(rs+1)+j;v.fromBufferAttribute(p,k).sub(c).multiplyScalar(r).add(c);p.setXYZ(k,v.x,v.y,v.z)}}
 g.computeVertexNormals();return g}
function limb(a,b,r1,r2,seg=6,hs=3){const d=new T.Vector3().subVectors(b,a),L=d.length();const g=new T.CylinderGeometry(r2,r1,L,seg,hs,true);g.translate(0,L/2,0);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())));g.translate(a.x,a.y,a.z);return g}
const dummy=new T.Object3D();
const thinable=[];
function inst(geo,mat,items,layer,sc=scene){const m=new T.InstancedMesh(geo,mat,items.length);items.forEach((it,i)=>{dummy.position.set(it.x,it.y,it.z);if(it.q)dummy.quaternion.copy(it.q);else dummy.rotation.set(it.rx||0,it.ry||0,it.rz||0);dummy.scale.set(it.sx,it.sy??it.sx,it.sz??it.sx);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(it.c)m.setColorAt(i,it.c)});m.userData.n=items.length;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(layer){m.layers.set(layer);if(layer===1)thinable.push(m)}m.frustumCulled=false;sc.add(m);return m}
function sway(mat,key,amp,down){mat.customProgramCacheKey=()=>key;mat.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec3 ip=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);float hh=${down?'-position.y':'max(position.y,0.)'};
 transformed.x+=sin(uT*1.1+ip.x*.6+ip.z*.4)*hh*hh*${amp};transformed.z+=cos(uT*.8+ip.z*.5+ip.x*.3)*hh*hh*${amp};`)};return mat}
// psychedelic flowing colour bands on mushroom caps
function psy(m){m.customProgramCacheKey=()=>'psy';m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader='uniform float uT;varying vec3 vWp;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 vec3 pc=.5+.5*cos(6.283*(vec3(0.,.33,.67)+vWp.y*.05+vWp.x*.015+uT*.04));float bd=.5+.5*sin(vWp.y*2.6-uT*1.1+sin(vWp.x*.4+vWp.z*.4)*2.5);
 totalEmissiveRadiance=totalEmissiveRadiance*.8+mix(vec3(.45,.35,.9),pc,.25)*(pow(bd,8.)*.12+.015);`)};return m}
const lam=c=>new T.MeshLambertMaterial({color:C(c)});
// painted ground-cover material: vertex colours carry the painting, instance colour adds variety
const plantMat=(key,amp,o={})=>painted(sway(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),key,amp),{top:.3,selfLit:.3,rim:.25,rimColor:C('#6fd8e8'),shade:C('#1a2a40'),...o});
const tints=a=>C(pick(a));
const glowB=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const sph=new T.SphereGeometry(1,14,10),cone=new T.ConeGeometry(1,1,10),cyl=new T.CylinderGeometry(1,1,1,14);
const mesh=(g,m,p,s,r)=>{const o=new T.Mesh(g,m);if(p)o.position.set(...p);if(s)o.scale.set(...s);if(r)o.rotation.set(...r);return o};
const toLayer=(o,l)=>o.traverse(c=>c.layers.set(l));
const colliders=[],glowPts=[],anchors=[];

// ground
const GW=220,GL=480;
const gg=new T.PlaneGeometry(GW,GL,200,440);gg.rotateX(-Math.PI/2);
{const p=gg.attributes.position,col=[],tc=new T.Color();
const cBed=C('#0b1820'),cBank=C('#4a8a2e'),cMoss=C('#24502a'),cFar=C('#14261f'),cPur=C('#2c1a42'),cTeal=C('#0f4a48'),cPath=C('#4a3a2a');
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);const d=Math.abs(x-rx(z))-rw(z);
 // the visible riverbed sits under the water everywhere inside the river (walking still uses H)
 p.setY(i,d<.4?Math.min(H(x,z),WY-.12+Math.min(d,0)*.35):H(x,z));
 tc.copy(cMoss).lerp(cFar,sstep(6,28,d));
 tc.lerp(cBank,sstep(6,1.5,d)*sstep(-.5,1.5,d)*(.55+.45*fbm(x*.3,z*.3)));
 tc.lerp(cPur,sstep(.55,.75,fbm(x*.07+50,z*.07))*.7*sstep(2,6,d));
 tc.lerp(cTeal,sstep(.6,.8,fbm(x*.05-30,z*.05+9))*.6*sstep(2,6,d));
 if(inVillage(x,z))tc.lerp(cPath,.55*sstep(.3,.7,fbm(x*.6,z*.6)));
 tc.lerp(cBed,sstep(1.5,-.5,d));const n=.75+.5*fbm(x*.5,z*.5);col.push(tc.r*n,tc.g*n,tc.b*n)}
gg.setAttribute('color',new T.Float32BufferAttribute(col,3));gg.computeVertexNormals()}
// painted moss: soft brush dabs and clumps, averaging ~1 so the vertex colours still lead (own random keeps the layout seed)
const groundTex=ctex(512,512,(x,w,h)=>{let sd=11;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
 x.fillStyle='rgb(200,200,200)';x.fillRect(0,0,w,h);
 const dab=(X,Y,rx,ry,a,col)=>{for(const ox of[-w,0,w])for(const oy of[-h,0,h]){x.fillStyle=col;x.beginPath();x.ellipse(X+ox,Y+oy,rx,ry,a,0,7);x.fill()}};
 for(let i=0;i<900;i++){const v=140+r()*130|0,g=v+(r()*30|0);dab(r()*w,r()*h,6+r()*22,3+r()*9,r()*3,`rgba(${v-20},${g},${v-30},${.12+r()*.2})`)}
 for(let i=0;i<260;i++){const X=r()*w,Y=r()*h,R0=4+r()*10;for(let k=0;k<7;k++)dab(X+(r()-.5)*R0*1.6,Y+(r()-.5)*R0*1.6,R0*(.3+r()*.4),R0*(.3+r()*.4),0,`rgba(${255},${255},${235},${.08+r()*.1})`);dab(X+R0*.3,Y+R0*.4,R0*.9,R0*.5,0,'rgba(40,50,60,.16)')}
 for(let i=0;i<1400;i++){x.strokeStyle=`rgba(${r()<.5?60:255},${r()<.5?80:255},${r()<.5?70:230},${r()*.12})`;x.lineWidth=1+r()*1.5;const X=r()*w,Y=r()*h,a=r()*6.28,L=3+r()*7;x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*L,Y+Math.sin(a)*L);x.stroke()}},true);
groundTex.repeat.set(GW/5,GL/5);groundTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
const groundMat=new T.MeshPhongMaterial({vertexColors:true,map:groundTex,color:new T.Color(1.25,1.25,1.25),shininess:4,specular:0x050505});
scene.add(new T.Mesh(gg,groundMat));

// water with real reflections
const texM=new T.Matrix4();
const water=new T.Mesh(new T.PlaneGeometry(GW,GL).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{uT,tR:{value:rtRefl.texture},tM:{value:texM},fogC:{value:FOG}},
vertexShader:`uniform mat4 tM;varying vec4 vR;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=tM*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
fragmentShader:`uniform sampler2D tR;uniform float uT;uniform vec3 fogC;varying vec4 vR;varying vec3 vW;
float h2(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vW.xz;
vec2 dd=vec2(n2(p*.6+vec2(uT*.3,uT*.5))-.5,n2(p*.7-vec2(uT*.4,-uT*.2)+7.)-.5)+.5*vec2(n2(p*2.1+uT*.8)-.5,n2(p*1.9-uT*.7)-.5);
vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
vec4 uv=vR;uv.xy+=dd*.05*uv.w*clamp(5./dist,.25,1.);
vec3 r=texture2DProj(tR,uv).rgb;
float fr=.35+.65*pow(1.-max(v.y,0.),3.);
// deep painted blue, a little lighter where the river is shallow toward the banks of each bend
vec3 deep=vec3(.0006,.0025,.011),mid=vec3(.0018,.008,.028); // linear light (sRGB ~#020818 / #071b33)
vec3 rr=r*vec3(.5,.6,.8);rr=rr*rr*1.6+rr*.25; // keep bright reflections, sink the haze
vec3 c=mix(mix(deep,mid,n2(p*.08)*.8),rr,fr);
// swirling painted flow lines drifting downstream (like brushed water), fading with distance
vec2 q=p*vec2(.5,.2)+vec2(0.,uT*.25);
vec2 w=vec2(n2(q*1.3+vec2(3.,uT*.05)),n2(q*1.3-vec2(uT*.04,5.)))-.5;
float f=n2(q+w*2.2)*1.4+n2(q*2.7-w)*.6;
float ln=smoothstep(.06,.0,abs(fract(f*3.)-.5)-.38);
float fade=smoothstep(60.,6.,dist);
c+=vec3(.25,.55,.85)*ln*.03*fade*(.4+.6*n2(p*.3+uT*.1));
c+=vec3(.5,.8,1.)*pow(n2(p*3.+uT)*n2(p*2.3-uT*1.3),6.)*.45*smoothstep(25.,4.,dist);
c=mix(vec3(.002,.012,.022),c,exp(-pow(dist*.012,2.)));gl_FragColor=vec4(c,1.);}`}));
water.position.y=WY;scene.add(water);

// textures
const gillTex=ctex(512,128,(x,w,h)=>{let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;// own random: keeps the world layout seed untouched
const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffd8c0');g.addColorStop(.3,'#ff9a78');g.addColorStop(.7,'#e0604a');g.addColorStop(1,'#401018');x.fillStyle=g;x.fillRect(0,0,w,h);
 for(let i=0;i<64;i++){const X=i*8+R()*2,wd=2+R()*1.5;const lg=x.createLinearGradient(X-wd,0,X+wd*2,0);lg.addColorStop(0,'rgba(70,12,20,0)');lg.addColorStop(.5,'rgba(70,12,20,.6)');lg.addColorStop(1,'rgba(70,12,20,0)');x.fillStyle=lg;x.fillRect(X-wd,0,wd*3,h);
  x.fillStyle='rgba(255,225,205,.28)';x.fillRect(X+4,h*.05,1.2,h*.85)}
 for(let i=0;i<500;i++){x.fillStyle=`rgba(255,${200+R()*40|0},${170+R()*40|0},${R()*.12})`;x.fillRect(R()*w,R()*h,1+R()*2,1+R()*5)}},true);
gillTex.repeat.set(3,1);for(let i=0;i<32;i++)R();
const vineTex=ctex(64,256,(x,w,h)=>{for(let i=0;i<300;i++){const y=R()*h,sp=5+(y/h)*16;x.fillStyle=`hsl(${90+R()*35},${40+R()*25}%,${14+R()*30}%)`;x.beginPath();x.ellipse(w/2+(R()-.5)*2*sp,y,2+R()*3,4+R()*5,R()*3,0,7);x.fill()}});
const fernTex=ctex(64,256,(x,w,h)=>{x.strokeStyle='#3a6a28';x.lineWidth=3;x.beginPath();x.moveTo(w/2,h);x.lineTo(w/2,6);x.stroke();
 for(let y=10;y<h-8;y+=6){const L=Math.sin(Math.PI*(1-y/h)*.95+.1)*28;x.fillStyle=`hsl(${100+R()*20},50%,${26+R()*16}%)`;[-1,1].forEach(s=>{x.beginPath();x.ellipse(w/2+s*L/2,y+2,L/2,3,s*.35,0,7);x.fill()})}});
const wingTex=ctex(64,128,(x,w,h)=>{const g=x.createRadialGradient(4,h*.75,2,4,h*.6,h*.75);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.5,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.ellipse(w*.45,h*.5,w*.44,h*.48,.25,0,7);x.fill();
 x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1;for(let i=0;i<5;i++){x.beginPath();x.moveTo(4,h*.8);x.quadraticCurveTo(w*.3,h*(.6-i*.1),w*(.5+i*.08),h*(.1+i*.12));x.stroke()}});
const mothTex=ctex(128,128,(x,w,h)=>{x.fillStyle='rgba(190,255,205,.95)';x.beginPath();x.moveTo(0,h*.42);x.quadraticCurveTo(w*.6,h*.02,w*.97,h*.22);x.quadraticCurveTo(w*.8,h*.5,w*.38,h*.52);x.quadraticCurveTo(w*.62,h*.72,w*.55,h*.99);x.quadraticCurveTo(w*.28,h*.75,0,h*.56);x.fill();
 x.fillStyle='rgba(255,220,120,.95)';x.beginPath();x.arc(w*.45,h*.3,8,0,7);x.fill();x.fillStyle='rgba(130,60,170,.95)';x.beginPath();x.arc(w*.45,h*.3,4,0,7);x.fill();
 x.fillStyle='rgba(255,200,120,.9)';x.beginPath();x.arc(w*.33,h*.62,5,0,7);x.fill();
 x.strokeStyle='rgba(255,150,210,.95)';x.lineWidth=3;x.beginPath();x.moveTo(0,h*.42);x.quadraticCurveTo(w*.6,h*.02,w*.97,h*.22);x.stroke()});
const wingMatF=()=>new T.ShaderMaterial({uniforms:{uT,tW:{value:wingTex},uH:{value:R()}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tW;uniform float uT,uH;varying vec2 vU;${ACC}void main(){float a=texture2D(tW,vU).a;vec3 c=acc(uH+vU.y*.8+vU.x*.4+uT*.08);gl_FragColor=vec4(c*a*.85,1.);}`});
// iridescent glowing orbs (instanced or single)
const orbMat=(fd=.02)=>new T.ShaderMaterial({uniforms:{uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec3 vN,vV,vI;void main(){mat4 im=mat4(1.);
 #ifdef USE_INSTANCING
 im=instanceMatrix;
 #endif
 mat4 mm=modelMatrix*im;vec4 w=mm*vec4(position,1.);vI=mm[3].xyz;vN=normalize(mat3(mm)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT;varying vec3 vN,vV,vI;${ACC}void main(){float d=length(vV);float f=1.-abs(dot(vV/d,normalize(vN)));vec3 c=acc(vI.x*.05+vI.z*.03+uT*.1+f*.6);
 float a=(pow(f,2.)*1.5+.22)*(.8+.2*sin(uT*2.+vI.y*3.));gl_FragColor=vec4(c*a*exp(-pow(d*${fd},2.)),1.);}`});

// giant mushrooms of several species
const stemMat=new T.MeshLambertMaterial({vertexColors:true});
const gillMat=new T.MeshBasicMaterial({map:gillTex,color:new T.Color(1.55,.95,.85),side:T.DoubleSide});
const gillMatT=new T.MeshBasicMaterial({map:gillTex,color:new T.Color(.6,2.4,2.2),side:T.DoubleSide});
const capStd=(c,e,ei=.7)=>psy(new T.MeshStandardMaterial({color:C(c),roughness:.55,emissive:C(e),emissiveIntensity:ei,side:T.DoubleSide}));
const capMats=['#9c8ad4','#a896dc','#8c7cc6','#b39ad4','#8270bc','#b48cc8'].map(c=>capStd(c,'#3a2058',.55));
const amanitaMat=capStd('#e0202c','#5a0614',.9),parasolMat=capStd('#c8a07c','#3a2014'),bellMat=capStd('#40e8d8','#0a7a7a',1.3),funnelMat=capStd('#ffaa30','#7a3a08',1.1);
const spotM=[],spotW=[],shroomTops=[];
// a painted giant mushroom from the Blender set; s = its height in metres
const MODEL_FOR={dome:['a','b','c'],amanita:['spotted'],parasol:['parasol'],bell:['bell'],funnel:['funnel']};
function shroomModel(x,z,s,type){const M=MODELS[pick(MODEL_FOR[type]||MODEL_FOR.dome)],o=M.root.clone(),y=H(x,z),sc=s*rand(.85,1.05);
 o.scale.setScalar(sc);o.position.set(x,y-sc*.02,z);o.rotation.y=R()*6.28;scene.add(o);o.updateMatrixWorld(true);
 const under=M.gill.clone().applyMatrix4(o.matrixWorld),capR=M.capR*sc,col=C('#ff9a6a');
 const glowC=type==='bell'?C('#5fe0d8'):type==='funnel'?C('#ffc060'):col;
 anchors.push({p:under,r:capR*4.5,i:2.6,c:glowC});
 glowPts.push([under.x,under.y+capR*.15,under.z,glowC.r*.9,glowC.g*.5,glowC.b*.4,capR*2.2]);
 shroomTops.push({p:under,r:capR});colliders.push([x,z,M.stemR*sc*1.8])}
const cStemDk=C('#26372a'),cStemLt=C('#ddd2ea'),cStemTop=C('#ffcfa8'),stc=new T.Color();
function stemGeo(sh,sr,bend,prof,c1=cStemLt,c2=cStemTop){const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new T.Vector2(sr*prof(t),t*sh))}
 const sg=new T.LatheGeometry(pts,20),sp=sg.attributes.position,sc=[];
 for(let i=0;i<sp.count;i++){const t=sp.getY(i)/sh;sp.setX(i,sp.getX(i)+bend*t*t);stc.copy(cStemDk).lerp(c1,sstep(0,.45,t)).lerp(c2,sstep(.85,1,t));sc.push(stc.r,stc.g,stc.b)}
 sg.setAttribute('color',new T.Float32BufferAttribute(sc,3));sg.computeVertexNormals();return sg}
function addSpots(arr,cap,n,R0,Hc,prof,sz){for(let i=0;i<n;i++){const t=rand(.12,.85),th=R()*6.28,[r,y,nr,ny]=prof(t);
 const m=new T.Matrix4().compose(V(Math.cos(th)*r,y,Math.sin(th)*r),new T.Quaternion().setFromUnitVectors(V(0,1,0),V(Math.cos(th)*nr,ny,Math.sin(th)*nr).normalize()),V(1,.35,1).multiplyScalar(R0*rand(sz[0],sz[1])));
 arr.push(new T.Matrix4().multiplyMatrices(cap.matrixWorld,m))}}
function bigShroom(x,z,s,type='dome'){
 if(MODELS){shroomModel(x,z,s,type);return}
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
[[100,16,30,'dome'],[83,-10,19,'amanita'],[86,13,16,'funnel'],[70,-22,24,'parasol'],[58,15,26,'dome'],[44,-12,15,'bell'],[30,19,28,'amanita'],[15,-14,21,'parasol'],[0,12,18,'dome'],[-15,-18,30,'amanita'],[-30,10,20,'bell'],[-45,-11,24,'dome'],[-62,16,28,'parasol'],[-78,-15,19,'funnel'],[-95,12,22,'amanita'],[-110,-17,29,'dome'],[-125,14,20,'bell'],[-140,-12,22,'parasol'],[116,13,14,'bell'],[128,15,22,'amanita'],[140,-15,26,'dome']]
.forEach(([z,dx,s,ty])=>{const w=rw(z)+4.5;bigShroom(rx(z)+Math.sign(dx)*Math.max(Math.abs(dx),w),z,s,ty)});
for(let i=0;i<54;i++){const[x,z]=bankPt(3,28);bigShroom(x,z,rand(5,12),pick(['dome','dome','amanita','parasol','bell','funnel']))}
{const sg=new T.SphereGeometry(1,8,6);
 const a=new T.InstancedMesh(sg,new T.MeshLambertMaterial({color:C('#3a2a5a'),emissive:C('#1a0f2a')}),spotM.length);spotM.forEach((m,i)=>a.setMatrixAt(i,m));a.frustumCulled=false;scene.add(a);
 const b=new T.InstancedMesh(sg,new T.MeshBasicMaterial({color:new T.Color(1.5,1.4,1.3)}),spotW.length);spotW.forEach((m,i)=>b.setMatrixAt(i,m));b.frustumCulled=false;scene.add(b)}

// colossal trees, branches, vines
const cBark=C('#1d2433'),cBark2=C('#2d2b3c'),cMossT=C('#3a6a2a'),btc=new T.Color();
const barkCol=(x,y,z,ny)=>{btc.copy(cBark).lerp(cBark2,fbm(x*.3+y*.2,z*.3));return btc.lerp(cMossT,sstep(.3,.9,ny+fbm(x*.5,y*.5+z*.5)*.6-.2)*.85)};
const woodGeos=[],trees=[],curves=[],glowGeos=[];
function tree(x,z,s){const y=H(x,z)-.6,h=rand(48,80),r=rand(2.6,5.2),ph=R()*9;
 const off=t=>[(Math.sin(t*3+ph)-Math.sin(ph))*r*.8,(Math.cos(t*2.3+ph)-Math.cos(ph))*r*.6];
 const g=new T.CylinderGeometry(r*.45,r,h,30,28,true);g.translate(0,h/2,0);const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const yy=p.getY(i),t=yy/h;let X=p.getX(i),Z=p.getZ(i);const k=1+.2*Math.sin(Math.atan2(Z,X)*5+yy*.22+ph)+.15*vn(X*.7+ph,yy*.3+Z*.7);const o=off(t);p.setXYZ(i,X*k+o[0]+x,yy+y,Z*k+o[1]+z)}
 g.computeVertexNormals();woodGeos.push(colorize(g,barkCol));
 for(let i=0;i<6;i++){const a=i/6*6.28+R()*.6,L=rand(2.2,3.8)*r;const A=V(x+Math.cos(a)*r*.5,y+rand(2,4.5),z+Math.sin(a)*r*.5),B=V(x+Math.cos(a)*L,0,z+Math.sin(a)*L);B.y=H(B.x,B.z)-.4;
  const M=A.clone().lerp(B,.45);M.y=lerp(A.y,B.y,.25)+r*.25;woodGeos.push(colorize(taperTube(new T.CatmullRomCurve3([A,M,B,B.clone().add(V(Math.cos(a)*r*.6,-1.2,Math.sin(a)*r*.6))]),20,14,r*.46,r*.06),barkCol))}
 const tr={x,z,y,h,r,side:s,at:t=>{const o=off(t);return V(x+o[0],y+t*h,z+o[1])}};trees.push(tr);colliders.push([x,z,r*1.35]);
 for(let i=0;i<2;i++){const A=tr.at(rand(.35,.75)),dir=-s,B=A.clone().add(V(dir*rand(9,18),rand(3,7),rand(-5,5))),D=B.clone().add(V(dir*rand(3,7),rand(-6,-2),rand(-3,3)));
  const cv=new T.CatmullRomCurve3([A,A.clone().lerp(B,.5).add(V(0,2,0)),B,D]);curves.push(cv);{const br=r*rand(.16,.24);woodGeos.push(colorize(taperTube(cv,32,12,br*1.3,br*.55),barkCol))}}
 // shelf fungi climbing the trunk
 const nb=Math.floor(rand(0,6));const bc=pick([[C('#ff8a30'),C('#ffe080')],[C('#30e0d0'),C('#d0fff8')],[C('#c060ff'),C('#ffc0ff')]]);
 for(let i=0;i<nb;i++){const t=rand(.02,.25),c=tr.at(t),a=R()*6.28,rr=r*(1-.55*t)*1.05,sz=rand(.8,2.2)*(1-t);
  const bg=new T.CylinderGeometry(sz,sz*.9,sz*.22,18,1,false,0,Math.PI);bg.rotateY(-a);bg.translate(c.x+Math.cos(a)*rr*.85,c.y,c.z+Math.sin(a)*rr*.85);
  const cx=c.x+Math.cos(a)*rr*.85,cz=c.z+Math.sin(a)*rr*.85;
  glowGeos.push(colorize(bg,(X,Y,Z,ny)=>{const k=Math.hypot(X-cx,Z-cz)/sz;return btc.copy(bc[0]).lerp(bc[1],sstep(.6,1,k)).multiplyScalar(.5+ny*.4+sstep(.8,1,k)*1.4)}));
  if(i===0)glowPts.push([cx+Math.cos(a)*sz*.6,c.y-.3,cz+Math.sin(a)*sz*.6,bc[0].r*.6,bc[0].g*.6,bc[0].b*.6,sz*2.2])}
}
for(let z=-190;z<=190;z+=rand(11,16))for(const s of[-1,1]){const d1=rw(z)+rand(14,24);tree(rx(z)+s*d1,z+rand(-4,4),s);tree(rx(z)+s*(d1+rand(16,28)),z+rand(-6,6),s)}
{const L=trees.filter(t=>t.side<0),Rt=trees.filter(t=>t.side>0);
 L.forEach((a,i)=>{if(i%2)return;let best=null,bd=14;Rt.forEach(b=>{const d=Math.abs(b.z-a.z);if(d<bd&&Math.abs(b.x-rx(b.z))<rw(b.z)+30){bd=d;best=b}});if(!best||Math.abs(a.x-rx(a.z))>rw(a.z)+30)return;
  const A=a.at(rand(.45,.65)),B=best.at(rand(.45,.65)),zc=(A.z+B.z)/2,M=V(rx(zc),Math.max(A.y,B.y)+rand(4,10),zc);
  const cv=new T.CatmullRomCurve3([A,A.clone().lerp(M,.4).add(V(0,4,0)),M,B.clone().lerp(M,.4).add(V(0,4,0)),B]);curves.push(cv);
  woodGeos.push(colorize(new T.TubeGeometry(cv,48,rand(.8,1.4),12),barkCol))})}
// rocks and the mossy cliff
function rock(x,z,s,sy){const g=new T.SphereGeometry(1,40,28),p=g.attributes.position,ph=R()*50;
 for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i));const k=.75+.5*fbm(v.x*1.5+ph,v.y*1.5+v.z*1.5);p.setXYZ(i,v.x*k*s+x,v.y*k*s*sy+H(x,z)-s*sy*.3,v.z*k*s+z)}
 g.computeVertexNormals();woodGeos.push(colorize(g,(X,Y,Z,ny)=>{btc.copy(C('#232838')).lerp(C('#3a3f52'),fbm(X*.4,Z*.4+Y*.3));return btc.lerp(C('#3f7a2c'),sstep(.2,.7,ny+fbm(X*.6,Z*.6)*.5-.25))}));colliders.push([x,z,s*.95])}
for(let i=0;i<7;i++){const z=rand(84,118),[x]=bankPt(17,28,z,1);rock(x,z,rand(7,14),rand(.9,1.6))}
for(let i=0;i<60;i++){const[x,z]=bankPt(0,26);rock(x,z,rand(.7,3.5),rand(.5,.9))}
// fiddlehead ferns (spirals) and arching bell-flower stems
const green=(X,Y,Z,ny)=>btc.copy(C('#2f6a2a')).lerp(C('#6aa84a'),.5+.5*ny);
for(let i=0;i<90;i++){const[x,z]=bankPt(1.5,22);const y=H(x,z);if(y<WY)continue;const h=rand(1.2,3),r0=rand(.25,.5),a=R()*6.28,pts=[];
 for(let k=0;k<=24;k++){const u=k/24;if(u<.5)pts.push(V(0,u*2*h,0));else{const th=(u-.5)/.5*Math.PI*2.6,rr=r0*(1-(u-.5)*1.6);pts.push(V(Math.sin(th)*rr,h+r0-Math.cos(th)*rr,0))}}
 const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,rand(.04,.07),5);tg.rotateY(a);tg.translate(x,y,z);woodGeos.push(colorize(tg,green))}
const bells=[];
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
const lanternSpots=[];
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
const pads=[];
{const pi=[],lo=[];for(let i=0;i<170;i++){const z=rand(-170,170),s=R()<.5?-1:1,x=rx(z)+s*(rw(z)-rand(.1,2.6));if(H(x,z)>WY-.15)continue;const r=rand(.5,1.4);pads.push({x,z,r});pi.push({x,y:WY+.03+R()*.01,z,sx:r,ry:R()*6.28,c:C(pick(['#2f7a3a','#3a8a2a','#2a6a4a']))});
  if(R()<.35){const ls=rand(.35,.55);lo.push({x:x+rand(-.2,.2),y:WY+.05,z:z+rand(-.2,.2),sx:ls,ry:R()*6});glowPts.push([x,WY+.3,z,.55,.2,.38,ls*2.2])}}
 const pg=new T.CircleGeometry(1,24,.25,5.9);pg.rotateX(-Math.PI/2);inst(pg,new T.MeshLambertMaterial({emissive:C('#06220e'),side:T.DoubleSide}),pi,1);
 const cp=[];for(let i=0;i<=10;i++){const a=i/10;cp.push(new T.Vector2(.08+.92*Math.sin(a*1.4),a*.9))}const lg=new T.LatheGeometry(cp,48),p=lg.attributes.position,c=[];
 for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),Y=p.getY(i),k=.55+.45*Math.abs(Math.cos(Math.atan2(Z,X)*4));p.setX(i,X*k);p.setZ(i,Z*k);p.setY(i,Y*(.6+.4*k));const tt=Y/.9;c.push(lerp(1.6,2.4,tt),lerp(1.4,.6,tt),lerp(1.5,1.3,tt))}
 lg.setAttribute('color',new T.Float32BufferAttribute(c,3));inst(lg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),lo,1)}
{const st=[],hd=[];for(let i=0;i<800;i++){const z=rand(-172,172),s=R()<.5?-1:1,x=rx(z)+s*(rw(z)+rand(-1,1.8)),y=H(x,z);if(y<WY-1||inClear(x,z))continue;const h=rand(2,4.5),rxx=rand(-.12,.12),rzz=rand(-.12,.12);
  st.push({x,y,z,sx:1,sy:h,rx:rxx,rz:rzz,c:C(pick(['#4a7a3a','#5a8a3a','#3a6a3a']))});if(R()<.6){const glow=R()<.18;hd.push({x:x-Math.sin(rzz)*h,y:y+h*.93,z:z+Math.sin(rxx)*h,sx:.07,sy:.36,rx:rxx,rz:rzz,c:glow?C('#40ffe0'):C('#5a3422')});if(glow)glowPts.push([x-Math.sin(rzz)*h,y+h*.93,z+Math.sin(rxx)*h,.15,.9,.8,.9])}}
 const sg=new T.CylinderGeometry(.02,.035,1,4);sg.translate(0,.5,0);inst(sg,new T.MeshLambertMaterial({emissive:C('#081808')}),st,1);inst(sph,new T.MeshLambertMaterial({emissive:C('#140a08')}),hd,1)}

// fairy glade: market stalls, bonfire, communing orb
const wood=lam('#5a4030'),wood2=lam('#3a2a20');
const goods=['glow-jars and bottled moonlight','spore bread and dew honey','river pearls and beetle-shell cups'];
const stalls=STALLS.map(([x,z],si)=>{const y=H(x,z);const g=new T.Group();g.position.set(x,y,z);g.rotation.y=Math.PI/2;scene.add(g);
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
const fireC=new T.Color(1,.6,.2),fireP=V(DANCE[0],H(...DANCE)+.5,DANCE[1]);
{const lg=[];for(let i=0;i<6;i++){const a=i/6*6.283;lg.push(colorize(limb(V(DANCE[0]+Math.cos(a)*.55,fireP.y-.5,DANCE[1]+Math.sin(a)*.55),V(DANCE[0],fireP.y+.3,DANCE[1]),.07,.04,6,1),()=>btc.copy(C('#3a2618'))))}
 for(let i=0;i<9;i++){const a=i/9*6.283;lg.push(colorize(new T.IcosahedronGeometry(.13,1).translate(DANCE[0]+Math.cos(a)*.7,fireP.y-.45,DANCE[1]+Math.sin(a)*.7),()=>btc.copy(C('#4a4a5a'))))}
 scene.add(new T.Mesh(merge(lg),new T.MeshLambertMaterial({vertexColors:true})));anchors.push({p:fireP,r:14,i:3.4,c:fireC});colliders.push([DANCE[0],DANCE[1],.8])}
const orbC=new T.Color(),orb=new T.Mesh(new T.SphereGeometry(.32,24,16),orbMat());orb.position.set(COMM[0],H(...COMM)+1,COMM[1]);scene.add(orb);
anchors.push({p:orb.position,r:9,i:2.4,c:orbC});
{const y=H(...COMM);for(let i=0;i<9;i++){const a=i/9*6.283;const c=pal(i/9);scene.add(mesh(sph,glowB(c[0]*1.5,c[1]*1.5,c[2]*1.5),[COMM[0]+Math.cos(a)*.6,y+.05,COMM[1]+Math.sin(a)*.6],[.06,.04,.06]))}
 const col=new T.Mesh(new T.CylinderGeometry(.22,.3,14,20,1,true).translate(0,7,0),new T.ShaderMaterial({uniforms:{uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT;varying vec2 vU;varying vec3 vN,vW;${ACC}void main(){vec3 v=normalize(cameraPosition-vW);float a=pow(abs(dot(v,vN)),2.)*(1.-vU.y)*(.6+.4*sin(vU.y*30.-uT*3.));vec3 c=acc(vU.y*2.-uT*.1);gl_FragColor=vec4(c*a*.35,1.);}`}));
 col.position.set(COMM[0],y,COMM[1]);col.layers.set(1);scene.add(col)}

// goblin village: little houses on the right bank
const houses=[],chimneys=[];
const HOUSE=[[62.5,8.5,'shroom'],[66.5,11,'stump'],[71.5,9.5,'shroom'],[75.5,11.5,'stump'],[79.5,8.5,'shroom'],[60.5,12.5,'stump']];
HOUSE.forEach(([z,d,ty],hi)=>{const[x]=side(1,z,d),y=H(x,z),g=new T.Group();g.position.set(x,y-.05,z);g.rotation.y=-Math.PI/2+rand(-.35,.35);scene.add(g);
 const door=lam('#3a2416'),win=glowB(3.2,1.9,.6);let roofTop;
 if(ty==='shroom'){g.add(mesh(cyl,lam('#e8dcc8'),[0,.65,0],[.85,1.3,.85]));const cap=mesh(new T.SphereGeometry(1,28,10,0,6.29,0,Math.PI/2),hi%2?amanitaMat:pick(capMats),[0,1.25,0],[1.45,.95,1.45]);g.add(cap);
  g.add(mesh(new T.CylinderGeometry(1,1,.12,28),lam('#c86040'),[0,1.25,0],[1.42,1,1.42]));roofTop=V(.6,2.2,-.4)}
 else{g.add(mesh(cyl,lam('#4a3626'),[0,.7,0],[.9,1.4,.9]));for(let i=0;i<10;i++){const a=i/10*6.283;g.add(mesh(cyl,lam('#3a2a1e'),[Math.cos(a)*.88,.6,Math.sin(a)*.88],[.08,1.25,.08]))}
  g.add(mesh(cone,lam('#9a7a3a'),[0,1.95,0],[1.3,1.3,1.3]),mesh(cone,lam('#7a5a2a'),[0,1.55,0],[1.32,.08,1.32]));roofTop=V(.5,2.3,.3)}
 g.add(mesh(sph,door,[0,.42,.86],[.26,.4,.06]),mesh(sph,glowB(1.6,1,.3),[.15,.42,.91],[.03,.03,.03]));
 [-1,1].forEach(s=>g.add(mesh(sph,win,[s*.5,.88,.7],[.13,.13,.05],[0,s*.6,0])));
 g.add(mesh(cyl,lam('#5a4a4a'),[roofTop.x,roofTop.y-.3,roofTop.z],[.12,.7,.12]));
 // little fence and a lantern post
 for(let i=0;i<6;i++){const a=.9+i*.26;g.add(mesh(cyl,wood2,[Math.sin(a)*1.5,.22,Math.cos(a)*1.5],[.035,.45,.035]))}
 g.add(mesh(cyl,wood2,[.9,.6,1.2],[.03,1.2,.03]));const lan=mesh(sph,glowB(3.5,1.8,.6),[.9,1.25,1.2],[.06,.08,.06]);g.add(lan);
 g.updateMatrixWorld(true);const lp=lan.getWorldPosition(V());glowPts.push([lp.x,lp.y,lp.z,1.2,.6,.2,1.2]);anchors.push({p:lp,r:5,i:1.6,c:C('#ffb070')});
 g.children.forEach(c=>{if(c.material===win){const p=c.getWorldPosition(V());glowPts.push([p.x,p.y,p.z,.9,.55,.2,.6])}});
 chimneys.push(g.localToWorld(roofTop.clone()));houses.push({x,z,door:g.localToWorld(V(0,0,1.4))});colliders.push([x,z,1.05])});
// cauldron on the village plaza, woodpile and a washing line
const brewC=new T.Color(.4,3,.8);
{const[x,z]=PLAZA,y=H(x,z);const cg=mesh(new T.SphereGeometry(1,20,10,0,6.29,Math.PI*.35,Math.PI*.65),new T.MeshLambertMaterial({color:C('#22222a'),side:T.DoubleSide}),[x,y+.5,z],[.5,.5,.5]);scene.add(cg);
 scene.add(mesh(new T.CircleGeometry(1,24).rotateX(-Math.PI/2),glowB(.4,2.6,.8),[x,y+.75,z],[.42,1,.42]));
 for(let i=0;i<3;i++){const a=i/3*6.283;scene.add(mesh(cyl,wood2,[x+Math.cos(a)*.4,y+.15,z+Math.sin(a)*.4],[.03,.3,.03]))}
 anchors.push({p:V(x,y+.9,z),r:7,i:2,c:brewC});colliders.push([x,z,.6]);
 const[wx,wz]=side(1,67.2,8.3),wy=H(wx,wz);for(let i=0;i<9;i++)scene.add(mesh(cyl,lam('#5a3a24'),[wx+rand(-.3,.3),wy+.08+(i%3)*.13,wz+(i/3|0)*.14-.14],[.06,.6,.06],[0,0,Math.PI/2]));
 const A=side(1,72.6,4.2),B=side(1,76,5.8);[A,B].forEach(([px,pz])=>scene.add(mesh(cyl,wood2,[px,H(px,pz)+.7,pz],[.03,1.4,.03])));
 const ya=H(...A)+1.35,yb=H(...B)+1.35;scene.add(new T.Mesh(limb(V(A[0],ya,A[1]),V(B[0],yb,B[1]),.008,.008,4,1),wood2));
 for(let i=1;i<5;i++){const t=i/5,cl=new T.Mesh(new T.PlaneGeometry(.28,.36).translate(0,-.18,0),new T.MeshLambertMaterial({color:C(pick(['#c04080','#40a0c0','#d0a040','#8040c0'])),side:T.DoubleSide,emissive:C('#140814')}));
  cl.position.set(lerp(A[0],B[0],t),lerp(ya,yb,t),lerp(A[1],B[1],t));cl.rotation.y=Math.atan2(B[0]-A[0],B[1]-A[1])+Math.PI/2;cl.userData.ph=R()*6;scene.add(cl);chimneys.push(cl)}}

// glow sprites
function glowMat(moving,fd=.02){return new T.ShaderMaterial({uniforms:{uT,uS},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float uT,uS;attribute vec3 aC;attribute float aS,aP;varying vec3 vC;void main(){vec3 p=position;${moving?'p+=vec3(sin(uT*.5+aP*40.)*1.6,sin(uT*.8+aP*23.)*.7,cos(uT*.4+aP*31.)*1.6);':''}
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=-mv.z;float f=${moving?'.12+pow(max(sin(uT*1.3+aP*60.),0.),2.)':'.85+.15*sin(uT*2.+aP*30.)'};
 vC=aC*f*exp(-pow(d*${fd},2.));gl_PointSize=min(aS*uS/max(d,.05),300.);}`,
 fragmentShader:`varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(exp(-d*d*5.)+exp(-d*d*40.)*1.2)*smoothstep(1.,.8,d),1.);}`})}
function glowGeo(n){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aC',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aS',new T.BufferAttribute(new Float32Array(n),1));g.setAttribute('aP',new T.BufferAttribute(new Float32Array(n).map(()=>R()),1));return g}
function points(list,moving,sc=scene,fd=.02){const g=glowGeo(list.length);list.forEach((q,i)=>{g.attributes.position.setXYZ(i,q[0],q[1],q[2]);g.attributes.aC.setXYZ(i,q[3],q[4],q[5]);g.attributes.aS.setX(i,q[6])});const p=new T.Points(g,glowMat(moving,fd));p.frustumCulled=false;sc.add(p);return p}
points(glowPts,false);
{const ff=[];for(let i=0;i<1100;i++){const z=rand(-175,175),x=rx(z)+rand(-30,30),k=R(),c=k<.2?[.5,1.8,2.6]:k<.35?[2.4,.6,2.2]:k<.45?[.8,2.6,1]:[2.6,1.7,.5];ff.push([x,Math.max(H(x,z),WY)+rand(.4,5),z,...c,.22])}points(ff,true)}

// drifting dust and spores
{const du=[];for(let i=0;i<3500;i++){const z=rand(-150,150),x=rx(z)+rand(-26,26);du.push([x,Math.max(H(x,z),WY)+rand(.2,9),z,...(R()<.8?[.25,.55,.65]:[.7,.5,.25]),.05])}points(du,true)}
// light shafts and mist
const shaftMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uK:{value:.05}},
 vertexShader:`varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uK;varying vec2 vU;varying vec3 vN,vW;void main(){vec3 v=normalize(cameraPosition-vW);float d=length(cameraPosition-vW);float a=pow(abs(dot(v,vN)),2.5)*smoothstep(0.,.8,vU.y)*uK*smoothstep(4.,20.,d);gl_FragColor=vec4(vec3(.35,.75,1.)*a,1.);}`});
{const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(.08,1,-.4).normalize());
 for(let i=0;i<7;i++){const z=rand(-130,80),g=new T.CylinderGeometry(rand(3,6),rand(1,2.5),80,20,1,true);g.translate(0,40,0);const s=new T.Mesh(g,shaftMat);s.position.set(rx(z)+rand(-6,6),WY,z);s.quaternion.copy(q);s.layers.set(1);scene.add(s)}}
{const mk=o=>new T.ShaderMaterial({uniforms:{uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT;varying vec3 vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 p=vW.xz*.06+vec2(uT*.015+${o}.,uT*.01);float v=n(p)*.55+n(p*2.3-uT*.02)*.3+n(p*5.)*.15;float d=length(cameraPosition-vW);vec3 c=mix(vec3(.08,.45,.55),vec3(.2,.6,.75),n(p*.4));gl_FragColor=vec4(c*.22*smoothstep(.45,.85,v)*smoothstep(2.,14.,d)*exp(-pow(d*.02,2.))*.15,1.);}`});
 [[.5,0],[1.8,7]].forEach(([y,o])=>{const m=new T.Mesh(new T.PlaneGeometry(GW,GL).rotateX(-Math.PI/2),mk(o));m.position.y=WY+y;m.layers.set(1);scene.add(m)})}

// ===== creatures =====
const dynN=1800,dyn=glowGeo(dynN),dynPts=new T.Points(dyn,glowMat(false));dynPts.frustumCulled=false;scene.add(dynPts);
let dk=0;const DA=dyn.attributes;
function dpush(x,y,z,r,g,b,s){if(dk>=dynN)return;DA.position.setXYZ(dk,x,y,z);DA.aC.setXYZ(dk,r,g,b);DA.aS.setX(dk,s);dk++}

// goblins
const gNames=['Mossbottom','Pikk','Grumbleroot','Nettle','Skarn','Old Burl','Tansy','Wort','Fizzwick','Knobble','Snig','Bramm','Gubbin','Moldy Pell','Hob','Tick','Rimble','Dross','Wenna','Crumb','Pobble','Skrit','Yarrow','Muckle','Fen','Grub','Lumpkin','Sorrow-Sam','Nib','Toadie','Quill','Bodge','Pimm','Gorse'];
const gDo=['carrying a lantern downstream','hauling a sack of spores','looking for something shiny','humming to itself','on patrol','following the others','collecting snail shells','counting pebbles'];
const goblins=[];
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
{const z0=110,s=-1;const lead=goblin(rx(z0)+s*(rw(z0)+5),z0,{lantern:1,side:s,dir:-1,doing:'leading the lantern walk downstream'});
 goblin(lead.g.position.x-.6,z0+1.4,{lead,sack:1,side:s,doing:'following the lantern'});goblin(lead.g.position.x+.4,z0+2.8,{lead,lantern:1,side:s,doing:'following the lantern'});
 const z1=40,l2=goblin(rx(z1)+(rw(z1)+6),z1,{lantern:1,side:1,dir:1,doing:'leading the lantern walk upstream'});goblin(l2.g.position.x+.5,z1-1.4,{lead:l2,sack:1,side:1});goblin(l2.g.position.x-.3,z1-2.8,{lead:l2,side:1});
 for(let i=0;i<12;i++){const[x,z,sd]=bankPt(3,16,i<2?rand(112,124):undefined);goblin(x,z,{lantern:R()<.5,sack:R()<.4,side:sd})}}
// village goblins at work
const fishers=[];
function fisher(z,s,doing){const d=edgeD(z,s)+.15,[x]=side(s,z,d);const b=goblin(x,z,{act:'fish',yaw:s>0?-Math.PI/2:Math.PI/2,layer:1,doing:doing||'fishing for glowfish'});
 const rod=new T.Mesh(limb(V(.17,.45,.12),V(.25,1.25,1.7),.018,.008,4,1),wood);b.body.add(rod);
 const bob=mesh(sph,glowB(3,.6,.5),null,[.05,.05,.05]);scene.add(bob);const line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:C('#c8d8e8')}));line.frustumCulled=false;scene.add(line);
 b.ext={bob,line,bite:rand(8,25),tip:V(.25,1.25,1.7)};fishers.push(b);return b}
fisher(61.5,1);fisher(68.2,1);fisher(77.6,1,'waiting for a bite');fisher(-20,-1,'fishing alone, very patiently');fisher(30,1,'fishing and telling fibs about the big one');fisher(-70,-1);
{const wd=edgeD(73.8,1)+.1,[wx]=side(1,73.8,wd);goblin(wx,73.8,{act:'wash',tool:'cloth',yaw:-Math.PI/2,layer:1,doing:'washing socks in the river'});
 const wd2=edgeD(75.2,1)+.1,[wx2]=side(1,75.2,wd2);goblin(wx2,75.2,{act:'wash',tool:'cloth',yaw:-Math.PI/2,layer:1,doing:'scrubbing a tablecloth'});
 const[px,pz]=PLAZA;goblin(px+.75,pz,{act:'stir',tool:'spoon',yaw:-Math.PI/2,layer:1,doing:'stirring a bubbling mushroom stew'});
 const[wx3,wz3]=side(1,67.2,7.4);goblin(wx3,wz3+.6,{act:'hammer',tool:'hammer',yaw:Math.PI,layer:1,doing:'mending a fence post'});
 const[cx,cz]=side(1,68.8,5.2);goblin(cx,cz,{act:'chat',yaw:0,layer:1,doing:'gossiping about the fairies'});goblin(cx,cz+1,{act:'chat',yaw:Math.PI,layer:1,doing:'arguing about the price of spores'});
 const[lx,lz]=side(1,71.8,6.6);goblin(lx,lz,{act:'doze',yaw:-2.3,layer:1,doing:'dozing after supper'});
 for(let i=0;i<3;i++)goblin(PLAZA[0]+1.5,PLAZA[1]+i,{act:'kid',small:1,layer:1,doing:pick(['playing tag','chasing the others','shrieking happily'])});
 const doors=houses.slice(0,5).map(h=>h.door);goblin(doors[0].x,doors[0].z,{sack:1,route:doors,layer:1,doing:'carrying spores between houses'});goblin(doors[3].x,doors[3].z,{sack:1,route:doors.slice().reverse(),layer:1,doing:'delivering stew bowls'})}

// small fairies
const fNames=['Lumen','Wisp','Fennel','Briar','Sorrel','Glimmer','Thistle','Mote','Dew','Fern','Ember','Quill','Sable','Pip','Linnet','Sylva'];
const fairies=[];
function fairy(home){const g=new T.Group(),hue=pick([[.5,1.8,3],[3,.9,2.2],[3,2.2,.7],[1.2,3,1.4],[2,1.2,3]]),col=new T.Color(...hue);
 g.add(mesh(sph,glowB(hue[0]*.8,hue[1]*.8,hue[2]*.8),[0,0,0],[.035,.1,.035]),mesh(sph,glowB(2.6,2.3,2),[0,.13,0],[.04,.04,.04]));
 const wm=new T.MeshBasicMaterial({map:wingTex,color:col.clone().multiplyScalar(.55),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 const wg=new T.PlaneGeometry(.24,.36);wg.translate(.12,.1,0);
 const wings=[];[-1,1].forEach(s=>[[1,.45],[.7,-.5]].forEach(([k,tilt])=>{const p=new T.Group();p.position.set(0,.04,-.03);const w=new T.Mesh(wg,wm);w.scale.set(s*k,k,1);w.rotation.z=s*tilt;p.add(w);g.add(p);wings.push([p,s])}));
 g.position.copy(home);scene.add(g);
 const f={g,wings,home:home.clone(),vel:new T.Vector3(),c:col,hist:Array.from({length:16},()=>home.clone()),t0:R()*50,curious:R()<.35,next:rand(8,20),name:fNames[fairies.length%fNames.length]};
 anchors.push({p:g.position,r:5,i:1.1,c:col.clone().multiplyScalar(.35),dyn:1});fairies.push(f)}
const fairyHome=()=>{const b=pick(shroomTops);return b.p.clone().add(V(rand(-b.r,b.r)*.7,rand(-4,-1),rand(-b.r,b.r)*.7))};
for(let i=0;i<18;i++){let h=i<6?shroomTops[i%3].p.clone().add(V(rand(-4,4),-rand(1.5,4),rand(-4,4))):fairyHome();h.y=Math.max(h.y,H(h.x,h.z)+1,WY+1);fairy(h)}

// fairy folk, your size
const faeNames=['Aelin','Mira','Oriel','Peregrin','Saffi','Tamsin','Iolo','Vesper','Wren','Zephyrine','Calla','Rowan','Nimue','Faolan','Elowen','Lirael','Corin','Isla','Bryony','Thane'];
const offers=['a jar of moonlight','three dewdrops','a moth-wing scarf','a firefly lantern','a pocket of starseed','a singing pebble','a thimble of honey'];
const wants=['glow-honey','a spore loaf','a river pearl','a beetle-shell cup','dream tea','a bottled breeze','a spider-silk ribbon'];
const faes=[];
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
stalls.forEach(s=>{const v=fae(s.vp.x,s.vp.z,'vendor',{stall:s});v.yaw=Math.PI/2;s.vendor=v});
for(let i=0;i<5;i++){const[x,z]=side(-1,rand(93,103),rand(4,10));fae(x,z,'cust')}
for(let i=0;i<7;i++)fae(DANCE[0],DANCE[1],'dance',{a:i/7*6.283,dirA:1});
for(let i=0;i<5;i++){const a=i/5*6.283,x=COMM[0]+Math.cos(a)*1.25,z=COMM[1]+Math.sin(a)*1.25;const f=fae(x,z,'commune');f.yaw=Math.atan2(COMM[0]-x,COMM[1]-z)}
const gladePt=()=>side(-1,rand(91,106),rand(3,11));

// pink river dolphins
function dolphinMesh(s){const g=new T.Group();g.rotation.order='YXZ';
 const pts=[[0,0],[.035,.06],[.07,.16],[.12,.32],[.16,.5],[.17,.6],[.16,.7],[.15,.76],[.12,.81],[.07,.84],[.045,.87],[.035,.95],[.02,1.02],[0,1.04]].map(p=>new T.Vector2(p[0],p[1]));
 const bg=new T.LatheGeometry(pts,20);bg.rotateX(Math.PI/2);bg.translate(0,0,-.5);bg.scale(1,.92,1);
 colorize(bg,(x,y,z,ny)=>btc.copy(C('#c86a90')).lerp(C('#ffc4d8'),sstep(.3,-.7,ny)));
 const pm=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,emissive:C('#3a0c20')}),pk=new T.MeshStandardMaterial({color:C('#e88aac'),roughness:.4,emissive:C('#3a0c20')});
 g.add(new T.Mesh(bg,pm),mesh(sph,pk,[0,.05,.3],[.12,.11,.13]),mesh(sph,pk,[0,.14,-.1],[.025,.05,.16]));
 [-1,1].forEach(s=>g.add(mesh(sph,pk,[s*.17,-.06,.16],[.13,.015,.07],[0,s*.4,s*.45]),mesh(sph,lam('#1a0a10'),[s*.105,.03,.36],[.012,.012,.012])));
 const fl=new T.Group();fl.position.z=-.48;g.add(fl);fl.add(mesh(sph,pk,[0,0,-.06],[.27,.015,.08]));
 g.scale.setScalar(s);return{g,fl}}
const botos=[...Array(3)].map((_,i)=>{const d=dolphinMesh(rand(3.8,4.8));d.g.visible=false;scene.add(d.g);return{...d,t:i===0?5:rand(10,22),arc:-1,n:0,dir:1,z:0,off:0,py:-9,name:['Rosa','Iara','Boto Velho'][i]}});
// splashes and ripples
const SPN=300,spl=glowGeo(SPN),splPts=new T.Points(spl,glowMat(false));splPts.frustumCulled=false;scene.add(splPts);const spp=[];let spI=0;
for(let i=0;i<SPN;i++)spp.push({p:new T.Vector3(),v:new T.Vector3(),l:0});
const ripG=new T.RingGeometry(.9,1,48).rotateX(-Math.PI/2);
const rips=[...Array(16)].map(()=>{const m=new T.Mesh(ripG,new T.MeshBasicMaterial({color:C('#a8e0ff'),transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));m.layers.set(1);m.visible=false;scene.add(m);return{m,l:0,s:1}});let ripI=0;
function ripple(x,z,s=1){const r=rips[ripI];ripI=(ripI+1)%rips.length;r.m.position.set(x,WY+.04,z);r.l=1;r.s=s;r.m.visible=true}
function splash(x,z,n,pw){for(let k=0;k<n;k++){const s=spp[spI];spI=(spI+1)%SPN;s.p.set(x+rand(-.5,.5)*pw,WY+.05,z+rand(-.5,.5)*pw);const a=R()*6.28,h=rand(.4,2.2)*pw;s.v.set(Math.cos(a)*h,rand(1.5,4.5)*pw,Math.sin(a)*h);s.l=1}ripple(x,z,pw)}
// frogs on lily pads
const frogs=[];
for(let i=0;i<10;i++){const pd=pads[Math.floor(R()*pads.length)];if(!pd)break;const g=new T.Group();const col=pick(['#18c8ff','#ff7a18','#8a3aff','#30ff90','#ff3a8a']);const skin=new T.MeshLambertMaterial({color:C(col),emissive:C(col).multiplyScalar(.35)}),dk2=lam('#101418');
 g.add(mesh(sph,skin,[0,.13,0],[.2,.12,.24]),mesh(sph,skin,[0,.17,.17],[.15,.09,.12]));
 [-1,1].forEach(s=>g.add(mesh(sph,skin,[s*.08,.25,.18],[.055,.055,.055]),mesh(sph,glowB(3,2.6,.4),[s*.1,.26,.21],[.03,.035,.03]),mesh(sph,skin,[s*.17,.07,-.08],[.07,.06,.16]),mesh(sph,skin,[s*.13,.03,.13],[.04,.04,.07])));
 for(let k=0;k<4;k++)g.add(mesh(sph,dk2,[rand(-.12,.12),.24,rand(-.15,.1)],[.035,.012,.035]));
 const sac=mesh(sph,lam('#fff0c0'),[0,.08,.26],[.06,.05,.04]);g.add(sac);
 g.scale.setScalar(rand(1.8,2.4));g.position.set(pd.x,WY+.04,pd.z);g.rotation.y=R()*6.28;toLayer(g,1);scene.add(g);
 frogs.push({g,sac,pad:pd,hop:-1,t:rand(4,14),cr:rand(2,8),from:V(),to:V(),name:['Glub','Pondweed','Sir Ribbit','Blink','Pepper','Mallow','Croaksworth','Dot','Bloop','Lily'][i]})}
// luna moths
const moths=[];
{const mg=new T.PlaneGeometry(.7,.7);mg.translate(.35,0,0);mg.rotateX(Math.PI/2);const mm=new T.MeshBasicMaterial({map:mothTex,alphaTest:.35,side:T.DoubleSide,color:new T.Color(1.3,1.6,1.3)});
 for(let i=0;i<14;i++){const g=new T.Group();g.add(mesh(sph,glowB(1.4,1.6,1.3),[0,0,0],[.04,.04,.16]));const wings=[-1,1].map(s=>{const p=new T.Group();const w=new T.Mesh(mg,mm);w.scale.x=s;p.add(w);g.add(p);return[p,s]});
  const home=(i<10&&lanternSpots.length?pick(lanternSpots):V(...side(-1,rand(90,106),rand(3,9)).flatMap((v,k)=>k?[H(...side(-1,90,5))+2,v]:[v]))).clone();home.y+=rand(.5,2);
  g.scale.setScalar(rand(1.4,2));toLayer(g,1);scene.add(g);moths.push({g,wings,home,ph:R()*20,prev:home.clone()})}}
// glow snails
const snails=[];
for(let i=0;i<16;i++){const[x,z]=bankPt(1.5,20);const g=new T.Group();const body=new T.MeshLambertMaterial({color:C('#c8d8c0'),emissive:C('#203028')});
 g.add(mesh(sph,body,[0,.04,0],[.07,.045,.26]),mesh(sph,body,[0,.08,.2],[.05,.05,.07]));
 [-1,1].forEach(s=>g.add(mesh(sph,body,[s*.025,.14,.24],[.008,.05,.008],[.4,0,-s*.3]),mesh(sph,glowB(2,2.4,2),[s*.04,.19,.27],[.015,.015,.015])));
 const sm=new T.MeshBasicMaterial({color:new T.Color()});const shell=new T.Group();shell.position.set(0,.15,-.04);shell.rotation.y=Math.PI/2;g.add(shell);
 shell.add(mesh(new T.TorusGeometry(.085,.055,10,22),sm),mesh(new T.TorusGeometry(.04,.032,8,16),sm,[0,.01,.03]),mesh(sph,sm,[0,.01,.05],[.03,.03,.03]));
 g.scale.setScalar(rand(1.8,2.6));g.position.set(x,H(x,z),z);toLayer(g,1);scene.add(g);snails.push({g,sm,yaw:R()*6.28,ph:R(),name:['Slowpoke','Lady Glim','Trundle','Ooze','Sheen'][i%5]})}
// sky jellies
function jellyMesh(sz,fd,sc){const g=new T.Group();const hue=R();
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
const jellies=[];for(let i=0;i<10;i++){const z=rand(-120,125),j=jellyMesh(rand(1.5,3),.02,scene);j.home=V(rx(z)+rand(-9,9),WY+rand(5,13),z);jellies.push(j)}
// dragonflies
const dflies=[];
for(let i=0;i<10;i++){const g=new T.Group();const col=pick([[.4,2.4,3],[3,.6,2],[.6,3,1]]),bm=glowB(col[0]*.5,col[1]*.5,col[2]*.5);
 g.add(mesh(sph,bm,[0,0,-.18],[.018,.018,.3]),mesh(sph,bm,[0,0,.08],[.04,.035,.06]),mesh(sph,glowB(2,2,2),[0,.01,.13],[.035,.03,.03]));
 const wm=wingMatF(),wg=new T.PlaneGeometry(.36,.07);wg.translate(.18,0,0);wg.rotateX(-Math.PI/2);const wings=[];
 [[-1,.05],[1,.05],[-1,-.04],[1,-.04]].forEach(([s,zz])=>{const p=new T.Group();p.position.set(0,.02,zz);const w=new T.Mesh(wg,wm);w.scale.x=s;p.add(w);g.add(p);wings.push([p,s])});
 g.scale.setScalar(2.2);const z=rand(-120,125);const p=V(rx(z),WY+rand(.5,2),z);g.position.copy(p);toLayer(g,1);scene.add(g);dflies.push({g,wings,from:p.clone(),to:p.clone(),t:1,hold:rand(.5,2),yaw:0})}

// light pool
const pool=[...Array(8)].map(()=>{const L=new T.PointLight(0xffffff,0,10,1.6);scene.add(L);return L});let poolA=[];
function assignLights(){const cp=camera.position;poolA=anchors.map(a=>[a,a.p.distanceToSquared(cp)]).sort((a,b)=>a[1]-b[1]).slice(0,8).map(a=>a[0])}

// post processing
const pScene=new T.Scene(),pCam=new T.OrthographicCamera(-1,1,1,-1,0,1),fsq=new T.Mesh(new T.PlaneGeometry(2,2));fsq.frustumCulled=false;pScene.add(fsq);
const vsQ='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const qm=(u,fs)=>new T.ShaderMaterial({uniforms:u,vertexShader:vsQ,fragmentShader:fs,depthTest:false,depthWrite:false});
const brightM=qm({t:{value:null}},`uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(l-.45,0.)/max(l,1e-4),1.);}`);
const blurM=qm({t:{value:null},dir:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+dir*1.385).rgb+texture2D(t,vUv-dir*1.385).rgb)*.316;c+=(texture2D(t,vUv+dir*3.231).rgb+texture2D(t,vUv-dir*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`);
const rayM=qm({t:{value:rtMain.texture},tD:{value:rtMain.depthTexture},uM:{value:new T.Vector2(.5,.6)},uOn:{value:0}},
`uniform sampler2D t,tD;uniform vec2 uM;uniform float uOn;varying vec2 vUv;
float sky(vec2 p){if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 0.;return step(.99999,texture2D(tD,p).r)*dot(texture2D(t,p).rgb,vec3(.3,.5,.2));}
void main(){if(uOn<=0.){gl_FragColor=vec4(0.);return;}vec2 d=(vUv-uM)/40.;vec2 p=vUv;float a=0.,w=1.;
for(int i=0;i<40;i++){a+=sky(p)*w;w*=.965;p-=d;}gl_FragColor=vec4(vec3(a/40.)*uOn,1.);}`);
const compM=qm({t:{value:rtMain.texture},b0:{value:blurs[0][0].texture},b1:{value:blurs[1][0].texture},b2:{value:blurs[2][0].texture},uT,uE:{value:.95},tR:{value:rtRay.texture},uUW:{value:0},tD:{value:rtMain.depthTexture}},
`uniform sampler2D t,b0,b1,b2,tR,tD;uniform float uT,uE,uUW;varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 pal(float h){return .5+.5*cos(6.283*(vec3(0.,.33,.67)+h));}
void main(){vec2 uv=vUv;uv+=uUW*vec2(sin(vUv.y*24.+uT*1.3),cos(vUv.x*20.+uT*1.1))*.0022;
vec2 q=uv-.5;float ca=dot(q,q)*.006;
vec3 c=vec3(texture2D(t,uv-q*ca).r,texture2D(t,uv).g,texture2D(t,uv+q*ca).b);
vec3 bl=(texture2D(b0,uv).rgb*.6+texture2D(b1,uv).rgb*.85+texture2D(b2,uv).rgb*1.25)*.7;
c+=texture2D(tR,uv).r*vec3(.25,.75,1.)*1.6*(1.-uUW);
{float d=texture2D(tD,uv).r;float z=(.05*1200.)/(1200.-d*(1200.-.05));
 float fg=(1.-smoothstep(1.2,7.,z))*(1.-uUW);c=mix(c,c*vec3(.22,.3,.38),fg*.85);}
c+=bl;c*=uE;
float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,1.15),0.);
c*=1.-smoothstep(.12,.55,dot(q,q)*1.6)*.55;c=mix(c,c*vec3(.7,1.05,1.2),uUW*.5);
c=pow(aces(c),vec3(1./2.2));
c+=(fract(sin(dot(vUv*1000.+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/128.;gl_FragColor=vec4(c,1.);}`);
function pass(m,rt){fsq.material=m;renderer.setRenderTarget(rt);renderer.render(pScene,pCam)}

let W=1,Hh=1;
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(PR);renderer.setSize(w,h,false);W=Math.max(1,Math.floor(w*PR));Hh=Math.max(1,Math.floor(h*PR));
 rtMain.setSize(W,Hh);rtRay.setSize(Math.max(1,W>>2),Math.max(1,Hh>>2));rtRefl.setSize(W>>(Q==='high'?1:2),Hh>>(Q==='high'?1:2));blurs.forEach((p,i)=>p.forEach(r=>r.setSize(Math.max(1,W>>(i+1)),Math.max(1,Hh>>(i+1)))));
 camera.aspect=w/h;camera.updateProjectionMatrix();uS.value=Hh/(2*Math.tan(camera.fov*Math.PI/360))}
addEventListener('resize',resize);resize();

// player
const EYE=.92,CROUCH=.5,P={x:0,z:118,y:0,vx:0,vz:0,vy:0,ground:true,bob:0,eye:.92};
P.x=rx(118)-(rw(118)+3);P.y=H(P.x,P.z);
let yaw=Math.atan2(-(rx(80)-P.x),-(80-P.z)),pitch=.08,started=false,locked=false,drag=false;
let mode='land',fading=false,UW=null,diveCool=0;const U={x:0,y:9,z:62,vx:0,vy:0,vz:0};
const inWater=()=>H(P.x,P.z)<WY-.12;
const keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyM')toggleSound();
 if(started&&e.code==='ArrowDown'&&!e.repeat&&mode==='land'&&inWater()&&diveCool<=0)dive();
 if(started&&e.code==='KeyE'&&mode==='uw')surface();
 if(started&&(e.code==='Space'||e.code.startsWith('Arrow')))e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
function tryLock(){if(touch)return;try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;setHud()});
canvas.addEventListener('mousedown',()=>{drag=true;if(started&&!locked)tryLock()});
addEventListener('mouseup',()=>drag=false);
addEventListener('mousemove',e=>{if(!started||!(locked||drag))return;yaw-=e.movementX*.0022;pitch=clamp(pitch-e.movementY*.0022,-1.35,1.35)});
let joyId=null,jo=null,jv={x:0,y:0},lookId=null,lpt=null;
canvas.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches){if(t.clientX<innerWidth*.45&&joyId===null){joyId=t.identifier;jo={x:t.clientX,y:t.clientY};joy.style.display='block';joy.style.left=jo.x+'px';joy.style.top=jo.y+'px'}else if(lookId===null){lookId=t.identifier;lpt={x:t.clientX,y:t.clientY}}}},{passive:false});
canvas.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches){if(t.identifier===joyId){let dx=t.clientX-jo.x,dy=t.clientY-jo.y;const l=Math.hypot(dx,dy);if(l>46){dx*=46/l;dy*=46/l}jv={x:dx/46,y:dy/46};knob.style.transform=`translate(${dx}px,${dy}px)`}else if(t.identifier===lookId){yaw-=(t.clientX-lpt.x)*.005;pitch=clamp(pitch-(t.clientY-lpt.y)*.005,-1.35,1.35);lpt={x:t.clientX,y:t.clientY}}}},{passive:false});
const tEnd=e=>{for(const t of e.changedTouches){if(t.identifier===joyId){joyId=null;jv={x:0,y:0};joy.style.display='none';knob.style.transform=''}if(t.identifier===lookId)lookId=null}};
canvas.addEventListener('touchend',tEnd);canvas.addEventListener('touchcancel',tEnd);
function setHud(){hud.textContent=!started?'':mode==='uw'?(touch?'Left thumb swims where you look · tap Surface to climb out':'WASD swim where you look · Space up · C down · Shift fast · E or swim up to surface'):touch?'Left thumb walks · right thumb looks':locked?'WASD walk · Shift run · Space jump · C crouch · ↓ in the river dives · M sound · Esc frees the mouse':'Click the forest to look around with the mouse · WASD to walk'}
let actShown=null;function setAct(){const want=touch&&started&&!fading?(mode==='uw'?'Surface':inWater()?'Dive':''):'';if(want!==actShown){actShown=want;act.hidden=!want;act.textContent=want}}
act.onclick=()=>{if(mode==='uw')surface();else if(inWater())dive()};
function collide(o,r){for(const c of colliders){const dx=o.x-c[0],dz=o.z-c[1],rr=c[2]+r,d2=dx*dx+dz*dz;if(d2<rr*rr&&d2>1e-6){const d=Math.sqrt(d2);o.x=c[0]+dx/d*rr;o.z=c[1]+dz/d*rr}}
 const c=rx(o.z);o.x=clamp(o.x,c-38,c+38);o.z=clamp(o.z,-ZMAX,ZMAX)}

// sound
let actx=null,master=null,uwOut=null,filt=null,waterG=null,humG=null,nbuf=null,soundOn=false;
function initAudio(){if(actx)return;try{actx=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 filt=actx.createBiquadFilter();filt.type='lowpass';filt.frequency.value=18000;filt.connect(actx.destination);
 master=actx.createGain();master.gain.value=0;master.connect(filt);uwOut=actx.createGain();uwOut.gain.value=0;uwOut.connect(actx.destination);
 const len=actx.sampleRate*4,buf=actx.createBuffer(2,len,actx.sampleRate);for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let l=0;for(let i=0;i<len;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}}
 nbuf=actx.createBuffer(1,actx.sampleRate*3,actx.sampleRate);{const d=nbuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const src=actx.createBufferSource();src.buffer=buf;src.loop=true;
 const bp=actx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=900;bp.Q.value=.5;const lfo=actx.createOscillator(),lg=actx.createGain();lfo.frequency.value=.3;lg.gain.value=350;lfo.connect(lg).connect(bp.frequency);lfo.start();
 waterG=actx.createGain();waterG.gain.value=.3;src.connect(bp).connect(waterG).connect(master);
 const lp2=actx.createBiquadFilter();lp2.type='lowpass';lp2.frequency.value=250;const wg=actx.createGain();wg.gain.value=.45;src.connect(lp2).connect(wg).connect(master);src.start();
 [110,164.8,220.5].forEach((f,i)=>{const o=actx.createOscillator();o.frequency.value=f;o.detune.value=(i-1)*7;const g=actx.createGain();g.gain.value=.01;o.connect(g).connect(master);o.start()});
 humG=actx.createGain();humG.gain.value=0;humG.connect(master);[196,293.7,392].forEach((f,i)=>{const o=actx.createOscillator();o.frequency.value=f;o.detune.value=i*4;const g=actx.createGain();g.gain.value=.3/(i+1);const tl=actx.createOscillator(),tg=actx.createGain();tl.frequency.value=.2+i*.13;tg.gain.value=.15;tl.connect(tg).connect(g.gain);tl.start();o.connect(g).connect(humG);o.start()});
 setInterval(()=>{if(!soundOn)return;if(mode==='uw'){if(Math.random()<.35)blip()}else{if(Math.random()<.6)chirp();if(Math.random()<.05)chime(pick([523,587,659,784,880,1047]),.05)}},380)}
function pan(node,v){if(actx.createStereoPanner){const p=actx.createStereoPanner();p.pan.value=clamp(v,-1,1);node.connect(p);return p}return node}
const outN=()=>mode==='uw'?uwOut:master;
function panOf(p){const dx=p.x-camera.position.x,dz=p.z-camera.position.z,l=Math.hypot(dx,dz)||1;return(dx*Math.cos(yaw)-dz*Math.sin(yaw))/l}
function chirp(){const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.frequency.value=3800+Math.random()*1000;g.gain.value=0;const n=3+Math.floor(Math.random()*3);
 for(let i=0;i<n;i++){const s=t+i*.06;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.018,s+.01);g.gain.linearRampToValueAtTime(0,s+.04)}o.connect(g);pan(g,Math.random()*2-1).connect(master);o.start(t);o.stop(t+n*.06+.1)}
function chime(f,v,p=Math.random()*2-1){const t=actx.currentTime;[1,2.76,5.4].forEach((k,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f*k;g.gain.setValueAtTime(v/(i+1),t);g.gain.exponentialRampToValueAtTime(.0001,t+2.5/(i+1));o.connect(g);pan(g,p).connect(master);o.start(t);o.stop(t+2.6)})}
function pluck(f,v,p){const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.9);o.connect(g);pan(g,p).connect(master);o.start(t);o.stop(t+1)}
function noise(dur,f,q,v,p=0,out){const t=actx.currentTime,s=actx.createBufferSource();s.buffer=nbuf;const b=actx.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;const g=actx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b).connect(g);pan(g,p).connect(out||master);s.start(t,Math.random()*2);s.stop(t+dur+.1)}
function croak(p,v){const t=actx.currentTime;for(let i=0;i<2;i++){const o=actx.createOscillator(),g=actx.createGain(),lp=actx.createBiquadFilter();o.type='square';const s=t+i*.18;o.frequency.setValueAtTime(140,s);o.frequency.linearRampToValueAtTime(90,s+.12);lp.type='lowpass';lp.frequency.value=600;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.02);g.gain.linearRampToValueAtTime(0,s+.13);o.connect(lp).connect(g);pan(g,p).connect(master);o.start(s);o.stop(s+.15)}}
function tock(p,v){const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.frequency.setValueAtTime(420,t);o.frequency.exponentialRampToValueAtTime(160,t+.06);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(g);pan(g,p).connect(master);o.start(t);o.stop(t+.12)}
function clicks(p,v){const t=actx.currentTime,n=6+(Math.random()*10|0);for(let i=0;i<n;i++){const o=actx.createOscillator(),g=actx.createGain(),s=t+i*.035;o.frequency.value=2500+Math.random()*2500;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.003);g.gain.linearRampToValueAtTime(0,s+.012);o.connect(g);pan(g,p).connect(uwOut);o.start(s);o.stop(s+.02)}}
function blip(){const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.frequency.setValueAtTime(250+Math.random()*300,t);o.frequency.exponentialRampToValueAtTime(900+Math.random()*600,t+.12);g.gain.setValueAtTime(.02,t);g.gain.exponentialRampToValueAtTime(.0001,t+.15);o.connect(g);pan(g,Math.random()*2-1).connect(uwOut);o.start(t);o.stop(t+.2)}
function setAudioUW(on){if(!actx)return;filt.frequency.setTargetAtTime(on?600:18000,actx.currentTime,.25)}
function toggleSound(){if(!actx)initAudio();if(!actx)return;soundOn=!soundOn;if(soundOn&&actx.resume)actx.resume();master.gain.setTargetAtTime(soundOn?.6:0,actx.currentTime,.4);uwOut.gain.setTargetAtTime(soundOn?.6:0,actx.currentTime,.4);snd.textContent=soundOn?'Sound off':'Sound on'}
snd.onclick=()=>toggleSound();
function setQuality(q,save=true){Q=q;if(save)try{localStorage.setItem('lh_quality',q)}catch(e){}
 PR=Q==="high"?Math.min(devicePixelRatio||1,1.5):1;rtMain.samples=Q==='high'?4:0;rtMain.dispose();
 thinable.forEach(m=>{m.count=Q==='high'?m.userData.n:Math.ceil(m.userData.n/2)});resize();qual.textContent='Quality: '+(Q==='high'?'High':'Low')}
qual.onclick=()=>setQuality(Q==='high'?'low':'high');

// diving
function dive(){if(fading||mode!=='land')return;fading=true;splash(P.x,P.z,40,1);fadeT.textContent='The water world';fade.classList.add('on');if(soundOn&&actx)noise(.8,500,.6,.3,0,master);setAct();
 setTimeout(()=>{if(!UW)UW=buildUW();mode='uw';U.x=0;U.y=9;U.z=62;U.vx=U.vy=U.vz=0;yaw=0;pitch=-.12;setAudioUW(true);setHud();tagT=0;fade.classList.remove('on');fading=false;setAct()},650)}
function surface(){if(fading||mode!=='uw')return;fading=true;fadeT.textContent='Lantern Hollow';fade.classList.add('on');setAct();
 setTimeout(()=>{mode='land';P.vy=2.5;P.ground=false;pitch=.05;diveCool=1.2;setAudioUW(false);setHud();tagT=0;fade.classList.remove('on');fading=false;splash(P.x,P.z,30,.8);setAct()},650)}

// start
function start(){if(started)return;started=true;intro.classList.add('off');snd.hidden=false;qual.hidden=false;setHud();tryLock();toggleSound()}
go.onclick=start;go.disabled=false;go.textContent='Step into the hollow';

// ===== creature updates =====
const tmpV=new T.Vector3(),camF=new T.Vector3(),tV2=new T.Vector3();
let tagWho=null,tagT=0,chimeT=0,danceT=0,danceI=0;
function angWrap(a){while(a>Math.PI)a-=6.283;while(a<-Math.PI)a+=6.283;return a}
function walkAnim(b,moving,dt,t,sp){const sw=moving?Math.sin(b.phase):0;b.legs[0].rotation.x=sw*.7;b.legs[1].rotation.x=-sw*.7;b.arms[0].rotation.x=-sw*.5;b.arms[1].rotation.x=b.lantern?-.5+sw*.15:sw*.5;
 b.body.position.y=moving?Math.abs(Math.cos(b.phase))*.035:Math.sin(t*2+b.phase)*.008;b.body.rotation.z=moving?Math.sin(b.phase)*.06:0}
function headWatch(b,dt,t,dP,o,base=0){const pp=camera.position;let hy=base+Math.sin(t*.7+b.phase)*.4;const watch=dP<6;if(watch)hy=clamp(angWrap(Math.atan2(pp.x-o.x,pp.z-o.z)-b.yaw),-1.1,1.1);b.head.rotation.y+=(hy-b.head.rotation.y)*Math.min(1,dt*4);return watch}
function updGoblins(dt,t){const pp=camera.position;goblins.forEach(b=>{const o=b.g.position;const dP=Math.hypot(pp.x-o.x,pp.z-o.z);let moving=false;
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
function updFairies(dt,t){const pp=camera.position;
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
  if(soundOn&&dP<3&&t>chimeT){chimeT=t+rand(1.5,4);chime(pick([1319,1568,1760,2093]),.03)}});
 goblins.forEach(b=>{if(b.lantern)dpush(b.lp.x,b.lp.y,b.lp.z,1.3,.65,.2,1.6)})}
const handW=(f,i)=>{f.arms[i].updateMatrixWorld(true);return f.arms[i].localToWorld(V(0,-.29,0))};
function faeMove(f,tx,tz,dt,sp){const o=f.g.position,dx=tx-o.x,dz=tz-o.z,l=Math.hypot(dx,dz);if(l<.12)return true;f.yaw+=angWrap(Math.atan2(dx,dz)-f.yaw)*Math.min(1,dt*5);const s=Math.min(sp*dt,l);o.x+=Math.sin(f.yaw)*s;o.z+=Math.cos(f.yaw)*s;f.phase=(f.phase||0)+dt*sp*7;return false}
function updFae(dt,t){const pp=camera.position;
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
 if(soundOn){const dD=Math.hypot(pp.x-DANCE[0],pp.z-DANCE[1]);if(dD<16&&t>danceT){danceT=t+.3;const sc=[392,440,523,587,659,784,880];const pat=[0,2,4,2,5,4,2,1,0,2,4,6,5,4,2,4];const n=pat[danceI++%pat.length];if(R()<.9)pluck(sc[n],.06*Math.exp(-dD/6),panOf(fireP));if(danceI%4===0)noise(.15,180,1,.05*Math.exp(-dD/6),panOf(fireP))}
  if(humG&&frame%10===0)humG.gain.setTargetAtTime(.12*Math.exp(-Math.hypot(pp.x-COMM[0],pp.z-COMM[1])/4),actx.currentTime,.3)}}
function updBotos(dt,t){const pp=camera.position;botos.forEach(b=>{if(b.arc<0){b.t-=dt;if(b.t<=0){b.dir=R()<.5?1:-1;const fz=-Math.cos(yaw);let z0=pp.z+fz*rand(8,22)+rand(-5,5);z0=clamp(z0,-ZMAX+12,ZMAX-12);b.z=z0-b.dir*3.5;b.off=rand(-.3,.3)*rw(z0);b.n=1+Math.floor(R()*3);b.arc=0;b.g.visible=true;b.py=-9}return}
 b.arc+=dt/1.9;const s=Math.min(b.arc,1),z=b.z+b.dir*s*7,x=rx(z)+b.off,y=WY-1.4+Math.sin(Math.PI*s)*2.9;const dyds=2.9*Math.PI*Math.cos(Math.PI*s),dxds=(rx(z+.1)-rx(z-.1))/.2*b.dir*7;
 b.g.position.set(x,y,z);b.g.rotation.y=Math.atan2(dxds,b.dir*7);b.g.rotation.x=-Math.atan2(dyds,7);b.fl.rotation.x=Math.sin(t*7)*.35;
 if((b.py-WY)*(y-WY)<0){splash(x,z,y>b.py?26:34,1.1);if(soundOn&&y>b.py){const d=Math.hypot(pp.x-x,pp.z-z);if(d<30)noise(.6,1400,.7,.25*Math.exp(-d/10),panOf(b.g.position))}}b.py=y;
 if(b.arc>=1){b.n--;if(b.n>0){b.z=z;b.arc=0}else{b.arc=-1;b.g.visible=false;b.t=rand(9,22)}}})}
function updSplash(dt){const A=spl.attributes;spp.forEach((s,i)=>{if(s.l<=0){A.aS.setX(i,0);return}s.l-=dt*.9;s.v.y-=9*dt;s.p.addScaledVector(s.v,dt);if(s.p.y<WY)s.l=0;A.position.setXYZ(i,s.p.x,s.p.y,s.p.z);const k=Math.max(s.l,0);A.aC.setXYZ(i,.5*k,.8*k,1.1*k);A.aS.setX(i,.14)});A.position.needsUpdate=A.aC.needsUpdate=A.aS.needsUpdate=true;
 rips.forEach(r=>{if(r.l<=0)return;r.l-=dt*.55;const k=1-r.l;r.m.scale.setScalar((.4+k*3.2)*r.s);r.m.material.opacity=Math.max(r.l,0)*.8;if(r.l<=0)r.m.visible=false})}
function updSmall(dt,t){const pp=camera.position;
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
function updTag(dt){camera.getWorldDirection(camF);const pp=camera.position;let best=null,bs=0;
 const look=(o,txt,md=8)=>{tmpV.subVectors(o,pp);const d=tmpV.length();if(d>md||d<.2)return;const dot=tmpV.dot(camF)/d;const s=dot-d/md*.25;if(dot>.93&&s>bs){bs=s;best=txt}};
 if(mode==='uw')UW.tags(look);else{
 goblins.forEach(b=>look(b.g.position.clone().add(V(0,.6,0)),['Goblin · '+b.name,b.doing]));
 fairies.forEach(f=>look(f.g.position.clone(),['Fairy · '+f.name,f.curious?'curious about you':'shy, keeps its distance']));
 faes.forEach(f=>look(f.g.position.clone().add(V(0,.8,0)),['Fae · '+f.name,f.role==='dance'?'dancing round the fire':f.role==='commune'?'communing with the river spirits':f.role==='vendor'?'trading '+f.stall.goods:f.state==='trade'?'bartering '+f.offer+' for '+f.want:f.last||'browsing the market'],9));
 botos.forEach(b=>{if(b.g.visible)look(b.g.position.clone(),['Boto · '+b.name,'a pink river dolphin, surfacing to breathe'],35)});
 frogs.forEach(f=>look(f.g.position.clone(),['Frog · '+f.name,'sings when it thinks no one is listening'],10));
 snails.forEach(s=>look(s.g.position.clone(),['Glow snail · '+s.name,'in no hurry at all'],6));
 moths.forEach(m=>look(m.g.position.clone(),['Luna moth','drawn to the lantern flowers'],8));
 jellies.forEach(j=>look(j.g.position.clone(),['Sky jelly','drifting on the night air'],25));
 dflies.forEach(d=>look(d.g.position.clone(),['Dragonfly','hunting gnats over the water'],8));
 houses.forEach((h,i)=>look(V(h.x,H(h.x,h.z)+1,h.z),['Goblin house',['Mossbottom\'s place','the stew house','a crooked little home','the spore store','Old Burl\'s cottage','a house with a leaky roof'][i]],10));
 if(!best&&inWater())best=['The river',touch?'tap Dive to go under':'press ↓ to dive into the reef below']}
 if(best){if(!tagWho||tagWho[0]!==best[0]||tagWho[1]!==best[1]){tagEl.querySelector('b').textContent=best[0];tagEl.querySelector('span').textContent=best[1]}tagWho=best;tagT=1.2}else tagT-=dt;
 tagEl.style.opacity=tagT>0?1:0}

// ===== the water world =====
const SURF=22;
function uwM(x,z){let m=0;for(const[cx,cz,r,h]of REEFM){const d2=((x-cx)**2+(z-cz)**2)/(r*r);if(d2<4)m+=h*Math.exp(-d2*2.2)}return m?m*(.7+.6*fbm(x*.18+5,z*.18)):0}
function uwH(x,z){let h=fbm(x*.03+3,z*.03)*6+fbm(x*.12,z*.12)*1.5-2+uwM(x,z);const r=Math.hypot(x,z);h+=Math.pow(Math.max(0,r-85),1.2)*.45;return h}
const caustGL=`float caust(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=.7*vec2(sin(q.y*1.3+t+float(i)),cos(q.x*1.1-t*.9));c+=pow(1.-abs(sin(q.x*.9)*sin(q.y*.9)),12.);}return c*.45;}\n`;
function caustify(mat,key,str){mat.customProgramCacheKey=()=>'cau'+key;mat.onBeforeCompile=s=>{s.uniforms.uT=uT;
 s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vec4 cw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 cw=instanceMatrix*cw;
 #endif
 vWp=(modelMatrix*cw).xyz;`);
 s.fragmentShader='uniform float uT;varying vec3 vWp;\n'+caustGL+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 totalEmissiveRadiance+=vec3(.45,.85,1.)*caust(vWp.xz*.22+vWp.y*.04,uT*.5)*${str}*smoothstep(${SURF}.,0.,vWp.y);`)};return mat}
function buildUW(){
 const S=new T.Scene(),FC=C('#043852');S.fog=new T.FogExp2(FC,REEF?.024:.03);S.background=FC.clone();
 S.add(new T.HemisphereLight(C('#6fc8ff'),C('#1a0c34'),.6*LI));const sun=new T.DirectionalLight(C('#a8e8ff'),.7*LI);sun.position.set(-10,60,-30);S.add(sun);
 const tc=new T.Color(),tc2=new T.Color();const tags=[];
 const reefs=[];for(let i=0;i<18;i++){if(i<4)reefs.push([rand(-16,16),rand(22,50)]);else{const a=R()*6.28,r=10+Math.sqrt(R())*65;reefs.push([Math.cos(a)*r,Math.sin(a)*r])}}
 REEFM=REEF?reefs.map(([x,z],i)=>[x,z,rand(9,14),i<4?rand(2,3):rand(2.5,4.5)]):[];
 // sea floor
 {const fg=new T.PlaneGeometry(260,260,170,170);fg.rotateX(-Math.PI/2);const p=fg.attributes.position,col=[];const sand=C(REEF?'#857468':'#c8b088'),sand2=C('#7a6a9a'),alg=C('#2a8a6a'),dkc=C('#3a3050'),rk=C('#3a3658'),rk2=C('#6a3a6a');
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=uwH(x,z);p.setY(i,y);tc.copy(sand).lerp(sand2,fbm(x*.05+9,z*.05)).lerp(alg,sstep(.55,.75,fbm(x*.08-4,z*.08+2))*.8).lerp(dkc,sstep(85,105,Math.hypot(x,z)));if(REEF){const m=uwM(x,z);tc.lerp(tc2.copy(rk).lerp(rk2,sstep(.45,.7,fbm(x*.3,z*.3+7))),sstep(.4,1.6,m))}const n=(.45+.4*fbm(x*.6,z*.6));col.push(tc.r*n,tc.g*n,tc.b*n)}
  fg.setAttribute('color',new T.Float32BufferAttribute(col,3));fg.computeVertexNormals();S.add(new T.Mesh(fg,caustify(new T.MeshLambertMaterial({vertexColors:true}),'floor',REEF?.15:.4)))}
 // the surface from below
 {const m=new T.Mesh(new T.PlaneGeometry(700,700).rotateX(Math.PI/2),new T.ShaderMaterial({uniforms:{uT,fc:{value:FC}},side:T.DoubleSide,
  vertexShader:`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uT;uniform vec3 fc;varying vec3 vW;float h2(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 d=vW-cameraPosition;float L=length(d);vec3 v=d/L;float win=smoothstep(.62,.9,v.y);float w=n2(vW.xz*.15+uT*.2)*n2(vW.xz*.23-uT*.17);
  vec3 c=mix(fc*1.4,vec3(.35,.7,.95)*1.3,win)+vec3(.5,.85,1.)*pow(w,3.)*1.4*(.3+win);c+=(.5+.5*cos(6.283*(vec3(0.,.33,.67)+n2(vW.xz*.05)+uT*.02)))*.08*win;
  gl_FragColor=vec4(mix(fc,c,exp(-L*.012)),1.);}`}));m.position.y=SURF;S.add(m)}
 // god rays
 {const sm=shaftMat.clone();sm.uniforms.uK.value=.07;const q=new T.Quaternion().setFromUnitVectors(V(0,-1,0),V(.15,-1,.1).normalize());
  for(let i=0;i<12;i++){const g=new T.CylinderGeometry(rand(1.5,4),rand(3,7),40,20,1,true);g.translate(0,-20,0);g.rotateX(Math.PI);const s=new T.Mesh(g,sm);s.position.set(rand(-60,60),SURF,rand(-60,60));s.quaternion.copy(q);S.add(s)}}
 // reefs
 const clowns=[],cg=[],tips=[],tubes=[],fans=[],anBase=[],anTen=[],kelp=[],grass=[],stars=[],clams=[];
 const palet=[['#ff5a8a','#ffd0e0'],['#ff8a2a','#ffe080'],['#9a4aff','#e8b8ff'],['#2ad0c0','#c0fff0'],['#ffd23a','#fff4b0'],['#ff3a5a','#ffb0c0'],['#4a8aff','#c0e0ff']].map(p=>p.map(c=>C(c)));
 function branch(x,z,s){const pc=pick(palet),y0=uwH(x,z)-.2;
  const br=(a,dir,len,r,d)=>{const b=a.clone().addScaledVector(dir,len);cg.push(colorize(limb(a,b,r,r*.72,5,1),(X,Y)=>tc.copy(pc[0]).lerp(pc[1],sstep(y0,y0+s*1.8,Y)*.55)));
   if(d>0){const n=d>2?2:(R()<.5?2:3);for(let i=0;i<n;i++)br(b,dir.clone().add(V(rand(-.75,.75),rand(.1,.6),rand(-.75,.75))).normalize(),len*rand(.65,.85),r*.72,d-1)}else tips.push([b.x,b.y,b.z,pc[1].r*.5,pc[1].g*.5,pc[1].b*.5,.4])};
  for(let i=0;i<3+(R()*3|0);i++)br(V(x+rand(-.3,.3),y0,z+rand(-.3,.3)),V(rand(-.4,.4),1,rand(-.4,.4)).normalize(),s*rand(.4,.6),s*.08,3)}
 function brain(x,z,s){const pc=pick(palet),g=new T.IcosahedronGeometry(1,4),p=g.attributes.position,ph=R()*30,y0=uwH(x,z);
  const gv=[];for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i));const gr=Math.sin(v.x*9+fbm(v.y*2+ph,v.z*2)*9)*.5+.5;gv.push(gr);const k=1-.06*gr;p.setXYZ(i,v.x*k*s+x,Math.max(v.y,-.3)*k*s*.7+y0,v.z*k*s+z)}
  g.computeVertexNormals();let j=0;cg.push(colorize(g,()=>tc.copy(pc[0]).lerp(pc[1],gv[j++]*.45)))}
 function plate(x,z,s){const pc=pick(palet),y0=uwH(x,z)+s*.6,g=new T.CylinderGeometry(s,s*.25,s*.12,28,1),p=g.attributes.position,ph=R()*9;
  for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),r=Math.hypot(X,Z);p.setXYZ(i,X+x,p.getY(i)+y0+Math.sin(Math.atan2(Z,X)*5+ph)*.12*s*(r/s)+r*.15,Z+z)}
  g.computeVertexNormals();cg.push(colorize(g,(X,Y,Z)=>tc.copy(pc[0]).lerp(pc[1],sstep(s*.4,s,Math.hypot(X-x,Z-z)))),colorize(limb(V(x,y0-s*.7,z),V(x,y0,z),s*.12,s*.1,6,1),()=>tc.copy(pc[0])))}
 if(REEF){
  // reef kit: corals tinted per instance (pale tips kept), rock/kelp/grass in their own colours
  const coralM=k=>paleTips(painted(caustify(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'r'+k,.18),{top:.35,selfLit:.55,rim:.4,rimColor:C('#7fe8ff'),shade:C('#2a1a50')}),.4);
  const swayM=(k,a,o={})=>painted(sway(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'rs'+k,a),{top:.3,selfLit:.35,rim:.3,rimColor:C('#7fe8ff'),shade:C('#1a2a40'),...o});
  const TINT=['#ff5a8a','#ff8a4a','#b070ff','#30d8c8','#ffcc40','#ff4a6a','#5a9aff','#ff70c0'];
  const Lr={};const add=(n,it)=>(Lr[n]||=[]).push(it);
  reefs.forEach(([cx,cz],ri)=>{const rad=REEFM[ri][2],pal=[pick(TINT),pick(TINT),pick(TINT)];
   const P=f=>{const a=R()*6.28,r=Math.sqrt(R())*rad*f,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;return[x,uwH(x,z),z]};
   const put=(n,cnt,s0,s1,f,tint,sink=.1)=>{for(let i=0;i<cnt;i++){const[x,y,z]=P(f),sc=rand(s0,s1);
    add(n,{x,y:y-sink*sc,z,sx:sc,ry:R()*6.28,c:tint?C(R()<.75?pick(pal):pick(TINT)).multiplyScalar(rand(1,1.35)):C('#ffffff').multiplyScalar(rand(.8,1.1))})}};
   put('reefrock',3,1.6,3,.6,false,.45);
   put('branch',24,1.8,3.8,1,true);put('brain',9,1.4,3,.9,true,.15);put('table',3,2.4,4,.85,true,.05);put('tubes',9,1.4,2.8,1,true);
   put('fan',7,2.2,4,1,true,.02);put('finger',14,1.4,2.8,1,true);put('bubble',9,1.2,2.4,1,true,.12);
   for(let i=0;i<3;i++){const[x,y,z]=P(.8),sc=rand(1.2,1.8);add('anemone',{x,y:y-.05,z,sx:sc,ry:R()*6,c:C(pick(['#ff60a0','#40ffa0','#a060ff','#ff9040','#ffd040']))});
    if(ri%3===0)clowns.push(V(x,y+sc*.6,z));tips.push([x,y+sc*.6,z,.3,.3,.3,1.4])}
   put('seagrass',45,.8,1.6,1.4,false,0);
   for(let i=0;i<5;i++){const[x,y,z]=P(1.1);stars.push({x,y:y+.02,z,sx:rand(.25,.55),ry:R()*6,c:C(pick(['#ff6a3a','#c040ff','#ff3a5a','#ffb030','#40c0ff']))})}
   if(ri%3===1){const[x,y,z]=P(1.2);clams.push(V(x,y,z))}
   // glowing polyps drifting just above the reef
   for(let i=0;i<14;i++){const[x,y,z]=P(.9),c=C(pick(pal));tips.push([x,y+rand(.5,2.5),z,c.r*.6,c.g*.6,c.b*.6,.35])}});
  for(let i=0;i<14;i++){const a=R()*6.28,r=rand(40,80),cx=Math.cos(a)*r,cz=Math.sin(a)*r;for(let k=0;k<22;k++){const x=cx+rand(-7,7),z=cz+rand(-7,7);if(Math.hypot(x,z-62)<16||uwM(x,z)>1)continue;add('kelp',{x,y:uwH(x,z)-.2,z,sx:rand(9,17),ry:R()*6.28,c:C('#ffffff').multiplyScalar(rand(.8,1.1))})}}
  // seagrass meadows on the sand between reefs
  for(let i=0;i<3200;i++){const a=R()*6.28,r=Math.sqrt(R())*90,x=Math.cos(a)*r,z=Math.sin(a)*r;if(fbm(x*.05+20,z*.05)<.45)continue;add('seagrass',{x,y:uwH(x,z),z,sx:rand(1,2.2),ry:R()*6,c:C('#ffffff').multiplyScalar(rand(.8,1.1))})}
  for(let i=0;i<120;i++){const a=R()*6.28,r=Math.sqrt(R())*85,x=Math.cos(a)*r,z=Math.sin(a)*r;if(uwM(x,z)>.5)continue;const n=pick(['brain','bubble','finger','branch','tubes']),sc=rand(.8,1.8);
   add(n,{x,y:uwH(x,z)-.1*sc,z,sx:sc,ry:R()*6.28,c:C(pick(TINT)).multiplyScalar(rand(1,1.3))})}
  for(const[n,items]of Object.entries(Lr)){const g=REEF[n];if(!g)continue;
   const mat=n==='kelp'?swayM('kelp',.1,{selfLit:.45}):n==='seagrass'?swayM('sg',.2):n==='fan'?paleTips(swayM('fan',.05,{selfLit:.4})):n==='anemone'?paleTips(swayM('an',.25,{selfLit:.45}))
    :n==='reefrock'?painted(caustify(new T.MeshLambertMaterial({vertexColors:true}),'rock',.3),{top:.35,selfLit:.3,rim:.25,rimColor:C('#7fe8ff'),shade:C('#1a1a40')}):coralM(n);
   inst(g,mat,items,0,S)}}
 else{
 reefs.forEach(([cx,cz],ri)=>{const P2=()=>[cx+rand(-8,8),cz+rand(-8,8)];
  for(let i=0;i<4;i++){const[x,z]=P2();branch(x,z,rand(2.2,4.5))}
  for(let i=0;i<2;i++){const[x,z]=P2();brain(x,z,rand(1,2.4))}
  if(R()<.8){const[x,z]=P2();plate(x,z,rand(1.5,3))}
  for(let i=0;i<4;i++){const[x,z]=P2(),c=pick(['#a040ff','#ff8030','#ffd040','#ff4080','#40e0ff']);for(let k=0;k<rand(3,7);k++){const xx=x+rand(-.6,.6),zz=z+rand(-.6,.6);tubes.push({x:xx,y:uwH(xx,zz)-.1,z:zz,sx:rand(.15,.35),sy:rand(.8,3),rx:rand(-.15,.15),rz:rand(-.15,.15),c:C(c)})}}
  for(let i=0;i<4;i++){const[x,z]=P2();fans.push({x,y:uwH(x,z)-.1,z,sx:rand(1.8,3.6),sy:rand(1.8,3.4),ry:R()*6.28,c:C(pick(['#c040ff','#ff6040','#ff40a0','#ffc040']))})}
  for(let i=0;i<4;i++){const[x,z]=P2(),y=uwH(x,z)-.05,r=rand(.35,.6),h=rand(.4,.8),c=pick([['#ff60a0','#ffe0f0'],['#40ffa0','#d0ffe0'],['#a060ff','#ffd0ff'],['#ff9040','#fff0a0']]);anBase.push({x,y,z,sx:r,sy:h,c:C(c[0]).multiplyScalar(.6)});
   for(let k=0;k<30;k++){const a=k/30*6.283+rand(-.1,.1),rr=r*rand(.3,.9),phi=rand(.2,.9)*(rr/r);const dir=V(Math.cos(a)*Math.sin(phi),Math.cos(phi),Math.sin(a)*Math.sin(phi));anTen.push({x:x+Math.cos(a)*rr,y:y+h,z:z+Math.sin(a)*rr,sx:rand(.05,.08),sy:rand(.5,.95),q:new T.Quaternion().setFromUnitVectors(V(0,1,0),dir),c:C(c[1])})}
   if(ri%3===0)clowns.push(V(x,y+h+.5,z));tips.push([x,y+h+.3,z,.3,.3,.3,1.4])}
  for(let i=0;i<30;i++){const[x,z]=P2();grass.push({x,y:uwH(x,z)-.05,z,sx:rand(.8,1.6),sy:rand(.6,1.8),ry:R()*6,c:C(pick(['#3a9a5a','#2a8a7a','#5aaa4a']))})}
  for(let i=0;i<5;i++){const[x,z]=P2();stars.push({x,y:uwH(x,z)+.02,z,sx:rand(.25,.55),ry:R()*6,c:C(pick(['#ff6a3a','#c040ff','#ff3a5a','#ffb030','#40c0ff']))})}
  if(ri%3===1){const[x,z]=P2();clams.push(V(x,uwH(x,z),z))}});
 for(let i=0;i<14;i++){const a=R()*6.28,r=rand(40,80),cx=Math.cos(a)*r,cz=Math.sin(a)*r;for(let k=0;k<22;k++){const x=cx+rand(-7,7),z=cz+rand(-7,7);kelp.push({x,y:uwH(x,z)-.2,z,sx:rand(.6,1.1),sy:rand(9,19),sz:rand(.6,1.1),ry:R()*6.28,c:C(pick(['#5a8a2a','#7a9a3a','#4a7a3a','#8aa040']))})}}
 S.add(new T.Mesh(merge(cg),caustify(new T.MeshLambertMaterial({vertexColors:true,emissive:C('#1a0820')}),'coral',.22)));
 {const g=new T.CylinderGeometry(1,.75,1,10,1,true);g.translate(0,.5,0);inst(g,caustify(new T.MeshLambertMaterial({side:T.DoubleSide,emissive:C('#1a0a20')}),'tube',.2),tubes,0,S)}
 {const fanTex=ctex(128,128,(x,w,h)=>{x.strokeStyle='#fff';x.lineCap='round';const b=(X,Y,a,L,d)=>{const X2=X+Math.cos(a)*L,Y2=Y-Math.sin(a)*L;x.lineWidth=d*1.1+.6;x.beginPath();x.moveTo(X,Y);x.lineTo(X2,Y2);x.stroke();if(d>0){b(X2,Y2,a+rand(.2,.5),L*.78,d-1);b(X2,Y2,a-rand(.2,.5),L*.78,d-1)}};b(w/2,h,Math.PI/2,30,6);
   x.globalAlpha=.5;x.lineWidth=.8;for(let i=0;i<40;i++){x.beginPath();const yy=R()*h*.9;x.moveTo(rand(10,40),yy);x.lineTo(rand(88,118),yy+rand(-10,10));x.stroke()}});
  const g=new T.PlaneGeometry(1,1);g.translate(0,.5,0);inst(g,sway(new T.MeshLambertMaterial({map:fanTex,alphaTest:.4,side:T.DoubleSide,emissive:C('#2a0a2a')}),'fan',.06),fans,0,S)}
 {const g=new T.CylinderGeometry(1,1.2,1,12);g.translate(0,.5,0);inst(g,caustify(new T.MeshLambertMaterial({emissive:C('#200818')}),'anb',.2),anBase,0,S);
  const tg=new T.ConeGeometry(.5,1,5);tg.translate(0,.5,0);inst(tg,sway(new T.MeshLambertMaterial({emissive:C('#3a1030')}),'anTen',1.6),anTen,0,S)}
 {const pl=new T.PlaneGeometry(1,1,1,16);pl.translate(0,.5,0);const p=pl.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(.6+.4*Math.sin(p.getY(i)*Math.PI)));const kg=merge([pl,pl.clone().rotateY(Math.PI/2)],['position','normal','uv']);
  inst(kg,sway(new T.MeshLambertMaterial({side:T.DoubleSide,emissive:C('#0a1a08')}),'kelp',1.4),kelp,0,S)}
 {const g=new T.PlaneGeometry(.1,1,1,4);g.translate(0,.5,0);inst(merge([g,g.clone().rotateY(1.05),g.clone().rotateY(2.1)],['position','normal','uv']),sway(new T.MeshLambertMaterial({side:T.DoubleSide,emissive:C('#06180c')}),'sgrass',.35),grass,0,S)}
 }
 {const sh=new T.Shape();for(let i=0;i<=10;i++){const a=i/10*6.283+Math.PI/2,r=i%2?.4:1;if(i)sh.lineTo(Math.cos(a)*r,Math.sin(a)*r);else sh.moveTo(Math.cos(a)*r,Math.sin(a)*r)}
  const g=new T.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:true,bevelThickness:.07,bevelSize:.08,bevelSegments:2});g.rotateX(-Math.PI/2);inst(g,new T.MeshLambertMaterial({emissive:C('#200a0a')}),stars,0,S)}
 // giant clams with glowing pearls
 const clamO=clams.map((p,i)=>{const g=new T.Group();g.position.copy(p);g.rotation.y=R()*6.28;S.add(g);const m=new T.MeshLambertMaterial({color:C(pick(['#7a5ab0','#4a8ab0','#a05a8a'])),emissive:C('#1a1030'),side:T.DoubleSide});
  g.add(mesh(new T.SphereGeometry(1,22,8,0,6.29,Math.PI/2,Math.PI/2),m,[0,.35,0],[1.1,.5,.85]));const lid=new T.Group();lid.position.set(0,.35,-.8);g.add(lid);lid.add(mesh(new T.SphereGeometry(1,22,8,0,6.29,0,Math.PI/2),m,[0,0,.8],[1.1,.5,.85]));
  g.add(mesh(sph,glowB(3,2.8,3.4),[0,.45,.1],[.22,.22,.22]));const pw=g.localToWorld(V(0,.5,.1));tips.push([pw.x,pw.y,pw.z,1,1,1.2,2.4]);
  if(i<3){const L=new T.PointLight(C('#e0d8ff'),2.2*LI,12,1.6);L.position.copy(pw);S.add(L)}tags.push([pw,['Giant clam','guarding a moon pearl'],8]);return{lid,ph:R()*6,pw}});
 points(tips,false,S,.03);
 // plankton
 {const pl=[];for(let i=0;i<2200;i++){const a=R()*6.28,r=Math.sqrt(R())*90,x=Math.cos(a)*r,z=Math.sin(a)*r,k=R();pl.push([x,rand(uwH(x,z)+.5,SURF-1),z,...(k<.6?[.3,1.4,1.2]:k<.8?[1.2,.5,1.6]:[1.4,1.2,.5]),.07])}points(pl,true,S,.03)}
 // bubbles
 const vents=clamO.map(c=>c.pw).concat([...Array(10)].map(()=>{const[x,z]=pick(reefs);const xx=x+rand(-6,6),zz=z+rand(-6,6);return V(xx,uwH(xx,zz),zz)}));
 const BN=260,bg=glowGeo(BN),bub=[];for(let i=0;i<BN;i++){const v=pick(vents);bub.push({p:V(v.x,rand(v.y,SURF),v.z),v,s:rand(1,2.4),w:R()*6});bg.attributes.aC.setXYZ(i,.35,.5,.65);bg.attributes.aS.setX(i,rand(.08,.22))}
 const bp=new T.Points(bg,glowMat(false,.03));bp.frustumCulled=false;S.add(bp);
 // fish schools
 const fishMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:C('#101018')});fishMat.customProgramCacheKey=()=>'fish';
 fishMat.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  float ph=instanceMatrix[3][0]*.9+instanceMatrix[3][2]*.7+instanceMatrix[3][1]*1.3;transformed.x+=sin(uT*13.+ph+position.z*7.)*.06*smoothstep(.1,-.5,position.z);`)};
 const mkFish=st=>{const b=new T.SphereGeometry(1,12,8);b.scale(.07,.16,.3);const tail=new T.BufferGeometry();tail.setAttribute('position',new T.Float32BufferAttribute([0,0,-.25,0,.15,-.5,0,-.15,-.5],3));tail.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));
  const fin=new T.BufferGeometry();fin.setAttribute('position',new T.Float32BufferAttribute([0,.12,.08,0,.24,-.12,0,.12,-.2],3));fin.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));
  const cf=(x,y,z,ny)=>{let v=.75+.35*ny;if(st&&(Math.abs(z-.12)<.035||Math.abs(z+.1)<.03))return tc.setRGB(1.6,1.6,1.6);if(Math.abs(x)>.04&&z>.17&&Math.abs(y-.03)<.03)return tc.setRGB(.05,.05,.05);return tc.setRGB(v,v,v)};
  return merge([colorize(b,cf),colorize(tail,cf),colorize(fin,cf)])};
 const fgeo=[mkFish(0),mkFish(1)];
 const schools=[];const sdef=[['blue tangs','#3a7aff',0,60,1],['butterflyfish','#ffd23a',0,50,.9],['clownfish','#ff7a20',1,0,.8],['anthias','#ff4aa0',0,80,.6],['chromis','#40e0c0',0,90,.55],['angelfish','#a060ff',1,30,1.2],['sergeant majors','#e0f060',1,45,.8]];
 sdef.forEach(([name,col,st,n,sc],si)=>{const cnt=name==='clownfish'?clowns.length*3:n;if(!cnt)return;const m=new T.InstancedMesh(fgeo[st],fishMat,cnt);m.frustumCulled=false;const cc=C(col);
  const fish=[];for(let i=0;i<cnt;i++){m.setColorAt(i,cc.clone().multiplyScalar(rand(.8,1.25)));fish.push({o:V(rand(-1,1),rand(-.6,.6),rand(-1,1)).multiplyScalar(rand(1,name==='clownfish'?.3:4.5)),d:V(),ph:R()*6,home:name==='clownfish'?clowns[Math.floor(i/3)]:null})}
  m.instanceColor.needsUpdate=true;S.add(m);schools.push({m,fish,name,sc,cen:V(),vel:V(),A:rand(25,55),B:rand(20,50),w:rand(.03,.06)*(R()<.5?-1:1),ph:R()*6,h:rand(3,12)})});
 // mantas
 const mg=new T.PlaneGeometry(1,.7,28,14);mg.rotateX(-Math.PI/2);{const p=mg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),ax=Math.abs(x)*2,prof=Math.max(.04,1-Math.pow(ax,1.6));p.setXYZ(i,x,.06*prof*(1-Math.pow(z/.35,2)),-Math.pow(ax,1.5)*.12+z*(.12+.88*prof))}mg.computeVertexNormals()}
 colorize(mg,(x,y,z)=>{const ax=Math.abs(x)*2;const k=sstep(.75,1,ax);return tc.setRGB(.08+k*.2,.12+k*.9,.2+k*1.1)});
 const mMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:C('#06101a')});mMat.customProgramCacheKey=()=>'manta';
 mMat.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  transformed.y+=sin(uT*1.3-abs(position.x)*3.)*pow(abs(position.x)*2.,1.6)*.14;`)};
 const mantas=[0,1].map(i=>{const g=new T.Group();g.rotation.order='YXZ';g.add(new T.Mesh(mg,mMat));[-1,1].forEach(s=>g.add(mesh(sph,lam('#1a2a40'),[s*.07,.01,.37],[.025,.012,.07])));g.add(new T.Mesh(limb(V(0,0,-.3),V(0,0,-.95),.012,.003,4,1),lam('#1a2a40')));
  g.scale.setScalar(rand(7,10));S.add(g);const mt={g,a:R()*6,r:rand(28,45),h:rand(6,12),sp:rand(.08,.11)*(i?1:-1)};tags.push([g.position,['Manta ray','gliding in slow circles'],32]);return mt});
 // jellies and dolphins
 const uj=[];for(let i=0;i<16;i++){const j=jellyMesh(rand(1,2.2),.03,S);j.p=V(rand(-70,70),rand(3,SURF-3),rand(-70,70));uj.push(j);tags.push([j.g.position,['Moon jelly','pulsing slowly upward'],14])}
 const udol=[0,1,2].map(i=>{const d=dolphinMesh(rand(3.4,4.4));S.add(d.g);d.pos=V(rand(-30,30),rand(5,12),rand(-30,30));d.vel=V(rand(-1,1),0,rand(-1,1)).setLength(5);d.a=R()*6;d.visit=rand(8,20);d.click=rand(1,4);tags.push([d.g.position,['Boto · '+['Rosa','Iara','Boto Velho'][i],'a pink river dolphin, curious about you'],22]);return d});
 schools.forEach(s=>tags.push([s.cen,['Reef fish',s.name==='clownfish'?'clownfish tucked in the anemones':'a school of '+s.name],16]));
 const tagsFn=look=>{tags.forEach(([p,txt,md])=>look(p.clone?p.clone():p,txt,md))};
 const q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),sc3=V(1,1,1);
 function update(dt,t){const pp=camera.position;
  schools.forEach(s=>{const a=t*s.w+s.ph;const c=V(Math.sin(a)*s.A,s.h+Math.sin(a*2.3)*2.5,Math.sin(a*1.7)*s.B);s.vel.subVectors(c,s.cen).divideScalar(Math.max(dt,1e-3));s.cen.copy(c);
   const sp=s.vel.length()||1;s.fish.forEach((f,i)=>{let base;if(f.home){base=tV2.copy(f.home).add(V(Math.sin(t*.8+f.ph)*.6,Math.sin(t*1.1+f.ph)*.3,Math.cos(t*.7+f.ph)*.6))}else base=tV2.copy(c).add(f.o).add(V(Math.sin(t*.9+f.ph)*.4,Math.sin(t*1.3+f.ph)*.25,Math.cos(t*.8+f.ph)*.4));
    const dx=base.x+f.d.x-pp.x,dy=base.y+f.d.y-pp.y,dz=base.z+f.d.z-pp.z,dd=Math.hypot(dx,dy,dz);if(dd<3.5)f.d.add(V(dx,dy,dz).multiplyScalar(dt*5/Math.max(dd,.3)));f.d.multiplyScalar(Math.exp(-dt*.5));base.add(f.d);
    let vx=s.vel.x,vy=s.vel.y,vz=s.vel.z;if(f.home){vx=Math.cos(t*.8+f.ph);vz=-Math.sin(t*.7+f.ph);vy=0}
    e.set(-Math.atan2(vy,Math.hypot(vx,vz))*.6,Math.atan2(vx,vz)+Math.sin(t*2+f.ph)*.15,0);q.setFromEuler(e);sc3.setScalar(s.sc);dummy.matrix.compose(base,q,sc3);s.m.setMatrixAt(i,dummy.matrix)});s.m.instanceMatrix.needsUpdate=true});
  mantas.forEach(m=>{m.a+=dt*m.sp;const x=Math.cos(m.a)*m.r,z=Math.sin(m.a)*m.r,y=m.h+Math.sin(m.a*2)*2;m.g.position.set(x,y,z);m.g.rotation.y=Math.atan2(-Math.sin(m.a)*Math.sign(m.sp),Math.cos(m.a)*Math.sign(m.sp));m.g.rotation.z=.25*Math.sign(m.sp);m.g.rotation.x=-Math.cos(m.a*2)*.1});
  uj.forEach(j=>{const tt=t+j.ph,p=Math.sin(tt*1.4);j.p.y+=dt*(.25+Math.max(0,p)*.4);if(j.p.y>SURF-1){j.p.y=uwH(j.p.x,j.p.z)+2}j.g.position.set(j.p.x+Math.sin(tt*.1)*2,j.p.y,j.p.z+Math.cos(tt*.08)*2);j.bell.scale.set(1+p*.12,1-p*.15,1+p*.12)});
  udol.forEach(d=>{d.a+=dt*.15;d.visit-=dt;let tg;if(d.visit<0&&d.visit>-7)tg=V(pp.x+Math.cos(t+d.a)*4,pp.y+Math.sin(t*.7)*1.5,pp.z+Math.sin(t+d.a)*4);else{if(d.visit<-7)d.visit=rand(15,35);tg=V(Math.cos(d.a)*35,8+Math.sin(d.a*3)*4,Math.sin(d.a*1.3)*35)}
   const des=tg.sub(d.pos).setLength(6);d.vel.lerp(des,1-Math.exp(-dt*.8));d.pos.addScaledVector(d.vel,dt);d.pos.y=clamp(d.pos.y,uwH(d.pos.x,d.pos.z)+2,SURF-2);
   d.g.position.copy(d.pos);d.g.rotation.y=Math.atan2(d.vel.x,d.vel.z);d.g.rotation.x=-Math.atan2(d.vel.y,Math.hypot(d.vel.x,d.vel.z))+Math.sin(t*4+d.a)*.05;d.fl.rotation.x=Math.sin(t*5+d.a)*.45;
   d.click-=dt;const dist=d.pos.distanceTo(pp);if(d.click<0){d.click=rand(1.5,5);if(soundOn&&dist<25)clicks(panOf(d.pos),.03*Math.exp(-dist/10))}});
  clamO.forEach(c=>c.lid.rotation.x=-(.25+.3*(.5+.5*Math.sin(t*.4+c.ph))));
  const A=bg.attributes;bub.forEach((b,i)=>{b.p.y+=b.s*dt;b.p.x+=Math.sin(t*3+b.w)*.01;if(b.p.y>SURF){b.p.set(b.v.x+rand(-.3,.3),b.v.y+.3,b.v.z+rand(-.3,.3))}A.position.setXYZ(i,b.p.x,b.p.y,b.p.z)});A.position.needsUpdate=true}
 return{S,update,tags:tagsFn}}
function swim(dt,t){const fast=keys.ShiftLeft||keys.ShiftRight,sp=fast?5.5:2.4;
 let mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-jv.y,mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+jv.x,my=(keys.Space?1:0)-(keys.KeyC||keys.ControlLeft?1:0);
 const cp=Math.cos(pitch),fx=-Math.sin(yaw)*cp,fy=Math.sin(pitch),fz=-Math.cos(yaw)*cp,k=1-Math.exp(-dt*2.5);
 U.vx=lerp(U.vx,(fx*mz+Math.cos(yaw)*mx)*sp,k);U.vy=lerp(U.vy,(fy*mz+my*.8)*sp,k);U.vz=lerp(U.vz,(fz*mz-Math.sin(yaw)*mx)*sp,k);
 U.x+=U.vx*dt;U.y+=U.vy*dt;U.z+=U.vz*dt;const r=Math.hypot(U.x,U.z);if(r>100){U.x*=100/r;U.z*=100/r}U.y=Math.max(U.y,uwH(U.x,U.z)+.7);
 if(U.y>SURF-1.2&&!fading)surface();
 camera.position.set(U.x,U.y+Math.sin(t*.8)*.08,U.z)}

// loop
const vc=new T.PerspectiveCamera(),clip=new T.Plane(V(0,1,0),-WY+.02),fw=new T.Vector3(),up=new T.Vector3();
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
let last=performance.now(),frame=0;
function step(dt){uT.value+=dt;const t=uT.value;frame++;
 if(mode==='uw'){swim(dt,t);camera.rotation.set(pitch,yaw,Math.sin(t*.5)*.02);camera.updateMatrixWorld();UW.update(dt,t);updTag(dt);setAct();
  renderer.setRenderTarget(rtMain);renderer.render(UW.S,camera);compM.uniforms.uUW.value=1}
 else{diveCool-=dt;
 if(started){const crouch=keys.KeyC||keys.ControlLeft||keys.ControlRight;const run=(keys.ShiftLeft||keys.ShiftRight)&&!crouch;const wet=H(P.x,P.z)<WY;const sp=(run?6:2.6)*(wet?.55:1)*(crouch?.45:1);P.eye=lerp(P.eye,crouch?CROUCH:EYE,1-Math.exp(-dt*10));
  let mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+jv.x,mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||(keys.ArrowDown&&!inWater())?1:0)-jv.y;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw),k=1-Math.exp(-dt*8);P.vx=lerp(P.vx,(fx*mz+Math.cos(yaw)*mx)*sp,k);P.vz=lerp(P.vz,(fz*mz-Math.sin(yaw)*mx)*sp,k);
  P.x+=P.vx*dt;P.z+=P.vz*dt;collide(P,.3);const fl=Math.max(H(P.x,P.z),WY-.35);
  if(keys.Space&&P.ground&&!crouch){P.vy=3.6;P.ground=false}P.vy-=11*dt;P.y+=P.vy*dt;if(P.y<=fl){P.y=fl;P.vy=0;P.ground=true}
  const v=Math.hypot(P.vx,P.vz);P.bob+=dt*v*3.2;camera.position.set(P.x,P.y+P.eye+Math.sin(P.bob)*.025*Math.min(v,1),P.z);
  if(wet&&v>.5&&Math.sin(P.bob*.5)>.97)ripple(P.x,P.z,.35);
  if(waterG)waterG.gain.value=.06+.5*Math.exp(-Math.abs(P.x-rx(P.z))/8)}
 else{camera.position.set(P.x+Math.sin(t*.15)*.4,P.y+EYE+.1,P.z);yaw+=Math.sin(t*.2)*.0006}
 camera.rotation.set(pitch,yaw,0);camera.updateMatrixWorld();
 dk=0;updGoblins(dt,t);updFairies(dt,t);updFae(dt,t);updBotos(dt,t);updSplash(dt);updSmall(dt,t);
 for(let i=dk;i<dynN;i++)DA.aS.setX(i,0);DA.position.needsUpdate=DA.aC.needsUpdate=DA.aS.needsUpdate=true;
 if(started){updTag(dt);setAct()}
 if(frame%15===1)assignLights();pool.forEach((L,i)=>{const a=poolA[i];if(!a){L.intensity=0;return}L.position.copy(a.p);L.distance=a.r;L.intensity=a.i*LI;L.color.copy(a.c)});
 const cp=camera.position;fw.set(0,0,-1).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion);
 vc.position.set(cp.x,2*WY-cp.y,cp.z);vc.up.set(up.x,-up.y,up.z);vc.lookAt(cp.x+fw.x,2*WY-(cp.y+fw.y),cp.z+fw.z);vc.updateMatrixWorld();vc.projectionMatrix.copy(camera.projectionMatrix);
 texM.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
 if(frame%(Q==='high'?2:3)===0||frame<3){water.visible=false;sky.position.copy(vc.position);renderer.clippingPlanes=[clip];uS.value*=.5;renderer.setRenderTarget(rtRefl);renderer.render(scene,vc);uS.value*=2;renderer.clippingPlanes=[];water.visible=true}
 sky.position.copy(cp);renderer.setRenderTarget(rtMain);renderer.render(scene,camera);compM.uniforms.uUW.value=0}
 brightM.uniforms.t.value=rtMain.texture;pass(brightM,blurs[0][0]);
 blurs.forEach((p,i)=>{const src=i?blurs[i-1][0]:blurs[0][0];blurM.uniforms.t.value=src.texture;blurM.uniforms.dir.value.set(1/p[1].width,0);pass(blurM,p[1]);blurM.uniforms.t.value=p[1].texture;blurM.uniforms.dir.value.set(0,1/p[0].height);pass(blurM,p[0])});
 {const mp=tmpV.copy(camera.position).addScaledVector(MOONDIR,500).project(camera);const front=mp.z<1&&mode!=='uw';
  rayM.uniforms.uM.value.set(mp.x*.5+.5,mp.y*.5+.5);rayM.uniforms.uOn.value=front&&Q==='high'?clamp(1.6-Math.hypot(mp.x,mp.y)*.6,0,1):0;pass(rayM,rtRay)}
 pass(compM,null)}
function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;step(dt)}
setQuality(Q,false);
// test hooks: ?shot freezes the clock so frames can be stepped one at a time
if(location.search.includes('shot')){started=true;intro.classList.add('off');window.__h={step,P,U,set:(x,z,yw,pt)=>{P.x=x;P.z=z;P.y=H(x,z);yaw=yw;pitch=pt},dive:()=>{if(!UW)UW=buildUW();mode='uw';U.x=0;U.y=9;U.z=62;yaw=0;pitch=-.12},uwSet:(x,y,z,yw,pt)=>{U.x=x;U.y=y;U.z=z;yaw=yw;pitch=pt},pts:{DANCE,COMM,STALLS,PLAZA,SX},rx,rw,H,botoShow:()=>{botos[0].t=0},mode:()=>mode,scene,camera,renderer,rtMain,rtRefl,vc,pool,pass,M:{brightM,blurM,rayM,compM},rt:{blurs,rtRay},Q:()=>Q,setQuality,thinable};window.__ready=1}
else requestAnimationFrame(loop);
setHud();
}
}
