import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../server/db.js";
import { updateRating } from "../server/glicko2.js";
import { createLeague, rebuildBlitz } from "../server/league.js";

test("Blitz-Wertung wird aus beendeten Partien neu gerechnet", () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-rating-"));
  const db = openDb(join(dir, "test.sqlite"));
  const insertUser = db.prepare("INSERT INTO users (id, email, name, password_hash, birth_year, role, created_at) VALUES (?, ?, ?, 'x', 1990, 'adult', ?)");
  insertUser.run("u1", "a@example.test", "Anna", new Date().toISOString());
  insertUser.run("u2", "b@example.test", "Bert", new Date().toISOString());
  db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
    VALUES ('g1', 'event-x', 'u1', 'u2', 'fen', '', '', 'finished', '1-0', 180000, 0, 1000, 1000, NULL, ?)`).run(new Date().toISOString());
  assert.equal(rebuildBlitz(db, updateRating), 1);
  const white = db.prepare("SELECT rating, games FROM ratings WHERE user_id = 'u1' AND pool = 'blitz'").get();
  const black = db.prepare("SELECT rating, games FROM ratings WHERE user_id = 'u2' AND pool = 'blitz'").get();
  assert.equal(white.games, 1);
  assert.equal(black.games, 1);
  assert.ok(white.rating > black.rating);
});

test("Wochenliga legt Gruppen an und zeigt Aufstieg", () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-league-"));
  const db = openDb(join(dir, "test.sqlite"));
  const insertUser = db.prepare("INSERT INTO users (id, email, name, password_hash, birth_year, role, created_at) VALUES (?, ?, ?, 'x', 1990, 'adult', ?)");
  for (let index = 1; index <= 5; index += 1) {
    insertUser.run(`u${index}`, `u${index}@example.test`, `Spieler${index}`, new Date().toISOString());
  }
  db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
    VALUES ('g1', 'blitz', 'u1', 'u2', 'fen', '', '', 'finished', '1-0', 180000, 0, 1000, 1000, NULL, ?)`).run(new Date().toISOString());
  db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
    VALUES ('g2', 'blitz', 'u3', 'u4', 'fen', '', '', 'finished', '0-1', 180000, 0, 1000, 1000, NULL, ?)`).run(new Date().toISOString());
  db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
    VALUES ('g3', 'blitz', 'u5', 'u1', 'fen', '', '', 'finished', '1/2-1/2', 180000, 0, 1000, 1000, NULL, ?)`).run(new Date().toISOString());
  const league = createLeague(db, () => ({ rating: 1500 }));
  const snap = league.snapshot();
  assert.ok(snap.groups.length >= 2);
  assert.ok(snap.movements.some((move) => move.reason === "promote" || move.reason === "relegate"));
});
