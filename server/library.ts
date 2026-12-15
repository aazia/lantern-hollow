// Library Durable Object (§20.1): large read-only content (Hegel export, quote banks, trivia, frog help),
// rebuilt from files on deploy so the Town's storage and backups stay small. Phase 0 stub: it holds a content
// version and answers a health check; P7–P9 load the real content.
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env.ts';

export const LIBRARY_CONTENT_VERSION = 'phase0-1';

export class Library extends DurableObject<Env> {
  async info(): Promise<{ contentVersion: string; collections: string[] }> {
    return { contentVersion: LIBRARY_CONTENT_VERSION, collections: [] };
  }
}
