import { Chess } from "chess.js";

const FILES = "abcdefgh";
const KNIGHT_SLOTS = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 2], [1, 3], [1, 4],
  [2, 3], [2, 4],
  [3, 4],
];

export const STANDARD_CHESS960_ID = 518;

function emptyBackRank() {
  return [null, null, null, null, null, null, null, null];
}

function freeFiles(rank) {
  const free = [];
  for (let file = 0; file < 8; file += 1) {
    if (!rank[file]) free.push(file);
  }
  return free;
}

export function chess960BackRank(id) {
  const n = ((Number(id) % 960) + 960) % 960;
  const rank = emptyBackRank();
  const lightBishop = n % 4;
  let rest = Math.floor(n / 4);
  const darkBishop = rest % 4;
  rest = Math.floor(rest / 4);
  rank[lightBishop * 2 + 1] = "b";
  rank[darkBishop * 2] = "b";

  const queenSlot = rest % 6;
  rest = Math.floor(rest / 6);
  rank[freeFiles(rank)[queenSlot]] = "q";

  const knightSlot = KNIGHT_SLOTS[rest];
  const knightFiles = freeFiles(rank);
  rank[knightFiles[knightSlot[0]]] = "n";
  rank[knightFiles[knightSlot[1]]] = "n";

  const remain = freeFiles(rank);
  rank[remain[0]] = "r";
  rank[remain[1]] = "k";
  rank[remain[2]] = "r";
  return rank;
}

export function chess960Fen(id = STANDARD_CHESS960_ID) {
  const back = chess960BackRank(id);
  const white = back.map((piece) => piece.toUpperCase()).join("");
  const black = back.join("");
  return `${black}/pppppppp/8/8/8/8/PPPPPPPP/${white} w - - 0 1`;
}

function cloneRights(rights) {
  return {
    w: { k: rights.w.k, q: rights.w.q },
    b: { k: rights.b.k, q: rights.b.q },
  };
}

function rightsFromBackRank(back) {
  const king = back.indexOf("k");
  return {
    w: { k: 7, q: 0 },
    b: { k: 7, q: 0 },
    kingFile: king,
  };
}

function parseFen(fen) {
  const parts = fen.trim().split(/\s+/);
  return {
    placement: parts[0],
    turn: parts[1] || "w",
    ep: parts[3] || "-",
    half: parts[4] || "0",
    full: parts[5] || "1",
  };
}

function boardFromPlacement(placement) {
  const board = {};
  const rows = placement.split("/");
  for (let r = 0; r < 8; r += 1) {
    let file = 0;
    for (const char of rows[r]) {
      if (char >= "1" && char <= "8") {
        file += Number(char);
      } else {
        const square = `${FILES[file]}${8 - r}`;
        board[square] = {
          type: char.toLowerCase(),
          color: char === char.toUpperCase() ? "w" : "b",
        };
        file += 1;
      }
    }
  }
  return board;
}

