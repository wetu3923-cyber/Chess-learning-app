import { pairArena, pairKnockout, pairKnockoutNext, pairSwiss } from "./compete.js";

const MAX_ROUNDS = { Arena: 3, Schweizer: 3, "K.-o.": 8 };

export function createEvents(db, { events, newId, startFen }) {
  db.exec(`CREATE TABLE IF NOT EXISTS event_runs (
    event_id TEXT PRIMARY KEY,
    round INTEGER NOT NULL,
    status TEXT NOT NULL,
    pairings TEXT NOT NULL
  )`);

  function playersOf(eventId) {
    return db.prepare(`SELECT users.id, users.name, COALESCE(ratings.rating, 1500) AS rating, COALESCE(ratings.games, 0) AS games
      FROM event_signups
      JOIN users ON users.id = event_signups.user_id
      LEFT JOIN ratings ON ratings.user_id = users.id AND ratings.pool = 'blitz'
      WHERE event_signups.event_id = ? AND users.deleted_at IS NULL
      ORDER BY event_signups.created_at`).all(eventId).map((row) => ({
      id: row.id,
      name: row.name,
      rating: row.rating,
      games: row.games,
      score: 0,
      opponents: [],
      colors: [],
      hadBye: false,
    }));
  }

  function loadRun(eventId) {
    const row = db.prepare("SELECT * FROM event_runs WHERE event_id = ?").get(eventId);
    if (!row) return null;
    return { ...row, pairings: JSON.parse(row.pairings) };
  }

  function saveRun(eventId, round, status, pairings) {
    db.prepare(`INSERT INTO event_runs (event_id, round, status, pairings) VALUES (?, ?, ?, ?)
      ON CONFLICT(event_id) DO UPDATE SET round = excluded.round, status = excluded.status, pairings = excluded.pairings`)
      .run(eventId, round, status, JSON.stringify(pairings));
  }

  function createGame(pool, whiteId, blackId) {
    const gameId = newId();
    db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
      VALUES (?, ?, ?, ?, ?, '', '', 'active', '*', 180000, 2000, 180000, 180000, ?, ?)`)
      .run(gameId, pool, whiteId, blackId, startFen, Date.now(), new Date().toISOString());
    return gameId;
  }

  function historyPlayers(eventId, players) {
    const run = loadRun(eventId);
    if (!run) return players;
    const byId = new Map(players.map((player) => [player.id, player]));
    for (const pairing of run.pairings) {
      if (pairing.bye) {
        const player = byId.get(pairing.bye);
        if (player) {
          player.score += 1;
          player.hadBye = true;
        }
        continue;
      }
      const white = byId.get(pairing.white);
      const black = byId.get(pairing.black);
      if (!white || !black || !pairing.result || pairing.result === "*") continue;
      white.opponents.push(black.id);
      black.opponents.push(white.id);
      white.colors.push("w");
      black.colors.push("b");
      if (pairing.result === "1-0") white.score += 1;
      else if (pairing.result === "0-1") black.score += 1;
      else {
        white.score += 0.5;
        black.score += 0.5;
      }
    }
    return players;
  }

  function pairRound(event, players, previous) {
    if (event.kind === "Schweizer") return pairSwiss(players);
    if (event.kind === "K.-o.") {
      if (!previous) return pairKnockout(players);
      return pairKnockoutNext(previous.map((pairing) => ({
        round: pairing.round,
        winner: pairing.winner,
      })));
    }
    return pairArena(players.map((player) => ({ ...player, idle: true })));
  }

  function startRound(event, round, previous) {
    const players = historyPlayers(event.id, playersOf(event.id));
    const paired = pairRound(event, players, previous);
    const matches = paired.matches || paired.pairings || [];
    const pairings = [];
    for (const match of matches) {
      if (match.bye || !match.white || !match.black) {
        const bye = match.winner || match.bye || paired.bye;
        if (bye) pairings.push({ round, bye, winner: bye, result: "bye" });
        continue;
      }
      const gameId = createGame(`event-${event.id}`, match.white, match.black);
      pairings.push({
        round,
        gameId,
        white: match.white,
        black: match.black,
        whiteName: match.whiteName,
        blackName: match.blackName,
        result: "*",
        winner: null,
      });
    }
    if (paired.bye && !pairings.some((pairing) => pairing.bye === paired.bye)) {
      pairings.push({ round, bye: paired.bye, winner: paired.bye, result: "bye" });
    }
    if (paired.champion) {
      const earlier = loadRun(event.id)?.pairings || [];
      saveRun(event.id, round, "finished", earlier);
      return loadRun(event.id);
    }
    const earlier = (loadRun(event.id)?.pairings || []).filter((pairing) => pairing.round !== round);
    saveRun(event.id, round, "running", [...earlier, ...pairings]);
    return loadRun(event.id);
  }

  function maybeStart(eventId) {
    const event = events.find((item) => item.id === eventId);
    if (!event || loadRun(eventId)) return loadRun(eventId);
    if (playersOf(eventId).length < 2) return null;
    return startRound(event, 1, null);
  }

  function gameFor(userId, run) {
    if (!run) return null;
    const pairing = run.pairings.find((item) => item.round === run.round && item.gameId && (item.white === userId || item.black === userId) && item.result === "*");
    if (!pairing) return null;
    return db.prepare("SELECT * FROM games WHERE id = ?").get(pairing.gameId);
  }

  function advance(game) {
    if (!game?.pool?.startsWith("event-") || game.status !== "finished") return;
    const eventId = game.pool.slice("event-".length);
    const event = events.find((item) => item.id === eventId);
    const run = loadRun(eventId);
    if (!event || !run || run.status !== "running") return;
    const pairings = run.pairings.map((pairing) => {
      if (pairing.gameId !== game.id) return pairing;
      let winner = game.result === "1-0" ? pairing.white : game.result === "0-1" ? pairing.black : null;
      if (!winner && event.kind === "K.-o.") {
        if ((game.white_ms || 0) > (game.black_ms || 0)) winner = pairing.white;
        else if ((game.black_ms || 0) > (game.white_ms || 0)) winner = pairing.black;
        else winner = pairing.white;
      }
      return { ...pairing, result: game.result, winner };
    });
    saveRun(eventId, run.round, "running", pairings);
    const current = pairings.filter((pairing) => pairing.round === run.round);
    if (current.some((pairing) => pairing.gameId && pairing.result === "*")) return;
    const limit = MAX_ROUNDS[event.kind] || 3;
    if (event.kind === "K.-o.") {
      const winners = current.map((pairing) => pairing.winner).filter(Boolean);
      if (winners.length <= 1) {
        saveRun(eventId, run.round, "finished", pairings);
        return;
      }
      startRound(event, run.round + 1, current);
      return;
    }
    if (run.round >= limit) {
      saveRun(eventId, run.round, "finished", pairings);
      return;
    }
    startRound(event, run.round + 1, current);
  }

  function publicEvent(event) {
    const run = loadRun(event.id);
    const names = new Map(playersOf(event.id).map((player) => [player.id, player.name]));
    return {
      ...event,
      players: db.prepare("SELECT COUNT(*) AS n FROM event_signups WHERE event_id = ?").get(event.id).n,
      round: run?.round || 0,
      status: run?.status || "Anmeldung",
      pairings: (run?.pairings || []).map((pairing) => ({
        ...pairing,
        whiteName: pairing.whiteName || names.get(pairing.white) || "",
        blackName: pairing.blackName || names.get(pairing.black) || "",
        byeName: pairing.bye ? names.get(pairing.bye) || "" : "",
      })),
    };
  }

  return { maybeStart, gameFor, advance, publicEvent, loadRun };
}
