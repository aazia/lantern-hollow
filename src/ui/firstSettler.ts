// A new account's first settler (accounts.md §17 step 5; backend1's #379): a welcome with `needsSettler` holds you at
// the arrival bank until you make one. The notices (the three screens) come first, then settler creation; its "Enter
// the hollow" sends `settle`. The server answers `settled` (you go in) or `settle_refused`: a taken name or a settler
// that didn't come through reopens creation on its last step with the reason (the same words as beginning again,
// src/ui/final.ts); `already_settled` means another tab got there first, so you simply go in. Text only (§15).
import type { SettlerDraft } from '../../shared/settler.ts';
import { G } from '../state.ts';
import { closeCreation, openCreation } from './creation/flow.ts';
import { start } from './intro.ts';
import { note } from './notes.ts';
import { showNotices } from './notices.ts';
import { SETTLER_REFUSED } from './final.ts';

let send: ((settler: SettlerDraft) => string) | null = null;
/** Set by src/player/online.ts while connected: sends `settle`, returning its msgId ('' if not connected). */
export function setSettleSender(f: ((settler: SettlerDraft) => string) | null): void {
  send = f;
}

let held = false;
let asked: { id: string; draft: SettlerDraft } | null = null;

export const needsSettler = (): boolean => held;

/** Every welcome: with `needsSettler`, make your settler (once; a reconnect while waiting sends it again). */
export function onWelcomeSettler(m: { needsSettler?: true }): void {
  if (!m.needsSettler) {
    held = false;
    return;
  }
  held = true;
  if (asked) {
    // reconnected while the server was taking it: ask again (retries are safe), under the new id
    const id = send?.(asked.draft) ?? '';
    if (id) asked = { id, draft: asked.draft };
    return;
  }
  if (G.ui === 'creation' || G.ui === 'notices') return;
  showNotices(() => openCreation(undefined, { done: settle }));
}

function settle(draft: SettlerDraft): void {
  const id = send?.(draft) ?? '';
  if (!id) {
    note("You're not connected right now. Try again in a moment.", true);
    openCreation(draft.look, { done: settle });
    return;
  }
  asked = { id, draft };
}

function goIn(): void {
  held = false;
  asked = null;
  start();
}

/** Your settler is made: in you go. */
export function onSettled(m: { replyTo: string }): void {
  if (!asked || m.replyTo !== asked.id) return;
  goIn();
}

/** The server turned it down: back into creation with the reason (or in, if another tab already made one). */
export function onSettleRefused(replyTo: string | undefined, reason: string | undefined): void {
  if (!asked || replyTo !== asked.id) return;
  if (reason === 'already_settled') return goIn();
  const { draft } = asked;
  asked = null;
  closeCreation();
  openCreation(draft.look, {
    done: settle,
    problem: SETTLER_REFUSED[reason ?? ''] ?? SETTLER_REFUSED.bad_settler,
  });
}

/** For tests. */
export const firstSettlerState = () => ({ held, asking: asked !== null });
