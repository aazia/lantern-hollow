// Types for visuals' creature builder (src/creatures/assemble.js, plain JS), as the client uses it. Types only.
declare module '*/creatures/assemble.js' {
  import type { AnimationAction, AnimationMixer, Object3D } from 'three';
  export interface BuiltCreature {
    object: Object3D;
    mixer: AnimationMixer;
    clips: unknown[];
    play(name: string): AnimationAction | undefined;
    expression(name: string): AnimationAction | undefined;
    /** Hidden props (Bagel's lantern, snuff box...): show or hide one. */
    showPart?(type: string, on: boolean): void;
    genome: Record<string, unknown>;
  }
  export interface KitLoader {
    loadAsync(url: string): Promise<unknown>;
  }
  export function buildCreature(
    genome: Record<string, unknown>,
    loader: KitLoader,
    /** dna: one individual's genes and quirks (survival.md §16.4, the server's CreatureState.dna). */
    opts?: { base?: string; merge?: boolean; dna?: Record<string, unknown>; now?: number },
  ): Promise<BuiltCreature>;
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
