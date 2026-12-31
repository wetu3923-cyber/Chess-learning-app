import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { Piece } from "./pieces.jsx";
import { needsPromotion, squareIsDark, squareName } from "./rules.js";
import { socketUrl } from "./net.js";

async function api(path, { method = "GET", token, body } = {}) {
  const response = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return response.json();
}

export function Online({ t, pieces, onNav }) {
  const [token, setToken] = useState(() => localStorage.getItem("zugwerk-token") || "");
  const [form, setForm] = useState({ email: "", password: "", name: "", birthYear: "1990" });
  const [error, setError] = useState("");
  const [game, setGame] = useState(null);
  const [color, setColor] = useState("w");
  const [selected, setSelected] = useState(null);
  const [me, setMe] = useState(null);
  const [pool, setPool] = useState("blitz");
  const [minutes, setMinutes] = useState("15");
  const [increment, setIncrement] = useState("10");
  const [boardRows, setBoardRows] = useState([]);
  const [promotion, setPromotion] = useState(null);

  useEffect(() => {
    const raw = localStorage.getItem("zugwerk-open-game");
    if (!raw || !token) return;
    localStorage.removeItem("zugwerk-open-game");
    try {
      const open = JSON.parse(raw);
      api(`/api/game/${open.id}`).then((body) => {
        if (body.game) {
          setColor(open.color || "w");
          setGame(body.game);
        }
      });
    } catch {
      setError("Die Event-Partie konnte nicht geöffnet werden.");
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    api("/api/me", { token }).then((body) => {
      if (body.user) setMe(body);
      else {
        localStorage.removeItem("zugwerk-token");
        setToken("");
      }
    });
    return undefined;
  }, [token]);

  useEffect(() => {
    if (!token || !game) return undefined;
    const socket = new WebSocket(socketUrl(token, game.id));
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "state") setGame(message.game);
      if (message.type === "error") setError(message.error);
    });
    const poll = setInterval(() => {
      api(`/api/game/${game.id}`).then((body) => {
        if (body.game) setGame(body.game);
      });
    }, 1000);
    return () => {
      socket.close();
      clearInterval(poll);
    };
  }, [token, game?.id]);

  async function submit(path) {
    const body = await api(path, { method: "POST", body: { ...form, birthYear: Number(form.birthYear) } });
    if (!body.token) {
      setError(body.error || "Fehler");
      return;
    }
    localStorage.setItem("zugwerk-token", body.token);
    setToken(body.token);
    setError("");
  }

  async function seek() {
    const body = await api("/api/seek", { method: "POST", token, body: pool === "custom" ? { pool, minutes: Number(minutes), increment: Number(increment) } : { pool } });
    if (!body.game) {
      setError(body.error || "Suche fehlgeschlagen");
      return;
    }
    setColor(body.color);
    setGame(body.game);
  }

  function sendMove(from, to, promo) {
    const socket = new WebSocket(socketUrl(token, game.id));
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "move", from, to, promotion: promo || "q" }));
      socket.close();
    });
    setSelected(null);
    setPromotion(null);
  }

  function clickSquare(square) {
    if (!game) return;
    if (game.status !== "active") {
      setError("Die Partie hat noch nicht begonnen.");
      return;
    }
    const chess = new Chess(game.fen);
    if (chess.turn() !== color) return;
    if (selected && selected !== square) {
      if (needsPromotion(chess, selected, square)) {
        setPromotion({ from: selected, to: square });
        return;
      }
      sendMove(selected, square, "q");
      return;
    }
    setSelected(square);
  }

  const squares = [];
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) squares.push(squareName(file, rank, color === "b"));
  }
  const board = game ? new Chess(game.fen) : null;

  return (
    <section className="stack">
      <h1>Online</h1>
      {!token && (
        <div className="card stack">
          <input aria-label="E-Mail" placeholder="E-Mail" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <input aria-label="Name" placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input aria-label="Geburtsjahr" placeholder="Geburtsjahr" value={form.birthYear} onChange={(event) => setForm({ ...form, birthYear: event.target.value })} />
          <input aria-label="Passwort" placeholder="Passwort" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <button className="primary" onClick={() => submit("/api/register")}>Registrieren</button>
          <button onClick={() => submit("/api/login")}>Anmelden</button>
        </div>
      )}
      {token && me && <p>{me.user.name} · {me.user.role === "child" ? "Kinderprofil" : "Profil"}</p>}
      {token && !game && (
        <div className="stack">
          <div className="row">
            <button className={pool === "bullet" ? "primary" : ""} onClick={() => setPool("bullet")}>Bullet</button>
            <button className={pool === "blitz" ? "primary" : ""} onClick={() => setPool("blitz")}>Blitz</button>
            <button className={pool === "rapid" ? "primary" : ""} onClick={() => setPool("rapid")}>Rapid</button>
            <button className={pool === "custom" ? "primary" : ""} onClick={() => setPool("custom")}>Eigene Zeit</button>
          </div>
          {pool === "custom" && (
            <div className="row">
              <input aria-label="Minuten" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
              <input aria-label="Inkrement" value={increment} onChange={(event) => setIncrement(event.target.value)} />
            </div>
          )}
          <button className="primary" onClick={seek}>Partie suchen</button>
          <button onClick={async () => {
            const body = await api(`/api/leaderboard?pool=${pool}`);
            setBoardRows(body.rows || []);
          }}>Rangliste</button>
          {boardRows.map((row) => <p key={row.name}>{row.name} · {Math.round(row.rating)}</p>)}
        </div>
      )}
      {game?.status === "waiting" && <button onClick={async () => {
        await api("/api/seek/cancel", { method: "POST", token });
        setGame(null);
      }}>Suche abbrechen</button>}
      {game && <p>{game.status === "waiting" ? "Warte auf Gegner" : game.status === "active" ? "Partie läuft" : game.status === "finished" ? `Partie beendet ${game.result || ""}` : game.status}</p>}
      {game && board && (
        <div className="board">
          {squares.map((square) => {
            const piece = board.get(square);
            const file = square.charCodeAt(0) - 97;
            const rank = Number(square[1]);
            return (
              <button key={square} data-square={square} className={`square ${squareIsDark(square) ? "dark" : "light"} ${selected === square ? "selected" : ""}`} aria-label={square} onClick={() => clickSquare(square)}>
                {piece && <Piece type={piece.type} color={piece.color} setName={pieces} />}
              </button>
            );
          })}
        </div>
      )}
      {promotion && (
        <div className="card stack">
          <strong>Umwandeln</strong>
          <div className="row">
            {["q", "r", "b", "n"].map((piece) => (
              <button key={piece} onClick={() => sendMove(promotion.from, promotion.to, piece)}>{piece.toUpperCase()}</button>
            ))}
          </div>
        </div>
      )}
      {game && (
        <p className="clocks">
          <span>{color === "b" ? "Weiß" : "Schwarz"} {Math.ceil((color === "b" ? game.whiteMs : game.blackMs) / 1000)}s</span>
          <span>Du {Math.ceil((color === "b" ? game.blackMs : game.whiteMs) / 1000)}s</span>
        </p>
      )}
      {token && (
        <button onClick={async () => {
          await api("/api/account", { method: "DELETE", token });
          localStorage.removeItem("zugwerk-token");
          setToken("");
          setGame(null);
          setMe(null);
          setForm({ email: "", password: "", name: "", birthYear: "1990" });
        }}>Konto löschen</button>
      )}
      {error && <p className="banner">{error}</p>}
      <button onClick={() => onNav("home")}>{t.home}</button>
    </section>
  );
}
