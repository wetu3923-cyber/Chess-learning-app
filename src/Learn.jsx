import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { LESSONS, checkLessonMove, lessonText } from "./lessons.js";
import { Piece } from "./pieces.jsx";
import { chooseMove } from "./bots.js";
import { squareIsDark, squareName } from "./rules.js";
import { planMatches } from "./stats.js";
import {
  ENDGAMES,
  OPENING_COLLECTION,
  VISUAL_DRILLS,
  applySanMoves,
  checkCoordinate,
  checkVisualAnswer,
  endgameReached,
  findOpening,
  openingFen,
  openingName,
  pickCoordinate,
} from "./training.js";

const UI = {
  de: {
    title: "Lernen",
    lessons: "Lektionen",
    coords: "Koordinaten",
    visual: "Sehen",
    endgame: "Endspiel",
    explorer: "Eröffnung",
    next: "Weiter",
    again: "Nochmal",
    correct: "Richtig.",
    wrong: "Noch nicht. Versuch es erneut.",
    named: "Tippe das Feld",
    playMoves: "Züge zeigen",
    hide: "Brett verdecken",
    showBoard: "Brett zeigen",
    goal: "Ziel",
    collection: OPENING_COLLECTION.label.de,
    firstMoves: "Erste Züge",
    language: "Sprache",
    levelBeginner: "Anfänger",
    levelIntermediate: "Mittelstufe",
    levelAdvanced: "Fortgeschrittene",
    taskDone: "Aufgabe gelöst.",
    reset: "Stellung neu",
    white: "Weiß",
    black: "Schwarz",
  },
  en: {
    title: "Learn",
    lessons: "Lessons",
    coords: "Coordinates",
    visual: "Vision",
    endgame: "Endgame",
    explorer: "Opening",
    next: "Next",
    again: "Again",
    correct: "Correct.",
    wrong: "Not yet. Try again.",
    named: "Tap the square",
    playMoves: "Show moves",
    hide: "Hide board",
    showBoard: "Show board",
    goal: "Goal",
    collection: OPENING_COLLECTION.label.en,
    firstMoves: "First moves",
    language: "Language",
    levelBeginner: "Beginner",
    levelIntermediate: "Intermediate",
    levelAdvanced: "Advanced",
    taskDone: "Task solved.",
    reset: "Reset position",
    white: "White",
    black: "Black",
  },
};

function levelLabel(level, t) {
  if (level === "intermediate") return t.levelIntermediate;
  if (level === "advanced") return t.levelAdvanced;
  return t.levelBeginner;
}

function MiniBoard({ fen, pieces, selected, onSquare, hidePieces, flipped }) {
  const game = useMemo(() => new Chess(fen), [fen]);
  const targets = selected ? game.moves({ square: selected, verbose: true }).map((move) => move.to) : [];
  const squares = useMemo(() => {
    const list = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) list.push(squareName(file, rank, flipped));
    }
    return list;
  }, [flipped]);

  return (
    <div className="board" role="grid" aria-label="Schachbrett">
      {squares.map((square) => {
        const piece = hidePieces ? null : game.get(square);
        const file = square.charCodeAt(0) - 97;
        const rank = Number(square[1]);
        const dark = squareIsDark(square);
        return (
          <button
            key={square}
            className={["square", dark ? "dark" : "light", selected === square ? "selected" : "", targets.includes(square) ? "target" : ""].join(" ")}
            data-square={square}
            aria-label={piece ? `${square}, ${piece.color === "w" ? "Weiß" : "Schwarz"} ${piece.type}` : square}
            onClick={() => onSquare(square)}
          >
            {piece && <Piece type={piece.type} color={piece.color} setName={pieces} />}
          </button>
        );
      })}
    </div>
  );
}

function playIfLegal(fen, from, to, promotion) {
  const game = new Chess(fen);
  try {
    const move = game.move({ from, to, promotion: promotion || undefined });
    return move ? game.fen() : null;
  } catch {
    return null;
  }
}

