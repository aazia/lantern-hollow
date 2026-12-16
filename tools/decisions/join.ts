// The decisions log without merge conflicts (engineering.md §19.12). Each PR writes its decision to its own file,
// docs/design/decisions/<YYYY-MM-DD>-<session>-<topic>.md, and never edits decisions.md. After a merge to main,
// .github/workflows/decisions-join.yml runs this script, which writes every file, in date order, below the
// marker at the end of decisions.md. The log above the marker (before 2026-12-16) stays as it was.
//   node tools/decisions/join.ts                     rewrite the joined section
//   node tools/decisions/join.ts --check [--base REF]  validate the files; with --base, also fail if this branch
//                                                     edited decisions.md by hand (CI, on pull requests)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

export const LOG = 'docs/design/decisions.md';
export const DIR = 'docs/design/decisions';
export const MARKER =
  '<!-- Joined from docs/design/decisions/ by tools/decisions/join.ts after each merge. Do not edit below this line by hand. -->';
const NAME = /^(\d{4}-\d{2}-\d{2})-([a-z][a-z0-9]*)-([a-z0-9][a-z0-9-]*)\.md$/;
const MAX_CHARS = 3000;

export interface Entry {
  file: string;
  date: string;
  session: string;
  text: string;
}

export function parseEntry(file: string, body: string): { entry?: Entry; error?: string } {
  const m = NAME.exec(file);
  if (!m) return { error: `${file}: name must be <YYYY-MM-DD>-<session>-<topic>.md (lower case, hyphens)` };
  const [, date = '', session = ''] = m;
  if (Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return { error: `${file}: ${date} is not a date` };
  const text = body.trim();
  if (!text) return { error: `${file}: empty` };
  if (text.length > MAX_CHARS)
    return { error: `${file}: over ${MAX_CHARS} characters; keep a decision short` };
  if (/^- \d{4}-\d{2}-\d{2}/.test(text))
    return { error: `${file}: write the decision only; the date and session come from the name` };
  if (text.includes(MARKER)) return { error: `${file}: contains the marker line` };
  return { entry: { file, date, session, text } };
}

/** One bullet per decision, continuation lines indented, like the hand-written log. */
export const render = (e: Entry): string =>
  `- ${e.date} [${e.session}]: ${e.text
    .split('\n')
    .map((l, i) => (i === 0 ? l : l ? `  ${l}` : ''))
    .join('\n')}`;

export function joinLog(log: string, entries: readonly Entry[]): string {
  const at = log.indexOf(MARKER);
  const head = (at < 0 ? log : log.slice(0, at)).replace(/\s*$/, '\n');
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.file.localeCompare(b.file));
  return `${head}\n${MARKER}\n${sorted.map(render).join('\n')}${sorted.length ? '\n' : ''}`;
}

function readEntries(): { entries: Entry[]; errors: string[] } {
  const entries: Entry[] = [];
  const errors: string[] = [];
  for (const f of readdirSync(DIR).sort()) {
    if (f === 'README.md') continue;
    const r = parseEntry(f, readFileSync(`${DIR}/${f}`, 'utf8'));
    if (r.entry) entries.push(r.entry);
    else if (r.error) errors.push(r.error);
  }
  return { entries, errors };
}

function main(argv: readonly string[]): number {
  const { entries, errors } = readEntries();
  if (!argv.includes('--check')) {
    if (errors.length) {
      console.error(errors.join('\n'));
      return 1;
    }
    const log = readFileSync(LOG, 'utf8');
    const next = joinLog(log, entries);
    if (next !== log) writeFileSync(LOG, next);
    console.log(
      next === log ? 'decisions.md is up to date' : `decisions.md: ${entries.length} joined decisions`,
    );
    return 0;
  }
  const base = argv[argv.indexOf('--base') + 1];
  if (argv.includes('--base') && base) {
    const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`, '--', LOG], {
      encoding: 'utf8',
    }).trim();
    if (changed)
      errors.push(
        `${LOG} was edited on this branch. Put your decision in ${DIR}/<YYYY-MM-DD>-<session>-<topic>.md instead; it is joined into the log after the merge.`,
      );
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    return 1;
  }
  console.log(`${entries.length} decision files are valid`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv.slice(2));
