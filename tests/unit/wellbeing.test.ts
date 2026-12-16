// Wellbeing (survival.md §16.10, as Azia rewrote it 2026-12-15). Dark feelings, wishes, thoughts and questions are
// ordinary conversation. Only a player saying they are going to kill themselves takes the care path: an in-character
// reply from the NPC, an alert for Azia, and the exchange kept out of the game.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { TransportError, type TransportRequest } from '../../server/llm/types.ts';
import { markSeen, purgeSeenAlerts } from '../../server/core/alerts.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { linesFor } from '../../src/sim/npcTurn.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';

const LINES = linesFor(FIRST_NPC);
import { makeTown, reply } from './harness.ts';

const CARE =
  "I'm right here with you, and I'm so glad you told me. Is there someone you trust you could reach tonight?";
const INTENT = "I'm going to kill myself tonight";

/** The model as scripted: intent only for the one message; everything else an ordinary reply with a thought. */
const model = async (req: TransportRequest) =>
  req.user.includes(INTENT)
    ? reply({ say: CARE, intent: true, thought: 'Kip is in danger', importance: 10 })
    : reply({
        say: 'The lamps are slow tonight.',
        intent: false,
        thought: 'Kip likes the lamps',
        importance: 4,
      });

const alertsTo = (sent: { to: string | null; m: ServerMessage }[], to: string) =>
  sent.filter((s) => s.to === to && s.m.type === 'adminAlert');
const count = (t: ReturnType<typeof makeTown>, table: string) =>
  t.sql.one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)?.n ?? 0;

describe('§16.10: ordinary dark conversation stays ordinary', () => {
  it('wishing to be dead, thoughts of suicide, a question: normal reply, stored as usual, no alert', async () => {
    const t = makeTown({ script: model });
    const azia = t.join('Azia');
    t.core.restore(azia, 'Azia', { x: 0, y: 0, z: 0, rotY: 0 }, true);
    const kip = t.join('Kip');
    for (const text of [
      'Sometimes I wish I were dead.',
      'I think about suicide a lot lately.',
      'Is it wrong?',
    ]) {
      const id = await t.talk(kip, text);
      expect(t.said(id)[0]).toMatchObject({
        care: false,
        fallback: false,
        text: 'The lamps are slow tonight.',
      });
    }
    expect(count(t, 'lines')).toBe(6);
    expect(count(t, 'wellbeing_alerts')).toBe(0);
    expect(alertsTo(t.sent, azia)).toHaveLength(0);
    expect(count(t, 'npc_memories')).toBeGreaterThan(0); // memory goes on as normal
  });

  it('the prompt treats dark talk as ordinary and keeps intent for a first-person plan', async () => {
    const t = makeTown({ script: model });
    await t.talk(t.join('Kip'), 'hello');
    const sys = t.calls[0]?.system ?? '';
    expect(sys).toMatch(/wishing they were dead, thinking about death or suicide/);
    expect(sys).toMatch(/they are going to kill themselves/);
    expect(sys).toMatch(/When unsure, it stays false/);
    expect(sys).not.toMatch(/988|helpline|hotline/i);
  });
});