export function Learn({ locale: startLocale = "de", pieces = "drawn" }) {
  const [locale, setLocale] = useState(startLocale === "en" ? "en" : "de");
  const [tab, setTab] = useState("lessons");
  const t = UI[locale];

  return (
    <section className="stack">
      <h1>{t.title}</h1>
      <div className="row">
        <button className={locale === "de" ? "primary" : ""} onClick={() => setLocale("de")}>Deutsch</button>
        <button className={locale === "en" ? "primary" : ""} onClick={() => setLocale("en")}>English</button>
      </div>
      <div className="row">
        <button className={tab === "lessons" ? "primary" : ""} onClick={() => setTab("lessons")}>{t.lessons}</button>
        <button className={tab === "coords" ? "primary" : ""} onClick={() => setTab("coords")}>{t.coords}</button>
        <button className={tab === "visual" ? "primary" : ""} onClick={() => setTab("visual")}>{t.visual}</button>
        <button className={tab === "endgame" ? "primary" : ""} onClick={() => setTab("endgame")}>{t.endgame}</button>
        <button className={tab === "explorer" ? "primary" : ""} onClick={() => setTab("explorer")}>{t.explorer}</button>
      </div>
      {tab === "lessons" && <LessonPane t={t} locale={locale} pieces={pieces} />}
      {tab === "coords" && <CoordPane t={t} pieces={pieces} />}
      {tab === "visual" && <VisualPane t={t} locale={locale} pieces={pieces} />}
      {tab === "endgame" && <EndgamePane t={t} locale={locale} pieces={pieces} />}
      {tab === "explorer" && <ExplorerPane t={t} locale={locale} pieces={pieces} />}
    </section>
  );
}

function LessonPane({ t, locale, pieces }) {
  const [index, setIndex] = useState(0);
  const lesson = LESSONS[index];
  const [fen, setFen] = useState(lesson.fen);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [plan, setPlan] = useState("");
  const [planNote, setPlanNote] = useState("");

  function load(nextIndex) {
    const next = LESSONS[nextIndex];
    setIndex(nextIndex);
    setFen(next.fen);
    setSelected(null);
    setNotice("");
    setPlan("");
    setPlanNote("");
  }

  function onSquare(square) {
    if (notice === t.taskDone) return;
    if (!plan.trim()) {
      setPlanNote(locale === "en" ? "Write one sentence about your plan first." : "Schreib zuerst einen Satz zu deinem Plan.");
      return;
    }
    const game = new Chess(fen);
    const piece = game.get(square);
    if (selected && selected !== square) {
      const promo = lesson.solution.promotion;
      if (checkLessonMove(lesson, selected, square, promo)) {
        const nextFen = playIfLegal(fen, selected, square, promo);
        if (nextFen) {
          setFen(nextFen);
          setSelected(null);
          setNotice(t.taskDone);
          setPlanNote(planMatches(plan, `${lessonText(lesson, locale, "task")} ${lessonText(lesson, locale, "text")}`)
            ? (locale === "en" ? "Your plan matches the task." : "Dein Plan passt zur Aufgabe.")
            : (locale === "en" ? "The move is right. Name the idea in your plan more clearly next time." : "Der Zug stimmt. Nenne die Idee im Plan beim nächsten Mal klarer."));
          return;
        }
      }
      setNotice(t.wrong);
      setSelected(null);
      return;
    }
    if (piece && piece.color === game.turn()) setSelected(square);
    else setSelected(null);
  }

  return (
    <div className="stack">
      <div className="card stack">
        <p className="muted">{levelLabel(lesson.level, t)} · {index + 1}/{LESSONS.length}</p>
        <strong>{lessonText(lesson, locale, "title")}</strong>
        <p>{lessonText(lesson, locale, "text")}</p>
        <p>{lessonText(lesson, locale, "task")}</p>
        <label>
          {locale === "en" ? "Your plan" : "Dein Plan"}
          <textarea value={plan} onChange={(event) => setPlan(event.target.value)} aria-label={locale === "en" ? "Your plan" : "Dein Plan"} />
        </label>
      </div>
      {planNote && <p className="muted">{planNote}</p>}
      {notice && <div className="banner">{notice}</div>}
      <MiniBoard fen={fen} pieces={pieces} selected={selected} onSquare={onSquare} />
      <div className="row">
        <button onClick={() => load(index)}>{t.reset}</button>
        <button className="primary" onClick={() => load((index + 1) % LESSONS.length)}>{t.next}</button>
      </div>
    </div>
  );
}

function CoordPane({ t, pieces }) {
  const [target, setTarget] = useState(() => pickCoordinate());
  const [notice, setNotice] = useState("");
  const emptyFen = "4k3/8/8/8/8/8/8/4K3 w - - 0 1";

  function onSquare(square) {
    if (checkCoordinate(target, square)) {
      setNotice(t.correct);
    } else {
      setNotice(t.wrong);
    }
  }

  return (
    <div className="stack">
      <div className="card stack">
        <p className="muted">{t.named}</p>
        <strong>{target}</strong>
      </div>
      {notice && <div className="banner">{notice}</div>}
      <MiniBoard fen={emptyFen} pieces={pieces} onSquare={onSquare} hidePieces />
      <button className="primary" onClick={() => { setTarget(pickCoordinate()); setNotice(""); }}>{t.next}</button>
    </div>
  );
}

