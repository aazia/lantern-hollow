// The design docs as sections the Well-keeper can look up (living-npcs.md §14.12a, task 13): it carries CLAUDE.md
// and a one-line-per-section index; it asks for sections by id and the server sends them. Pure: parsed from the
// bundle (server/docs-bundle.ts, `# FILE: <path>` markers) at load. The model only ever names ids from the index;
// the server maps ids to text, so a lookup can't reach anything outside the bundle.
import { DOC_LOOKUP } from '../../src/sim/config.ts';

export interface DocSection {
  /** `<doc>#<number or slug>`, e.g. `living-npcs#14.12a`, `specs/trials#the-verdict`. */
  id: string;
  file: string;
  heading: string;
  text: string;
  summary: string;
}

export interface DocLibrary {
  /** CLAUDE.md in full (it goes in every prompt). */
  claudeMd: string;
  sections: readonly DocSection[];
  byId: ReadonlyMap<string, DocSection>;
}

const FILE = /^# FILE: (.+)$/;

/** The bundle back into files, in order. */
export function splitFiles(bundle: string): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  for (const chunk of bundle.split(/\n\n(?=# FILE: )/)) {
    const nl = chunk.indexOf('\n');
    const m = FILE.exec(nl < 0 ? chunk : chunk.slice(0, nl));
    if (m?.[1]) out.push({ file: m[1].trim(), text: chunk.slice(nl + 1).replace(/^\n/, '') });
  }
  return out;
}

/** `docs/design/specs/trials.md` → `specs/trials`; `docs/LAUNCH-PLAN.md` → `launch-plan`. */
export function docKey(file: string): string {
  return file
    .replace(/^docs\/design\//, '')
    .replace(/^docs\//, '')
    .replace(/\.md$/, '')
    .toLowerCase();
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
    .replace(/-$/, '') || 'section';

/** The section number a heading starts with (`14.12a`, `5.3`, `0`), if any. */
const NUMBERED = /^(?:§\s*)?(\d+(?:\.\d+)*[a-z]?)[.):]?\s/;

function summarise(body: string): string {
  const plain = body
    .replace(/```[\s\S]*?(```|$)/g, '')
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim())
    .filter((l) => l && !/^[|#`>]/.test(l) && !/\S {3,}\S/.test(l))
    .join(' ')
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  const first = /^(.+?[.!?])(?:\s|$)/.exec(plain)?.[1] ?? plain;
  return first.length > DOC_LOOKUP.summaryChars ? `${first.slice(0, DOC_LOOKUP.summaryChars - 1)}…` : first;
}

/** One file's `##`/`###` sections (headings inside code fences don't count), plus its intro if it has one. */
function fileSections(file: string, text: string): Omit<DocSection, 'id'>[] & { key?: string }[] {
  const lines = text.split('\n');
  const parts: { heading: string; lines: string[] }[] = [{ heading: '', lines: [] }];
  let fence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) fence = !fence;
    const h = fence ? null : /^#{2,3} (.+)$/.exec(line);
    if (h?.[1]) parts.push({ heading: h[1].trim(), lines: [line] });
    else parts.at(-1)?.lines.push(line);
  }
  const out: Omit<DocSection, 'id'>[] = [];
  for (const p of parts) {
    const body = p.lines.join('\n').trim();
    const heading = p.heading || 'Introduction';
    const content = p.heading ? body.split('\n').slice(1).join('\n') : body.replace(/^# .*\n?/, '');
    if (!content.trim()) continue;
    for (const [i, chunk] of chunked(body).entries())
      out.push({
        file,
        heading: i ? `${heading} (part ${i + 1})` : heading,
        text: chunk,
        summary: summarise(i ? chunk : content),
      });
  }
  return out;
}

/** Splits a section longer than the cap at paragraph breaks. */
function chunked(text: string): string[] {
  const max = DOC_LOOKUP.sectionMaxChars;
  if (text.length <= max) return [text];
  const out: string[] = [];
  let cur = '';
  for (const para of text.split(/\n\n/)) {
    if (cur && cur.length + para.length + 2 > max) {
      out.push(cur);
      cur = '';
    }
    cur = cur ? `${cur}\n\n${para}` : para;
    while (cur.length > max) {
      out.push(cur.slice(0, max));
      cur = cur.slice(max);
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function parseLibrary(bundle: string): DocLibrary {
  const files = splitFiles(bundle);
  const claudeMd = files.find((f) => f.file === 'CLAUDE.md')?.text ?? '';
  const sections: DocSection[] = [];
  const seen = new Set<string>();
  for (const { file, text } of files) {
    if (file === 'CLAUDE.md') continue;
    const key = docKey(file);
    let lastBase = '';
    for (const s of fileSections(file, text)) {
      const part = / \(part (\d+)\)$/.exec(s.heading);
      const heading = part ? s.heading.replace(/ \(part \d+\)$/, '') : s.heading;
      const base = part
        ? lastBase
        : `${key}#${NUMBERED.exec(heading.replace(/^[^\w§]+/, ''))?.[1] ?? slug(heading)}`;
      if (!part) lastBase = base;
      let id = part ? `${base}/${part[1]}` : base;
      for (let n = 2; seen.has(id); n++) id = `${base}-${n}`;
      if (!part) lastBase = id;
      seen.add(id);
      sections.push({ id, ...s });
    }
  }
  return { claudeMd, sections, byId: new Map(sections.map((s) => [s.id, s])) };
}

/** One line per section: `id › heading — summary` (the id names the doc). */
export function renderIndex(lib: DocLibrary): string {
  return lib.sections.map((s) => `${s.id} › ${s.heading} — ${s.summary}`).join('\n');
}

export interface Lookup {
  /** The sections' text, ready for the user turn ('' when none). */
  text: string;
  read: string[];
  /** Ids not in the index. */
  unknown: string[];
  /** Real ids left out by the caps. */
  dropped: string[];
}

/** The sections asked for, by id from the index only, within the caps (longest dropped first). */
export function lookup(lib: DocLibrary, ids: readonly string[], maxSections: number): Lookup {
  const unique = [...new Set(ids.map((i) => i.trim()))];
  const unknown = unique.filter((i) => !lib.byId.has(i));
  const found = unique.flatMap((i) => lib.byId.get(i) ?? []);
  const dropped: string[] = found.slice(maxSections).map((s) => s.id);
  const keep = found.slice(0, maxSections);
  const bySize = [...keep].sort((a, b) => b.text.length - a.text.length);
  let total = keep.reduce((n, s) => n + s.text.length, 0);
  for (const s of bySize) {
    if (total <= DOC_LOOKUP.maxChars) break;
    dropped.push(s.id);
    total -= s.text.length;
  }
  const read = keep.filter((s) => !dropped.includes(s.id));
  const note = dropped.length
    ? `\n\n(Left out to keep this short: ${dropped.join(', ')}. Ask for fewer at a time if you need them.)`
    : '';
  return {
    text: read.length
      ? `${read.map((s) => `### [${s.id}] ${s.file} › ${s.heading}\n${s.text}`).join('\n\n')}${note}`
      : '',
    read: read.map((s) => s.id),
    unknown,
    dropped,
  };
}
