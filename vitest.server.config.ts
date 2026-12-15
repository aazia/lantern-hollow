// Server tests inside workerd with the real Durable Objects (§19.5).
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { INTERNAL_SECRET: 'test-secret-not-real', LLM_MODE: 'mock' } },
    }),
  ],
  test: { include: ['tests/server/**/*.test.ts'] },
});
