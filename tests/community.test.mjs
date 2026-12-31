import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = 8794;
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

test("Community und Server-Fernschach", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zugwerk-community-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, PORT: String(port), ZUGWERK_DB: join(dir, "test.sqlite") },
    stdio: "pipe",
  });
  try {
    for (let i = 0; i < 30; i += 1) {
      try {
        await fetch(base + "/api/clubs");
        break;
      } catch {
        await wait(100);
      }
    }
    const anna = await api("/api/register", { method: "POST", body: { email: "anna@example.test", password: "passwort1", name: "Anna", birthYear: 1990 } });
    const ben = await api("/api/register", { method: "POST", body: { email: "ben@example.test", password: "passwort1", name: "Ben", birthYear: 1991 } });
    const kid = await api("/api/register", { method: "POST", body: { email: "kind@example.test", password: "passwort1", name: "Kim", birthYear: 2018 } });
    assert.equal(anna.status, 200);
    assert.equal(kid.body.user.role, "child");

    const added = await api("/api/friends", { method: "POST", token: anna.body.token, body: { name: "Ben" } });
    assert.equal(added.status, 200);
    const friends = await api("/api/friends", { token: anna.body.token });
    assert.equal(friends.body.friends[0].name, "Ben");

    const chat = await api("/api/chat", { method: "POST", token: anna.body.token, body: { name: "Ben", body: "Hallo" } });
    assert.equal(chat.status, 200);
    const thread = await api("/api/chat?with=Anna", { token: ben.body.token });
    assert.equal(thread.body.messages[0].body, "Hallo");

    const childChat = await api("/api/chat", { method: "POST", token: kid.body.token, body: { name: "Anna", body: "Hi" } });
    assert.equal(childChat.status, 403);
    const childForum = await api("/api/forum", { token: kid.body.token });
    assert.equal(childForum.status, 403);

    const club = await api("/api/clubs", { method: "POST", token: anna.body.token, body: { name: "Turmclub" } });
    assert.equal(club.status, 200);
    const joined = await api("/api/clubs/join", { method: "POST", token: ben.body.token, body: { id: club.body.id } });
    assert.equal(joined.status, 200);

    const post = await api("/api/forum", { method: "POST", token: anna.body.token, body: { title: "Eröffnung", body: "Ich spiele e4." } });
    assert.equal(post.status, 200);
    const forum = await api("/api/forum");
    assert.equal(forum.body.posts[0].title, "Eröffnung");

    const blocked = await api("/api/block", { method: "POST", token: ben.body.token, body: { name: "Anna" } });
    assert.equal(blocked.status, 200);
    const afterBlock = await api("/api/chat", { method: "POST", token: anna.body.token, body: { name: "Ben", body: "Noch da?" } });
    assert.equal(afterBlock.status, 403);

    const report = await api("/api/report", { method: "POST", token: anna.body.token, body: { name: "Ben", reason: "Unfreundlich" } });
    assert.equal(report.status, 200);

    const created = await api("/api/correspondence", { method: "POST", token: anna.body.token, body: {} });
    assert.equal(created.status, 200);
    assert.ok(created.body.game.id);
    const opened = await api("/api/correspondence/open", { method: "POST", body: { token: created.body.inviteToken } });
    assert.equal(opened.status, 200);
    const moved = await api("/api/correspondence/move", {
      method: "POST",
      token: anna.body.token,
      body: { gameId: created.body.game.id, from: "e2", to: "e4" },
    });
    assert.equal(moved.status, 200);
    const vacation = await api("/api/correspondence/vacation", {
      method: "POST",
      token: anna.body.token,
      body: { gameId: created.body.game.id, on: true },
    });
    assert.equal(vacation.status, 200);
  } finally {
    child.kill();
  }
});
