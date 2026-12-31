import { useEffect, useMemo, useState } from "react";
import catalog from "../data/puzzles.json";
import { Piece } from "./pieces.jsx";
import { squareIsDark, squareName } from "./rules.js";
import {
  LEVELS,
  THEMES,
  checkSolution,
  createSession,
  dailyPuzzle,
  dateKey,
  filterPuzzles,
  nextPuzzle,
  playPuzzleMove,
  puzzleList,
  scoreForSolve,
  toUci,
} from "./puzzles.js";

const TIME_START = 90;

function themeLabel(id) {
  return THEMES.find((item) => item.id === id)?.label || id;
}

function levelLabel(id) {
  return LEVELS.find((item) => Number(item.id) === Number(id))?.label || String(id);
}

export function Puzzles({ pieces = "drawn", locale = "de" }) {
  const en = locale === "en";
  const allPuzzles = useMemo(() => puzzleList(catalog), []);
  const [theme, setTheme] = useState("alle");
  const [level, setLevel] = useState("alle");
  const [mode, setMode] = useState("uebung");
  const [session, setSession] = useState(() => createSession(filterPuzzles(catalog, {})[0]));
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("Finde den besten Zug.");
  const [promotion, setPromotion] = useState(null);
  const [seconds, setSeconds] = useState(TIME_START);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [running, setRunning] = useState(false);
  const [duel, setDuel] = useState({ turn: 1, one: 0, two: 0 });

  const filtered = useMemo(() => filterPuzzles(catalog, { theme, level }), [theme, level]);
  const puzzle = session.puzzle;
  const flipped = puzzle.fen.split(" ")[1] === "b";
  const game = session.game;
  const targets = selected ? game.moves({ square: selected, verbose: true }).map((move) => move.to) : [];

  const squares = useMemo(() => {
    const list = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) list.push(squareName(file, rank, flipped));
    }
    return list;
  }, [flipped]);

  function loadPuzzle(next, nextMode = mode) {
    if (!next) {
      setNotice("Keine Aufgabe für diesen Filter.");
      return;
    }
    setSession(createSession(next));
    setSelected(null);
    setPromotion(null);
    setNotice(nextMode === "tag" ? `Tagespuzzle ${dateKey()}` : "Finde den besten Zug.");
  }

  function startPractice() {
    setMode("uebung");
    setRunning(false);
    loadPuzzle(filtered[0] || allPuzzles[0], "uebung");
  }

  function startDaily() {
    setMode("tag");
    setRunning(false);
    loadPuzzle(dailyPuzzle(catalog, dateKey()), "tag");
  }

  function startTimed() {
    setMode("zeit");
    setScore(0);
    setStreak(0);
    setSeconds(TIME_START);
    setRunning(true);
    loadPuzzle(filtered[0] || allPuzzles[0], "zeit");
  }

  useEffect(() => {
    if (mode === "tag") return;
    loadPuzzle(filtered[0] || allPuzzles[0], mode);
  }, [theme, level]);

  useEffect(() => {
    if (mode !== "zeit" || !running) return undefined;
    const handle = setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          setRunning(false);
          setNotice("Zeit abgelaufen.");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(handle);
  }, [mode, running]);

  function afterResult(result) {
    if (!result.ok) {
      setStreak(0);
      setNotice(result.reason === "illegal" ? "Dieser Zug ist nicht erlaubt." : "Falscher Zug. Die Aufgabe ist verloren.");
      return;
    }
    if (result.status === "solved") {
      if (mode === "zeit" && running) {
        const gained = scoreForSolve({ secondsLeft: seconds, streak });
        setScore((value) => value + gained);
        setStreak((value) => value + 1);
        setNotice(`Gelöst. +${gained} Punkte.`);
        const upcoming = nextPuzzle(filtered.length ? filtered : allPuzzles, puzzle.id);
        setTimeout(() => loadPuzzle(upcoming, "zeit"), 450);
      } else if (mode === "duell") {
        setDuel((current) => {
          const next = current.turn === 1 ? { ...current, one: current.one + 1, turn: 2 } : { ...current, two: current.two + 1, turn: 1 };
          return next;
        });
        setNotice("Gelöst. Die andere Person ist dran.");
        const upcoming = nextPuzzle(filtered.length ? filtered : allPuzzles, puzzle.id);
        setTimeout(() => loadPuzzle(upcoming, "duell"), 450);
      } else {
        setNotice("Lösung angenommen.");
      }
      return;
    }
    setNotice("Richtig. Weiter so.");
  }

  function playUci(uci) {
    const copy = {
      ...session,
      game: session.game,
      puzzle: session.puzzle,
      played: [...session.played],
    };
    const result = playPuzzleMove(copy, uci);
    setSession({ ...copy });
    setSelected(null);
    setPromotion(null);
    afterResult(result);
  }

  function requestMove(from, to) {
    if (session.status !== "playing" || (mode === "zeit" && !running)) return;
    const piece = game.get(from);
    const needsPromotion = piece?.type === "p" && (to[1] === "8" || to[1] === "1");
    if (needsPromotion) {
      setPromotion({ from, to });
      return;
    }
    playUci(toUci(from, to));
  }

  function onSquare(square) {
    if (session.status !== "playing") return;
    const piece = game.get(square);
    if (selected && (targets.includes(square) || selected === square)) {
      if (selected !== square) requestMove(selected, square);
      else setSelected(null);
      return;
    }
    if (piece && piece.color === game.turn()) setSelected(square);
    else if (selected) requestMove(selected, square);
  }

  function inspectSolution() {
    const result = checkSolution(puzzle, session.played);
    if (result.ok && result.reason === "solved") setNotice("Lösung geprüft: die Zugfolge stimmt.");
    else if (result.ok && result.reason === "partial") setNotice("Bisher richtig. Die Lösung ist noch nicht vollständig.");
    else setNotice("Lösung geprüft: die Zugfolge stimmt noch nicht.");
  }

  function goNext() {
    const pool = mode === "tag" ? [dailyPuzzle(catalog, dateKey())] : filtered.length ? filtered : allPuzzles;
    loadPuzzle(nextPuzzle(pool, puzzle.id) || pool[0], mode);
  }

  return (
    <section className="stack">
      <h1>Puzzles</h1>
      <p className="muted">{en ? `Own collection, ${allPuzzles.length} puzzles.` : `Eigene Sammlung, ${allPuzzles.length} Aufgaben.`}</p>
      <div className="card stack">
        <strong>{puzzle.id} · {themeLabel(puzzle.theme)} · {levelLabel(puzzle.level)}</strong>
        {mode === "duell" && <p>Duell: Person {duel.turn} ist dran. Stand {duel.one} : {duel.two}</p>}
        {mode === "zeit" && (
          <p className="clocks">
            <span>{seconds}s</span>
            <span>Punkte {score}</span>
            <span>Serie {streak}</span>
          </p>
        )}
        {mode === "tag" && <p className="muted">Für {dateKey()} bleibt dieses Puzzle gleich.</p>}
      </div>
      {notice && <div className="banner">{notice}</div>}
      <div className="board" role="grid" aria-label="Puzzlebrett">
        {squares.map((square) => {
          const piece = game.get(square);
          const dark = squareIsDark(square);
          return (
            <button
              key={square}
              className={[
                "square",
                dark ? "dark" : "light",
                selected === square ? "selected" : "",
                targets.includes(square) ? "target" : "",
                session.last && (session.last.from === square || session.last.to === square) ? "last" : "",
              ].join(" ")}
              data-square={square}
              aria-label={piece ? `${square}, ${piece.color === "w" ? "Weiß" : "Schwarz"} ${piece.type}` : square}
              onClick={() => onSquare(square)}
            >
              {piece && <Piece type={piece.type} color={piece.color} setName={pieces} />}
            </button>
          );
        })}
      </div>
      {promotion && (
        <div className="card stack">
          <strong>Umwandeln</strong>
          <div className="row">
            {["q", "r", "b", "n"].map((piece) => (
              <button key={piece} onClick={() => playUci(toUci(promotion.from, promotion.to, piece))}>
                {piece.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <button className="primary" onClick={inspectSolution}>{en ? "Check solution" : "Lösung prüfen"}</button>
        <button onClick={() => loadPuzzle(puzzle, mode)}>{en ? "Restart" : "Neu starten"}</button>
        <button onClick={goNext}>{en ? "Next puzzle" : "Nächste Aufgabe"}</button>
      </div>
      <div className="card stack">
        <strong>Thema</strong>
        <div className="row">
          {THEMES.map((item) => (
            <button key={item.id} className={theme === item.id ? "primary" : ""} onClick={() => setTheme(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <strong>Niveau</strong>
        <div className="row">
          {LEVELS.map((item) => (
            <button
              key={String(item.id)}
              className={String(level) === String(item.id) ? "primary" : ""}
              onClick={() => setLevel(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="row">
          <button className={mode === "uebung" ? "primary" : ""} onClick={startPractice}>{en ? "Practice" : "Übung"}</button>
          <button className={mode === "tag" ? "primary" : ""} onClick={startDaily}>{en ? "Daily puzzle" : "Tagespuzzle"}</button>
          <button className={mode === "zeit" ? "primary" : ""} onClick={startTimed}>{en ? "Timed" : "Zeitmodus"}</button>
          <button className={mode === "duell" ? "primary" : ""} onClick={() => {
            setMode("duell");
            setRunning(false);
            setDuel({ turn: 1, one: 0, two: 0 });
            loadPuzzle(filtered[0] || allPuzzles[0], "duell");
          }}>Duell</button>
        </div>
      </div>
    </section>
  );
}
