import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const port = 8791;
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

test("Server prüft Züge, führt die Uhr und wertet die Partie", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, PORT: String(port), ZUGWERK_DB: join(dir, "test.sqlite") },
    stdio: "pipe",
  });
  try {
    for (let i = 0; i < 30; i += 1) {
      try {
        await fetch(base + "/api/me");
        break;
      } catch {
        await wait(100);
      }
    }
    const white = await api("/api/register", { method: "POST", body: { email: "weiss@example.test", password: "passwort1", name: "Weiss", birthYear: 1990 } });
    const black = await api("/api/register", { method: "POST", body: { email: "schwarz@example.test", password: "passwort1", name: "Schwarz", birthYear: 1991 } });
    assert.equal(white.status, 200);
    assert.equal(black.status, 200);

    const badYear = await api("/api/register", { method: "POST", body: { email: "jahr@example.test", password: "passwort1", name: "Jahr", birthYear: "abc" } });
    assert.equal(badYear.status, 400);
    const takenName = await api("/api/register", { method: "POST", body: { email: "name2@example.test", password: "passwort1", name: "Weiss", birthYear: 1990 } });
    assert.equal(takenName.status, 409);
    const seekAgain = await api("/api/seek", { method: "POST", token: white.body.token, body: { pool: "rapid" } });
    const seekAgain2 = await api("/api/seek", { method: "POST", token: white.body.token, body: { pool: "rapid" } });
    assert.equal(seekAgain.body.game.status, "waiting");
    assert.equal(seekAgain2.body.game.status, "waiting");
    const probe = new DatabaseSync(join(dir, "test.sqlite"));
    const waitingCount = probe.prepare("SELECT COUNT(*) AS n FROM games WHERE status = 'waiting' AND white_id = ?").get(white.body.user.id);
    probe.close();
    assert.equal(waitingCount.n, 1);
    await api("/api/seek/cancel", { method: "POST", token: white.body.token });

    const seekWhite = await api("/api/seek", { method: "POST", token: white.body.token, body: { pool: "blitz" } });
    const seekBlack = await api("/api/seek", { method: "POST", token: black.body.token, body: { pool: "blitz" } });
    assert.equal(seekWhite.body.game.status, "waiting");
    assert.equal(seekBlack.body.game.status, "active");
    const gameId = seekBlack.body.game.id;

    const whiteSocket = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${white.body.token}&game=${gameId}`);
    const blackSocket = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${black.body.token}&game=${gameId}`);
    const states = [];
    whiteSocket.addEventListener("message", (event) => states.push(JSON.parse(event.data)));
    await wait(200);

    blackSocket.send(JSON.stringify({ type: "move", from: "e7", to: "e5" }));
    await wait(150);
    assert.equal(states.some((item) => item.type === "error" || item.game?.fen?.includes(" b ")), false);

    whiteSocket.send(JSON.stringify({ type: "move", from: "e2", to: "e5" }));
    await wait(150);
    whiteSocket.send(JSON.stringify({ type: "move", from: "e2", to: "e4" }));
    await wait(150);
    blackSocket.send(JSON.stringify({ type: "move", from: "e7", to: "e5" }));
    await wait(200);

    const game = await api(`/api/game/${gameId}`);
    assert.match(game.body.game.fen, /4p3/);
    assert.ok(game.body.game.whiteMs < 182000);
    assert.ok(game.body.game.blackMs < 182000);
    assert.notEqual(game.body.game.whiteMs, 180000);
    assert.match(game.body.game.pgn, /1\. e4 e5/);

    whiteSocket.close();
    blackSocket.close();

    const again = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${white.body.token}&game=${gameId}`);
    const restored = await new Promise((resolve) => {
      again.addEventListener("message", (event) => resolve(JSON.parse(event.data)));
    });
    assert.equal(restored.game.fen, game.body.game.fen);
    again.close();

    const waitingUser = await api("/api/register", { method: "POST", body: { email: "wartet@example.test", password: "passwort1", name: "Wartet", birthYear: 1992 } });
    const waitingSeek = await api("/api/seek", { method: "POST", token: waitingUser.body.token, body: { pool: "rapid" } });
    assert.equal(waitingSeek.body.game.status, "waiting");
    await api("/api/account", { method: "DELETE", token: waitingUser.body.token });
    const other = await api("/api/register", { method: "POST", body: { email: "andere@example.test", password: "passwort1", name: "Andere", birthYear: 1993 } });
    const otherSeek = await api("/api/seek", { method: "POST", token: other.body.token, body: { pool: "rapid" } });
    assert.equal(otherSeek.body.game.status, "waiting");

    const cancelUser = await api("/api/register", { method: "POST", body: { email: "cancel@example.test", password: "passwort1", name: "Cancel", birthYear: 1994 } });
    const cancelSeek = await api("/api/seek", { method: "POST", token: cancelUser.body.token, body: { pool: "bullet" } });
    assert.equal(cancelSeek.body.game.status, "waiting");
    const cancelled = await api("/api/seek/cancel", { method: "POST", token: cancelUser.body.token });
    assert.equal(cancelled.status, 200);
    const board = await api("/api/leaderboard?pool=blitz");
    assert.equal(board.status, 200);
    assert.ok(Array.isArray(board.body.rows));

    const deleted = await api("/api/account", { method: "DELETE", token: white.body.token });
    assert.equal(deleted.status, 200);
    const me = await api("/api/me", { token: white.body.token });
    assert.equal(me.status, 401);
  } finally {
    child.kill();
  }
});
