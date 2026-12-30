import { Chess } from "chess.js";

export const THEMES = [
  { id: "alle", label: "Alle Themen" },
  { id: "matt", label: "Matt" },
  { id: "haengend", label: "Hängende Figur" },
  { id: "gabel", label: "Gabel" },
  { id: "fesselung", label: "Fesselung" },
  { id: "spies", label: "Spieß" },
  { id: "abzug", label: "Abzug" },
  { id: "umwandlung", label: "Umwandlung" },
  { id: "endspiel", label: "Endspiel" },
];

export const LEVELS = [
  { id: "alle", label: "Alle Niveaus" },
  { id: 1, label: "Einsteiger" },
  { id: 2, label: "Leicht" },
  { id: 3, label: "Mittel" },
  { id: 4, label: "Schwer" },
];

export function parseUci(uci) {
  const text = String(uci || "").trim().toLowerCase();
  return {
    from: text.slice(0, 2),
    to: text.slice(2, 4),
    promotion: text[4] || undefined,
  };
}

export function toUci(from, to, promotion) {
  return `${from}${to}${promotion || ""}`;
}

export function dateKey(value = new Date()) {
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hashDate(key) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function puzzleList(catalog) {
  if (Array.isArray(catalog)) return catalog;
  return catalog?.puzzles || [];
}

export function normalizePuzzle(raw) {
  const moves = [...(raw.moves || [])];
  let fen = raw.fen;
  let setup = null;
  if (raw.format === "lichess") {
    if (moves.length < 2) {
      throw new Error("Lichess-Puzzle braucht Gegnerzug und Lösung");
    }
    const game = new Chess(fen);
    const first = parseUci(moves.shift());
    const played = game.move(first);
    if (!played) throw new Error("Gegnerzug im Lichess-Puzzle ist illegal");
    setup = first;
    fen = game.fen();
  }
  const solution = moves;
  return {
    ...raw,
    startFen: raw.fen,
    fen,
    setup,
    solution,
    playerMoves: solution.filter((_, index) => index % 2 === 0),
  };
}

export function filterPuzzles(catalog, { theme, level } = {}) {
  return puzzleList(catalog)
    .map(normalizePuzzle)
    .filter((puzzle) => {
      const themeOk = !theme || theme === "alle" || puzzle.theme === theme;
      const levelOk = !level || level === "alle" || Number(puzzle.level) === Number(level);
      return themeOk && levelOk;
    });
}

export function dailyPuzzle(catalog, date = new Date()) {
  const list = puzzleList(catalog).map(normalizePuzzle);
  if (!list.length) return null;
  const key = dateKey(date);
  return list[hashDate(key) % list.length];
}

export function createSession(puzzle) {
  const normalized = puzzle.solution ? puzzle : normalizePuzzle(puzzle);
  return {
    puzzle: normalized,
    game: new Chess(normalized.fen),
    ply: 0,
    status: "playing",
    played: [],
    last: null,
  };
}

export function expectedMove(session) {
  return session.puzzle.solution[session.ply] || null;
}

function applyUci(game, uci) {
  const move = parseUci(uci);
  try {
    return game.move(move);
  } catch {
    return null;
  }
}

function autoplayReplies(session) {
  while (session.ply < session.puzzle.solution.length && session.ply % 2 === 1) {
    const reply = applyUci(session.game, session.puzzle.solution[session.ply]);
    if (!reply) {
      session.status = "failed";
      return false;
    }
    session.ply += 1;
    session.last = reply;
  }
  return true;
}

export function playPuzzleMove(session, uci) {
  if (session.status !== "playing") {
    return { ok: false, reason: "done", status: session.status };
  }
  const expected = expectedMove(session);
  const played = applyUci(session.game, uci);
  if (!played) {
    return { ok: false, reason: "illegal", status: session.status };
  }
  const got = toUci(played.from, played.to, played.promotion);
  const lastPlayerMove = session.ply === session.puzzle.solution.length - 1;
  const mateAccepted = session.puzzle.goal === "mate" && lastPlayerMove && session.game.isCheckmate();
  if (got !== expected && !mateAccepted) {
    session.game.undo();
    session.status = "failed";
    return { ok: false, reason: "wrong", expected, status: session.status };
  }
  session.played.push(got);
  session.ply += 1;
  session.last = played;
  if (!autoplayReplies(session)) {
    return { ok: false, reason: "reply", status: session.status };
  }
  if (session.ply >= session.puzzle.solution.length) session.status = "solved";
  return { ok: true, status: session.status, played, uci: got };
}

export function checkSolution(puzzle, playedMoves = []) {
  const normalized = puzzle.solution ? puzzle : normalizePuzzle(puzzle);
  const session = createSession(normalized);
  const expected = normalized.playerMoves;
  if (!playedMoves.length) {
    return { ok: false, reason: "empty", expected };
  }
  for (const uci of playedMoves) {
    const result = playPuzzleMove(session, uci);
    if (!result.ok) {
      return { ok: false, reason: result.reason, expected, status: session.status };
    }
  }
  if (session.status === "solved") {
    return { ok: true, reason: "solved", expected, status: session.status };
  }
  const prefixOk = playedMoves.every((uci, index) => uci === expected[index] || session.played[index] === uci);
  return {
    ok: prefixOk && playedMoves.length <= expected.length,
    reason: playedMoves.length < expected.length ? "partial" : "mismatch",
    expected,
    status: session.status,
  };
}

export function scoreForSolve({ secondsLeft = 0, streak = 0 } = {}) {
  return 10 + Math.max(0, Math.floor(secondsLeft / 10)) + Math.max(0, streak);
}

export function nextPuzzle(list, currentId) {
  if (!list.length) return null;
  const index = list.findIndex((puzzle) => puzzle.id === currentId);
  return list[(index + 1) % list.length];
}
