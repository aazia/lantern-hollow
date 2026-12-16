// shared/settler.ts: the settler record the client offers and the server accepts (settler-creation.md).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CAST_NAMES,
  clampColour,
  clampSettler,
  colourOk,
  defaultLook,
  KIN,
  KIN_IDS,
  morphRange,
  nameProblem,
  parseSettler,
  RESERVED_PARTS,
  toPreset,
  type SettlerLook,
} from '../../shared/settler.ts';
import { createRng } from '../../src/sim/rng.ts';

const settler = (look: SettlerLook, more: Record<string, unknown> = {}) => ({
  name: 'Wren Ashby',
  driftedFrom: 'a town of bells, far upriver',
  leavingBehind: '',
  look,
  ...more,
});

describe('settler record', () => {
  it('every kin has a default look the server accepts', () => {
    for (const kin of KIN_IDS) {
      const r = parseSettler(settler(defaultLook(kin)));
      expect(r.ok ? [] : r.problems, kin).toEqual([]);
    }
  });

  it('clampSettler always yields an acceptable look, whatever the sliders hold', () => {
    const rng = createRng('settler');
    const wild = () => (rng.next() - 0.5) * 10;
    const hex = () =>
      '#' +
      Math.floor(rng.next() * 0xffffff)
        .toString(16)
        .padStart(6, '0');
    for (let i = 0; i < 300; i++) {
      const kin = KIN_IDS[i % KIN_IDS.length] ?? 'drifter';
      const look = clampSettler({
        kin,
        size: wild(),
        morphs: { slender: wild(), girth: wild(), nose_length: wild(), hand_size: wild(), brow: wild() },
        palette: { back: hex(), glow: hex(), eye: hex() },
        cloth: { mid: hex(), outer: hex() },
        hair: { type: 'curls', colour: hex() },
        parts: [
          { type: 'eye.almond', scale: wild() },
          { type: 'wings.dragonfly', socket: 'back', scale: 1 },
          ...KIN[kin].parts.map((p) => ({ type: p.type, scale: wild() })),
        ],
        clothes: [
          { type: 'jacket' },
          { type: 'cloak' },
          { type: 'scarf.long' },
          { type: 'coat.long', length: 'short' },
        ],
        keepsakes: [{ type: 'keepsake.feather', socket: 'lapel' }, { type: 'ukulele' }],
        pattern: { type: 'freckles', scale: wild(), contrast: wild() },
        tent: { shape: 'dome', canvas: '#ff00ff' },
      });
      const r = parseSettler(settler(look));
      expect(r.ok ? [] : r.problems).toEqual([]);
    }
  });

  it('the server rejects reserved parts, other kins’ parts, out-of-range values and two builds', () => {
    const base = defaultLook('drifter');
    const bad: [string, SettlerLook][] = [
      [
        'reserved',
        { ...base, parts: [...base.parts, { type: 'antennae.feather', socket: 'head_top', scale: 1 }] },
      ],
      ['other kin', { ...base, parts: [...base.parts, { type: 'tusk.small', socket: 'mouth', scale: 0.7 }] }],
      ['too tall', { ...base, size: 1.3 }],
      ['nose', { ...base, morphs: { nose_length: 0.8 } }],
      ['both builds', { ...base, morphs: { slender: 0.2, girth: 0.2 } }],
      ['no ears', { ...base, parts: base.parts.filter((p) => p.type !== 'ear.round') }],
      ['two tops', { ...base, clothes: [...base.clothes, { type: 'dress.wrap', colour: 'mid' }] }],
      ['neon', { ...base, palette: { ...base.palette, back: '#00ff00' } }],
      ['cold glow', { ...base, palette: { ...base.palette, glow: '#3060c0' } }],
    ];
    for (const [why, look] of bad) expect(parseSettler(settler(look)).ok, why).toBe(false);
    // the same nose is fine for goblin-kin
    expect(parseSettler(settler({ ...defaultLook('goblin-kin'), morphs: { nose_length: 0.8 } })).ok).toBe(
      true,
    );
    expect(morphRange('ogre-kin', 'girth').max).toBe(0.8);
  });

  it('nothing reserved is offered by any kin', () => {
    const reserved = new Set<string>(RESERVED_PARTS);
    for (const kin of KIN_IDS) for (const p of KIN[kin].parts) expect(reserved.has(p.type)).toBe(false);
  });

  it('names: format and the cast; texts are trimmed and capped', () => {
    expect(nameProblem('Wren')).toBeNull();
    expect(nameProblem("Ma'ri-Lou Fen")).toBeNull();
    expect(nameProblem('X')).not.toBeNull();
    expect(nameProblem('Robert); DROP')).not.toBeNull();
    expect(nameProblem('hank')).not.toBeNull();
    expect(nameProblem('Kip Walden')).not.toBeNull();
    expect(nameProblem('Hankering')).toBeNull(); // whole words only
    expect(parseSettler(settler(defaultLook(), { driftedFrom: 'x'.repeat(81) })).ok).toBe(false);
    const r = parseSettler(settler(defaultLook(), { driftedFrom: '  the   salt marshes  ' }));
    expect(r.ok && r.settler.driftedFrom).toBe('the salt marshes');
  });

  it('CAST_NAMES covers every cast file', () => {
    const names = readdirSync('content/cast')
      .filter((f) => f.endsWith('.json') && !f.endsWith('.voice.json'))
      .map((f) =>
        (JSON.parse(readFileSync(`content/cast/${f}`, 'utf8')) as { name: string }).name.toLowerCase(),
      );
    for (const n of names) expect(nameProblem(n), n).not.toBeNull();
    expect(CAST_NAMES.length).toBeGreaterThan(0);
  });

  it('colours are clamped into the hollow’s range; glow stays warm', () => {
    for (const c of ['#00ff00', '#000000', '#ffffff', '#ff00ff', '#123456']) {
      expect(colourOk(clampColour(c)), c).toBe(true);
      expect(colourOk(clampColour(c, true), true), c).toBe(true);
    }
    expect(clampColour('#d8c8b0')).toBe('#d8c8b0'); // already fine: unchanged
  });

  it('the preset gets the server id and the plan; the life texts stay out of it', () => {
    const p = toPreset(defaultLook('moth-kin'), 'acc1', 2);
    expect(p).toMatchObject({ id: 'settler-acc1-2', plan: 'biped', kin: 'moth-kin' });
    expect(JSON.stringify(p)).not.toContain('leavingBehind');
  });
});
