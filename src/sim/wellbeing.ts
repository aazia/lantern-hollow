// Wellbeing pre-check (§16.10). Runs BEFORE any AI call or game mechanic. This is a keyword stub for Phase 0;
// P8 adds the full path (model-side concern flag calibrated in tests/wellbeing/, the crisis panel, pause).
// When it fires: no scoring, no memory, no gossip, no logging of the text. A caring, pre-written reply.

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

/** Out of character on purpose: this is a real person. Shown with the crisis-resources panel. */
export const CARE_REPLY =
  'I want to step outside the story for a moment. What you said sounds really heavy, and you matter more than any game. ' +
  'Please reach out to someone you trust. If you are in the US you can call or text 988 any time, ' +
  'and if you are elsewhere, findahelpline.com lists free, confidential lines near you. The hollow will be here whenever you want to come back.';
