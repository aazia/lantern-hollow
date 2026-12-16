// The Forum on the server (living-npcs.md §14.7, docs/design/specs/forum.md, LAUNCH-PLAN 7b-3). Once a night
// (03:00–05:00 New York, posted by 06:00) a `forum` job gathers what happened since the last edition (notable
// NPC–NPC talks that may be printed, rumours a gossip spread), lets the director pick (novelty, at most 2 per NPC),
// asks Bernardo to write it (src/sim/prompts/forum.v3.ts), and prints only items that pass code's checks
// (src/sim/forum.ts). Nothing to write about, or the AI can't: a quiet-day line, so the board never looks dead.
// Players get the last 7 days after `welcome`.
import type { ContentLevel } from '../../src/sim/content-level.ts';
import { rateAll, ratingSql } from '../../src/sim/rating.ts';
import type { ForumItem } from '../../shared/forum.ts';
import { loadCast, type Npc } from '../../src/sim/cast.ts';
import { hollowTime, type Clock } from '../../src/sim/clock.ts';
import { PRIORITY } from '../../src/sim/config.ts';
import type { ForumCandidate } from '../../src/sim/director.ts';
import { edition, FORMAT, ForumOutput, type ForumSource, type PrintItem } from '../../src/sim/forum.ts';
import { forumSystem } from '../../src/sim/prompts/forum.v3.ts';
import { makeNonce, recordsRule, renderRecords } from '../../src/sim/records.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { TownDirector } from './director.ts';
import type { JobHandler } from './jobs.ts';
import augieCast from '../../content/cast/augie.json' with { type: 'json' };
import augieVoice from '../../content/cast/augie.voice.json' with { type: 'json' };
import bagelCast from '../../content/cast/bagel.json' with { type: 'json' };
import bagelVoice from '../../content/cast/bagel.voice.json' with { type: 'json' };
import bernardoCast from '../../content/cast/bernardo.json' with { type: 'json' };
import bernardoVoice from '../../content/cast/bernardo.voice.json' with { type: 'json' };
import hankCast from '../../content/cast/hank.json' with { type: 'json' };
import hankVoice from '../../content/cast/hank.voice.json' with { type: 'json' };
import luneCast from '../../content/cast/lune.json' with { type: 'json' };
import luneVoice from '../../content/cast/lune.voice.json' with { type: 'json' };
import simoneCast from '../../content/cast/simone.json' with { type: 'json' };
import simoneVoice from '../../content/cast/simone.voice.json' with { type: 'json' };

/** The founders, whether or not they've joined the town yet: the writer is Bernardo, and names are checked against all. */
export const FOUNDERS: readonly Npc[] = loadCast([
  { cast: augieCast, voice: augieVoice },
  { cast: bagelCast, voice: bagelVoice },
  { cast: bernardoCast, voice: bernardoVoice },
  { cast: hankCast, voice: hankVoice },
  { cast: luneCast, voice: luneVoice },
  { cast: simoneCast, voice: simoneVoice },
]);
const WRITER = FOUNDERS.find((n) => n.id === 'bernardo') as Npc;

const KEEP_MS = 7 * 86_400_000;
const DAY_MS = 86_400_000;

export interface ForumDeps {
  sql: Sql;
  clock: Clock;
  llm: Llm;
  director: TownDirector;
  seed: string;
  playerNames: () => string[];
  log: (e: Record<string, unknown>) => void;
}

export interface ForumJob {
  dayKey: string;
}

type Written = {
  out: ForumOutput | null;
  sources: [string, ForumSource][];
  keys: string[];
  actors: string[];
};

export class ForumDesk {
  constructor(private readonly d: ForumDeps) {}

  /** Write tonight's edition if it's time and not yet done (the job's dedupe key makes this once a day). */
  due(now: number): ForumJob | null {
    const t = hollowTime(now);
    return t.hour >= 3 && t.hour < 5 ? { dayKey: t.dayKey } : null;
  }

