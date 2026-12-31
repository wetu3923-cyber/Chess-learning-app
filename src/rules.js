import { Chess } from "chess.js";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function createGame(fen = START_FEN) {
  return new Chess(fen);
}

export function cloneGame(game) {
  return new Chess(game.fen());
}

export function legalMoves(game, square) {
  return game.moves({ square, verbose: true });
}

export function playMove(game, from, to, promotion) {
  const piece = game.get(from);
  const needsPromotion = piece?.type === "p" && (to[1] === "8" || to[1] === "1");
  try {
    return game.move({
      from,
      to,
      promotion: needsPromotion ? promotion || "q" : undefined,
    });
  } catch {
    return null;
  }
}

export function needsPromotion(game, from, to) {
  const piece = game.get(from);
  if (!piece || piece.type !== "p") return false;
  if (piece.color === "w" && to[1] === "8") return true;
  if (piece.color === "b" && to[1] === "1") return true;
  return false;
}

export function gameStatus(game) {
  if (game.isCheckmate()) {
    return { over: true, reason: "checkmate", winner: game.turn() === "w" ? "b" : "w" };
  }
  if (game.isStalemate()) return { over: true, reason: "stalemate", winner: null };
  if (game.isThreefoldRepetition()) return { over: true, reason: "threefold", winner: null };
  if (game.isDrawByFiftyMoves()) return { over: true, reason: "fifty", winner: null };
  if (game.isInsufficientMaterial()) return { over: true, reason: "material", winner: null };
  return { over: false, reason: game.isCheck() ? "check" : "play", winner: null };
}

export function exportFen(game) {
  return game.fen();
}

export function importFen(fen) {
  const game = new Chess();
  game.load(fen.trim());
  return game;
}

export function exportPgn(game) {
  return game.pgn();
}

export function importPgn(pgn) {
  const game = new Chess();
  game.loadPgn(pgn.trim());
  return game;
}

export function riskReport(game, from, to, promotion) {
  const copy = cloneGame(game);
  const played = playMove(copy, from, to, promotion);
  if (!played) return { hanging: false, mateThreat: false };
  const mover = played.color;
  const opponent = mover === "w" ? "b" : "w";
  const attacked = copy.isAttacked(to, opponent);
  const defended = copy.isAttacked(to, mover);
  const hanging = attacked && !defended && played.piece !== "k";
  let mateThreat = false;
  if (!copy.isGameOver()) {
    for (const move of copy.moves({ verbose: true })) {
      copy.move(move);
      if (copy.isCheckmate()) mateThreat = true;
      copy.undo();
      if (mateThreat) break;
    }
  }
  return { hanging, mateThreat, san: played.san };
}

export function squareName(fileIndex, rankIndex, flipped) {
  const file = flipped ? 7 - fileIndex : fileIndex;
  const rank = flipped ? rankIndex : 7 - rankIndex;
  return `${"abcdefgh"[file]}${rank + 1}`;
}

export function squareIsDark(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return (file + rank) % 2 === 1;
}
