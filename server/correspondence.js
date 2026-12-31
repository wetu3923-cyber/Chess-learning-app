import { randomBytes } from "node:crypto";
import { Chess } from "chess.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 3;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS correspondence_games (
  id TEXT PRIMARY KEY,
  white_id TEXT,
  black_id TEXT,
  white_guest INTEGER NOT NULL DEFAULT 0,
  black_guest INTEGER NOT NULL DEFAULT 0,
  white_token TEXT,
  black_token TEXT,
  invite_token TEXT UNIQUE NOT NULL,
  fen TEXT NOT NULL,
  pgn TEXT NOT NULL,
  moves TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  result TEXT,
  days_per_move INTEGER NOT NULL,
  turn_started_at INTEGER,
  white_ms INTEGER NOT NULL,
  black_ms INTEGER NOT NULL,
  white_vacation INTEGER NOT NULL DEFAULT 0,
  black_vacation INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS correspondence_conditionals (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  seat TEXT NOT NULL,
  expect_uci TEXT NOT NULL,
  reply_uci TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
`;

function newId() {
  return randomBytes(12).toString("hex");
}

function newToken() {
  return randomBytes(16).toString("hex");
}

function fail(message, code = "invalid") {
  const error = new Error(message);
  error.code = code;
  return error;
}

function uciOf(move) {
  if (!move) return "";
  if (typeof move === "string") return move.trim().toLowerCase();
  const promotion = move.promotion ? String(move.promotion).toLowerCase() : "";
  return `${move.from}${move.to}${promotion}`.toLowerCase();
}

function parseUci(uci) {
  const value = uciOf(uci);
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value)) return null;
  return {
    from: value.slice(0, 2),
    to: value.slice(2, 4),
    promotion: value[4] || undefined,
  };
}

function loadChess(game) {
  const chess = new Chess();
  for (const uci of String(game.moves || "").split(" ").filter(Boolean)) {
    const parsed = parseUci(uci);
    if (!parsed) throw fail("Gespeicherte Zugliste ist ungültig.");
    chess.move(parsed);
  }
  return chess;
}

function resultOf(chess, mover) {
  if (!chess.isGameOver()) return { status: "active", result: "*" };
  if (chess.isCheckmate()) return { status: "finished", result: mover === "w" ? "1-0" : "0-1" };
  return { status: "finished", result: "1/2-1/2" };
}

function publicGame(game, extras = {}) {
  return {
    id: game.id,
    fen: game.fen,
    pgn: game.pgn,
    moves: game.moves,
    status: game.status,
    result: game.result,
    daysPerMove: game.days_per_move,
    whiteMs: game.white_ms,
    blackMs: game.black_ms,
    whiteId: game.white_id,
    blackId: game.black_id,
    whiteGuest: Boolean(game.white_guest),
    blackGuest: Boolean(game.black_guest),
    whiteVacation: Boolean(game.white_vacation),
    blackVacation: Boolean(game.black_vacation),
    turn: new Chess(game.fen).turn(),
    inviteToken: extras.includeInvite ? game.invite_token : undefined,
    seat: extras.seat || null,
    guest: extras.guest || false,
    conditionals: extras.conditionals,
  };
}

export function createCorrespondence(db, options = {}) {
  if (!db) throw fail("Datenbank fehlt.");
  db.exec(SCHEMA);
  const nowFn = typeof options.now === "function" ? options.now : () => Date.now();
  const defaultOrigin = options.origin || "";

  function loadGame(gameId) {
    return db.prepare("SELECT * FROM correspondence_games WHERE id = ?").get(gameId);
  }

  function loadByInvite(token) {
    if (!token) return null;
    return db.prepare("SELECT * FROM correspondence_games WHERE invite_token = ?").get(token);
  }

  function saveGame(game) {
    db.prepare(`UPDATE correspondence_games SET
      white_id = ?, black_id = ?, white_guest = ?, black_guest = ?,
      white_token = ?, black_token = ?, fen = ?, pgn = ?, moves = ?,
      status = ?, result = ?, turn_started_at = ?, white_ms = ?, black_ms = ?,
      white_vacation = ?, black_vacation = ?
      WHERE id = ?`).run(
      game.white_id,
      game.black_id,
      game.white_guest,
      game.black_guest,
      game.white_token,
      game.black_token,
      game.fen,
      game.pgn,
      game.moves,
      game.status,
      game.result,
      game.turn_started_at,
      game.white_ms,
      game.black_ms,
      game.white_vacation,
      game.black_vacation,
      game.id,
    );
  }

  function linesFor(gameId, seat) {
    return db.prepare(
      "SELECT expect_uci, reply_uci, sort_order FROM correspondence_conditionals WHERE game_id = ? AND seat = ? ORDER BY sort_order",
    ).all(gameId, seat).map((row) => ({ expect: row.expect_uci, reply: row.reply_uci }));
  }

  function identify(game, actor = {}) {
    const token = actor.token || actor.guestToken || actor.inviteToken || null;
    const userId = actor.userId || null;
    if (userId && game.white_id === userId) return { seat: "w", guest: Boolean(game.white_guest) };
    if (userId && game.black_id === userId) return { seat: "b", guest: Boolean(game.black_guest) };
    if (token && game.white_token && token === game.white_token) return { seat: "w", guest: true };
    if (token && game.black_token && token === game.black_token) return { seat: "b", guest: true };
    if (token && token === game.invite_token) {
      if (!game.black_id) return { seat: "b", guest: true, joining: true };
      if (game.black_guest) return { seat: "b", guest: true };
      if (!game.white_id) return { seat: "w", guest: true, joining: true };
      if (game.white_guest) return { seat: "w", guest: true };
      return { seat: null, guest: true, viewer: true };
    }
    return null;
  }

  function claimSeat(game, identity, actor = {}) {
    if (!identity?.joining) return identity;
    const guestId = actor.userId || `guest-${newId()}`;
    const guestToken = actor.userId ? null : newToken();
    if (identity.seat === "b") {
      game.black_id = guestId;
      game.black_guest = actor.userId ? 0 : 1;
      game.black_token = guestToken;
    } else {
      game.white_id = guestId;
      game.white_guest = actor.userId ? 0 : 1;
      game.white_token = guestToken;
    }
    if (game.status === "waiting" && game.white_id && game.black_id) {
      game.status = "active";
      game.turn_started_at = nowFn();
    }
    saveGame(game);
    return {
      seat: identity.seat,
      guest: !actor.userId,
      guestToken,
      playerId: guestId,
    };
  }

  function applyClock(game, now = nowFn()) {
    if (game.status !== "active" || !game.turn_started_at) return game;
    const turn = new Chess(game.fen).turn();
    const vacation = turn === "w" ? game.white_vacation : game.black_vacation;
    if (vacation) {
      game.turn_started_at = now;
      saveGame(game);
      return game;
    }
    const elapsed = Math.max(0, now - game.turn_started_at);
    if (turn === "w") game.white_ms -= elapsed;
    else game.black_ms -= elapsed;
    game.turn_started_at = now;
    if (game.white_ms <= 0 || game.black_ms <= 0) {
      game.white_ms = Math.max(0, game.white_ms);
      game.black_ms = Math.max(0, game.black_ms);
      game.status = "finished";
      game.result = game.white_ms <= 0 ? "0-1" : "1-0";
      game.turn_started_at = null;
    }
    saveGame(game);
    return game;
  }

  function playUci(game, uci) {
    const parsed = parseUci(uci);
    if (!parsed) return null;
    const chess = loadChess(game);
    let played;
    try {
      played = chess.move(parsed);
    } catch {
      played = null;
    }
    if (!played) return null;
    const mover = played.color;
    game.fen = chess.fen();
    game.pgn = chess.pgn();
    game.moves = `${game.moves} ${played.from}${played.to}${played.promotion || ""}`.trim();
    const outcome = resultOf(chess, mover);
    game.status = outcome.status;
    game.result = outcome.result;
    if (game.status === "finished") game.turn_started_at = null;
    else game.turn_started_at = nowFn();
    saveGame(game);
    return played;
  }

  function applyConditionalsInternal(game) {
    const applied = [];
    for (let step = 0; step < 32; step += 1) {
      if (game.status !== "active") break;
      const history = String(game.moves || "").split(" ").filter(Boolean);
      if (!history.length) break;
      const last = history[history.length - 1];
      const seat = new Chess(game.fen).turn();
      const lines = linesFor(game.id, seat);
      const match = lines.find((line) => line.expect === last);
      if (!match) break;
      const chess = loadChess(game);
      let legal = false;
      try {
        legal = Boolean(chess.move(parseUci(match.reply)));
      } catch {
        legal = false;
      }
      db.prepare("DELETE FROM correspondence_conditionals WHERE game_id = ? AND seat = ?").run(game.id, seat);
      if (!legal) break;
      const played = playUci(game, match.reply);
      if (!played) break;
      applied.push({ seat, expect: match.expect, reply: match.reply });
    }
    return applied;
  }

  function requireGame(gameId) {
    const game = loadGame(gameId);
    if (!game) throw fail("Partie nicht gefunden.", "not_found");
    return game;
  }

  function requireGameOrToken(input = {}) {
    if (input.gameId) return requireGame(input.gameId);
    const token = input.token || input.inviteToken || input.guestToken;
    if (!token) throw fail("Partie nicht gefunden.", "not_found");
    const byInvite = loadByInvite(token);
    if (byInvite) return byInvite;
    const bySeat = db.prepare("SELECT * FROM correspondence_games WHERE white_token = ? OR black_token = ?").get(token, token);
    if (!bySeat) throw fail("Partie nicht gefunden.", "not_found");
    return bySeat;
  }

  function createGame(input = {}) {
    const days = Number(input.daysPerMove) > 0 ? Number(input.daysPerMove) : DEFAULT_DAYS;
    const bank = Math.round(days * DAY_MS);
    const hostGuest = !input.userId;
    const whiteId = input.userId || `guest-${newId()}`;
    const whiteToken = hostGuest ? newToken() : null;
    const invite = newToken();
    const gameId = newId();
    const created = new Date(nowFn()).toISOString();
    db.prepare(`INSERT INTO correspondence_games (
      id, white_id, black_id, white_guest, black_guest, white_token, black_token, invite_token,
      fen, pgn, moves, status, result, days_per_move, turn_started_at, white_ms, black_ms,
      white_vacation, black_vacation, created_at
    ) VALUES (?, ?, NULL, ?, 0, ?, NULL, ?, ?, '', '', 'waiting', '*', ?, NULL, ?, ?, 0, 0, ?)`).run(
      gameId,
      whiteId,
      hostGuest ? 1 : 0,
      whiteToken,
      invite,
      START,
      days,
      bank,
      bank,
      created,
    );
    const game = loadGame(gameId);
    return {
      game: publicGame(game, { includeInvite: true, seat: "w", guest: hostGuest }),
      seat: "w",
      guest: hostGuest,
      guestToken: whiteToken,
      inviteToken: invite,
    };
  }

  function openGame(input = {}) {
    const game = input.gameId ? loadGame(input.gameId) : loadByInvite(input.token || input.inviteToken);
    if (!game) throw fail("Partie nicht gefunden.", "not_found");
    applyClock(game);
    let current = loadGame(game.id);
    let identity = identify(current, input) || { seat: null, guest: true, viewer: true };
    let claimed = null;
    if (identity.joining) {
      claimed = claimSeat(current, identity, input);
      current = loadGame(current.id);
      identity = { seat: claimed.seat, guest: claimed.guest };
    }
    return {
      game: publicGame(current, {
        seat: identity.seat,
        guest: identity.guest,
        includeInvite: Boolean(identity.seat),
        conditionals: identity.seat ? linesFor(current.id, identity.seat) : undefined,
      }),
      seat: identity.seat,
      guest: Boolean(identity.guest),
      guestToken: claimed?.guestToken || null,
      playerId: claimed?.playerId || (identity.seat === "w" ? current.white_id : identity.seat === "b" ? current.black_id : null),
      viewer: Boolean(identity.viewer),
    };
  }

  function move(input = {}) {
    const game = requireGameOrToken(input);
    applyClock(game);
    if (game.status === "waiting") {
      const identity = identify(game, input);
      if (identity?.joining) claimSeat(game, identity, input);
    }
    const current = loadGame(game.id);
    if (current.status !== "active") throw fail("Die Partie ist nicht aktiv.");
    const identity = identify(current, input);
    if (!identity?.seat) throw fail("Kein Zugang zu dieser Partie.", "forbidden");
    if (identity.joining) claimSeat(current, identity, input);
    const seated = loadGame(current.id);
    const seat = identify(seated, input)?.seat;
    const chess = loadChess(seated);
    if (chess.turn() !== seat) throw fail("Du bist nicht am Zug.");
    const uci = uciOf(input.uci || input);
    const played = playUci(seated, uci);
    if (!played) throw fail("Illegaler Zug.");
    const after = loadGame(seated.id);
    const applied = applyConditionalsInternal(after);
    const latest = loadGame(seated.id);
    return {
      game: publicGame(latest, { seat, guest: Boolean(identify(latest, input)?.guest) }),
      played: `${played.from}${played.to}${played.promotion || ""}`,
      conditionalsApplied: applied,
    };
  }

  function setVacation(input = {}) {
    const game = requireGameOrToken(input);
    applyClock(game);
    const current = loadGame(game.id);
    const identity = identify(current, input);
    if (!identity?.seat) throw fail("Kein Zugang zu dieser Partie.", "forbidden");
    const on = input.on === undefined ? true : Boolean(input.on);
    if (identity.seat === "w") current.white_vacation = on ? 1 : 0;
    else current.black_vacation = on ? 1 : 0;
    if (current.status === "active") current.turn_started_at = nowFn();
    saveGame(current);
    return {
      game: publicGame(loadGame(current.id), { seat: identity.seat, guest: identity.guest }),
      vacation: on,
      gameId: current.id,
    };
  }

  function setConditionals(input = {}) {
    const game = requireGameOrToken(input);
    const identity = identify(game, input);
    if (!identity?.seat) throw fail("Kein Zugang zu dieser Partie.", "forbidden");
    const lines = Array.isArray(input.lines) ? input.lines : [];
    const normalized = lines.map((line, index) => {
      const expect = uciOf(line.expect || line.if || line.opponent);
      const reply = uciOf(line.reply || line.then || line.response);
      if (!parseUci(expect) || !parseUci(reply)) throw fail(`Linie ${index + 1} ist ungültig.`);
      return { expect, reply };
    });
    db.prepare("DELETE FROM correspondence_conditionals WHERE game_id = ? AND seat = ?").run(game.id, identity.seat);
    const created = new Date(nowFn()).toISOString();
    normalized.forEach((line, index) => {
      db.prepare(`INSERT INTO correspondence_conditionals
        (id, game_id, seat, expect_uci, reply_uci, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(newId(), game.id, identity.seat, line.expect, line.reply, index, created);
    });
    return {
      gameId: game.id,
      seat: identity.seat,
      lines: linesFor(game.id, identity.seat),
    };
  }

  function applyConditionals(input = {}) {
    const game = typeof input === "string" ? requireGame(input) : requireGame(input.gameId);
    applyClock(game);
    const current = loadGame(game.id);
    const applied = applyConditionalsInternal(current);
    return {
      game: publicGame(loadGame(current.id)),
      applied,
    };
  }

  function inviteLink(input = {}) {
    const game = input.gameId ? requireGame(input.gameId) : loadByInvite(input.token || input.inviteToken);
    if (!game) throw fail("Partie nicht gefunden.", "not_found");
    const origin = String(input.origin || defaultOrigin || "").replace(/\/$/, "");
    const path = `/?invite=${game.invite_token}`;
    const url = origin ? `${origin}${path}` : path;
    const qr = qrSvg(url);
    return {
      gameId: game.id,
      token: game.invite_token,
      url,
      qrSvg: qr.svg,
      qrKind: qr.kind,
      short: shortInvite(game.invite_token, url),
    };
  }

  return {
    createGame,
    openGame,
    move,
    setVacation,
    setConditionals,
    applyConditionals,
    inviteLink,
    getGame: (gameId) => {
      const game = requireGame(gameId);
      applyClock(game);
      return publicGame(loadGame(gameId));
    },
  };
}

