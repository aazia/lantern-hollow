// Owned by client. A first check that the Worker serves the game build next to the dev test page; client adds the
// live game-against-server tests here.
import { expect, test } from '@playwright/test';

test('the Worker serves the game and the dev test page', async ({ request }) => {
  const game = await request.get('/index.html?as=Smoke');
  expect(game.status()).toBe(200);
  expect(await game.text()).toContain('/_app/');
  const net = await request.get('/net');
  expect(net.status()).toBe(200);
  expect(await net.text()).toContain('./dist/net.js');
  expect((await request.get('/dist/net.js')).status()).toBe(200);
});
