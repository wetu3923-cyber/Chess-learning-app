const FILES = "abcdefghijklmn";
export const PLAYERS = ["red", "blue", "yellow", "green"];

const FORWARD = {
  red: [0, 1],
  yellow: [0, -1],
  blue: [1, 0],
  green: [-1, 0],
};

function squareAt(file, rank) {
  if (file < 0 || file > 13 || rank < 0 || rank > 13) return null;
  if ((file < 3 || file > 10) && (rank < 3 || rank > 10)) return null;
  return `${FILES[file]}${rank + 1}`;
}

function coords(square) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square.slice(1)) - 1;
  return { file, rank };
}

function clonePieces(pieces) {
  const next = {};
  for (const [square, piece] of Object.entries(pieces)) {
    next[square] = { type: piece.type, color: piece.color };
  }
  return next;
}

function placeArmy(pieces, color, backRank, pawnRank, files, ranksAreFiles) {
  const order = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let i = 0; i < 8; i += 1) {
    if (!ranksAreFiles) {
      pieces[`${FILES[files[i]]}${backRank}`] = { type: order[i], color };
      pieces[`${FILES[files[i]]}${pawnRank}`] = { type: "p", color };
    } else {
      pieces[`${FILES[backRank]}${files[i]}`] = { type: order[i], color };
      pieces[`${FILES[pawnRank]}${files[i]}`] = { type: "p", color };
    }
  }
}

export function createFourPlayer() {
  const pieces = {};
  const midFiles = [3, 4, 5, 6, 7, 8, 9, 10];
  const midRanks = [4, 5, 6, 7, 8, 9, 10, 11];
  placeArmy(pieces, "red", 1, 2, midFiles, false);
  placeArmy(pieces, "yellow", 14, 13, midFiles, false);
  placeArmy(pieces, "blue", 0, 1, midRanks, true);
  placeArmy(pieces, "green", 13, 12, midRanks, true);
  return {
    pieces,
    turn: "red",
    alive: { red: true, blue: true, yellow: true, green: true },
    history: [],
  };
}

export function cloneFourPlayer(state) {
  return {
    pieces: clonePieces(state.pieces),
    turn: state.turn,
    alive: { ...state.alive },
    history: state.history.slice(),
  };
}

function findKing(pieces, color) {
  for (const [square, piece] of Object.entries(pieces)) {
    if (piece.color === color && piece.type === "k") return square;
  }
  return null;
}

function addSlide(state, moves, from, color, dirs) {
  const { file, rank } = coords(from);
  for (const [df, dr] of dirs) {
    let f = file + df;
    let r = rank + dr;
    while (squareAt(f, r)) {
      const to = squareAt(f, r);
      const target = state.pieces[to];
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

function rawMoves(state, color) {
  if (!state.alive[color]) return [];
  const moves = [];
  const knight = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
  const king = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const bishop = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const rook = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [from, piece] of Object.entries(state.pieces)) {
    if (piece.color !== color) continue;
    const { file, rank } = coords(from);
    if (piece.type === "p") {
      const [df, dr] = FORWARD[color];
      const one = squareAt(file + df, rank + dr);
      if (one && !state.pieces[one]) moves.push({ from, to: one });
      const start =
        (color === "red" && rank === 1) ||
        (color === "yellow" && rank === 12) ||
        (color === "blue" && file === 1) ||
        (color === "green" && file === 12);
      const two = squareAt(file + 2 * df, rank + 2 * dr);
      if (start && one && two && !state.pieces[one] && !state.pieces[two]) moves.push({ from, to: two });
      const captures = df === 0 ? [[-1, dr], [1, dr]] : [[df, -1], [df, 1]];
      for (const [cf, cr] of captures) {
        const to = squareAt(file + cf, rank + cr);
        if (to && state.pieces[to] && state.pieces[to].color !== color) {
          moves.push({ from, to, capture: true });
        }
      }
    } else if (piece.type === "n") {
      for (const [df, dr] of knight) {
        const to = squareAt(file + df, rank + dr);
        if (!to) continue;
        const target = state.pieces[to];
        if (!target || target.color !== color) moves.push({ from, to, capture: Boolean(target) });
      }
    } else if (piece.type === "b") addSlide(state, moves, from, color, bishop);
    else if (piece.type === "r") addSlide(state, moves, from, color, rook);
    else if (piece.type === "q") addSlide(state, moves, from, color, [...bishop, ...rook]);
    else if (piece.type === "k") {
      for (const [df, dr] of king) {
        const to = squareAt(file + df, rank + dr);
        if (!to) continue;
        const target = state.pieces[to];
        if (!target || target.color !== color) moves.push({ from, to, capture: Boolean(target) });
      }
    }
  }
  return moves.map((move) => ({ ...move, san: `${move.from}${move.to}` }));
}

function applyRaw(state, move) {
  const piece = state.pieces[move.from];
  const captured = state.pieces[move.to];
  delete state.pieces[move.from];
  state.pieces[move.to] = piece;
  if (captured?.type === "k") state.alive[captured.color] = false;
  if (piece.type === "p") {
    const { file, rank } = coords(move.to);
    const promote =
      (piece.color === "red" && rank === 13) ||
      (piece.color === "yellow" && rank === 0) ||
      (piece.color === "blue" && file === 13) ||
      (piece.color === "green" && file === 0);
    if (promote) state.pieces[move.to] = { type: "q", color: piece.color };
  }
}

export function kingAttacked(state, color) {
  const king = findKing(state.pieces, color);
  if (!king) return false;
  return PLAYERS.some((other) => other !== color && state.alive[other] && rawMoves(state, other).some((move) => move.to === king));
}

export function legalMoves(state, square) {
  const color = state.turn;
  const safe = rawMoves(state, color).filter((move) => {
    const next = cloneFourPlayer(state);
    applyRaw(next, move);
    return !kingAttacked(next, color);
  });
  if (!square) return safe;
  return safe.filter((move) => move.from === square);
}

function nextAlive(state, from) {
  const start = PLAYERS.indexOf(from);
  for (let step = 1; step <= 4; step += 1) {
    const color = PLAYERS[(start + step) % 4];
    if (state.alive[color]) return color;
  }
  return from;
}

export function playMove(state, from, to) {
  const move = legalMoves(state, from).find((item) => item.to === to);
  if (!move) return null;
  const piece = state.pieces[from];
  applyRaw(state, move);
  state.history.push(move.san);
  state.turn = nextAlive(state, piece.color);
  let guard = 0;
  while (guard < 4 && state.alive[state.turn] && legalMoves(state).length === 0) {
    if (kingAttacked(state, state.turn)) state.alive[state.turn] = false;
    state.turn = nextAlive(state, state.turn);
    guard += 1;
  }
  return move;
}

export function gameStatus(state) {
  const living = PLAYERS.filter((color) => state.alive[color] && findKing(state.pieces, color));
  if (living.length === 1) return { over: true, reason: "lastKing", winner: living[0] };
  if (living.length === 0) return { over: true, reason: "none", winner: null };
  return { over: false, reason: "play", winner: null };
}

export function getPiece(state, square) {
  return state.pieces[square];
}

export function turn(state) {
  return state.turn;
}

export function validSquares() {
  const squares = [];
  for (let rank = 0; rank < 14; rank += 1) {
    for (let file = 0; file < 14; file += 1) {
      const square = squareAt(file, rank);
      if (square) squares.push(square);
    }
  }
  return squares;
}
