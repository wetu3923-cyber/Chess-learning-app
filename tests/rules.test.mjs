import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  exportFen,
  exportPgn,
  gameStatus,
  importFen,
  importPgn,
  playMove,
  squareIsDark,
} from "../src/rules.js";

test("Rochade auf beiden Seiten ist erlaubt", () => {
  const game = createGame("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.ok(playMove(game, "e1", "g1"));
  assert.equal(game.get("g1").type, "k");
  assert.equal(game.get("f1").type, "r");
  const black = createGame("r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1");
  assert.ok(playMove(black, "e8", "c8"));
  assert.equal(black.get("c8").type, "k");
  assert.equal(black.get("d8").type, "r");
});

test("En passant schlägt den Bauern", () => {
  const game = createGame("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  const move = playMove(game, "e5", "d6");
  assert.ok(move);
  assert.equal(game.get("d5"), undefined);
  assert.equal(game.get("d6").type, "p");
});

test("Bauer wandelt auf der letzten Reihe um", () => {
  const game = createGame("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  const move = playMove(game, "a7", "a8", "n");
  assert.ok(move);
  assert.equal(game.get("a8").type, "n");
});

test("Patt wird erkannt", () => {
  const game = createGame("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  const status = gameStatus(game);
  assert.equal(status.over, true);
  assert.equal(status.reason, "stalemate");
});

test("Matt wird erkannt", () => {
  const game = createGame();
  for (const [from, to] of [["f2", "f3"], ["e7", "e5"], ["g2", "g4"], ["d8", "h4"]]) {
    assert.ok(playMove(game, from, to));
  }
  const status = gameStatus(game);
  assert.equal(status.reason, "checkmate");
  assert.equal(status.winner, "b");
});

test("Dreifache Stellungswiederholung wird erkannt", () => {
  const game = createGame();
  const cycle = [["g1", "f3"], ["g8", "f6"], ["f3", "g1"], ["f6", "g8"]];
  for (let i = 0; i < 2; i += 1) {
    for (const [from, to] of cycle) assert.ok(playMove(game, from, to));
  }
  assert.equal(gameStatus(game).reason, "threefold");
});

test("50-Züge-Regel wird erkannt", () => {
  const game = createGame("4k3/8/8/8/8/8/8/4K2R w - - 100 80");
  assert.equal(gameStatus(game).reason, "fifty");
});

test("Ungenügendes Material wird erkannt", () => {
  const game = createGame("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
  assert.equal(gameStatus(game).reason, "material");
});

test("FEN und PGN lassen sich lesen und schreiben", () => {
  const game = createGame();
  playMove(game, "e2", "e4");
  playMove(game, "e7", "e5");
  const fen = exportFen(game);
  const again = importFen(fen);
  assert.equal(again.fen(), fen);
  const pgn = exportPgn(game);
  const fromPgn = importPgn(pgn);
  assert.equal(fromPgn.fen(), fen);
  assert.match(pgn, /1\. e4 e5/);
});

test("Ein illegaler Zug wird abgelehnt", () => {
  const game = createGame();
  assert.equal(playMove(game, "e2", "e5"), null);
  assert.equal(game.history().length, 0);
});

test("a1 ist ein dunkles Feld und h1 ein helles", () => {
  assert.equal(squareIsDark("a1"), true);
  assert.equal(squareIsDark("h1"), false);
  assert.equal(squareIsDark("a8"), false);
  assert.equal(squareIsDark("e4"), false);
});
