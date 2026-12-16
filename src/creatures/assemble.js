// Creatures: genome JSON -> a living, animated creature (assets §18.3a). The genome is
// sanitised (src/creatures/schema.js), turned into an assembly spec, and built by the shared
// assembly core (src/assembly), which characters use too. No new model files for new species.
import { loadKit, san, assemble } from '../assembly/index.js';
import * as THREE from 'three';
import { bodyMaterial, layerMaterial, partMaterial, addNick, addIris } from '../assembly/materials.js';
import { sanitizeGenome, expressGenes } from './schema.js';

export { loadKit };

/** The assembly spec for a sanitised genome. */
export function creatureSpec(g, inst = null) {
  const coatOf = (top) => g.coats.find((c) => san('coat:' + c.type) === top.name);
  const layerOf = (top) => g.layers.find((l) => san('layer:' + l.type) === top.name);
  // people: clothes and hair are layers too, coloured from the cloth palette (or their own hex)
  const worn = [...(g.clothes || []).map((c) => [san('cloth:' + c.type), g.cloth[c.colour] || c.colour]),
    ...(g.hair ? [[san('hair:' + g.hair.type), g.hair.colour]] : [])];
  const wornColour = Object.fromEntries(worn);
  // one material per slot, texture and colour for the whole creature (not one per mesh)
  const mats = new Map();
  // a halved animal (colour forms): its left wing pieces take the other side's colour
  const half = inst?.split ? { ...g, palette: { ...g.palette, back: inst.split.back, wing: inst.split.back } } : null;
  const shared = (src, own, side) => {
    const h = half && side === 'L' && /^slot:wing/.test(src.name || '');
    const k = `${src.name}|${src.map?.uuid ?? ''}|${own ?? ''}|${h ? 'half' : ''}`;
    if (!mats.has(k)) mats.set(k, partMaterial(src, h ? half : g, own));
    return mats.get(k);
  };
  return {
    morphs: g.morphs,
    keep: [...g.coats.map((c) => san('coat:' + c.type)), ...g.layers.map((l) => san('layer:' + l.type)), ...worn.map(([n]) => n)],
    material(o, top) {
      if (top.name === 'bodyskin' || o.name === 'bodyskin') {
        const uv = o.geometry.getAttribute('uv1');  // the kit's "mouth" UV set (people)
        if (uv) o.geometry.setAttribute('mouthUv', uv);
        return bodyMaterial(o.material, inst ? { ...g, seed: inst.seed, split: inst.split, bellyMarks: inst.bellyMarks } : g, { mouth: !!uv });
      }
      if (wornColour[top.name]) return layerMaterial(o.material, wornColour[top.name]);
      const coat = coatOf(top), layer = layerOf(top), spec = coat || layer || {};
      const colour = coat ? (g.palette.coat || g.palette.back) : layer?.type === 'teeth' ? '#ece4d8' : g.palette.accent;
      const patches = coat && g.pattern.type === 'patches' ? { colour: g.palette.pattern, contrast: g.pattern.contrast, scale: g.pattern.scale, seed: inst?.seed ?? 0 } : null;
      return layerMaterial(o.material, colour, { density: spec.density ?? 1, length: spec.length ?? 1, regionMin: spec.regionMin ?? -1, under: coat ? g.palette.belly : null, patches });
    },
    parts: [...g.parts, ...(g.keepsakes || [])].map((p) => ({ ...p, material: (src, glow, side) => shared(src, p.colour, side) })),
    // people: merge into few draw calls (morphs are fixed per person); creatures stay as built
    ...(g.clothes ? { merge: { worn: wornColour, wornMaterial: (o) => layerMaterial(o.material, '#ffffff') } } : {}),
    size: g.size,
    speed: g.anim.speed / Math.sqrt(Math.max(.2, g.size / 1.75)),
  };
}

/** Build a creature (or a person: plan biped) from a genome. opts.dna: one individual (creature
 *  DNA, survival.md §16.4): its genes shape colour, size and parts through expressGenes; a missing
 *  part is simply not attached, a damaged one gets a ragged nick, an odd eye its own colour.
 *  Returns { object, mixer, clips, play(name), expression(name), showPart(type, on), genome, instance, glowMeshes }. */
export async function buildCreature(genomeIn, loader, opts = {}) {
  let g = sanitizeGenome(genomeIn), instance = null;
  if (opts.dna) ({ genome: g, instance } = expressGenes(g, opts.dna, opts.now ? { now: opts.now } : {}));
  const kit = await loadKit(g.plan, loader, opts.base);
  const spec = creatureSpec(g, instance);
  const miss = instance?.missing;
  if (miss) spec.skip = (i, sname) => i === miss.part && (!miss.side || sname.endsWith(miss.side));
  if (opts.merge === false) delete spec.merge;  // for comparing (tools/sheet: &nomerge)
  const a = assemble(kit, spec);
  if (instance) applyInstance(a.object, instance);
  if (g.expression) a.expression(g.expression);
  return { object: a.object, mixer: a.mixer, clips: a.clips, play: a.play, expression: a.expression, showPart: a.showPart, genome: g, instance, glowMeshes: a.glowMeshes };
}

const BOX = new THREE.Box3(), V = new THREE.Vector3();
/** This mesh's own copy of a material, keeping its shader hooks (clone() drops functions). */
function own(was) { const m = was.clone(); m.onBeforeCompile = was.onBeforeCompile; m.customProgramCacheKey = was.customProgramCacheKey; return m; }
/** The per-individual touches that aren't in the genome: the nick and the odd eye. */
function applyInstance(object, inst) {
  object.traverse((o) => {
    const t = o.isMesh && o.userData.part; if (!t || t.glow) return;
    const dam = inst.damaged;
    if (dam && t.index === dam.part && (!dam.side || t.side === dam.side)) {
      // a tear into the part from a real point on its outline (the vertex furthest along a seeded
      // direction), deep enough to change the silhouette at play distance (Azia: "can't even see it")
      o.geometry.computeBoundingBox(); BOX.copy(o.geometry.boundingBox);
      const size = BOX.getSize(V).clone(), mid = BOX.getCenter(new THREE.Vector3()), a = dam.nick * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(a) * size.x, Math.sin(a) * size.y, .3 * size.z).normalize();
      const pos = o.geometry.attributes.position, p = new THREE.Vector3(), edge = new THREE.Vector3();
      let best = -Infinity;
      for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); const s = p.clone().sub(mid).dot(dir); if (s > best) { best = s; edge.copy(p); } }
      const inward = mid.clone().sub(edge);
      o.material = addNick(own(o.material), edge, inward, Math.max(.35 * Math.max(size.x, size.y, size.z), .6 * inward.length()), dam.nick);
    }
    const odd = inst.oddEye;
    if (odd && t.side === odd.side && o.material.userData.slot === 'eye' && o.material.map) {
      o.material = addIris(own(o.material), odd.colour);
    } else if (inst.eyes && o.material.userData.slot === 'eye' && o.material.map) {
      o.material = addIris(own(o.material), inst.eyes);  // a colour form's eyes (albino pink)
    }
  });
}
