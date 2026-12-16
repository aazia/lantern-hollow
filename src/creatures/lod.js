// Which level of detail a person draws at (settings: content/plans/index.json "lod"). Pure: distance in,
// level out, with hysteresis so someone standing near a boundary doesn't flicker between levels.
import INDEX from '../../content/plans/index.json' with { type: 'json' };

export const LOD = INDEX.lod;

/** The level (0 = full .. 3 = not drawn) for a person `distance` metres from the camera, now at `current`. */
export function lodFor(distance, current = 0, cfg = LOD) {
  const d = cfg.distances, h = cfg.hysteresis;
  let level = current;
  while (level < 3 && distance > d[level]) level++;
  while (level > 0 && distance < d[level - 1] - h) level--;
  return level;
}