  /** What may be printed since the last edition: talks that weren't confidences (unless a gossip spread one, as a rumour), and rumours. */
  sources(now: number): { sources: ForumSource[]; candidates: ForumCandidate[] } {
    const since =
      this.d.sql.one<{ at: number | null }>('SELECT MAX(at) AS at FROM forum_items')?.at ?? now - DAY_MS;
    const talks = this.d.sql.all<{
      id: string;
      a: string;
      b: string;
      summary: string;
      notable: number;
      episode_id: string;
    }>(
      `SELECT t.id, t.a, t.b, e.summary, e.notable, t.episode_id FROM npc_talks t JOIN episodes e ON e.id = t.episode_id
       WHERE t.at > ? AND t.ambient = 0 AND t.confidence = 0 AND e.notable >= 2 AND e.taint = 0 ORDER BY t.at`,
      since,
    );
    const rumours = this.d.sql.all<{ id: string; by_npc: string; about: string; text: string }>(
      'SELECT id, by_npc, about, text FROM gossip WHERE at > ? AND taint = 0 ORDER BY at',
      since,
    );
    const sources: ForumSource[] = [];
    const candidates: ForumCandidate[] = [];
    for (const t of talks) {
      const bondChange =
        this.d.sql.one<{ n: number | null }>(
          'SELECT MAX(ABS(delta)) AS n FROM bond_events WHERE episode_id = ?',
          t.episode_id,
        )?.n ?? 0;
      const before =
        this.d.sql.one<{ n: number }>(
          'SELECT COUNT(*) AS n FROM npc_talks WHERE ambient = 0 AND at < (SELECT at FROM npc_talks WHERE id = ?) AND ((a = ? AND b = ?) OR (a = ? AND b = ?))',
          t.id,
          t.a,
          t.b,
          t.b,
          t.a,
        )?.n ?? 0;
      sources.push({ id: t.id, kind: 'talk', npcs: [t.a, t.b], text: t.summary });
      candidates.push({
        key: `talk:${t.id}`,
        npcs: [t.a, t.b],
        bondChange,
        first: before === 0,
        notable: t.notable,
      });
    }
    for (const r of rumours) {
      const about = JSON.parse(r.about) as string[];
      sources.push({ id: r.id, kind: 'rumour', npcs: [...new Set([r.by_npc, ...about])], text: r.text });
      candidates.push({ key: `rumour:${r.id}`, npcs: about, bondChange: 0, notable: 2 });
    }
    return { sources, candidates };
  }

  handler(): JobHandler<ForumJob, Written> {
    return {
      run: async ({ dayKey }) => {
        const now = this.d.clock.now();
        const all = this.sources(now);
        const picked = this.d.director.forumPicks(all.candidates);
        const keys = picked.map((c) => c.key);
        const ids = new Set(keys.map((k) => k.slice(k.indexOf(':') + 1)));
        const sources = all.sources.filter((s) => ids.has(s.id));
        const actors = [...new Set(picked.flatMap((c) => c.npcs))];
        const base = { sources: sources.map((s): [string, ForumSource] => [s.id, s]), keys, actors };
        if (sources.length === 0) return { out: null, ...base };
        const nonce = makeNonce(createRng(`${this.d.seed}:forum:${dayKey}`));
        const name = (id: string) => FOUNDERS.find((n) => n.id === id)?.name ?? id;
        const user = [
          `Records for this turn use nonce "${nonce}".`,
          `This is the edition for ${dayKey}.`,
          `What happened (id, kind, about whom; then the record):\n${sources
            .map(
              (s) =>
                `- ${s.id} (${s.kind}, about ${s.npcs.map(name).join(' and ')}):\n${renderRecords(
                  [
                    {
                      id: s.id,
                      source: 'system',
                      speakerId: 'town',
                      speakerName: s.kind === 'rumour' ? 'a rumour' : 'what passed',
                      kind: s.kind === 'rumour' ? 'said' : 'reflection',
                      taint: false,
                      flagged: false,
                      text: s.text,
                    },
                  ],
                  nonce,
                )}`,
            )
            .join('\n')}`,
          'Write the edition, in JSON.',
        ].join('\n\n');
        const res = await this.d.llm.call({
          job: 'chronicle',
          system: `${forumSystem(WRITER, FOUNDERS, FORMAT)}\n\n${recordsRule()}`,
          user,
          nonce,
          schema: ForumOutput,
          priority: PRIORITY.chronicle,
          npcId: WRITER.id,
          mock: () => ({
            items: sources.slice(0, 1).map((s) => ({
              kind: s.kind === 'rumour' ? 'rumour' : 'notable',
              headline: s.kind === 'rumour' ? 'Heard at the river' : 'A word at the fire',
              body:
                s.kind === 'rumour'
                  ? 'It is said that something passed between them.'
                  : 'Something passed between them. It was noted.',
              byline: 'B.S.',
              names: [],
              sources: [s.id],
            })),
          }),
        });
        if (!res.ok) this.d.log({ ev: 'forum_ai_failed', why: res.reason });
        return { out: res.ok ? res.value : null, ...base };
      },
      apply: (w, { dayKey }) => this.print(dayKey, w),
      fallback: ({ dayKey }) => this.print(dayKey, { out: null, sources: [], keys: [], actors: [] }),
    };
  }

