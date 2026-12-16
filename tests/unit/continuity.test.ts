// Memory that lasts (living-npcs.md §14.2, P8 step 3b): what you told Hank on Tuesday is in his turn on Thursday,
// dated; it is only ever yours (security.md §15, survival.md §16.10 privacy); care turns never reach it.
import { describe, expect, it } from 'vitest';
import type { TransportRequest } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';
import { CONVERSATION } from '../../src/sim/conversation.ts';

const DAY = 86_400_000;

/** Scripted model: replies, and an episode write-up that copies what the player said into a fact. */
function script(calls: TransportRequest[]) {
  return async (req: TransportRequest) => {
    calls.push(req);
    if (req.system.includes('You keep the records of Lantern Hollow')) {
      const said = [...req.user.matchAll(/source="player:([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
      const who = said[0]?.[0] ?? 'someone';
      return reply({
        summary: `${who} talked with Hank.`,
        topics: [],
        notable: 1,
        notes: `${who}: ${said.map((s) => s[1]).join(' / ')}`.slice(0, 300),
        facts: said.map(([, text]) => ({ text: `said: ${text}`.slice(0, 150), importance: 6 })),
        memories: [
          {
            text: `${who} said: ${said.map((s) => s[1]).join(' / ')}`.slice(0, 280),
            importance: 6,
            tags: [],
          },
        ],
      });
    }
    if (req.system.includes('Plan your day') || req.system.includes('Look back over your day'))
      throw new Error('n/a');
    return reply({ say: 'Tell me more. What happened next?', intent: false });
  };
}

async function idle(t: ReturnType<typeof makeTown>, ms: number) {
  for (let left = ms; left > 0; left -= 5_000) {
    t.clock.advance(Math.min(5_000, left));
    t.core.tick();
    await t.core.jobs.runDue();
  }
}

const dialogueCalls = (calls: TransportRequest[]) =>
  calls.filter((c) => !c.system.includes('You keep the records') && c.user.includes('just said to you'));

describe('continuity: Hank remembers what you said, and only you', () => {
  it('day 1 Kip says something; on day 3 it is in his turn, dated, as one of his memories of Kip', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: script(calls) });
    const kip = t.join('Kip');
    await t.talk(kip, 'My sister Ada taught me to tie knots');
    await idle(t, CONVERSATION.idleMs + 60_000); // quiet: goodbye, then the write-up
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM episodes')?.n).toBe(1);

    t.clock.advance(2 * DAY);
    await t.walkUp(kip);
    await t.talk(kip, 'Hello again');
    const turn = dialogueCalls(calls).at(-1)?.user ?? '';
    expect(turn).toContain('What you remember about the person');
    expect(turn).toContain('sister Ada');
    expect(turn).toMatch(/two days ago|on (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/);
  });

  it("nothing from Kip's conversations reaches Mo's turn: not notes, facts, episodes, memories, or the plan", async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: script(calls) });
    const kip = t.join('Kip');
    await t.talk(kip, 'My brother Tobias is in hospital');
    await idle(t, CONVERSATION.idleMs + 60_000);
    t.clock.advance(DAY);
    const mo = t.join('Mo');
    await t.talk(mo, 'Hi, I am new here');
    const turn = dialogueCalls(calls).at(-1)?.user ?? '';
    expect(turn).toContain('I am new here');
    expect(turn).not.toMatch(/Tobias|hospital|Kip/);
  });

  it('walking away also writes the conversation down; one episode per conversation', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: script(calls) });
    const kip = t.join('Kip');
    await t.talk(kip, 'I found a blue beetle shell');
    const n = t.core.npcPose();
    t.core.move(kip, { type: 'move', v: 1, msgId: 'w1', seqAck: 0, x: n.x + 5, y: 0, z: n.z, rotY: 0 });
    t.clock.advance(300);
    t.core.move(kip, { type: 'move', v: 1, msgId: 'w2', seqAck: 0, x: n.x + 9, y: 0, z: n.z, rotY: 0 });
    await idle(t, 30_000);
    t.core.leave(kip);
    await idle(t, 30_000);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM episodes')?.n).toBe(1);
  });

  it('a care turn (a stated intent to die) never reaches an episode, a note, a fact or a memory', async () => {
    const calls: TransportRequest[] = [];
    const base = script(calls);
    const t = makeTown({
      busy: {},
      script: async (req) =>
        req.user.includes('just said to you') && req.user.includes('end my life')
          ? reply({ say: "I'm here. Will you stay and talk with me a while?", intent: true })
          : base(req),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'I fixed my tent today');
    await t.talk(kip, 'I am going to end my life tonight');
    await idle(t, CONVERSATION.idleMs + 60_000);
    const stored = [
      ...t.sql.all<{ t: string }>('SELECT summary AS t FROM episodes'),
      ...t.sql.all<{ t: string }>('SELECT notes AS t FROM npc_player_notes'),
      ...t.sql.all<{ t: string }>('SELECT text AS t FROM npc_player_facts'),
      ...t.sql.all<{ t: string }>('SELECT text AS t FROM npc_memories'),
    ]
      .map((r) => r.t)
      .join('\n');
    expect(stored).toContain('tent');
    expect(stored).not.toMatch(/end my life/);
  });
});
