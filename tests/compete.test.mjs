import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  applyWeeklyLeague,
  leagueTable,
  openCompeteDb,
  pairArena,
  pairKnockout,
  pairKnockoutNext,
  pairSwiss,
  rankPlayers,
  rankingFromCompeteDb,
  rankingFromExistingDb,
  splitIntoGroups,
} from "../server/compete.js";

function ids(pairings) {
  return pairings.map((pair) => [pair.white, pair.black].sort().join("-")).sort();
}

test("Rangliste sortiert nach Wertung, dann Partien, dann Name", () => {
  const ranked = rankPlayers([
    { id: "c", name: "Clara", rating: 1600, games: 10 },
    { id: "a", name: "Anna", rating: 1800, games: 4 },
    { id: "b", name: "Bert", rating: 1800, games: 12 },
    { id: "d", name: "Dora", rating: 1800, games: 12 },
  ]);
  assert.deepEqual(ranked.map((row) => row.id), ["b", "d", "a", "c"]);
  assert.deepEqual(ranked.map((row) => row.rank), [1, 2, 3, 4]);
  assert.equal(ranked[0].rating, 1800);
});

test("Liga-Tabelle sortiert nach Punkten und Siegen", () => {
  const table = leagueTable([
    { id: "a", name: "Anna", points: 3, wins: 1, rating: 1500 },
    { id: "b", name: "Bert", points: 4, wins: 2, rating: 1400 },
    { id: "c", name: "Clara", points: 3, wins: 1, rating: 1700 },
  ]);
  assert.deepEqual(table.map((row) => row.id), ["b", "c", "a"]);
  assert.equal(table[0].place, 1);
});

test("Wochenliga teilt Gruppen und steigt auf und ab", () => {
  const gold = {
    id: "gold-1",
    name: "Gold 1",
    tier: 1,
    members: [
      { id: "g1", name: "G1", rating: 1800, points: 6, wins: 3 },
      { id: "g2", name: "G2", rating: 1780, points: 4, wins: 2 },
      { id: "g3", name: "G3", rating: 1760, points: 3, wins: 1 },
      { id: "g4", name: "G4", rating: 1740, points: 1, wins: 0 },
    ],
  };
  const silver = {
    id: "silver-1",
    name: "Silber 1",
    tier: 2,
    members: [
      { id: "s1", name: "S1", rating: 1600, points: 6, wins: 3 },
      { id: "s2", name: "S2", rating: 1580, points: 4, wins: 2 },
      { id: "s3", name: "S3", rating: 1560, points: 2, wins: 1 },
      { id: "s4", name: "S4", rating: 1540, points: 0, wins: 0 },
    ],
  };
  const bronze = {
    id: "bronze-1",
    name: "Bronze 1",
    tier: 3,
    members: [
      { id: "z1", name: "Z1", rating: 1400, points: 5, wins: 2 },
      { id: "z2", name: "Z2", rating: 1380, points: 1, wins: 0 },
    ],
  };

  const result = applyWeeklyLeague([gold, silver, bronze], { promoteCount: 1, relegateCount: 1, groupSize: 8 });
  const byId = Object.fromEntries(result.movements.map((row) => [row.id, row]));

  assert.equal(byId.g1.reason, "stay");
  assert.equal(byId.g4.reason, "relegate");
  assert.equal(byId.g4.toTier, 2);
  assert.equal(byId.s1.reason, "promote");
  assert.equal(byId.s1.toTier, 1);
  assert.equal(byId.s4.reason, "relegate");
  assert.equal(byId.s4.toTier, 3);
  assert.equal(byId.z1.reason, "promote");
  assert.equal(byId.z2.reason, "stay");

  const nextGold = result.groups.find((group) => group.tier === 1);
  const nextSilver = result.groups.find((group) => group.tier === 2);
  const nextBronze = result.groups.find((group) => group.tier === 3);
  assert.ok(nextGold.members.some((member) => member.id === "s1"));
  assert.ok(nextSilver.members.some((member) => member.id === "g4"));
  assert.ok(nextBronze.members.some((member) => member.id === "s4"));
  assert.ok(nextBronze.members.some((member) => member.id === "z2"));
  assert.equal(nextGold.members.every((member) => member.points === 0), true);
});

