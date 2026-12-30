const FILES = "abcdefgh";
const KNIGHT = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const QUEEN = [...BISHOP, ...ROOK];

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

function cloneBoard(board) {
  const next = {};
  for (const [square, piece] of Object.entries(board)) {
    next[square] = { type: piece.type, color: piece.color };
  }
  return next;
}

function parseFen(fen) {
  const parts = fen.trim().split(/\s+/);
  const board = {};
  const rows = parts[0].split("/");
  for (let r = 0; r < 8; r += 1) {
    let file = 0;
    for (const char of rows[r]) {
      if (char >= "1" && char <= "8") file += Number(char);
      else {
        board[`${FILES[file]}${8 - r}`] = {
          type: char.toLowerCase(),
          color: char === char.toUpperCase() ? "w" : "b",
        };
        file += 1;
      }
    }
  }
  const castling = parts[2] || "-";
  return {
    board,
    turn: parts[1] || "w",
    rights: {
      w: { k: castling.includes("K"), q: castling.includes("Q") },
      b: { k: castling.includes("k"), q: castling.includes("q") },
    },
    ep: parts[3] && parts[3] !== "-" ? parts[3] : null,
    half: Number(parts[4] || 0),
    full: Number(parts[5] || 1),
  };
}

function placement(board) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const piece = board[`${FILES[file]}${rank}`];
      if (!piece) empty += 1;
      else {
        if (empty) {
          row += String(empty);
          empty = 0;
        }
        row += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
      }
    }
    if (empty) row += String(empty);
    rows.push(row);
  }
  return rows.join("/");
}

function fenOf(state) {
  const rights = `${state.rights.w.k ? "K" : ""}${state.rights.w.q ? "Q" : ""}${state.rights.b.k ? "k" : ""}${state.rights.b.q ? "q" : ""}` || "-";
  return `${placement(state.board)} ${state.turn} ${rights} ${state.ep || "-"} ${state.half} ${state.full}`;
}

function findKing(board, color) {
  for (const [square, piece] of Object.entries(board)) {
    if (piece.color === color && piece.type === "k") return square;
  }
  return null;
}

