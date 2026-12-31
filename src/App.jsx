import { useEffect, useMemo, useRef, useState } from "react";
import { BOTS, botById, chooseMove } from "./bots.js";
import { TEXT } from "./i18n.js";
import { Piece } from "./pieces.jsx";
import {
  createGame,
  exportFen,
  exportPgn,
  gameStatus,
  importFen,
  importPgn,
  legalMoves,
  needsPromotion,
  playMove,
  riskReport,
  squareIsDark,
  squareName,
} from "./rules.js";
import { playTone } from "./sound.js";
import { clearActiveGame, loadActiveGame, loadStore, saveActiveGame, saveGame, saveStore } from "./storage.js";
import { Online } from "./Online.jsx";
import { Analysis } from "./Analysis.jsx";
import { Learn } from "./Learn.jsx";
import { Compete } from "./Compete.jsx";
import { Correspondence } from "./Correspondence.jsx";
import { Puzzles } from "./Puzzles.jsx";
import { Variants } from "./Variants.jsx";
import { Community } from "./Community.jsx";
import { Watch } from "./Watch.jsx";
import { News } from "./News.jsx";
import { Stats } from "./Stats.jsx";
import { Legal } from "./Legal.jsx";
import { styleTwin, timeAdvice } from "./stats.js";

const TIMES = [
  { id: "none", label: "none", ms: 0 },
  { id: "bullet", label: "1+0", ms: 60000 },
  { id: "blitz", label: "3+2", ms: 180000, inc: 2000 },
  { id: "rapid", label: "10+0", ms: 600000 },
];

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function defaultSettings() {
  return {
    locale: "de",
    level: 0,
    onboarded: false,
    theme: "light",
    board: "classic",
    pieces: "drawn",
    confirmMoves: false,
    sound: true,
    large: false,
    colorblind: false,
    ...loadStore().settings,
  };
}

