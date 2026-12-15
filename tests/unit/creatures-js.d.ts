// Types for the creature generator's JS modules (src/creatures, visuals' area), as the unit test uses them, until
// P2 converts them to TypeScript. Types only: no code.
interface Genome {
  id: string;
  plan: string;
  parent?: string;
  size: number;
  morphs: Record<string, number>;
  palette: { back: string } & Record<string, string>;
  parts: { type: string; socket: string; scale: number }[];
  pattern: { type: string; scale: number };
  glow: { strength: number };
  anim: { speed: number; default: string };
}
interface Limits {
  size: [number, number];
  morph: [number, number];
  maxParts: number;
  partScale: [number, number];
  glowStrength: [number, number];
  speed: [number, number];
}
declare module '*/src/creatures/schema.js' {
  export const PLANS: Record<string, { clips: string[] }>;
  export const LIMITS: Limits;
  export function sanitizeGenome(g?: unknown): Genome;
}
declare module '*/src/creatures/variant.js' {
  export const LIMITS: Limits;
  export function variant(parent: Genome, seed: string): Genome;
  export function randomGenome(seed: number, plan?: string): Genome;
  export function spawnSpecies(genome: unknown, existingIds?: Set<string>): Genome;
}
