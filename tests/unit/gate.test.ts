// The staging preview's password gate (server/gate.ts).
import { describe, expect, it } from 'vitest';
import { gate } from '../../server/gate.ts';

const env = (STAGING_PASSWORD?: string) => ({ STAGING_PASSWORD });
const login = (pw: string, next = '/index.html') => {
  const body = new FormData();
  body.set('password', pw);
  return new Request(`https://x.test/__gate?next=${encodeURIComponent(next)}`, { method: 'POST', body });
};

describe('preview password gate', () => {
  it('is off without a password', async () => {
    expect(await gate(new Request('https://x.test/index.html'), env())).toBeNull();
  });

  it('sends pages to the login page and refuses the socket', async () => {
    const r = await gate(new Request('https://x.test/index.html?as=Kip'), env('pw'));
    expect(r?.status).toBe(302);
    expect(r?.headers.get('Location')).toBe('https://x.test/__gate?next=%2Findex.html%3Fas%3DKip');
    expect((await gate(new Request('https://x.test/ws?as=Kip'), env('pw')))?.status).toBe(401);
  });

  it('a wrong password is refused; the right one sets a cookie that lets everything through', async () => {
    expect((await gate(login('nope'), env('pw')))?.status).toBe(401);
    const ok = await gate(login('pw', '/index.html?as=Kip'), env('pw'));
    expect(ok?.status).toBe(303);
    expect(ok?.headers.get('Location')).toBe('/index.html?as=Kip');
    const cookie = ok?.headers.get('Set-Cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    expect(cookie).not.toContain('pw;');
    const c = cookie.split(';')[0] ?? '';
    expect(
      await gate(new Request('https://x.test/ws?as=Kip', { headers: { Cookie: c } }), env('pw')),
    ).toBeNull();
    // a cookie for another password doesn't open it
    expect(
      await gate(new Request('https://x.test/ws', { headers: { Cookie: c } }), env('other')),
    ).not.toBeNull();
  });

  it('never redirects off-site after login', async () => {
    expect((await gate(login('pw', '//evil.test/x'), env('pw')))?.headers.get('Location')).toBe(
      '/index.html',
    );
    expect((await gate(login('pw', 'https://evil.test'), env('pw')))?.headers.get('Location')).toBe(
      '/index.html',
    );
  });
});
