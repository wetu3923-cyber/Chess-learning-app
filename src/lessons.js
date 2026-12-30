export const LESSON_LEVELS = ["beginner", "intermediate", "advanced"];

export const LESSONS = [
  {
    id: "pawn-first-step",
    level: "beginner",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    title: {
      de: "Der erste Bauernschritt",
      en: "The first pawn step",
    },
    text: {
      de: "Bauern ziehen nur vorwärts. Vom Startfeld dürfen sie ein oder zwei Felder gehen. Der Bauer auf e2 steht vor dem König und kann die Mitte öffnen.",
      en: "Pawns move only forward. From their starting square they may go one or two squares. The pawn on e2 stands in front of the king and can open the center.",
    },
    task: {
      de: "Ziehe den Bauern von e2 nach e4.",
      en: "Move the pawn from e2 to e4.",
    },
    solution: { from: "e2", to: "e4" },
  },
  {
    id: "knight-jump",
    level: "beginner",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    title: {
      de: "Der Springer springt",
      en: "The knight jumps",
    },
    text: {
      de: "Der Springer geht zwei Felder gerade und dann eines zur Seite. Er darf über eigene Figuren springen. Von g1 erreicht er f3 oder h3.",
      en: "The knight moves two squares straight and then one to the side. It may jump over friendly pieces. From g1 it can reach f3 or h3.",
    },
    task: {
      de: "Springe mit dem Springer von g1 nach f3.",
      en: "Jump the knight from g1 to f3.",
    },
    solution: { from: "g1", to: "f3" },
  },
  {
    id: "bishop-diagonal",
    level: "beginner",
    fen: "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1",
    title: {
      de: "Der Läufer auf der Schrägen",
      en: "The bishop on the diagonal",
    },
    text: {
      de: "Ein Läufer bleibt immer auf Feldern derselben Farbe. Er läuft beliebig weit schräg, solange kein Stein im Weg steht. Hier steht nur der weiße Läufer auf c1.",
      en: "A bishop always stays on squares of the same color. It slides any distance diagonally, as long as no piece blocks the way. Here the only extra piece is the white bishop on c1.",
    },
    task: {
      de: "Ziehe den Läufer von c1 nach h6.",
      en: "Move the bishop from c1 to h6.",
    },
    solution: { from: "c1", to: "h6" },
  },
  {
    id: "rook-check",
    level: "beginner",
    fen: "4k3/8/8/8/8/8/8/4K2R w - - 0 1",
    title: {
      de: "Schach mit dem Turm",
      en: "Check with the rook",
    },
    text: {
      de: "Der Turm zieht gerade über Linie oder Reihe. Steht der gegnerische König auf derselben Linie und ist der Weg frei, setzt der Turm ihn ins Schach.",
      en: "The rook moves straight along a file or a rank. If the opposing king stands on the same file and the path is clear, the rook gives check.",
    },
    task: {
      de: "Setze den schwarzen König mit dem Turm von h1 nach h8 ins Schach.",
      en: "Check the black king by moving the rook from h1 to h8.",
    },
    solution: { from: "h1", to: "h8" },
  },
  {
    id: "kingside-castle",
    level: "intermediate",
    fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    title: {
      de: "Kurze Rochade",
      en: "Kingside castling",
    },
    text: {
      de: "Bei der Rochade zieht der König zwei Felder zum Turm, und der Turm springt auf die andere Seite des Königs. König und Turm dürfen noch nicht gezogen haben, der Weg muss frei sein, und der König darf nicht im Schach stehen.",
      en: "In castling the king moves two squares toward the rook, and the rook jumps to the other side of the king. King and rook must not have moved, the path must be clear, and the king must not be in check.",
    },
    task: {
      de: "Rochiere kurz: König von e1 nach g1.",
      en: "Castle kingside: king from e1 to g1.",
    },
    solution: { from: "e1", to: "g1" },
  },
  {
    id: "knight-fork",
    level: "intermediate",
    fen: "3q3k/8/8/4N3/8/8/8/4K3 w - - 0 1",
    title: {
      de: "Die Springergabel",
      en: "The knight fork",
    },
    text: {
      de: "Eine Gabel greift zwei Figuren zugleich an. Der Springer ist dafür besonders geeignet, weil er Felder trifft, die andere Figuren oft übersehen. Hier stehen Dame auf d8 und König auf h8.",
      en: "A fork attacks two pieces at once. The knight is well suited to this, because it hits squares other pieces often miss. Here the queen stands on d8 and the king on h8.",
    },
    task: {
      de: "Springe von e5 nach f7 und greife König und Dame zugleich an.",
      en: "Jump from e5 to f7 and attack king and queen at the same time.",
    },
    solution: { from: "e5", to: "f7" },
  },
  {
    id: "king-opposition",
    level: "advanced",
    fen: "8/8/8/4k3/8/8/4K3/8 w - - 0 1",
    title: {
      de: "Die Opposition",
      en: "The opposition",
    },
    text: {
      de: "Im Bauernendspiel zählt der König. Opposition heißt: die Könige stehen sich auf derselben Linie gegenüber, ein Feld liegt dazwischen, und die Gegenseite ist am Zug. Wer die Opposition nimmt, zwingt den anderen König zur Seite.",
      en: "In a pawn ending the king matters. Opposition means the kings face each other on the same file, one square lies between them, and the other side is to move. The king that takes the opposition forces the other king aside.",
    },
    task: {
      de: "Nimm die Opposition: ziehe den König von e2 nach e3.",
      en: "Take the opposition: move the king from e2 to e3.",
    },
    solution: { from: "e2", to: "e3" },
  },
  {
    id: "pawn-promotion",
    level: "advanced",
    fen: "8/4P3/4k3/8/8/8/8/4K3 w - - 0 1",
    title: {
      de: "Umwandlung vor dem König",
      en: "Promotion in front of the king",
    },
    text: {
      de: "Erreicht ein Bauer die letzte Reihe, wird er zu Dame, Turm, Läufer oder Springer. Der schwarze König auf e6 deckt e8 nicht. Weiß kann den Bauern sofort umwandeln.",
      en: "When a pawn reaches the last rank, it becomes a queen, rook, bishop, or knight. The black king on e6 does not cover e8. White can promote the pawn at once.",
    },
    task: {
      de: "Wandle den Bauern von e7 auf e8 in eine Dame um.",
      en: "Promote the pawn from e7 on e8 to a queen.",
    },
    solution: { from: "e7", to: "e8", promotion: "q" },
  },
  {
    id: "back-rank-mate",
    level: "advanced",
    fen: "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
    title: {
      de: "Matt auf der Grundreihe",
      en: "Back-rank mate",
    },
    text: {
      de: "Steht der König hinter den eigenen Bauern und ist die letzte Reihe offen, kann ein Turm dort mattsetzen. Die Bauern auf f7, g7 und h7 nehmen dem König die Fluchtfelder.",
      en: "If the king stands behind its own pawns and the last rank is open, a rook can mate there. The pawns on f7, g7, and h7 take away the king's escape squares.",
    },
    task: {
      de: "Setze matt: Turm von e1 nach e8.",
      en: "Deliver mate: rook from e1 to e8.",
    },
    solution: { from: "e1", to: "e8" },
  },
];

export function lessonById(id) {
  return LESSONS.find((lesson) => lesson.id === id) || null;
}

export function lessonHasTwoLanguages(lesson) {
  if (!lesson) return false;
  const fields = ["title", "text", "task"];
  return fields.every((field) => {
    const value = lesson[field];
    return Boolean(value && String(value.de || "").trim() && String(value.en || "").trim());
  });
}

export function lessonText(lesson, locale, field) {
  const pack = lesson?.[field];
  if (!pack) return "";
  return pack[locale] || pack.de || "";
}

export function checkLessonMove(lesson, from, to, promotion) {
  const solution = lesson?.solution;
  if (!solution) return false;
  if (solution.from !== from || solution.to !== to) return false;
  if (solution.promotion && solution.promotion !== (promotion || "q")) return false;
  return true;
}
