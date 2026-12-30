import { useMemo, useState } from "react";
import { Piece } from "./pieces.jsx";
import { squareName } from "./rules.js";
import * as chess960 from "./variants/chess960.js";
import * as crazyhouse from "./variants/crazyhouse.js";
import * as threeCheck from "./variants/threeCheck.js";
import * as koth from "./variants/koth.js";
import * as atomic from "./variants/atomic.js";
import * as fog from "./variants/fog.js";
import * as bughouse from "./variants/bughouse.js";
import * as fourPlayer from "./variants/fourPlayer.js";

const VARIANTS = [
  { id: "chess960", label: "Chess960", playable: true },
  { id: "crazyhouse", label: "Crazyhouse", playable: true },
  { id: "threeCheck", label: "3-Check", playable: true },
  { id: "koth", label: "King of the Hill", playable: true },
  { id: "atomic", label: "Atomic", playable: true },
  { id: "fog", label: "Nebel", playable: true },
  { id: "bughouse", label: "Bughouse", playable: false },
  { id: "fourPlayer", label: "4 Spieler", playable: false },
];

const ENGINES = {
  chess960: {
    create: () => chess960.createChess960(518),
    legalMoves: chess960.legalMoves,
    playMove: chess960.playMove,
    status: chess960.gameStatus,
    get: chess960.getPiece,
    turn: chess960.turn,
    needsPromotion: chess960.needsPromotion,
    fen: chess960.exportFen,
  },
  crazyhouse: {
    create: () => crazyhouse.createCrazyhouse(),
    legalMoves: crazyhouse.legalMoves,
    playMove: crazyhouse.playMove,
    status: crazyhouse.gameStatus,
    get: crazyhouse.getPiece,
    turn: crazyhouse.turn,
    needsPromotion: crazyhouse.needsPromotion,
    fen: crazyhouse.exportFen,
  },
  threeCheck: {
    create: () => threeCheck.createThreeCheck(),
    legalMoves: threeCheck.legalMoves,
    playMove: threeCheck.playMove,
    status: threeCheck.gameStatus,
    get: threeCheck.getPiece,
    turn: threeCheck.turn,
    needsPromotion: threeCheck.needsPromotion,
    fen: threeCheck.exportFen,
  },
  koth: {
    create: () => koth.createKoth(),
    legalMoves: koth.legalMoves,
    playMove: koth.playMove,
    status: koth.gameStatus,
    get: koth.getPiece,
    turn: koth.turn,
    needsPromotion: koth.needsPromotion,
    fen: koth.exportFen,
  },
  atomic: {
    create: () => atomic.createAtomic(),
    legalMoves: atomic.legalMoves,
    playMove: atomic.playMove,
    status: atomic.gameStatus,
    get: atomic.getPiece,
    turn: atomic.turn,
    needsPromotion: atomic.needsPromotion,
    fen: atomic.exportFen,
  },
  fog: {
    create: () => fog.createFog(),
    legalMoves: fog.legalMoves,
    playMove: fog.playMove,
    status: fog.gameStatus,
    get: fog.getPiece,
    turn: fog.turn,
    needsPromotion: fog.needsPromotion,
    fen: fog.exportFen,
  },
};

function statusText(status, variant) {
  if (!status.over) {
    if (status.reason === "check") return "Schach";
    return "";
  }
  if (status.reason === "threeCheck") return `Drei Schachs · ${status.winner === "w" ? "Weiß" : "Schwarz"} gewinnt`;
  if (status.reason === "hill") return `Hügel · ${status.winner === "w" ? "Weiß" : "Schwarz"} gewinnt`;
  if (status.reason === "explode") return `Explosion · ${status.winner === "w" ? "Weiß" : "Schwarz"} gewinnt`;
  if (status.reason === "checkmate") return `Matt · ${status.winner === "w" ? "Weiß" : "Schwarz"} gewinnt`;
  if (status.reason === "stalemate") return "Patt";
  return status.reason;
}

function Pocket({ state, color, selected, onSelect, disabled }) {
  const pocket = state.pockets[color];
  return (
    <div className="row">
      {["p", "n", "b", "r", "q"].map((role) => (
        <button
          key={`${color}-${role}`}
          className={selected === `@${role}` && state.chess.turn() === color ? "primary" : ""}
          disabled={disabled || pocket[role] <= 0}
          onClick={() => onSelect(`@${role}`)}
        >
          {color === "w" ? role.toUpperCase() : role}×{pocket[role]}
        </button>
      ))}
    </div>
  );
}

