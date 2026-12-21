// What an effect's primitives change on a body and on how you move (pure; src/player/effectLook.ts draws them).

export type Prims = Record<string, number | string | boolean>;
const num = (p: Prims, k: string, d: number): number => (typeof p[k] === 'number' ? (p[k] as number) : d);
const str = (p: Prims, k: string): string | undefined =>
  typeof p[k] === 'string' ? (p[k] as string) : undefined;

/** How a body is changed by its effect now: pure, so it can be tested. */
export function bodyLook(p: Prims | undefined): {
  scale: number;
  glow: number;
  tint: string | null;
  sway: number;
  dance: boolean;
} {
  return {
    scale: num(p ?? {}, 'scale', 1),
    glow: num(p ?? {}, 'glow', 0),
    tint: str(p ?? {}, 'tint') ?? null,
    sway: num(p ?? {}, 'sway', 0),
    dance: p?.dance === true,
  };
}

/** What an effect changes about how you move (the server's cap moves with `speed`; the rest only feels different). */
export function moveMods(prims: Prims | undefined): {
  speed: number;
  jump: number;
  gravity: number;
} {
  const n = (k: string): number => (typeof prims?.[k] === 'number' ? (prims[k] as number) : 1);
  return { speed: n('speed'), jump: n('jump'), gravity: n('gravity') };
}
