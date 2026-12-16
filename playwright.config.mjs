import { defineConfig } from '@playwright/test';
// Locally: the real GPU at 1280×720. CI has no GPU: WebGL runs on SwiftShader (software), where each stepped frame
// costs seconds at 1280×720, so CI renders a small window; the tests check behaviour, not pixels.
const gpu = !process.env.CI; // GitHub Actions sets CI; `CI=1 npx playwright test` tries the CI setup locally
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: gpu ? 120000 : 300000,
  webServer: { command: 'node tools/server.mjs 5179', url: 'http://127.0.0.1:5179/index.html', reuseExistingServer: false },
  use: { baseURL: 'http://127.0.0.1:5179', channel: 'chrome',
    viewport: gpu ? { width: 1280, height: 720 } : { width: 480, height: 270 },
    deviceScaleFactor: 1,
    launchOptions: { args: gpu
      ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
});
