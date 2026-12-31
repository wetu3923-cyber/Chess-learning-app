import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Piece } from "./pieces.jsx";
import { needsPromotion, squareIsDark, squareName } from "./rules.js";
import { errorPlan } from "./stats.js";
import {
  ENGINE_NOTE,
  bestLine,
  bestMoves,
  coachExplain,
  coachForReview,
  evalBarPercent,
  evaluatePosition,
  formatScore,
  reviewGame,
} from "./analysis.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const COPY = {
  de: {
    title: "Analyse",
    fen: "FEN",
    game: "PGN oder Zugliste",
    evaluate: "Stellung bewerten",
    review: "Partie prüfen",
    best: "Beste Variante",
    accuracy: "Genauigkeit",
    moments: "Schlüsselmomente",
    empty: "Noch keine Prüfung.",
    level: "Niveau",
    levels: ["Neu", "Grundregeln", "Verein", "Turnier"],
    language: "Sprache",
    depthSimple: "einfach",
    depthPrecise: "genauer",
    white: "Weiß",
    black: "Schwarz",
    fail: "Diese Stellung oder Partie konnte ich nicht lesen.",
    working: "Die lokale Engine rechnet.",
  },
  en: {
    title: "Analysis",
    fen: "FEN",
    game: "PGN or move list",
    evaluate: "Evaluate position",
    review: "Review game",
    best: "Best line",
    accuracy: "Accuracy",
    moments: "Key moments",
    empty: "No review yet.",
    level: "Level",
    levels: ["New", "Basic rules", "Club", "Tournament"],
    language: "Language",
    depthSimple: "simple",
    depthPrecise: "precise",
    white: "White",
    black: "Black",
    fail: "I could not read that position or game.",
    working: "The local engine is thinking.",
  },
};

function sanLine(fen, moves) {
  const game = new Chess(fen);
  const line = [];
  for (const uci of moves || []) {
    try {
      const played = game.move({ from: String(uci).slice(0, 2), to: String(uci).slice(2, 4), promotion: String(uci)[4] });
      if (!played) break;
      line.push(played.san);
    } catch {
      break;
    }
  }
  return line;
}

