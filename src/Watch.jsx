import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Piece } from "./pieces.jsx";
import { squareIsDark, squareName } from "./rules.js";

export function Watch({ pieces = "drawn", locale = "de", onNav }) {
  const en = locale === "en";
  const [games, setGames] = useState([]);
  const [current, setCurrent] = useState(null);
  const currentRef = useRef(null);
  const [error, setError] = useState("");
  currentRef.current = current;

  async function refresh() {
    try {
      const response = await fetch("/api/live");
      const data = await response.json();
      setGames(data.games || []);
      const live = data.games || [];
      setCurrent((selected) => {
        const found = live.find((game) => game.id === selected?.id);
        if (found) return found;
        if (!selected) return null;
        return { ...selected, status: "finished" };
      });
      const selectedId = currentRef.current?.id;
      if (selectedId && !live.some((game) => game.id === selectedId)) {
        const responseGame = await fetch(`/api/game/${selectedId}`);
        const body = await responseGame.json();
        if (body.game) setCurrent((selected) => (selected?.id === selectedId ? { ...selected, ...body.game } : selected));
      }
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
      <h1>{en ? "Watch" : "Zuschauen"}</h1>
      <p className="muted">{en ? "Live online games. The view updates itself." : "Laufende Online-Partien. Die Ansicht aktualisiert sich."}</p>
      {error && <p className="banner">{error}</p>}
      {games.length === 0 && <p>{en ? "No online game is running." : "Gerade läuft keine Online-Partie."}</p>}
      {games.map((game) => (
        <button key={game.id} onClick={() => setCurrent(game)}>{game.white} {en ? "vs" : "gegen"} {game.black}</button>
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
      <button onClick={() => onNav("home")}>{en ? "Home" : "Start"}</button>
    </section>
  );
}
