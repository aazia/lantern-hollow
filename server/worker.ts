// Edge router (§13.2, §20.1). Stateless: authenticate, then forward to the world's Town DO with a signed
// identity, or serve static files.
import type { Env } from './env.ts';
import { identify, isAdmin, signIdentity } from './identity.ts';

export { Town } from './town.ts';
export { Library } from './library.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const needsIdentity = url.pathname === '/ws' || url.pathname.startsWith('/admin/');
    if (!needsIdentity) return withHeaders(await env.ASSETS.fetch(req));

    const who = await identify(req, env);
    if (!who.ok) return new Response(who.reason, { status: who.status });
    if (url.pathname.startsWith('/admin/') && !isAdmin(who.identity, env))
      return new Response('forbidden', { status: 403 });
    if (!env.INTERNAL_SECRET) return new Response('server misconfigured', { status: 500 });

    const town = env.TOWN.get(env.TOWN.idFromName(env.WORLD_NAME));
    return town.fetch(await signIdentity(req, who.identity, env.INTERNAL_SECRET, Date.now()));
  },
} satisfies ExportedHandler<Env>;

function withHeaders(res: Response): Response {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  return r;
}
