import { createServer } from "node:http";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Chess } from "chess.js";
import { WebSocketServer } from "ws";
import { openDb } from "./db.js";
import { updateRating } from "./glicko2.js";
import { createCorrespondence } from "./correspondence.js";
import { createCommunity } from "./community.js";
import { analyseFen, stockfishPath } from "./stockfish.js";
import { reviewPgn } from "./review.js";
import { createEvents } from "./events.js";
import { engineMatch } from "./fairplay.js";
import { createLeague, rebuildBlitz } from "./league.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const PORT = Number(process.env.PORT || 8787);
const db = openDb(process.env.ZUGWERK_DB || "data/zugwerk.sqlite");
const correspondence = createCorrespondence(db, { origin: process.env.ZUGWERK_ORIGIN || "http://127.0.0.1:5173" });
const community = createCommunity(db);
rebuildBlitz(db, updateRating);
const leagueApi = createLeague(db, ratingFor);
db.exec(`CREATE TABLE IF NOT EXISTS event_signups (
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (event_id, user_id)
)`);
const EVENTS = [
  { id: "arena-abend", name: "Feierabend-Arena", kind: "Arena" },
  { id: "swiss-samstag", name: "Samstag Schweizer", kind: "Schweizer" },
  { id: "ko-sonntag", name: "Sonntag K.-o.", kind: "K.-o." },
];
const eventsApi = createEvents(db, { events: EVENTS, newId: id, startFen: START });
db.exec(`CREATE TABLE IF NOT EXISTS fair_play (
  game_id TEXT PRIMARY KEY,
  white_match INTEGER NOT NULL,
  black_match INTEGER NOT NULL,
  flagged INTEGER NOT NULL,
  checked_at TEXT NOT NULL
)`);
const sockets = new Map();

