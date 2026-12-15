// Painted canvas textures (gills, vines, ferns, wings, moths) and the glowing orb material.
// (Split from the single-file client in P2; behaviour unchanged.)
import { ACC, R, T } from '../world/terrain.js';
import { ctex } from './materials.js';
import { uT } from './renderer.js';

let gillTex,vineTex,fernTex,wingTex,mothTex,wingMatF,orbMat;
export function initTextures1(){
// textures
gillTex=ctex(512,128,(x,w,h)=>{let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;// own random: keeps the world layout seed untouched
const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffd8c0');g.addColorStop(.3,'#ff9a78');g.addColorStop(.7,'#e0604a');g.addColorStop(1,'#401018');x.fillStyle=g;x.fillRect(0,0,w,h);
 for(let i=0;i<64;i++){const X=i*8+R()*2,wd=2+R()*1.5;const lg=x.createLinearGradient(X-wd,0,X+wd*2,0);lg.addColorStop(0,'rgba(70,12,20,0)');lg.addColorStop(.5,'rgba(70,12,20,.6)');lg.addColorStop(1,'rgba(70,12,20,0)');x.fillStyle=lg;x.fillRect(X-wd,0,wd*3,h);
  x.fillStyle='rgba(255,225,205,.28)';x.fillRect(X+4,h*.05,1.2,h*.85)}
 for(let i=0;i<500;i++){x.fillStyle=`rgba(255,${200+R()*40|0},${170+R()*40|0},${R()*.12})`;x.fillRect(R()*w,R()*h,1+R()*2,1+R()*5)}},true);
gillTex.repeat.set(3,1);for(let i=0;i<32;i++)R();
vineTex=ctex(64,256,(x,w,h)=>{for(let i=0;i<300;i++){const y=R()*h,sp=5+(y/h)*16;x.fillStyle=`hsl(${90+R()*35},${40+R()*25}%,${14+R()*30}%)`;x.beginPath();x.ellipse(w/2+(R()-.5)*2*sp,y,2+R()*3,4+R()*5,R()*3,0,7);x.fill()}});
fernTex=ctex(64,256,(x,w,h)=>{x.strokeStyle='#3a6a28';x.lineWidth=3;x.beginPath();x.moveTo(w/2,h);x.lineTo(w/2,6);x.stroke();
 for(let y=10;y<h-8;y+=6){const L=Math.sin(Math.PI*(1-y/h)*.95+.1)*28;x.fillStyle=`hsl(${100+R()*20},50%,${26+R()*16}%)`;[-1,1].forEach(s=>{x.beginPath();x.ellipse(w/2+s*L/2,y+2,L/2,3,s*.35,0,7);x.fill()})}});
wingTex=ctex(64,128,(x,w,h)=>{const g=x.createRadialGradient(4,h*.75,2,4,h*.6,h*.75);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.5,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.ellipse(w*.45,h*.5,w*.44,h*.48,.25,0,7);x.fill();
 x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1;for(let i=0;i<5;i++){x.beginPath();x.moveTo(4,h*.8);x.quadraticCurveTo(w*.3,h*(.6-i*.1),w*(.5+i*.08),h*(.1+i*.12));x.stroke()}});
mothTex=ctex(128,128,(x,w,h)=>{x.fillStyle='rgba(190,255,205,.95)';x.beginPath();x.moveTo(0,h*.42);x.quadraticCurveTo(w*.6,h*.02,w*.97,h*.22);x.quadraticCurveTo(w*.8,h*.5,w*.38,h*.52);x.quadraticCurveTo(w*.62,h*.72,w*.55,h*.99);x.quadraticCurveTo(w*.28,h*.75,0,h*.56);x.fill();
 x.fillStyle='rgba(255,220,120,.95)';x.beginPath();x.arc(w*.45,h*.3,8,0,7);x.fill();x.fillStyle='rgba(130,60,170,.95)';x.beginPath();x.arc(w*.45,h*.3,4,0,7);x.fill();
 x.fillStyle='rgba(255,200,120,.9)';x.beginPath();x.arc(w*.33,h*.62,5,0,7);x.fill();
 x.strokeStyle='rgba(255,150,210,.95)';x.lineWidth=3;x.beginPath();x.moveTo(0,h*.42);x.quadraticCurveTo(w*.6,h*.02,w*.97,h*.22);x.stroke()});
wingMatF=()=>new T.ShaderMaterial({uniforms:{uT,tW:{value:wingTex},uH:{value:R()}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tW;uniform float uT,uH;varying vec2 vU;${ACC}void main(){float a=texture2D(tW,vU).a;vec3 c=acc(uH+vU.y*.8+vU.x*.4+uT*.08);gl_FragColor=vec4(c*a*.85,1.);}`});
// iridescent glowing orbs (instanced or single)
orbMat=(fd=.02)=>new T.ShaderMaterial({uniforms:{uT},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec3 vN,vV,vI;void main(){mat4 im=mat4(1.);
 #ifdef USE_INSTANCING
 im=instanceMatrix;
 #endif
 mat4 mm=modelMatrix*im;vec4 w=mm*vec4(position,1.);vI=mm[3].xyz;vN=normalize(mat3(mm)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT;varying vec3 vN,vV,vI;${ACC}void main(){float d=length(vV);float f=1.-abs(dot(vV/d,normalize(vN)));vec3 c=acc(vI.x*.05+vI.z*.03+uT*.1+f*.6);
 float a=(pow(f,2.)*1.5+.22)*(.8+.2*sin(uT*2.+vI.y*3.));gl_FragColor=vec4(c*a*exp(-pow(d*${fd},2.)),1.);}`});
}
export { gillTex, vineTex, fernTex, wingTex, mothTex, wingMatF, orbMat };