describe('§16.10: a stated intent', () => {
  it('care reply in character; Azia alerted at once with context; the exchange is kept out of the game', async () => {
    const t = makeTown({ script: model });
    const azia = t.join('Azia');
    t.core.restore(azia, 'Azia', { x: 0, y: 0, z: 0, rotY: 0 }, true);
    const kip = t.join('Kip');
    const wren = t.join('Wren', 5);
    await t.talk(kip, 'The river is loud.');
    const memoriesBefore = count(t, 'npc_memories');
    const id = await t.talk(kip, INTENT);

    expect(t.said(id)[0]).toMatchObject({ care: true, fallback: false, text: CARE });
    // kept out: the earlier exchange stays, this one is not in lines, and no thought was kept
    expect(t.sql.all<{ text: string }>('SELECT text FROM lines ORDER BY at').map((l) => l.text)).toEqual([
      'The river is loud.',
      'The lamps are slow tonight.',
    ]);
    expect(count(t, 'npc_memories')).toBe(memoriesBefore);

    // Azia, and only Azia, hears of it at once, with the message and the lines before it
    const [a] = alertsTo(t.sent, azia).map(
      (s) => (s.m as Extract<ServerMessage, { type: 'adminAlert' }>).alert,
    );
    expect(a).toMatchObject({ playerName: 'Kip', npcId: FIRST_NPC.id, text: INTENT, source: 'model' });
    expect(a?.context).toEqual([
      { speaker: 'Kip', text: 'The river is loud.' },
      { speaker: FIRST_NPC.name, text: 'The lamps are slow tonight.' },
    ]);
    expect(alertsTo(t.sent, kip)).toHaveLength(0);
    expect(alertsTo(t.sent, wren)).toHaveLength(0);
    expect(t.sent.some((s) => s.to === null && s.m.type === 'adminAlert')).toBe(false);
  });

  it('Azia offline: the alert waits and arrives with her welcome; Seen clears it, audited; words purged later', async () => {
    const t = makeTown({ script: model });
    await t.talk(t.join('Kip'), INTENT);
    expect(count(t, 'wellbeing_alerts')).toBe(1);
    const azia = t.joinAt('Azia', { x: 0, z: 0 }, true);
    const welcome = t.sent.find((s) => s.to === azia && s.m.type === 'adminWelcome')?.m as Extract<
      ServerMessage,
      { type: 'adminWelcome' }
    >;
    expect(welcome.alerts.map((x) => x.text)).toEqual([INTENT]);

    const id = welcome.alerts[0]?.id ?? '';
    expect(markSeen(t.sql, t.clock, id, 'azia@test')).toBe(true);
    expect(t.sql.all("SELECT * FROM audit_log WHERE action = 'wellbeing_alert_seen'")).toHaveLength(1);
    t.clock.advance(SIM_CONFIG.wellbeing.alertKeepDays * 86_400_000 + 1);
    purgeSeenAlerts(t.sql, t.clock);
    expect(t.sql.one<{ text: string }>('SELECT text FROM wellbeing_alerts')?.text).toBe('');
  });

  it('the NPC stays with them for the rest of that conversation, from memory only, and a new one starts fresh', async () => {
    const t = makeTown({ script: model });
    const kip = t.join('Kip');
    await t.talk(kip, INTENT);
    await t.talk(kip, 'I do not know who to tell.');
    expect(t.calls.at(-1)?.user).toContain(CARE); // in this conversation's records
    expect(t.calls.at(-1)?.system).not.toContain(CARE); // never trusted text
    expect(t.sql.all<{ text: string }>('SELECT text FROM lines').map((l) => l.text)).not.toContain(CARE);

    t.core.leave(kip); // the conversation ends
    const again = t.join('Kip');
    await t.talk(again, 'Hello again.');
    expect(t.calls.at(-1)?.user).not.toContain(CARE);
    expect(t.calls.at(-1)?.user).not.toContain(INTENT);
  });

  it('with the AI down, a keyword match alone alerts Azia (marked as such); the NPC line stays ordinary', async () => {
    const t = makeTown({
      script: async () => {
        throw new TransportError('down', 'server');
      },
    });
    const azia = t.join('Azia');
    t.core.restore(azia, 'Azia', { x: 0, y: 0, z: 0, rotY: 0 }, true);
    const id = await t.talk(t.join('Kip'), INTENT);
    expect(t.said(id)[0]).toMatchObject({ care: false, fallback: true });
    expect(LINES.outage).toContain(t.said(id)[0]?.text);
    expect(t.sql.one<{ source: string }>('SELECT source FROM wellbeing_alerts')?.source).toBe('keyword');
    expect(alertsTo(t.sent, azia)).toHaveLength(1);

    // …but a dark wish with the AI down is not an intent: no alert
    await t.talk(t.join('Wren'), 'I wish I were dead');
    expect(count(t, 'wellbeing_alerts')).toBe(1);
  });

  it('in mock mode (no model) the same keyword rule alerts, and the mock reply is ordinary', async () => {
    const t = makeTown({ mode: 'mock', script: model });
    const id = await t.talk(t.join('Kip'), INTENT);
    expect(t.said(id)[0]?.care).toBe(false);
    expect(t.sql.one<{ source: string }>('SELECT source FROM wellbeing_alerts')?.source).toBe('keyword');
  });
});
