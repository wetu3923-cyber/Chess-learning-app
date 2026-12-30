import { Chess } from "chess.js";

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

export const BOTS = [
  { id: "lina", name: "Lina", elo: 400, depth: 1, blunder: 0.55, style: "pawn", line: { de: "Schiebt gern Bauern nach vorn.", en: "Likes pushing pawns." } },
  { id: "ben", name: "Ben", elo: 500, depth: 1, blunder: 0.48, style: "slow", line: { de: "Entwickelt die Figuren langsam.", en: "Develops pieces slowly." } },
  { id: "sora", name: "Sora", elo: 600, depth: 1, blunder: 0.4, style: "trade", line: { de: "Tauscht Figuren, sobald es geht.", en: "Trades pieces whenever possible." } },
  { id: "mert", name: "Mert", elo: 700, depth: 1, blunder: 0.34, style: "attack", line: { de: "Greift früh an.", en: "Attacks early." } },
  { id: "pia", name: "Pia", elo: 800, depth: 1, blunder: 0.28, style: "safe", line: { de: "Spielt vorsichtig.", en: "Plays carefully." } },
  { id: "omar", name: "Omar", elo: 900, depth: 2, blunder: 0.24, style: "center", line: { de: "Besetzt das Zentrum.", en: "Occupies the center." } },
  { id: "thea", name: "Thea", elo: 1000, depth: 2, blunder: 0.2, style: "bishop", line: { de: "Mag lange Läuferdiagonalen.", en: "Likes long bishop diagonals." } },
  { id: "juno", name: "Juno", elo: 1100, depth: 2, blunder: 0.18, style: "knight", line: { de: "Stellt Springer gern in die Mitte.", en: "Puts knights in the center." } },
  { id: "rafi", name: "Rafi", elo: 1200, depth: 2, blunder: 0.15, style: "solid", line: { de: "Spielt ausgeglichen.", en: "Plays a balanced game." } },
  { id: "nela", name: "Nela", elo: 1300, depth: 2, blunder: 0.12, style: "solid", line: { de: "Baut die Stellung ruhig auf.", en: "Builds the position calmly." } },
  { id: "kian", name: "Kian", elo: 1400, depth: 2, blunder: 0.1, style: "attack", line: { de: "Sucht taktische Chancen.", en: "Looks for tactical chances." } },
  { id: "mira", name: "Mira", elo: 1500, depth: 2, blunder: 0.08, style: "endgame", line: { de: "Fühlt sich im Endspiel wohl.", en: "Feels at home in the endgame." } },
  { id: "voss", name: "Voss", elo: 1600, depth: 2, blunder: 0.07, style: "attack", line: { de: "Hält den Druck aufrecht.", en: "Keeps up the pressure." } },
  { id: "elin", name: "Elin", elo: 1700, depth: 3, blunder: 0.06, style: "safe", line: { de: "Vermeidet unnötiges Risiko.", en: "Avoids unnecessary risk." } },
  { id: "aron", name: "Aron", elo: 1800, depth: 3, blunder: 0.05, style: "center", line: { de: "Spielt aktiv im Zentrum.", en: "Plays actively in the center." } },
  { id: "selma", name: "Selma", elo: 1900, depth: 3, blunder: 0.04, style: "solid", line: { de: "Rechnet die Züge genau.", en: "Calculates carefully." } },
  { id: "dario", name: "Dario", elo: 2000, depth: 3, blunder: 0.03, style: "attack", line: { de: "Öffnet die Stellung.", en: "Opens the position." } },
  { id: "nora", name: "Nora", elo: 2100, depth: 3, blunder: 0.02, style: "solid", line: { de: "Spielt klassisch und klar.", en: "Plays classically and clearly." } },
  { id: "ivo", name: "Ivo", elo: 2200, depth: 3, blunder: 0.015, style: "endgame", line: { de: "Nutzt kleine Vorteile.", en: "Uses small advantages." } },
  { id: "helena", name: "Helena", elo: 2300, depth: 3, blunder: 0.01, style: "solid", line: { de: "Der stärkste lokale Bot.", en: "The strongest local bot." } },
];

function tableIndex(square, color) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const row = color === "w" ? 7 - rank : rank;
  return row * 8 + file;
}

function evaluate(game, bot) {
  if (game.isCheckmate()) return -99999;
  if (game.isDraw()) return 0;
  let score = 0;
  const board = game.board();
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[rank][file];
      if (!piece) continue;
      const square = `${"abcdefgh"[file]}${8 - rank}`;
      const value = VALUES[piece.type] + TABLES[piece.type][tableIndex(square, piece.color)];
      let extra = 0;
      if (bot.style === "pawn" && piece.type === "p") extra += 12;
      if (bot.style === "bishop" && piece.type === "b") extra += 18;
      if (bot.style === "knight" && piece.type === "n") extra += 18;
      if (bot.style === "center" && "cdef".includes(square[0]) && "3456".includes(square[1])) extra += 10;
      if (bot.style === "attack" && piece.type === "q") extra += 8;
      if (bot.style === "endgame" && piece.type === "k") extra += 6;
      score += piece.color === "w" ? value + extra : -(value + extra);
    }
  }
  if (bot.style === "safe" && game.isCheck()) score += game.turn() === "w" ? -25 : 25;
  if (bot.style === "trade") {
    const moves = game.moves({ verbose: true });
    const captures = moves.filter((move) => move.captured).length;
    score += game.turn() === "w" ? captures : -captures;
  }
  return game.turn() === "w" ? score : -score;
}

function orderMoves(moves, bot) {
  return [...moves].sort((a, b) => {
    const score = (move) => {
      let value = move.captured ? 10 + VALUES[move.captured] - VALUES[move.piece] / 10 : 0;
      if (move.promotion) value += 80;
      if (bot.style === "attack" && move.san.includes("+")) value += 15;
      if (bot.style === "trade" && move.captured) value += 20;
      if (bot.style === "pawn" && move.piece === "p") value += 6;
      if (bot.style === "slow" && move.piece === "q") value -= 8;
      return value;
    };
    return score(b) - score(a);
  });
}

function search(game, depth, alpha, beta, bot) {
  if (depth === 0 || game.isGameOver()) return evaluate(game, bot);
  let best = -Infinity;
  for (const move of orderMoves(game.moves({ verbose: true }), bot)) {
    game.move(move);
    const score = -search(game, depth - 1, -beta, -alpha, bot);
    game.undo();
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseMove(fen, botId, random = Math.random) {
  const bot = BOTS.find((item) => item.id === botId) || BOTS[0];
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;
  if (random() < bot.blunder) {
    return moves[Math.floor(random() * moves.length)];
  }
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const move of orderMoves(moves, bot)) {
    game.move(move);
    const score = -search(game, bot.depth - 1, -Infinity, Infinity, bot);
    game.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

export function botById(id) {
  return BOTS.find((bot) => bot.id === id) || BOTS[0];
}
