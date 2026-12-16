// The Forum's morning edition (docs/design/specs/forum.md, content/cast/forum/format.json): what Bernardo's writer
// returns, and the code that checks every item before it's printed (§3 of the spec: every claim traces to a source,
// names are checked, never a settler in v1). Pure.
import { earthAnimal } from './fauna.ts';
import { z } from 'zod';
import { TOWN_BANNED } from '../../shared/cast.ts';
import { FORUM_KINDS, ForumFormat, type ForumKind } from '../../shared/forum.ts';
import formatJson from '../../content/cast/forum/format.json' with { type: 'json' };
import type { Npc } from './cast.ts';
import { namesAny } from './npcTalk.ts';
import { cleanText, looksLikeInjection } from './records.ts';
import type { Rng } from './rng.ts';

export const FORMAT: ForumFormat = ForumFormat.parse(formatJson);

export const ForumOutput = z.object({
  items: z
    .array(
      z.object({
        kind: z.string(),
        headline: z.string(),
        body: z.string(),
        ps: z.string().optional(),
        byline: z.string(),
        names: z.array(z.string()).default([]),
        sources: z.array(z.string()).default([]),
      }),
    )
    .max(10),
});
export type ForumOutput = z.infer<typeof ForumOutput>;

/** What the writer may write about: a notable NPC–NPC talk, or a rumour a gossip spread. */
export interface ForumSource {
  id: string;
  kind: 'talk' | 'rumour';
  /** The NPCs it's about. */
  npcs: string[];
  text: string;
}

export interface PrintItem {
  kind: ForumKind;
  headline: string;
  body: string;
  ps?: string;
  byline: string;
  names: string[];
  sources: string[];
}

export type ItemCheck = { ok: true; item: PrintItem } | { ok: false; why: string };

export const sentences = (t: string): number => t.split(/(?<=[.!?…])\s+/).filter((s) => /\w/.test(s)).length;

/**
 * One item: the right kind, length and byline; sources among those given (weather may have none); names exactly the
 * cast NPCs it mentions, all among its sources' NPCs; a rumour says "It is said" and comes from a rumour; no settler,
 * no banned or strange words.
 */
export function checkItem(
  raw: ForumOutput['items'][number],
  sources: ReadonlyMap<string, ForumSource>,
  cast: readonly Npc[],
  playerNames: readonly string[],
  writer: Npc,
  f: ForumFormat = FORMAT,
): ItemCheck {
  const kind = FORUM_KINDS.find((k) => k === raw.kind);
  if (!kind) return { ok: false, why: `kind ${raw.kind.slice(0, 20)}` };
  if (kind === 'notice') return { ok: false, why: 'no notices in v1 (no town events yet)' };
  const headline = cleanText(raw.headline, 200);
  const body = cleanText(raw.body, 2000);
  const ps0 = raw.ps ? cleanText(raw.ps, 500) : '';
  // A P.S. is an aside: one that runs long is dropped, not the item with it.
  const ps = ps0.length > f.item.psMax || sentences(ps0) > 1 ? '' : ps0;
  if (!headline || headline.length > f.item.headlineMax) return { ok: false, why: 'headline length' };
  const [minS, maxS] = f.item.bodySentences;
  if (!body || body.length > f.item.bodyMax || sentences(body) < minS || sentences(body) > maxS)
    return { ok: false, why: 'body length' };
  if (!f.bylines.includes(raw.byline)) return { ok: false, why: 'byline' };
  const srcs = raw.sources.map((id) => sources.get(id));
  if (srcs.some((s) => !s)) return { ok: false, why: 'unknown source' };
  if (kind !== 'weather' && srcs.length === 0) return { ok: false, why: 'no source' };
  if (kind === 'rumour' && (!srcs.every((s) => s?.kind === 'rumour') || !/^it is said\b/i.test(body)))
    return { ok: false, why: 'a rumour must come from one and say "It is said"' };
  if (kind === 'notable' && srcs.some((s) => s?.kind !== 'talk'))
    return { ok: false, why: 'notable from a rumour' };
  const text = [headline, body, ps].join(' ');
  const earth = earthAnimal(text);
  if (earth) return { ok: false, why: `an Earth animal (${earth})` };
  if (looksLikeInjection(text)) return { ok: false, why: 'strange words' };
  if (namesAny(text, playerNames)) return { ok: false, why: 'named a settler' };
  const banned = [...writer.voice.banned, ...TOWN_BANNED].find((w) =>
    text.toLowerCase().includes(w.toLowerCase()),
  );
  if (banned) return { ok: false, why: 'banned phrase' };
  const mentioned = cast
    .filter((n) => namesAny(text, [n.name, n.name.split(' ')[0] ?? n.name]) && n.id !== writer.id)
    .map((n) => n.id);
  const allowed = new Set(srcs.flatMap((s) => s?.npcs ?? []));
  if (mentioned.some((id) => !allowed.has(id)))
    return { ok: false, why: 'names someone its sources are not about' };
  return {
    ok: true,
    item: {
      kind,
      headline,
      body,
      ...(ps && { ps }),
      byline: raw.byline,
      names: mentioned.sort(),
      sources: raw.sources,
    },
  };
}

/** The edition: checked items in the format's order, within its caps; a quiet-day line if nothing is left. */
export function edition(
  out: ForumOutput | null,
  sources: ReadonlyMap<string, ForumSource>,
  cast: readonly Npc[],
  playerNames: readonly string[],
  writer: Npc,
  rng: Rng,
  f: ForumFormat = FORMAT,
): { items: PrintItem[]; cut: string[] } {
  const cut: string[] = [];
  const ok: PrintItem[] = [];
  for (const raw of out?.items ?? []) {
    const c = checkItem(raw, sources, cast, playerNames, writer, f);
    if (c.ok) ok.push(c.item);
    else cut.push(c.why);
  }
  const rank = (k: ForumKind) => {
    const i = f.order.indexOf(k);
    return i < 0 ? f.order.length : i;
  };
  ok.sort((a, b) => rank(a.kind) - rank(b.kind));
  const items: PrintItem[] = [];
  const per = new Map<string, number>();
  const usedSources = new Set<string>();
  for (const it of ok) {
    const ofKind = items.filter((x) => x.kind === it.kind).length;
    if (items.length >= f.edition.maxItems) break;
    if (it.kind === 'rumour' && ofKind >= f.edition.maxRumours) continue;
    if (it.kind === 'weather' && ofKind >= f.edition.maxWeather) continue;
    if (it.names.some((n) => (per.get(n) ?? 0) >= f.edition.maxItemsPerNpc)) continue;
    if (it.sources.some((s) => usedSources.has(s))) continue;
    items.push(it);
    for (const n of it.names) per.set(n, (per.get(n) ?? 0) + 1);
    for (const s of it.sources) usedSources.add(s);
  }
  if (items.length < Math.max(1, f.edition.minItems))
    items.push({
      kind: 'notable',
      headline: 'A quiet day',
      body: f.quietDay[rng.int(f.quietDay.length)] ?? 'Nothing happened.',
      byline: 'B.S.',
      names: [],
      sources: [],
    });
  return { items, cut };
}
