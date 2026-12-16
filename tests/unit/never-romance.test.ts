// Azia's hard rule (2026-12-16): Simone and Augie never flirt or date. Each voice file's "Never" section says so, and
// NPC–NPC talk carries every voice section into its prompt (src/sim/prompts/npcTalk.v2.ts). This pins both lines in a
// Simone–Augie talk prompt, so a voice or prompt edit can't drop them silently.
import { describe, expect, it } from 'vitest';
import { npcTalkSystem } from '../../src/sim/prompts/npcTalk.v2.ts';
import { FOUNDER_CAST } from './npc-talk-cases.ts';

const npc = (id: string) => FOUNDER_CAST.find((n) => n.id === id)!;

describe("Simone and Augie never flirt or date (Azia's hard rule)", () => {
  for (const reason of ['confidence', 'tension', 'catch-up'] as const)
    it(`both "Never" lines are in their talk prompt (${reason})`, () => {
      const p = npcTalkSystem(npc('simone'), npc('augie'), reason, FOUNDER_CAST);
      expect(p).toContain('**Never flirts with or dates Augie**');
      expect(p).toContain('**Never flirts with or dates Simone**');
      expect(p).toContain('no romance, flirting, crushes or will-they-won');
    });
});
