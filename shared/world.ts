// World facts shared by client and server. Ground is 220 × 480 m centred on the origin (index.html: GW, GL).
export const WORLD = {
  halfWidth: 110,
  halfLength: 240,
  /** Fastest legitimate movement, metres per second (running + jump), with headroom for jitter. */
  maxSpeed: 14,
  /** The test NPC's conversation reach (§3: Space talks within ~3 m; the server allows a little slack). */
  talkRange: 4,
  /** A whisper (`/w`, multiplayer.md §12) reaches only players this close to the speaker, metres. */
  whisperM: 3,
} as const;
