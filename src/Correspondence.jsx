import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Piece } from "./pieces.jsx";
import { legalMoves, needsPromotion, squareIsDark, squareName } from "./rules.js";

const STORE_KEY = "zugwerk-correspondence";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function randomToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function loadStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || "{\"games\":{}}");
  } catch {
    return { games: {} };
  }
}

function saveStore(store) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function uciOf(move) {
  if (!move) return "";
  if (typeof move === "string") return move.trim().toLowerCase();
  return `${move.from}${move.to}${move.promotion || ""}`.toLowerCase();
}

function parseUci(uci) {
  const value = uciOf(uci);
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value)) return null;
  return { from: value.slice(0, 2), to: value.slice(2, 4), promotion: value[4] };
}

function chessFrom(game) {
  const chess = new Chess();
  for (const uci of String(game.moves || "").split(" ").filter(Boolean)) {
    const parsed = parseUci(uci);
    if (!parsed) break;
    try {
      chess.move(parsed);
    } catch {
      break;
    }
  }
  return chess;
}

function finishIfOver(game, chess, mover) {
  if (!chess.isGameOver()) return;
  game.status = "finished";
  game.result = chess.isCheckmate() ? (mover === "w" ? "1-0" : "0-1") : "1/2-1/2";
}

function applyConditionals(game) {
  for (let step = 0; step < 32; step += 1) {
    if (game.status !== "active") break;
    const history = String(game.moves || "").split(" ").filter(Boolean);
    if (!history.length) break;
    const last = history[history.length - 1];
    const chess = chessFrom(game);
    const seat = chess.turn();
    const lines = game.conditionals?.[seat] || [];
    const match = lines.find((line) => line.expect === last);
    game.conditionals[seat] = [];
    if (!match) break;
    let played;
    try {
      played = chess.move(parseUci(match.reply));
    } catch {
      played = null;
    }
    if (!played) break;
    game.fen = chess.fen();
    game.pgn = chess.pgn();
    game.moves = `${game.moves} ${played.from}${played.to}${played.promotion || ""}`.trim();
    finishIfOver(game, chess, played.color);
  }
}

function inviteUrl(token) {
  return `${location.origin}/?invite=${token}`;
}

function shortCode(token) {
  return String(token || "").slice(0, 12).toUpperCase().match(/.{1,4}/g)?.join("-") || "";
}

