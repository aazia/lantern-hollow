// Simone's tip (plan B6): the data and the words. The server chooses a real spot; this only writes it down.
import { z } from 'zod';

const line = z.string().trim().min(1).max(300);
export const TipsFile = z.strictObject({
  $comment: z.string().optional(),
  giver: z.string().min(1),
  cooldownH: z.number().positive().max(240),
  lines: z.strictObject({ timed: line, untimed: line }),
});
export type TipsRules = z.infer<typeof TipsFile>;

/** The line, with each {slot} filled in one pass (a name is never read as a pattern). `when` empty: the untimed line. */
export function tipLine(
  rules: TipsRules,
  v: { name: string; where: string; look: string; when?: string },
): string {
  const t = v.when ? rules.lines.timed : rules.lines.untimed;
  const vals: Record<string, string> = { name: v.name, where: v.where, look: v.look, when: v.when ?? '' };
  return t.replace(/\{(name|where|look|when)\}/g, (_m, k: string) => vals[k] ?? '');
}
