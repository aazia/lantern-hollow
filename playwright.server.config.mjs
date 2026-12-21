// Multiplayer and server tests against `wrangler dev` (§19.5 E2E). The 3D client's tests use playwright.config.mjs.
import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/net-e2e',
  timeout: 60000,
  workers: 1,
  webServer: { command: 'rm -rf .wrangler/e2e-state && npm run dev:server -- --port 8788 --ip 127.0.0.1 --persist-to .wrangler/e2e-state --var LLM_MODE:mock --var DEFERRED_SYSTEMS:on --var ANTHROPIC_API_KEY:none --var GITHUB_ISSUES_TOKEN: --var INTERNAL_SECRET:e2e-only-not-a-real-secret', url: 'http://127.0.0.1:8788/net', reuseExistingServer: false, timeout: 60000 },
  use: { baseURL: 'http://127.0.0.1:8788', channel: 'chrome', viewport: { width: 1000, height: 640 } },
});