function placementFromBoard(board) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const piece = board[`${FILES[file]}${rank}`];
      if (!piece) {
        empty += 1;
      } else {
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

function findKing(board, color) {
  for (const [square, piece] of Object.entries(board)) {
    if (piece.color === color && piece.type === "k") return square;
  }
  return null;
}

function fileOf(square) {
  return square.charCodeAt(0) - 97;
}

function rankOf(square) {
  return Number(square[1]);
}

function squareAt(file, rank) {
  return `${FILES[file]}${rank}`;
}

function pathFiles(fromFile, toFile) {
  const step = fromFile < toFile ? 1 : fromFile > toFile ? -1 : 0;
  const files = [fromFile];
  let file = fromFile;
  while (file !== toFile) {
    file += step;
    files.push(file);
  }
  return files;
}

function startingRights(board) {
  const rights = {
    w: { k: null, q: null },
    b: { k: null, q: null },
  };
  for (const color of ["w", "b"]) {
    const rank = color === "w" ? 1 : 8;
    const king = findKing(board, color);
    if (!king || rankOf(king) !== rank) continue;
    const kingFile = fileOf(king);
    for (let file = kingFile + 1; file < 8; file += 1) {
      const piece = board[squareAt(file, rank)];
      if (piece?.color === color && piece.type === "r") {
        rights[color].k = file;
        break;
      }
    }
    for (let file = kingFile - 1; file >= 0; file -= 1) {
      const piece = board[squareAt(file, rank)];
      if (piece?.color === color && piece.type === "r") {
        rights[color].q = file;
        break;
      }
    }
  }
  return rights;
}

function loadChess(fen) {
  return new Chess(fen, { skipValidation: true });
}

function withTurn(game, fen, turn) {
  const parts = fen.split(/\s+/);
  parts[1] = turn;
  parts[2] = "-";
  game.load(parts.join(" "), { skipValidation: true });
}

export function createChess960(id = STANDARD_CHESS960_ID) {
  const fen = chess960Fen(id);
  const chess = loadChess(fen);
  const back = chess960BackRank(id);
  const rights = rightsFromBackRank(back);
  return {
    id: ((Number(id) % 960) + 960) % 960,
    chess,
    fen,
    rights: { w: { k: rights.w.k, q: rights.w.q }, b: { k: rights.b.k, q: rights.b.q } },
    history: [],
  };
}

export function createChess960FromFen(fen, rights) {
  const parsed = parseFen(fen);
  const board = boardFromPlacement(parsed.placement);
  const chessFen = `${parsed.placement} ${parsed.turn} - ${parsed.ep} ${parsed.half} ${parsed.full}`;
  return {
    id: null,
    chess: loadChess(chessFen),
    fen: chessFen,
    rights: rights ? cloneRights(rights) : startingRights(board),
    history: [],
  };
}

export function cloneChess960(state) {
  return {
    id: state.id,
    chess: loadChess(state.chess.fen()),
    fen: state.chess.fen(),
    rights: cloneRights(state.rights),
    history: state.history.slice(),
  };
}

function castleTarget(color, side) {
  const rank = color === "w" ? 1 : 8;
  if (side === "k") return { kingTo: squareAt(6, rank), rookTo: squareAt(5, rank), rank };
  return { kingTo: squareAt(2, rank), rookTo: squareAt(3, rank), rank };
}

function castleMove(state, color, side) {
  const rookFile = state.rights[color][side];
  if (rookFile == null) return null;
  const board = boardFromPlacement(state.chess.fen().split(" ")[0]);
  const kingFrom = findKing(board, color);
  if (!kingFrom) return null;
  const rank = color === "w" ? 1 : 8;
  if (rankOf(kingFrom) !== rank) return null;
  const rookFrom = squareAt(rookFile, rank);
  const rook = board[rookFrom];
  if (!rook || rook.color !== color || rook.type !== "r") return null;
  const king = board[kingFrom];
  if (!king || king.color !== color || king.type !== "k") return null;

  const { kingTo, rookTo } = castleTarget(color, side);
  const kingPath = pathFiles(fileOf(kingFrom), fileOf(kingTo)).map((file) => squareAt(file, rank));
  const rookPath = pathFiles(rookFile, fileOf(rookTo)).map((file) => squareAt(file, rank));
  const allowed = new Set([kingFrom, rookFrom]);
  for (const square of [...kingPath, ...rookPath]) {
    if (board[square] && !allowed.has(square)) return null;
  }

  const opponent = color === "w" ? "b" : "w";
  const probe = loadChess(state.chess.fen());
  withTurn(probe, probe.fen(), color);
  if (probe.isAttacked(kingFrom, opponent)) return null;
  for (const square of kingPath) {
    if (square === kingFrom) continue;
    const snapshot = boardFromPlacement(probe.fen().split(" ")[0]);
    const movingKing = snapshot[kingFrom];
    delete snapshot[kingFrom];
    snapshot[square] = movingKing;
    const fen = `${placementFromBoard(snapshot)} ${color} - - 0 1`;
    const check = loadChess(fen);
    if (check.isAttacked(square, opponent)) return null;
  }

  return {
    from: kingFrom,
    to: kingTo,
    castle: side,
    rookFrom,
    rookTo,
    san: side === "k" ? "O-O" : "O-O-O",
  };
}

function castleMoves(state) {
  const color = state.chess.turn();
  return ["k", "q"].map((side) => castleMove(state, color, side)).filter(Boolean);
}

export function legalMoves(state, square) {
  const moves = state.chess.moves({ verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
    captured: move.captured,
  }));
  const extras = castleMoves(state);
  const all = [...moves, ...extras];
  if (!square) return all;
  return all.filter((move) => move.from === square);
}

function dropRight(rights, color, rookFile) {
  if (rights[color].k === rookFile) rights[color].k = null;
  if (rights[color].q === rookFile) rights[color].q = null;
}

function updateRights(state, move, mover) {
  const rights = state.rights;
  const rank = mover === "w" ? 1 : 8;
  if (move.castle) {
    rights[mover].k = null;
    rights[mover].q = null;
    return;
  }
  const piece = move.piece;
  if (piece === "k") {
    rights[mover].k = null;
    rights[mover].q = null;
  }
  if (piece === "r" && rankOf(move.from) === rank) {
    dropRight(rights, mover, fileOf(move.from));
  }
  if (move.captured === "r") {
    const capturedRank = mover === "w" ? 8 : 1;
    if (rankOf(move.to) === capturedRank) {
      dropRight(rights, mover === "w" ? "b" : "w", fileOf(move.to));
    }
  }
}

function applyCastle(state, move) {
  const parsed = parseFen(state.chess.fen());
  const board = boardFromPlacement(parsed.placement);
  const king = board[move.from];
  const rook = board[move.rookFrom];
  delete board[move.from];
  delete board[move.rookFrom];
  board[move.rookTo] = rook;
  board[move.to] = king;
  const nextTurn = parsed.turn === "w" ? "b" : "w";
  const full = parsed.turn === "b" ? String(Number(parsed.full) + 1) : parsed.full;
  const fen = `${placementFromBoard(board)} ${nextTurn} - - ${Number(parsed.half) + 1} ${full}`;
  state.chess.load(fen, { skipValidation: true });
  state.fen = fen;
}

export function playMove(state, from, to, promotion) {
  const castle = castleMoves(state).find((move) => move.from === from && move.to === to);
  if (castle) {
    const mover = state.chess.turn();
    applyCastle(state, castle);
    updateRights(state, { ...castle, piece: "k" }, mover);
    state.history.push(castle.san);
    return castle;
  }
  const piece = state.chess.get(from);
  const needsPromotion = piece?.type === "p" && (to[1] === "8" || to[1] === "1");
  try {
    const played = state.chess.move({
      from,
      to,
      promotion: needsPromotion ? promotion || "q" : undefined,
    });
    updateRights(state, played, played.color);
    state.fen = state.chess.fen();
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
  const moves = legalMoves(state);
  const check = state.chess.isCheck();
  if (moves.length === 0 && check) {
    return { over: true, reason: "checkmate", winner: state.chess.turn() === "w" ? "b" : "w" };
  }
  if (moves.length === 0) return { over: true, reason: "stalemate", winner: null };
  if (state.chess.isInsufficientMaterial()) return { over: true, reason: "material", winner: null };
  if (state.chess.isDrawByFiftyMoves()) return { over: true, reason: "fifty", winner: null };
  return { over: false, reason: check ? "check" : "play", winner: null };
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
