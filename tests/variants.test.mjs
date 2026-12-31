import test from "node:test";
import assert from "node:assert/strict";
import {
  chess960BackRank,
  chess960Fen,
  createChess960,
  createChess960FromFen,
  legalMoves as chess960Moves,
  playMove as playChess960,
} from "../src/variants/chess960.js";
import {
  createCrazyhouse,
  legalDrops,
  playMove as playCrazyhouse,
} from "../src/variants/crazyhouse.js";
import {
  createThreeCheck,
  playMove as playThreeCheck,
  gameStatus as threeCheckStatus,
} from "../src/variants/threeCheck.js";
import {
  createKoth,
  playMove as playKoth,
  gameStatus as kothStatus,
} from "../src/variants/koth.js";
import {
  createAtomic,
  playMove as playAtomic,
  gameStatus as atomicStatus,
  getPiece as atomicPiece,
} from "../src/variants/atomic.js";
import { createFog, visibleSquares } from "../src/variants/fog.js";
import {
  createBughouse,
  playMove as playBughouse,
  legalMoves as bughouseMoves,
} from "../src/variants/bughouse.js";
import {
  createFourPlayer,
  legalMoves as fourPlayerMoves,
  playMove as playFourPlayer,
  validSquares,
  gameStatus as fourPlayerStatus,
} from "../src/variants/fourPlayer.js";

test("Chess960-Startnummer 518 ist die Standardstellung", () => {
  assert.equal(chess960Fen(518), "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1");
  const rank = chess960BackRank(0);
  assert.equal(rank[0] === "b" || rank[2] === "b" || rank[4] === "b" || rank[6] === "b", true);
  assert.equal(rank[1] === "b" || rank[3] === "b" || rank[5] === "b" || rank[7] === "b", true);
  const king = rank.indexOf("k");
  assert.ok(rank.slice(0, king).includes("r"));
  assert.ok(rank.slice(king + 1).includes("r"));
  const game = createChess960(518);
  assert.equal(chess960Moves(game).length, 20);
});

test("Chess960-Rochade setzt König und Turm auf die Standardzielfelder", () => {
  const standard = createChess960FromFen("r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1");
  assert.ok(playChess960(standard, "e1", "g1"));
  assert.equal(standard.chess.get("g1").type, "k");
  assert.equal(standard.chess.get("f1").type, "r");

  const shifted = createChess960FromFen("4k3/8/8/8/8/8/8/1K2R3 w - - 0 1");
  assert.ok(playChess960(shifted, "b1", "g1"));
  assert.equal(shifted.chess.get("g1").type, "k");
  assert.equal(shifted.chess.get("f1").type, "r");
  assert.equal(shifted.chess.get("b1"), undefined);
  assert.equal(shifted.chess.get("e1"), undefined);
});

test("Crazyhouse legt geschlagene Figuren in die Hand und erlaubt Einsetzen", () => {
  const game = createCrazyhouse();
  assert.ok(playCrazyhouse(game, "e2", "e4"));
  assert.ok(playCrazyhouse(game, "d7", "d5"));
  assert.ok(playCrazyhouse(game, "e4", "d5"));
  assert.equal(game.pockets.w.p, 1);
  assert.ok(playCrazyhouse(game, "d8", "d5"));
  assert.equal(game.pockets.b.p, 1);
  assert.ok(legalDrops(game, "p").some((move) => move.to === "e4"));
  assert.ok(playCrazyhouse(game, "@p", "e4"));
  assert.equal(game.chess.get("e4").type, "p");
  assert.equal(game.pockets.w.p, 0);
  assert.equal(playCrazyhouse(game, "@p", "e8"), null);
});

test("3-Check endet mit dem dritten Schach", () => {
  const game = createThreeCheck("4k3/8/8/8/8/8/4R3/4K3 w - - 0 1");
  for (const [from, to] of [["e2", "e7"], ["e8", "d8"], ["e7", "d7"], ["d8", "c8"], ["d7", "c7"]]) {
    assert.ok(playThreeCheck(game, from, to));
  }
  const status = threeCheckStatus(game);
  assert.equal(game.checks.w, 3);
  assert.equal(status.over, true);
  assert.equal(status.reason, "threeCheck");
  assert.equal(status.winner, "w");
});