export function Correspondence({ t, pieces = "drawn", onNav }) {
  const [store, setStore] = useState(loadStore);
  const [gameId, setGameId] = useState(null);
  const [seat, setSeat] = useState("w");
  const [selected, setSelected] = useState(null);
  const [expect, setExpect] = useState("");
  const [reply, setReply] = useState("");
  const [lines, setLines] = useState([]);
  const [tokenInput, setTokenInput] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [serverInvite, setServerInvite] = useState("");
  const [promotion, setPromotion] = useState(null);

  const game = gameId ? store.games[gameId] : null;
  const board = game ? new Chess(game.fen) : null;
  const flipped = seat === "b";
  const targets = selected && board ? legalMoves(board, selected).map((move) => move.to) : [];
  const invite = game ? inviteUrl(game.inviteToken) : "";
  const qr = useMemo(() => (invite ? qrSvg(invite) : null), [invite]);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("invite");
    if (!token) return;
    openInvite(token);
  }, []);

  function persist(next) {
    saveStore(next);
    setStore(next);
  }

  function createGame() {
    const id = randomToken().slice(0, 24);
    const inviteToken = randomToken();
    const next = loadStore();
    next.games[id] = {
      id,
      inviteToken,
      fen: START,
      pgn: "",
      moves: "",
      status: "waiting",
      result: "*",
      whiteVacation: false,
      blackVacation: false,
      conditionals: { w: [], b: [] },
      blackJoined: false,
    };
    persist(next);
    setGameId(id);
    setSeat("w");
    setLines([]);
    setError("");
    setNotice("Partie angelegt. Der Link gilt für diese eine Partie.");
  }

  async function openInvite(token) {
    try {
      const response = await fetch("/api/correspondence/open", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (response.ok && data.game) {
        const next = loadStore();
        next.games[data.game.id] = {
          id: data.game.id,
          inviteToken: token,
          server: true,
          guestToken: data.guestToken,
          fen: data.game.fen,
          pgn: data.game.pgn || "",
          moves: data.game.moves || "",
          status: data.game.status,
          result: data.game.result || "*",
          whiteVacation: Boolean(data.game.whiteVacation),
          blackVacation: Boolean(data.game.blackVacation),
          conditionals: { w: [], b: [] },
          blackJoined: true,
        };
        persist(next);
        setGameId(data.game.id);
        setSeat(data.seat || "b");
        setError("");
        setNotice("Serverpartie geöffnet.");
        return;
      }
    } catch {
      // Lokale Einladung bleibt der Fallback.
    }
    const next = loadStore();
    const found = Object.values(next.games).find((item) => item.inviteToken === token);
    if (!found) {
      setError("Keine Partie zu diesem Token.");
      setTokenInput(token);
      return;
    }
    found.blackJoined = true;
    if (found.status === "waiting") found.status = "active";
    persist(next);
    setGameId(found.id);
    setSeat("b");
    setLines(found.conditionals?.b || []);
    setError("");
    setNotice("Gastpartie geöffnet. Kein Konto nötig.");
  }

  function updateGame(mutator) {
    const next = loadStore();
    const current = next.games[gameId];
    if (!current) return;
    mutator(current);
    persist(next);
  }

  async function playCorrespondenceMove(from, to, promo = "q") {
    const chess = chessFrom(game);
    let played;
    try {
      played = chess.move({ from, to, promotion: promo });
    } catch {
      played = null;
    }
    setSelected(null);
    setPromotion(null);
    if (!played) {
      setError("Illegaler Zug.");
      return;
    }
    if (game.server) {
      const token = localStorage.getItem("zugwerk-token");
      const response = await fetch("/api/correspondence/move", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ gameId: game.id, token: game.guestToken, from, to, promotion: promo }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Zug abgelehnt.");
        return;
      }
      updateGame((current) => {
        current.fen = data.game.fen;
        current.pgn = data.game.pgn || "";
        current.moves = data.game.moves || "";
        current.status = data.game.status;
        current.result = data.game.result;
      });
      setError("");
      return;
    }
    updateGame((current) => {
      current.fen = chess.fen();
      current.pgn = chess.pgn();
      current.moves = `${current.moves} ${played.from}${played.to}${played.promotion || ""}`.trim();
      finishIfOver(current, chess, played.color);
      applyConditionals(current);
    });
    setError("");
  }

  async function clickSquare(square) {
    if (!game || game.status !== "active" || !board) return;
    if (board.turn() !== seat) return;
    if ((seat === "w" && game.whiteVacation) || (seat === "b" && game.blackVacation)) {
      setError("Urlaub ist für diese Partie aktiv.");
      return;
    }
    if (selected && selected !== square) {
      const chess = chessFrom(game);
      if (needsPromotion(chess, selected, square)) {
        setPromotion({ from: selected, to: square });
        return;
      }
      await playCorrespondenceMove(selected, square, "q");
      return;
    }
    setSelected(square);
  }

  async function toggleVacation() {
    if (!game) return;
    const on = !vacationOn;
    if (game.server) {
      const token = localStorage.getItem("zugwerk-token");
      const response = await fetch("/api/correspondence/vacation", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ gameId: game.id, token: game.guestToken, on }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Urlaub konnte nicht gesetzt werden.");
        return;
      }
    }
    updateGame((current) => {
      if (seat === "w") current.whiteVacation = on;
      else current.blackVacation = on;
    });
    setNotice("Urlaub gilt nur für diese Partie.");
  }

  async function addLine() {
    const nextLines = [...lines, { expect: uciOf(expect), reply: uciOf(reply) }];
    if (!parseUci(nextLines[nextLines.length - 1].expect) || !parseUci(nextLines[nextLines.length - 1].reply)) {
      setError("Linie als UCI angeben, zum Beispiel e2e4.");
      return;
    }
    if (game?.server) {
      const token = localStorage.getItem("zugwerk-token");
      const response = await fetch("/api/correspondence/conditionals", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ gameId: game.id, token: game.guestToken, lines: nextLines }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Linie konnte nicht gespeichert werden.");
        return;
      }
    }
    setLines(nextLines);
    updateGame((current) => {
      current.conditionals[seat] = nextLines;
    });
    setExpect("");
    setReply("");
    setError("");
  }

  const squares = [];
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) squares.push(squareName(file, rank, flipped));
  }

  const vacationOn = game ? (seat === "w" ? game.whiteVacation : game.blackVacation) : false;

  return (
    <section className="stack">
      <h1>Fernschach</h1>
      <p className="muted">Urlaub gilt nur für die geöffnete Partie. Ein Gast darf die Partie per Link öffnen.</p>
      {!game && (
        <div className="card stack">
          <button className="primary" onClick={createGame}>Fernpartie anlegen</button>
          <button onClick={async () => {
            try {
              const token = localStorage.getItem("zugwerk-token");
              const response = await fetch("/api/correspondence", {
                method: "POST",
                headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
                body: JSON.stringify({}),
              });
              const data = await response.json();
              if (!response.ok) throw new Error(data.error || "Serverpartie fehlgeschlagen");
              const invite = await fetch(`/api/correspondence/invite?token=${encodeURIComponent(data.inviteToken)}`).then((item) => item.json());
              setServerInvite(invite.url || data.inviteToken);
              const next = loadStore();
              next.games[data.game.id] = {
                id: data.game.id,
                inviteToken: data.inviteToken,
                server: true,
                guestToken: data.guestToken,
                fen: data.game.fen,
                pgn: data.game.pgn || "",
                moves: data.game.moves || "",
                status: data.game.status,
                result: data.game.result || "*",
                whiteVacation: Boolean(data.game.whiteVacation),
                blackVacation: Boolean(data.game.blackVacation),
                conditionals: { w: [], b: [] },
                blackJoined: false,
              };
              persist(next);
              setGameId(data.game.id);
              setSeat("w");
              setNotice("Serverpartie angelegt. Der Link gilt für diese eine Partie.");
            } catch (err) {
              setError(err.message);
            }
          }}>Fernpartie auf dem Server</button>
          {serverInvite && <p>{serverInvite}</p>}
          <input aria-label="Einladungstoken" placeholder="Einladungstoken" value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} />
          <button onClick={() => openInvite(tokenInput.trim())}>Als Gast öffnen</button>
        </div>
      )}
      {game && board && (
        <>
          <p>{game.status === "waiting" ? "Warte auf Gast" : game.status === "active" ? "Partie läuft" : `Partie beendet ${game.result || ""}`}</p>
          <div className="board">
            {squares.map((square) => {
              const piece = board.get(square);
              const file = square.charCodeAt(0) - 97;
              const rank = Number(square[1]);
              return (
                <button
                  key={square}
                  data-square={square}
                  className={`square ${squareIsDark(square) ? "dark" : "light"} ${selected === square ? "selected" : ""} ${targets.includes(square) ? "target" : ""}`}
                  aria-label={square}
                  onClick={() => clickSquare(square)}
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
                  <button key={piece} onClick={() => playCorrespondenceMove(promotion.from, promotion.to, piece)}>{piece.toUpperCase()}</button>
                ))}
              </div>
            </div>
          )}
          <div className="card stack">
            <strong>Urlaub für diese Partie</strong>
            <button className={vacationOn ? "primary" : ""} onClick={toggleVacation}>
              {vacationOn ? "Urlaub beenden" : "Urlaub einschalten"}
            </button>
            <p className="muted">Weiß {game.whiteVacation ? "im Urlaub" : "aktiv"} · Schwarz {game.blackVacation ? "im Urlaub" : "aktiv"}</p>
          </div>
          <div className="card stack">
            <strong>Bedingte Züge</strong>
            <p className="muted">Eine Linie: erwarteter Gegnerzug und eigene Antwort. Mehrere Linien sind erlaubt.</p>
            <input aria-label="Erwarteter Zug" placeholder="Erwartet, z. B. e2e4" value={expect} onChange={(event) => setExpect(event.target.value)} />
            <input aria-label="Eigene Antwort" placeholder="Antwort, z. B. e7e5" value={reply} onChange={(event) => setReply(event.target.value)} />
            <button onClick={addLine}>Linie speichern</button>
            {lines.map((line) => (
              <p key={`${line.expect}-${line.reply}`}>{line.expect} → {line.reply}</p>
            ))}
          </div>
          <div className="card stack">
            <strong>Einladung</strong>
            <p>{invite}</p>
            <p className="muted">Kurzcode {shortCode(game.inviteToken)}</p>
            {qr && <div className="card" dangerouslySetInnerHTML={{ __html: qr.svg }} />}
            <p className="muted">{qr?.kind === "qr" ? "QR-Code zum Einladungslink." : "QR nicht erzeugt. Link und Kurzcode gelten weiter."}</p>
          </div>
          <div className="row">
            <button onClick={() => { setSeat("w"); setLines(game.conditionals?.w || []); }}>Als Weiß</button>
            <button onClick={() => { setSeat("b"); setLines(game.conditionals?.b || []); }}>Als Schwarz</button>
          </div>
          <button onClick={() => { setGameId(null); setSelected(null); }}>Andere Partie</button>
        </>
      )}
      {notice && <p className="muted">{notice}</p>}
      {error && <p className="banner">{error}</p>}
      {onNav && <button onClick={() => onNav("home")}>{t?.home || "Start"}</button>}
    </section>
  );
}

