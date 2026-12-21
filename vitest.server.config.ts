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
  test: { include: ['tests/server/**/*.test.ts'] },
});
