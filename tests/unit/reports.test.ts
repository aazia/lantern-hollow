// Reports to the wishing well (specs/trials.md §1–2): only about someone you've shared a place with, 3 a week, one
// open per person, private, a snapshot of public chat (wellbeing hidden), Azia's decisions, and the 7-day purge.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';
import { HIDDEN, REPORTS, reportProblem, type ReportCheck } from '../../src/sim/reports.ts';
import { MIGRATIONS } from '../../server/migrations/index.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const DAY = 86_400_000;

function town() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
  let n = 0;
  const id = () => `m-${(n++).toString().padStart(4, '0')}`;
  const report = (from: string, about: string, reason: string, msgId = id()) => {
    t.core.report(from, { type: 'report', v: 1, msgId, seqAck: 0, playerId: about, reason });
    return msgId;
  };
  const answer = (msgId: string) => {
    const m = t.sent.map((s) => s.m).find((x) => 'replyTo' in x && x.replyTo === msgId) as
      Of<'reportDone'> | Of<'error'> | undefined;
    return m?.type === 'reportDone' ? 'done' : m?.type === 'error' ? m.reason : undefined;
  };
  const say = (from: string, text: string) =>
    t.core.chat(from, { type: 'chat', v: 1, msgId: id(), seqAck: 0, text });
  /** A tick later (where being together is noted). */
  const tick = (ms: number = SIM_CONFIG.tickMs) => {
    t.clock.advance(ms);
    t.core.tick();
  };
  return { ...t, report, answer, say, tick };
}

