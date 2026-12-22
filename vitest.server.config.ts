// Server tests inside workerd with the real Durable Objects (§19.5).
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      // GITHUB_ISSUES_TOKEN blank: the tests never see the real token from .dev.vars (decisions 2026-12-15).
      miniflare: { bindings: { INTERNAL_SECRET: 'test-secret-not-real', LLM_MODE: 'mock', DEFERRED_SYSTEMS: 'on', GITHUB_ISSUES_TOKEN: '' } },
    }),
  ],
  // The first request to a Durable Object starts the Town and runs every migration; on a loaded CI machine that can
  // take longer than vitest's 5 s, so give these tests room (a hung test still fails, just later).
  test: { include: ['tests/server/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000 },
});