export function shortInvite(token, url) {
  const compact = String(token || "").replace(/[^a-z0-9]/gi, "").slice(0, 12).toUpperCase();
  const grouped = compact.match(/.{1,4}/g)?.join("-") || compact;
  return {
    code: grouped,
    label: `Einladung ${grouped}`,
    url,
  };
}

export function qrSvg(text) {
  const value = String(text || "");
  try {
    const matrix = encodeQr(value);
    return { kind: "qr", svg: matrixToSvg(matrix), matrix };
  } catch {
    return { kind: "fallback", svg: fallbackSvg(value), matrix: null };
  }
}

function fallbackSvg(text) {
  const safe = escapeXml(text);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 80" role="img" aria-label="Einladungslink"><rect width="320" height="80" fill="#fff8ee"/><text x="12" y="32" font-size="12" fill="#1c1915">Einladungslink</text><text x="12" y="56" font-size="11" fill="#1c1915">${safe}</text></svg>`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function matrixToSvg(matrix) {
  const n = matrix.length;
  const quiet = 4;
  const dim = n + quiet * 2;
  let cells = "";
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (matrix[y][x]) cells += `<rect x="${x + quiet}" y="${y + quiet}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="QR-Einladung"><rect width="${dim}" height="${dim}" fill="#fff"/><g fill="#1c1915">${cells}</g></svg>`;
}

