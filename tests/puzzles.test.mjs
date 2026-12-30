import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import {
  checkSolution,
  createSession,
  dailyPuzzle,
  normalizePuzzle,
  playPuzzleMove,
  puzzleList,
} from "../src/puzzles.js";

const catalog = JSON.parse(readFileSync(new URL("../data/puzzles.json", import.meta.url), "utf8"));
const puzzles = puzzleList(catalog);

test("Die Sammlung hat mindestens 24 Aufgaben mit FEN, UCI-Lösung, Thema und Niveau", () => {
  assert.ok(puzzles.length >= 24);
  const ids = new Set();
  for (const puzzle of puzzles) {
    assert.ok(puzzle.id);
    assert.equal(ids.has(puzzle.id), false);
    ids.add(puzzle.id);
    assert.ok(puzzle.fen);
    assert.ok(Array.isArray(puzzle.moves) && puzzle.moves.length >= 1);
    assert.ok(puzzle.theme);
    assert.ok(puzzle.level);
    const game = new Chess(puzzle.fen);
    for (const uci of puzzle.moves) {
      const played = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      assert.ok(played, `${puzzle.id} ${uci}`);
    }
  }
});

test("Die gespeicherte Lösung wird akzeptiert", () => {
  const puzzle = puzzles.find((item) => item.id === "zw-01");
  const session = createSession(puzzle);
  const result = playPuzzleMove(session, "a1a8");
  assert.equal(result.ok, true);
  assert.equal(result.status, "solved");
  assert.equal(session.game.isCheckmate(), true);
  const checked = checkSolution(puzzle, ["a1a8"]);
  assert.equal(checked.ok, true);
  assert.equal(checked.reason, "solved");
});

test("Eine mehrzügige Lösung wird akzeptiert", () => {
  const puzzle = puzzles.find((item) => item.id === "zw-21");
  const session = createSession(puzzle);
  const first = playPuzzleMove(session, "b5c7");
  assert.equal(first.ok, true);
  assert.equal(first.status, "playing");
  const second = playPuzzleMove(session, "c7a8");
  assert.equal(second.ok, true);
  assert.equal(second.status, "solved");
});

test("Ein falscher Zug wird abgelehnt", () => {
  const puzzle = puzzles.find((item) => item.id === "zw-01");
  const session = createSession(puzzle);
  const wrong = playPuzzleMove(session, "a1a2");
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, "wrong");
  assert.equal(session.status, "failed");
  assert.equal(session.game.history().length, 0);
  const illegal = playPuzzleMove(createSession(puzzle), "a1a9");
  assert.equal(illegal.ok, false);
  assert.equal(illegal.reason, "illegal");
});

test("Das Tagespuzzle bleibt für dasselbe Datum stabil", () => {
  const first = dailyPuzzle(catalog, "2026-12-30");
  const again = dailyPuzzle(catalog, "2026-12-30");
  const later = dailyPuzzle(catalog, "2026-12-30T18:15:00");
  assert.equal(first.id, again.id);
  assert.equal(first.id, later.id);
  assert.equal(first.fen, again.fen);
  const other = dailyPuzzle(catalog, "2026-12-31");
  assert.ok(other.id);
});

test("Lichess-Format spielt zuerst den Gegnerzug", () => {
  const raw = {
    id: "lichess-demo",
    format: "lichess",
    fen: "6k1/5ppp/8/8/8/8/8/4R1K1 b - - 0 1",
    moves: ["g8h8", "e1e8"],
    theme: "matt",
    level: 1,
    goal: "mate",
  };
  const puzzle = normalizePuzzle(raw);
  assert.equal(puzzle.fen.split(" ")[1], "w");
  const session = createSession(puzzle);
  assert.equal(session.game.turn(), "w");
  const result = playPuzzleMove(session, "e1e8");
  assert.equal(result.ok, true);
  assert.equal(result.status, "solved");
});
