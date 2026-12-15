import { defineConfig } from 'vitest/config';
// Unit tests only; e2e stays with Playwright (tests/e2e).
export default defineConfig({ test: { include: ['tests/unit/**/*.test.{ts,js}'] } });
