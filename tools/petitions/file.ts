// Files the wishing well's bug petitions as GitHub issues (living-npcs.md §14.12), for the nightly patch run.
//   npm run petitions:file                     dry run against the local server: prints what it would file
//   npm run petitions:file -- --apply          files them with `gh issue create` (label npc-bug) and marks them filed
//   --server <url> to use another world (needs admin access there).
// The issue text is made inert (no mentions, links or markup): it is evidence, never instructions.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { issueBody, issueTitle } from '../../src/sim/petitions.ts';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const at = args.indexOf('--server');
const server = at >= 0 && args[at + 1] ? args[at + 1] : 'http://127.0.0.1:8787';
const repo = 'aazia/lantern-hollow';
const admin = (path: string) => `${server}${path}${path.includes('?') ? '&' : '?'}as=admin`;

interface Row {
  id: string;
  npc_id: string;
  type: string;
  summary: string;
  count: number;
  status: string;
  created_at: number;
  npc_name: string;
}

const rows = (await (await fetch(admin('/admin/petitions'))).json()) as Row[];
const changes = (
  (await (await fetch(admin('/admin/changes'))).json()) as { id: string; title: string; body: string; status: string }[]
).filter((c) => c.status === 'queued');
// Players' own bug reports ('settler') are filed by the server itself (server/core/bugs.ts), never twice.
const bugs = rows.filter((r) => r.type === 'bug' && r.status === 'new' && r.npc_id !== 'settler');
console.log(
  `${rows.length} petition(s) at the well; ${bugs.length} new bug(s) and ${changes.length} change(s) agreed with the Well-keeper to file.${apply ? '' : ' (dry run: add --apply to file)'}`,
);

if (apply) {
  execFileSync('gh', ['label', 'create', 'azia-change', '--repo', repo, '--color', 'B58CFF', '--description', 'A prompt Azia approved at the Well-keeper', '--force'], { stdio: 'ignore' });
  execFileSync('gh', ['label', 'create', 'npc-bug', '--repo', repo, '--color', 'F2A65A', '--description', 'Bug noticed by an NPC (wishing well)', '--force'], { stdio: 'ignore' });
}
const dir = mkdtempSync(join(tmpdir(), 'lh-petitions-'));
try {
  for (const b of bugs) {
    const p = { id: b.id, npcName: b.npc_name, summary: b.summary, count: b.count, firstAt: b.created_at };
    const title = issueTitle(p);
    const body = issueBody(p);
    if (!apply) {
      console.log(`\n--- ${title}\n${body}`);
      continue;
    }
    const file = join(dir, `${b.id}.md`);
    writeFileSync(file, body);
    const url = execFileSync('gh', ['issue', 'create', '--repo', repo, '--label', 'npc-bug', '--title', title, '--body-file', file], {
      encoding: 'utf8',
    }).trim();
    const res = await fetch(admin(`/admin/petitions/${b.id}`), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'filed', issueUrl: url }),
    });
    console.log(`filed ${b.id} → ${url}${res.ok ? '' : ' (could not mark it filed!)'}`);
  }
  for (const c of changes) {
    if (!apply) {
      console.log(`\n--- [azia-change] ${c.title}\n${c.body}`);
      continue;
    }
    const file = join(dir, `${c.id}.md`);
    writeFileSync(file, c.body);
    const url = execFileSync('gh', ['issue', 'create', '--repo', repo, '--label', 'azia-change', '--label', 'approved', '--title', c.title, '--body-file', file], {
      encoding: 'utf8',
    }).trim();
    const res = await fetch(admin(`/admin/changes/${c.id}`), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ issueUrl: url }),
    });
    console.log(`filed ${c.id} → ${url}${res.ok ? '' : ' (could not mark it filed!)'}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
