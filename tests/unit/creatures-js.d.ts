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
  tier: number;
  mate?: string;
}
interface BodyPlan {
  morphs: string[];
  parts: string[];
  sockets: string[];
  coats: string[];
  layers: string[];
  clips: string[];
  clothes: string[];
  hair: string[];
  faceBones?: string[];
}
interface VariantTier {
  tier: number;
  name: string;
  minAwakening: number;
  size: number;
  hue: number;
  [rule: string]: number | string;
}
interface EcosystemRules {
  awakening: { npcWeight: number; playerWeight: number };
  variantTiers: { tiers: VariantTier[] };
}
interface Genome {
  clothes?: { type: string; colour: string }[];
  hair?: { type: string; colour: string } | null;
  keepsakes?: { type: string; socket: string; scale: number }[];
  cloth?: Record<string, string>;
  expression?: string;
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
  export const PLANS: Record<string, BodyPlan>;
  export const LIMITS: Limits;
  export const KEEPSAKE_SOCKETS: string[];
  export function sanitizeGenome(g?: unknown): Genome;
}
declare module '*/src/creatures/variant.js' {
  export const LIMITS: Limits;
  export function variant(
    parent: Genome,
    seed: string | number,
    tier?: number,
    opts?: { mate?: Genome | null },
  ): Genome;
  export const WILD_PLANS: string[];
  export function randomGenome(seed: number, plan?: string): Genome;
  export function spawnSpecies(genome: unknown, existingIds?: Set<string>): Genome;
}
declare module '*/src/creatures/ecosystem.js' {
  export const ECOSYSTEM: EcosystemRules;
  export const TIERS: VariantTier[];
  export const CEILINGS: Record<string, number>;
  export function checkEcosystem(rules: unknown): string[];
  export function townAwakening(npcAwareness?: number[], playerAwareness?: number[]): number;
  export function tierFor(awakening?: number): VariantTier;
  export function tier(n?: number): VariantTier;
}
