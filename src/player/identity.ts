// Who to connect as. Until accounts (P5, accounts.md §17) the server's dev identity picker decides: `?as=<name>`
// connects as that name; no `?as` means solo play, exactly as before the server existed (CLAUDE.md §9).
// Same rule as server/identity.ts: 1–32 letters, digits, spaces, _ or -.

/** The name to connect as, or null to stay solo. */
export function devIdentity(search: string): string | null {
  const as = new URLSearchParams(search).get('as')?.trim().slice(0, 32);
  return as && /^[\p{L}\p{N} _-]+$/u.test(as) ? as : null;
}
