import test from "node:test";
import assert from "node:assert/strict";
import { reviewPgn } from "../server/review.js";
import { stockfishPath } from "../server/stockfish.js";

test("Stockfish prüft eine kurze Mattpartie", async (t) => {
  if (!stockfishPath()) {
    t.skip("Stockfish ist auf diesem Rechner nicht installiert.");
    return;
  }
  const review = await reviewPgn("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#", 8);
  assert.equal(review.engine, "Stockfish 19");
  assert.equal(review.moves.length, 7);
  assert.equal(review.moves.at(-1).san, "Qxf7#");
  assert.ok(review.accuracyWhite > review.accuracyBlack);
  assert.ok(review.keyMoments.some((moment) => moment.san === "Nf6"));
  assert.match(review.moves[0].best.san, /^[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8]/);
  assert.doesNotMatch(review.moves[0].best.san, /^[a-h][1-8][a-h][1-8]$/);
});
