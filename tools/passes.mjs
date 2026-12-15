// Times each render pass on the GPU (main, reflection, bloom, god rays, composite): node tools/passes.mjs
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(path.resolve('index.html')).href + '?shot');
await p.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
const r = await p.evaluate(() => { const h=__h,R=h.renderer,gl=R.getContext(),px=new Uint8Array(4);
  for(let i=0;i<30;i++)h.step(1/60);
  const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  const time=(f,n=40)=>{f();sync();const a=performance.now();for(let i=0;i<n;i++){f();sync()}return +((performance.now()-a)/n).toFixed(2)};
  const o={};
  o.full=time(()=>h.step(1/60));
  o.main=time(()=>{R.setRenderTarget(h.rtMain);R.render(h.scene,h.camera)});
  o.refl=time(()=>{R.setRenderTarget(h.rtRefl);R.render(h.scene,h.vc)});
  o.calls=R.info.render.calls;o.tris=R.info.render.triangles;
  const ints=h.pool.map(L=>L.intensity);h.pool.forEach(L=>L.visible=false);
  o.mainNoPointLights=time(()=>{R.setRenderTarget(h.rtMain);R.render(h.scene,h.camera)});h.pool.forEach(L=>L.visible=true);
  // depth-only cost proxy: override material
  const dm=new THREE.MeshBasicMaterial();h.scene.overrideMaterial=dm;o.mainBasic=time(()=>{R.setRenderTarget(h.rtMain);R.render(h.scene,h.camera)});h.scene.overrideMaterial=null;
  o.cpuStepNoRender=(()=>{const orig=R.render;R.render=()=>{};const a=performance.now();for(let i=0;i<40;i++)h.step(1/60);R.render=orig;return +((performance.now()-a)/40).toFixed(2)})();
  o.bright=time(()=>h.pass(h.M.brightM,h.rt.blurs[0][0]));
  o.blur=time(()=>h.pass(h.M.blurM,h.rt.blurs[0][1]));
  o.ray=time(()=>h.pass(h.M.rayM,h.rt.rtRay));
  o.comp=time(()=>h.pass(h.M.compM,null));
  o.size=[h.rtMain.width,h.rtMain.height];
  return o});
console.log(JSON.stringify(r)); await b.close();
