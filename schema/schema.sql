-- Zugwerk Datenmodell, Phase 0.
-- Noch gegen keine laufende Datenbank ausgeführt.

CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT,
  locale TEXT NOT NULL DEFAULT 'de',
  birth_year INT,
  role TEXT NOT NULL DEFAULT 'player',
  created_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id),
  device_label TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

CREATE TABLE ratings (
  user_id UUID NOT NULL REFERENCES users (id),
  pool TEXT NOT NULL,
  rating DOUBLE PRECISION NOT NULL,
  deviation DOUBLE PRECISION NOT NULL,
  volatility DOUBLE PRECISION NOT NULL,
  games_played INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, pool)
);

CREATE TABLE games (
  id UUID PRIMARY KEY,
  variant TEXT NOT NULL,
  pool TEXT NOT NULL,
  rated BOOLEAN NOT NULL,
  initial_ms INT,
  increment_ms INT,
  start_fen TEXT NOT NULL,
  pgn TEXT,
  result TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ
);

CREATE TABLE game_players (
  game_id UUID NOT NULL REFERENCES games (id),
  seat TEXT NOT NULL,
  user_id UUID REFERENCES users (id),
  bot_id TEXT,
  PRIMARY KEY (game_id, seat)
);

CREATE TABLE moves (
  game_id UUID NOT NULL REFERENCES games (id),
  ply INT NOT NULL,
  uci TEXT NOT NULL,
  san TEXT NOT NULL,
  clock_ms INT,
  played_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (game_id, ply)
);

CREATE TABLE clocks (
  game_id UUID PRIMARY KEY REFERENCES games (id),
  white_ms INT NOT NULL,
  black_ms INT NOT NULL,
  running_seat TEXT,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE conditional_lines (
  id UUID PRIMARY KEY,
  game_id UUID NOT NULL REFERENCES games (id),
  user_id UUID NOT NULL REFERENCES users (id),
  line_uci TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE vacations (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id),
  game_id UUID REFERENCES games (id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ
);

CREATE TABLE puzzles (
  id TEXT PRIMARY KEY,
  fen TEXT NOT NULL,
  moves TEXT NOT NULL,
  rating INT NOT NULL,
  themes TEXT NOT NULL
);

CREATE TABLE puzzle_attempts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id),
  puzzle_id TEXT NOT NULL REFERENCES puzzles (id),
  success BOOLEAN NOT NULL,
  ms INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE reviews (
  game_id UUID PRIMARY KEY REFERENCES games (id),
  accuracy_white DOUBLE PRECISION,
  accuracy_black DOUBLE PRECISION,
  summary TEXT
);

CREATE TABLE friendships (
  user_id UUID NOT NULL REFERENCES users (id),
  friend_id UUID NOT NULL REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);

CREATE TABLE blocks (
  user_id UUID NOT NULL REFERENCES users (id),
  blocked_id UUID NOT NULL REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
);

CREATE TABLE reports (
  id UUID PRIMARY KEY,
  reporter_id UUID NOT NULL REFERENCES users (id),
  target_user_id UUID REFERENCES users (id),
  game_id UUID REFERENCES games (id),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE clubs (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE tournaments (
  id UUID PRIMARY KEY,
  kind TEXT NOT NULL,
  pool TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE messages (
  id UUID PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES users (id),
  recipient_id UUID REFERENCES users (id),
  club_id UUID REFERENCES clubs (id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
