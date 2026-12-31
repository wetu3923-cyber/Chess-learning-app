import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../server/db.js";
import { createEvents } from "../server/events.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

test("Zwei Anmeldungen starten Runde 1, nach der Partie folgt Runde 2", () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-events-"));
  const db = openDb(join(dir, "test.sqlite"));
  db.exec(`CREATE TABLE IF NOT EXISTS event_signups (
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (event_id, user_id)
  )`);
  const insertUser = db.prepare("INSERT INTO users (id, email, name, password_hash, birth_year, role, created_at) VALUES (?, ?, ?, 'x', 1990, 'adult', ?)");
  insertUser.run("u1", "a@example.test", "Anna", new Date().toISOString());
  insertUser.run("u2", "b@example.test", "Bert", new Date().toISOString());
  db.prepare("INSERT INTO event_signups (event_id, user_id, created_at) VALUES (?, ?, ?)").run("swiss-samstag", "u1", "2026-12-31T08:00:00.000Z");
  db.prepare("INSERT INTO event_signups (event_id, user_id, created_at) VALUES (?, ?, ?)").run("swiss-samstag", "u2", "2026-12-31T08:01:00.000Z");
  let n = 0;
  const events = createEvents(db, {
    events: [{ id: "swiss-samstag", name: "Samstag Schweizer", kind: "Schweizer" }],
    newId: () => `g${++n}`,
    startFen: START,
  });
  const run = events.maybeStart("swiss-samstag");
  assert.equal(run.round, 1);
  assert.equal(run.pairings.length, 1);
  const game = db.prepare("SELECT * FROM games WHERE id = ?").get(run.pairings[0].gameId);
  game.status = "finished";
  game.result = "1-0";
  events.advance(game);
  const next = events.loadRun("swiss-samstag");
  assert.equal(next.round, 2);
  assert.equal(next.pairings.filter((pairing) => pairing.round === 2).length, 1);
});

test("K.-o.-Remis geht an die Seite mit mehr Restzeit", () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-ko-"));
  const db = openDb(join(dir, "test.sqlite"));
  db.exec(`CREATE TABLE IF NOT EXISTS event_signups (
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (event_id, user_id)
  )`);
  const insertUser = db.prepare("INSERT INTO users (id, email, name, password_hash, birth_year, role, created_at) VALUES (?, ?, ?, 'x', 1990, 'adult', ?)");
  insertUser.run("u1", "a@example.test", "Anna", new Date().toISOString());
  insertUser.run("u2", "b@example.test", "Bert", new Date().toISOString());
  db.prepare("INSERT INTO event_signups (event_id, user_id, created_at) VALUES (?, ?, ?)").run("ko-sonntag", "u1", "2026-12-31T08:00:00.000Z");
  db.prepare("INSERT INTO event_signups (event_id, user_id, created_at) VALUES (?, ?, ?)").run("ko-sonntag", "u2", "2026-12-31T08:01:00.000Z");
  const events = createEvents(db, {
    events: [{ id: "ko-sonntag", name: "Sonntag K.-o.", kind: "K.-o." }],
    newId: () => "ko1",
    startFen: START,
  });
  const run = events.maybeStart("ko-sonntag");
  const pairing = run.pairings[0];
  events.advance({
    id: pairing.gameId,
    pool: "event-ko-sonntag",
    status: "finished",
    result: "1/2-1/2",
    white_ms: 40000,
    black_ms: 90000,
  });
  const done = events.loadRun("ko-sonntag");
  assert.equal(done.status, "finished");
  assert.equal(done.pairings[0].winner, pairing.black);
});
