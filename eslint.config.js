// Lints the TypeScript island (server, shared, sim, net). P2 extends this to the whole client.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/*.js', '**/*.mjs', 'node_modules/**', '.wrangler/**', 'tests/e2e/**', 'tools/*.mjs', '.claude/**'] },
  ...tseslint.configs.strict,
  { files: ['tests/**/*.ts'], rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      // §19.2 rule 1: sim/ is pure. Time and randomness are passed in.
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'sim/ is pure: take a Clock.' },
        { object: 'Math', property: 'random', message: 'sim/ is pure: take a seeded Rng.' },
      ],
      'no-restricted-globals': ['error', 'document', 'window', 'fetch', 'WebSocket', 'localStorage'],
    },
  },
);
