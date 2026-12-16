// When to send "typing" (shared/messages.ts): once at the first keystroke, then at most every TYPING_EVERY_MS while
// the player keeps typing to the same NPC. Pure, so the dev page and the 3D dialogue share it.
export const TYPING_EVERY_MS = 3_000;

export class TypingThrottle {
  private last = new Map<string, number>();

  shouldSend(npcId: string, nowMs: number): boolean {
    const at = this.last.get(npcId);
    if (at !== undefined && nowMs - at < TYPING_EVERY_MS) return false;
    this.last.set(npcId, nowMs);
    return true;
  }
}
