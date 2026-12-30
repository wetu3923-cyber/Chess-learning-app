import test from "node:test";
import assert from "node:assert/strict";
import { BOTS, chooseMove } from "../src/bots.js";
import { createGame, playMove } from "../src/rules.js";

test("Es gibt mindestens 20 Bots mit Name, Stil und Stärke", () => {
  assert.ok(BOTS.length >= 20);
  const ids = new Set(BOTS.map((bot) => bot.id));
  assert.equal(ids.size, BOTS.length);
  for (const bot of BOTS) {
    assert.ok(bot.name);
    assert.ok(bot.style);
    assert.ok(bot.elo >= 400);
    assert.ok(bot.line.de && bot.line.en);
  }
  assert.ok(BOTS[0].elo < BOTS[BOTS.length - 1].elo);
});

test("Jeder Bot wählt in der Anfangsstellung einen legalen Zug", () => {
  const game = createGame();
  for (const bot of BOTS) {
    const move = chooseMove(game.fen(), bot.id, () => 0.99);
    assert.ok(move, bot.id);
    const copy = createGame();
    assert.ok(playMove(copy, move.from, move.to, move.promotion), `${bot.id} ${move.from}${move.to}`);
  }
});

test("Ein starker Bot findet das Matt in einem Zug", () => {
  const fen = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
  const move = chooseMove(fen, "helena", () => 0.99);
  const game = createGame(fen);
  playMove(game, move.from, move.to, move.promotion);
  assert.equal(game.isCheckmate(), true);
});
