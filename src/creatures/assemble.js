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
  // one material per slot, texture and colour for the whole creature (not one per mesh)
  const mats = new Map();
  const shared = (src, own) => {
    const k = `${src.name}|${src.map?.uuid ?? ''}|${own ?? ''}`;
    if (!mats.has(k)) mats.set(k, partMaterial(src, g, own));
    return mats.get(k);
  };
  return {
    morphs: g.morphs,
    keep: [...g.coats.map((c) => san('coat:' + c.type)), ...g.layers.map((l) => san('layer:' + l.type)), ...worn.map(([n]) => n)],
    material(o, top) {
      if (top.name === 'bodyskin' || o.name === 'bodyskin') {
        const uv = o.geometry.getAttribute('uv1');  // the kit's "mouth" UV set (people)
        if (uv) o.geometry.setAttribute('mouthUv', uv);
        return bodyMaterial(o.material, g, { mouth: !!uv });
      }
      if (wornColour[top.name]) return layerMaterial(o.material, wornColour[top.name]);
      const coat = coatOf(top), layer = layerOf(top), spec = coat || layer || {};
      const colour = coat ? (g.palette.coat || g.palette.back) : layer?.type === 'teeth' ? '#ece4d8' : g.palette.accent;
      return layerMaterial(o.material, colour, { density: spec.density ?? 1, length: spec.length ?? 1, regionMin: spec.regionMin ?? -1, under: coat ? g.palette.belly : null });
    },
    parts: [...g.parts, ...(g.keepsakes || [])].map((p) => ({ ...p, material: (src) => shared(src, p.colour) })),
    // people: merge into few draw calls (morphs are fixed per person); creatures stay as built
    ...(g.clothes ? { merge: { worn: wornColour, wornMaterial: (o) => layerMaterial(o.material, '#ffffff') } } : {}),
    size: g.size,
    speed: g.anim.speed / Math.sqrt(Math.max(.2, g.size / 1.75)),
  };
}

/** Build a creature (or a person: plan biped) from a genome.
 *  Returns { object, mixer, clips, play(name), expression(name), showPart(type, on), genome, glowMeshes }. */
export async function buildCreature(genomeIn, loader, opts = {}) {
  const g = sanitizeGenome(genomeIn);
  const kit = await loadKit(g.plan, loader, opts.base);
  const spec = creatureSpec(g);
  if (opts.merge === false) delete spec.merge;  // for comparing (tools/sheet: &nomerge)
  const a = assemble(kit, spec);
  if (g.expression) a.expression(g.expression);
  return { object: a.object, mixer: a.mixer, clips: a.clips, play: a.play, expression: a.expression, showPart: a.showPart, genome: g, glowMeshes: a.glowMeshes };
}
