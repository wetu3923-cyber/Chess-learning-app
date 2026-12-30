import {
  cloneCrazyhouse,
  createCrazyhouse,
  gameStatus as crazyhouseStatus,
  getPiece,
  legalMoves as crazyhouseMoves,
  playMove as playCrazyhouseMove,
  turn as crazyhouseTurn,
} from "./crazyhouse.js";

const SEATS = ["A-white", "A-black", "B-white", "B-black"];

const PARTNER = {
  "A-white": "B-black",
  "A-black": "B-white",
  "B-white": "A-black",
  "B-black": "A-white",
};

function emptyPocket() {
  return { p: 0, n: 0, b: 0, r: 0, q: 0 };
}

function seatOf(boardIndex, color) {
  return `${boardIndex === 0 ? "A" : "B"}-${color === "w" ? "white" : "black"}`;
}

function clonePockets(pockets) {
  const next = {};
  for (const seat of SEATS) next[seat] = { ...pockets[seat] };
  return next;
}

export function createBughouse() {
  const pockets = {};
  for (const seat of SEATS) pockets[seat] = emptyPocket();
  return {
    boards: [createCrazyhouse(), createCrazyhouse()],
    pockets,
    partners: { ...PARTNER },
    history: [],
  };
}

export function cloneBughouse(state) {
  return {
    boards: state.boards.map((board) => cloneCrazyhouse(board)),
    pockets: clonePockets(state.pockets),
    partners: { ...state.partners },
    history: state.history.slice(),
  };
}

function prepareBoard(state, boardIndex) {
  const board = state.boards[boardIndex];
  board.pockets.w = { ...state.pockets[seatOf(boardIndex, "w")] };
  board.pockets.b = { ...state.pockets[seatOf(boardIndex, "b")] };
}

export function legalMoves(state, boardIndex, square) {
  const copy = cloneBughouse(state);
  prepareBoard(copy, boardIndex);
  return crazyhouseMoves(copy.boards[boardIndex], square);
}

export function playMove(state, boardIndex, from, to, promotion) {
  if (gameStatus(state).over) return null;
  const board = state.boards[boardIndex];
  const mover = board.chess.turn();
  const moverSeat = seatOf(boardIndex, mover);
  const partnerSeat = PARTNER[moverSeat];
  prepareBoard(state, boardIndex);
  const before = { ...state.pockets[moverSeat] };
  const played = playCrazyhouseMove(board, from, to, promotion);
  if (!played) return null;
  if (played.captured) {
    for (const role of ["p", "n", "b", "r", "q"]) {
      const gained = board.pockets[mover][role] - before[role];
      state.pockets[partnerSeat][role] += gained;
    }
    board.pockets[mover] = { ...before };
    state.pockets[moverSeat] = { ...before };
  } else if (played.drop) {
    state.pockets[moverSeat][played.drop] = board.pockets[mover][played.drop];
  }
  state.history.push({ board: boardIndex, san: played.san, seat: moverSeat });
  return played;
}

export function gameStatus(state) {
  const copy = cloneBughouse(state);
  for (let index = 0; index < 2; index += 1) {
    prepareBoard(copy, index);
    const status = crazyhouseStatus(copy.boards[index]);
    if (status.over && status.winner) {
      const winnerSeat = seatOf(index, status.winner);
      return {
        over: true,
        reason: status.reason,
        winner: winnerSeat,
        partner: PARTNER[winnerSeat],
        board: index,
      };
    }
    if (status.over) {
      return { over: true, reason: status.reason, winner: null, board: index };
    }
  }
  return { over: false, reason: "play", winner: null };
}

export function boardTurn(state, boardIndex) {
  return crazyhouseTurn(state.boards[boardIndex]);
}

export function getBoardPiece(state, boardIndex, square) {
  return getPiece(state.boards[boardIndex], square);
}

export function exportModel(state) {
  return {
    boards: state.boards.map((board) => board.chess.fen()),
    pockets: clonePockets(state.pockets),
    partners: { ...state.partners },
    history: state.history.slice(),
  };
}
