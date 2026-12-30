import test from "node:test";
import assert from "node:assert/strict";
import { updateRating } from "../server/glicko2.js";

test("Glicko-2 trifft das Beispiel von Glickman", () => {
  const next = updateRating(
    { rating: 1500, deviation: 200, volatility: 0.06 },
    [
      { rating: 1400, deviation: 30, score: 1 },
      { rating: 1550, deviation: 100, score: 0 },
      { rating: 1700, deviation: 300, score: 0 },
    ],
  );
  assert.ok(Math.abs(next.rating - 1464.06) < 0.1);
  assert.ok(Math.abs(next.deviation - 151.52) < 0.1);
  assert.ok(Math.abs(next.volatility - 0.05999) < 0.0001);
});
