import test from "node:test";
import assert from "node:assert/strict";
import { LESSONS, lessonHasTwoLanguages } from "../src/lessons.js";
import { checkCoordinate, findOpening, OPENING_COLLECTION } from "../src/training.js";

test("Lektion hat zwei Sprachen", () => {
  assert.ok(LESSONS.length >= 8);
  for (const lesson of LESSONS) {
    assert.equal(lessonHasTwoLanguages(lesson), true, lesson.id);
    assert.ok(lesson.fen);
    assert.ok(lesson.task.de);
    assert.ok(lesson.task.en);
  }
});

test("Koordinatenprüfung erkennt richtig und falsch", () => {
  assert.equal(checkCoordinate("e4", "e4"), true);
  assert.equal(checkCoordinate("E4", "e4"), true);
  assert.equal(checkCoordinate("a1", "h8"), false);
  assert.equal(checkCoordinate("c5", "c4"), false);
  assert.equal(checkCoordinate("z9", "z9"), false);
});

test("Explorer findet 1. e4", () => {
  const found = findOpening("1. e4");
  assert.ok(found);
  assert.equal(found.moves[0], "e4");
  assert.ok(found.name.de);
  assert.ok(found.name.en);
  assert.equal(OPENING_COLLECTION.kind, "own-small-collection");
});