  /** Inside the job's transaction: check, print, and tell the director what was printed (novelty). */
  private print(dayKey: string, w: Written): void {
    const now = this.d.clock.now();
    if (this.d.sql.one('SELECT 1 AS x FROM forum_items WHERE date = ?', dayKey)) return;
    const rng = createRng(`${this.d.seed}:quiet:${dayKey}`);
    const { items, cut } = edition(w.out, new Map(w.sources), FOUNDERS, this.d.playerNames(), WRITER, rng);
    items.forEach((it: PrintItem, i) =>
      this.d.sql.run(
        'INSERT INTO forum_items (id, date, kind, headline, body, ps, byline, names, sources, ord, at, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        `forum-${dayKey}-${i + 1}`,
        dayKey,
        it.kind,
        it.headline,
        it.body,
        it.ps ?? null,
        it.byline,
        JSON.stringify(it.names),
        JSON.stringify(it.sources),
        i,
        now,
        rateAll(it.headline, it.body, it.ps),
      ),
    );
    const printed = new Set(items.flatMap((it) => it.sources));
    this.d.director.logEvent({
      kind: 'forumIssue',
      actors: [...new Set(items.flatMap((it) => it.names))],
      at: now,
      keys: w.keys.filter((k) => printed.has(k.slice(k.indexOf(':') + 1))),
    });
    this.d.sql.run('DELETE FROM forum_items WHERE at < ?', now - 30 * DAY_MS);
    this.d.log({ ev: 'forum_printed', dayKey, items: items.length, cut });
  }

  /** The last 7 days for one player, and when they last saw it (then marks it seen). */
  /** The Forum for one reader: a young reader gets only the items rated 'all' (content levels). */
  forPlayer(
    playerId: string,
    level: ContentLevel = 'young',
  ): {
    masthead: string;
    tagline: string;
    lastVisit: number | null;
    items: ForumItem[];
  } {
    const now = this.d.clock.now();
    const lastVisit =
      this.d.sql.one<{ at: number }>('SELECT at FROM forum_seen WHERE player_id = ?', playerId)?.at ?? null;
    this.d.sql.run(
      'INSERT INTO forum_seen (player_id, at) VALUES (?, ?) ON CONFLICT (player_id) DO UPDATE SET at = excluded.at',
      playerId,
      now,
    );
    const items = this.d.sql
      .all<{
        id: string;
        date: string;
        kind: ForumItem['kind'];
        headline: string;
        body: string;
        ps: string | null;
        byline: string;
        at: number;
      }>(
        `SELECT id, date, kind, headline, body, ps, byline, at FROM forum_items WHERE at >= ? AND ${ratingSql(level)}
         ORDER BY date DESC, ord`,
        now - KEEP_MS,
      )
      .map((r) => ({
        id: r.id,
        date: r.date,
        kind: r.kind,
        headline: r.headline,
        body: r.body,
        ...(r.ps && { ps: r.ps }),
        byline: r.byline,
        postedAt: r.at,
      }));
    return { masthead: FORMAT.masthead, tagline: FORMAT.tagline, lastVisit, items };
  }
}
