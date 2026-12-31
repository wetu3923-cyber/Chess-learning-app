import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = 8795;
const base = `http://127.0.0.1:${port}`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(path, { method = "GET", token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

test("Zuschauen und Event-Anmeldung", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-live-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, PORT: String(port), ZUGWERK_DB: join(dir, "test.sqlite") },
    stdio: "pipe",
  });
  try {
    for (let i = 0; i < 30; i += 1) {
      try {
        await fetch(base + "/api/live");
        break;
      } catch {
        await wait(100);
      }
    }
    const empty = await api("/api/live");
    assert.equal(empty.status, 200);
    assert.equal(empty.body.games.length, 0);

    const white = await api("/api/register", { method: "POST", body: { email: "w@example.test", password: "passwort1", name: "Weiss", birthYear: 1990 } });
    const black = await api("/api/register", { method: "POST", body: { email: "b@example.test", password: "passwort1", name: "Schwarz", birthYear: 1991 } });
    await api("/api/seek", { method: "POST", token: white.body.token, body: { pool: "blitz" } });
    await api("/api/seek", { method: "POST", token: black.body.token, body: { pool: "blitz" } });
    const live = await api("/api/live");
    assert.equal(live.body.games.length, 1);
    assert.equal(live.body.games[0].white, "Weiss");
    assert.equal(live.body.games[0].black, "Schwarz");

    const events = await api("/api/events");
    assert.equal(events.body.events.length, 3);
    const joined = await api("/api/events/join", { method: "POST", token: white.body.token, body: { id: "arena-abend" } });
    assert.equal(joined.status, 200);
    const again = await api("/api/events");
    assert.equal(again.body.events.find((event) => event.id === "arena-abend").players, 1);
    assert.equal(joined.body.game, null);
    const second = await api("/api/events/join", { method: "POST", token: black.body.token, body: { id: "arena-abend" } });
    assert.equal(second.status, 200);
    assert.equal(second.body.game.status, "active");
    assert.ok(second.body.color === "w" || second.body.color === "b");
    const listed = await api("/api/events");
    const arena = listed.body.events.find((event) => event.id === "arena-abend");
    assert.equal(arena.round, 1);
    assert.equal(arena.pairings.length, 1);

    const created = await api("/api/correspondence", { method: "POST", body: {} });
    const opened = await api("/api/correspondence/open", { method: "POST", body: { token: created.body.inviteToken } });
    assert.equal(opened.status, 200);
    assert.equal(opened.body.seat, "b");
  } finally {
    child.kill();
  }
});
