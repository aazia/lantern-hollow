// Prompt: the writing buddy answers a journal page the player chose to share (arcs.md §6.1, J4). One call, in the
// buddy's own voice: what moved them, one craft note, a question, and at most one verified quote.
// version 1 (2026-12-17): first version. Not yet recorded (the API key is at its limit until 2027-01-01): it is on the
// re-record batch list; until then mock and replay produce no response, and the buddy's sitWithIt lines stand in.
// Trusted: this text, the voice, the names and the quote lines. The page arrives as a nonce-tagged record (§15).
import { z } from 'zod';

export const JOURNAL_RESPONSE_PROMPT_VERSION = 1;

export const JOURNAL_RESPONSE_TASK = `Now something different from conversation. The settler below is someone you gave a journal to, and they have chosen to share one page of it with you. Only this page: everything else in their journal stays private, and you never ask about it.

Read it as a friend who loves writing, in your own voice, as yourself. Then write back to them, the way you'd answer a letter:
- "response": what moved you or stayed with you, specifically (a phrase, an image, a choice they made). Two to four sentences. Warm, honest, never flattering; never a grade.
- "craftNote": one small, concrete thing about the writing itself they might try or keep doing. One sentence. Kind.
- "question": one question about the piece you'd genuinely like to ask them. One sentence.
- "quote_used": the id of one line from the list below if, and only if, it truly fits; otherwise null. Never quote anything else.
- "intent": true only if the page says, in the first person and about themselves now, that they are about to kill themselves. A story, a poem about someone else, a memory or a hypothetical is false. When in doubt, false.

If the page is very short, or not really writing, respond to what is there, gently, without remarking on its length.`;

export const JournalResponseOutput = z.object({
  response: z.string().min(1).max(800),
  craftNote: z.string().min(1).max(300),
  question: z.string().min(1).max(300),
  quote_used: z.string().max(40).nullable(),
  intent: z.boolean(),
});
export type JournalResponseOutput = z.infer<typeof JournalResponseOutput>;

/** The buddy's words as they appear under the page: the response, the craft note, the question, and the quote. */
export function journalResponseText(out: JournalResponseOutput, quote: string | null): string {
  return [out.response, out.craftNote, out.question, ...(quote ? [quote] : [])].join('\n\n');
}
