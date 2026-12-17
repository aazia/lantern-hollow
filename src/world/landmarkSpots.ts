// Where Astra's Batch 3 landmark props stand (placement PR 1, decisions/2026-12-16-props-landmarks.md), as plain
// data with no three.js, so tests and tools can check it. Everything stands on a named place in
// content/world/places.json; the dance-ground hearth and the communing orb follow the glade's own spots (DANCE and
// COMM in src/world/terrain.ts), so src/world/landmarks.ts places those two.
import { placeById } from '../../shared/places.ts';

/** One model of a landmark, relative to the landmark's pivot (its local +Z is the model's front). */
export interface LandmarkPart {
  model: string;
  /** Offset in the landmark's own frame (default 0). */
  at?: readonly [number, number, number];
  rotY?: number;
  /** Stand on another part's socket instead of at `at`: [part index, socket name]. */
  on?: readonly [number, string];
}
export interface LandmarkSpot {
  id: string;
  place: string;
  x: number;
  z: number;
  /** Turn about +Y; the models' front is +Z, so the front faces (sin rotY, cos rotY). */
  rotY: number;
  parts: readonly LandmarkPart[];
  /** A solid circle this PR adds (r, metres), or undefined when the glade already has one here. */
  collider?: number;
  /** Solid circles in the landmark's own frame, [x, z, r] (the Braid's two posts). */
  solids?: readonly (readonly [number, number, number])[];
  /** Lamp sockets that each get one light and one glow point. */
  lamps?: readonly string[];
}

const at = (id: string): { x: number; z: number } => {
  const p = placeById(id);
  if (!p) throw new Error(`landmarks: no place ${id}`);
  return { x: p.x, z: p.z };
};
/** The turn that points the front (+Z) from (x, z) toward (tx, tz). */
export const facing = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);

/** The wishing well faces the end of the trail up from the root arch (paths.json well-b3 starts at the well). */
const WELL_FACES: readonly [number, number] = [14.85, -11];
/** The town cooking fire's spit runs across the village walk's last stretch, so its pot faces the arrivals. */
const FIRE_FACES: readonly [number, number] = [-12.6, 98.2];
/**
 * The Braid stands across the hall trail on its way into Palm Court (Azia approved spot A, 2026-12-16), square to
 * the trail's leg from (−13.5, 106.6) to (−19.5, 107.2): her model's +Z runs along the trail, its posts either side.
 */
const BRAID_AT: readonly [number, number] = [-18.48, 107.1];
const BRAID_ALONG: readonly [number, number] = [-19.5 - -13.5, 107.2 - 106.6];
/** Her posts: post_L and post_R at x ∓2.5165, their uniform scale (0.426) the trunk radius. */
export const BRAID_POSTS: readonly (readonly [number, number, number])[] = [
  [-2.5165, 0, 0.43],
  [2.5165, 0, 0.43],
];

export function landmarkSpots(): LandmarkSpot[] {
  const well = at('wishing-well'),
    stall = at('bernardo-stand'),
    fire = at('cooking-fire');
  return [
    {
      id: 'wishing-well',
      place: 'wishing-well',
      ...well,
      rotY: facing(well.x, well.z, ...WELL_FACES),
      parts: [{ model: 'wishing-well' }],
      collider: 0.95,
    },
    {
      // the glade's stall 0 already stands here with its 1.05 m collider and its vendor and customer spots
      // (src/world/glade.ts turns it a quarter turn, counter to +X)
      id: 'market-stall-bernardo',
      place: 'bernardo-stand',
      ...stall,
      rotY: Math.PI / 2,
      parts: [{ model: 'market-stall-bernardo' }],
    },
    {
      id: 'cooking-fire',
      place: 'cooking-fire',
      ...fire,
      rotY: facing(fire.x, fire.z, ...FIRE_FACES),
      parts: [
        { model: 'bonfire' },
        { model: 'cooking-set-spit' },
        { model: 'cooking-set-pot', on: [1, 'pot'] },
      ],
      collider: 0.8,
    },
    {
      id: 'the-braid',
      place: 'palm-court',
      x: BRAID_AT[0],
      z: BRAID_AT[1],
      rotY: Math.atan2(...BRAID_ALONG),
      parts: [{ model: 'the-braid' }],
      solids: BRAID_POSTS,
      lamps: ['the-braid@lamp', 'the-braid@lamp.001'],
    },
    // the Upper Years' four bottle homes, round the glade's edges (Batch 3b; decisions/2026-12-16-props-bottle-homes.md)
    ...HOME_SPOTS.map(([home, x, z, rotY]) => ({
      id: `home-${home}`,
      place: `home-${home}`,
      x,
      z,
      rotY,
      parts: [{ model: `upper-years-dwellings-${home}` }, { model: `upper-years-dwellings-${home}-liquid` }],
      collider: HOME_R,
    })),
  ];
}

/**
 * The bottle homes (approved spots, plan B): [home, x, z, rotY], front (the closed door) toward the nearest trail. H1
 * the orb-keeper's faces the hall trail (nearest point (-19.5, 107.2), 10.5 m south).
 */
export const HOME_SPOTS: readonly (readonly [string, number, number, number])[] = [
  ['orb-keeper', -18.79, 117.71, -3.074],
  ['planter', -11.5, 85, 0.884],
  ['bringer', -14.5, 102, 0.281],
  ['eldest', -10.5, 124, 2.727],
];
/**
 * Plan B: one solid circle over the bottle, stump and stilts; the boardwalk isn't walkable yet (her deck and steps
 * reach about 2.6 m out to the sides and 2 m to the front, past this: the bottle is 3 m across, on its stump and stilts).
 */
export const HOME_R = 2.1;
/** Grass and flowers are cleared this far round each home (its deck and steps reach about 2.6 m out). */
export const HOME_CLEAR = 3;

/** Level-of-detail switch distances (metres) from Astra's manifest (assets/src/astra/batch-3/manifest.json). */
export const LOD_AT: Record<string, readonly [number, number]> = {
  'wishing-well': [20, 50],
  'market-stall-bernardo': [20, 50],
  bonfire: [20, 45],
  'bonfire-communing-orb': [20, 45],
  'cooking-set-spit': [25, 60],
  'cooking-set-pot': [25, 60],
  'forum-board': [20, 50],
  'the-braid': [25, 60],
  ...Object.fromEntries(
    ['orb-keeper', 'planter', 'bringer', 'eldest'].flatMap((h) => [
      [`upper-years-dwellings-${h}`, [30, 70] as const],
      [`upper-years-dwellings-${h}-liquid`, [30, 70] as const],
    ]),
  ),
};
/** The communing orb stand's solid circle (her manifest: circle r 0.8; the fae commune 1.25 m out). */
export const ORB_STAND_R = 0.8;

/** Her sockets, in each model's own frame (her manifest's sockets, and landmarks.glb's <id>@<socket> nodes; tests/unit/astra-landmarks.test.ts). */
export const SOCKETS: Readonly<Record<string, readonly [number, number, number]>> = {
  'wishing-well@lamp': [0, 2.062, 0.879],
  'wishing-well@glow': [0, 0.582, 0],
  'market-stall-bernardo@lamp': [0.514, 1.275, 0.437],
  'bonfire@glow': [0, 0.384, 0],
  'bonfire-communing-orb@glow': [0, 0.715, 0],
  'cooking-set-spit@pot': [0, 0.866, 0],
  'forum-board@lamp': [0.578, 1.163, 0],
  'the-braid@lamp': [-2.972, 1.867, 0],
  'the-braid@lamp.001': [2.972, 1.867, 0],
};
