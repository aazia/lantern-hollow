// Migration 28: chess on the two linked boards (docs/design/chess.md). One row per game (the moves are the game; the
// position is replayed from them). At most one game is 'playing' at a time: the lock is a check in a transaction.
// chess_seats: players sitting at a board without a game (choosing, or waiting for a partner). chess_away: players
// in a game or a seat whose last socket closed (the seat is held for a grace period).
export default {
  id: 28,
  name: 'chess',
  sql: `
CREATE TABLE chess_games (
  id TEXT PRIMARY KEY,
  white TEXT NOT NULL,
  black TEXT NOT NULL,
  moves TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  result TEXT,
  reason TEXT,
  level TEXT,
  coming_npc TEXT,
  coming_since INTEGER,
  turn_since INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER
);
CREATE INDEX chess_games_status ON chess_games (status, ended_at);
CREATE TABLE chess_seats (
  player_id TEXT PRIMARY KEY,
  board TEXT NOT NULL,
  waiting INTEGER NOT NULL DEFAULT 0,
  since INTEGER NOT NULL,
  announced_at INTEGER
);
CREATE TABLE chess_away (
  player_id TEXT PRIMARY KEY,
  since INTEGER NOT NULL
);
`,
};
