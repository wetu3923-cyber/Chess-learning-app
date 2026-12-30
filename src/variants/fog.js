import { Chess } from "chess.js";

const FILES = "abcdefgh";
const KNIGHT = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function squareAt(file, rank) {
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  return `${FILES[file]}${rank}`;
}

function fileOf(square) {
  return square.charCodeAt(0) - 97;
}

function rankOf(square) {
  return Number(square[1]);
}

function boardMap(chess) {
  const board = {};
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) board[cell.square] = { type: cell.type, color: cell.color };
    }
  }
  return board;
}

function addSlide(board, visible, from, dirs) {
  const file = fileOf(from);
  const rank = rankOf(from);
  for (const [df, dr] of dirs) {
    let f = file + df;
    let r = rank + dr;
    while (squareAt(f, r)) {
      const to = squareAt(f, r);
      visible.add(to);
      if (board[to]) break;
      f += df;
      r += dr;
    }
  }
}

export function visibleSquares(state, color = state.chess.turn()) {
  const board = boardMap(state.chess);
  const visible = new Set();
  for (const [from, piece] of Object.entries(board)) {
    if (piece.color !== color) continue;
    visible.add(from);
    const file = fileOf(from);
    const rank = rankOf(from);
    if (piece.type === "p") {
      const dir = color === "w" ? 1 : -1;
      const one = squareAt(file, rank + dir);
      if (one && !board[one]) {
        visible.add(one);
        const start = color === "w" ? 2 : 7;
        const two = squareAt(file, rank + 2 * dir);
        if (rank === start && two && !board[two]) visible.add(two);
      }
      for (const df of [-1, 1]) {
        const to = squareAt(file + df, rank + dir);
        if (to) visible.add(to);
      }
    } else if (piece.type === "n") {
      for (const [df, dr] of KNIGHT) {
        const to = squareAt(file + df, rank + dr);
        if (to) visible.add(to);
      }
    } else if (piece.type === "b") addSlide(board, visible, from, BISHOP);
    else if (piece.type === "r") addSlide(board, visible, from, ROOK);
    else if (piece.type === "q") addSlide(board, visible, from, [...BISHOP, ...ROOK]);
    else if (piece.type === "k") {
      for (const [df, dr] of KING) {
        const to = squareAt(file + df, rank + dr);
        if (to) visible.add(to);
      }
    }
  }
  return visible;
}

export function createFog(fen) {
  return {
    chess: fen ? new Chess(fen, { skipValidation: true }) : new Chess(),
    history: [],
  };
}

export function cloneFog(state) {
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
  if (state.chess.isCheckmate()) {
    return { over: true, reason: "checkmate", winner: state.chess.turn() === "w" ? "b" : "w" };
  }
  if (state.chess.isStalemate()) return { over: true, reason: "stalemate", winner: null };
  if (state.chess.isInsufficientMaterial()) return { over: true, reason: "material", winner: null };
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

export function visibleBoard(state, color = state.chess.turn()) {
  const visible = visibleSquares(state, color);
  const view = {};
  for (const square of visible) {
    const piece = state.chess.get(square);
    if (piece) view[square] = piece;
  }
  return { visible: [...visible], pieces: view };
}
