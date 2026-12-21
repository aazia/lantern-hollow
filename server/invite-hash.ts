// The hash an invite code is stored and looked up by (accounts.md §17): SHA-256 of its canonical form. Adapter-side,
// because Web Crypto is async and the core is not.
import { normaliseInvite } from './core/invites.ts';

export async function inviteHash(typed: string | null): Promise<string | null> {
  const code = typed === null ? null : normaliseInvite(typed);
  if (code === null) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lantern-invite-v1:${code}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
