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
