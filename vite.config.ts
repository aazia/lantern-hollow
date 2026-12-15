// The game client: Vite for dev (`npm run dev`) and build (`npm run build` → dist/). three.js comes from npm.
// The game loads its models at runtime from assets/models/ (relative URLs), so the build copies that folder; Vite's
// own output goes to dist/_app/ to keep clear of it. dev/net.html (the P3 test page) is built separately.
import { cpSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const copyModels = (): Plugin => ({
  name: 'copy-models',
  apply: 'build',
  closeBundle() {
    cpSync('assets/models', 'dist/assets/models', { recursive: true });
  },
});

export default defineConfig({
  build: { outDir: 'dist', assetsDir: '_app', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  plugins: [copyModels()],
  server: { port: 5178 },
});
