// Creatures: genome JSON -> a living, animated creature (assets §18.3a). The genome is
// sanitised (src/creatures/schema.js), turned into an assembly spec, and built by the shared
// assembly core (src/assembly), which characters use too. No new model files for new species.
import { loadKit, san, assemble } from '../assembly/index.js';
import { bodyMaterial, layerMaterial, partMaterial } from '../assembly/materials.js';
import { sanitizeGenome } from './schema.js';

export { loadKit };

/** The assembly spec for a sanitised genome. */
export function creatureSpec(g) {
  const coatOf = (top) => g.coats.find((c) => san('coat:' + c.type) === top.name);
  const layerOf = (top) => g.layers.find((l) => san('layer:' + l.type) === top.name);
  return {
    morphs: g.morphs,
    keep: [...g.coats.map((c) => san('coat:' + c.type)), ...g.layers.map((l) => san('layer:' + l.type))],
    material(o, top) {
      if (top.name === 'bodyskin' || o.name === 'bodyskin') return bodyMaterial(o.material, g);
      const coat = coatOf(top), layer = layerOf(top), spec = coat || layer || {};
      const colour = coat ? (g.palette.coat || g.palette.back) : layer?.type === 'teeth' ? '#ece4d8' : g.palette.accent;
      return layerMaterial(o.material, colour, { density: spec.density ?? 1, length: spec.length ?? 1, regionMin: spec.regionMin ?? -1, under: coat ? g.palette.belly : null });
    },
    parts: g.parts.map((p) => ({ ...p, material: (src) => partMaterial(src, g, p.colour) })),
    size: g.size,
    speed: g.anim.speed / Math.sqrt(Math.max(.2, g.size / 1.75)),
  };
}

/** Build a creature from a genome. Returns { object, mixer, clips, play(name), genome, glowMeshes }. */
export async function buildCreature(genomeIn, loader, opts = {}) {
  const g = sanitizeGenome(genomeIn);
  const kit = await loadKit(g.plan, loader, opts.base);
  const a = assemble(kit, creatureSpec(g));
  return { object: a.object, mixer: a.mixer, clips: a.clips, play: a.play, genome: g, glowMeshes: a.glowMeshes };
}
