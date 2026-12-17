// A newcomer's walk in from the map's edge to where its arrival scene plays, planned when the world is built
// (tools/world/arrival-paths.ts → content/world/arrival-paths.json), so the town doesn't search a long path at 19:30.
// Augie's from the dark grove takes about a second to plan (backend2, 2026-12-17). Stored against a hash of the
// world's colliders: when they change (new giants, caves, landmarks) the file is stale, the server plans as before,
// and tests/unit/arrival-paths.test.ts asks for it to be regenerated.
import { z } from 'zod';
import type { Collider, XZ } from '../core/collide.ts';

const xz = z.strictObject({ x: z.number().finite(), z: z.number().finite() });

export const ArrivalPathsFile = z.strictObject({
  about: z.string(),
  /** collidersHash of the colliders the paths were planned against. */
  colliders: z.string(),
  paths: z.record(z.string(), z.strictObject({ from: xz, to: xz, path: z.array(xz).min(2) })),
});
export type ArrivalPathsFile = z.infer<typeof ArrivalPathsFile>;

/** FNV-1a over the colliders as JSON: enough to tell the world has changed (not a security hash). */
export function collidersHash(colliders: readonly Collider[]): string {
  const s = JSON.stringify(colliders);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const same = (a: XZ, b: XZ) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01;

/** The stored walk from `from` to `to`, when the file was planned against these colliders; else undefined (plan it). */
export function storedPath(file: ArrivalPathsFile, hash: string, from: XZ, to: XZ): XZ[] | undefined {
  if (file.colliders !== hash) return undefined;
  for (const p of Object.values(file.paths))
    if (same(p.from, from) && same(p.to, to)) return p.path.map((q) => ({ x: q.x, z: q.z }));
  return undefined;
}
