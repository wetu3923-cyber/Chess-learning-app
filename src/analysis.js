import { Chess } from "chess.js";
import { chooseMove } from "./bots.js";

export const ANALYSIS_BOT = "helena";
export const MATE_SCORE = 100000;
export const ENGINE_NOTE = {
  de: "Wenn der Server antwortet, bewertet Stockfish 19. Sonst rechnet die lokale Engine.",
  en: "If the server answers, Stockfish 19 evaluates. Otherwise the local engine calculates.",
};

const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

const PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];

const QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const TABLES = { p: PAWN, n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN, k: KING };

const CLASS_LABEL = {
  gut: { de: "gut", en: "good" },
  ungenau: { de: "ungenau", en: "inaccuracy" },
  Fehler: { de: "Fehler", en: "mistake" },
  "grober Fehler": { de: "grober Fehler", en: "blunder" },
};

const CLASS_POINTS = {
  gut: 100,
  ungenau: 72,
  Fehler: 38,
  "grober Fehler": 8,
};

function noBlunder() {
  return 1;
}

function tableIndex(square, color) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const row = color === "w" ? 7 - rank : rank;
  return row * 8 + file;
}

function loadGame(fen) {
  return new Chess(fen);
}

function looksLikeFen(text) {
  const parts = String(text).trim().split(/\s+/);
  return parts.length >= 2 && parts[0].includes("/") && /^[wb]$/.test(parts[1]);
}

export function formatScore(score) {
  if (score >= MATE_SCORE - 500) return "Matt";
  if (score <= -MATE_SCORE + 500) return "-Matt";
  const pawns = score / 100;
  const rounded = Math.round(pawns * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
}

function staticScore(game) {
  if (game.isCheckmate()) return game.turn() === "w" ? -MATE_SCORE : MATE_SCORE;
  if (game.isDraw() || game.isStalemate() || game.isInsufficientMaterial()) return 0;
  let score = 0;
  const board = game.board();
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[rank][file];
      if (!piece) continue;
      const square = `${"abcdefgh"[file]}${8 - rank}`;
      const value = VALUES[piece.type] + TABLES[piece.type][tableIndex(square, piece.color)];
      score += piece.color === "w" ? value : -value;
    }
  }
  return score;
}

function moverScore(game) {
  const white = staticScore(game);
  return game.turn() === "w" ? white : -white;
}