const ECC_M = [
  null,
  { total: 26, ec: 10, blocks: [16] },
  { total: 44, ec: 16, blocks: [28] },
  { total: 70, ec: 26, blocks: [44] },
  { total: 100, ec: 18, blocks: [32, 32] },
  { total: 134, ec: 24, blocks: [43, 43] },
  { total: 172, ec: 16, blocks: [27, 27, 27, 27] },
  { total: 196, ec: 18, blocks: [31, 31, 31, 31] },
  { total: 242, ec: 22, blocks: [38, 38, 39, 39] },
  { total: 292, ec: 22, blocks: [36, 36, 36, 37, 37] },
  { total: 346, ec: 26, blocks: [43, 43, 43, 43, 44] },
];

const ALIGN = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

function encodeQr(text) {
  const bytes = Array.from(Buffer.from(text, "utf8"));
  let version = 0;
  for (let candidate = 1; candidate <= 10; candidate += 1) {
    const dataCodewords = ECC_M[candidate].blocks.reduce((sum, size) => sum + size, 0);
    const countBits = candidate < 10 ? 8 : 16;
    const needed = 4 + countBits + bytes.length * 8;
    if (needed <= dataCodewords * 8) {
      version = candidate;
      break;
    }
  }
  if (!version) throw new Error("QR-Daten zu lang");
  const data = buildData(bytes, version);
  const codewords = addEcc(data, version);
  return drawMatrix(codewords, version);
}

