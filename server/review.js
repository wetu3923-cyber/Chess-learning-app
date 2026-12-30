import { Chess } from "chess.js";
import { analyseFen, stockfishPath } from "./stockfish.js";

function scoreForMover(result) {
  if (!result?.score) return 0;
  if (result.score.type === "mate") return result.score.value > 0 ? 10000 - result.score.value : -10000 - result.score.value;
  return result.score.value;
}

function classify(loss) {
  if (loss < 40) return "gut";
  if (loss < 100) return "ungenau";
  if (loss < 250) return "Fehler";
  return "grober Fehler";
}

function accuracyOf(moves) {
  if (!moves.length) return 0;
  const total = moves.reduce((sum, move) => sum + Math.max(0, 100 - move.loss / 4), 0);
  return Math.round(total / moves.length);
}

export async function reviewPgn(pgn, depth = 10) {
  if (!stockfishPath()) throw new Error("Stockfish ist nicht installiert.");
  const game = new Chess();
  game.loadPgn(String(pgn || ""));
  const history = game.history({ verbose: true });
  if (!history.length) throw new Error("Keine Züge gefunden.");
  const replay = new Chess();
  const moves = [];
  for (let index = 0; index < history.length; index += 1) {
    const step = history[index];
    const before = replay.fen();
    const best = await analyseFen(before, depth);
    const bestScore = scoreForMover(best);
    let bestSan = best.best;
    try {
      const probe = new Chess(before);
      const playedBest = probe.move({ from: best.best.slice(0, 2), to: best.best.slice(2, 4), promotion: best.best[4] });
      if (playedBest) bestSan = playedBest.san;
    } catch {
      bestSan = best.best;
    }
    replay.move(step);
    let playedScore = bestScore;
    if (!replay.isGameOver()) {
      const after = await analyseFen(replay.fen(), depth);
      playedScore = -scoreForMover(after);
    } else if (replay.isCheckmate()) {
      playedScore = 10000;
    }
    const loss = Math.max(0, Math.round(bestScore - playedScore));
    const classification = classify(loss);
    moves.push({
      ply: index + 1,
      san: step.san,
      color: step.color,
      fen: before,
      after: replay.fen(),
      best: { san: bestSan },
      loss,
      classification,
      evalBefore: bestScore,
      evalAfter: playedScore,
    });
  }
  const keyMoments = moves
    .filter((move) => move.classification === "Fehler" || move.classification === "grober Fehler")
    .map((move) => ({ ply: move.ply, san: move.san, classification: move.classification }));
  return {
    moves,
    accuracy: accuracyOf(moves),
    accuracyWhite: accuracyOf(moves.filter((move) => move.color === "w")),
    accuracyBlack: accuracyOf(moves.filter((move) => move.color === "b")),
    keyMoments,
    engine: "Stockfish 19",
  };
}
