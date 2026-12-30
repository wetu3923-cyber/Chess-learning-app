import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function openDb(path) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      birth_year INTEGER NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ratings (
      user_id TEXT NOT NULL,
      pool TEXT NOT NULL,
      rating REAL NOT NULL,
      deviation REAL NOT NULL,
      volatility REAL NOT NULL,
      games INTEGER NOT NULL,
      PRIMARY KEY (user_id, pool)
    );
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      pool TEXT NOT NULL,
      white_id TEXT,
      black_id TEXT,
      fen TEXT NOT NULL,
      pgn TEXT NOT NULL,
      moves TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      result TEXT,
      initial_ms INTEGER NOT NULL,
      increment_ms INTEGER NOT NULL,
      white_ms INTEGER NOT NULL,
      black_ms INTEGER NOT NULL,
      turn_started_at INTEGER,
      created_at TEXT NOT NULL
    );
  `);
  return db;
}
