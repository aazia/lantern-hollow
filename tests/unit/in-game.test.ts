import { describe, expect, it } from 'vitest';
import { ALL_FEATURES, FEATURES } from '../../src/sim/features.ts';
import { adviceOnWhatIsOff, inGameNote } from '../../src/sim/in-game.ts';

describe('what NPCs may talk about doing', () => {
  it('with v1 features, the note tells the whole cast not to teach what is off', () => {
    const note = inGameNote(FEATURES);
    expect(note).toContain('This goes for everyone who lives here');
    expect(note).toContain('Nobody goes hungry');
    expect(note).toContain('never teach it');
    expect(inGameNote(ALL_FEATURES)).not.toContain('Nobody goes hungry');
  });

  it('the talk check catches advice that was really given, and lets a refusal pass', () => {
    for (const bad of [
      'Mossbacks are slow, so start there. Stay downwind and watch where they browse.',
      "Bring me some tallow-stiff fern stalk next time, and we'll set the snare.",
      'Here, take this knife.',
      "I'll teach you to cook it.",
    ])
      expect(adviceOnWhatIsOff(bad), bad).not.toEqual([]);
    for (const fine of [
      "Hunting isn't something I do with anyone just now.",
      "I can't show you snares these days.",
      'I used to hunt mossbacks. Quiet work.',
      'Go and look for mushrooms by the river.',
    ])
      expect(adviceOnWhatIsOff(fine), fine).toEqual([]);
  });
});
