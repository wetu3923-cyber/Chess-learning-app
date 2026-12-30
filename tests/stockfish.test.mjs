import test from "node:test";
import assert from "node:assert/strict";
import { analyseFen, stockfishPath } from "../server/stockfish.js";

test("Stockfish findet in der Anfangsstellung einen Zug", async (t) => {
  if (!stockfishPath()) {
    t.skip("Stockfish ist auf diesem Rechner nicht installiert.");
    return;
  }
  const result = await analyseFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 8);
  assert.match(result.best, /^[a-h][1-8][a-h][1-8]/);
  assert.ok(result.pv.length >= 1);
  assert.equal(result.engine, "Stockfish 19");
});

test("Stockfish sieht das Matt in einem Zug", async (t) => {
  if (!stockfishPath()) {
    t.skip("Stockfish ist auf diesem Rechner nicht installiert.");
    return;
  }
  const result = await analyseFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", 8);
  assert.equal(result.best, "a1a8");
  assert.equal(result.score?.type, "mate");
});
