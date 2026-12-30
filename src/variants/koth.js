import { Chess } from "chess.js";

export const HILL = ["d4", "e4", "d5", "e5"];

export function createKoth(fen) {
  return {
    chess: fen ? new Chess(fen, { skipValidation: true }) : new Chess(),
    history: [],
  };
}

export function cloneKoth(state) {
  return {
    chess: new Chess(state.chess.fen(), { skipValidation: true }),
    history: state.history.slice(),
  };
}

export function legalMoves(state, square) {
  const moves = state.chess.moves({ verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
    captured: move.captured,
  }));
  if (!square) return moves;
  return moves.filter((move) => move.from === square);
}

function kingOnHill(chess, color) {
  const square = chess.findPiece({ type: "k", color })[0];
  return Boolean(square && HILL.includes(square));
}

export function playMove(state, from, to, promotion) {
  const piece = state.chess.get(from);
  const promote = piece?.type === "p" && (to[1] === "8" || to[1] === "1");
  try {
    const played = state.chess.move({
      from,
      to,
      promotion: promote ? promotion || "q" : undefined,
    });
    state.history.push(played.san);
    return {
      from: played.from,
      to: played.to,
      promotion: played.promotion,
      san: played.san,
      captured: played.captured,
    };
  } catch {
    return null;
  }
}

export function needsPromotion(state, from, to) {
  const piece = state.chess.get(from);
  if (!piece || piece.type !== "p") return false;
  if (piece.color === "w" && to[1] === "8") return true;
  if (piece.color === "b" && to[1] === "1") return true;
  return false;
}

export function gameStatus(state) {
  if (kingOnHill(state.chess, "w")) return { over: true, reason: "hill", winner: "w" };
  if (kingOnHill(state.chess, "b")) return { over: true, reason: "hill", winner: "b" };
  if (state.chess.isCheckmate()) {
    return { over: true, reason: "checkmate", winner: state.chess.turn() === "w" ? "b" : "w" };
  }
  if (state.chess.isStalemate()) return { over: true, reason: "stalemate", winner: null };
  if (state.chess.isDrawByFiftyMoves()) return { over: true, reason: "fifty", winner: null };
  return { over: false, reason: state.chess.isCheck() ? "check" : "play", winner: null };
}

export function getPiece(state, square) {
  return state.chess.get(square);
}

export function turn(state) {
  return state.chess.turn();
}

export function exportFen(state) {
  return state.chess.fen();
}
