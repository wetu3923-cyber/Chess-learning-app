import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCorrespondence, qrSvg } from "../server/correspondence.js";

function openApi(nowRef) {
  const db = new DatabaseSync(":memory:");
  const api = createCorrespondence(db, {
    now: () => nowRef.value,
    origin: "http://127.0.0.1:5173",
  });
  return { db, api };
}

function startPaired(api, whiteId = "weiss-1") {
  const created = api.createGame({ userId: whiteId, daysPerMove: 3 });
  const opened = api.openGame({ token: created.inviteToken });
  return { created, opened };
}

test("Fernpartie anlegen, Gast öffnet per Token, legaler Zug", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const created = api.createGame({ userId: "weiss-1", daysPerMove: 3 });
  assert.equal(created.game.status, "waiting");
  assert.equal(created.seat, "w");
  assert.ok(created.inviteToken);

  const opened = api.openGame({ token: created.inviteToken });
  assert.equal(opened.game.id, created.game.id);
  assert.equal(opened.game.status, "active");
  assert.equal(opened.seat, "b");
  assert.equal(opened.guest, true);
  assert.equal(opened.game.blackGuest, true);

  const first = api.move({
    gameId: created.game.id,
    userId: "weiss-1",
    from: "e2",
    to: "e4",
  });
  assert.equal(first.played, "e2e4");
  assert.match(first.game.fen, / b /);

  const reply = api.move({
    gameId: created.game.id,
    token: created.inviteToken,
    from: "e7",
    to: "e5",
  });
  assert.equal(reply.played, "e7e5");
  assert.match(reply.game.fen, /4p3/);
});

test("Illegaler Zug wird abgelehnt", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const { created } = startPaired(api);
  assert.throws(
    () => api.move({ gameId: created.game.id, userId: "weiss-1", from: "e2", to: "e5" }),
    /Illegaler Zug/,
  );
});

test("Urlaub gilt nur für eine Partie", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const first = api.createGame({ userId: "weiss-1", daysPerMove: 1 });
  const second = api.createGame({ userId: "weiss-1", daysPerMove: 1 });
  api.openGame({ token: first.inviteToken });
  api.openGame({ token: second.inviteToken });
  api.move({ gameId: first.game.id, userId: "weiss-1", from: "e2", to: "e4" });
  api.move({ gameId: second.game.id, userId: "weiss-1", from: "e2", to: "e4" });

  api.setVacation({ gameId: first.game.id, token: first.inviteToken, on: true });
  const paused = api.openGame({ gameId: first.game.id, token: first.inviteToken });
  assert.equal(paused.game.blackVacation, true);
  assert.equal(api.getGame(second.game.id).blackVacation, false);

  nowRef.value += 2 * 24 * 60 * 60 * 1000;
  const stillOpen = api.getGame(first.game.id);
  const timedOut = api.getGame(second.game.id);
  assert.equal(stillOpen.status, "active");
  assert.equal(stillOpen.blackVacation, true);
  assert.equal(timedOut.status, "finished");
  assert.equal(timedOut.result, "1-0");
});

test("Bedingte Linie spielt die Antwort, mehrere Linien sind erlaubt", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const { created } = startPaired(api);
  api.move({ gameId: created.game.id, userId: "weiss-1", from: "e2", to: "e4" });
  api.move({ gameId: created.game.id, token: created.inviteToken, from: "e7", to: "e5" });

  api.setConditionals({
    gameId: created.game.id,
    token: created.inviteToken,
    lines: [
      { expect: "d2d4", reply: "d7d5" },
      { expect: "g1f3", reply: "b8c6" },
    ],
  });

  const reply = api.move({ gameId: created.game.id, userId: "weiss-1", from: "g1", to: "f3" });
  assert.equal(reply.played, "g1f3");
  assert.equal(reply.conditionalsApplied.length, 1);
  assert.equal(reply.conditionalsApplied[0].reply, "b8c6");
  assert.match(reply.game.fen, / w /);
  assert.equal(reply.game.moves, "e2e4 e7e5 g1f3 b8c6");
});

test("Illegale bedingte Antwort wird nicht gespielt", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const { created } = startPaired(api);
  api.move({ gameId: created.game.id, userId: "weiss-1", from: "e2", to: "e4" });
  api.move({ gameId: created.game.id, token: created.inviteToken, from: "e7", to: "e5" });
  api.setConditionals({
    gameId: created.game.id,
    token: created.inviteToken,
    lines: [{ expect: "g1f3", reply: "e2e4" }],
  });
  const result = api.move({ gameId: created.game.id, userId: "weiss-1", from: "g1", to: "f3" });
  assert.equal(result.conditionalsApplied.length, 0);
  assert.equal(result.game.moves, "e2e4 e7e5 g1f3");
  assert.match(result.game.fen, / b /);
});

test("Einladungslink enthält Token, QR oder ehrliche Kurzdarstellung", () => {
  const nowRef = { value: 1_700_000_000_000 };
  const { api } = openApi(nowRef);
  const created = api.createGame({ userId: "weiss-1" });
  const invite = api.inviteLink({ gameId: created.game.id, origin: "http://127.0.0.1:5173" });
  assert.equal(invite.token, created.inviteToken);
  assert.match(invite.url, new RegExp(`[?&]invite=${created.inviteToken}`));
  assert.ok(invite.short.code);
  assert.ok(invite.qrSvg.includes("<svg"));
  assert.ok(invite.qrKind === "qr" || invite.qrKind === "fallback");
  const guestView = api.openGame({ token: invite.token });
  assert.equal(guestView.game.id, created.game.id);
});

test("QR-Encoder liefert Finder-Muster oder Fallback", () => {
  const qr = qrSvg("http://127.0.0.1:5173/?invite=abc123");
  assert.ok(qr.svg.includes("<svg"));
  if (qr.kind === "qr") {
    assert.equal(qr.matrix[0][0], 1);
    assert.equal(qr.matrix[0][6], 1);
    assert.equal(qr.matrix[6][0], 1);
    assert.equal(qr.matrix[3][3], 1);
    assert.equal(qr.matrix[1][1], 0);
  } else {
    assert.match(qr.svg, /Einladungslink/);
  }
});