function PlayableBoard({ variant }) {
  const engine = ENGINES[variant];
  const [state, setState] = useState(() => engine.create());
  const [selected, setSelected] = useState(null);
  const [promotion, setPromotion] = useState(null);
  const [version, setVersion] = useState(0);
  const status = engine.status(state);
  const visible = variant === "fog" ? fog.visibleSquares(state) : null;
  const targets = selected ? engine.legalMoves(state, selected).map((move) => move.to) : [];

  const squares = useMemo(() => {
    const list = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) list.push(squareName(file, rank, false));
    }
    return list;
  }, []);

  function refresh() {
    setVersion((value) => value + 1);
    setState((current) => current);
  }

  function apply(from, to, promo) {
    const played = engine.playMove(state, from, to, promo);
    if (!played) return;
    setSelected(null);
    setPromotion(null);
    refresh();
  }

  function onSquare(square) {
    if (status.over) return;
    if (selected && targets.includes(square)) {
      if (engine.needsPromotion(state, selected, square)) {
        setPromotion({ from: selected, to: square });
        return;
      }
      apply(selected, square);
      return;
    }
    if (selected && String(selected).startsWith("@") && targets.includes(square)) {
      apply(selected, square);
      return;
    }
    const piece = engine.get(state, square);
    if (piece && piece.color === engine.turn(state)) setSelected(square);
    else setSelected(null);
  }

  return (
    <div className="stack">
      <p className="muted">
        {engine.turn(state) === "w" ? "Weiß" : "Schwarz"} am Zug
        {variant === "threeCheck" ? ` · Schachs ${state.checks.w}:${state.checks.b}` : ""}
        {variant === "chess960" ? ` · Startnummer ${state.id}` : ""}
      </p>
      {variant === "crazyhouse" && (
        <div className="card stack">
          <strong>Hand Schwarz</strong>
          <Pocket state={state} color="b" selected={selected} onSelect={setSelected} disabled={status.over || engine.turn(state) !== "b"} />
        </div>
      )}
      <div className="board" role="grid" aria-label="Variantenbrett">
        {squares.map((square) => {
          const piece = engine.get(state, square);
          const shown = !visible || visible.has(square);
          const file = square.charCodeAt(0) - 97;
          const rank = Number(square[1]);
          const dark = (file + rank) % 2 === 0;
          return (
            <button
              key={`${square}-${version}`}
              className={[
                "square",
                dark ? "dark" : "light",
                selected === square ? "selected" : "",
                targets.includes(square) ? "target" : "",
              ].join(" ")}
              data-square={square}
              aria-label={shown ? square : `${square}, verdeckt`}
              style={shown ? undefined : { filter: "brightness(0.45)" }}
              onClick={() => onSquare(square)}
            >
              {shown && piece && <Piece type={piece.type} color={piece.color} setName="drawn" />}
            </button>
          );
        })}
      </div>
      {variant === "crazyhouse" && (
        <div className="card stack">
          <strong>Hand Weiß</strong>
          <Pocket state={state} color="w" selected={selected} onSelect={setSelected} disabled={status.over || engine.turn(state) !== "w"} />
        </div>
      )}
      {promotion && (
        <div className="card stack">
          <strong>Umwandeln</strong>
          <div className="row">
            {["q", "r", "b", "n"].map((piece) => (
              <button key={piece} className="primary" onClick={() => apply(promotion.from, promotion.to, piece)}>
                {piece.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}
      {statusText(status, variant) && <div className="banner">{statusText(status, variant)}</div>}
      <p className="muted">{engine.fen(state)}</p>
      <button className="primary" onClick={() => { setState(engine.create()); setSelected(null); setPromotion(null); refresh(); }}>
        Neue Partie
      </button>
    </div>
  );
}

function BughousePanel() {
  const model = bughouse.exportModel(bughouse.createBughouse());
  return (
    <div className="card stack">
      <strong>Bughouse-Datenmodell</strong>
      <p>Zwei Bretter, vier Sitze, geschlagene Figuren gehen an den Partner. Die volle Viererspiel-Oberfläche fehlt.</p>
      <p className="muted">Brett A: {model.boards[0]}</p>
      <p className="muted">Brett B: {model.boards[1]}</p>
      <p>Partner: A-Weiß mit B-Schwarz, A-Schwarz mit B-Weiß.</p>
    </div>
  );
}

function FourPlayerPanel() {
  const state = fourPlayer.createFourPlayer();
  const kings = Object.entries(state.pieces).filter(([, piece]) => piece.type === "k");
  return (
    <div className="card stack">
      <strong>4-Spieler-Datenmodell</strong>
      <p>Brett 14×14 mit ausgeschnittenen Ecken, 160 Felder, vier Farben. Die volle Oberfläche fehlt.</p>
      <p>Am Zug: {state.turn}. Könige: {kings.map(([square, piece]) => `${piece.color} ${square}`).join(", ")}</p>
      <p className="muted">Züge sind ohne Schachgebotspflicht. Ein geschlagener König scheidet aus.</p>
    </div>
  );
}

export function Variants() {
  const [variant, setVariant] = useState("chess960");
  const current = VARIANTS.find((item) => item.id === variant);
  return (
    <section className="stack">
      <h1>Varianten</h1>
      <div className="row">
        {VARIANTS.map((item) => (
          <button key={item.id} className={variant === item.id ? "primary" : ""} onClick={() => setVariant(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {current.playable ? <PlayableBoard key={variant} variant={variant} /> : null}
      {variant === "bughouse" && <BughousePanel />}
      {variant === "fourPlayer" && <FourPlayerPanel />}
    </section>
  );
}
