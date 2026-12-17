// Staging smoke test without the password (hosting.md §13.3): checks only what anyone on the internet can see. The
// gate answers, nothing of the game leaks past it, and the socket and admin refuse. Playing the slice is by hand.
// Usage: node tools/smoke/staging.mjs [base URL]   (default: the staging preview)
const BASE = process.argv[2] ?? 'https://lantern-hollow-staging.aziiia.workers.dev';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const get = (path, init = {}) => fetch(new URL(path, BASE), { redirect: 'manual', ...init });

const gatePage = await get('/__gate');
const html = await gatePage.text();
check('gate page answers', gatePage.status === 200, String(gatePage.status));
check('gate page is not indexed or cached', html.includes('noindex') && gatePage.headers.get('cache-control') === 'no-store');
check('gate page asks for the password', /type="password"/.test(html));

for (const path of ['/', '/index.html', '/net', '/assets/', '/content/cast/hank.json']) {
  const r = await get(path);
  const to = r.headers.get('location') ?? '';
  check(`${path} goes to the gate`, r.status === 302 && new URL(to, BASE).pathname === '/__gate', `${r.status} ${to}`);
}
const me = await get('/me/export?as=Smoke1');
check('/me/export is behind the gate', me.status === 401 || (me.status === 302 && (me.headers.get('location') ?? '').includes('/__gate')), String(me.status));
for (const path of ['/ws?as=Smoke1', '/admin/state?as=admin', '/admin/ops-alerts?as=admin']) {
  const r = await get(path); // the gate locks /ws by path (fetch can't send an Upgrade header anyway)
  check(`${path} is locked`, r.status === 401, String(r.status));
}
const forged = await get('/admin/state?as=admin', { headers: { Cookie: 'lh_gate=00', 'X-LH-Identity': 'e30.forged' } });
check('a forged cookie and identity are locked out', forged.status === 401, String(forged.status));
const wrong = await fetch(new URL('/__gate?next=/', BASE), {
  method: 'POST',
  body: new URLSearchParams({ password: `not-it-${crypto.randomUUID()}` }),
  redirect: 'manual',
});
check('a wrong password is refused, with no cookie', wrong.status === 401 && !wrong.headers.get('set-cookie'), String(wrong.status));
const offsite = await get('/__gate?next=//evil.example/');
check('the gate never redirects off-site', !(await offsite.text()).includes('evil.example'));

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed against ${BASE}`);
process.exit(failed ? 1 : 0);
