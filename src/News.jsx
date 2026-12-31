import { useEffect, useState } from "react";
import { loadStore } from "./storage.js";

const NEWS = [
  { title: "Zugwerk ist lokal spielbar", body: "Brett, Bots und Fernschach laufen im Browser. Online braucht den lokalen Server." },
  { title: "Eigene Puzzle-Sammlung", body: "26 Aufgaben, Tagespuzzle, Zeitmodus und Duell an einem Gerät." },
  { title: "Analyse ohne fremde Engine in der App", body: "Die Bewertung kommt von der lokalen Engine. Stockfish bleibt auf dem Server, sobald er angebunden ist." },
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
            setNotice(data.game.status === "active" ? `Partie für ${event.name} läuft.` : `Angemeldet für ${event.name}. Warte auf den zweiten Spieler.`);
            onNav("online");
          } else {
            setNotice(`Angemeldet für ${event.name}.`);
          }
          refresh();
        }}>{event.name} · {event.kind} · {event.players} angemeldet</button>
      ))}
      <h2>Erfolge</h2>
      {earned.length === 0 && <p className="muted">Noch kein Erfolg. Eine beendete Partie landet im Archiv.</p>}
      {earned.map((item) => <p key={item}>{item}</p>)}
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