function PracticeBoard({ fen, selected, note, onSquare }) {
  const game = useMemo(() => new Chess(fen), [fen]);
  const squares = [];
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) squares.push(squareName(file, rank, false));
  }
  return (
    <div className="stack">
      {note && <div className="banner">{note}</div>}
      <div className="board" role="grid" aria-label="Übungsbrett">
        {squares.map((square) => {
          const piece = game.get(square);
          const file = square.charCodeAt(0) - 97;
          const rank = Number(square[1]);
          return (
            <button key={square} className={`square ${squareIsDark(square) ? "dark" : "light"} ${selected === square ? "selected" : ""}`} aria-label={square} onClick={() => onSquare(square)}>
              {piece && <Piece type={piece.type} color={piece.color} setName="drawn" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function moveLabel(ply) {
  const number = Math.ceil(ply / 2);
  return ply % 2 === 1 ? `${number}.` : `${number}...`;
}

function classLabel(classification, locale) {
  if (locale === "en") {
    return { gut: "good", ungenau: "inaccuracy", Fehler: "mistake", "grober Fehler": "blunder" }[classification] || classification;
  }
  return classification;
}

export function Analysis({ locale: localeProp = "de", level: levelProp = 0 }) {
  const [locale, setLocale] = useState(localeProp === "en" ? "en" : "de");
  const [level, setLevel] = useState(Number(levelProp) || 0);
  const [fen, setFen] = useState(START);
  const [gameText, setGameText] = useState("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#");
  const [position, setPosition] = useState(null);
  const [line, setLine] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [review, setReview] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [engineNote, setEngineNote] = useState("");
  const [practice, setPractice] = useState(null);
  const [practiceFen, setPracticeFen] = useState("");
  const [practicePick, setPracticePick] = useState(null);
  const [practiceNote, setPracticeNote] = useState("");
  const [practicePromotion, setPracticePromotion] = useState(null);
  const t = COPY[locale];
  const note = engineNote || ENGINE_NOTE[locale];
  const percent = position ? evalBarPercent(position.score) : 50;
  const coachLines = useMemo(
    () => (review ? coachForReview(review, { locale, level }) : []),
    [review, locale, level],
  );

  function playPractice(from, to, promotion) {
    const game = new Chess(practiceFen);
    try {
      const played = game.move({ from, to, promotion });
      if (played?.san === practice.best) {
        setPracticeFen(game.fen());
        setPracticeNote(locale === "en" ? "Correct. That was the better move." : "Richtig. Das war der bessere Zug.");
      } else {
        setPracticeNote(`${locale === "en" ? "Not yet. The move was" : "Noch nicht. Gesucht war"} ${practice.best}.`);
      }
    } catch {
      setPracticeNote(locale === "en" ? "That move is not legal." : "Dieser Zug geht nicht.");
    }
    setPracticePick(null);
    setPracticePromotion(null);
  }

  async function runPosition() {
    setBusy(true);
    setNotice(t.working);
    try {
      const response = await fetch("/api/analyse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fen: fen.trim() }),
      });
      const data = await response.json();
      if (response.ok && data.best) {
        const side = fen.trim().split(/\s+/)[1] === "b" ? -1 : 1;
        const raw = data.score?.type === "mate" ? (data.score.value > 0 ? 10000 : -10000) : (data.score?.value || 0);
        const cp = raw * side;
        const mateForWhite = data.score?.type === "mate" ? data.score.value * side : 0;
        const line = sanLine(fen.trim(), data.pv || [data.best]);
        setPosition({
          score: cp,
          label: data.score?.type === "mate"
            ? `${locale === "en" ? "Mate in" : "Matt in"} ${Math.abs(data.score.value)}${mateForWhite < 0 ? (locale === "en" ? " for Black" : " für Schwarz") : ""}`
            : formatScore(cp),
        });
        setLine(line);
        setCandidates([{ san: line[0] || data.best }]);
        setEngineNote(locale === "en" ? "Evaluation by Stockfish 19 on the server." : "Bewertung durch Stockfish 19 auf dem Server.");
        setNotice("");
        setBusy(false);
        return;
      }
    } catch {
      // Lokale Engine bleibt der Fallback.
    }
    window.setTimeout(() => {
      try {
        const next = evaluatePosition(fen.trim());
        setPosition(next);
        setCandidates(bestMoves(fen.trim(), 3));
        setLine(bestLine(fen.trim(), 4));
        setNotice("");
      } catch {
        setNotice(t.fail);
      }
      setBusy(false);
    }, 20);
  }

  async function runReview() {
    setBusy(true);
        setNotice(locale === "en" ? "Stockfish is reviewing the game." : "Stockfish prüft die Partie.");
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pgn: gameText }),
      });
      const data = await response.json();
      if (response.ok && data.moves) {
        setReview(data);
        setEngineNote(locale === "en" ? "Review by Stockfish 19 on the server." : "Prüfung durch Stockfish 19 auf dem Server.");
        setNotice("");
        setBusy(false);
        return;
      }
    } catch {
      // Lokale Prüfung bleibt der Fallback.
    }
    window.setTimeout(() => {
      try {
        const next = reviewGame(gameText);
        setReview(next);
        if (next.moves.length) {
          const last = next.moves[next.moves.length - 1];
          setFen(last.after);
          setPosition(evaluatePosition(last.after));
          setCandidates(bestMoves(last.fen, 3));
          setLine(bestLine(last.fen, 4));
        }
        setNotice("");
      } catch {
        setNotice(t.fail);
      }
      setBusy(false);
    }, 20);
  }

  return (
    <section className="stack">
      <h1>{t.title}</h1>
      <div className="banner">{note}</div>
      <div className="row">
        <button className={locale === "de" ? "primary" : ""} onClick={() => setLocale("de")}>Deutsch</button>
        <button className={locale === "en" ? "primary" : ""} onClick={() => setLocale("en")}>English</button>
      </div>
      <div className="card stack">
        <strong>{t.level}</strong>
        <div className="row">
          {t.levels.map((label, index) => (
            <button key={label} className={level === index ? "primary" : ""} onClick={() => setLevel(index)}>{label}</button>
          ))}
        </div>
        <p className="muted">{level >= 2 ? t.depthPrecise : t.depthSimple}</p>
      </div>
      <div className="card stack">
        <label>
          {t.fen}
          <input value={fen} onChange={(event) => setFen(event.target.value)} aria-label={t.fen} />
        </label>
        <button className="primary" onClick={runPosition} disabled={busy}>{t.evaluate}</button>
      </div>
      {position && (
        <div className="card stack">
          <div
            className="row"
            aria-label={position.label}
            style={{ height: 18, borderRadius: 8, overflow: "hidden", background: "#1c1915", gap: 0 }}
          >
            <div style={{ width: `${percent}%`, background: "#f3e6d4", height: "100%" }} />
          </div>
          <strong>{position.label}</strong>
          <p>{t.best}: {line.join(" ") || candidates.map((move) => move.san).join(" ") || "—"}</p>
          {candidates[0] && !engineNote && (
            <p className="muted">
              {coachExplain(
                {
                  classification: "gut",
                  san: candidates[0].san,
                  best: candidates[0],
                  loss: 0,
                  evalBefore: position.score,
                  evalAfter: position.score,
                },
                { locale, level },
              )}
            </p>
          )}
        </div>
      )}
      <div className="card stack">
        <label>
          {t.game}
          <textarea value={gameText} onChange={(event) => setGameText(event.target.value)} aria-label={t.game} />
        </label>
        <button className="primary" onClick={runReview} disabled={busy}>{t.review}</button>
      </div>
      {notice && <div className="banner">{notice}</div>}
      {review && (
        <div className="stack">
          <div className="banner">
            {t.accuracy}: {review.accuracy} · {t.white} {review.accuracyWhite} · {t.black} {review.accuracyBlack}
          </div>
          {errorPlan(review).length > 0 && (
            <div className="card stack">
              <strong>Fehlerplan</strong>
              {errorPlan(review).map((item) => (
                <div key={item.step} className="stack">
                  <p>{item.step}. {item.text}</p>
                  {item.fen && item.best && item.best !== "ein ruhigerer Zug" && (
                    <button onClick={() => {
                      setPractice(item);
                      setPracticeFen(item.fen);
                      setPracticePick(null);
                      setPracticeNote("");
                    }}>Stellung üben</button>
                  )}
                </div>
              ))}
              {practice && (
                <PracticeBoard
                  fen={practiceFen}
                  selected={practicePick}
                  note={practiceNote}
                  onSquare={(square) => {
                    if (practicePick && practicePick !== square) {
                      const game = new Chess(practiceFen);
                      if (needsPromotion(game, practicePick, square)) {
                        setPracticePromotion({ from: practicePick, to: square });
                        return;
                      }
                      playPractice(practicePick, square, "q");
                      return;
                    }
                    setPracticePick(square);
                  }}
                />
              )}
              {practicePromotion && (
                <div className="row">
                  {["q", "r", "b", "n"].map((piece) => (
                    <button key={piece} onClick={() => playPractice(practicePromotion.from, practicePromotion.to, piece)}>{piece.toUpperCase()}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          {review.keyMoments.length > 0 && (
            <div className="card stack">
              <strong>{t.moments}</strong>
              {review.keyMoments.map((moment) => (
                <p key={`${moment.ply}-${moment.san}`}>{moveLabel(moment.ply)} {moment.san} · {classLabel(moment.classification, locale)}</p>
              ))}
            </div>
          )}
          {review.moves.map((move, index) => (
            <article key={`${move.ply}-${move.san}`} className="card stack">
              <strong>{moveLabel(move.ply)} {move.san} · {classLabel(move.classification, locale)}</strong>
              <p>{review.engine === "Stockfish 19" ? (move.classification !== "gut" && move.best?.san && move.best.san !== move.san ? `Besser war ${move.best.san}.` : "Der Zug war in Ordnung.") : coachLines[index]?.text}</p>
              {move.best && <p className="muted">{t.best}: {move.best.san}</p>}
            </article>
          ))}
        </div>
      )}
      {!review && <p className="muted">{t.empty}</p>}
    </section>
  );
}
