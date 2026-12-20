// The live creation preview (settler-creation.md §2, §14): its own small canvas and scene, so the heavy world isn't
// redrawn on every change. It shows the settler (visuals' biped, beside faint figures for scale: a 1.0 settler, a
// goblin (0.85) and Hank (1.3)) or, on the tent screen, the real tent in the chosen shape and canvas. Drag to turn it;
// nothing turns on its own. Dusk or daylight.
import * as THREE from 'three';
import { buildPerson, SETTLER } from '../../player/biped.ts';
import { tentKit } from '../../player/camps.ts';
import { buildTent } from '../../world/tents.ts';
import type { BuiltCreature } from '../../creatures/assemble.js';
import { toGenome, type Look } from './look.ts';

export interface SettlerPreview {
  readonly el: HTMLCanvasElement;
  show(look: Look, view?: 'settler' | 'tent'): void;
  light(mode: 'dusk' | 'day'): void;
  dispose(): void;
  state(): { builds: number; building: boolean; view: 'settler' | 'tent'; angle: number; light: 'dusk' | 'day' };
}

const REBUILD_MS = 120;
const presetParts = (SETTLER.parts as { type: string }[] | undefined) ?? [];

export function createPreview(): SettlerPreview {
  const el = document.createElement('canvas');
  el.className = 'creation-preview';
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  camera.position.set(0, 0.95, 4.2);
  camera.lookAt(0, 0.55, 0);

  const hemi = new THREE.HemisphereLight(0x5ab8c8, 0x1a2a2a, 1.2);
  const key = new THREE.DirectionalLight(0xffb070, 2.4);
  key.position.set(1.5, 2.5, 2);
  const rim = new THREE.DirectionalLight(0x8a7aff, 1.2);
  rim.position.set(-2, 1.5, -2);
  scene.add(hemi, key, rim);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 48),
    new THREE.MeshLambertMaterial({ color: 0x0f2019 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // faint figures for scale (§2): a 1.0 settler, a goblin (0.85), Hank (1.3)
  const scale = new THREE.Group();
  scene.add(scale);
  const ghost = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.05, depthWrite: false });
  for (const [h, x] of [
    [1.0, -0.75],
    [0.85, 0.7],
    [1.3, 1.15],
  ] as const) {
    const r = 0.16 * h;
    const fig = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - 2 * r, 4, 12), ghost);
    fig.position.set(x, h / 2, -0.35);
    scale.add(fig);
  }

  const turn = new THREE.Group();
  scene.add(turn);
  let body: BuiltCreature | null = null;
  let view: 'settler' | 'tent' = 'settler';
  let mode: 'dusk' | 'day' = 'dusk';
  let builds = 0;
  let gen = 0;
  let building = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let raf = 0;
  let last = performance.now();

  const fit = () => {
    const w = el.clientWidth || 400,
      h = el.clientHeight || 400;
    if (el.width !== Math.round(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  // ?shot (tests) draws only when something changes, like the game itself: no continuous loop
  const live = !location.search.includes('shot');
  const draw = () => {
    fit();
    renderer.render(scene, camera);
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    body?.mixer.update(dt);
    draw();
  };
  if (live) raf = requestAnimationFrame(frame);

  // drag to turn what's shown
  let from: number | null = null;
  el.addEventListener('pointerdown', (e) => {
    from = e.clientX;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (from === null) return;
    turn.rotation.y += (e.clientX - from) * 0.01;
    from = e.clientX;
    if (!live) draw();
  });
  const drop = () => (from = null);
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);

  /** Stand the camera back for a tent, which is bigger than a settler. */
  const frameFor = (v: 'settler' | 'tent') => {
    scale.visible = ground.visible = v === 'settler';
    camera.position.set(0, v === 'tent' ? 1.5 : 0.95, v === 'tent' ? 5.6 : 4.2);
    camera.lookAt(0, v === 'tent' ? 0.5 : 0.55, 0);
  };

  let shown = '';
  const preview: SettlerPreview = {
    el,
    show(look, v = 'settler') {
      // only what changes the picture rebuilds it (a cursor size or a skipped screen doesn't)
      const want = JSON.stringify(v === 'tent' ? look.tent : [toGenome(look, presetParts)]) + v;
      if (want === shown) return;
      shown = want;
      clearTimeout(timer);
      const mine = ++gen;
      building = true;
      const put = (object: THREE.Object3D, b: BuiltCreature | null) => {
        if (view !== v) turn.rotation.y = v === 'tent' ? -0.5 : 0;
        view = v;
        frameFor(v);
        turn.clear();
        turn.add(object);
        body = b;
        b?.play('idle');
        builds++;
        building = false;
        if (!live) draw();
      };
      const failed = () => {
        if (mine === gen) building = false;
      };
      timer = setTimeout(() => {
        if (v === 'tent')
          tentKit()
            .then((kit) => {
              if (mine !== gen) return; // a newer change is on its way
              if (!kit) return failed();
              put(buildTent(kit, look.tent, { lit: true }), null);
            })
            .catch(failed);
        else
          buildPerson(toGenome(look, presetParts))
            .then((b) => {
              if (mine === gen) put(b.object, b);
            })
            .catch(failed);
      }, REBUILD_MS);
    },
    light(m) {
      mode = m;
      const day = m === 'day';
      hemi.color.set(day ? 0xdfefff : 0x5ab8c8);
      hemi.groundColor.set(day ? 0x6a7a5a : 0x1a2a2a);
      hemi.intensity = day ? 1.8 : 1.2;
      key.color.set(day ? 0xfff4e0 : 0xffb070);
      rim.intensity = day ? 0.4 : 1.2;
      el.dataset.light = m;
      if (!live) draw();
    },
    dispose() {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      renderer.dispose();
      el.remove();
    },
    state: () => ({ builds, building, view, angle: turn.rotation.y, light: mode }),
  };
  preview.light('dusk');
  return preview;
}
