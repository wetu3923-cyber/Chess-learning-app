import { Chess } from "chess.js";

export const FILES = "abcdefgh";
export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const COORD_SQUARES = [];
for (const file of FILES) {
  for (let rank = 1; rank <= 8; rank += 1) COORD_SQUARES.push(`${file}${rank}`);
}

export function normalizeSquare(value) {
  return String(value || "").trim().toLowerCase();
}

export function isSquareName(value) {
  return /^[a-h][1-8]$/.test(normalizeSquare(value));
}

export function checkCoordinate(named, tapped) {
  const expected = normalizeSquare(named);
  const given = normalizeSquare(tapped);
  return isSquareName(expected) && expected === given;
}

export function pickCoordinate(random = Math.random) {
  const index = Math.floor(random() * COORD_SQUARES.length);
  return COORD_SQUARES[Math.max(0, Math.min(COORD_SQUARES.length - 1, index))];
}

export function applySanMoves(fen, moves) {
  const game = new Chess(fen || START_FEN);
  for (const san of moves) {
    const played = game.move(san);
    if (!played) throw new Error(`Illegal move ${san}`);
  }
  return game;
}

export const VISUAL_DRILLS = [
  {
    id: "knight-on-f3",
    fen: START_FEN,
    moves: ["e4", "e5", "Nf3"],
    hideBoard: true,
    question: {
      de: "Welche Figur steht nach der Folge auf f3?",
      en: "Which piece stands on f3 after the sequence?",
    },
    choices: [
      { id: "wn", de: "Weißer Springer", en: "White knight" },
      { id: "wp", de: "Weißer Bauer", en: "White pawn" },
      { id: "bn", de: "Schwarzer Springer", en: "Black knight" },
      { id: "empty", de: "Das Feld ist leer", en: "The square is empty" },
    ],
    answer: "wn",
  },
  {
    id: "pawn-on-c4",
    fen: START_FEN,
    moves: ["d4", "d5", "c4"],
    hideBoard: true,
    question: {
      de: "Welcher weiße Bauer steht nach 1. d4 d5 2. c4 auf c4?",
      en: "Which white pawn stands on c4 after 1. d4 d5 2. c4?",
    },
    choices: [
      { id: "c", de: "Der c-Bauer", en: "The c-pawn" },
      { id: "d", de: "Der d-Bauer", en: "The d-pawn" },
      { id: "e", de: "Der e-Bauer", en: "The e-pawn" },
      { id: "none", de: "Kein weißer Bauer", en: "No white pawn" },
    ],
    answer: "c",
  },
  {
    id: "black-pawn-d6",
    fen: START_FEN,
    moves: ["e4", "c5", "Nf3", "d6"],
    hideBoard: true,
    question: {
      de: "Auf welchem Feld steht der schwarze Bauer, der von d7 kam?",
      en: "On which square is the black pawn that came from d7?",
    },
    choices: [
      { id: "d6", de: "d6", en: "d6" },
      { id: "d5", de: "d5", en: "d5" },
      { id: "c5", de: "c5", en: "c5" },
      { id: "d7", de: "d7", en: "d7" },
    ],
    answer: "d6",
  },
  {
    id: "bishop-on-b5",
    fen: START_FEN,
    moves: ["e4", "e5", "Nf3", "Nc6", "Bb5"],
    hideBoard: true,
    question: {
      de: "Welche weiße Figur steht nach dem fünften Halbzug auf b5?",
      en: "Which white piece stands on b5 after the fifth half-move?",
    },
    choices: [
      { id: "wb", de: "Weißer Läufer", en: "White bishop" },
      { id: "wn", de: "Weißer Springer", en: "White knight" },
      { id: "wq", de: "Weiße Dame", en: "White queen" },
      { id: "empty", de: "Das Feld ist leer", en: "The square is empty" },
    ],
    answer: "wb",
  },
];

export function visualDrillById(id) {
  return VISUAL_DRILLS.find((drill) => drill.id === id) || null;
}

export function visualResultFen(drill) {
  return applySanMoves(drill.fen, drill.moves).fen();
}

export function checkVisualAnswer(drill, choiceId) {
  return Boolean(drill && drill.answer === choiceId);
}

