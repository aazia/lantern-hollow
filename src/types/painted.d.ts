// Types for visuals' painted-material helpers (src/art/painted.js, plain JS), as the client uses them.
declare module '*/art/painted.js' {
  import type { Color, Material } from 'three';
  export interface PaintedOptions {
    top?: number;
    shade?: string | Color;
    rim?: number;
    rimColor?: string | Color;
    selfLit?: number;
  }
  export function painted<M extends Material>(mat: M, opts?: PaintedOptions): M;
  export function paleTips<M extends Material>(mat: M, k?: number): M;
}