function buildData(bytes, version) {
  const dataCodewords = ECC_M[version].blocks.reduce((sum, size) => sum + size, 0);
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) push(byte, 8);
  const capacity = dataCodewords * 8;
  const terminator = Math.min(4, capacity - bits.length);
  for (let i = 0; i < terminator; i += 1) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0));
  }
  const pads = [0xec, 0x11];
  let pad = 0;
  while (data.length < dataCodewords) {
    data.push(pads[pad % 2]);
    pad += 1;
  }
  return data;
}

function addEcc(data, version) {
  const spec = ECC_M[version];
  const blocks = [];
  let offset = 0;
  for (const size of spec.blocks) {
    const block = data.slice(offset, offset + size);
    offset += size;
    blocks.push({ data: block, ecc: reedSolomon(block, spec.ec) });
  }
  const out = [];
  const maxData = Math.max(...spec.blocks);
  for (let i = 0; i < maxData; i += 1) {
    for (const block of blocks) {
      if (i < block.data.length) out.push(block.data[i]);
    }
  }
  for (let i = 0; i < spec.ec; i += 1) {
    for (const block of blocks) out.push(block.ecc[i]);
  }
  return out;
}

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (!a || !b) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function reedSolomon(data, ecCount) {
  const generator = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(generator.length + 1).fill(0);
    for (let j = 0; j < generator.length; j += 1) {
      next[j] ^= generator[j];
      next[j + 1] ^= gfMul(generator[j], GF_EXP[i]);
    }
    generator.splice(0, generator.length, ...next);
  }
  const ecc = new Array(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ ecc[0];
    ecc.shift();
    ecc.push(0);
    if (!factor) continue;
    for (let i = 0; i < generator.length - 1; i += 1) {
      ecc[i] ^= gfMul(generator[i + 1], factor);
    }
  }
  return ecc;
}

