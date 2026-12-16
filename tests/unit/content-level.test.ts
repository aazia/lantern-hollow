// Content levels (Azia: adults and young players, 13–17, in one hollow). PR 1: the level from the stated age.
import { describe, expect, it } from 'vitest';
import { ageBand, levelOf } from '../../src/sim/content-level.ts';
import { makeTown, reply } from './harness.ts';

const town = () => makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
const row = (t: ReturnType<typeof town>, id: string) =>
  t.sql.one('SELECT content_level, age_band FROM players WHERE id = ?', id);

describe('the rules', () => {
  it('age bands: under 13 gets none (nothing stored), 13–17 young, 18+ adult', () => {
    expect([12, 13, 17, 18, 40].map(ageBand)).toEqual([null, '13-17', '13-17', '18+', '18+']);
    expect([12.5, -1, Number.NaN, 200].map(ageBand)).toEqual([null, null, null, null]);
  });

  it('fail safe: adult only with an 18+ band and no hold from Azia; anything else is young', () => {
    expect(levelOf(undefined)).toBe('young');
    expect(levelOf({ content_level: null, age_band: null })).toBe('young');
    expect(levelOf({ content_level: null, age_band: '13-17' })).toBe('young');
    expect(levelOf({ content_level: null, age_band: '18+' })).toBe('adult');
    expect(levelOf({ content_level: 'young', age_band: '18+' })).toBe('young');
    expect(levelOf({ content_level: 'adult', age_band: '13-17' })).toBe('young'); // nothing makes a 15-year-old adult
    expect(levelOf({ content_level: null, age_band: '18' })).toBe('young');
  });
});

describe('on the server', () => {
  it('everyone is young until they give an adult age', () => {
    const t = town();
    const kip = t.join('Kip');
    expect(t.core.levels.of(kip)).toBe('young');
    expect(t.core.levels.of('p_nobody')).toBe('young');
    expect(t.core.levels.declareAge(kip, 34)).toEqual({ ok: true, level: 'adult' });
    expect(row(t, kip)).toEqual({ content_level: null, age_band: '18+' }); // a band, never the age
    const pip = t.join('Pip');
    expect(t.core.levels.declareAge(pip, 15)).toEqual({ ok: true, level: 'young' });
    expect(row(t, pip)).toEqual({ content_level: null, age_band: '13-17' });
  });

  it('under 13: refused, and nothing about them is stored', () => {
    const t = town();
    const kid = t.join('Kid');
    expect(t.core.levels.declareAge(kid, 11)).toEqual({ ok: false, why: 'too_young' });
    expect(row(t, kid)).toEqual({ content_level: null, age_band: null });
  });

  it('Azia can hold someone to the young rules, and lift it, but never make a young player adult; audited', () => {
    const t = town();
    const kip = t.join('Kip');
    t.core.levels.declareAge(kip, 30);
    expect(t.core.levels.set(kip, 'young', 'azia@test')).toBe('young');
    expect(t.core.levels.set(kip, 'adult', 'azia@test')).toBe('adult');
    const pip = t.join('Pip');
    t.core.levels.declareAge(pip, 16);
    expect(t.core.levels.set(pip, 'adult', 'azia@test')).toBe('young');
    expect(t.core.levels.set('p_nobody', 'young', 'azia@test')).toBeUndefined();
    expect(t.sql.all<{ action: string }>('SELECT action FROM audit_log').map((r) => r.action)).toEqual([
      'set_level',
      'set_level',
      'set_level',
    ]);
  });

  it('a new life after final death is the same person: the age band and any hold come too', () => {
    const t = town();
    const kip = t.join('Kip');
    t.core.levels.declareAge(kip, 16);
    t.sql.run(
      "INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen) VALUES ('p_reborn', 'k@test', 'Wren', 0, 0, 0, 0, 0, 0)",
    );
    t.core.levels.carryOver(kip, 'p_reborn');
    expect(row(t, 'p_reborn')).toEqual({ content_level: null, age_band: '13-17' });
    expect(t.core.levels.of('p_reborn')).toBe('young');
  });

  it('the welcome tells a player only whether they may whisper (adults), never their age', () => {
    const t = town();
    const welcome = (id: string) =>
      t.sent.filter((m) => m.to === id && m.m.type === 'welcome').at(-1)?.m as {
        you?: { canWhisper: boolean };
      };
    const kip = t.join('Kip');
    expect(welcome(kip).you).toEqual({ canWhisper: false });
    t.core.levels.declareAge(kip, 30);
    t.core.hello(kip, 'Kip', { x: 0, y: 0, z: 0, rotY: 0 }, 0, false);
    expect(welcome(kip).you).toEqual({ canWhisper: true });
    expect(JSON.stringify(welcome(kip))).not.toMatch(/age_?band|"18\+"|13-17/);
  });
});
