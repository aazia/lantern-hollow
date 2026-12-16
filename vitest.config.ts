// Unit tests: pure sim/ and shared/ code in Node (ts and js). Server tests use vitest.server.config.ts (workerd);
// browser E2E stays with Playwright.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/unit/**/*.test.{ts,js}', 'tests/injection/**/*.test.ts'], environment: 'node' } });
