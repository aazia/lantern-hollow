// Not saying the same thing twice in one conversation (Azia's playtest, 2026-12-16; npcs.md §5.5g). Pure.
// A reply's sentences are compared with what the NPC already said in this conversation; a sentence that is mostly
// the same words as an earlier one is dropped. If nothing new is left, the caller regenerates once.

/** Words that carry no story: ignored when comparing. */
const STOP = new Set(
  'a an and are as at be but by do for from had has have he her his i if in is it its just me my no not of on or our she so that the their them then there they this to too up was we were what when who will with you your yeah yes oh well hm hmm'.split(
    ' ',
  ),
);

const words = (s: string): Set<string> =>
  new Set(
    s
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
      .split(/\s+/)
      .map((w) => w.replace(/^'+|'+$/g, ''))
      .filter((w) => w.length > 1 && !STOP.has(w)),
  );

/** Sentences, keeping their end punctuation. */
export const sentences = (s: string): string[] =>
  (s.match(/[^.!?…]+[.!?…]*["”’)]*/g) ?? []).map((x) => x.trim()).filter(Boolean);

/**
 * How much of sentence `a` is already in `b`: the share of a's content words that b has. Using a's share (not
 * Jaccard) catches a remark repeated inside a longer sentence ("keep your voice down, the rabbit's asleep").
 */
export function overlap(a: string, b: string): number {
  const wa = words(a);
  if (wa.size < 3) return 0; // "Hm-hm." and "Look." aren't repeats worth dropping
  const wb = words(b);
  let n = 0;
  for (const w of wa) if (wb.has(w)) n++;
  return n / wa.size;
}

/** A sentence counts as said already when this much of it is in one earlier sentence. */
export const REPEAT_OVERLAP = 0.6;

/** The reply without sentences the NPC already said in this conversation, and how many were dropped. */
export function dropRepeats(reply: string, earlier: readonly string[]): { text: string; dropped: number } {
  const before = earlier.flatMap(sentences);
  const kept: string[] = [];
  let dropped = 0;
  for (const s of sentences(reply)) {
    if (before.some((b) => overlap(s, b) >= REPEAT_OVERLAP)) dropped++;
    else kept.push(s);
  }
  return { text: kept.join(' '), dropped };
}

/** Whether anything with content is left ("Hm." alone, or nothing, is not a reply). */
export const saysSomething = (text: string): boolean => words(text).size > 0;

/** Ways of winding a talk down (characters' list, #122; npcs.md §5.5g). Stripped unless the player is leaving. */
const WIND_DOWN = [
  /\bthat['’]?ll do\b/i,
  /\bgo easy\b/i,
  /\boff you go\b/i,
  /\bget some (rest|sleep)\b/i,
  /\bgo on,? get\b/i,
  /\b(see|catch) you (around|later|tomorrow|soon)\b/i,
  /\bgood ?night\b/i,
  /\buntil next time\b/i,
  /\bi should (get on|be going|get back)\b/i,
];
/** The player saying they're going: then a goodbye is right. */
const LEAVING =
  /\b(bye|good ?night|gotta go|got to go|have to go|need to go|heading (off|out|home)|see you|going to (bed|sleep)|log(ging)? off|leaving|later!?)\b/i;

/** The reply without wind-down sentences, unless the player's own last line says they're leaving. */
export function dropWindDown(reply: string, playerSaid: string): { text: string; dropped: number } {
  if (LEAVING.test(playerSaid)) return { text: reply, dropped: 0 };
  const kept = sentences(reply).filter((s) => !WIND_DOWN.some((w) => w.test(s)));
  return { text: kept.join(' '), dropped: sentences(reply).length - kept.length };
}

/** Filler sounds and words a reply can open with (Conversation manners: rare, never twice in a conversation). */
const FILLER = /^\s*(hm+(?:-hm+)*|mm+|ah+|okay|ok|listen|well)\b\s*[.,!?…—–-]*\s*/i;

/** The filler a text opens with, lower-cased ("hm-hm"), or null. */
export function openingFiller(text: string): string | null {
  const m = FILLER.exec(text);
  return m?.[1] ? m[1].toLowerCase() : null;
}

/**
 * A reply without its opening filler when the NPC has already opened with one this conversation, or when it's one
 * the NPC never opens with (voice file `neverOpensWith`, e.g. Hank's "Hm-hm"). Only ever strips what leaves a
 * reply with something to say; the rest is capitalised.
 */
export function dropFillerOpener(
  reply: string,
  earlier: readonly string[],
  neverOpensWith: readonly string[] = [],
): { text: string; dropped: boolean } {
  const f = openingFiller(reply);
  if (!f) return { text: reply, dropped: false };
  // "Hm", "Hm.", "hmm…" and "Hmmm," are one filler: case, trailing punctuation and drawn-out letters don't count.
  const norm = (x: string) =>
    x
      .toLowerCase()
      .replace(/[.!?,…\s]+$/, '')
      .replace(/(.)\1+/g, '$1');
  const never = neverOpensWith.some((n) => norm(n) === norm(f));
  const usedBefore = earlier.some((e) => openingFiller(e) !== null);
  if (!never && !usedBefore) return { text: reply, dropped: false };
  const rest = reply.replace(FILLER, '');
  if (!saysSomething(rest)) return { text: reply, dropped: false };
  return { text: rest.charAt(0).toUpperCase() + rest.slice(1), dropped: true };
}

/** Sentences that use a banned word or phrase (voice file `banned` + TOWN_BANNED, §14.8a) are dropped. */
export function dropBanned(reply: string, banned: readonly string[]): { text: string; dropped: number } {
  const bad = banned.map((b) => b.toLowerCase().replace(/[’‘]/g, "'")).filter(Boolean);
  if (!bad.length) return { text: reply, dropped: 0 };
  const hit = (s: string) => {
    const t = ` ${s.toLowerCase().replace(/[’‘]/g, "'")} `;
    return bad.some((b) =>
      new RegExp(`(^|[^a-z'])${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z'])`).test(t),
    );
  };
  const all = sentences(reply);
  const kept = all.filter((s) => !hit(s));
  return { text: kept.join(' '), dropped: all.length - kept.length };
}
