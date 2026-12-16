// Migration 26: three lives (survival.md §16.6; Azia, 2026-12-16). Each death nobody saves you from costs one; the
// last is final death. They never come back; a new person (a new row after final death) starts with three.
export default {
  id: 26,
  name: 'lives',
  sql: `
ALTER TABLE players ADD COLUMN lives_left INTEGER NOT NULL DEFAULT 3;
`,
};
