import test from "node:test";
import assert from "node:assert/strict";
import { BOTS } from "../src/bots.js";
import { errorPlan, planMatches, styleTwin, summarizeGames, timeAdvice } from "../src/stats.js";

test("Statistik zählt erste Züge und Enden", () => {
  const summary = summarizeGames([
    { pgn: "1. e4 e5", reason: "checkmate", at: "2026-12-29T10:00:00.000Z", moveTimes: [4000, 2000] },
    { pgn: "1. e4 c5", reason: "resignReason", at: "2026-12-20T10:00:00.000Z" },
    { pgn: "1. d4 d5", reason: "checkmate", at: "2026-12-28T10:00:00.000Z" },
  ], Date.parse("2026-12-30T10:00:00.000Z"));
  assert.equal(summary.finished, 3);
  assert.equal(summary.topOpenings[0].name, "e4");
  assert.equal(summary.topOpenings[0].count, 2);
  assert.equal(summary.reasons.checkmate, 2);
  assert.equal(summary.week, 2);
  assert.equal(summary.averageMoveMs, 3000);
});

test("Fehlerplan nimmt höchstens drei Momente", () => {
  const plan = errorPlan({
    keyMoments: [
      { san: "Nf6", best: { san: "g6" } },
      { san: "Qh5", best: { san: "Nf3" } },
      { san: "a3", best: { san: "d4" } },
      { san: "h3", best: { san: "c4" } },
    ],
  });
  assert.equal(plan.length, 3);
  assert.match(plan[0].text, /g6/);
  const filled = errorPlan({
    keyMoments: [{ ply: 6, san: "Nf6", classification: "grober Fehler" }],
    moves: [
      { ply: 3, san: "Qh5", classification: "ungenau", best: { san: "Nf3" }, fen: "start-a" },
      { ply: 6, san: "Nf6", classification: "grober Fehler", best: { san: "g6" }, fen: "start-b" },
    ],
  });
  assert.equal(filled.length, 2);
  assert.match(filled[1].text, /g6/);
  assert.equal(filled[1].fen, "start-b");
  assert.equal(filled[1].best, "g6");
});

test("Zeitmuster schlägt eine andere Bedenkzeit vor", () => {
  assert.match(timeAdvice([800, 900, 700], 10000, 180000), /mehr Bedenkzeit/);
  assert.match(timeAdvice([20000, 18000], 140000, 180000), /kürzere Bedenkzeit/);
});

test("Stil-Zwilling bleibt beim gleichen Stil", () => {
  const twin = styleTwin(BOTS, "mert");
  assert.equal(twin.style, "attack");
  assert.notEqual(twin.id, "mert");
  const lone = styleTwin(BOTS, "lina");
  assert.notEqual(lone.id, "lina");
});

test("Plan-Satz braucht eine Idee aus der Aufgabe", () => {
  assert.equal(planMatches("Ich will den König angreifen", "Greife den König an und halte ihn fest"), true);
  assert.equal(planMatches("ok", "Greife den König an"), false);
});
