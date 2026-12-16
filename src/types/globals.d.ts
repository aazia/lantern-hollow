// Globals the client sets or reads.
import type * as THREE from 'three';

declare global {
  interface Window {
    /** Set at boot; the page's "3D engine could not load" check looks for it. */
    THREE: typeof THREE;
    /** Test hooks, present only with ?shot. */
    __h?: Record<string, unknown>;
    __ready?: number;
    webkitAudioContext?: typeof AudioContext;
  }
}
export {};