function qrSvg(text) {
  try {
    return { kind: "qr", svg: matrixToSvg(encodeQr(String(text || ""))) };
  } catch {
    const safe = String(text || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    return {
      kind: "fallback",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 80" role="img" aria-label="Einladungslink"><rect width="320" height="80" fill="#fff8ee"/><text x="12" y="48" font-size="11">${safe}</text></svg>`,
    };
  }
}

function matrixToSvg(matrix) {
  const n = matrix.length;
  const quiet = 4;
  const dim = n + quiet * 2;
  let cells = "";
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (matrix[y][x]) cells += `<rect x="${x + quiet}" y="${y + quiet}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="QR-Einladung"><rect width="${dim}" height="${dim}" fill="#fff"/><g fill="#1c1915">${cells}</g></svg>`;
}

const ECC_M = [null, { ec: 10, blocks: [16] }, { ec: 16, blocks: [28] }, { ec: 26, blocks: [44] }, { ec: 18, blocks: [32, 32] }, { ec: 24, blocks: [43, 43] }, { ec: 16, blocks: [27, 27, 27, 27] }, { ec: 18, blocks: [31, 31, 31, 31] }, { ec: 22, blocks: [38, 38, 39, 39] }, { ec: 22, blocks: [36, 36, 36, 37, 37] }, { ec: 26, blocks: [43, 43, 43, 43, 44] }];
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (!a || !b) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function encodeQr(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 0;
  for (let candidate = 1; candidate <= 10; candidate += 1) {
    const dataCodewords = ECC_M[candidate].blocks.reduce((sum, size) => sum + size, 0);
    const needed = 4 + (candidate < 10 ? 8 : 16) + bytes.length * 8;
    if (needed <= dataCodewords * 8) {
      version = candidate;
      break;
    }
  }
  if (!version) throw new Error("QR-Daten zu lang");
  return drawMatrix(addEcc(buildData(bytes, version), version), version);
}

function buildData(bytes, version) {
  const dataCodewords = ECC_M[version].blocks.reduce((sum, size) => sum + size, 0);
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) push(byte, 8);
  const capacity = dataCodewords * 8;
  for (let i = 0; i < Math.min(4, capacity - bits.length); i += 1) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0));
  let pad = 0;
  while (data.length < dataCodewords) {
    data.push(pad % 2 ? 0x11 : 0xec);
    pad += 1;
  }
  return data;
}