function attackedBy(board, square, color) {
  const file = fileOf(square);
  const rank = rankOf(square);
  const pawnDir = color === "w" ? -1 : 1;
  for (const df of [-1, 1]) {
    const from = squareAt(file + df, rank + pawnDir);
    const piece = from && board[from];
    if (piece && piece.color === color && piece.type === "p") return true;
  }
  for (const [df, dr] of KNIGHT) {
    const from = squareAt(file + df, rank + dr);
    const piece = from && board[from];
    if (piece && piece.color === color && piece.type === "n") return true;
  }
  for (const [df, dr] of KING) {
    const from = squareAt(file + df, rank + dr);
    const piece = from && board[from];
    if (piece && piece.color === color && piece.type === "k") return true;
  }
  for (const [df, dr] of BISHOP) {
    let f = file + df;
    let r = rank + dr;
    while (squareAt(f, r)) {
      const piece = board[squareAt(f, r)];
      if (piece) {
        if (piece.color === color && (piece.type === "b" || piece.type === "q")) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }
  for (const [df, dr] of ROOK) {
    let f = file + df;
    let r = rank + dr;
    while (squareAt(f, r)) {
      const piece = board[squareAt(f, r)];
      if (piece) {
        if (piece.color === color && (piece.type === "r" || piece.type === "q")) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }
  return false;
}

function inCheck(board, color) {
  const king = findKing(board, color);
  if (!king) return true;
  return attackedBy(board, king, color === "w" ? "b" : "w");
}

function explode(board, square) {
  const file = fileOf(square);
  const rank = rankOf(square);
  delete board[square];
  for (const [df, dr] of KING) {
    const target = squareAt(file + df, rank + dr);
    if (!target) continue;
    const piece = board[target];
    if (piece && piece.type !== "p") delete board[target];
  }
}

function applyOnBoard(state, move) {
  const board = cloneBoard(state.board);
  const piece = board[move.from];
  const captured = board[move.to];
  const enPassant = piece.type === "p" && state.ep === move.to && !captured;
  delete board[move.from];
  if (move.castle === "k" || move.castle === "q") {
    const rank = piece.color === "w" ? 1 : 8;
    const rookFrom = move.castle === "k" ? `h${rank}` : `a${rank}`;
    const rookTo = move.castle === "k" ? `f${rank}` : `d${rank}`;
    const rook = board[rookFrom];
    delete board[rookFrom];
    board[move.to] = piece;
    board[rookTo] = rook;
    return { board, captured: false, pawnOrCapture: false };
  }
  if (enPassant) {
    const capRank = piece.color === "w" ? rankOf(move.to) - 1 : rankOf(move.to) + 1;
    const capSquare = `${move.to[0]}${capRank}`;
    delete board[capSquare];
    board[move.to] = { type: move.promotion || piece.type, color: piece.color };
    explode(board, move.to);
    return { board, captured: true, pawnOrCapture: true };
  }
  if (captured) {
    board[move.to] = { type: move.promotion || piece.type, color: piece.color };
    explode(board, move.to);
    return { board, captured: true, pawnOrCapture: true };
  }
  board[move.to] = { type: move.promotion || piece.type, color: piece.color };
  return { board, captured: false, pawnOrCapture: piece.type === "p" };
}

function addSlide(board, moves, from, color, dirs) {
  const file = fileOf(from);
  const rank = rankOf(from);
  for (const [df, dr] of dirs) {
    let f = file + df;
    let r = rank + dr;
    while (squareAt(f, r)) {
      const to = squareAt(f, r);
      const target = board[to];
      if (!target) moves.push({ from, to });
      else {
        if (target.color !== color) moves.push({ from, to, capture: true });
        break;
      }
      f += df;
      r += dr;
    }
  }
}

function pseudoMoves(state) {
  const color = state.turn;
  const moves = [];
  for (const [from, piece] of Object.entries(state.board)) {
    if (piece.color !== color) continue;
    const file = fileOf(from);
    const rank = rankOf(from);
    if (piece.type === "p") {
      const dir = color === "w" ? 1 : -1;
      const start = color === "w" ? 2 : 7;
      const last = color === "w" ? 8 : 1;
      const one = squareAt(file, rank + dir);
      if (one && !state.board[one]) {
        if (rank + dir === last) {
          for (const promotion of ["q", "r", "b", "n"]) moves.push({ from, to: one, promotion });
        } else moves.push({ from, to: one });
        const two = squareAt(file, rank + 2 * dir);
        if (rank === start && two && !state.board[two]) moves.push({ from, to: two });
      }
      for (const df of [-1, 1]) {
        const to = squareAt(file + df, rank + dir);
        if (!to) continue;
        const target = state.board[to];
        if (target && target.color !== color) {
          if (rank + dir === last) {
            for (const promotion of ["q", "r", "b", "n"]) moves.push({ from, to, promotion, capture: true });
          } else moves.push({ from, to, capture: true });
        } else if (!target && state.ep === to) {
          moves.push({ from, to, capture: true, ep: true });
        }
      }
    } else if (piece.type === "n") {
      for (const [df, dr] of KNIGHT) {
        const to = squareAt(file + df, rank + dr);
        if (!to) continue;
        const target = state.board[to];
        if (!target) moves.push({ from, to });
        else if (target.color !== color) moves.push({ from, to, capture: true });
      }
    } else if (piece.type === "b") addSlide(state.board, moves, from, color, BISHOP);
    else if (piece.type === "r") addSlide(state.board, moves, from, color, ROOK);
    else if (piece.type === "q") addSlide(state.board, moves, from, color, QUEEN);
    else if (piece.type === "k") {
      for (const [df, dr] of KING) {
        const to = squareAt(file + df, rank + dr);
        if (!to) continue;
        const target = state.board[to];
        if (!target) moves.push({ from, to });
        else if (target.color !== color) moves.push({ from, to, capture: true });
      }
      const rankHome = color === "w" ? 1 : 8;
      if (from === `e${rankHome}`) {
        if (state.rights[color].k && !state.board[`f${rankHome}`] && !state.board[`g${rankHome}`]) {
          const rook = state.board[`h${rankHome}`];
          if (rook?.type === "r" && rook.color === color) moves.push({ from, to: `g${rankHome}`, castle: "k" });
        }
        if (
          state.rights[color].q &&
          !state.board[`d${rankHome}`] &&
          !state.board[`c${rankHome}`] &&
          !state.board[`b${rankHome}`]
        ) {
          const rook = state.board[`a${rankHome}`];
          if (rook?.type === "r" && rook.color === color) moves.push({ from, to: `c${rankHome}`, castle: "q" });
        }
      }
    }
  }
  return moves;
}

function isLegal(state, move) {
  const color = state.turn;
  const opponent = color === "w" ? "b" : "w";
  if (move.castle) {
    if (inCheck(state.board, color)) return false;
    const rank = color === "w" ? 1 : 8;
    const pass = move.castle === "k" ? `f${rank}` : `d${rank}`;
    if (attackedBy(state.board, pass, opponent)) return false;
  }
  const next = applyOnBoard(state, move);
  if (!findKing(next.board, color)) return false;
  if (inCheck(next.board, color)) return false;
  return true;
}

export function createAtomic(fen) {
  const parsed = parseFen(fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  return { ...parsed, history: [] };
}

export function cloneAtomic(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    rights: {
      w: { k: state.rights.w.k, q: state.rights.w.q },
      b: { k: state.rights.b.k, q: state.rights.b.q },
    },
    ep: state.ep,
    half: state.half,
    full: state.full,
    history: state.history.slice(),
  };
}

export function legalMoves(state, square) {
  const moves = pseudoMoves(state)
    .filter((move) => isLegal(state, move))
    .map((move) => ({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      castle: move.castle,
      san: `${move.from}${move.to}${move.promotion || ""}`,
    }));
  if (!square) return moves;
  return moves.filter((move) => move.from === square);
}

function updateRights(state, move, piece) {
  if (piece.type === "k") {
    state.rights[piece.color].k = false;
    state.rights[piece.color].q = false;
  }
  if (piece.type === "r" && move.from === "a1") state.rights.w.q = false;
  if (piece.type === "r" && move.from === "h1") state.rights.w.k = false;
  if (piece.type === "r" && move.from === "a8") state.rights.b.q = false;
  if (piece.type === "r" && move.from === "h8") state.rights.b.k = false;
  if (move.to === "a1" || move.from === "a1") state.rights.w.q = false;
  if (move.to === "h1" || move.from === "h1") state.rights.w.k = false;
  if (move.to === "a8" || move.from === "a8") state.rights.b.q = false;
  if (move.to === "h8" || move.from === "h8") state.rights.b.k = false;
}

export function playMove(state, from, to, promotion) {
  const move = legalMoves(state, from).find((item) => item.to === to && (!promotion || item.promotion === promotion || !item.promotion));
  if (!move) return null;
  const chosen = legalMoves(state, from).find((item) => item.to === to && (item.promotion || "q") === (promotion || item.promotion || "q")) || move;
  const piece = state.board[from];
  const applied = applyOnBoard(state, { ...chosen, promotion: chosen.promotion || promotion });
  updateRights(state, chosen, piece);
  const prevTurn = state.turn;
  state.board = applied.board;
  state.ep = null;
  if (piece.type === "p" && Math.abs(rankOf(to) - rankOf(from)) === 2) {
    state.ep = `${from[0]}${(rankOf(from) + rankOf(to)) / 2}`;
  }
  state.half = applied.pawnOrCapture ? 0 : state.half + 1;
  state.turn = prevTurn === "w" ? "b" : "w";
  if (prevTurn === "b") state.full += 1;
  state.history.push(chosen.san);
  return chosen;
}

export function needsPromotion(state, from, to) {
  const piece = state.board[from];
  if (!piece || piece.type !== "p") return false;
  if (piece.color === "w" && to[1] === "8") return true;
  if (piece.color === "b" && to[1] === "1") return true;
  return false;
}

export function gameStatus(state) {
  const whiteKing = findKing(state.board, "w");
  const blackKing = findKing(state.board, "b");
  if (!whiteKing && !blackKing) {
    return { over: true, reason: "explode", winner: state.turn === "w" ? "b" : "w" };
  }
  if (!whiteKing) return { over: true, reason: "explode", winner: "b" };
  if (!blackKing) return { over: true, reason: "explode", winner: "w" };
  const moves = legalMoves(state);
  const check = inCheck(state.board, state.turn);
  if (moves.length === 0 && check) {
    return { over: true, reason: "checkmate", winner: state.turn === "w" ? "b" : "w" };
  }
  if (moves.length === 0) return { over: true, reason: "stalemate", winner: null };
  if (state.half >= 100) return { over: true, reason: "fifty", winner: null };
  return { over: false, reason: check ? "check" : "play", winner: null };
}

export function getPiece(state, square) {
  return state.board[square];
}

export function turn(state) {
  return state.turn;
}

export function exportFen(state) {
  return fenOf(state);
}

export function explodedSquares(before, after) {
  return Object.keys(before).filter((square) => before[square] && !after[square]);
}
