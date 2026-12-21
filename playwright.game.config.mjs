// The real game against `wrangler dev` (client's live game-against-server tests, tests/game-e2e/). Like net-e2e:
// mock AI, no API key, no GitHub token, a throwaway INTERNAL_SECRET (no .dev.vars needed), fresh state each run. WebGL as in playwright.config.mjs (SwiftShader on CI).
import { defineConfig } from '@playwright/test';
const gpu = !process.env.CI;
export default defineConfig({
  testDir: 'tests/game-e2e',
  timeout: gpu ? 120000 : 300000,
  workers: 1,
  webServer: { command: 'rm -rf .wrangler/game-e2e-state && npm run dev:server -- --port 8789 --ip 127.0.0.1 --persist-to .wrangler/game-e2e-state --var LLM_MODE:mock --var DEFERRED_SYSTEMS:on --var ANTHROPIC_API_KEY:none --var GITHUB_ISSUES_TOKEN: --var INTERNAL_SECRET:e2e-only-not-a-real-secret', url: 'http://127.0.0.1:8789/index.html', reuseExistingServer: false, stdout: 'pipe', timeout: 120000 },
  use: { baseURL: 'http://127.0.0.1:8789', channel: 'chrome',
    viewport: gpu ? { width: 1280, height: 720 } : { width: 480, height: 270 },
    deviceScaleFactor: 1,
    launchOptions: { args: gpu
      ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
});