export function App() {
  const [settings, setSettings] = useState(defaultSettings);
  const savedPlay = loadActiveGame();
  const [screen, setScreen] = useState(() => {
    if (new URLSearchParams(location.search).get("invite")) return "correspondence";
    if (settings.onboarded && savedPlay?.pgn) return "play";
    return settings.onboarded ? "home" : "onboard";
  });
  const [mode, setMode] = useState(savedPlay?.mode || "bot");
  const [botId, setBotId] = useState(savedPlay?.botId || BOTS[Math.min(settings.level * 4, BOTS.length - 1)].id);
  const [playerColor, setPlayerColor] = useState(savedPlay?.playerColor || "w");
  const [timeId, setTimeId] = useState(savedPlay?.timeId || "none");
  const [customMinutes, setCustomMinutes] = useState(savedPlay?.customMinutes || "15");
  const [customIncrement, setCustomIncrement] = useState(savedPlay?.customIncrement || "10");
  const [online, setOnline] = useState(() => navigator.onLine);
  const [playKey, setPlayKey] = useState(0);
  const t = TEXT[settings.locale] || TEXT.de;
  const childProfile = settings.familyRole === "child";

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, playKey]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.board = settings.colorblind ? "contrast" : settings.board;
    document.documentElement.dataset.large = settings.large ? "true" : "false";
    document.documentElement.lang = settings.locale;
    saveStore({ settings });
  }, [settings]);

  function updateSettings(patch) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  return (
    <div className="app">
      {screen === "onboard" && (
        <Onboard t={t} settings={settings} updateSettings={updateSettings} onDone={() => {
          updateSettings({ onboarded: true });
          setBotId(BOTS[Math.min(settings.level * 4, BOTS.length - 1)].id);
          setScreen("home");
        }} />
      )}
      {screen === "home" && (
        <Home
          t={t}
          mode={mode}
          setMode={setMode}
          botId={botId}
          setBotId={setBotId}
          playerColor={playerColor}
          setPlayerColor={setPlayerColor}
          timeId={timeId}
          setTimeId={setTimeId}
          customMinutes={customMinutes}
          setCustomMinutes={setCustomMinutes}
          customIncrement={customIncrement}
          setCustomIncrement={setCustomIncrement}
          locale={settings.locale}
          online={online}
          childProfile={childProfile}
          onStart={() => {
            clearActiveGame();
            setPlayKey((value) => value + 1);
            setScreen("play");
          }}
          onNav={setScreen}
        />
      )}
      {screen === "play" && (
        <Play
          key={playKey}
          t={t}
          settings={settings}
          mode={mode}
          botId={botId}
          playerColor={playerColor}
          timeId={timeId}
          customMinutes={customMinutes}
          customIncrement={customIncrement}
          onHome={() => {
            clearActiveGame();
            setScreen("home");
          }}
          onNav={setScreen}
          onStyleTwin={(nextId) => {
            clearActiveGame();
            setBotId(nextId);
            setPlayKey((value) => value + 1);
            setScreen("play");
          }}
        />
      )}
      {screen === "archive" && <Archive t={t} onNav={setScreen} />}
      {screen === "settings" && <Settings t={t} settings={settings} updateSettings={updateSettings} onNav={setScreen} />}
      {screen === "online" && <Online t={t} locale={settings.locale} pieces={settings.pieces} onNav={setScreen} />}
      {screen === "learn" && (
        <section className="stack">
          <Learn locale={settings.locale} pieces={settings.pieces} />
          <button onClick={() => setScreen("home")}>{t.home}</button>
        </section>
      )}
      {screen === "puzzles" && (
        <section className="stack">
          <Puzzles pieces={settings.pieces} locale={settings.locale} />
          <button onClick={() => setScreen("home")}>{t.home}</button>
        </section>
      )}
      {screen === "variants" && (
        <section className="stack">
          <Variants locale={settings.locale} />
          <button onClick={() => setScreen("home")}>{t.home}</button>
        </section>
      )}
      {screen === "correspondence" && (
        <Correspondence t={t} locale={settings.locale} pieces={settings.pieces} onNav={setScreen} />
      )}
      {screen === "community" && <Community onNav={setScreen} childProfile={childProfile} locale={settings.locale} />}
      {screen === "watch" && <Watch pieces={settings.pieces} locale={settings.locale} onNav={setScreen} />}
      {screen === "news" && <News locale={settings.locale} onNav={setScreen} />}
      {screen === "stats" && <Stats locale={settings.locale} onNav={setScreen} />}
      {screen === "legal" && <Legal locale={settings.locale} onNav={setScreen} />}
      {screen === "compete" && (
        <section className="stack">
          <Compete locale={settings.locale} />
          <button onClick={() => setScreen("home")}>{t.home}</button>
        </section>
      )}
      {screen === "analysis" && (
        <section className="stack">
          <Analysis locale={settings.locale} level={settings.level} />
          <button onClick={() => setScreen("home")}>{t.home}</button>
        </section>
      )}
    </div>
  );
}

function Onboard({ t, settings, updateSettings, onDone }) {
  return (
    <section className="stack">
      <h1>{t.title}</h1>
      <p className="muted">{t.tagline}</p>
      <div className="card stack">
        <strong>{t.language}</strong>
        <div className="row">
          <button className={settings.locale === "de" ? "primary" : ""} onClick={() => updateSettings({ locale: "de" })}>Deutsch</button>
          <button className={settings.locale === "en" ? "primary" : ""} onClick={() => updateSettings({ locale: "en" })}>English</button>
        </div>
      </div>
      <div className="card stack">
        <strong>{t.level}</strong>
        {t.levels.map((label, index) => (
          <button key={label} className={settings.level === index ? "primary" : ""} onClick={() => updateSettings({ level: index })}>{label}</button>
        ))}
      </div>
      <button className="primary" onClick={onDone}>{t.start}</button>
    </section>
  );
}

