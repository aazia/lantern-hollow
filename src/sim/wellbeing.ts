// Wellbeing pre-check (§16.10). Runs BEFORE any AI call or game mechanic. This is a keyword stub for Phase 0;
// P8 adds the full path (model-side concern flag calibrated in tests/wellbeing/).
// When it fires: no scoring, no memory, no gossip, no logging of the text. A caring, pre-written reply IN
// CHARACTER (LINES.care). The NPC never steps out of the world.

const DISTRESS = [
  /\b(kill|hurt|harm)(ing)? myself\b/i,
  /\bsuicid/i,
  /\bend (it all|my life)\b/i,
  /\bwant to die\b/i,
  /\bdon'?t want to (live|be alive|be here anymore)\b/i,
  /\bself[- ]?harm/i,
  /\bno reason to live\b/i,
  /\bbetter off without me\b/i,
];

export function needsCare(text: string): boolean {
  return DISTRESS.some((re) => re.test(text));
}
