// Unit tests: pure sim/ and shared/ code in Node. Server tests use vitest.server.config.ts (workerd).
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' } });
