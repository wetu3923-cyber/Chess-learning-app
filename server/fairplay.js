import { Chess } from "chess.js";
import { analyseFen, stockfishPath } from "./stockfish.js";

export async function engineMatch(pgn) {
  if (!stockfishPath()) return null;
  const game = new Chess();
  game.loadPgn(String(pgn || ""));
  const history = game.history({ verbose: true });
  if (history.length < 10) return { checked: false, white: 0, black: 0, flagged: false };
  const replay = new Chess();
  let whiteHit = 0;
  let whiteMoves = 0;
  let blackHit = 0;
  let blackMoves = 0;
  for (const step of history) {
    const best = await analyseFen(replay.fen(), 8);
    const played = `${step.from}${step.to}${step.promotion || ""}`;
    const hit = best.best === played;
    if (step.color === "w") {
      whiteMoves += 1;
      if (hit) whiteHit += 1;
    } else {
      blackMoves += 1;
      if (hit) blackHit += 1;
    }
    replay.move(step);
  }
  const white = whiteMoves ? whiteHit / whiteMoves : 0;
  const black = blackMoves ? blackHit / blackMoves : 0;
  return {
    checked: true,
    white: Math.round(white * 100),
    black: Math.round(black * 100),
    flagged: white >= 0.85 || black >= 0.85,
  };
}