function drawMatrix(codewords, version) {
  const size = 21 + (version - 1) * 4;
  const matrix = Array.from({ length: size }, () => Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  function set(x, y, dark, reserve = true) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    matrix[y][x] = dark ? 1 : 0;
    if (reserve) reserved[y][x] = true;
  }

  function finder(x, y) {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        const on = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6
          && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        set(xx, yy, on);
      }
    }
  }

  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);

  for (let i = 8; i < size - 8; i += 1) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }

  const aligns = ALIGN[version];
  for (const y of aligns) {
    for (const x of aligns) {
      if ((x === 6 && y === 6) || (x === 6 && y === size - 7) || (x === size - 7 && y === 6)) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          set(x + dx, y + dy, dist !== 1);
        }
      }
    }
  }

  set(8, size - 8, 1);
  for (let i = 0; i < 9; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  if (version >= 7) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        reserved[i][size - 11 + j] = true;
        reserved[size - 11 + j][i] = true;
      }
    }
  }

  const bits = [];
  for (const byte of codewords) {
    for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
  }
  let bitIndex = 0;
  let upward = true;
  for (let x = size - 1; x > 0; x -= 2) {
    if (x === 6) x -= 1;
    for (let i = 0; i < size; i += 1) {
      const y = upward ? size - 1 - i : i;
      for (const dx of [0, -1]) {
        const xx = x + dx;
        if (reserved[y][xx]) continue;
        matrix[y][xx] = bitIndex < bits.length ? bits[bitIndex] : 0;
        bitIndex += 1;
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let best = matrix;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = matrix.map((row) => row.slice());
    applyMask(candidate, reserved, mask);
    drawFormat(candidate, mask);
    if (version >= 7) drawVersion(candidate, version);
    const score = penalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      best = candidate;
    }
  }
  void bestMask;
  return best;
}

