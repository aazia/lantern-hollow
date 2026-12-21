// Edge router (§13.2, §20.1). Stateless: authenticate, then forward to the world's Town DO with a signed
// identity, or serve static files.
import type { Env } from './env.ts';
import { identify, isAdmin, signIdentity } from './identity.ts';
import { gate } from './gate.ts';

export { Town } from './town.ts';
export { Library } from './library.ts';

const SECURITY_HEADERS: Record<string, string> = {
  // The game (now served through the Worker on the preview): three.js loads textures from blob: URLs and decodes
  // with WebAssembly; index.html has one small inline watchdog script (allowed by its hash; client may move it to
  // a file, and must update the hash if it changes it); fonts come from Google Fonts.
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' 'sha256-q0hnYPJltFdTnxxnkslEEpb6j8ZhwhVQI21sLdaUMzU='",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "connect-src 'self' blob:",
    "img-src 'self' data: blob:",
    "frame-ancestors 'none'",
    "base-uri 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  // The microphone is for this page only (proximity voice, plan A); camera and location stay off.
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const locked = await gate(req, env);
    if (locked) return withHeaders(locked);
    const url = new URL(req.url);
    const needsIdentity =
      url.pathname === '/ws' ||
      url.pathname.startsWith('/admin/') ||
      url.pathname.startsWith('/me/') ||
      url.pathname.startsWith('/voice/');
    if (!needsIdentity) return withHeaders(await env.ASSETS.fetch(req));

    const who = await identify(req, env);
    if (!who.ok) return new Response(who.reason, { status: who.status });
    if (url.pathname.startsWith('/admin/') && !isAdmin(who.identity, env))
      return new Response('forbidden', { status: 403 });
    if (!env.INTERNAL_SECRET) return new Response('server misconfigured', { status: 500 });

    const town = env.TOWN.get(env.TOWN.idFromName(env.WORLD_NAME));
    return town.fetch(await signIdentity(req, who.identity, env.INTERNAL_SECRET, Date.now()));
  },

  /** Every 5 minutes (wrangler.toml crons): is the town still ticking? (engineering.md §19.10) */
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    if (!env.INTERNAL_SECRET) return;
    const town = env.TOWN.get(env.TOWN.idFromName(env.WORLD_NAME));
    const req = new Request('https://town.internal/internal/watchdog');
    const res = await town.fetch(
      await signIdentity(
        req,
        { email: 'watchdog@internal', name: 'watchdog' },
        env.INTERNAL_SECRET,
        Date.now(),
      ),
    );
    if (!res.ok) console.log(JSON.stringify({ ev: 'watchdog_failed', status: res.status }));
  },
} satisfies ExportedHandler<Env>;

function withHeaders(res: Response): Response {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  return r;
}