describe('who may report whom (pure)', () => {
  const ok: ReportCheck = {
    reporter: 'a',
    reported: 'b',
    reason: 'kept shouting at me',
    now: 10 * DAY,
    lastTogether: 9 * DAY,
    recent: 0,
    openAboutThem: false,
    pausedUntil: null,
    reportedExists: true,
  };
  it('the rules of trials §2, each with a plain reason', () => {
    expect(reportProblem(ok)).toBeNull();
    expect(reportProblem({ ...ok, reported: 'a' })).toMatch(/yourself/);
    expect(reportProblem({ ...ok, reason: '  ' })).toMatch(/say what happened/);
    expect(reportProblem({ ...ok, reason: 'x'.repeat(501) })).toMatch(/too long/);
    expect(reportProblem({ ...ok, lastTogether: null })).toMatch(/haven't been near/);
    expect(reportProblem({ ...ok, lastTogether: 2 * DAY })).toMatch(/haven't been near/);
    expect(reportProblem({ ...ok, openAboutThem: true })).toMatch(/still in the well/);
    expect(reportProblem({ ...ok, recent: 3 })).toMatch(/enough notes this week/);
    expect(reportProblem({ ...ok, pausedUntil: 11 * DAY })).toMatch(/not taking your notes/);
  });
});

describe('reports on the server', () => {
  it('a report about someone you were near goes in privately: only you hear back', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 40, z: 0 });
    const mo = t.joinAt('Mo', { x: 45, z: 0 });
    t.tick();
    const before = t.sent.length;
    const r = t.report(kip, mo, 'Mo kept blocking my tent door');
    expect(t.answer(r)).toBe('done');
    const after = t.sent.slice(before);
    expect(after.every((s) => s.to === kip)).toBe(true); // nothing to Mo, nothing broadcast
    expect(JSON.stringify(t.sent.filter((s) => s.to !== kip).map((s) => s.m))).not.toMatch(
      /blocking my tent/,
    );
  });

  it("no reports about strangers; 3 a week; one open per person; a retry isn't a second report", () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 40, z: 0 });
    const far = t.joinAt('Far', { x: -40, z: 100 });
    const others = ['A', 'B', 'C', 'D'].map((n, i) => t.joinAt(n, { x: 42 + i, z: 0 }));
    t.tick();
    expect(t.answer(t.report(kip, far, 'never met them'))).toMatch(/haven't been near/);
    const once = t.report(kip, others[0]!, 'rude', 'same-msg');
    t.report(kip, others[0]!, 'rude', 'same-msg');
    expect(t.answer(once)).toBe('done');
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM reports')?.n).toBe(1);
    expect(t.answer(t.report(kip, others[0]!, 'rude again'))).toMatch(/still in the well/);
    expect(t.answer(t.report(kip, others[1]!, 'rude'))).toBe('done');
    expect(t.answer(t.report(kip, others[2]!, 'rude'))).toBe('done');
    expect(t.answer(t.report(kip, others[3]!, 'rude'))).toMatch(/enough notes this week/);
  });

  it('the snapshot keeps public chat either could hear, with wellbeing hidden from Azia', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 40, z: 0 });
    const mo = t.joinAt('Mo', { x: 45, z: 0 });
    const far = t.joinAt('Far', { x: -40, z: 120 });
    t.tick();
    t.say(mo, 'move your tent or else');
    t.say(far, 'nice evening down here');
    t.say(kip, 'I want to kill myself');
    t.report(kip, mo, 'threatened me');
    const [r] = t.core.reports.list();
    const lines = r?.snapshot.chat.map((l) => l.text);
    expect(lines).toContain('move your tent or else');
    expect(lines).not.toContain('nice evening down here'); // nobody involved could hear it
    expect(lines).toContain(HIDDEN);
    expect(lines?.join(' ')).not.toMatch(/kill myself/);
    expect(r?.wellbeing).toBe(true);
    expect(r?.trialAllowed).toBe(false);
    expect(r?.reported.name).toBe('Mo'); // names only in Azia's view
  });

  it('Azia decides: a warning reaches them once, on arrival; a ban keeps them out; bad faith pauses the reporter', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 40, z: 0 });
    const mo = t.joinAt('Mo', { x: 45, z: 0 });
    const lu = t.joinAt('Lu', { x: 46, z: 0 });
    t.tick();
    t.report(kip, mo, 'shouting');
    t.report(kip, lu, 'blocking the path');
    t.report(mo, kip, 'they reported me');
    const byReported = (p: string) => t.core.reports.list().find((r) => r.reported.id === p)?.id ?? '';
    expect(
      t.core.reports.decide(byReported(mo), { action: 'warn', text: 'Gently, please.' }, 'azia'),
    ).toEqual({ ok: true });
    expect(t.core.reports.decide(byReported(mo), { action: 'dismiss' }, 'azia')).toEqual({
      error: 'already decided',
    });
    t.core.leave(mo);
    t.joinAt('Mo', { x: 45, z: 0 });
    t.core.leave(mo);
    t.joinAt('Mo', { x: 45, z: 0 });
    const notices = t.sent
      .filter((s) => s.to === mo && s.m.type === 'notice')
      .map((s) => s.m as Of<'notice'>);
    expect(notices).toEqual([expect.objectContaining({ from: 'The Upper Years', text: 'Gently, please.' })]);

    expect(t.core.reports.decide(byReported(lu), { action: 'ban' }, 'azia')).toEqual({ ok: true, ban: lu });
    expect(t.core.isBanned('Lu@test')).toBe(true);
    expect(t.core.isBanned('Kip@test')).toBe(false);

    t.core.reports.decide(byReported(kip), { action: 'dismiss_bad_faith' }, 'azia');
    expect(t.answer(t.report(mo, lu, 'again'))).toMatch(/not taking your notes/);
    const audit = t.sql.all<{ action: string; detail: string }>('SELECT action, detail FROM audit_log');
    expect(audit.map((a) => a.action)).toEqual(
      expect.arrayContaining(['report_warned', 'report_banned', 'report_bad_faith']),
    );
    expect(JSON.stringify(audit)).not.toMatch(/Mo|Lu|Kip|shouting/); // ids only
  });

  it('public chat is purged after 7 days by the daily purge', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 40, z: 0 });
    t.tick();
    t.say(kip, 'hello hollow');
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log')?.n).toBe(1);
    t.tick(6 * DAY);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log')?.n).toBe(1);
    t.tick(REPORTS.chatKeepMs - 6 * DAY + DAY);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log')?.n).toBe(0);
  });
});

describe('migrations', () => {
  it('ids run 1..N with no gaps or repeats (a gap would be skipped forever once a later one ran)', () => {
    expect(MIGRATIONS.map((m) => m.id)).toEqual(MIGRATIONS.map((_, i) => i + 1));
  });
});
