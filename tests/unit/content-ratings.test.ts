// Content levels PR 2: everything stored is rated 'all' or 'adult' (characters' lexicon, in code), and a young player
// (13–17) never meets an adult-rated text: not in an NPC's turn (memories, notes, news, plan, quotes, earlier lines),
// not in the Forum, not in overheard talk. Adults see everything. A missing rating counts as adult.
import { describe, expect, it } from 'vitest';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { heardLine, LOWERED_VOICES, lifeFor } from '../../src/sim/rating.ts';
import { rateBackfill } from '../../server/core/ratings.ts';
import { makeTown, reply } from './harness.ts';

const town = () =>
  makeTown({ busy: {}, script: async () => reply({ say: 'Evening to you.', intent: false }) });

/** Two strong, fresh memories for the first NPC: one adult, one for anyone. */
function remembers(t: ReturnType<typeof town>) {
  const now = t.clock.now();
  for (const [id, text] of [
    ['m_adult', 'Simone smoked lacepipe by the pond and was dreaming awake till dawn.'],
    ['m_all', 'The heron came back to the shallows this morning.'],
  ] as const)
    t.sql.run(
      "INSERT INTO npc_memories (id, npc_id, kind, text, importance, about_player, taint, at) VALUES (?, ?, 'reflection', ?, 10, NULL, 0, ?)",
      id,
      FIRST_NPC.id,
      text,
      now,
    );
  rateBackfill(t.sql);
}

describe('rated when written', () => {
  it('memories, lines and the backfill get a rating; missing ones are rated on start', () => {
    const t = town();
    remembers(t);
    expect(t.sql.all('SELECT id, rating FROM npc_memories WHERE id LIKE ? ORDER BY id', 'm_%')).toEqual([
      { id: 'm_adult', rating: 'adult' },
      { id: 'm_all', rating: 'all' },
    ]);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM npc_memories WHERE rating IS NULL')?.n).toBe(
      0,
    );
  });

  it("a player's own lines are rated as they're stored", async () => {
    const t = town();
    const kip = t.join('Kip');
    await t.talk(kip, 'Have you ever tried lacepipe?');
    await t.talk(kip, 'Lovely evening for the heron.');
    expect(
      t.sql.all<{ text: string; rating: string }>(
        "SELECT text, rating FROM lines WHERE player_id = ? AND source = 'player' ORDER BY at",
        kip,
      ),
    ).toEqual([
      { text: 'Have you ever tried lacepipe?', rating: 'adult' },
      { text: 'Lovely evening for the heron.', rating: 'all' },
    ]);
  });
});

describe("a young player's turns", () => {
  it('carry nothing adult-rated: the NPC never sees the adult memory, or earlier adult lines', async () => {
    const t = town();
    remembers(t);
    const pip = t.join('Pip');
    t.core.levels.declareAge(pip, 15);
    await t.talk(pip, 'Have you ever tried lacepipe?');
    await t.talk(pip, 'Did you see the heron and Simone today?');
    const prompt = t.calls.at(-1)?.user ?? '';
    expect(prompt).toMatch(/heron came back/);
    expect(prompt).not.toMatch(/lacepipe|dreaming awake/i);
  });

  it('no stated age counts as young', async () => {
    const t = town();
    remembers(t);
    const kip = t.join('Kip');
    await t.talk(kip, 'Did you see the heron and Simone today?');
    expect(t.calls.at(-1)?.user ?? '').not.toMatch(/lacepipe/i);
  });

  it("an adult's turn is unchanged", async () => {
    const t = town();
    remembers(t);
    const kip = t.join('Kip');
    t.core.levels.declareAge(kip, 30);
    await t.talk(kip, 'Did you see the heron and Simone today?');
    expect(t.calls.at(-1)?.user ?? '').toMatch(/lacepipe/);
  });

  it('every part of the context is checked: news, quotes, what is on its mind, the deal lines', () => {
    const rec = (text: string) => ({ text });
    const life = {
      inner: [rec('A calm morning.'), rec('Augie kissed her under the lantern.')],
      remembered: [rec('Kip likes herons.'), rec('Kip asked about the wine.')],
      news: [rec('Bagel got drunk at the swim.'), rec('The river rose a hand.')],
      onMind: { text: 'The lace dream again', why: 'it never leaves' },
      quotes: '"Wine is bottled poetry."',
      guidance: 'Mention the reading circle.',
      gift: 'A spool of thread.',
      deals: 'Kip owes you 2 tallow.',
    };
    const young = lifeFor(life, 'young');
    expect(young.inner.map((r) => r.text)).toEqual(['A calm morning.']);
    expect(young.remembered?.map((r) => r.text)).toEqual(['Kip likes herons.']);
    expect(young.news?.map((r) => r.text)).toEqual(['The river rose a hand.']);
    expect(young.onMind).toBeUndefined();
    expect(young.quotes).toBeUndefined();
    expect(young).toEqual(
      expect.objectContaining({ guidance: life.guidance, gift: life.gift, deals: life.deals }),
    );
    expect(lifeFor(life, 'adult')).toBe(life);
  });
});

describe('shared surfaces', () => {
  it('the Forum: a young reader gets only the items rated for anyone; unrated items count as adult', () => {
    const t = town();
    const now = t.clock.now();
    const item = (id: string, headline: string, rating: string | null, ord: number) =>
      t.sql.run(
        "INSERT INTO forum_items (id, date, kind, headline, body, ps, byline, names, sources, ord, at, rating) VALUES (?, 'd', 'talk', ?, 'Body.', NULL, 'B.', '[]', '[]', ?, ?, ?)",
        id,
        headline,
        ord,
        now,
        rating,
      );
    item('f1', 'Heron returns', 'all', 0);
    item('f2', 'A night of wine', 'adult', 1);
    item('f3', 'Unrated', null, 2);
    const pip = t.join('Pip');
    t.core.levels.declareAge(pip, 14);
    expect(t.core.forum.forPlayer(pip, 'young').items.map((i) => i.id)).toEqual(['f1']);
    expect(t.core.forum.forPlayer(pip, 'adult').items.map((i) => i.id)).toEqual(['f1', 'f2', 'f3']);
  });

  it('overheard NPC talk: a young listener hears that something was said, never what', () => {
    expect(heardLine('young', 'The heron is back.')).toBe('The heron is back.');
    expect(heardLine('young', 'Shall we share the lacepipe tonight?')).toBe(LOWERED_VOICES);
    expect(heardLine('adult', 'Shall we share the lacepipe tonight?')).toBe(
      'Shall we share the lacepipe tonight?',
    );
  });
});
