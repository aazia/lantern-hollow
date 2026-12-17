// A shared-password gate for the staging preview (hosting.md §13.3), until Cloudflare Access is set up (P5). Off
// unless the STAGING_PASSWORD secret is set. The password is typed once on a small page; the Worker then sets an
// HttpOnly cookie holding an HMAC of it (never the password), which the browser also sends on the WebSocket.

const COOKIE = 'lh_gate';
const PAGE = '/__gate';
const MAX_AGE_S = 30 * 24 * 3600;

async function token(password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('lantern-gate-v1'));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Same length and content, without stopping at the first difference. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const cookieOf = (req: Request, name: string) =>
  (req.headers.get('Cookie') ?? '')
    .split(';')
    .map((c) => c.trim().split('='))
    .find(([k]) => k === name)?.[1];

/** Only same-site paths, so the gate can't be used to bounce people elsewhere. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/index.html');

function page(next: string, wrong: boolean): Response {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Lantern Hollow (preview)</title>
<meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">
<style>body{background:#0e1f24;color:#f3e6cf;font:18px system-ui;display:grid;place-items:center;height:100vh;margin:0}
form{display:grid;gap:12px;width:280px}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #6a8a8a}
input{background:#1b3036;color:inherit}button{background:#e8a050;color:#1b1b1b;cursor:pointer}p{margin:0;color:#ffb0a0}</style>
</head><body><form method="post" action="${PAGE}?next=${encodeURIComponent(next)}">
<h1 style="font-size:22px;margin:0">Lantern Hollow</h1><label>Preview password<br>
<input name="password" type="password" autocomplete="current-password" autofocus required></label>
${wrong ? '<p>That isn’t it. Try again.</p>' : ''}<button>Enter</button></form></body></html>`;
  return new Response(html, {
    status: wrong ? 401 : 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** Did this request pass the gate: the password is set and the request carries its cookie? */
export async function passedGate(
  req: Request,
  env: { STAGING_PASSWORD?: string | undefined },
): Promise<boolean> {
  const password = env.STAGING_PASSWORD;
  if (!password) return false;
  const have = cookieOf(req, COOKIE);
  return Boolean(have && same(have, await token(password)));
}

/** null = let the request through; otherwise the gate's own response. */
export async function gate(
  req: Request,
  env: { STAGING_PASSWORD?: string | undefined },
): Promise<Response | null> {
  const password = env.STAGING_PASSWORD;
  if (!password) return null;
  const url = new URL(req.url);
  const expected = await token(password);
  if (url.pathname === PAGE) {
    const next = safeNext(url.searchParams.get('next'));
    if (req.method !== 'POST') return page(next, false);
    const typed = String((await req.formData()).get('password') ?? '');
    if (!same(await token(typed), expected)) return page(next, true);
    return new Response(null, {
      status: 303,
      headers: {
        Location: next,
        'Set-Cookie': `${COOKIE}=${expected}; Path=/; Max-Age=${MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }
  const have = cookieOf(req, COOKIE);
  if (have && same(have, expected)) return null;
  if (url.pathname === '/ws' || url.pathname.startsWith('/admin/'))
    return new Response('locked', { status: 401 });
  return Response.redirect(`${url.origin}${PAGE}?next=${encodeURIComponent(url.pathname + url.search)}`, 302);
}
