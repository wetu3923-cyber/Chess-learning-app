import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { Piece } from "./pieces.jsx";
import { squareIsDark, squareName } from "./rules.js";

export function Watch({ pieces = "drawn", onNav }) {
  const [games, setGames] = useState([]);
  const [current, setCurrent] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const response = await fetch("/api/live");
      const data = await response.json();
      setGames(data.games || []);
      setCurrent((selected) => (data.games || []).find((game) => game.id === selected?.id) || selected);
      setError("");
    } catch {
      setError("Live-Partien konnten nicht geladen werden.");
    }
  }

  useEffect(() => {
    refresh();
    const handle = setInterval(refresh, 2000);
    return () => clearInterval(handle);
  }, []);

  const board = current ? new Chess(current.fen) : null;
  const squares = [];
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) squares.push(squareName(file, rank, false));
  }

  return (
    <section className="stack">
      <h1>Zuschauen</h1>
      <p className="muted">Laufende Online-Partien. Die Ansicht aktualisiert sich.</p>
      {error && <p className="banner">{error}</p>}
      {games.length === 0 && <p>Gerade läuft keine Online-Partie.</p>}
      {games.map((game) => (
        <button key={game.id} onClick={() => setCurrent(game)}>{game.white} gegen {game.black}</button>
      ))}
      {board && current && (
        <p className="clocks"><span>{current.black} {Math.ceil(current.blackMs / 1000)}s</span><span>{current.white} {Math.ceil(current.whiteMs / 1000)}s</span></p>
      )}
      {board && (
        <div className="board">
          {squares.map((square) => {
            const piece = board.get(square);
            const file = square.charCodeAt(0) - 97;
            const rank = Number(square[1]);
            return (
              <button key={square} className={`square ${squareIsDark(square) ? "dark" : "light"}`} aria-label={square}>
                {piece && <Piece type={piece.type} color={piece.color} setName={pieces} />}
              </button>
            );
          })}
        </div>
      )}
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