function playLoose(game, move) {
  if (!move) return null;
  if (typeof move === "string") {
    try {
      return game.move(move);
    } catch {
      try {
        return game.move({
          from: move.slice(0, 2),
          to: move.slice(2, 4),
          promotion: move[4],
        });
      } catch {
        return null;
      }
    }
  }
  try {
    return game.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });
  } catch {
    if (move.san) {
      try {
        return game.move(move.san);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function sameMove(a, b) {
  if (!a || !b) return false;
  if (a.san && b.san && a.san === b.san) return true;
  return a.from === b.from && a.to === b.to && (a.promotion || "") === (b.promotion || "");
}

export function evaluatePosition(fen) {
  const game = loadGame(fen);
  const score = staticScore(game);
  const mate = game.isCheckmate();
  const draw = !mate && (game.isDraw() || game.isStalemate() || game.isInsufficientMaterial() || game.isThreefoldRepetition() || game.isDrawByFiftyMoves());
  let winner = null;
  if (mate) winner = game.turn() === "w" ? "b" : "w";
  return {
    fen: game.fen(),
    score,
    scorePawns: Math.round((score / 100) * 10) / 10,
    turn: game.turn(),
    mate,
    draw,
    winner,
    won: mate,
    over: game.isGameOver(),
    label: mate ? (winner === "w" ? "Matt Weiß" : "Matt Schwarz") : formatScore(score),
    engine: "local",
    note: ENGINE_NOTE,
  };
}

export function scoreMove(fen, move) {
  const game = loadGame(fen);
  const mover = game.turn();
  const played = playLoose(game, move);
  if (!played) return -MATE_SCORE;
  if (game.isGameOver()) {
    const end = staticScore(game);
    return mover === "w" ? end : -end;
  }
  let worst = Infinity;
  for (const reply of game.moves({ verbose: true })) {
    game.move(reply);
    const value = mover === "w" ? staticScore(game) : -staticScore(game);
    game.undo();
    if (value < worst) worst = value;
  }
  return worst === Infinity ? (mover === "w" ? staticScore(game) : -staticScore(game)) : worst;
}

export function engineMove(fen) {
  return chooseMove(fen, ANALYSIS_BOT, noBlunder);
}

export function bestMoves(fen, limit = 3) {
  const game = loadGame(fen);
  if (game.isGameOver()) return [];
  const engine = engineMove(fen);
  const ranked = game.moves({ verbose: true }).map((move) => ({
    san: move.san,
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    captured: move.captured,
    score: scoreMove(fen, move),
  }));
  ranked.sort((a, b) => b.score - a.score);
  if (engine) {
    const index = ranked.findIndex((move) => sameMove(move, engine));
    if (index > 0) {
      const [picked] = ranked.splice(index, 1);
      ranked.unshift(picked);
    }
  }
  return ranked.slice(0, Math.max(1, limit));
}

export function bestLine(fen, plies = 4) {
  const game = loadGame(fen);
  const line = [];
  for (let i = 0; i < plies; i += 1) {
    if (game.isGameOver()) break;
    const move = engineMove(game.fen());
    if (!move) break;
    const played = playLoose(game, move);
    if (!played) break;
    line.push(played.san);
  }
  return line;
}

export function classifyLoss(loss, flags = {}) {
  if (flags.missedMate || flags.allowedMate || loss >= 300) return "grober Fehler";
  if (loss >= 120) return "Fehler";
  if (loss >= 45) return "ungenau";
  return "gut";
}

export function estimateAccuracy(moves) {
  if (!moves.length) return 100;
  const total = moves.reduce((sum, move) => sum + (CLASS_POINTS[move.classification] ?? 50), 0);
  return Math.round(total / moves.length);
}

function findMoveBetween(beforeFen, afterFen) {
  const game = loadGame(beforeFen);
  for (const move of game.moves({ verbose: true })) {
    game.move(move);
    const match = game.fen() === afterFen || game.fen().split(" ").slice(0, 4).join(" ") === afterFen.split(" ").slice(0, 4).join(" ");
    game.undo();
    if (match) return move;
  }
  return null;
}

function fromFenList(fens) {
  const steps = [];
  for (let i = 0; i < fens.length - 1; i += 1) {
    const move = findMoveBetween(fens[i], fens[i + 1]);
    steps.push({ fen: fens[i], move, after: fens[i + 1] });
  }
  return { startFen: fens[0], steps, fens };
}

function fromMoveList(moves, startFen) {
  const game = startFen ? loadGame(startFen) : new Chess();
  const fens = [game.fen()];
  const steps = [];
  for (const raw of moves) {
    const fen = game.fen();
    const played = playLoose(game, raw);
    if (!played) throw new Error(`Ungültiger Zug: ${raw}`);
    steps.push({ fen, move: played, after: game.fen() });
    fens.push(game.fen());
  }
  return { startFen: fens[0], steps, fens };
}

function tokensFromText(text) {
  return text
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .replace(/1-0|0-1|1\/2-1\/2|\*/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function parseGameInput(input) {
  if (Array.isArray(input)) {
    if (!input.length) return { startFen: new Chess().fen(), steps: [], fens: [new Chess().fen()] };
    if (looksLikeFen(input[0])) return fromFenList(input.map((item) => String(item).trim()));
    return fromMoveList(input, null);
  }
  const text = String(input || "").trim();
  if (!text) return { startFen: new Chess().fen(), steps: [], fens: [new Chess().fen()] };
  if (looksLikeFen(text) && !/\d+\./.test(text) && text.split("\n").length === 1) {
    return { startFen: loadGame(text).fen(), steps: [], fens: [loadGame(text).fen()] };
  }
  const pgnGame = new Chess();
  try {
    pgnGame.loadPgn(text);
    const history = pgnGame.history({ verbose: true });
    if (history.length) {
      const replay = new Chess();
      const headerFen = pgnGame.getHeaders?.().FEN;
      if (headerFen) replay.load(headerFen);
      return fromMoveList(history, replay.fen());
    }
  } catch {
    // Fall through to a plain move list.
  }
  return fromMoveList(tokensFromText(text), null);
}

function reviewStep(step, ply) {
  const before = evaluatePosition(step.fen);
  const engine = engineMove(step.fen);
  const best = engine || bestMoves(step.fen, 1)[0] || null;
  const played = step.move;
  const bestScore = best ? scoreMove(step.fen, best) : moverScore(loadGame(step.fen));
  const playedScore = played ? scoreMove(step.fen, played) : bestScore;
  const loss = Math.max(0, bestScore - playedScore);
  const afterGame = loadGame(step.after);
  const beforeGame = loadGame(step.fen);
  const missedMate = Boolean(best && bestScore >= MATE_SCORE - 500 && playedScore < MATE_SCORE - 500);
  const allowedMate = afterGame.moves({ verbose: true }).some((reply) => {
    afterGame.move(reply);
    const mate = afterGame.isCheckmate();
    afterGame.undo();
    return mate;
  }) && !beforeGame.isCheckmate();
  const classification = classifyLoss(loss, { missedMate, allowedMate: allowedMate && loss >= 45 });
  const after = evaluatePosition(step.after);
  return {
    ply,
    fen: step.fen,
    after: step.after,
    san: played?.san || "",
    color: played?.color || before.turn,
    best: best ? { san: best.san, from: best.from, to: best.to, promotion: best.promotion } : null,
    bestScore,
    playedScore,
    loss,
    classification,
    evalBefore: before.score,
    evalAfter: after.score,
    missedMate,
    allowedMate,
  };
}

export function keyMoments(moves) {
  const moments = [];
  let biggest = null;
  for (const move of moves) {
    const swing = Math.abs((move.evalAfter ?? 0) - (move.evalBefore ?? 0));
    if (!biggest || swing > biggest.swing) biggest = { ...move, swing };
    if (move.classification === "Fehler" || move.classification === "grober Fehler" || move.missedMate || move.allowedMate) {
      moments.push({
        ply: move.ply,
        san: move.san,
        classification: move.classification,
        reason: move.missedMate ? "missedMate" : move.allowedMate ? "allowedMate" : "class",
        loss: move.loss,
      });
    }
  }
  if (biggest && biggest.swing >= 150 && !moments.some((item) => item.ply === biggest.ply)) {
    moments.push({
      ply: biggest.ply,
      san: biggest.san,
      classification: biggest.classification,
      reason: "swing",
      loss: biggest.loss,
    });
  }
  return moments;
}

export function reviewGame(input, options = {}) {
  const parsed = parseGameInput(input);
  const limit = options.maxPlies ?? parsed.steps.length;
  const moves = parsed.steps.slice(0, limit).map((step, index) => reviewStep(step, index + 1));
  const accuracy = estimateAccuracy(moves);
  const byColor = {
    w: estimateAccuracy(moves.filter((move) => move.color === "w")),
    b: estimateAccuracy(moves.filter((move) => move.color === "b")),
  };
  return {
    startFen: parsed.startFen,
    moves,
    accuracy,
    accuracyWhite: byColor.w,
    accuracyBlack: byColor.b,
    keyMoments: keyMoments(moves),
    engine: "local",
    note: ENGINE_NOTE,
  };
}

export function coachDepth(level, depth) {
  if (depth === "einfach" || depth === "simple") return "einfach";
  if (depth === "genauer" || depth === "precise") return "genauer";
  const numeric = Number(level);
  if (Number.isFinite(numeric)) return numeric >= 2 ? "genauer" : "einfach";
  const key = String(level || "").toLowerCase();
  if (["verein", "turnier", "club", "tournament"].includes(key)) return "genauer";
  return "einfach";
}

function className(classification, locale) {
  const entry = CLASS_LABEL[classification] || CLASS_LABEL.gut;
  return locale === "en" ? entry.en : entry.de;
}

function pieceWord(locale) {
  return locale === "en" ? "move" : "Zug";
}

export function coachExplain(detail, options = {}) {
  const locale = options.locale === "en" ? "en" : "de";
  const depth = coachDepth(options.level, options.depth);
  const classification = detail?.classification || "gut";
  const played = detail?.san || detail?.played || "";
  const best = detail?.best?.san || detail?.best || "";
  const lossPawns = ((detail?.loss ?? 0) / 100).toFixed(1);
  const label = className(classification, locale);
  const same = best && played && best === played;

  if (locale === "de") {
    if (depth === "einfach") {
      if (classification === "gut") {
        return same || !best
          ? `Der Zug ${played || "hier"} ist gut. So bleibt die Stellung in Ordnung.`
          : `Der Zug ${played} ist gut. Die lokale Engine hätte auch ${best} gespielt.`;
      }
      if (classification === "ungenau") {
        return `Der Zug ${played} ist ungenau. Besser war ${best || "ein anderer Zug"}. Die Stellung wird etwas schwieriger.`;
      }
      if (classification === "Fehler") {
        return `Der Zug ${played} ist ein Fehler. Danach steht die andere Seite klar besser. Spiele lieber ${best || "einen sichereren Zug"}.`;
      }
      return `Der Zug ${played} ist ein grober Fehler. Dadurch geht viel Vorteil verloren. Der bessere Zug war ${best || "ein anderer Zug"}.`;
    }
    const mateHint = detail?.missedMate
      ? " Ein Mattzug lag bereit und wurde ausgelassen."
      : detail?.allowedMate
        ? " Danach droht Matt in einem Zug."
        : "";
    return `Klasse: ${label}. ${pieceWord(locale)} ${played} liegt etwa ${lossPawns} Bauerneinheiten hinter ${best || "dem besten Zug"} der lokalen Engine.${mateHint} Bewertung vorher ${formatScore(detail?.evalBefore ?? 0)}, nachher ${formatScore(detail?.evalAfter ?? 0)}. Das ist die lokale Engine, nicht Stockfish.`;
  }

  if (depth === "einfach") {
    if (classification === "gut") {
      return same || !best
        ? `The move ${played || "here"} is good. The position stays solid.`
        : `The move ${played} is good. The local engine would also play ${best}.`;
    }
    if (classification === "ungenau") {
      return `The move ${played} is an inaccuracy. ${best || "Another move"} was better. The position gets a bit harder.`;
    }
    if (classification === "Fehler") {
      return `The move ${played} is a mistake. After it the other side is clearly better. Prefer ${best || "a safer move"}.`;
    }
    return `The move ${played} is a blunder. A lot of the advantage is gone. The better move was ${best || "another move"}.`;
  }
  const mateHint = detail?.missedMate
    ? " A mating move was available and missed."
    : detail?.allowedMate
      ? " Mate in one is threatened after this."
      : "";
  return `Class: ${label}. Move ${played} is about ${lossPawns} pawns behind ${best || "the best move"} from the local engine.${mateHint} Evaluation before ${formatScore(detail?.evalBefore ?? 0)}, after ${formatScore(detail?.evalAfter ?? 0)}. This is the local engine, not Stockfish.`;
}

export function coachForReview(review, options = {}) {
  return (review.moves || []).map((move) => ({
    ply: move.ply,
    san: move.san,
    classification: move.classification,
    text: coachExplain(move, options),
  }));
}

export function evalBarPercent(score) {
  if (score >= MATE_SCORE - 500) return 100;
  if (score <= -MATE_SCORE + 500) return 0;
  const pawns = score / 100;
  const ratio = 1 / (1 + Math.exp(-pawns / 2.4));
  return Math.round(ratio * 100);
}
