// The live settler preview (settler-creation.md §2, §14): its own small canvas and scene, so the heavy world isn't
// redrawn on every slider tick. The settler is visuals' biped, rebuilt shortly after each change (morphs are baked
// when the body is merged), idling and turning slowly beside faint figures for scale: a 1.0 settler, a goblin
// (0.85) and Hank (1.3). Dusk or daylight; the turntable stops under reduced motion.
import * as THREE from 'three';
import { buildPerson, SETTLER } from '../../player/biped.ts';
import type { BuiltCreature } from '../../creatures/assemble.js';
import { toGenome, type Look } from './look.ts';

export interface SettlerPreview {
  readonly el: HTMLCanvasElement;
  show(look: Look): void;
  light(mode: 'dusk' | 'day'): void;
  spin(on: boolean): void;
  dispose(): void;
  state(): { builds: number; building: boolean; spinning: boolean; light: 'dusk' | 'day' };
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
  const ghost = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.05, depthWrite: false });
  for (const [h, x] of [
    [1.0, -0.75],
    [0.85, 0.7],
    [1.3, 1.15],
  ] as const) {
    const r = 0.16 * h;
    const fig = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - 2 * r, 4, 12), ghost);
    fig.position.set(x, h / 2, -0.35);
    scene.add(fig);
  }

  const turn = new THREE.Group();
  scene.add(turn);
  let body: BuiltCreature | null = null;
  let spinning = true;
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
    if (spinning) turn.rotation.y += dt * 0.4;
    body?.mixer.update(dt);
    draw();
  };
  if (live) raf = requestAnimationFrame(frame);

  const preview: SettlerPreview = {
    el,
    show(look) {
      clearTimeout(timer);
      const mine = ++gen;
      building = true;
      timer = setTimeout(() => {
        buildPerson(toGenome(look, presetParts))
          .then((b) => {
            if (mine !== gen) return; // a newer change is on its way
            turn.clear();
            turn.add(b.object);
            body = b;
            b.play('idle');
            builds++;
            building = false;
            if (!live) draw();
          })
          .catch(() => {
            if (mine === gen) building = false;
          });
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
    spin(on) {
      spinning = on;
    },
    dispose() {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      renderer.dispose();
      el.remove();
    },
    state: () => ({ builds, building, spinning, light: mode }),
  };
  preview.light('dusk');
  return preview;
}
