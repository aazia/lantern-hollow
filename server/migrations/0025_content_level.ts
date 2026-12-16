// Migration 25: content levels (Azia: adults and young players, 13–17, in one hollow; the young never get drug or sex
// content). `age_band`: what they said at sign-up, '13-17' or '18+', never a birth date; under 13 nothing is stored.
// `content_level`: Azia's override, only ever stricter ('young'). No age stated means young.
export default {
  id: 25,
  name: 'content_level',
  sql: `
ALTER TABLE players ADD COLUMN age_band TEXT;
ALTER TABLE players ADD COLUMN content_level TEXT;
`,
};
