import { Chess } from "chess.js";

const ROLES = ["p", "n", "b", "r", "q"];
const FILES = "abcdefgh";

function emptyPocket() {
  return { p: 0, n: 0, b: 0, r: 0, q: 0 };
}

function clonePocket(pocket) {
  return { p: pocket.p, n: pocket.n, b: pocket.b, r: pocket.r, q: pocket.q };
}

function loadChess(fen) {
  return new Chess(fen, { skipValidation: true });
}

function findKing(chess, color) {
  return chess.findPiece({ type: "k", color })[0] || null;
}

function allSquares() {
  const squares = [];
  for (let rank = 1; rank <= 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) squares.push(`${FILES[file]}${rank}`);
  }
  return squares;
}

function pocketText(pocket) {
  let text = "";
  for (const role of ["q", "r", "b", "n", "p"]) text += role.toUpperCase().repeat(pocket[role]);
  return text;
}

export function createCrazyhouse(fen) {
  return {
    chess: fen ? loadChess(fen) : new Chess(),
    pockets: { w: emptyPocket(), b: emptyPocket() },
    promoted: [],
    history: [],
  };
}

export function cloneCrazyhouse(state) {
  return {
    chess: loadChess(state.chess.fen()),
    pockets: { w: clonePocket(state.pockets.w), b: clonePocket(state.pockets.b) },
    promoted: state.promoted.slice(),
    history: state.history.slice(),
  };
}

function dropLeavesKingSafe(state, role, to) {
  const copy = cloneCrazyhouse(state);
  const color = copy.chess.turn();
  copy.chess.put({ type: role, color }, to);
  const king = findKing(copy.chess, color);
  if (!king) return false;
  return !copy.chess.isAttacked(king, color === "w" ? "b" : "w");
}

export function legalDrops(state, role) {
  const color = state.chess.turn();
  const roles = role ? [role] : ROLES;
  const drops = [];
  for (const piece of roles) {
    if (state.pockets[color][piece] <= 0) continue;
    for (const square of allSquares()) {
      if (state.chess.get(square)) continue;
      if (piece === "p" && (square[1] === "1" || square[1] === "8")) continue;
      if (!dropLeavesKingSafe(state, piece, square)) continue;
      drops.push({
        from: `@${piece}`,
        to: square,
        drop: piece,
        san: `${piece.toUpperCase()}@${square}`,
      });
    }
  }
  return drops;
}

export function legalMoves(state, square) {
  const moves = state.chess.moves({ verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
    captured: move.captured,
  }));
  const drops = legalDrops(state);
  if (!square) return [...moves, ...drops];
  if (String(square).startsWith("@")) return drops.filter((move) => move.from === square);
  return moves.filter((move) => move.from === square);
}

function addCapturedPiece(state, mover, capturedType, capturedSquare, enPassant) {
  if (!capturedType || capturedType === "k") return;
  const promoted = !enPassant && state.promoted.includes(capturedSquare);
  const role = promoted ? "p" : capturedType;
  state.pockets[mover][role] += 1;
  state.promoted = state.promoted.filter((square) => square !== capturedSquare);
}

export function playDrop(state, role, to) {
  const color = state.chess.turn();
  const allowed = legalDrops(state, role).some((move) => move.to === to);
  if (!allowed) return null;
  state.chess.put({ type: role, color }, to);
  state.pockets[color][role] -= 1;
  const parts = state.chess.fen().split(/\s+/);
  parts[1] = color === "w" ? "b" : "w";
  parts[2] = "-";
  parts[3] = "-";
  parts[4] = "0";
  if (color === "b") parts[5] = String(Number(parts[5]) + 1);
  state.chess.load(parts.join(" "), { skipValidation: true });
  const san = `${role.toUpperCase()}@${to}`;
  state.history.push(san);
  return { from: `@${role}`, to, drop: role, san };
}

export function playMove(state, from, to, promotion) {
  if (String(from).startsWith("@")) return playDrop(state, String(from).slice(1), to);
  const mover = state.chess.turn();
  const moving = state.chess.get(from);
  const wasPromoted = state.promoted.includes(from);
  const promote = moving?.type === "p" && (to[1] === "8" || to[1] === "1");
  let played;
  try {
    played = state.chess.move({
      from,
      to,
      promotion: promote ? promotion || "q" : undefined,
    });
  } catch {
    return null;
  }
  const enPassant = Boolean(played.flags?.includes("e"));
  if (played.captured) {
    const capturedSquare = enPassant
      ? `${to[0]}${mover === "w" ? Number(to[1]) - 1 : Number(to[1]) + 1}`
      : to;
    addCapturedPiece(state, mover, played.captured, capturedSquare, enPassant);
  }
  state.promoted = state.promoted.filter((square) => square !== from && square !== to);
  if (played.promotion || wasPromoted) state.promoted.push(to);
  state.history.push(played.san);
  return {
    from: played.from,
    to: played.to,
    promotion: played.promotion,
    san: played.san,
    captured: played.captured,
  };
}

export function needsPromotion(state, from, to) {
  if (String(from).startsWith("@")) return false;
  const piece = state.chess.get(from);
  if (!piece || piece.type !== "p") return false;
  if (piece.color === "w" && to[1] === "8") return true;
  if (piece.color === "b" && to[1] === "1") return true;
  return false;
}

export function gameStatus(state) {
  const moves = legalMoves(state);
  const check = state.chess.isCheck();
  if (moves.length === 0 && check) {
    return { over: true, reason: "checkmate", winner: state.chess.turn() === "w" ? "b" : "w" };
  }
  if (moves.length === 0) return { over: true, reason: "stalemate", winner: null };
  return { over: false, reason: check ? "check" : "play", winner: null };
}

export function getPiece(state, square) {
  return state.chess.get(square);
}

export function turn(state) {
  return state.chess.turn();
}

export function exportFen(state) {
  const pocket = `${pocketText(state.pockets.w)}${pocketText(state.pockets.b).toLowerCase()}`;
  return `${state.chess.fen()} [${pocket}]`;
}