function id() {
  return randomBytes(12).toString("hex");
}

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 200000) {
        reject(new Error("Anfrage zu groß."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function userByToken(token) {
  if (!token) return null;
  const session = db.prepare("SELECT user_id FROM sessions WHERE token = ?").get(token);
  if (!session) return null;
  return db.prepare("SELECT id, email, name, birth_year, role FROM users WHERE id = ? AND deleted_at IS NULL").get(session.user_id);
}

function ratingFor(userId, pool) {
  const row = db.prepare("SELECT rating, deviation, volatility, games FROM ratings WHERE user_id = ? AND pool = ?").get(userId, pool);
  if (row) return row;
  db.prepare("INSERT INTO ratings (user_id, pool, rating, deviation, volatility, games) VALUES (?, ?, 1500, 350, 0.06, 0)").run(userId, pool);
  return { rating: 1500, deviation: 350, volatility: 0.06, games: 0 };
}

function publicGame(game) {
  return {
    id: game.id,
    pool: game.pool,
    fen: game.fen,
    pgn: game.pgn,
    status: game.status,
    result: game.result,
    whiteMs: game.white_ms,
    blackMs: game.black_ms,
    incrementMs: game.increment_ms,
    turn: new Chess(game.fen).turn(),
  };
}

function applyClock(game, now = Date.now()) {
  if (game.status !== "active" || !game.turn_started_at) return game;
  const elapsed = now - game.turn_started_at;
  const turn = new Chess(game.fen).turn();
  if (turn === "w") game.white_ms -= elapsed;
  else game.black_ms -= elapsed;
  game.turn_started_at = now;
  if (game.white_ms <= 0 || game.black_ms <= 0) {
    game.white_ms = Math.max(0, game.white_ms);
    game.black_ms = Math.max(0, game.black_ms);
    game.status = "finished";
    game.result = game.white_ms <= 0 ? "0-1" : "1-0";
    finishRatings(game);
  } else {
    db.prepare("UPDATE games SET white_ms = ?, black_ms = ?, turn_started_at = ? WHERE id = ?").run(game.white_ms, game.black_ms, game.turn_started_at, game.id);
  }
  return game;
}

function finishRatings(game) {
  const updated = db.prepare("UPDATE games SET status = ?, result = ?, fen = ?, pgn = ?, moves = ?, white_ms = ?, black_ms = ?, turn_started_at = NULL WHERE id = ? AND status = 'active'")
    .run(game.status, game.result, game.fen, game.pgn, game.moves || "", game.white_ms, game.black_ms, game.id);
  if (!updated.changes) return;
  if (!game.white_id || !game.black_id || game.result === "*") return;
  const white = ratingFor(game.white_id, game.pool);
  const black = ratingFor(game.black_id, game.pool);
  const whiteScore = game.result === "1-0" ? 1 : game.result === "0-1" ? 0 : 0.5;
  const nextWhite = updateRating(white, [{ ...black, score: whiteScore }]);
  const nextBlack = updateRating(black, [{ ...white, score: 1 - whiteScore }]);
  db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = ?")
    .run(nextWhite.rating, nextWhite.deviation, nextWhite.volatility, game.white_id, game.pool);
  db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = ?")
    .run(nextBlack.rating, nextBlack.deviation, nextBlack.volatility, game.black_id, game.pool);
  if (game.pool !== "blitz") {
    const whiteBlitz = ratingFor(game.white_id, "blitz");
    const blackBlitz = ratingFor(game.black_id, "blitz");
    const nextWhiteBlitz = updateRating(whiteBlitz, [{ ...blackBlitz, score: whiteScore }]);
    const nextBlackBlitz = updateRating(blackBlitz, [{ ...whiteBlitz, score: 1 - whiteScore }]);
    db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = ?")
      .run(nextWhiteBlitz.rating, nextWhiteBlitz.deviation, nextWhiteBlitz.volatility, game.white_id, "blitz");
    db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = ?")
      .run(nextBlackBlitz.rating, nextBlackBlitz.deviation, nextBlackBlitz.volatility, game.black_id, "blitz");
  }
  eventsApi.advance(game);
  engineMatch(game.pgn).then((result) => {
    if (!result?.checked) return;
    db.prepare("INSERT OR REPLACE INTO fair_play (game_id, white_match, black_match, flagged, checked_at) VALUES (?, ?, ?, ?, ?)")
      .run(game.id, result.white, result.black, result.flagged ? 1 : 0, new Date().toISOString());
  }).catch(() => {});
}

function broadcast(game) {
  const payload = JSON.stringify({ type: "state", game: publicGame(game) });
  for (const [socket, meta] of sockets) {
    if (meta.gameId === game.id && socket.readyState === 1) socket.send(payload);
  }
}

function loadGame(gameId) {
  return db.prepare("SELECT * FROM games WHERE id = ?").get(gameId);
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    });
    res.end();
    return;
  }
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (req.method === "POST" && url.pathname === "/api/register") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const name = String(body.name || "").trim();
      const birthYear = Number(body.birthYear);
      if (!email.includes("@") || password.length < 8 || name.length < 2 || !Number.isInteger(birthYear) || birthYear < 1900 || birthYear > new Date().getFullYear()) {
        json(res, 400, { error: "Bitte E-Mail, Name, Geburtsjahr und ein Passwort mit mindestens 8 Zeichen angeben." });
        return;
      }
      const taken = db.prepare("SELECT id FROM users WHERE name = ? AND deleted_at IS NULL").get(name);
      if (taken) {
        json(res, 409, { error: "Dieser Name ist schon vergeben." });
        return;
      }
      const role = new Date().getFullYear() - birthYear < 16 ? "child" : "player";
      const userId = id();
      try {
        db.prepare("INSERT INTO users (id, email, name, password_hash, birth_year, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(userId, email, name, hashPassword(password), birthYear, role, new Date().toISOString());
      } catch {
        json(res, 409, { error: "Diese E-Mail ist schon registriert." });
        return;
      }
      const session = id();
      db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(session, userId, new Date().toISOString());
      json(res, 200, { token: session, user: { id: userId, name, role } });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/login") {
      const body = await readBody(req);
      const user = db.prepare("SELECT * FROM users WHERE email = ? AND deleted_at IS NULL").get(String(body.email || "").trim().toLowerCase());
      if (!user || !checkPassword(String(body.password || ""), user.password_hash)) {
        json(res, 401, { error: "Anmeldung fehlgeschlagen." });
        return;
      }
      const session = id();
      db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(session, user.id, new Date().toISOString());
      json(res, 200, { token: session, user: { id: user.id, name: user.name, role: user.role } });
      return;
    }
    const user = userByToken(token);
    if (req.method === "GET" && url.pathname === "/api/me") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      json(res, 200, { user, ratings: db.prepare("SELECT pool, rating, deviation, games FROM ratings WHERE user_id = ?").all(user.id) });
      return;
    }
    if (req.method === "DELETE" && url.pathname === "/api/account") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      db.prepare("UPDATE users SET deleted_at = ?, email = ?, name = ? WHERE id = ?").run(new Date().toISOString(), `deleted-${user.id}@invalid.local`, "Gelöscht", user.id);
      db.prepare("UPDATE games SET status = 'cancelled' WHERE status = 'waiting' AND white_id = ?").run(user.id);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/seek") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      const body = await readBody(req);
      const customMinutes = Number(body.minutes);
      const customIncrement = Number(body.increment);
      const custom = body.pool === "custom" && customMinutes >= 1 && customMinutes <= 180 && customIncrement >= 0 && customIncrement <= 60;
      const pool = custom ? `custom-${customMinutes}-${customIncrement}` : (["bullet", "blitz", "rapid"].includes(body.pool) ? body.pool : "blitz");
      const initial = custom ? customMinutes * 60000 : (pool === "bullet" ? 60000 : pool === "rapid" ? 600000 : 180000);
      const increment = custom ? customIncrement * 1000 : (pool === "blitz" ? 2000 : 0);
      const active = db.prepare("SELECT * FROM games WHERE status = 'active' AND (white_id = ? OR black_id = ?) ORDER BY created_at DESC").get(user.id, user.id);
      if (active) {
        json(res, 200, { game: publicGame(active), color: active.white_id === user.id ? "w" : "b" });
        return;
      }
      db.prepare("UPDATE games SET status = 'cancelled' WHERE status = 'waiting' AND white_id = ?").run(user.id);
      const mine = ratingFor(user.id, pool);
      const waiting = db.prepare("SELECT * FROM games WHERE status = 'waiting' AND pool = ? AND white_id != ?").all(pool, user.id)
        .find((game) => {
          const owner = db.prepare("SELECT id FROM users WHERE id = ? AND deleted_at IS NULL").get(game.white_id);
          return owner && Math.abs(ratingFor(game.white_id, pool).rating - mine.rating) <= 200;
        });
      if (waiting) {
        const joined = db.prepare("UPDATE games SET black_id = ?, status = 'active', turn_started_at = ? WHERE id = ? AND status = 'waiting' AND black_id IS NULL").run(user.id, Date.now(), waiting.id);
        if (!joined.changes) {
          json(res, 409, { error: "Die Partie ist schon vergeben." });
          return;
        }
        const game = loadGame(waiting.id);
        broadcast(game);
        json(res, 200, { game: publicGame(game), color: "b" });
        return;
      }
      const gameId = id();
      db.prepare(`INSERT INTO games (id, pool, white_id, black_id, fen, pgn, moves, status, result, initial_ms, increment_ms, white_ms, black_ms, turn_started_at, created_at)
        VALUES (?, ?, ?, NULL, ?, '', '', 'waiting', '*', ?, ?, ?, ?, NULL, ?)`)
        .run(gameId, pool, user.id, START, initial, increment, initial, initial, new Date().toISOString());
      json(res, 200, { game: publicGame(loadGame(gameId)), color: "w" });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/seek/cancel") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      db.prepare("UPDATE games SET status = 'cancelled' WHERE status = 'waiting' AND white_id = ?").run(user.id);
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/leaderboard") {
      const pool = ["bullet", "blitz", "rapid"].includes(url.searchParams.get("pool")) ? url.searchParams.get("pool") : "blitz";
      const rows = db.prepare(`SELECT users.name AS name, ratings.rating AS rating, ratings.games AS games
        FROM ratings JOIN users ON users.id = ratings.user_id
        WHERE ratings.pool = ? AND users.deleted_at IS NULL AND users.role != 'child'
        ORDER BY ratings.rating DESC LIMIT 50`).all(pool);
      json(res, 200, { pool, rows });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/league") {
      json(res, 200, leagueApi.snapshot());
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/league/close") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      json(res, 200, leagueApi.closeWeek());
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/fairplay/")) {
      const gameId = url.pathname.slice("/api/fairplay/".length);
      const row = db.prepare("SELECT white_match, black_match, flagged FROM fair_play WHERE game_id = ?").get(gameId);
      if (!row) return json(res, 404, { error: "Noch keine Prüfung." });
      json(res, 200, { whiteMatch: row.white_match, blackMatch: row.black_match, flagged: Boolean(row.flagged) });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/analyse") {
      const body = await readBody(req);
      const fen = String(body.fen || "").trim();
      if (!fen) return json(res, 400, { error: "FEN fehlt." });
      try {
        const result = await analyseFen(fen, 12);
        json(res, 200, result);
      } catch (error) {
        json(res, 503, { error: error.message });
      }
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/review") {
      const body = await readBody(req);
      try {
        json(res, 200, await reviewPgn(body.pgn, 10));
      } catch (error) {
        json(res, 400, { error: error.message });
      }
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/engine") {
      json(res, 200, { stockfish: Boolean(stockfishPath()) });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/live") {
      const rows = db.prepare("SELECT * FROM games WHERE status = 'active' ORDER BY created_at DESC LIMIT 20").all();
      json(res, 200, {
        games: rows.map((game) => ({
          ...publicGame(game),
          white: db.prepare("SELECT name FROM users WHERE id = ?").get(game.white_id)?.name || "Weiß",
          black: db.prepare("SELECT name FROM users WHERE id = ?").get(game.black_id)?.name || "Schwarz",
        })),
      });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/events") {
      json(res, 200, {
        events: EVENTS.map((event) => eventsApi.publicEvent(event)),
      });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/events/join") {
      if (!user) return json(res, 401, { error: "Nicht angemeldet." });
      const body = await readBody(req);
      if (!EVENTS.some((event) => event.id === body.id)) return json(res, 404, { error: "Event nicht gefunden." });
      const run = eventsApi.loadRun(body.id);
      if (run) {
        const game = eventsApi.gameFor(user.id, run);
        const color = game ? (game.white_id === user.id ? "w" : "b") : null;
        json(res, 200, { ok: true, game: game ? publicGame(game) : null, color, event: eventsApi.publicEvent(EVENTS.find((event) => event.id === body.id)) });
        return;
      }
      db.prepare("INSERT OR IGNORE INTO event_signups (event_id, user_id, created_at) VALUES (?, ?, ?)").run(body.id, user.id, new Date().toISOString());
      eventsApi.maybeStart(body.id);
      const started = eventsApi.loadRun(body.id);
      const game = eventsApi.gameFor(user.id, started);
      const color = game ? (game.white_id === user.id ? "w" : "b") : null;
      json(res, 200, { ok: true, game: game ? publicGame(game) : null, color, event: eventsApi.publicEvent(EVENTS.find((event) => event.id === body.id)) });
      return;
    }
    if (url.pathname.startsWith("/api/correspondence")) {
      const body = req.method === "POST" ? await readBody(req) : {};
      const identity = { userId: user?.id, token: body.token || url.searchParams.get("token"), gameId: body.gameId };
      try {
        if (req.method === "POST" && url.pathname === "/api/correspondence") {
          json(res, 200, correspondence.createGame({ userId: user?.id, daysPerMove: body.daysPerMove }));
          return;
        }
        if (req.method === "POST" && url.pathname === "/api/correspondence/open") {
          json(res, 200, correspondence.openGame({ ...identity, token: body.token || body.inviteToken }));
          return;
        }
        if (req.method === "POST" && url.pathname === "/api/correspondence/move") {
          json(res, 200, correspondence.move({ ...identity, from: body.from, to: body.to, promotion: body.promotion, uci: body.uci }));
          return;
        }
        if (req.method === "POST" && url.pathname === "/api/correspondence/vacation") {
          json(res, 200, correspondence.setVacation({ ...identity, on: body.on }));
          return;
        }
        if (req.method === "POST" && url.pathname === "/api/correspondence/conditionals") {
          json(res, 200, correspondence.setConditionals({ ...identity, lines: body.lines }));
          return;
        }
        if (req.method === "GET" && url.pathname === "/api/correspondence/invite") {
          const token = url.searchParams.get("token");
          if (!token) return json(res, 401, { error: "Einladungstoken fehlt." });
          json(res, 200, correspondence.inviteLink({ token, origin: process.env.ZUGWERK_ORIGIN || "http://127.0.0.1:5173" }));
          return;
        }
      } catch (error) {
        json(res, error.status === "not_found" ? 404 : 400, { error: error.message });
        return;
      }
    }
    if (url.pathname.startsWith("/api/friends") || url.pathname.startsWith("/api/chat") || url.pathname.startsWith("/api/clubs") || url.pathname.startsWith("/api/forum") || url.pathname === "/api/block" || url.pathname === "/api/report") {
      try {
        if (req.method === "GET" && url.pathname === "/api/clubs") return json(res, 200, { clubs: community.listClubs() });
        if (req.method === "GET" && url.pathname === "/api/forum") {
          if (user?.role === "child") return json(res, 403, { error: "Kinderprofile nutzen keinen öffentlichen Chat und kein Forum." });
          return json(res, 200, { posts: community.listForum() });
        }
        if (!user) return json(res, 401, { error: "Nicht angemeldet." });
        const body = req.method === "POST" ? await readBody(req) : {};
        if (req.method === "GET" && url.pathname === "/api/friends") return json(res, 200, { friends: community.listFriends(user) });
        if (req.method === "POST" && url.pathname === "/api/friends") return json(res, 200, community.addFriend(user, body.name));
        if (req.method === "POST" && url.pathname === "/api/chat") return json(res, 200, community.sendMessage(user, body.name, body.body));
        if (req.method === "GET" && url.pathname === "/api/chat") {
          const withName = url.searchParams.get("with");
          if (!withName) return json(res, 400, { error: "Name fehlt." });
          return json(res, 200, { messages: community.listMessages(user, withName) });
        }
        if (req.method === "POST" && url.pathname === "/api/clubs") return json(res, 200, community.createClub(user, body.name));
        if (req.method === "POST" && url.pathname === "/api/clubs/join") return json(res, 200, community.joinClub(user, body.id));
        if (req.method === "POST" && url.pathname === "/api/forum") return json(res, 200, community.postForum(user, body.title, body.body));
        if (req.method === "POST" && url.pathname === "/api/block") return json(res, 200, community.block(user, body.name));
        if (req.method === "POST" && url.pathname === "/api/report") return json(res, 200, community.report(user, body.name, body.reason));
      } catch (error) {
        json(res, error.status || 400, { error: error.message });
        return;
      }
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/game/")) {
      const game = loadGame(url.pathname.slice("/api/game/".length));
      if (!game) return json(res, 404, { error: "Partie nicht gefunden." });
      applyClock(game);
      json(res, 200, { game: publicGame(loadGame(game.id)) });
      return;
    }
    json(res, 404, { error: "Nicht gefunden." });
  } catch {
    json(res, 400, { error: "Anfrage ungültig." });
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (socket, req) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const user = userByToken(url.searchParams.get("token"));
  const gameId = url.searchParams.get("game");
  if (!user || !gameId) {
    socket.close();
    return;
  }
  sockets.set(socket, { userId: user.id, gameId });
  const game = loadGame(gameId);
  if (game) socket.send(JSON.stringify({ type: "state", game: publicGame(applyClock(game)) }));
  socket.on("message", (raw) => {
    let message;
    try { message = JSON.parse(String(raw)); } catch { return; }
    const current = loadGame(gameId);
    if (!current || current.status !== "active") return;
    applyClock(current);
    if (current.status !== "active") {
      broadcast(loadGame(gameId));
      return;
    }
    if (message.type !== "move") return;
    const chess = new Chess();
    try {
      for (const uci of current.moves.split(" ").filter(Boolean)) {
        chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      }
    } catch {
      socket.send(JSON.stringify({ type: "error", error: "Die Partie konnte nicht gelesen werden." }));
      return;
    }
    const seat = current.white_id === user.id ? "w" : current.black_id === user.id ? "b" : null;
    if (!seat || chess.turn() !== seat) {
      socket.send(JSON.stringify({ type: "error", error: "Du bist nicht am Zug." }));
      return;
    }
    let played;
    try {
      played = chess.move({ from: message.from, to: message.to, promotion: message.promotion || "q" });
    } catch {
      played = null;
    }
    if (!played) {
      socket.send(JSON.stringify({ type: "error", error: "Illegaler Zug." }));
      return;
    }
    if (seat === "w") current.white_ms += current.increment_ms;
    else current.black_ms += current.increment_ms;
    current.fen = chess.fen();
    current.pgn = chess.pgn();
    current.moves = `${current.moves} ${played.from}${played.to}${played.promotion || ""}`.trim();
    current.turn_started_at = Date.now();
    if (chess.isGameOver()) {
      current.status = "finished";
      current.result = chess.isCheckmate() ? (seat === "w" ? "1-0" : "0-1") : "1/2-1/2";
      finishRatings(current);
    } else {
      db.prepare("UPDATE games SET fen = ?, pgn = ?, moves = ?, white_ms = ?, black_ms = ?, turn_started_at = ? WHERE id = ?")
        .run(current.fen, current.pgn, current.moves, current.white_ms, current.black_ms, current.turn_started_at, current.id);
    }
    broadcast(loadGame(gameId));
  });
  socket.on("close", () => sockets.delete(socket));
});

setInterval(() => {
  for (const game of db.prepare("SELECT * FROM games WHERE status = 'active'").all()) {
    const before = game.status;
    applyClock(game);
    if (before !== game.status) broadcast(loadGame(game.id));
  }
}, 500);

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Zugwerk-Server auf http://127.0.0.1:${PORT}`);
});