function Home(props) {
  const { t, mode, setMode, botId, setBotId, playerColor, setPlayerColor, timeId, setTimeId, customMinutes, setCustomMinutes, customIncrement, setCustomIncrement, locale, online, childProfile, onStart, onNav } = props;
  return (
    <section className="stack">
      <h1>{t.title}</h1>
      <p className="muted">{t.tagline}</p>
      {!online && <div className="banner">{locale === "en" ? "Offline. Bots, local games and the archive still work." : "Offline. Bots, lokale Partien und das Archiv gehen weiter."}</div>}
      {childProfile && <div className="banner">{locale === "en" ? "Child profile. Chat and forum stay closed." : "Kinderprofil. Chat und Forum bleiben zu."}</div>}
      <div className="row">
        <button className={mode === "bot" ? "primary" : ""} onClick={() => setMode("bot")}>{t.bot}</button>
        <button className={mode === "local" ? "primary" : ""} onClick={() => setMode("local")}>{t.local}</button>
      </div>
      {mode === "bot" && (
        <div className="stack">
          <div className="row">
            <button className={playerColor === "w" ? "primary" : ""} onClick={() => setPlayerColor("w")}>{t.white}</button>
            <button className={playerColor === "b" ? "primary" : ""} onClick={() => setPlayerColor("b")}>{t.black}</button>
          </div>
          <p className="muted">{t.localNote}</p>
          {BOTS.map((bot) => (
            <button key={bot.id} className={`bot ${bot.id === botId ? "primary" : ""}`} onClick={() => setBotId(bot.id)}>
              <strong>{bot.name} · {bot.elo}</strong>
              <span>{bot.line[locale]}</span>
            </button>
          ))}
        </div>
      )}
      <div className="row">
        {TIMES.map((item) => (
          <button key={item.id} className={timeId === item.id ? "primary" : ""} onClick={() => setTimeId(item.id)}>
            {item.ms ? item.label : t.none}
          </button>
        ))}
        <button className={timeId === "custom" ? "primary" : ""} onClick={() => setTimeId("custom")}>{locale === "en" ? "Custom" : "Eigene Zeit"}</button>
      </div>
      {timeId === "custom" && (
        <div className="row">
          <label>{locale === "en" ? "Minutes" : "Minuten"}<input aria-label={locale === "en" ? "Minutes" : "Minuten"} value={customMinutes} onChange={(event) => setCustomMinutes(event.target.value)} /></label>
          <label>{locale === "en" ? "Increment" : "Inkrement"}<input aria-label={locale === "en" ? "Increment" : "Inkrement"} value={customIncrement} onChange={(event) => setCustomIncrement(event.target.value)} /></label>
        </div>
      )}
      <button className="primary" onClick={onStart}>{t.begin}</button>
      <button onClick={() => onNav("online")}>Online</button>
      <button onClick={() => onNav("learn")}>{locale === "en" ? "Learn" : "Lernen"}</button>
      <button onClick={() => onNav("analysis")}>{locale === "en" ? "Analysis" : "Analyse"}</button>
      <button onClick={() => onNav("compete")}>{locale === "en" ? "Tournaments" : "Turniere"}</button>
      <button onClick={() => onNav("puzzles")}>Puzzles</button>
      <button onClick={() => onNav("variants")}>{locale === "en" ? "Variants" : "Varianten"}</button>
      <button onClick={() => onNav("correspondence")}>{locale === "en" ? "Correspondence" : "Fernschach"}</button>
      {!childProfile && <button onClick={() => onNav("community")}>Community</button>}
      <button onClick={() => onNav("watch")}>{locale === "en" ? "Watch" : "Zuschauen"}</button>
      <button onClick={() => onNav("news")}>{locale === "en" ? "News" : "Neuigkeiten"}</button>
      <button onClick={() => onNav("stats")}>{locale === "en" ? "Stats" : "Statistik"}</button>
      <button onClick={() => onNav("legal")}>{locale === "en" ? "Privacy" : "Datenschutz"}</button>
      <Nav t={t} onNav={onNav} />
    </section>
  );
}

