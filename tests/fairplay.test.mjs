import test from "node:test";
import assert from "node:assert/strict";
import { engineMatch } from "../server/fairplay.js";

test("Kurze Partie wird nicht auf Engine-Hilfe geprüft", async () => {
  const result = await engineMatch("1. e4 e5 2. Nf3 Nc6");
  if (result === null) return;
  assert.equal(result.checked, false);
  assert.equal(result.flagged, false);
});
