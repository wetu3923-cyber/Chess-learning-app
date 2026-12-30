import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  bestMoves,
  coachExplain,
  evaluatePosition,
  reviewGame,
  scoreMove,
} from "../src/analysis.js";

const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";

test("Mattstellung wird als gewonnen erkannt", () => {
  const game = new Chess(MATE_IN_ONE);
  game.move("Ra8#");
  const result = evaluatePosition(game.fen());
  assert.equal(result.mate, true);
  assert.equal(result.won, true);
  assert.equal(result.winner, "w");
  assert.ok(result.score > 50000);
});

test("Ein grober Fehler wird schlechter bewertet als der beste Zug", () => {
  const ranked = bestMoves(MATE_IN_ONE, 3);
  assert.ok(ranked.length >= 1);
  const best = ranked[0];
  const bestScore = scoreMove(MATE_IN_ONE, best);
  const blunder = { from: "a1", to: "a2" };
  const blunderScore = scoreMove(MATE_IN_ONE, blunder);
  assert.ok(blunderScore < bestScore, `${blunderScore} < ${bestScore}`);
  const start = new Chess(MATE_IN_ONE).fen();
  const afterBlunder = new Chess(MATE_IN_ONE);
  afterBlunder.move("Ra2");
  const review = reviewGame([start, afterBlunder.fen()]);
  assert.equal(review.moves.length, 1);
  assert.ok(review.moves[0].loss > 0);
  assert.equal(review.moves[0].classification, "grober Fehler");
});

test("Coach-Text ist nicht leer", () => {
  const review = reviewGame("1. e4 e5");
  assert.ok(review.moves.length >= 2);
  const german = coachExplain(review.moves[0], { locale: "de", level: 0 });
  const english = coachExplain(review.moves[0], { locale: "en", level: 3 });
  const precise = coachExplain(
    { classification: "grober Fehler", san: "Ra2", best: { san: "Ra8#" }, loss: 800, evalBefore: 900, evalAfter: 100 },
    { locale: "de", depth: "genauer" },
  );
  assert.ok(german.trim().length > 0);
  assert.ok(english.trim().length > 0);
  assert.ok(precise.trim().length > 0);
});