function Play({ t, settings, mode, botId, playerColor, timeId, customMinutes, customIncrement, onHome, onNav, onStyleTwin }) {
  const customMs = Math.max(1, Math.min(180, Number(customMinutes) || 15)) * 60000;
  const customInc = Math.max(0, Math.min(60, Number(customIncrement) || 0)) * 1000;
  const time = timeId === "custom" ? { id: "custom", label: "custom", ms: customMs, inc: customInc } : (TIMES.find((item) => item.id === timeId) || TIMES[0]);
  const saved = loadActiveGame();
  const moveStarted = useRef(Date.now());
  const moveTimes = useRef(saved?.moveTimes || []);
  const [game, setGame] = useState(() => {
    if (saved?.pgn) {
      try {
        return importPgn(saved.pgn);
      } catch {
        // Eine beschädigte gespeicherte Partie startet neu.
      }
    }
    const next = createGame();
    const botName = botById(botId).name;
    next.header("White", mode === "bot" && playerColor === "b" ? botName : "Weiß");
    next.header("Black", mode === "bot" && playerColor === "w" ? botName : "Schwarz");
    return next;
  });
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState(null);
  const [flipped, setFlipped] = useState(saved?.flipped ?? (mode === "bot" && playerColor === "b"));
  const [markMode, setMarkMode] = useState(false);
  const [marks, setMarks] = useState([]);
  const [arrows, setArrows] = useState([]);
  const [pending, setPending] = useState(null);
  const [promotion, setPromotion] = useState(null);
  const [premove, setPremove] = useState(null);
  const premoveRef = useRef(null);
  const [result, setResult] = useState(saved?.result || null);
  const [clocks, setClocks] = useState(saved?.clocks || { w: time.ms, b: time.ms });
  const clocksRef = useRef(saved?.clocks || { w: time.ms, b: time.ms });
  const clockHistory = useRef(saved?.clockHistory || []);
  const endedRef = useRef(Boolean(saved?.result));
  const [importText, setImportText] = useState("");
  const [notice, setNotice] = useState("");
  const [fps, setFps] = useState(0);
  const dragFrom = useRef(null);
  const bot = botById(botId);
  const status = gameStatus(game);
  const history = game.history({ verbose: true });
  const last = history[history.length - 1];
  const humanTurn = mode === "local" || game.turn() === playerColor;
  const targets = selected ? legalMoves(game, selected).map((move) => move.to) : [];

  function refresh() {
    setVersion((value) => value + 1);
  }

  function finish(reason, winner, resigned) {
    if (endedRef.current) return;
    endedRef.current = true;
    game.header("Result", winner === "w" ? "1-0" : winner === "b" ? "0-1" : "1/2-1/2");
    setResult({ reason, winner, resigned });
    playTone("end", settings.sound);
    saveGame({
      at: new Date().toISOString(),
      pgn: exportPgn(game),
      fen: exportFen(game),
      reason,
      winner,
      mode,
      bot: mode === "bot" ? bot.name : null,
      moveTimes: [...moveTimes.current],
      clockLeft: clocks[playerColor] || 0,
      initialMs: time.ms,
    });
  }

  function applyMove(from, to, promo) {
    const played = playMove(game, from, to, promo);
    if (!played) return false;
    clockHistory.current.push({ ...clocksRef.current });
    if (mode === "local" || played.color === playerColor) {
      moveTimes.current.push(Date.now() - moveStarted.current);
      moveStarted.current = Date.now();
    }
    if (time.inc) {
      setClocks((current) => {
        const next = { ...current, [played.color]: current[played.color] + time.inc };
        clocksRef.current = next;
        return next;
      });
    }
    playTone(played.captured ? "capture" : game.isCheck() ? "check" : "move", settings.sound);
    setSelected(null);
    setPending(null);
    setPromotion(null);
    refresh();
    const next = gameStatus(game);
    if (next.over) finish(next.reason, next.winner);
    return true;
  }

  function requestMove(from, to) {
    if (result) return;
    if (!humanTurn) {
      const queued = { from, to };
      premoveRef.current = queued;
      setPremove(queued);
      return;
    }
    if (needsPromotion(game, from, to)) {
      setPromotion({ from, to });
      return;
    }
    if (settings.confirmMoves) {
      setPending({ from, to, risk: riskReport(game, from, to) });
      return;
    }
    applyMove(from, to);
  }

  useEffect(() => {
    if (result || mode !== "bot" || game.turn() === playerColor || status.over) return undefined;
    const handle = setTimeout(() => {
      const move = chooseMove(game.fen(), botId);
      if (!move) return;
        applyMove(move.from, move.to, move.promotion);
      const queued = premoveRef.current;
      if (queued) {
        premoveRef.current = null;
        setPremove(null);
        if (!applyMove(queued.from, queued.to)) setNotice(settings.locale === "en" ? "The premove was not legal." : "Der Premove war nicht erlaubt.");
      }
    }, 180);
    return () => clearTimeout(handle);
  }, [version, result, game, mode, playerColor, botId]);

  useEffect(() => {
    let frames = 0;
    let start = performance.now();
    let handle = 0;
    const tick = (now) => {
      frames += 1;
      if (now - start >= 1000) {
        setFps(frames);
        frames = 0;
        start = now;
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, []);

  useEffect(() => {
    saveActiveGame({
      pgn: exportPgn(game),
      mode,
      botId,
      playerColor,
      timeId,
      customMinutes,
      customIncrement,
      clocks: clocksRef.current,
      clockHistory: clockHistory.current,
      result,
      flipped,
      moveTimes: moveTimes.current,
    });
  }, [version, result, flipped, clocks, game, mode, botId, playerColor, timeId, customMinutes, customIncrement]);

  useEffect(() => {
    if (!time.ms || result || status.over || promotion || pending) return undefined;
    const handle = setInterval(() => {
      setClocks((current) => {
        const turn = game.turn();
        const next = { ...current, [turn]: current[turn] - 200 };
        clocksRef.current = next;
        if (next[turn] <= 0) finish("timeout", turn === "w" ? "b" : "w");
        return next;
      });
    }, 200);
    return () => clearInterval(handle);
  }, [version, result, time.ms, promotion, pending]);

  function squareFromPoint(event) {
    const node = document.elementFromPoint(event.clientX, event.clientY);
    return node?.closest("[data-square]")?.getAttribute("data-square") || null;
  }

  function onSquare(square, fromSquare = square) {
    if (markMode) {
      if (fromSquare && fromSquare !== square) {
        setArrows((current) => [...current, { from: fromSquare, to: square }]);
      } else {
        setMarks((current) => current.includes(square) ? current.filter((item) => item !== square) : [...current, square]);
      }
      dragFrom.current = null;
      return;
    }
    const piece = game.get(square);
    if (selected && (targets.includes(square) || selected === square)) {
      if (selected !== square) requestMove(selected, square);
      else setSelected(null);
      return;
    }
    if (piece && (mode === "local" || piece.color === playerColor || !humanTurn)) {
      if (!humanTurn && piece.color === playerColor) setSelected(square);
      else if (humanTurn && (mode === "local" ? piece.color === game.turn() : piece.color === playerColor)) setSelected(square);
      else setSelected(square);
    } else if (selected) {
      requestMove(selected, square);
    }
  }

  const squares = useMemo(() => {
    const list = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) list.push(squareName(file, rank, flipped));
    }
    return list;
  }, [flipped]);

  function loadText() {
    try {
      const text = importText.trim();
      const next = text.includes("/") && text.split(" ").length >= 2 && !text.includes("1.") ? importFen(text) : importPgn(text);
      setGame(next);
      setResult(null);
      setSelected(null);
      endedRef.current = false;
      clockHistory.current = [];
      clocksRef.current = { w: time.ms, b: time.ms };
      setClocks({ w: time.ms, b: time.ms });
      refresh();
      setNotice("");
    } catch {
      setNotice(t.illegalLoad);
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(t.copied);
    } catch {
      setNotice(t.illegalLoad);
    }
  }

  const reasonText = result
    ? `${t[result.reason] || result.reason}${result.reason === "resignReason" && result.resigned ? ` · ${result.resigned === "w" ? t.white : t.black} ${t.resignedBy}` : ""}${result.winner ? ` · ${result.winner === "w" ? t.white : t.black} ${t.wins}` : ""}`
    : status.reason === "check" ? t.check : "";

  const lostToBot = result && mode === "bot" && result.winner && result.winner !== playerColor;
  const twin = lostToBot ? styleTwin(BOTS, botId) : null;
  const advice = result ? timeAdvice(moveTimes.current, clocks[playerColor] || 0, time.ms) : "";

  return (
    <section className="stack play-screen">
      <div className="board" role="grid" aria-label="Schachbrett">
        <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
          {arrows.map((arrow) => {
            const point = (square) => {
              const file = square.charCodeAt(0) - 97;
              const rank = Number(square[1]) - 1;
              const x = flipped ? 7 - file : file;
              const y = flipped ? rank : 7 - rank;
              return { x: x + 0.5, y: y + 0.5 };
            };
            const from = point(arrow.from);
            const to = point(arrow.to);
            return <line key={`${arrow.from}-${arrow.to}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#f3e6d4" strokeWidth="0.18" />;
          })}
        </svg>
        {squares.map((square) => {
          const piece = game.get(square);
          const dark = squareIsDark(square);
          const label = `${square}${piece ? `, ${piece.color === "w" ? t.white : t.black} ${piece.type}` : ""}`;
          return (
            <button
              key={square}
              className={[
                "square",
                dark ? "dark" : "light",
                selected === square ? "selected" : "",
                targets.includes(square) ? "target" : "",
                marks.includes(square) ? "marked" : "",
                last && (last.from === square || last.to === square) ? "last" : "",
                premove && (premove.from === square || premove.to === square) ? "premove" : "",
              ].join(" ")}
              data-square={square}
              aria-label={marks.includes(square) ? `${label}, markiert` : label}
              onPointerDown={(event) => {
                dragFrom.current = square;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                const from = dragFrom.current;
                const to = squareFromPoint(event) || square;
                if (markMode) onSquare(to, from);
                else if (from && from !== to && game.get(from)) requestMove(from, to);
                else onSquare(to);
                dragFrom.current = null;
              }}
            >
              {piece && <Piece type={piece.type} color={piece.color} setName={settings.pieces} />}
            </button>
          );
        })}
      </div>
      {arrows.length > 0 && <p className="muted">{arrows.map((arrow) => `${arrow.from}→${arrow.to}`).join(" · ")}</p>}
      {fps > 0 && <p className="muted">Brett: {fps} Bilder pro Sekunde</p>}
      {reasonText && <div className="banner">{reasonText}</div>}
      {result && <p className="muted">{advice}</p>}
      {twin && twin.id !== botId && (
        <button onClick={() => onStyleTwin(twin.id)}>Stil-Zwilling: {twin.name}</button>
      )}
      {pending && (
        <div className="card stack">
          {pending.risk.hanging && <p>{t.hanging}</p>}
          {pending.risk.mateThreat && <p>{t.mateThreat}</p>}
          <div className="row">
            <button className="primary" onClick={() => applyMove(pending.from, pending.to)}>{t.confirm}</button>
            <button onClick={() => setPending(null)}>{t.cancel}</button>
          </div>
        </div>
      )}
      {promotion && (
        <div className="card stack">
          <strong>{t.promote}</strong>
          <div className="row">
            {["q", "r", "b", "n"].map((piece) => (
              <button key={piece} onClick={() => applyMove(promotion.from, promotion.to, piece)}>{piece.toUpperCase()}</button>
            ))}
          </div>
        </div>
      )}
      <div className="thumb-zone">
      <div className="clocks">
        <span>{flipped ? (mode === "bot" && playerColor === "b" ? t.you : t.white) : (mode === "bot" && playerColor === "w" ? bot.name : t.black)} {time.ms ? formatClock(flipped ? clocks.w : clocks.b) : ""}</span>
        <span>{mode === "bot" && !humanTurn ? t.botTurn : game.turn() === "w" ? t.white : t.black}</span>
        <span>{flipped ? (mode === "bot" && playerColor === "w" ? bot.name : t.black) : (mode === "bot" ? t.you : t.white)} {time.ms ? formatClock(flipped ? clocks.b : clocks.w) : ""}</span>
      </div>
      <div className="moves card sheet" aria-live="polite">{history.map((move, index) => `${index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ` : ""}${move.san}`).join(" ") || t.moves}</div>
      <div className="row">
        <button onClick={() => setFlipped((value) => !value)}>{t.flip}</button>
        <button className={markMode ? "primary" : ""} onClick={() => setMarkMode((value) => !value)}>{t.mark}</button>
        <button onClick={() => {
          game.undo();
          let restored = clockHistory.current.pop();
          if (mode === "bot") {
            game.undo();
            restored = clockHistory.current.pop() || restored;
          }
          const nextClocks = restored || { w: time.ms, b: time.ms };
          clocksRef.current = nextClocks;
          setClocks(nextClocks);
          endedRef.current = false;
          setResult(null);
          refresh();
        }}>{t.undo}</button>
      </div>
      <div className="row">
        <button disabled={Boolean(result)} onClick={() => {
          const resigned = mode === "bot" ? playerColor : game.turn();
          finish("resignReason", resigned === "w" ? "b" : "w", resigned);
        }}>{t.resign}</button>
        <button disabled={Boolean(result)} onClick={() => finish("agreed", null)}>{t.draw}</button>
        <button onClick={onHome}>{t.newGame}</button>
      </div>
      </div>
      <div className="row">
        <button onClick={() => copy(exportPgn(game))}>{t.exportPgn}</button>
        <button onClick={() => copy(exportFen(game))}>{t.exportFen}</button>
      </div>
      <textarea value={importText} onChange={(event) => setImportText(event.target.value)} aria-label={t.import} placeholder={t.import} />
      <button onClick={loadText}>{t.load}</button>
      {notice && <p className="muted">{notice}</p>}
      <Nav t={t} onNav={onNav} />
    </section>
  );
}

function Archive({ t, onNav }) {
  const games = loadStore().games || [];
  return (
    <section className="stack">
      <h1>{t.archive}</h1>
      {games.length === 0 && <p className="muted">{t.emptyArchive}</p>}
      {games.map((game) => (
        <article key={`${game.at}-${game.pgn}`} className="card">
          <strong>{game.bot || t.local}</strong>
          <p className="muted">{t[game.reason] || game.reason}{game.winner ? ` · ${game.winner === "w" ? t.white : t.black} ${t.wins}` : ""}</p>
          <p>{game.pgn}</p>
        </article>
      ))}
      <Nav t={t} onNav={onNav} />
    </section>
  );
}

function Settings({ t, settings, updateSettings, onNav }) {
  return (
    <section className="stack">
      <h1>{t.settings}</h1>
      <div className="row">
        <button className={settings.theme === "light" ? "primary" : ""} onClick={() => updateSettings({ theme: "light" })}>{t.light}</button>
        <button className={settings.theme === "dark" ? "primary" : ""} onClick={() => updateSettings({ theme: "dark" })}>{t.dark}</button>
      </div>
      <div className="row">
        <button className={settings.pieces === "drawn" ? "primary" : ""} onClick={() => updateSettings({ pieces: "drawn" })}>{t.pieces}</button>
        <button className={settings.pieces === "letters" ? "primary" : ""} onClick={() => updateSettings({ pieces: "letters" })}>ABC</button>
      </div>
      <div className="row">
        <button className={settings.board === "classic" ? "primary" : ""} onClick={() => updateSettings({ board: "classic" })}>{settings.locale === "en" ? "Wood" : "Holz"}</button>
        <button className={settings.board === "night" ? "primary" : ""} onClick={() => updateSettings({ board: "night" })}>{settings.locale === "en" ? "Night" : "Nacht"}</button>
      </div>
      <button className={settings.confirmMoves ? "primary" : ""} onClick={() => updateSettings({ confirmMoves: !settings.confirmMoves })}>{t.confirmMoves}</button>
      <button className={settings.sound ? "primary" : ""} onClick={() => updateSettings({ sound: !settings.sound })}>{t.sound}</button>
      <button className={settings.large ? "primary" : ""} onClick={() => updateSettings({ large: !settings.large })}>{t.large}</button>
      <button className={settings.colorblind ? "primary" : ""} onClick={() => updateSettings({ colorblind: !settings.colorblind })}>{t.colorblind}</button>
      <div className="row">
        <button className={settings.locale === "de" ? "primary" : ""} onClick={() => updateSettings({ locale: "de" })}>Deutsch</button>
        <button className={settings.locale === "en" ? "primary" : ""} onClick={() => updateSettings({ locale: "en" })}>English</button>
      </div>
      <div className="card stack">
        <strong>{settings.locale === "en" ? "Server" : "Server"}</strong>
        <p className="muted">{settings.locale === "en" ? "In the Android app, enter the Zugwerk server address, for example http://192.168.1.10:8787. Local play needs no server." : "In der Android-App die Adresse des Zugwerk-Servers eintragen, zum Beispiel http://192.168.1.10:8787. Lokales Spiel braucht keinen Server."}</p>
        <label>{settings.locale === "en" ? "Server address" : "Serveradresse"}<input aria-label={settings.locale === "en" ? "Server address" : "Serveradresse"} placeholder="http://192.168.1.10:8787" defaultValue={localStorage.getItem("zugwerk-server") || ""} onBlur={(event) => localStorage.setItem("zugwerk-server", event.target.value.trim())} /></label>
      </div>
      <div className="card stack">
        <strong>{settings.locale === "en" ? "Family profile" : "Familienprofil"}</strong>
        <p className="muted">{settings.locale === "en" ? "The child profile stays in the same app. Chat and forum stay closed." : "Das Kinderprofil bleibt in derselben App. Chat und Forum sind dann gesperrt."}</p>
        <div className="row">
          <button className={settings.familyRole !== "child" ? "primary" : ""} onClick={() => updateSettings({ familyRole: "adult", familyName: settings.familyName || "Ich" })}>{settings.locale === "en" ? "Adult" : "Erwachsen"}</button>
          <button className={settings.familyRole === "child" ? "primary" : ""} onClick={() => updateSettings({ familyRole: "child", familyName: settings.familyName || "Kind" })}>{settings.locale === "en" ? "Child" : "Kind"}</button>
        </div>
      </div>
      <Nav t={t} onNav={onNav} />
    </section>
  );
}

function Nav({ t, onNav }) {
  return (
    <nav className="nav">
      <button onClick={() => onNav("home")}>{t.play}</button>
      <button onClick={() => onNav("archive")}>{t.archive}</button>
      <button onClick={() => onNav("settings")}>{t.settings}</button>
    </nav>
  );
}