function applyMask(matrix, reserved, mask) {
  const size = matrix.length;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (reserved[y][x]) continue;
      if (maskBit(mask, x, y)) matrix[y][x] ^= 1;
    }
  }
}

function maskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function drawFormat(matrix, mask) {
  const size = matrix.length;
  const data = (0b00 << 3) | mask;
  let bits = data << 10;
  const generator = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((bits >>> i) & 1) bits ^= generator << (i - 10);
  }
  const format = ((data << 10) | bits) ^ 0b101010000010010;
  const positions = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < 15; i += 1) {
    const dark = (format >>> i) & 1;
    matrix[positions[i][1]][positions[i][0]] = dark;
  }
  for (let i = 0; i < 8; i += 1) matrix[8][size - 1 - i] = (format >>> i) & 1;
  for (let i = 8; i < 15; i += 1) matrix[size - 15 + i][8] = (format >>> i) & 1;
}

function drawVersion(matrix, version) {
  let bits = version << 12;
  const generator = 0b1111100100101;
  for (let i = 17; i >= 12; i -= 1) {
    if ((bits >>> i) & 1) bits ^= generator << (i - 12);
  }
  const value = (version << 12) | bits;
  const size = matrix.length;
  for (let i = 0; i < 18; i += 1) {
    const dark = (value >>> i) & 1;
    const a = Math.floor(i / 3);
    const b = size - 11 + (i % 3);
    matrix[a][b] = dark;
    matrix[b][a] = dark;
  }
}

function penalty(matrix) {
  const size = matrix.length;
  let score = 0;
  for (let y = 0; y < size; y += 1) {
    score += runPenalty(matrix[y]);
    score += runPenalty(matrix.map((row) => row[y]));
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const value = matrix[y][x];
      if (value === matrix[y][x + 1] && value === matrix[y + 1][x] && value === matrix[y + 1][x + 1]) score += 3;
    }
  }
  const pattern = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const reverse = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x <= size - 11; x += 1) {
      if (matchPattern(matrix[y], x, pattern) || matchPattern(matrix[y], x, reverse)) score += 40;
      const column = matrix.map((row) => row[x + 0] && 0);
      void column;
    }
  }
  for (let x = 0; x < size; x += 1) {
    const column = matrix.map((row) => row[x]);
    for (let y = 0; y <= size - 11; y += 1) {
      if (matchPattern(column, y, pattern) || matchPattern(column, y, reverse)) score += 40;
    }
  }
  let dark = 0;
  for (const row of matrix) for (const cell of row) dark += cell;
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

function runPenalty(line) {
  let score = 0;
  let run = 1;
  for (let i = 1; i <= line.length; i += 1) {
    if (i < line.length && line[i] === line[i - 1]) run += 1;
    else {
      if (run >= 5) score += 3 + (run - 5);
      run = 1;
    }
  }
  return score;
}

function matchPattern(line, start, pattern) {
  for (let i = 0; i < pattern.length; i += 1) {
    if (line[start + i] !== pattern[i]) return false;
  }
  return true;
}
