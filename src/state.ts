// Game state written by more than one module (after the P2 split). Everything else lives in its own module.
import type * as THREE from 'three';
import type { Models } from './world/models.ts';

/** The name tag shown for whatever is nearest in front of the player: [title, subtitle]. */
export type Tag = [string, string];
/** Offers a tag at a point: where it is, its text, and how far away it can be read. */
export type TagLook = (p: THREE.Vector3, txt: Tag, maxDist: number) => void;
/** The reef world under the river, built when the player first dives (world/reef.ts). */
export interface ReefWorld {
  S: THREE.Scene;
  update: (dt: number, t: number) => void;
  tags: (look: TagLook) => void;
}
/** A reef mound: [x, z, radius, height]. */
export type ReefMound = [number, number, number, number];

export interface GameState {
  MODELS: Models | null;
  REEFM: ReefMound[];
  /** Quality: chosen from ?q=, then the saved choice, then a guess from the device. */
  Q: 'high' | 'low';
  /** Pixel ratio for the chosen quality. */
  PR: number;
  /** Next free slot in the dynamic particle buffer this frame. */
  dk: number;
  yaw: number;
  pitch: number;
  started: boolean;
  /** Which panel has the player's attention (only one at a time); 'none' = playing. */
  ui:
    | 'none'
    | 'talk'
    | 'deal'
    | 'chat'
    | 'actions'
    | 'inventory'
    | 'journal'
    | 'settings'
    | 'creation'
    | 'map'
    | 'report'
    | 'pitch'
    | 'asleep'
    /** Between lives: the final card (src/ui/final.ts). */
    | 'final'
    /** At a chess board (src/ui/chess/board.ts). */
    | 'chess'
    /** The 18+ question before a new account (src/ui/adults.ts). */
    | 'adults'
    /** The invite code, before a new account (src/ui/invite.ts). */
    | 'invite'
    /** Azia's invite codes (src/ui/admin-invites.ts). */
    | 'invites'
    /** The first-login notices (src/ui/notices.ts). */
    | 'notices'
    /** The bug report card (src/ui/bug.ts). */
    | 'bug'
    /** The tent frog's help card (src/ui/frog.ts). */
    | 'frog'
    | 'forum'
    | 'relationships'
    | 'ops';
  mode: 'land' | 'uw';
  fading: boolean;
  UW: ReefWorld | null;
  tagWho: Tag | null;
  tagT: number;
  chimeT: number;
  danceT: number;
  danceI: number;
  frame: number;
}

/**
 * Filled in by each module's init, in the original order; nothing reads a field before its owner has set it.
 * (Starting values here only satisfy the type: every field is assigned again before first use.)
 */
export const G: GameState = {
  MODELS: null,
  REEFM: [],
  Q: 'high',
  PR: 1,
  dk: 0,
  yaw: 0,
  pitch: 0,
  started: false,
  ui: 'none',
  mode: 'land',
  fading: false,
  UW: null,
  tagWho: null,
  tagT: 0,
  chimeT: 0,
  danceT: 0,
  danceI: 0,
  frame: 0,
};