test("King of the Hill endet, wenn der König e4 betritt", () => {
  const game = createKoth("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
  for (const [from, to] of [["e1", "e2"], ["e8", "e7"], ["e2", "e3"], ["e7", "e6"], ["e3", "e4"]]) {
    assert.ok(playKoth(game, from, to));
  }
  const status = kothStatus(game);
  assert.equal(status.over, true);
  assert.equal(status.reason, "hill");
  assert.equal(status.winner, "w");
});

test("Atomic sprengt benachbarte Figuren außer Bauern und den König", () => {
  const game = createAtomic("3k4/3p4/8/8/8/8/8/3QK3 w - - 0 1");
  assert.ok(playAtomic(game, "d1", "d7"));
  assert.equal(atomicPiece(game, "d7"), undefined);
  assert.equal(atomicPiece(game, "d8"), undefined);
  assert.equal(atomicPiece(game, "e1").type, "k");
  const status = atomicStatus(game);
  assert.equal(status.over, true);
  assert.equal(status.reason, "explode");
  assert.equal(status.winner, "w");

  const pawns = createAtomic("4k3/3p4/8/8/8/8/8/3QK3 w - - 0 1");
  assert.ok(playAtomic(pawns, "d1", "d7"));
  assert.equal(atomicPiece(pawns, "d7"), undefined);
});

test("Nebel zeigt nur Felder, die die Seite am Zug sieht", () => {
  const game = createFog();
  const visible = visibleSquares(game, "w");
  assert.equal(visible.has("a1"), true);
  assert.equal(visible.has("e2"), true);
  assert.equal(visible.has("e4"), true);
  assert.equal(visible.has("e8"), false);
  assert.equal(visible.has("a8"), false);
  assert.equal(visible.has("d8"), false);
});

test("Bughouse gibt geschlagene Figuren an den Partner und erlaubt dessen Einsetzen", () => {
  const game = createBughouse();
  assert.equal(game.boards.length, 2);
  assert.equal(game.partners["A-white"], "B-black");
  assert.ok(playBughouse(game, 0, "e2", "e4"));
  assert.ok(playBughouse(game, 0, "d7", "d5"));
  assert.ok(playBughouse(game, 0, "e4", "d5"));
  assert.equal(game.pockets["B-black"].p, 1);
  assert.equal(game.pockets["A-white"].p, 0);
  assert.ok(playBughouse(game, 1, "e2", "e4"));
  assert.ok(bughouseMoves(game, 1, "@p").some((move) => move.to === "h6"));
  assert.ok(playBughouse(game, 1, "@p", "h6"));
  assert.equal(game.boards[1].chess.get("h6").type, "p");
  assert.equal(game.pockets["B-black"].p, 0);
});

test("4-Spieler legt vier Armeen auf 160 Felder und wechselt die Farbe", () => {
  const game = createFourPlayer();
  assert.equal(validSquares().length, 160);
  assert.equal(game.pieces.h1.type, "k");
  assert.equal(game.pieces.a8.type, "k");
  assert.equal(game.pieces.h14.type, "k");
  assert.equal(game.pieces.n8.type, "k");
  assert.equal(game.turn, "red");
  assert.ok(fourPlayerMoves(game).length > 0);
  assert.ok(playFourPlayer(game, "d2", "d4"));
  assert.equal(game.turn, "blue");
  assert.equal(fourPlayerStatus(game).over, false);
});

test("4-Spieler lässt den König nicht im Schach stehen", async () => {
  const { kingAttacked } = await import("../src/variants/fourPlayer.js");
  const game = createFourPlayer();
  game.pieces = {
    h1: { type: "k", color: "red" },
    h4: { type: "r", color: "blue" },
    a8: { type: "k", color: "blue" },
    h14: { type: "k", color: "yellow" },
    n8: { type: "k", color: "green" },
  };
  game.turn = "red";
  assert.equal(kingAttacked(game, "red"), true);
  assert.equal(fourPlayerMoves(game, "h1").some((move) => move.to === "h2"), false);
  assert.ok(fourPlayerMoves(game, "h1").some((move) => move.to === "g1"));
});
