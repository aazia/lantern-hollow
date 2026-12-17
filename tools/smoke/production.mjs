// Production smoke test (deploy-production.yml): checks only what anyone on the internet can see. Cloudflare Access
// stands in front of everything: every path sends you to its login, and nothing of the game, the socket or admin is
// served without it. A forged Access header changes nothing. Playing is checked by hand.
// Usage: node tools/smoke/production.mjs https://lantern.aziiia.com
const BASE = process.argv[2];
if (!BASE) {
  console.error('usage: node tools/smoke/production.mjs https://lantern.aziiia.com');
  process.exit(2);
}
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const get = (path, headers = {}) => fetch(new URL(path, BASE), { redirect: 'manual', headers });
const toAccess = (r) => {
  const to = r.headers.get('location') ?? '';
  try {
    return [301, 302, 303, 307].includes(r.status) && new URL(to, BASE).hostname.endsWith('.cloudflareaccess.com');
  } catch {
    return false;
  }
};

for (const path of ['/', '/index.html', '/net', '/assets/', '/ws?as=admin', '/admin/state?as=admin', '/me/export']) {
  const r = await get(path);
  check(`${path} goes to the Access login`, toAccess(r) || r.status === 403, `${r.status} ${r.headers.get('location') ?? ''}`);
}
const forged = await get('/admin/state', { 'Cf-Access-Jwt-Assertion': 'e30.e30.forged', Cookie: 'CF_Authorization=forged' });
check('a forged Access token gets nothing', toAccess(forged) || forged.status === 403 || forged.status === 401, String(forged.status));
const dev = await get('/admin/state?as=admin');
check('no dev identity in production', !(await dev.text()).includes('"spend"'));

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed against ${BASE}`);
process.exit(failed ? 1 : 0);
