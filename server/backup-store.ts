// Backups in R2 (backend.md §20.9): the adapter half of server/core/backup.ts. Each backup is its JSON lines,
// gzipped. R2 encrypts at rest. Locally, wrangler dev simulates the bucket on disk: nothing real is touched.
import type { BackupStore } from './core/backup.ts';

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(body: ReadableStream): Promise<string> {
  return new Response(body.pipeThrough(new DecompressionStream('gzip'))).text();
}

export function r2Backups(bucket: R2Bucket): BackupStore {
  return {
    async put(key, lines) {
      const bytes = await gzip(lines.join('\n'));
      await bucket.put(key, bytes, { httpMetadata: { contentType: 'application/gzip' } });
      return { bytes: bytes.byteLength };
    },
    async get(key) {
      const o = await bucket.get(key);
      if (!o) return null;
      return (await gunzip(o.body)).split('\n');
    },
    async list(prefix) {
      const out: { key: string; bytes: number; at: number }[] = [];
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix, ...(cursor && { cursor }) });
        for (const o of page.objects) out.push({ key: o.key, bytes: o.size, at: o.uploaded.getTime() });
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return out;
    },
    async delete(keys) {
      if (keys.length) await bucket.delete([...keys]);
    },
  };
}
