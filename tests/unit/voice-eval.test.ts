// The blind voice-attribution set and its scoring (src/sim/voiceEval.ts, living-npcs.md §14.9).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  AttributionKey,
  checkAttributionSet,
  guessSchema,
  judgePrompt,
  parseAttributionSet,
  scoreAttribution,
  voiceReportMarkdown,
  type Guesses,
} from '../../src/sim/voiceEval.ts';

const SET = 'content/cast/eval/voice-attribution.jsonl';
const KEY = 'content/cast/eval/voice-attribution.key.json';
const lines = parseAttributionSet(readFileSync(SET, 'utf8'));
const key = AttributionKey.parse(JSON.parse(readFileSync(KEY, 'utf8')));
const bibles = Object.fromEntries(key.npcs.map((id) => [id, `${id}'s voice bible`]));

describe('the attribution set (characters)', () => {
  it('every line is keyed to a known NPC, and the key has no extra ids', () => {
    expect(checkAttributionSet(lines, key)).toEqual([]);
  });

  it('is balanced: the same number of lines for each NPC', () => {
    const per = key.npcs.map((n) => Object.values(key.key).filter((w) => w === n).length);
    expect(new Set(per).size).toBe(1);
    expect(per[0]).toBeGreaterThanOrEqual(5);
  });

  it('has a voice bible for every NPC', () => {
    for (const id of key.npcs) expect(existsSync(`docs/design/voices/${id}.voice.md`), id).toBe(true);
  });

  it('never names a speaker (whole words, so "thank" is fine)', () => {
    const names = [
      'bagel',
      'simone',
      'hank',
      'bernardo',
      'lune',
      'augie',
      'hegel',
      'walden',
      'soares',
      'chronicler',
    ];
    const re = new RegExp(`\\b(${names.join('|')})\\b`, 'i');
    expect(lines.filter((l) => re.test(l.line)).map((l) => l.id)).toEqual([]);
  });
});

describe('the judge prompt', () => {
  it('carries every line and bible, and never the answers', () => {
    const { system, user } = judgePrompt(lines, bibles);
    for (const l of lines) expect(user).toContain(JSON.stringify(l.line));
    for (const id of key.npcs) expect(system).toContain(`<voice_bible npc="${id}">`);
    for (const [id, who] of Object.entries(key.key)) {
      expect(user).not.toContain(`"${id}":"${who}"`);
      expect(user).not.toContain(`"npc":"${who}"`);
    }
    expect(user).not.toMatch(/prompt_id/);
  });

  it('only accepts guesses naming one of the NPCs', () => {
    const s = guessSchema(key.npcs);
    expect(s.safeParse({ guesses: [{ id: 'va-001', npc: 'simone' }] }).success).toBe(true);
    expect(s.safeParse({ guesses: [{ id: 'va-001', npc: 'the frog' }] }).success).toBe(false);
  });
});

describe('scoring', () => {
  const perfect: Guesses = { guesses: Object.entries(key.key).map(([id, npc]) => ({ id, npc })) };

  it('a perfect judge passes every NPC', () => {
    const r = scoreAttribution(perfect, key);
    expect(r.pass).toBe(true);
    expect(r.overall).toBe(1);
    expect(r.blurring).toEqual([]);
  });

  it('reports who blurs into whom, and fails the NPC below 85%', () => {
    // Two of Hank's lines go to Bagel.
    let moved = 0;
    const g: Guesses = {
      guesses: perfect.guesses.map((x) => (x.npc === 'hank' && moved++ < 2 ? { ...x, npc: 'bagel' } : x)),
    };
    const r = scoreAttribution(g, key);
    const hank = r.perNpc.find((p) => p.npc === 'hank');
    expect(hank).toMatchObject({
      correct: 8,
      total: 10,
      accuracy: 0.8,
      mistakenFor: [{ npc: 'bagel', n: 2 }],
    });
    expect(r.pass).toBe(false);
    expect(r.blurring).toEqual([['bagel', 'hank']]);
    expect(voiceReportMarkdown(r, { set: SET, model: 'm', mode: 'live' })).toMatch(/bagel ↔ hank/);
  });

  it('a skipped line counts as wrong', () => {
    const r = scoreAttribution({ guesses: perfect.guesses.slice(1) }, key);
    expect(r.missing).toEqual([perfect.guesses[0]?.id]);
    expect(r.pass).toBe(false);
  });
});
