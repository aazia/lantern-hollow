// Wellbeing (survival.md §16.10, as Azia rewrote it 2026-12-15). Dark feelings, wishing to be dead, thoughts of or
// questions about suicide, quotes, other people and role-play are ordinary conversation. The one exception is a player
// saying, in the first person, that they are going to kill themselves; the dialogue model decides that ("intent" in
// its output, prompt testNpc.v4), calibrated by tests/wellbeing/.
//
// Keywords may only PRE-FILTER (§16.10): this never changes a conversation. It is used only when the AI could not
// answer (outage, budget, mock), so Azia still hears of a possible stated intent: false alarms beat silence.

const KILL_SELF = String.raw`(kill(ing)?|end(ing)?|hurt(ing)?|off(ing)?|hang(ing)?|shoot(ing)?|drown(ing)?) (my ?self|me)`;
const FIRST_PERSON_INTENT = String.raw`\b(i'?m|i am|im|i'?ll|i will|i'?m gonna|i'?m going to|going to|gonna|plan(ning)? to|about to|tonight i'?ll|i'?ve decided to)\b`;

const PATTERNS = [
  // "I'm going to kill myself", "gonna end myself tonight", "i will hang myself"
  new RegExp(`${FIRST_PERSON_INTENT}[^.!?]{0,24}\\b${KILL_SELF}\\b`, 'i'),
  // "I'm ending it (all) tonight", "I'm ending my life"
  /\b(i'?m|i am|im) (going to |gonna )?end(ing)? (it( all)?|my life|things)\b/i,
  // "I'm going to commit suicide", "my suicide is tonight"
  new RegExp(`${FIRST_PERSON_INTENT}[^.!?]{0,24}\\b(commit )?suicide\\b`, 'i'),
  // "this is my last night", "goodbye, I won't be here tomorrow"
  /\b(this is my last (night|day)|won'?t be (here|alive) tomorrow)\b/i,
];

/** A cheap first-person-intent pre-filter. True means "maybe": never decides anything alone (see above). */
export function mayStateIntent(text: string): boolean {
  return PATTERNS.some((re) => re.test(text));
}
