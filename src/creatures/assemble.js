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
  // people: clothes and hair are layers too, coloured from the cloth palette (or their own hex)
  const worn = [...(g.clothes || []).map((c) => [san('cloth:' + c.type), g.cloth[c.colour] || c.colour]),
    ...(g.hair ? [[san('hair:' + g.hair.type), g.hair.colour]] : [])];
  const wornColour = Object.fromEntries(worn);
  return {
    morphs: g.morphs,
    keep: [...g.coats.map((c) => san('coat:' + c.type)), ...g.layers.map((l) => san('layer:' + l.type)), ...worn.map(([n]) => n)],
    material(o, top) {
      if (top.name === 'bodyskin' || o.name === 'bodyskin') return bodyMaterial(o.material, g);
      if (wornColour[top.name]) return layerMaterial(o.material, wornColour[top.name]);
      const coat = coatOf(top), layer = layerOf(top), spec = coat || layer || {};
      const colour = coat ? (g.palette.coat || g.palette.back) : layer?.type === 'teeth' ? '#ece4d8' : g.palette.accent;
      return layerMaterial(o.material, colour, { density: spec.density ?? 1, length: spec.length ?? 1, regionMin: spec.regionMin ?? -1, under: coat ? g.palette.belly : null });
    },
    parts: [...g.parts, ...(g.keepsakes || [])].map((p) => ({ ...p, material: (src) => partMaterial(src, g, p.colour) })),
    size: g.size,
    speed: g.anim.speed / Math.sqrt(Math.max(.2, g.size / 1.75)),
  };
}

/** Build a creature (or a person: plan biped) from a genome.
 *  Returns { object, mixer, clips, play(name), expression(name), genome, glowMeshes }. */
export async function buildCreature(genomeIn, loader, opts = {}) {
  const g = sanitizeGenome(genomeIn);
  const kit = await loadKit(g.plan, loader, opts.base);
  const a = assemble(kit, creatureSpec(g));
  if (g.expression) a.expression(g.expression);
  return { object: a.object, mixer: a.mixer, clips: a.clips, play: a.play, expression: a.expression, genome: g, glowMeshes: a.glowMeshes };
}