test("splitIntoGroups füllt Gruppen der Reihe nach", () => {
  const groups = splitIntoGroups([
    { id: "a", name: "A", rating: 4 },
    { id: "b", name: "B", rating: 3 },
    { id: "c", name: "C", rating: 2 },
    { id: "d", name: "D", rating: 1 },
    { id: "e", name: "E", rating: 0 },
  ], 2);
  assert.equal(groups.length, 3);
  assert.deepEqual(groups[0].members.map((row) => row.id), ["a", "b"]);
  assert.deepEqual(groups[2].members.map((row) => row.id), ["e"]);
});

test("Arena paart nur fertige Spieler neu", () => {
  const result = pairArena([
    { id: "a", name: "A", rating: 1800, score: 2, status: "playing", opponents: ["b"] },
    { id: "b", name: "B", rating: 1780, score: 2, status: "playing", opponents: ["a"] },
    { id: "c", name: "C", rating: 1700, score: 1, status: "idle", opponents: ["d"] },
    { id: "d", name: "D", rating: 1680, score: 1, status: "idle", opponents: ["c"] },
    { id: "e", name: "E", rating: 1600, score: 1, status: "idle", opponents: [] },
    { id: "f", name: "F", rating: 1580, score: 0, status: "idle", opponents: [] },
  ]);

  const paired = new Set(result.pairings.flatMap((pair) => [pair.white, pair.black]));
  assert.equal(paired.has("a"), false);
  assert.equal(paired.has("b"), false);
  assert.deepEqual(result.waiting.sort(), ["a", "b"]);
  assert.equal(result.pairings.length, 2);
  assert.equal(result.bye, null);
  assert.equal(paired.has("c") && paired.has("d") && paired.has("e") && paired.has("f"), true);

  const rematch = result.pairings.find((pair) => {
    const both = [pair.white, pair.black];
    return both.includes("c") && both.includes("d");
  });
  assert.equal(rematch, undefined);
});

test("Arena gibt bei ungerader Zahl ein Freilos", () => {
  const result = pairArena([
    { id: "a", rating: 3, score: 1, status: "idle" },
    { id: "b", rating: 2, score: 1, status: "idle" },
    { id: "c", rating: 1, score: 0, status: "idle" },
  ]);
  assert.equal(result.pairings.length, 1);
  assert.equal(result.bye, "c");
});

test("Schweizer Runde 1 paart obere gegen untere Hälfte", () => {
  const result = pairSwiss([
    { id: "1", name: "Eins", rating: 1800, score: 0 },
    { id: "2", name: "Zwei", rating: 1700, score: 0 },
    { id: "3", name: "Drei", rating: 1600, score: 0 },
    { id: "4", name: "Vier", rating: 1500, score: 0 },
  ]);
  assert.deepEqual(ids(result.pairings), ["1-3", "2-4"]);
  assert.equal(result.bye, null);
  const first = result.pairings.find((pair) => [pair.white, pair.black].includes("1"));
  assert.equal(first.white, "1");
});

test("Schweizer System vermeidet Rematches und gibt ein Freilos", () => {
  const result = pairSwiss([
    { id: "a", rating: 1800, score: 1, opponents: ["b"], colors: ["w"] },
    { id: "b", rating: 1700, score: 1, opponents: ["a"], colors: ["b"] },
    { id: "c", rating: 1600, score: 1, opponents: ["d"], colors: ["w"] },
    { id: "d", rating: 1500, score: 0, opponents: ["c"], colors: ["b"] },
    { id: "e", rating: 1400, score: 0, opponents: [], colors: [] },
  ]);
  assert.equal(result.pairings.length, 2);
  assert.equal(result.bye, "e");
  const rematch = result.pairings.find((pair) => {
    const both = [pair.white, pair.black];
    return (both.includes("a") && both.includes("b")) || (both.includes("c") && both.includes("d"));
  });
  assert.equal(rematch, undefined);
  const playedIds = result.pairings.flatMap((pair) => [pair.white, pair.black]);
  assert.equal(new Set(playedIds).size, 4);
});

