// The restore, actually tested (backend.md §20.9: "a backup that's never been restored doesn't count"). Against
// wrangler dev only, with its simulated R2 on disk and the mock AI: nothing real is touched, nothing is paid for.
//   1. Town A (world "restore-a"): two settlers arrive, one talks with Hank, both chat.
//   2. An admin backup of A, with each table's row count and checksum taken at the same instant.
//   3. A is stopped. Town B (world "restore-b", a fresh, empty Durable Object) starts over the same simulated R2.
//   4. B restores A's backup: every table must come back with the same rows and checksums.
//   5. Smoke: a settler from A connects to B, is recognised as the same person, and Hank answers them.
// Writes reports/restore-check.md and exits non-zero if anything differs.
// Usage: npm run backup:restore-check
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Bot } from '../../tests/net-e2e/helpers.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STATE = path.join(ROOT, '.wrangler/restore-check-state');
const PORT = 8791;
const BASE = `http://127.0.0.1:${PORT}`;
type Tables = Record<string, { rows: number; sum: string }>;

function server(world: string): ChildProcess {
  const args = [
    'wrangler',
    'dev',
    '--port',
    String(PORT),
    '--ip',
    '127.0.0.1',
    '--persist-to',
    STATE,
    '--var',
    `WORLD_NAME:${world}`,
    '--var',
    'LLM_MODE:mock',
    '--var',
    'ANTHROPIC_API_KEY:none',
    '--var',
    'GITHUB_ISSUES_TOKEN:',
    '--var',
    'INTERNAL_SECRET:restore-check-only-not-a-real-secret',
  ];
  return spawn('npx', args, { cwd: ROOT, detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
}

function stop(p: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (p.exitCode !== null || p.pid === undefined) return resolve();
    p.once('exit', () => resolve());
    try {
      process.kill(-p.pid, 'SIGTERM'); // the whole group: wrangler and its workerd
    } catch {
      return resolve(); // the group is already gone (ESRCH)
    }
    setTimeout(() => {
      try {
        if (p.pid !== undefined) process.kill(-p.pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }, 5000);
  });
}

async function up(): Promise<void> {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${BASE}/net`)).ok) return;
    } catch {
      // not yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('wrangler dev did not start');
}

async function admin<T>(method: string, route: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${route}${route.includes('?') ? '&' : '?'}as=admin`, {
    method,
    ...(body !== undefined && { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
  if (!res.ok) throw new Error(`${method} ${route}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

function diff(a: Tables, b: Tables): string[] {
  const out: string[] = [];
  for (const t of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (JSON.stringify(a[t]) !== JSON.stringify(b[t]))
      out.push(`${t}: before ${JSON.stringify(a[t])}, after ${JSON.stringify(b[t])}`);
  return out;
}

async function main(): Promise<number> {
  fs.rmSync(STATE, { recursive: true, force: true });
  let p = server('restore-a');
  const procs = [p];
  try {
    await up();
    // 1. A lived-in world.
    const kip = new Bot(BASE, 'Kip');
    const wren = new Bot(BASE, 'Wren');
    await kip.join();
    await wren.join();
    const said = await kip.talkTo('hank', 'Evening, Hank. What do the lamps eat at night?');
    kip.send({ type: 'chat', text: 'evening all' });
    await new Promise((r) => setTimeout(r, 1500));
    const kipId = kip.id;
    kip.close();
    wren.close();
    await new Promise((r) => setTimeout(r, 1000));

    // 2. The backup.
    const b = await admin<{ key: string; bytes: number; tables: Tables }>('POST', '/admin/backup?why=manual');
    await stop(p);

    // 3. A fresh town over the same (simulated) bucket.
    p = server('restore-b');
    procs.push(p);
    await up();
    const fresh = await admin<{ key: string }[]>('GET', '/admin/backups?world=*');
    if (!fresh.some((o) => o.key === b.key)) throw new Error('the backup is not in the bucket');

    // 4. Restore, and compare.
    const r = await admin<{ rows: number; tables: Tables; schema: { from: number; to: number } }>(
      'POST',
      '/admin/restore',
      { key: b.key },
    );
    const differences = diff(b.tables, r.tables);

    // 5. Smoke: the same settler, back, and Hank answers.
    const back = new Bot(BASE, 'Kip');
    await back.join();
    const again = await back.talkTo('hank', 'Hello again, Hank.');
    const same = back.id === kipId;
    back.close();

    const counts = Object.entries(b.tables)
      .filter(([, v]) => v.rows > 0)
      .map(([t, v]) => `| ${t} | ${v.rows} | ${r.tables[t]?.rows ?? '—'} | ${v.sum === r.tables[t]?.sum ? 'yes' : 'NO'} |`);
    const ok = differences.length === 0 && same && again.type === 'npcSay';
    const report = `# Restore check

${new Date().toISOString()}. wrangler dev, simulated R2, mock AI (nothing real touched).

- Backup \`${b.key}\`: ${b.bytes} bytes gzipped, ${Object.keys(b.tables).length} tables.
- Restored into a fresh Town (world restore-b): ${r.rows} rows; schema ${r.schema.from} → ${r.schema.to}.
- Every table identical (rows and checksums): **${differences.length === 0 ? 'yes' : 'NO'}**${differences.map((d) => `\n  - ${d}`).join('')}
- Smoke: Kip reconnects as the same settler: **${same ? 'yes' : 'NO'}**; Hank answers: **${again.type === 'npcSay' ? 'yes' : 'NO'}** (first visit: "${String(said.text).slice(0, 60)}…").

| table (non-empty) | rows before | rows after | same checksum |
|---|---|---|---|
${counts.join('\n')}

Result: **${ok ? 'PASS' : 'FAIL'}**
`;
    fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'reports/restore-check.md'), report);
    process.stdout.write(report);
    return ok ? 0 : 1;
  } finally {
    for (const x of procs) await stop(x);
    fs.rmSync(STATE, { recursive: true, force: true });
  }
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
    process.exit(1);
  },
);