export const ENDGAMES = [
  {
    id: "queen-mate",
    fen: "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1",
    title: {
      de: "Dame und König",
      en: "Queen and king",
    },
    goal: {
      de: "Ziel: Setze den schwarzen König mit Dame und König matt.",
      en: "Goal: Mate the black king with queen and king.",
    },
    win: "checkmate",
  },
  {
    id: "pawn-promote",
    fen: "8/P7/8/8/8/8/8/k6K w - - 0 1",
    title: {
      de: "Freibauer am Rand",
      en: "Passed pawn on the rim",
    },
    goal: {
      de: "Ziel: Führe den Bauern nach a8 und wandle ihn um.",
      en: "Goal: Escort the pawn to a8 and promote it.",
    },
    win: "promotion",
  },
  {
    id: "rook-mate",
    fen: "7k/8/6K1/8/8/8/8/5R2 w - - 0 1",
    title: {
      de: "Turm und König",
      en: "Rook and king",
    },
    goal: {
      de: "Ziel: Setze den schwarzen König in der Ecke mit Turm und König matt.",
      en: "Goal: Mate the black king in the corner with rook and king.",
    },
    win: "checkmate",
  },
  {
    id: "king-and-pawn",
    fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
    title: {
      de: "König vor dem Bauern",
      en: "King in front of the pawn",
    },
    goal: {
      de: "Ziel: Bringe den König vor den Bauern und wandle später um.",
      en: "Goal: Put the king in front of the pawn and promote later.",
    },
    win: "promotion",
  },
];

export function endgameById(id) {
  return ENDGAMES.find((item) => item.id === id) || null;
}

export function endgameReached(endgame, game) {
  if (!endgame || !game) return false;
  if (endgame.win === "checkmate") return game.isCheckmate();
  if (endgame.win === "promotion") {
    const board = game.board();
    for (const row of board) {
      for (const piece of row) {
        if (piece && piece.color === "w" && piece.type !== "p" && piece.type !== "k") return true;
      }
    }
  }
  return false;
}

export const OPENING_COLLECTION = {
  id: "zugwerk-first-moves",
  kind: "own-small-collection",
  label: {
    de: "Kleine eigene Sammlung der ersten Züge. Keine fremde Datenbank.",
    en: "Small own collection of first moves. No outside database.",
  },
  lines: [
    {
      id: "e4",
      moves: ["e4"],
      name: { de: "Königsbauer nach e4", en: "King pawn to e4" },
    },
    {
      id: "d4",
      moves: ["d4"],
      name: { de: "Damenbauer nach d4", en: "Queen pawn to d4" },
    },
    {
      id: "c4",
      moves: ["c4"],
      name: { de: "Flügelbauer nach c4", en: "Flank pawn to c4" },
    },
    {
      id: "nf3",
      moves: ["Nf3"],
      name: { de: "Springer nach f3", en: "Knight to f3" },
    },
    {
      id: "e4-e5",
      moves: ["e4", "e5"],
      name: { de: "Beide Königsbauern", en: "Both king pawns" },
    },
    {
      id: "e4-c5",
      moves: ["e4", "c5"],
      name: { de: "Schwarzer Flügelbauer c5", en: "Black flank pawn c5" },
    },
    {
      id: "e4-e6",
      moves: ["e4", "e6"],
      name: { de: "Schwarzer Bauer e6", en: "Black pawn e6" },
    },
    {
      id: "d4-d5",
      moves: ["d4", "d5"],
      name: { de: "Beide Damenbauern", en: "Both queen pawns" },
    },
    {
      id: "d4-nf6",
      moves: ["d4", "Nf6"],
      name: { de: "Springer vor dem d-Bauern", en: "Knight in front of the d-pawn" },
    },
    {
      id: "c4-e5",
      moves: ["c4", "e5"],
      name: { de: "Antwort mit e5 auf c4", en: "Reply with e5 against c4" },
    },
  ],
};

export function normalizeOpeningQuery(query) {
  return String(query || "")
    .trim()
    .replace(/^\d+\.\s*/, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function findOpening(query) {
  const needle = normalizeOpeningQuery(query);
  if (!needle) return null;
  return (
    OPENING_COLLECTION.lines.find((line) => {
      const joined = line.moves.join(" ").toLowerCase();
      const numbered = line.moves
        .map((san, index) => (index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ${san}` : san))
        .join(" ")
        .toLowerCase();
      return joined === needle || numbered === needle || line.moves[0].toLowerCase() === needle;
    }) || null
  );
}

export function openingFen(line) {
  return applySanMoves(START_FEN, line.moves).fen();
}

export function openingName(line, locale) {
  if (!line) return "";
  return line.name[locale] || line.name.de;
}
