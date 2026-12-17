// Types for the creature generator's JS modules (src/creatures, visuals' area), as the unit test uses them, until
// P2 converts them to TypeScript. Types only: no code.
interface Genome {
  id: string;
  plan: string;
  parent?: string;
  size: number;
  morphs: Record<string, number>;
  palette: { back: string } & Record<string, string>;
  parts: { type: string; socket: string; scale: number; mirror: boolean }[];
  pattern: { type: string; scale: number; contrast: number };
  glow: { strength: number };
  anim: { speed: number; default: string };
  tier: number;
  mate?: string;
  dna?: { forbid?: string[]; forbidForms?: string[] };
  forms?: FormEntry[];
  changes?: unknown[];
}
interface FormLook {
  palette?: Record<string, string>;
  pattern?: { type?: string; scale?: number; contrast?: number };
  eyes?: string;
  glow?: string;
  split?: { back: string };
  bellyMarks?: boolean;
}
interface FormEntry {
  id: string;
  inheritance: 'recessive' | 'dominant' | 'age' | 'season' | 'unique';
  rarity?: 'common' | 'uncommon' | 'rare' | 'veryRare';
  sex?: 0 | 1;
  days?: number;
  look: FormLook;
}
interface Dna {
  seed?: number;
  g?: number[];
  q?: { missing?: number; damaged?: number; oddEye?: number };
  drift?: Record<string, number>;
  fm?: number[];
  u?: number;
  sx?: 0 | 1;
  born?: number;
}
interface GeneInstance {
  seed: number;
  hue: number;
  light: number;
  scale: number;
  missing: { part: number; side: 'L' | 'R' | null } | null;
  damaged: { part: number; side: 'L' | 'R' | null; nick: number } | null;
  oddEye: { colour: string; side: 'L' | 'R' } | null;
  form: string | null;
  eyes: string | null;
  split: { back: string } | null;
  bellyMarks: boolean;
}
interface BodyPlan {
  morphs: string[];
  buildMorph?: string;
  parts: string[];
  sockets: string[];
  coats: string[];
  layers: string[];
  clips: string[];
  clothes: string[];
  hair: string[];
  faceBones?: string[];
  /** The clip for each server creature mode (content/plans/<plan>.json). */
  modeClips?: Record<string, string>;
  /** Played once while a hunted creature fades out. */
  goneClip?: string;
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
  export const GENES: {
    genes: { id: string; range: number }[];
    quirks: Record<string, Record<string, number | boolean>>;
    defaultAllowedQuirks: string[];
  };
  export const QUIRKS: string[];
  export function shiftColour(hex: string, dh?: number, dl?: number): string;
  export function geneValues(dna?: Dna): Record<string, number>;
  export function expressGenes(
    genome: unknown,
    dna?: Dna,
    opts?: { now?: number },
  ): { genome: Genome; instance: GeneInstance };
  export function visibleFormJs(
    ind: { fm?: readonly number[] },
    forms: readonly { inheritance: string }[],
  ): number;
  export const PINK_EYE: string;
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
declare module '*/src/assembly/sockets.js' {
  import type * as THREE from 'three';
  export function attachParts(
    kit: { info: { sockets: Record<string, unknown> }; byName: Record<string, THREE.Object3D> },
    bones: Record<string, THREE.Object3D>,
    weights: Record<string, number>,
    parts: {
      type: string;
      socket: string;
      scale?: number;
      mirror?: boolean;
      hidden?: boolean;
      material: (m: THREE.Material, glow: boolean) => THREE.Material;
    }[],
    skip?: ((partIndex: number, socket: string) => boolean) | null,
  ): THREE.Mesh[];
}
declare module '*/src/assembly/materials.js' {
  import type * as THREE from 'three';
  export function addNick<M extends THREE.Material>(
    m: M,
    edge: THREE.Vector3,
    inward: THREE.Vector3,
    depth: number,
    seed?: number,
  ): M;
  export function addIris<M extends THREE.Material>(m: M, colour: string): M;
  export function wingMaterial(
    src: { map?: THREE.Texture | null },
    g: { palette: Record<string, string | null> },
    w?: { colour?: string; edge?: string; ring?: string; lead?: string; opacity?: number } | null,
  ): THREE.MeshLambertMaterial;
}

declare module '*/src/assembly/merge.js' {
  import type * as THREE from 'three';
  export function mergeCharacter(
    root: THREE.Object3D,
    body: THREE.SkinnedMesh,
    worn: Record<string, string>,
    wornMaterial: (m: THREE.Mesh) => THREE.Material,
  ): THREE.Mesh[];
}

declare module '*/creatures/modes.js' {
  /** The server's creature modes (content/plans/index.json). */
  export const MODES: string[];
  /** How a creature leaves, by the server's gone why (content/plans/index.json vanish). */
  export const VANISH: Record<string, unknown>;
  /** The clip for a server creature mode (content/plans/<plan>.json modeClips). */
  export function clipForMode(
    plan: string,
    mode: string,
    genome?: { anim?: { default?: string } },
  ): string | undefined;
  /** Leaving: play clip once and hold (null: keep the current one), fade over fadeMs, puff spores. */
  export function vanishFor(
    plan: string,
    why: string,
  ): { clip: string | null; fadeMs: number; spores: number };
}

declare module '*/creatures/lod.js' {
  export const LOD: {
    distances: number[];
    hysteresis: number;
    keep: number[];
    keepWorn?: number[];
    error: number[];
    dropBelow: number[];
    eyes: boolean[];
  };
  export function lodFor(distance: number, current?: number, cfg?: typeof LOD): number;
}

declare module '*/assembly/lod.js' {
  import type { Object3D } from 'three';
  export function keepsPiece(
    src: { type: string; tris: number; r: number },
    level: number,
    cfg: { dropBelow: number[]; eyes: boolean[] },
    bodyR: number,
  ): boolean;
  export function buildLods(root: Object3D, cfg: unknown): Promise<void>;
  export function setLod(root: Object3D, level: number, shown?: boolean): void;
}