function VisualPane({ t, locale, pieces }) {
  const [index, setIndex] = useState(0);
  const drill = VISUAL_DRILLS[index];
  const resultFen = useMemo(() => applySanMoves(drill.fen, drill.moves).fen(), [drill]);
  const [shown, setShown] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [notice, setNotice] = useState("");
  const moveText = drill.moves.map((san, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ${san}` : san)).join(" ");

  function choose(id) {
    setNotice(checkVisualAnswer(drill, id) ? t.correct : t.wrong);
  }

  function next() {
    setIndex((value) => (value + 1) % VISUAL_DRILLS.length);
    setShown(false);
    setHidden(false);
    setNotice("");
  }

  return (
    <div className="stack">
      <div className="card stack">
        <p className="muted">{index + 1}/{VISUAL_DRILLS.length}</p>
        <strong>{moveText}</strong>
        <p>{drill.question[locale]}</p>
      </div>
      <MiniBoard fen={shown ? resultFen : drill.fen} pieces={pieces} hidePieces={hidden} onSquare={() => {}} />
      <div className="row">
        <button className="primary" onClick={() => { setShown(true); setHidden(false); }}>{t.playMoves}</button>
        <button onClick={() => { setShown(true); setHidden(true); }}>{t.hide}</button>
        <button onClick={() => setHidden(false)}>{t.showBoard}</button>
      </div>
      <div className="stack">
        {drill.choices.map((choice) => (
          <button key={choice.id} onClick={() => choose(choice.id)}>{choice[locale]}</button>
        ))}
      </div>
      {notice && <div className="banner">{notice}</div>}
      <button className="primary" onClick={next}>{t.next}</button>
    </div>
  );
}

function EndgamePane({ t, locale, pieces }) {
  const [index, setIndex] = useState(0);
  const endgame = ENDGAMES[index];
  const [fen, setFen] = useState(endgame.fen);
  const [selected, setSelected] = useState(null);
  const game = useMemo(() => new Chess(fen), [fen]);
  const done = endgameReached(endgame, game);

  function load(nextIndex) {
    const next = ENDGAMES[nextIndex];
    setIndex(nextIndex);
    setFen(next.fen);
    setSelected(null);
  }

  function onSquare(square) {
    if (done) return;
    const current = new Chess(fen);
    const piece = current.get(square);
    if (selected && selected !== square) {
      const nextFen = playIfLegal(fen, selected, square, "q");
      if (nextFen) {
        const after = new Chess(nextFen);
        if (!after.isGameOver() && after.turn() === "b") {
          const reply = chooseMove(after.fen(), "helena", () => 1);
          if (reply) after.move(reply);
        }
        setFen(after.fen());
        setSelected(null);
        return;
      }
    }
    if (piece && piece.color === "w") setSelected(square);
    else setSelected(null);
  }

  return (
    <div className="stack">
      <div className="card stack">
        <p className="muted">{index + 1}/{ENDGAMES.length}</p>
        <strong>{endgame.title[locale]}</strong>
        <p>{endgame.goal[locale]}</p>
      </div>
      <MiniBoard fen={fen} pieces={pieces} selected={selected} onSquare={onSquare} />
      {done && <div className="banner">{t.correct}</div>}
      <div className="row">
        <button onClick={() => load(index)}>{t.reset}</button>
        <button className="primary" onClick={() => load((index + 1) % ENDGAMES.length)}>{t.next}</button>
      </div>
    </div>
  );
}

function ExplorerPane({ t, locale, pieces }) {
  const [query, setQuery] = useState("1. e4");
  const found = findOpening(query);
  const fen = found ? openingFen(found) : "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  return (
    <div className="stack">
      <div className="card stack">
        <p className="muted">{t.collection}</p>
        <strong>{t.firstMoves}</strong>
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t.firstMoves} />
        {found ? <p>{openingName(found, locale)} · {found.moves.join(" ")}</p> : <p>{t.wrong}</p>}
      </div>
      <MiniBoard fen={fen} pieces={pieces} onSquare={() => {}} />
      <div className="stack">
        {OPENING_COLLECTION.lines.map((line) => (
          <button
            key={line.id}
            className={found && found.id === line.id ? "primary" : ""}
            onClick={() => setQuery(line.moves.length === 1 ? `1. ${line.moves[0]}` : line.moves.join(" "))}
          >
            {line.moves.join(" ")} · {openingName(line, locale)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default Learn;
