// Thinning a layer of plants without touching the world's random stream: each plant stays or goes by a hash of its
// own position (and the layer's salt, so two layers don't drop the same spots). Rates live in content/world/foliage.json.

/** A number in [0, 1) from a position; the same everywhere for the same input. */
export function posHash(x: number, z: number, salt: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A short string to a salt, so each layer drops its own spots. */
export function saltOf(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  return h;
}

/** Whether a plant at (x, z) stays when a layer keeps `rate` of its plants. */
export function keepAt(x: number, z: number, rate: number, salt: number): boolean {
  if (rate >= 1) return true;
  if (rate <= 0) return false;
  return posHash(x, z, salt) < rate;
}
