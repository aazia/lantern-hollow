// A new arrival (first-session brief): fewer choices at creation, and a home from the first frame. The sites in
// content/world/tent-sites.json are generated; this checks they still fit the world.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { PLACES } from '../../shared/places.ts';
import {
  defaultLook,
  NEW_MORPHS,
  newArrivalLook,
  newArrivalProblems,
  type SettlerDraft,
} from '../../shared/settler.ts';
import SITES_JSON from '../../content/world/tent-sites.json' with { type: 'json' };
import TENTS_JSON from '../../content/rules/tents.json' with { type: 'json' };
import { isOpen } from '../../src/core/collide.ts';
import { collidersHash } from '../../src/sim/arrival-paths.ts';
import { arrivalPose, DREAMSEED, reservedGardens, TentSitesFile } from '../../src/sim/tent-sites.ts';
import { pitchProblem, TENTS, TentsFile, tentReach } from '../../src/sim/tents.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const file = TentSitesFile.parse(SITES_JSON);
const RULES = TentsFile.parse(TENTS_JSON);
const draft = (name: string): SettlerDraft => ({
  name,
  driftedFrom: '',
  leavingBehind: '',
  look: newArrivalLook(),
});

function town() {
  const t = makeTown({
    busy: {},
    script: async () => reply({ say: 'Evening.', intent: false }),
    firstSettler: true,
    newArrival: true,
  });
  let n = 0;
  const settle = (who: string, settler: unknown, msgId = `s-${(n++).toString().padStart(4, '0')}`) => {
    t.sent.length = 0;
    t.core.settle(who, { type: 'settle', v: 1, msgId, seqAck: 0, settler });
    return t.sent.map((s) => s.m).find((m) => 'replyTo' in m && m.replyTo === msgId) as
      Of<'settled'> | Of<'error'>;
  };
  return { ...t, settle };
}

describe('the ready-made sites', () => {
  it('were generated against this world (else: npx tsx tools/world/tent-sites.ts)', () => {
    expect(file.colliders).toBe(collidersHash(COLLIDERS));
  });

  it('there are enough for every account, and all can be lived in at once', () => {
    expect(file.sites.length).toBeGreaterThanOrEqual(50);
    for (const shape of Object.keys(RULES.shapes)) {
      const camps = file.sites.map((s, i) => ({ playerId: `p${i}`, x: s.x, z: s.z, shape }));
      file.sites.forEach((s, i) => {
        const others = camps.filter((_, j) => j !== i);
        const reserved = reservedGardens(file.sites, others);
        const at = { x: s.x, z: s.z };
        expect(
          pitchProblem({
            at,
            shape,
            playerId: `p${i}`,
            camps: others,
            places: PLACES,
            reserved,
            rules: RULES,
            colliders: COLLIDERS,
          }),
          `site ${i} ${shape}`,
        ).toBeNull();
        expect(isOpen(s.garden.x, s.garden.z, DREAMSEED.radius, COLLIDERS)).toBe(true);
        for (const c of others)
          expect(Math.hypot(c.x - s.garden.x, c.z - s.garden.z)).toBeGreaterThanOrEqual(
            DREAMSEED.radius + tentReach(RULES, shape) - 0.01,
          );
        const p = arrivalPose(s, shape);
        expect(isOpen(p.x, p.z, 0.3, COLLIDERS)).toBe(true);
      });
    }
    expect(TENTS.minCampGap).toBeGreaterThan(0);
  });
});

describe('a new arrival', () => {
  it('chooses less: drifter, one build, no face, one glow, no keepsake, history or apostrophe', () => {
    expect(newArrivalProblems(draft('Wren'))).toEqual([]);
    const bad: SettlerDraft[] = [
      draft("O'Wren"),
      { ...draft('Wren'), driftedFrom: 'the salt marshes' },
      { ...draft('Wren'), look: defaultLook('moth-kin') },
      { ...draft('Wren'), look: defaultLook() }, // the old default body
      { ...draft('Wren'), look: { ...newArrivalLook(), morphs: { ...NEW_MORPHS, belly: 0.2 } } },
      { ...draft('Wren'), look: { ...newArrivalLook(), lid: 'sleepy' } },
      {
        ...draft('Wren'),
        look: { ...newArrivalLook(), palette: { ...newArrivalLook().palette, glow: '#ffa050' } },
      },
    ];
    const t = town();
    const kip = t.join('kip');
    for (const d of bad) {
      expect(newArrivalProblems(d).length).toBeGreaterThan(0);
      expect(t.settle(kip, d)).toMatchObject({ code: 'settle_refused', reason: 'bad_settler' });
    }
  });

  it('has a tent standing at once and wakes beside it, facing the frog; a retry says the same', () => {
    const t = town();
    const kip = t.join('kip');
    const a = t.settle(kip, draft('Kip Moss'), 'once') as Of<'settled'>;
    const camp = t.core.camps.of(kip);
    expect(camp?.tent).toMatchObject({ shape: 'ridge' });
    expect(camp?.claim).toBeUndefined();
    const pose = arrivalPose(camp!.tent!, 'ridge');
    expect(a.pose).toMatchObject({ x: pose.x, z: pose.z, rotY: pose.rotY });
    expect(t.sql.one('SELECT x, z FROM players WHERE id = ?', kip)).toMatchObject({ x: pose.x, z: pose.z });
    expect(t.sent.some((s) => s.to === null && s.m.type === 'camps')).toBe(true);
    expect((t.settle(kip, draft('Kip Moss'), 'once') as Of<'settled'>).pose).toEqual(a.pose);
  });

  it('two arriving together get different sites', () => {
    const t = town();
    const kip = t.join('kip');
    const wren = t.join('wren', 2);
    t.settle(kip, draft('Kip'));
    t.settle(wren, draft('Wren'));
    const a = t.core.camps.of(kip)!.tent!;
    const b = t.core.camps.of(wren)!.tent!;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(TENTS.minCampGap);
  });
});
