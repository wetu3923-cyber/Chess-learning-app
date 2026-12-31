import { useEffect, useState } from "react";
import { loadStore } from "./storage.js";

const NEWS = [
  { title: "Zugwerk ist lokal spielbar", body: "Brett, Bots und Fernschach laufen im Browser. Online braucht den lokalen Server." },
  { title: "Eigene Puzzle-Sammlung", body: "26 Aufgaben, Tagespuzzle, Zeitmodus und Duell an einem Gerät." },
  { title: "Stockfish prüft auf dem Server", body: "Die App schickt Stellungen an den Server. Stockfish bleibt dort und wird nicht mit der App ausgeliefert." },
];

function achievements() {
  const games = loadStore().games || [];
  const list = [];
  if (games.length >= 1) list.push("Erste gespeicherte Partie");
  if (games.length >= 5) list.push("Fünf Partien im Archiv");
  if (games.some((game) => game.reason === "checkmate")) list.push("Eine Partie durch Matt beendet");
  return list;
}

export function News({ onNav }) {
  const [events, setEvents] = useState([]);
  const [notice, setNotice] = useState("");
  const earned = achievements();

  async function refresh() {
    const response = await fetch("/api/events");
    const data = await response.json();
    setEvents(data.events || []);
  }

  useEffect(() => {
    refresh().catch(() => setNotice("Events konnten nicht geladen werden."));
  }, []);

  return (
    <section className="stack">
      <h1>Neuigkeiten</h1>
      {NEWS.map((item) => (
        <article key={item.title} className="card">
          <strong>{item.title}</strong>
          <p>{item.body}</p>
        </article>
      ))}
      <h2>Events</h2>
      {notice && <p className="banner">{notice}</p>}
      {events.map((event) => (
        <button key={event.id} onClick={async () => {
          const token = localStorage.getItem("zugwerk-token");
          const response = await fetch("/api/events/join", {
            method: "POST",
            headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({ id: event.id }),
          });
          const data = await response.json();
          if (!response.ok) {
            setNotice(data.error);
          } else if (data.game) {
            localStorage.setItem("zugwerk-open-game", JSON.stringify({ id: data.game.id, color: data.color }));
            setNotice(`Partie für ${event.name} läuft. Runde ${data.event?.round || 1}.`);
            onNav("online");
          } else {
            setNotice(data.event?.status === "running" ? `${event.name} läuft. Du hast in dieser Runde keine offene Partie.` : `Angemeldet für ${event.name.replace(/\.$/, "")}. Das Turnier startet ab zwei Spielern.`);
          }
          refresh();
        }}>{event.name} · {event.kind} · {event.players} angemeldet · {event.status === "running" ? "läuft" : event.status === "finished" ? "beendet" : event.status}{event.round ? ` · Runde ${event.round}` : ""}</button>
      ))}
      {events.flatMap((event) => (event.pairings || []).map((pairing) => (
        <p key={`${event.id}-${pairing.round}-${pairing.gameId || pairing.bye}`} className="muted">
          {event.name} Runde {pairing.round}: {pairing.bye ? `${pairing.byeName} hat ein Freilos` : `${pairing.whiteName} gegen ${pairing.blackName} · ${pairing.result === "*" ? "läuft" : pairing.result}`}
        </p>
      )))}
      <h2>Erfolge</h2>
      {earned.length === 0 && <p className="muted">Noch kein Erfolg. Eine beendete Partie landet im Archiv.</p>}
      {earned.map((item) => <p key={item}>{item}</p>)}
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
