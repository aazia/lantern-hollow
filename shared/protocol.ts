// Wire protocol version (§19.3). Bump on any breaking change to shared/messages.ts.
// The server accepts PROTOCOL_VERSION and PROTOCOL_VERSION - 1 for a short deploy window.
export const PROTOCOL_VERSION = 1;
export const MIN_PROTOCOL_VERSION = 1;

/** Hard caps enforced before parsing (§20.3). */
export const MAX_MESSAGE_BYTES = 4096;
/** Only these may be longer, up to MAX_LONG_MESSAGE_BYTES: a journal draft (arcs.md §6.1, 20,000 characters). */
export const LONG_MESSAGE_TYPES: readonly string[] = ['journalSave'];
export const MAX_LONG_MESSAGE_BYTES = 64 * 1024;
export const MAX_SAY_CHARS = 500;
export const MAX_NAME_CHARS = 32;
/** Player chat (multiplayer.md §12): one line, like a speech bubble. */
export const MAX_CHAT_CHARS = 300;

/** How often clients send movement, and how often the server relays it (§13.1: ~10×/s). */
export const MOVE_SEND_HZ = 10;
export const RELAY_HZ = 10;