test("K.-o. setzt nach Wertung und gibt Freilose an die Spitze", () => {
  const result = pairKnockout([
    { id: "a", name: "A", rating: 1800 },
    { id: "b", name: "B", rating: 1700 },
    { id: "c", name: "C", rating: 1600 },
    { id: "d", name: "D", rating: 1500 },
    { id: "e", name: "E", rating: 1400 },
    { id: "f", name: "F", rating: 1300 },
  ]);
  assert.equal(result.size, 8);
  assert.equal(result.matches.length, 4);
  assert.deepEqual(result.byes.sort(), ["a", "b"]);
  const firstRoundPairs = result.matches
    .filter((match) => !match.bye)
    .map((match) => [match.white, match.black].sort().join("-"))
    .sort();
  assert.deepEqual(firstRoundPairs, ["c-f", "d-e"]);
});

test("K.-o. paart die Sieger der nächsten Runde", () => {
  const first = pairKnockout([
    { id: "a", name: "A", rating: 4 },
    { id: "b", name: "B", rating: 3 },
    { id: "c", name: "C", rating: 2 },
    { id: "d", name: "D", rating: 1 },
  ]);
  const played = first.matches.map((match) => ({
    ...match,
    winner: match.white,
    winnerName: match.whiteName,
  }));
  const next = pairKnockoutNext(played);
  assert.equal(next.round, 2);
  assert.equal(next.matches.length, 1);
  assert.equal(next.matches[0].white, played[0].winner);
  assert.equal(next.matches[0].black, played[1].winner);

  const final = pairKnockoutNext([{ ...next.matches[0], winner: next.matches[0].white }]);
  assert.equal(final.champion, next.matches[0].white);
  assert.equal(final.matches.length, 0);
});

test("Paarungen ändern die Eingabe nicht", () => {
  const players = [
    { id: "a", rating: 2, score: 0, opponents: [], colors: [] },
    { id: "b", rating: 1, score: 0, opponents: [], colors: [] },
  ];
  const snapshot = JSON.stringify(players);
  pairArena(players);
  pairSwiss(players);
  pairKnockout(players);
  assert.equal(JSON.stringify(players), snapshot);
});

test("node:sqlite speichert Wertungen und liefert die Rangliste", () => {
  const dir = mkdtempSync(join(tmpdir(), "compete-"));
  const db = openCompeteDb(join(dir, "compete.sqlite"));
  db.prepare("INSERT INTO compete_ratings (user_id, name, pool, rating, games) VALUES (?, ?, ?, ?, ?)").run("a", "Anna", "blitz", 1700, 8);
  db.prepare("INSERT INTO compete_ratings (user_id, name, pool, rating, games) VALUES (?, ?, ?, ?, ?)").run("b", "Bert", "blitz", 1810, 3);
  db.prepare("INSERT INTO compete_ratings (user_id, name, pool, rating, games) VALUES (?, ?, ?, ?, ?)").run("c", "Clara", "rapid", 1900, 9);
  const ranked = rankingFromCompeteDb(db, "blitz");
  assert.deepEqual(ranked.map((row) => row.id), ["b", "a"]);
  db.close();
});

test("Rangliste liest bestehende ratings- und users-Tabellen", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT NOT NULL,
      password_hash TEXT,
      birth_year INTEGER,
      role TEXT,
      created_at TEXT,
      deleted_at TEXT
    );
    CREATE TABLE ratings (
      user_id TEXT NOT NULL,
      pool TEXT NOT NULL,
      rating REAL NOT NULL,
      deviation REAL,
      volatility REAL,
      games INTEGER NOT NULL,
      PRIMARY KEY (user_id, pool)
    );
  `);
  db.prepare("INSERT INTO users (id, name, deleted_at) VALUES (?, ?, NULL)").run("u1", "Mara");
  db.prepare("INSERT INTO users (id, name, deleted_at) VALUES (?, ?, NULL)").run("u2", "Jonas");
  db.prepare("INSERT INTO users (id, name, deleted_at) VALUES (?, ?, ?)").run("u3", "Weg", "2026-01-01");
  db.prepare("INSERT INTO ratings (user_id, pool, rating, games) VALUES (?, ?, ?, ?)").run("u1", "blitz", 1600, 4);
  db.prepare("INSERT INTO ratings (user_id, pool, rating, games) VALUES (?, ?, ?, ?)").run("u2", "blitz", 1720, 2);
  db.prepare("INSERT INTO ratings (user_id, pool, rating, games) VALUES (?, ?, ?, ?)").run("u3", "blitz", 2000, 9);
  const ranked = rankingFromExistingDb(db, "blitz");
  assert.deepEqual(ranked.map((row) => row.name), ["Jonas", "Mara"]);
  db.close();
});
