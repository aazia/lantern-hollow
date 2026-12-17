// Who is this? (§13.3, §20.1, §20.10). Identity comes only from a verified Cloudflare Access JWT, or in local
// dev from the dev identity picker. The Worker then hands the DO a signed identity header; the DO accepts
// nothing else.
import type { Env } from './env.ts';
import { passedGate } from './gate.ts';

export interface Identity {
  email: string;
  name: string;
}

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const fromB64url = (s: string): Uint8Array =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) =>
    c.charCodeAt(0),
  );

export type IdentityResult = { ok: true; identity: Identity } | { ok: false; status: number; reason: string };

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Where dev identities (`?as=<name>`, anyone can be anyone, `?as=admin` included) may be honoured (§15): a local
 * address, or behind the staging password gate. A Worker deployed by mistake from the dev config, on a public address
 * with no gate, must not hand out Azia's admin view, so there DEV_IDENTITY is refused, not trusted.
 */
export async function devIdentityAllowed(req: Request, env: Env): Promise<boolean> {
  return LOCAL_HOSTS.has(new URL(req.url).hostname) || (await passedGate(req, env));
}

export async function identify(req: Request, env: Env): Promise<IdentityResult> {
  if (env.DEV_IDENTITY === 'true') {
    if (!(await devIdentityAllowed(req, env)))
      return { ok: false, status: 403, reason: 'dev identity is for local and gated previews only' };
    // The dev page asks for a name; anyone can be anyone.
    const as = new URL(req.url).searchParams.get('as')?.trim().slice(0, 32);
    if (!as || !/^[\p{L}\p{N} _-]+$/u.test(as))
      return { ok: false, status: 400, reason: 'dev identity: pass ?as=<name>' };
    return { ok: true, identity: { email: `${as.toLowerCase().replace(/\s+/g, '-')}@dev.local`, name: as } };
  }
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD)
    return { ok: false, status: 503, reason: 'Access is not configured' };
  const token = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return { ok: false, status: 401, reason: 'no Access token' };
  const claims = await verifyAccessJwt(token, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD);
  if (!claims) return { ok: false, status: 401, reason: 'bad Access token' };
  return { ok: true, identity: { email: claims.email, name: claims.email.split('@')[0] ?? 'settler' } };
}

let certCache: { at: number; keys: JsonWebKey[] } | undefined;

async function verifyAccessJwt(token: string, team: string, aud: string): Promise<{ email: string } | null> {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  let header: { kid?: string; alg?: string },
    payload: { aud?: string | string[]; email?: string; exp?: number; iss?: string };
  try {
    header = JSON.parse(new TextDecoder().decode(fromB64url(h)));
    payload = JSON.parse(new TextDecoder().decode(fromB64url(p)));
  } catch {
    return null;
  }
  if (header.alg !== 'RS256') return null;
  if (!certCache || Date.now() - certCache.at > 3_600_000) {
    const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
    if (!r.ok) return null;
    certCache = { at: Date.now(), keys: ((await r.json()) as { keys: JsonWebKey[] }).keys };
  }
  const jwk = certCache.keys.find((k) => (k as JsonWebKey & { kid?: string }).kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64url(s), enc.encode(`${h}.${p}`));
  if (!ok) return null;
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(aud)) return null;
  if (!payload.exp || payload.exp * 1000 < Date.now()) return null;
  if (payload.iss !== `https://${team}`) return null;
  if (!payload.email) return null;
  return { email: payload.email.toLowerCase() };
}

const HEADER = 'X-LH-Identity';
const MAX_AGE_MS = 30_000;

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/** Worker side: attach a signed identity to the request forwarded to the DO. */
export async function signIdentity(
  req: Request,
  id: Identity,
  secret: string,
  nowMs: number,
): Promise<Request> {
  const body = b64url(enc.encode(JSON.stringify({ ...id, t: nowMs })));
  const headers = new Headers(req.headers);
  headers.set(HEADER, `${body}.${await hmac(secret, body)}`);
  return new Request(req, { headers });
}

/** DO side: accept only identities the Worker signed in the last few seconds. */
export async function readIdentity(req: Request, secret: string, nowMs: number): Promise<Identity | null> {
  const raw = req.headers.get(HEADER);
  const [body, sig] = raw?.split('.') ?? [];
  if (!body || !sig || !secret) return null;
  if (!timingSafeEqual(sig, await hmac(secret, body))) return null;
  try {
    const v = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Identity & { t: number };
    if (Math.abs(nowMs - v.t) > MAX_AGE_MS) return null;
    return { email: v.email, name: v.name };
  } catch {
    return null;
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export const isAdmin = (id: Identity, env: Env): boolean =>
  !!env.ADMIN_EMAIL && id.email === env.ADMIN_EMAIL.toLowerCase();