function reedSolomon(data, ecCount) {
  const generator = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(generator.length + 1).fill(0);
    for (let j = 0; j < generator.length; j += 1) {
      next[j] ^= generator[j];
      next[j + 1] ^= gfMul(generator[j], GF_EXP[i]);
    }
    generator.splice(0, generator.length, ...next);
  }
  const ecc = new Array(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ ecc[0];
    ecc.shift();
    ecc.push(0);
    if (!factor) continue;
    for (let i = 0; i < generator.length - 1; i += 1) ecc[i] ^= gfMul(generator[i + 1], factor);
  }
  return ecc;
}

function addEcc(data, version) {
  const spec = ECC_M[version];
  const blocks = [];
  let offset = 0;
  for (const size of spec.blocks) {
    const block = data.slice(offset, offset + size);
    offset += size;
    blocks.push({ data: block, ecc: reedSolomon(block, spec.ec) });
  }
  const out = [];
  for (let i = 0; i < Math.max(...spec.blocks); i += 1) {
    for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
  }
  for (let i = 0; i < spec.ec; i += 1) for (const block of blocks) out.push(block.ecc[i]);
  return out;
}

function drawMatrix(codewords, version) {
  const size = 21 + (version - 1) * 4;
  const matrix = Array.from({ length: size }, () => Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    matrix[y][x] = dark ? 1 : 0;
    reserved[y][x] = true;
  };
  const finder = (x, y) => {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const on = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        set(x + dx, y + dy, on);
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  for (let i = 8; i < size - 8; i += 1) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  for (const y of ALIGN[version]) {
    for (const x of ALIGN[version]) {
      if ((x === 6 && y === 6) || (x === 6 && y === size - 7) || (x === size - 7 && y === 6)) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }
  set(8, size - 8, 1);
  for (let i = 0; i < 9; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  const bits = [];
  for (const byte of codewords) for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
  let bitIndex = 0;
  let upward = true;
  for (let x = size - 1; x > 0; x -= 2) {
    if (x === 6) x -= 1;
    for (let i = 0; i < size; i += 1) {
      const y = upward ? size - 1 - i : i;
      for (const dx of [0, -1]) {
        const xx = x + dx;
        if (reserved[y][xx]) continue;
        matrix[y][xx] = bitIndex < bits.length ? bits[bitIndex] : 0;
        bitIndex += 1;
      }
    }
    upward = !upward;
  }
  let best = matrix;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = matrix.map((row) => row.slice());
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (!reserved[y][x] && maskBit(mask, x, y)) candidate[y][x] ^= 1;
      }
    }
    drawFormat(candidate, mask);
    const score = penalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

function maskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function drawFormat(matrix, mask) {
  const size = matrix.length;
  const data = mask;
  let bits = data << 10;
  for (let i = 14; i >= 10; i -= 1) if ((bits >>> i) & 1) bits ^= 0b10100110111 << (i - 10);
  const format = ((data << 10) | bits) ^ 0b101010000010010;
  const positions = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  for (let i = 0; i < 15; i += 1) matrix[positions[i][1]][positions[i][0]] = (format >>> i) & 1;
  for (let i = 0; i < 8; i += 1) matrix[8][size - 1 - i] = (format >>> i) & 1;
  for (let i = 8; i < 15; i += 1) matrix[size - 15 + i][8] = (format >>> i) & 1;
}

function penalty(matrix) {
  const size = matrix.length;
  let score = 0;
  const run = (line) => {
    let local = 0;
    let length = 1;
    for (let i = 1; i <= line.length; i += 1) {
      if (i < line.length && line[i] === line[i - 1]) length += 1;
      else {
        if (length >= 5) local += 3 + (length - 5);
        length = 1;
      }
    }
    return local;
  };
  for (let y = 0; y < size; y += 1) {
    score += run(matrix[y]);
    score += run(matrix.map((row) => row[y]));
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const value = matrix[y][x];
      if (value === matrix[y][x + 1] && value === matrix[y + 1][x] && value === matrix[y + 1][x + 1]) score += 3;
    }
  }
  let dark = 0;
  for (const row of matrix) for (const cell of row) dark += cell;
  score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
  return score;
}
