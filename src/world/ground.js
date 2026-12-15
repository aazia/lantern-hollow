// The ground: painted terrain mesh and moss texture.
// (Split from the single-file client in P2; behaviour unchanged.)
import { ctex } from '../render/materials.js';
import { renderer, scene } from '../render/renderer.js';
import { C, H, T, WY, fbm, inVillage, rw, rx, sstep } from './terrain.js';

let GW,GL,gg,groundTex,groundMat;
export function initGround1(){
// ground
GW=220;GL=480;
gg=new T.PlaneGeometry(GW,GL,200,440);gg.rotateX(-Math.PI/2);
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
groundTex=ctex(512,512,(x,w,h)=>{let sd=11;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
 x.fillStyle='rgb(200,200,200)';x.fillRect(0,0,w,h);
 const dab=(X,Y,rx,ry,a,col)=>{for(const ox of[-w,0,w])for(const oy of[-h,0,h]){x.fillStyle=col;x.beginPath();x.ellipse(X+ox,Y+oy,rx,ry,a,0,7);x.fill()}};
 for(let i=0;i<900;i++){const v=140+r()*130|0,g=v+(r()*30|0);dab(r()*w,r()*h,6+r()*22,3+r()*9,r()*3,`rgba(${v-20},${g},${v-30},${.12+r()*.2})`)}
 for(let i=0;i<260;i++){const X=r()*w,Y=r()*h,R0=4+r()*10;for(let k=0;k<7;k++)dab(X+(r()-.5)*R0*1.6,Y+(r()-.5)*R0*1.6,R0*(.3+r()*.4),R0*(.3+r()*.4),0,`rgba(${255},${255},${235},${.08+r()*.1})`);dab(X+R0*.3,Y+R0*.4,R0*.9,R0*.5,0,'rgba(40,50,60,.16)')}
 for(let i=0;i<1400;i++){x.strokeStyle=`rgba(${r()<.5?60:255},${r()<.5?80:255},${r()<.5?70:230},${r()*.12})`;x.lineWidth=1+r()*1.5;const X=r()*w,Y=r()*h,a=r()*6.28,L=3+r()*7;x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*L,Y+Math.sin(a)*L);x.stroke()}},true);
groundTex.repeat.set(GW/5,GL/5);groundTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
groundMat=new T.MeshPhongMaterial({vertexColors:true,map:groundTex,color:new T.Color(1.25,1.25,1.25),shininess:4,specular:0x050505});
scene.add(new T.Mesh(gg,groundMat));
}
export { GW, GL };
