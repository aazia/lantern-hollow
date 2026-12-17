// Astra's claim stake (src/world/tents.ts claimStake): it stands at the middle of a claim until dawn, in place of
// tent.py's flag, and stays beside the door once the tent stands (her layout's spot), in the owner's colour, at its
// own size, lighter with distance. ?props=old keeps tent.py's flag and no stake by the tent.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);

async function camps(page) {
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, {
    type: 'camps', v: 1, seq: 2,
    camps: [
      { playerId: 'p_me', name: 'Me', tent: { x: me[0] + 4, z: me[1], shape: 'dome', colour: '#6a8a5a' } },
      { playerId: 'p2', name: 'Bramble', claim: { x: me[0] - 6, z: me[1], shape: 'ridge', colour: '#a85a3a', standsAt: Date.now() + 3600_000 } },
    ],
  });
  await expect.poll(() => page.evaluate(() => __h.camps().filter((c) => c.drawn).length)).toBe(2);
}

const look = (page) =>
  page.evaluate(() => {
    const s = __h.scene;
    const claim = s.getObjectByName('claim:p2');
    const tent = s.getObjectByName('tent:p_me');
    const stake = s.getObjectByName('stake:p_me');
    const inClaim = claim?.getObjectByName('claimStake');
    const colour = (o) => o?.levels[0].object.children[1].material.color.getHexString();
    return {
      claimStake: !!inClaim,
      claimFlag: !!claim && !inClaim && claim.children.length > 2,
      claimColour: colour(inClaim),
      stake: !!stake,
      stakeColour: colour(stake),
      // her spot: beside the door (about 1.2 m from the tent's middle), not inside it
      fromTent: stake && tent ? Math.hypot(stake.position.x - tent.position.x, stake.position.z - tent.position.z) : null,
      stakeScale: stake?.scale.x,
      levels: stake?.levels.map((l) => l.distance),
    };
  });

test('the stake stands on a claim and beside a standing tent, in the owner colour', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await camps(page);
  await step(1);
  const l = await look(page);
  expect(l).toMatchObject({ claimStake: true, claimFlag: false, stake: true, stakeScale: 1, levels: [0, 20, 50] });
  expect(l.fromTent).toBeGreaterThan(1);
  expect(l.fromTent).toBeLessThan(1.4);
  // the owner's colours (curated swatches: Moss and Rust)
  expect(l.stakeColour).toBe('6a8a5a');
  expect(l.claimColour).toBe('a85a3a');
  expect(errors).toEqual([]);
});

test('?props=old: tent.py\'s flag on the claim, no stake by the tent', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(1);
  await camps(page);
  await step(1);
  expect(await look(page)).toMatchObject({ claimStake: false, claimFlag: true, stake: false });
  expect(errors).toEqual([]);
});
