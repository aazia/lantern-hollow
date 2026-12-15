import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  webServer: { command: 'node tools/server.mjs 5179', url: 'http://127.0.0.1:5179/index.html', reuseExistingServer: false },
  use: { baseURL: 'http://127.0.0.1:5179', channel: 'chrome', viewport: { width: 1280, height: 720 },
    // macOS: the real GPU. Linux CI has none: WebGL runs on SwiftShader (software), slower but the same pixels each run.
    launchOptions: { args: process.platform === 'darwin'
      ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
});
