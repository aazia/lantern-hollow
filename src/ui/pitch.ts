// Pitching your tent and sleeping in it (survival.md §16.2), the Hank-slice's camp.
// A → "Pitch your tent here" (you carry a tent kit): visuals' claim preview stands a few steps ahead of you and
// follows as you walk, warm where the spot will do and dim where it won't, with the reason. Enter or A pitches it
// (a claim now; the tent goes up at dawn); Esc puts the kit away. The spot is checked with the server's own rules
// (src/sim/tents.ts pitchProblem, with the ground from src/core/), and the server decides.
// A → "Sleep in your tent" (in your standing tent's circle): the safe way to log off. The server saves you and
// answers `slept`; the screen says goodnight and the connection closes.
import { memorials } from '../player/memorials.ts';
import { allCamps, myCamp, tentKit } from '../player/camps.ts';
import { P, collidersData } from '../player/player.ts';
import { scene } from '../render/renderer.ts';
import { TentsFile, atCamp, pitchProblem } from '../sim/tents.ts';
import { G } from '../state.ts';
import { claimPreview, TENT_RULES } from '../world/tents.ts';
import { H } from '../world/terrain.ts';
import { PLACES } from '../../shared/places.ts';
import { TENT_CANVAS } from '../../shared/settler.ts';
import { creationResult } from './creation/flow.ts';
import { fade, fadeT } from './dom.ts';
import { bagNow } from './inventory.ts';
import { note } from './notes.ts';
import { act, canAct } from './survival.ts';

/** How far ahead of you the spot sits (the server wants you within 2 claim radii of it). */
const AHEAD = 2.8;
type Preview = ReturnType<typeof claimPreview>;
/** Visuals' tent rules, read with backend1's schema (the same check the server makes). */
const RULES = TentsFile.parse(TENT_RULES);
let preview: Preview | null = null;
let hint: HTMLElement | null = null;
let spot = { x: 0, z: 0 },
  why: string | null = null;

/** Your tent as you made it in settler creation (until accounts keep it), else the first canvas and a ridge. */
function myLook(): { shape: string; colour: string } {
  const t = creationResult()?.look.tent;
  return { shape: t?.shape ?? 'ridge', colour: t?.canvas ?? TENT_CANVAS[0].hex };
}

/** Why this spot won't do (plain words), or null: the server's rules plus water, clearings and what stands there. */
export function spotProblem(x: number, z: number, shape: string): string | null {
  return pitchProblem({
    at: { x, z },
    shape,
    playerId: myCamp()?.playerId ?? '',
    camps: allCamps().flatMap((c) => {
      const at = c.claim ?? c.tent;
      return at ? [{ playerId: c.playerId, x: at.x, z: at.z, shape: at.shape }] : [];
    }),
    places: PLACES,
    // the town's memorial trees: a tent leaves each 1.5 m beyond its own reach, as the server holds (backend1's #430)
    memorials: memorials(),
    rules: RULES,
    colliders: collidersData(),
    facing: G.yaw, // "to your left", not "south-west": you can only turn
  });
}

export const hasKit = (): boolean => bagNow().items.some((s) => s.item === 'tent-kit');
/** With the kit, on land, and no camp yet: a tent is pitched once, so a marked spot stays (Azia). */
export const canPitch = (): boolean => canAct() && hasKit() && G.mode === 'land' && !myCamp();
/** Before your tent stands (it goes up at dawn) you sleep under the stars at your claim (#258). */
export const underStars = (): boolean => {
  const c = myCamp();
  return !c?.tent && !!c?.claim && atCamp(c.claim, P, RULES);
};
export const canSleep = (): boolean => {
  const t = myCamp()?.tent;
  return canAct() && G.mode === 'land' && ((!!t && atCamp(t, P, RULES)) || underStars());
};

function setHint(): void {
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'pitchHint';
    hint.setAttribute('role', 'status');
    document.body.append(hint);
  }
  hint.textContent = why
    ? `Not here: ${why}. Walk on to find a spot · Esc to put the kit away`
    : 'A good spot · Enter to pitch your tent here · Esc to put the kit away';
  hint.dataset.ok = why ? 'no' : 'yes';
  hint.hidden = false;
}

/** Start choosing a spot. */
export async function startPitch(): Promise<void> {
  if (G.ui !== 'none' || !canPitch()) return;
  const kit = await tentKit();
  if (!kit) return note("Your tent kit won't unroll just now.");
  const look = myLook();
  preview = claimPreview(kit, { shape: look.shape, canvas: look.colour }, TENT_RULES.claimRadius, H);
  scene.add(preview.object);
  G.ui = 'pitch';
  updPitch();
}

/** Each frame while choosing: the spot follows you, a few steps ahead. */
export function updPitch(): void {
  if (G.ui !== 'pitch' || !preview) return;
  const fx = -Math.sin(G.yaw),
    fz = -Math.cos(G.yaw);
  const x = P.x + fx * AHEAD,
    z = P.z + fz * AHEAD;
  if (Math.hypot(x - spot.x, z - spot.z) < 0.05 && hint && !hint.hidden) return;
  spot = { x, z };
  preview.moveTo(x, z);
  preview.object.rotation.y = 0;
  why = spotProblem(x, z, myLook().shape);
  preview.setValid(!why);
  setHint();
}

/** Enter (or A again) while choosing: pitch here, if the spot will do. */
export function confirmPitch(): void {
  if (G.ui !== 'pitch') return;
  if (myCamp()) return cancelPitch(); // a spot was marked while choosing (another tab): it stays
  if (why) return note(`Not here: ${why}.`);
  const look = myLook();
  act({ type: 'pitch', x: Math.round(spot.x * 100) / 100, z: Math.round(spot.z * 100) / 100, ...look });
  cancelPitch();
  note('You mark out your spot. The tent goes up at dawn.');
}

/** Esc: put the kit away. */
export function cancelPitch(): void {
  if (G.ui !== 'pitch') return;
  if (preview) {
    scene.remove(preview.object);
    preview.dispose();
  }
  preview = null;
  if (hint) hint.hidden = true;
  spot = { x: 0, z: 0 };
  G.ui = 'none';
}

export function sleep(): void {
  if (canSleep()) act({ type: 'sleep' });
}

let close: (() => void) | null = null;
/** Set by src/player/online.ts: how to close the connection once you're asleep. */
export function setSleepCloser(f: (() => void) | null): void {
  close = f;
}
/** The server saved you asleep in your tent: goodnight. */
export function slept(stars = false): void {
  fadeT.textContent = stars
    ? "Goodnight. You sleep under the stars at your spot. Come back any time; you'll wake here."
    : "Goodnight. You sleep in your tent. Come back any time; you'll wake here.";
  fade.classList.add('on');
  G.ui = 'asleep';
  close?.();
}

/** For tests. */
export const pitchState = () => ({
  ui: G.ui,
  choosing: !!preview,
  spot: { ...spot },
  why,
  hint: hint && !hint.hidden ? hint.textContent : null,
});
